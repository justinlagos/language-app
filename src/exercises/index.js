// Exercise engine. Every exercise renders a body and a footer, records evidence through the learner
// model, and calls onDone({ item, skill, ok }) when the learner moves on. One task per screen, one
// main button, always in the same place. Results appear in a sheet that rises from the bottom.
import { html, useState, useEffect, useRef, Fragment } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Button, Phrase, Play, Speed, Mic, MyVoice, Feedback, RateSelf, Keys, VoiceMissing, useClip, LANG } from '../ui/components.js';
import { item, clip, grammar as getGrammar, personal, pack, C } from '../engine/content.js';
import { checkWritten, reasonText, words } from '../engine/check.js';
import { record, recordSpeech, expose } from '../engine/learner.js';
import { TONE_WORD } from '../engine/tones.js';
import { speak, stop as stopVoice } from '../speech/voice.js';

const Body = ({ ask, sub, children }) => html`<div class="player-body">
  ${ask ? html`<h1 class="ask">${ask}</h1>` : null}${sub ? html`<p class="ask-sub">${sub}</p>` : null}${children}</div>`;
const Foot = ({ children, sheet }) => html`<div class=${'player-foot' + (sheet ? ' has-sheet' : '')}><div class="player-foot-in">${children}</div></div>`;

function useEnter(fn, on) {
  useEffect(() => { if (!on) return; const k = (e) => { if (e.key === 'Enter' && !(e.target && /INPUT|BUTTON|A/.test(e.target.tagName))) { e.preventDefault(); fn(); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [on, fn]);
}
function useInstruction(key, young) { useEffect(() => { if (young && key) { const t = setTimeout(() => speak(clip.say(key)), 200); return () => { clearTimeout(t); stopVoice(); }; } }, [key]); }

function Continue({ onClick, label = 'Continue', disabled }) { useEnter(onClick, !disabled); return html`<${Button} full size="l" onClick=${onClick} disabled=${disabled}>${label}<//>`; }

// The result sheet: says what happened in words, with an icon and colour, then one way forward.
function Sheet({ tone, title, children, onContinue, label = 'Continue' }) {
  return html`<${Foot} sheet><div class=${'sheet ' + tone}><${Feedback} tone=${tone} title=${title}>${children}<//><${Continue} onClick=${onContinue} label=${label}/><p class="kbd-hint">Press Enter to continue</p></div><//>`;
}
const T = (s) => html`<p class="ph-m" lang=${LANG()}>${s}</p>`;
const tone3 = (ok) => (ok === true ? 'ok' : ok === 'close' ? 'close' : 'wrong');

function Choices({ options, onPick, state, render, igStyle, young }) {
  useEffect(() => {
    if (state.picked !== null) return;
    const k = (e) => { const n = parseInt(e.key, 10); if (n >= 1 && n <= options.length && !(e.target && e.target.tagName === 'INPUT')) onPick(n - 1); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [state.picked, options]);
  return html`<div class="choices" role="group">${options.map((o, i) => {
    const res = state.picked === null ? '' : i === state.answer ? ' right' : i === state.picked ? ' wrong' : ' dim';
    return html`<button class=${'choice' + res + (igStyle ? ' ig-choice' : '')} disabled=${state.picked !== null} onClick=${() => onPick(i)} lang=${igStyle ? LANG() : undefined}>
      ${young ? null : html`<span class="k" aria-hidden="true">${i + 1}</span>`}<span class="grow">${render ? render(o, i) : o}</span>
      ${res === ' right' ? html`<span class="ck"><${Icon} name="check" size=${20}/></span>` : res === ' wrong' ? html`<span class="ck"><${Icon} name="close" size=${20}/></span>` : null}</button>`;
  })}${!young && state.picked === null ? html`<p class="kbd-hint">Press 1 to ${options.length} to choose</p>` : null}</div>`;
}

// Inserts at the cursor. Tone keys add a combining mark, which is then composed with the letter.
function useTyping() {
  const [val, setVal] = useState('');
  const inp = useRef(null);
  const insert = (k) => {
    const el = inp.current; if (!el) { setVal((val + k).normalize('NFC')); return; }
    const a = el.selectionStart ?? val.length, b = el.selectionEnd ?? val.length;
    const head = (val.slice(0, a) + k).normalize('NFC');
    setVal(head + val.slice(b));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(head.length, head.length); });
  };
  return { val, setVal: (v) => setVal(v.normalize('NFC')), inp, insert };
}

// ---------- Listen and repeat ----------
function Intro({ act, learner, young, onDone }) {
  const it = item(act.item);
  const c = clip.item(act.item);
  const [rate, setRate] = useState(1);
  const [rec, setRec] = useState(null);
  useEffect(() => { expose(learner.id, [act.item]); }, []);
  useInstruction('listen_repeat', young);
  const finish = (rating) => { recordSpeech(learner.id, { item: act.item, modelFirst: true, rating: young ? null : rating, ctx: 'intro' }); onDone({ item: act.item, skill: 'speak' }); };
  return html`<${Fragment}>
    <${Body} ask=${act.tone ? 'Listen to the tone' : young ? null : 'Listen, then say it'}>
      <${Phrase} id=${act.item} size="xl" center lit=${!young} clipId=${c}/>
      <div class="listen-row"><${Play} clip=${c} big rate=${rate} autoplay=${!young} label="Play"/>${!young ? html`<${Speed} rate=${rate} onChange=${setRate}/>` : null}</div>
      <${VoiceMissing} clip=${c}/>
      ${it.note && !young ? html`<p class="t-small center-text">${it.note}</p>` : null}
      <div class="divider"></div>
      ${!rec ? html`<${Mic} young=${young} label="Tap and say it" onResult=${setRec}/>`
        : html`<div class="stage">
          ${rec.spoke ? null : html`<p class="t-small">No voice was picked up. Try again a little closer to the microphone.</p>`}
          <div class="rowc"><${MyVoice} url=${rec.url}/><${Button} kind="ghost" size="s" icon="replay" onClick=${() => speak(c, { rate })}>Hear it again<//><${Button} kind="text" size="s" onClick=${() => setRec(null)}>Record again<//></div></div>`}
    <//>
    <${Foot}>
      ${young ? html`<${Continue} onClick=${() => finish(null)} label="Next"/>`
        : rec && rec.spoke ? html`<${RateSelf} onRate=${finish}/>`
        : html`<${Button} kind="text" full onClick=${() => onDone({ item: act.item, skill: 'expose' })}>${rec ? 'Continue without rating' : "I can't speak right now"}<//>`}
    <//>
  <//>`;
}

// ---------- Listen and choose ----------
function Listen({ act, learner, young, onDone }) {
  const it = item(act.item);
  const c = clip.item(act.item);
  const st = useClip(c);
  const [rate, setRate] = useState(act.slowFirst ? 0.75 : 1);
  const [s, set] = useState({ picked: null, answer: act.options.indexOf(it.en) });
  const noVoice = st.status === 'unavailable';
  useInstruction('pick_meaning', young);
  const pick = (i) => {
    const ok = i === s.answer;
    set(Object.assign({}, s, { picked: i }));
    record(learner.id, { item: act.item, skill: noVoice ? 'read' : 'listen', ok, ctx: act.review ? 'review' : act.check ? 'check' : 'lesson' });
    if (young && ok) speak(clip.say('well_done'));
  };
  const ok = s.picked === s.answer;
  return html`<${Fragment}>
    <${Body} ask="What does this mean?">
      ${noVoice ? html`<${Phrase} id=${act.item} size="xl" center showEn=${false}/><p class="t-small center-text">${st.reason} The words are shown instead, so this counts as reading.</p>`
        : html`<div class="stage"><div class="listen-row"><${Play} clip=${c} big rate=${rate} autoplay label="Play"/>${act.rateChoice || !young ? html`<${Speed} rate=${rate} onChange=${setRate}/>` : null}</div></div>`}
      <${Choices} options=${act.options} state=${s} onPick=${pick} young=${young}/>
    <//>
    ${s.picked !== null ? html`<${Sheet} tone=${ok ? 'ok' : 'wrong'} title=${ok ? 'Correct' : 'Not quite'} onContinue=${() => onDone({ item: act.item, skill: 'listen', ok })}>${T(it.toneMarked || it.ig)}<p class="t-small">${it.en}</p><//>`
      : html`<${Foot}><p class="t-small center-text">${noVoice ? 'Choose the meaning.' : 'Play it as often as you like.'}</p><//>`}
  <//>`;
}

// ---------- Read and choose ----------
function Read({ act, learner, onDone }) {
  const it = item(act.item);
  const [s, set] = useState({ picked: null, answer: act.options.indexOf(it.en) });
  const pick = (i) => { set(Object.assign({}, s, { picked: i })); record(learner.id, { item: act.item, skill: 'read', ok: i === s.answer, ctx: 'lesson' }); speak(clip.item(act.item)); };
  const ok = s.picked === s.answer;
  return html`<${Fragment}>
    <${Body} ask="What does this mean?">
      <${Phrase} id=${act.item} size="xl" center showEn=${false}/>
      <${Choices} options=${act.options} state=${s} onPick=${pick}/>
    <//>
    ${s.picked !== null ? html`<${Sheet} tone=${ok ? 'ok' : 'wrong'} title=${ok ? 'Correct' : `It means: ${it.en}`} onContinue=${() => onDone({ item: act.item, skill: 'read', ok })}>
      <div class="example"><div class="grow">${T(it.toneMarked || it.ig)}</div><${Play} clip=${clip.item(act.item)} mini label="Hear it"/></div><//>` : null}
  <//>`;
}

// ---------- Situation: which phrase fits ----------
function Situation({ act, learner, young, onDone }) {
  const opts = act.options.map(item);
  const [s, set] = useState({ picked: null, answer: act.options.indexOf(act.answer) });
  useInstruction('which_greeting', young);
  const pick = (i) => { set(Object.assign({}, s, { picked: i })); record(learner.id, { item: act.answer, skill: 'read', ok: i === s.answer, ctx: 'situation' }); speak(clip.item(act.options[i])); };
  const ok = s.picked === s.answer;
  return html`<${Fragment}>
    <${Body} ask=${act.prompt} sub=${young ? null : 'Choose what you would say.'}>
      <${Choices} options=${opts} state=${s} onPick=${pick} igStyle young=${young} render=${(o) => html`<span style="display:flex;align-items:center;gap:12px">${young && o.pic ? html`<span class="choice-pic"><${Icon} name=${o.pic} size=${24}/></span>` : null}<span>${o.toneMarked || o.ig}</span></span>`}/>
    <//>
    ${s.picked !== null ? html`<${Sheet} tone=${ok ? 'ok' : 'wrong'} title=${ok ? 'Correct' : 'Better: ' + (item(act.answer).toneMarked || item(act.answer).ig)} onContinue=${() => onDone({ item: act.answer, skill: 'read', ok })}><p class="t-small">${act.explain}</p><//>` : null}
  <//>`;
}

// ---------- Sentence construction ----------
function Build({ act, learner, onDone }) {
  const it = item(act.item);
  const target = words(it.ig);
  const [placed, setPlaced] = useState([]);
  const [res, setRes] = useState(null);
  const add = (i) => { if (!res && !placed.includes(i)) setPlaced([...placed, i]); };
  const remove = (k) => { if (!res) setPlaced(placed.filter((_, j) => j !== k)); };
  const check = () => {
    const given = placed.map((i) => act.tiles[i]).join(' ');
    const r = checkWritten(given, [it.ig]);
    const ok = r.result === 'correct';
    setRes(Object.assign({ ok }, r));
    record(learner.id, { item: act.item, skill: 'construct', ok, reason: ok ? null : r.reason, given, ctx: act.review ? 'review' : act.check ? 'check' : 'lesson' });
    speak(clip.item(act.item));
  };
  return html`<${Fragment}>
    <${Body} ask="Build this sentence">
      <p class="cue">${it.en}</p>
      <div class="answer-line" aria-label="Your sentence" aria-live="polite">${placed.map((i, k) => html`<button class="tile placed" onClick=${() => remove(k)} lang=${LANG()} aria-label=${'Remove ' + act.tiles[i]}>${act.tiles[i]}</button>`)}</div>
      <div class="tiles">${act.tiles.map((t, i) => html`<button class=${'tile' + (placed.includes(i) ? ' used' : '')} disabled=${placed.includes(i) || !!res} onClick=${() => add(i)} lang=${LANG()}>${t}</button>`)}</div>
    <//>
    ${res ? html`<${Sheet} tone=${res.ok ? 'ok' : 'wrong'} title=${res.ok ? 'Correct' : 'Not quite'} onContinue=${() => onDone({ item: act.item, skill: 'construct', ok: res.ok })}>${why(res)}${T(it.ig)}<//>`
      : html`<${Foot}><${Button} full size="l" disabled=${placed.length < Math.min(2, target.length)} onClick=${check}>Check<//><//>`}
  <//>`;
}

function writtenTitle(res) {
  if (res.ok === true) return 'Correct';
  if (res.reason === 'gave-up') return 'Here it is';
  return res.ok === 'close' ? 'Almost' : 'Not quite';
}
// The reason, in a sentence under the title, when there is one worth saying.
const why = (res) => (res.ok === true || !res.reason || ['gave-up', 'different', 'empty'].includes(res.reason) ? null : html`<p class="t-small">${(reasonText(res.reason) || '').replace(/^Almost\. /, '')}</p>`);
function toneNote(res, expected) {
  if (res.note === 'tones-missing') return html`<p class="t-small">With tone marks: <span lang=${LANG()} style="font-weight:650;color:var(--text-primary)">${expected}</span></p>`;
  if (!pack.writesTones()) return html`<p class="t-small">Tone marks aren't needed when writing ${pack.name()}.</p>`;
  return null;
}

// ---------- Written recall ----------
function TypeIt({ act, learner, onDone }) {
  const it = item(act.item);
  const accepted = [it.ig, ...(it.accept || []), learner && it.frame ? personal(it, learner) : null];
  const { val, setVal, inp, insert } = useTyping();
  const [res, setRes] = useState(null);
  useEffect(() => { inp.current && inp.current.focus({ preventScroll: true }); }, []);
  const check = (giveUp) => {
    const r = giveUp ? { result: 'wrong', reason: 'gave-up', expected: it.ig } : checkWritten(val, accepted);
    const ok = r.result === 'correct' ? true : r.result === 'close' ? 'close' : false;
    setRes(Object.assign({ ok }, r));
    record(learner.id, { item: act.item, skill: 'recall', ok, reason: r.reason, given: val, ctx: act.review ? 'review' : act.check ? 'check' : act.warmup ? 'warmup' : 'lesson' });
    speak(clip.item(act.item));
  };
  return html`<${Fragment}>
    <${Body} ask=${act.warmup ? 'Warm up: write it from memory' : act.review ? 'Write it from memory' : `Write it in ${pack.name()}`}>
      <p class="cue">${it.en}</p>
      <div class="type-wrap">
        <input ref=${inp} class="input answer" lang=${LANG()} value=${val} onInput=${(e) => setVal(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter' && !res && val.trim()) check(); }} disabled=${!!res} autocomplete="off" autocapitalize="sentences" spellcheck="false" aria-label=${`${pack.name()} for ${it.en}`} placeholder=${'Type in ' + pack.name()}/>
        ${!res ? html`<${Keys} onKey=${insert}/>` : null}
      </div>
    <//>
    ${res ? html`<${Sheet} tone=${tone3(res.ok)} title=${writtenTitle(res)} onContinue=${() => onDone({ item: act.item, skill: 'recall', ok: res.ok })}>${why(res)}${T(res.ok === true ? res.expected : it.ig)}${toneNote(res, res.expected || it.ig)}<//>`
      : html`<${Foot}><${Button} full size="l" disabled=${!val.trim()} onClick=${() => check()}>Check<//>${!act.check ? html`<${Button} kind="text" full onClick=${() => check(true)}>I don't know yet<//>` : null}<//>`}
  <//>`;
}

// ---------- Missing word ----------
function Gap({ act, learner, onDone }) {
  const it = item(act.item);
  const w = words(it.ig);
  const missing = w[act.word];
  const { val, setVal, inp, insert } = useTyping();
  const [res, setRes] = useState(null);
  const check = () => { const r = checkWritten(val, [missing]); const ok = r.result === 'correct' ? true : r.result === 'close' ? 'close' : false; setRes(Object.assign({ ok }, r)); record(learner.id, { item: act.item, skill: 'recall', ok, reason: r.reason, given: val, ctx: 'gap' }); speak(clip.item(act.item)); };
  return html`<${Fragment}>
    <${Body} ask="Fill the gap">
      <p class="t-small">${it.en}</p>
      <p class="gap-line" lang=${LANG()}>${w.map((x, i) => (i === act.word ? html`<span class="blank">${res ? missing : val || ' '}</span> ` : x + ' '))}</p>
      <div class="type-wrap"><input ref=${inp} class="input answer" lang=${LANG()} value=${val} onInput=${(e) => setVal(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter' && !res && val.trim()) check(); }} disabled=${!!res} autocomplete="off" spellcheck="false" aria-label="Missing word" placeholder="Missing word"/>${!res ? html`<${Keys} onKey=${insert}/>` : null}</div>
    <//>
    ${res ? html`<${Sheet} tone=${tone3(res.ok)} title=${writtenTitle(res)} onContinue=${() => onDone({ item: act.item, skill: 'recall', ok: res.ok })}>${why(res)}${T(it.ig)}${toneNote(res, missing)}<//>`
      : html`<${Foot}><${Button} full size="l" disabled=${!val.trim()} onClick=${check}>Check<//><//>`}
  <//>`;
}

// ---------- Grammar application ----------
function Grammar({ act, learner, onDone }) {
  const [s, set] = useState({ picked: null, answer: act.answer });
  const pick = (i) => { set(Object.assign({}, s, { picked: i })); record(learner.id, { item: null, skill: 'grammar', ok: i === act.answer, ctx: act.id }); };
  const ok = s.picked === act.answer;
  return html`<${Fragment}>
    <${Body} ask=${act.prompt}><${Choices} options=${act.options} state=${s} onPick=${pick} igStyle/><//>
    ${s.picked !== null ? html`<${Sheet} tone=${ok ? 'ok' : 'wrong'} title=${ok ? 'Correct' : 'Answer: ' + act.options[act.answer]} onContinue=${() => onDone({ skill: 'grammar', ok })}><p class="t-small">${act.explain}</p><//>` : null}
  <//>`;
}

// ---------- Error correction ----------
function Fix({ act, learner, onDone }) {
  const [picked, setPicked] = useState(null);
  const ok = picked === act.wrong;
  const pick = (i) => { if (picked !== null) return; setPicked(i); record(learner.id, { item: null, skill: 'grammar', ok: i === act.wrong, ctx: act.id }); };
  return html`<${Fragment}>
    <${Body} ask="Find the word in the wrong place" sub="Tap it.">
      <div class="tiles" style="padding:12px 0">${act.words.map((w, i) => html`<button class=${'tile' + (picked !== null && i === act.wrong ? ' flag' : '')} disabled=${picked !== null} onClick=${() => pick(i)} lang=${LANG()}>${w}</button>`)}</div>
    <//>
    ${picked !== null ? html`<${Sheet} tone=${ok ? 'ok' : 'wrong'} title=${ok ? 'Found it' : 'The problem is ' + act.words[act.wrong]} onContinue=${() => onDone({ skill: 'grammar', ok })}>${T(act.correct)}<p class="t-small">${act.explain}</p><//>` : null}
  <//>`;
}

// ---------- Audio comprehension ----------
function Comprehension({ act, learner, onDone }) {
  const [playing, setPlaying] = useState(false);
  const [heard, setHeard] = useState(false);
  const [rate, setRate] = useState(1);
  const [s, set] = useState({ picked: null, answer: act.answer });
  const playAll = async () => {
    if (playing) { stopVoice(); setPlaying(false); return; }
    setPlaying(true);
    for (let n = 0; n < act.lines.length; n++) { const out = await speak(clip.line(act.lesson, act.id, n), { rate }); if (!out.played) break; await new Promise((r) => setTimeout(r, 350)); }
    setPlaying(false); setHeard(true);
  };
  const st = useClip(clip.line(act.lesson, act.id, 0));
  const noVoice = st.status === 'unavailable';
  const pick = (i) => { set(Object.assign({}, s, { picked: i })); record(learner.id, { item: null, skill: noVoice ? 'read' : 'listen', ok: i === act.answer, ctx: 'comprehension' }); };
  const ok = s.picked === act.answer;
  return html`<${Fragment}>
    <${Body} ask=${act.q}>
      ${noVoice ? html`<div class="card-note dialogue">${act.lines.map((l, i) => html`<div class="dline"><span class="who">${i % 2 ? 'B' : 'A'}</span><p class="ph-s" lang=${LANG()}>${l.ig}</p></div>`)}</div><p class="t-small">${st.reason} Read the conversation instead.</p>`
        : html`<div class="stage"><div class="listen-row"><button class=${'play-big' + (playing ? ' playing' : '')} onClick=${playAll} aria-label=${playing ? 'Stop' : 'Play the conversation'}><span class="ring" aria-hidden="true"></span><${Icon} name=${playing ? 'pause' : 'speaker'} size=${34}/></button><${Speed} rate=${rate} onChange=${setRate}/></div>
          <p class="t-small">A short conversation between two people.</p></div>`}
      <${Choices} options=${act.options} state=${s} onPick=${pick}/>
      ${s.picked !== null ? html`<div class="card-note dialogue">${act.lines.map((l, i) => html`<div class="dline"><span class="who">${i % 2 ? 'B' : 'A'}</span><div><p class="ph-s" lang=${LANG()}>${l.ig}</p><p class="t-small">${l.en}</p></div></div>`)}</div>` : null}
    <//>
    ${s.picked !== null ? html`<${Sheet} tone=${ok ? 'ok' : 'wrong'} title=${ok ? 'Correct' : 'Answer: ' + act.options[act.answer]} onContinue=${() => onDone({ skill: 'listen', ok })}/>`
      : !heard && !noVoice ? html`<${Foot}><p class="t-small center-text">Play the conversation, then answer.</p><//>` : null}
  <//>`;
}

// ---------- Speaking: answer first ----------
function Speak({ act, learner, young, onDone }) {
  const it = item(act.item);
  const target = act.personal ? personal(it, learner) : it.ig;
  const c = clip.item(act.item);
  const [shown, setShown] = useState(young || !act.answerFirst);
  const [modelFirst, setModelFirst] = useState(young || !act.answerFirst);
  const [rec, setRec] = useState(null);
  useEffect(() => { if (young) speak(c); }, []);
  const reveal = () => { setShown(true); speak(c); };
  const finish = (rating) => { recordSpeech(learner.id, { item: act.item, modelFirst, rating: young ? null : rating, ctx: act.review ? 'review' : act.check ? 'check' : 'lesson' }); if (young) speak(clip.say('great_speaking')); onDone({ item: act.item, skill: 'speak', modelFirst }); };
  const cue = act.personal === 'name' ? 'My name is …' : act.personal === 'place' ? 'I live in …' : it.en;
  const hint = act.personal === 'name' ? (learner.name ? `Use your own name, ${learner.name}.` : 'Use your own name.') : act.personal === 'place' ? 'Say where you live.' : null;
  return html`<${Fragment}>
    <${Body} ask=${young ? 'Your turn' : act.review ? 'Say it from memory' : `Say it in ${pack.name()}`}>
      ${!young ? html`<p class="cue">${cue}</p>` : null}
      ${hint ? html`<p class="t-small" style="margin-top:-12px">${hint}</p>` : null}
      ${shown ? html`<div class="stage"><${Phrase} text=${target} id=${act.personal ? null : act.item} en=${young ? it.en : ''} size=${young ? 'xl' : 'l'} center clipId=${c}/><${Play} clip=${c} label="Hear it" kind="ghost"/></div>` : null}
      ${!rec ? html`<${Mic} young=${young} label="Tap and say it" onResult=${(r) => { setRec(r); if (!young && !shown) { setShown(true); speak(c); } }}/>`
        : html`<div class="stage">${rec.spoke ? null : html`<p class="t-small">No voice was picked up.</p>`}
            <div class="rowc"><${MyVoice} url=${rec.url}/><${Button} kind="text" size="s" onClick=${() => setRec(null)}>Record again<//></div>
            ${!young && !modelFirst ? html`<p class="t-small">Compare: hear yourself, then the model.</p>` : null}</div>`}
    <//>
    <${Foot}>
      ${young ? html`<${Continue} onClick=${() => finish(null)} label="Next"/>`
        : rec ? html`<${RateSelf} onRate=${finish}/>`
        : html`<div class="rowc">${!shown ? html`<${Button} kind="ghost" icon="speaker" onClick=${() => { setModelFirst(true); reveal(); }}>Hear it first<//>` : null}
          <${Button} kind="text" onClick=${() => { if (!shown) reveal(); setRec({ spoke: true, url: null, noMic: true }); }}>I said it without the mic<//></div>`}
    <//>
  <//>`;
}

// ---------- Question and response ----------
function Respond({ act, learner, onDone }) {
  const q = item(act.item);
  const answers = act.answers.map(item);
  const [rec, setRec] = useState(null);
  const [helped, setHelped] = useState(false);
  const finish = (rating) => {
    recordSpeech(learner.id, { item: act.answers[0], modelFirst: helped, rating, ctx: 'respond' });
    record(learner.id, { item: act.answers[0], skill: 'converse', ok: rating === 'said', ctx: { helped } });
    onDone({ item: act.answers[0], skill: 'speak' });
  };
  return html`<${Fragment}>
    <${Body} ask="Answer out loud">
      <div class="stage"><${Phrase} id=${act.item} size="l" center showEn=${helped || !!rec}/><${Play} clip=${clip.item(act.item)} label="Hear the question" autoplay kind="ghost"/></div>
      ${act.personal ? html`<p class="t-small center-text">${act.personal === 'name' ? 'Answer with your own name.' : 'Answer with where you live.'}</p>` : null}
      ${!rec ? html`<${Mic} label="Tap and answer" onResult=${setRec}/>` : html`<div class="card-note"><p class="t-small">Ways to answer</p>${answers.map((a) => html`<div class="example"><div class="grow"><p class="ph-s" lang=${LANG()}>${personal(a, learner)}</p><p class="t-small">${a.en}</p></div><${Play} clip=${clip.item(a.id)} label=${'Hear ' + a.en} mini/></div>`)}
        <div><${MyVoice} url=${rec.url}/></div></div>`}
    <//>
    ${rec ? html`<${Foot}><${RateSelf} onRate=${finish}/><//>`
      : helped ? html`<${Foot} sheet><div class="sheet info"><${Feedback} tone="info" title="One way to answer">${T(personal(answers[0], learner))}<//><${Button} kind="text" full onClick=${() => setRec({ spoke: true, url: null })}>I said it without the mic<//></div><//>`
      : html`<${Foot}><div class="rowc"><${Button} kind="ghost" icon="help" onClick=${() => { setHelped(true); speak(clip.item(act.answers[0])); }}>Help me<//><${Button} kind="text" onClick=${() => setRec({ spoke: true, url: null })}>I said it without the mic<//></div><//>`}
  <//>`;
}

// ---------- Tone perception ----------
const toneWords = (it) => (it.tones || []).map((t) => pack.toneLabel(t) || TONE_WORD[t]).join(', ');
function Tone({ act, learner, onDone }) {
  const a = item(act.ask);
  const opts = act.pair.map(item);
  const [s, set] = useState({ picked: null, answer: act.pair.indexOf(act.ask) });
  const c = clip.item(act.ask);
  const st = useClip(c);
  const pick = (i) => { set(Object.assign({}, s, { picked: i })); record(learner.id, { item: act.ask, skill: 'tone', ok: i === s.answer, ctx: 'tone' }); };
  const ok = s.picked === s.answer;
  return html`<${Fragment}>
    <${Body} ask="Which word do you hear?">
      ${st.status === 'unavailable' ? html`<p class="t-small">${st.reason} Tone practice needs audio, so you can skip this one.</p>` : html`<div class="stage"><${Play} clip=${c} big autoplay label="Play"/></div>`}
      <${Choices} options=${opts} state=${s} onPick=${pick} igStyle render=${(o) => html`<span style="display:flex;justify-content:space-between;gap:12px;align-items:baseline"><span>${o.toneMarked}</span><span class="en-side">${o.en}</span></span>`}/>
    <//>
    ${s.picked !== null ? html`<${Sheet} tone=${ok ? 'ok' : 'wrong'} title=${ok ? 'Correct' : `You heard ${a.toneMarked}, ${a.en}`} onContinue=${() => onDone({ item: act.ask, skill: 'tone', ok })}>
        <p class="t-small">${a.toneMarked}: ${toneWords(a)}. <a class="link" href=${'#/pronounce/' + act.ask}>Practise it in the Tone studio</a></p><//>`
      : st.status === 'unavailable' ? html`<${Foot}><${Continue} label="Skip" onClick=${() => onDone({ skill: 'tone', skipped: true })}/><//>` : null}
  <//>`;
}

// ---------- Dotted letters ----------
function Letter({ act, learner, onDone }) {
  const it = item(act.item);
  const chars = [...it.ig.normalize('NFC')];
  const [s, set] = useState({ picked: null, answer: act.options.indexOf(act.answer) });
  const pick = (i) => { set(Object.assign({}, s, { picked: i })); record(learner.id, { item: act.item, skill: 'listen', ok: i === s.answer, ctx: 'letter' }); };
  const ok = s.picked === s.answer;
  return html`<${Fragment}>
    <${Body} ask="Listen. Which letter is missing?" sub=${it.en}>
      <div class="stage"><${Play} clip=${clip.item(act.item)} big autoplay label="Play"/>
        <p class="ph-xl" lang=${LANG()}>${chars.slice(0, act.position).join('')}<span style="color:var(--brand-primary);border-bottom:4px solid var(--brand-primary);padding:0 4px">${s.picked !== null ? chars[act.position] : '?'}</span>${chars.slice(act.position + 1).join('')}</p></div>
      <${Choices} options=${act.options} state=${s} onPick=${pick} igStyle/>
    <//>
    ${s.picked !== null ? html`<${Sheet} tone=${ok ? 'ok' : 'wrong'} title=${ok ? 'Correct' : 'It is ' + act.answer} onContinue=${() => onDone({ item: act.item, skill: 'listen', ok })}>${T(it.ig)}<//>` : null}
  <//>`;
}

// ---------- Grammar note ----------
function GrammarCard({ act, onDone }) {
  const g = getGrammar(act.id);
  return html`<${Fragment}>
    <${Body} ask=${g.title}>
      <p class="t-lede">${g.summary}</p>
      ${act.short ? null : g.body.map((p) => html`<p class="t-body">${p}</p>`)}
      <div class="card-note">${g.examples.map((e) => { const it = item(e.item); return html`<div class="example"><div class="grow"><p class="ph-s" lang=${LANG()}>${it.toneMarked || it.ig}</p><p class="t-small">${it.en}</p></div><${Play} clip=${clip.item(e.item)} label=${'Hear ' + it.en} mini/></div>`; })}</div>
      <p class="t-tiny">${g.source ? 'Source: ' + g.source : `Draft explanation, waiting for review by a ${pack.name()} teacher.`}</p>
    <//>
    <${Foot}><${Continue} onClick=${() => onDone({ skill: 'note' })} label="Got it"/><//>
  <//>`;
}

export const EXERCISES = { intro: Intro, listen: Listen, read: Read, situation: Situation, build: Build, type: TypeIt, gap: Gap, grammar: Grammar, fix: Fix, comprehension: Comprehension, speak: Speak, respond: Respond, tone: Tone, letter: Letter, 'grammar-card': GrammarCard };

export const LABEL = { intro: 'Listen and repeat', listen: 'Listen', read: 'Read', situation: 'In context', build: 'Build a sentence', type: 'Write', gap: 'Fill the gap', grammar: 'Grammar', fix: 'Error correction', comprehension: 'Listening', speak: 'Speak', respond: 'Question and answer', tone: 'Tone', letter: 'Dotted letters', 'grammar-card': 'Grammar note', conversation: 'Conversation' };

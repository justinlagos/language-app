// Exercise engine. Every exercise: renders a body and a footer, records evidence through the
// learner model, and calls onDone({ item, skill, ok }) when the learner moves on.
import { html, useState, useEffect, useRef, Fragment } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Button, Phrase, Play, Speed, Mic, MyVoice, Feedback, RateSelf, Keys, ContentTag, VoiceMissing, useClip } from '../ui/components.js';
import { item, clip, grammar as getGrammar, personal, C } from '../engine/content.js';
import { checkWritten, REASON_TEXT, words } from '../engine/check.js';
import { record, recordSpeech, expose } from '../engine/learner.js';
import { speak, stop as stopVoice } from '../speech/voice.js';

const Body = ({ label, title, children }) => html`<div class="player-body"><div class="ex">
  ${label || title ? html`<div class="ex-head">${label ? html`<p class="eyebrow accent">${label}</p>` : null}${title ? html`<h2 class="ex-title">${title}</h2>` : null}</div>` : null}
  ${children}</div></div>`;
const Foot = ({ children }) => html`<div class="player-foot"><div class="player-foot-in">${children}</div></div>`;

function useEnter(fn, on) {
  useEffect(() => { if (!on) return; const k = (e) => { if (e.key === 'Enter' && !(e.target && e.target.tagName === 'INPUT')) { e.preventDefault(); fn(); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [on, fn]);
}
function useInstruction(key, young) { useEffect(() => { if (young && key) { const t = setTimeout(() => speak(clip.say(key)), 200); return () => { clearTimeout(t); stopVoice(); }; } }, [key]); }

function Continue({ onClick, label = 'Continue', disabled }) { useEnter(onClick, !disabled); return html`<${Button} full size="l" onClick=${onClick} disabled=${disabled} iconRight="next">${label}<//>`; }

function Choices({ options, onPick, state, render, igStyle, young }) {
  useEffect(() => {
    if (state.picked !== null) return;
    const k = (e) => { const n = parseInt(e.key, 10); if (n >= 1 && n <= options.length && !(e.target && e.target.tagName === 'INPUT')) onPick(n - 1); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [state.picked, options]);
  return html`<div class="choices" role="group">${options.map((o, i) => {
    const cls = state.picked === null ? '' : i === state.answer ? ' right' : i === state.picked ? ' wrong' : '';
    return html`<button class=${'choice' + cls + (igStyle ? ' ig-choice' : '')} disabled=${state.picked !== null} onClick=${() => onPick(i)} lang=${igStyle ? 'ig' : undefined}>
      ${young ? null : html`<span class="k" aria-hidden="true">${i + 1}</span>`}${render ? render(o, i) : o}</button>`;
  })}</div>`;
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
    <${Body} label=${act.tone ? 'Hear the tone' : 'Listen and repeat'}>
      <${Phrase} id=${act.item} size="xl" center lit/>
      ${it.syllables ? html`<div class="syllables" aria-label="Syllables and tones">${it.syllables.map((s, i) => html`<span lang="ig">${s}<small>${({ H: 'high', L: 'low', D: 'step' })[it.tones[i]]}</small></span>`)}</div>` : null}
      <div class="audio-row center-row"><${Play} clip=${c} big rate=${rate} autoplay=${!young} label="Play"/>${!young ? html`<${Speed} rate=${rate} onChange=${setRate}/>` : null}</div>
      <${VoiceMissing} clip=${c}/>
      ${it.note && !young ? html`<p class="small" style="text-align:center">${it.note}</p>` : null}
      <div class="status-line" style="justify-content:center"><${ContentTag} id=${act.item}/>${it.source ? html`<span class="tag">Tones: cited source</span>` : null}</div>
      <hr class="rule"/>
      ${!rec ? html`<div class="stack-s" style="align-items:center"><p class="eyebrow">Your turn</p><${Mic} young=${young} label="Tap and say it" onResult=${setRec}/></div>`
        : html`<div class="stack" style="align-items:center">
          ${rec.spoke ? null : html`<p class="small">No voice was picked up. Try again, a little closer to the microphone.</p>`}
          <div class="row center-row"><${MyVoice} url=${rec.url}/><${Button} kind="ghost" size="s" icon="replay" onClick=${() => speak(c, { rate })}>Hear it again<//><${Button} kind="text" onClick=${() => setRec(null)}>Record again<//></div></div>`}
    <//>
    <${Foot}>
      ${young ? html`<${Continue} onClick=${() => finish(null)} label=${rec ? 'Next' : 'Next'}/>`
        : rec && rec.spoke ? html`<${RateSelf} onRate=${finish}/>`
        : html`<${Button} kind="text" onClick=${() => { onDone({ item: act.item, skill: 'expose' }); }}>${rec ? 'Continue without rating' : "I can't speak right now"}<//>`}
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
  return html`<${Fragment}>
    <${Body} label=${act.review ? 'Review' : 'Listen'} title="What does this mean?">
      ${noVoice ? html`<div class="stack-s"><${Phrase} id=${act.item} size="l" showEn=${false}/><p class="small">${st.reason} Showing the words instead. This counts as reading, not listening.</p></div>`
        : html`<div class="audio-row center-row" style="padding:12px 0"><${Play} clip=${c} big rate=${rate} autoplay label="Play"/>${act.rateChoice || !young ? html`<${Speed} rate=${rate} onChange=${setRate}/>` : null}</div>`}
      <${Choices} options=${act.options} state=${s} onPick=${pick} young=${young}/>
    <//>
    <${Foot}>
      ${s.picked !== null ? html`<${Feedback} tone=${s.picked === s.answer ? 'ok' : 'wrong'} title=${s.picked === s.answer ? 'Right' : 'Not quite'}><${Phrase} id=${act.item} size="m"/><//>
        <${Continue} onClick=${() => onDone({ item: act.item, skill: 'listen', ok: s.picked === s.answer })}/>` : html`<p class="small" style="text-align:center">${noVoice ? 'Choose the meaning.' : 'Play it as many times as you like.'}</p>`}
    <//>
  <//>`;
}

// ---------- Read and choose ----------
function Read({ act, learner, onDone }) {
  const it = item(act.item);
  const [s, set] = useState({ picked: null, answer: act.options.indexOf(it.en) });
  const pick = (i) => { set(Object.assign({}, s, { picked: i })); record(learner.id, { item: act.item, skill: 'read', ok: i === s.answer, ctx: 'lesson' }); };
  return html`<${Fragment}>
    <${Body} label="Read" title="What does this mean?">
      <${Phrase} id=${act.item} size="xl" showEn=${false}/>
      <${Choices} options=${act.options} state=${s} onPick=${pick}/>
    <//>
    <${Foot}>${s.picked !== null ? html`<${Feedback} tone=${s.picked === s.answer ? 'ok' : 'wrong'} title=${s.picked === s.answer ? 'Right' : `It means: ${it.en}`}>
        <div class="row"><${Play} clip=${clip.item(act.item)} label="Hear it" kind="ghost" showStatus=${false}/></div><//>
      <${Continue} onClick=${() => onDone({ item: act.item, skill: 'read', ok: s.picked === s.answer })}/>` : null}<//>
  <//>`;
}

// ---------- Situation: which phrase fits ----------
function Situation({ act, learner, young, onDone }) {
  const opts = act.options.map(item);
  const [s, set] = useState({ picked: null, answer: act.options.indexOf(act.answer) });
  useInstruction('which_greeting', young);
  const pick = (i) => { set(Object.assign({}, s, { picked: i })); record(learner.id, { item: act.answer, skill: 'read', ok: i === s.answer, ctx: 'situation' }); speak(clip.item(act.options[i])); };
  return html`<${Fragment}>
    <${Body} label="In context" title=${act.prompt}>
      <${Choices} options=${opts} state=${s} onPick=${pick} igStyle young=${young} render=${(o) => html`${young && o.pic ? html`<span class="choice-pic"><${Icon} name=${o.pic} size=${26}/></span>` : null}<span>${o.ig}</span>`}/>
    <//>
    <${Foot}>${s.picked !== null ? html`<${Feedback} tone=${s.picked === s.answer ? 'ok' : 'wrong'} title=${s.picked === s.answer ? 'Right' : 'Better: ' + item(act.answer).ig}><p class="small">${act.explain}</p><//>
      <${Continue} onClick=${() => onDone({ item: act.answer, skill: 'read', ok: s.picked === s.answer })}/>` : null}<//>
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
    <${Body} label="Build the sentence" title=${'“' + it.en + '”'}>
      <div class="answer-line" aria-label="Your sentence" aria-live="polite">${placed.map((i, k) => html`<button class="tile placed" onClick=${() => remove(k)} lang="ig">${act.tiles[i]}</button>`)}</div>
      <div class="tiles">${act.tiles.map((t, i) => html`<button class=${'tile' + (placed.includes(i) ? ' used' : '')} disabled=${placed.includes(i) || !!res} onClick=${() => add(i)} lang="ig">${t}</button>`)}</div>
    <//>
    <${Foot}>${res ? html`<${Feedback} tone=${res.ok ? 'ok' : 'wrong'} title=${res.ok ? 'Correct' : REASON_TEXT[res.reason] || 'Not quite'}>${res.ok ? null : html`<p class="ig" lang="ig">${it.ig}</p>`}<//>
        <${Continue} onClick=${() => onDone({ item: act.item, skill: 'construct', ok: res.ok })}/>`
      : html`<${Button} full size="l" disabled=${placed.length < Math.min(2, target.length)} onClick=${check}>Check<//>`}<//>
  <//>`;
}

// ---------- Written recall ----------
function TypeIt({ act, learner, onDone }) {
  const it = item(act.item);
  const accepted = [it.ig, ...(it.accept || []), learner && it.frame ? personal(it, learner) : null];
  const [val, setVal] = useState('');
  const [res, setRes] = useState(null);
  const inp = useRef(null);
  useEffect(() => { inp.current && inp.current.focus({ preventScroll: true }); }, []);
  const insert = (k) => { const el = inp.current; const a = el.selectionStart ?? val.length, b = el.selectionEnd ?? val.length; const v = val.slice(0, a) + k + val.slice(b); setVal(v); requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + k.length, a + k.length); }); };
  const check = (giveUp) => {
    const r = giveUp ? { result: 'wrong', reason: 'gave-up', expected: it.ig } : checkWritten(val, accepted);
    const ok = r.result === 'correct' ? true : r.result === 'close' ? 'close' : false;
    setRes(Object.assign({ ok }, r));
    record(learner.id, { item: act.item, skill: 'recall', ok, reason: r.reason, given: val, ctx: act.review ? 'review' : act.check ? 'check' : act.warmup ? 'warmup' : 'lesson' });
    speak(clip.item(act.item));
  };
  const tone = res ? (res.ok === true ? 'ok' : res.ok === 'close' ? 'close' : 'wrong') : null;
  return html`<${Fragment}>
    <${Body} label=${act.warmup ? 'Warm-up: from memory' : act.review ? 'Review: from memory' : 'Write it in Igbo'}>
      <p class="d-m">${it.en}</p>
      <div class="type-wrap">
        <input ref=${inp} class="type-input" lang="ig" value=${val} onInput=${(e) => setVal(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter' && !res && val.trim()) check(); }} disabled=${!!res} autocomplete="off" autocapitalize="sentences" spellcheck="false" aria-label=${'Igbo for ' + it.en} placeholder="Type in Igbo"/>
        ${!res ? html`<${Keys} onKey=${insert}/>` : null}
      </div>
    <//>
    <${Foot}>${res ? html`<${Feedback} tone=${tone} title=${res.ok === true ? 'Correct' : res.reason === 'gave-up' ? 'Here it is' : REASON_TEXT[res.reason] || 'Not quite'}>${res.ok === true ? html`<p class="ig ig-s" lang="ig">${res.expected}</p>` : html`<p class="ig" lang="ig">${it.ig}</p>`}<p class="small">Tone marks are not needed when writing.</p><//>
        <${Continue} onClick=${() => onDone({ item: act.item, skill: 'recall', ok: res.ok })}/>`
      : html`<${Button} full size="l" disabled=${!val.trim()} onClick=${() => check()}>Check<//>${!act.check ? html`<${Button} kind="text" onClick=${() => check(true)}>I don't know yet<//>` : null}`}<//>
  <//>`;
}

// ---------- Missing word ----------
function Gap({ act, learner, onDone }) {
  const it = item(act.item);
  const w = words(it.ig);
  const missing = w[act.word];
  const [val, setVal] = useState('');
  const [res, setRes] = useState(null);
  const inp = useRef(null);
  const insert = (k) => { setVal(val + k); inp.current && inp.current.focus(); };
  const check = () => { const r = checkWritten(val, [missing]); const ok = r.result === 'correct' ? true : r.result === 'close' ? 'close' : false; setRes(Object.assign({ ok }, r)); record(learner.id, { item: act.item, skill: 'recall', ok, reason: r.reason, given: val, ctx: 'gap' }); speak(clip.item(act.item)); };
  return html`<${Fragment}>
    <${Body} label="Fill the gap" title=${'“' + it.en + '”'}>
      <p class="gap-sentence" lang="ig">${w.map((x, i) => i === act.word ? html`<span class="blank">${res ? missing : val || ' '}</span> ` : x + ' ')}</p>
      <div class="type-wrap"><input ref=${inp} class="type-input" lang="ig" value=${val} onInput=${(e) => setVal(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter' && !res && val.trim()) check(); }} disabled=${!!res} autocomplete="off" spellcheck="false" aria-label="Missing word" placeholder="Missing word"/>${!res ? html`<${Keys} onKey=${insert}/>` : null}</div>
    <//>
    <${Foot}>${res ? html`<${Feedback} tone=${res.ok === true ? 'ok' : res.ok === 'close' ? 'close' : 'wrong'} title=${res.ok === true ? 'Correct' : REASON_TEXT[res.reason] || 'Not quite'}><p class="ig ig-s" lang="ig">${it.ig}</p><//><${Continue} onClick=${() => onDone({ item: act.item, skill: 'recall', ok: res.ok })}/>`
      : html`<${Button} full size="l" disabled=${!val.trim()} onClick=${check}>Check<//>`}<//>
  <//>`;
}

// ---------- Grammar application ----------
function Grammar({ act, learner, onDone }) {
  const [s, set] = useState({ picked: null, answer: act.answer });
  const pick = (i) => { set(Object.assign({}, s, { picked: i })); record(learner.id, { item: null, skill: 'grammar', ok: i === act.answer, ctx: act.id }); };
  return html`<${Fragment}>
    <${Body} label="Grammar" title=${act.prompt}><${Choices} options=${act.options} state=${s} onPick=${pick} igStyle/><//>
    <${Foot}>${s.picked !== null ? html`<${Feedback} tone=${s.picked === act.answer ? 'ok' : 'wrong'} title=${s.picked === act.answer ? 'Right' : 'Correct answer: ' + act.options[act.answer]}><p class="small">${act.explain}</p><//><${Continue} onClick=${() => onDone({ skill: 'grammar', ok: s.picked === act.answer })}/>` : null}<//>
  <//>`;
}

// ---------- Error correction ----------
function Fix({ act, learner, onDone }) {
  const [picked, setPicked] = useState(null);
  const ok = picked === act.wrong;
  const pick = (i) => { if (picked !== null) return; setPicked(i); record(learner.id, { item: null, skill: 'grammar', ok: i === act.wrong, ctx: act.id }); };
  return html`<${Fragment}>
    <${Body} label="Find the mistake" title="One word is in the wrong place. Tap it.">
      <div class="tiles" style="padding:12px 0">${act.words.map((w, i) => html`<button class="tile" style=${picked !== null && i === act.wrong ? 'border-color:var(--clay);background:var(--err-bg)' : ''} onClick=${() => pick(i)} lang="ig">${w}</button>`)}</div>
    <//>
    <${Foot}>${picked !== null ? html`<${Feedback} tone=${ok ? 'ok' : 'wrong'} title=${ok ? 'Found it' : 'The problem is: ' + act.words[act.wrong]}><p class="ig ig-s" lang="ig">${act.correct}</p><p class="small">${act.explain}</p><//><${Continue} onClick=${() => onDone({ skill: 'grammar', ok })}/>` : null}<//>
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
  return html`<${Fragment}>
    <${Body} label="Listening" title=${act.q}>
      ${noVoice ? html`<div class="dialogue">${act.lines.map((l, i) => html`<div class="dline"><span class="who">${i % 2 ? 'B' : 'A'}</span><p class="ig ig-m" lang="ig">${l.ig}</p></div>`)}</div><p class="small">${st.reason} Reading the conversation instead.</p>`
        : html`<div class="audio-row center-row" style="padding:8px 0"><button class=${'play-big' + (playing ? ' playing' : '')} onClick=${playAll} aria-label=${playing ? 'Stop' : 'Play the conversation'}><${Icon} name=${playing ? 'pause' : 'play'} size=${30}/></button><${Speed} rate=${rate} onChange=${setRate}/></div>
          <p class="small" style="text-align:center">${act.lines.length} lines between two speakers.</p>`}
      <${Choices} options=${act.options} state=${s} onPick=${pick}/>
      ${s.picked !== null ? html`<div class="dialogue card-note">${act.lines.map((l, i) => html`<div class="dline"><span class="who">${i % 2 ? 'B' : 'A'}</span><div><p class="ig ig-s" lang="ig">${l.ig}</p><p class="en en-m">${l.en}</p></div></div>`)}</div>` : null}
    <//>
    <${Foot}>${s.picked !== null ? html`<${Feedback} tone=${s.picked === act.answer ? 'ok' : 'wrong'} title=${s.picked === act.answer ? 'Right' : 'Answer: ' + act.options[act.answer]}/><${Continue} onClick=${() => onDone({ skill: 'listen', ok: s.picked === act.answer })}/>`
      : !heard && !noVoice ? html`<p class="small" style="text-align:center">Play the conversation, then answer.</p>` : null}<//>
  <//>`;
}

// ---------- Speaking: independent, answer-first ----------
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
  const personalHint = act.personal === 'name' ? (learner.name ? `Use your own name, ${learner.name}.` : 'Use your own name.') : act.personal === 'place' ? 'Say where you live.' : null;
  return html`<${Fragment}>
    <${Body} label=${young ? 'Your turn' : act.review ? 'Review: say it' : 'Say it in Igbo'}>
      ${!young ? html`<p class="d-m">${act.personal === 'name' ? 'Say: My name is …' : act.personal === 'place' ? 'Say: I live in …' : it.en}</p>` : null}
      ${personalHint ? html`<p class="small">${personalHint}</p>` : null}
      ${shown ? html`<${Phrase} text=${target} en=${young ? it.en : ''} size=${young ? 'xl' : 'l'} center=${young}/><div class="row ${young ? 'center-row' : ''}"><${Play} clip=${c} label="Hear it" kind="ghost" showStatus=${!young}/></div>` : null}
      <div style="padding:8px 0">${!rec ? html`<${Mic} young=${young} label=${young ? 'Tap and say it' : 'Tap and say it'} onResult=${(r) => { setRec(r); if (!young && !shown) { setShown(true); speak(c); } }}/>`
        : html`<div class="stack" style="align-items:center">${rec.spoke ? null : html`<p class="small">No voice was picked up.</p>`}
            <div class="row center-row"><${MyVoice} url=${rec.url}/><${Button} kind="text" onClick=${() => setRec(null)}>Record again<//></div></div>`}</div>
      ${!young && rec && !modelFirst ? html`<p class="small">Compare: hear yourself, then the model.</p>` : null}
    <//>
    <${Foot}>
      ${young ? html`<${Continue} onClick=${() => finish(null)} label="Next"/>`
        : rec ? html`<${RateSelf} onRate=${finish}/>`
        : html`<div class="row center-row">${!shown ? html`<${Button} kind="ghost" icon="ear" onClick=${() => { setModelFirst(true); reveal(); }}>Hear it first<//>` : null}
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
    <${Body} label="Question and answer" title="Answer out loud in Igbo.">
      <div class="phrase"><p class="ig ig-l" lang="ig">${q.ig}</p>${helped || rec ? html`<p class="en en-l">${q.en}</p>` : null}</div>
      <div class="row"><${Play} clip=${clip.item(act.item)} label="Hear the question" autoplay/></div>
      ${act.personal ? html`<p class="small">${act.personal === 'name' ? 'Answer with your own name.' : 'Answer with where you live.'}</p>` : null}
      ${!rec ? html`<${Mic} label="Tap and answer" onResult=${setRec}/>` : html`<div class="card-note"><p class="eyebrow">Possible answers</p>${answers.map((a) => html`<div class="example"><div class="grow"><p class="ig ig-m" lang="ig">${personal(a, learner)}</p><p class="en en-m">${a.en}</p></div><${Play} clip=${clip.item(a.id)} label="Hear it" mini showStatus=${false}/></div>`)}
        <div class="row"><${MyVoice} url=${rec.url}/></div></div>`}
    <//>
    <${Foot}>${rec ? html`<${RateSelf} onRate=${finish}/>` : html`<div class="row center-row">${!helped ? html`<${Button} kind="ghost" icon="help" onClick=${() => { setHelped(true); speak(clip.item(act.answers[0])); }}>Help me<//>` : null}<${Button} kind="text" onClick=${() => setRec({ spoke: true, url: null })}>I said it without the mic<//></div>`}
      ${helped && !rec ? html`<${Feedback} tone="info" title="One way to answer"><p class="ig ig-m" lang="ig">${personal(answers[0], learner)}</p><//>` : null}<//>
  <//>`;
}

// ---------- Tone perception ----------
function Tone({ act, learner, onDone }) {
  const a = item(act.ask);
  const opts = act.pair.map(item);
  const [s, set] = useState({ picked: null, answer: act.pair.indexOf(act.ask) });
  const c = clip.item(act.ask);
  const st = useClip(c);
  const pick = (i) => { set(Object.assign({}, s, { picked: i })); record(learner.id, { item: act.ask, skill: 'tone', ok: i === s.answer, ctx: 'tone' }); };
  return html`<${Fragment}>
    <${Body} label="Tone" title="Which word do you hear?">
      ${st.status === 'unavailable' ? html`<p class="small">${st.reason} Tone practice needs audio. You can skip this one.</p>` : html`<div class="audio-row center-row" style="padding:8px 0"><${Play} clip=${c} big autoplay label="Play"/></div>`}
      <${Choices} options=${opts} state=${s} onPick=${pick} igStyle render=${(o) => html`<span class="grow">${o.toneMarked}</span><span class="en en-m" style="font-family:var(--sans);font-weight:500">${o.en}</span>`}/>
    <//>
    <${Foot}>${s.picked !== null ? html`<${Feedback} tone=${s.picked === s.answer ? 'ok' : 'wrong'} title=${s.picked === s.answer ? 'Right' : `You heard ${a.toneMarked}, ${a.en}`}><p class="small">${a.toneMarked}: ${a.tones.map((t) => ({ H: 'high', L: 'low' })[t]).join(', ')}. <a href=${'#/pronounce/' + act.ask}>Open in Pronunciation Studio</a></p><//><${Continue} onClick=${() => onDone({ item: act.ask, skill: 'tone', ok: s.picked === s.answer })}/>`
      : st.status === 'unavailable' ? html`<${Continue} label="Skip" onClick=${() => onDone({ skill: 'tone', skipped: true })}/>` : null}<//>
  <//>`;
}

// ---------- Dotted letters ----------
function Letter({ act, learner, onDone }) {
  const it = item(act.item);
  const chars = [...it.ig.normalize('NFC')];
  const [s, set] = useState({ picked: null, answer: act.options.indexOf(act.answer) });
  const pick = (i) => { set(Object.assign({}, s, { picked: i })); record(learner.id, { item: act.item, skill: 'listen', ok: i === s.answer, ctx: 'letter' }); };
  return html`<${Fragment}>
    <${Body} label="Dotted or not?" title=${'Listen. Which letter starts “' + it.en + '”?'}>
      <div class="audio-row center-row"><${Play} clip=${clip.item(act.item)} big autoplay label="Play"/></div>
      <p class="gap-sentence" style="text-align:center" lang="ig"><span class="blank">${s.picked !== null ? chars[act.position] : '?'}</span>${chars.slice(act.position + 1).join('')}</p>
      <${Choices} options=${act.options} state=${s} onPick=${pick} igStyle/>
    <//>
    <${Foot}>${s.picked !== null ? html`<${Feedback} tone=${s.picked === s.answer ? 'ok' : 'wrong'} title=${s.picked === s.answer ? 'Right' : 'It is ' + act.answer}><p class="ig ig-m" lang="ig">${it.ig}</p><//><${Continue} onClick=${() => onDone({ item: act.item, skill: 'listen', ok: s.picked === s.answer })}/>` : null}<//>
  <//>`;
}

// ---------- Grammar note ----------
function GrammarCard({ act, onDone }) {
  const g = getGrammar(act.id);
  return html`<${Fragment}>
    <${Body} label="How it works" title=${g.title}>
      <div class="card-note">
        <p class="lede">${g.summary}</p>
        ${act.short ? null : g.body.map((p) => html`<p class="body">${p}</p>`)}
        <div>${g.examples.map((e) => { const it = item(e.item); return html`<div class="example"><div class="grow"><p class="ig ig-m" lang="ig">${it.toneMarked || it.ig}</p><p class="en en-m">${it.en}</p></div><${Play} clip=${clip.item(e.item)} label="Hear it" mini showStatus=${false}/></div>`; })}</div>
        ${g.source ? html`<p class="tiny">Source: ${g.source}</p>` : html`<p class="tiny">Draft explanation, pending review by an Igbo teacher.</p>`}
      </div>
    <//>
    <${Foot}><${Continue} onClick=${() => onDone({ skill: 'note' })} label="Got it"/><//>
  <//>`;
}

export const EXERCISES = { intro: Intro, listen: Listen, read: Read, situation: Situation, build: Build, type: TypeIt, gap: Gap, grammar: Grammar, fix: Fix, comprehension: Comprehension, speak: Speak, respond: Respond, tone: Tone, letter: Letter, 'grammar-card': GrammarCard };

export const LABEL = { intro: 'Listen and repeat', listen: 'Listen', read: 'Read', situation: 'In context', build: 'Build a sentence', type: 'Write', gap: 'Fill the gap', grammar: 'Grammar', fix: 'Error correction', comprehension: 'Listening', speak: 'Speak', respond: 'Question and answer', tone: 'Tone', letter: 'Dotted letters', 'grammar-card': 'Grammar note', conversation: 'Conversation' };

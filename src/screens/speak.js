import { html, useState, useEffect, useRef } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Shell } from '../ui/shell.js';
import { Button, Title, Section, Group, Item, Mic, MyVoice, Feedback, Keys, Waveform, Notice, Phrase, Play, DoneMark, LANG } from '../ui/components.js';
import { feel } from '../ui/feel.js';
import { C, conv as getConv, item, clip, personal, lesson, pack } from '../engine/content.js';
import { checkWritten, reasonText } from '../engine/check.js';
import { record, recordSpeech, setLast, vocabulary } from '../engine/learner.js';
import { convStatus } from '../engine/plan.js';
import { isYoung } from '../engine/builder.js';
import { store } from '../core/store.js';
import { now } from '../core/clock.js';
import { speak, stop as stopVoice } from '../speech/voice.js';

export function SpeakHub({ learner }) {
  const lid = learner.id;
  const v = vocabulary(lid);
  return html`<${Shell} active="speak" dark>
    <div class="top"></div>
    <${Title} title="Speak" sub="Short conversations with a speaking partner. You answer out loud."/>
    <${Section} title="Conversations">
      <${Group}>${C.convList.map((c) => {
        const st = convStatus(lid, c);
        const runs = (store.progress(lid).convs[c.id] || {}).runs || [];
        const ul = lesson(c.unlock);
        return html`<${Item} href=${st === 'open' ? '#/speak/' + c.id : null} locked=${st !== 'open'} icon="speak" tone=${st === 'open' ? 'primary' : null} title=${c.title}
          detail=${st === 'open' ? `${c.setting}. About ${c.minutes} min.` : `Opens after the lesson ${ul.title}`} meta=${runs.length ? `Done ${runs.length}×` : null}/>`;
      })}<//>
    <//>
    <${Section} title="Speaking practice">
      <${Group}>
        <${Item} href=${v.met.length >= 4 ? '#/practise/speaking' : null} locked=${v.met.length < 4} icon="mic" tone=${v.met.length >= 4 ? 'accent' : null} title="Say it from memory" detail=${v.met.length >= 4 ? 'See the English, say it, then hear it.' : 'Opens after your first lesson.'}/>
        <${Item} href="#/pronounce" icon="tone" title="Tone studio" detail="Hear a word, record yourself and compare the pitch."/>
      <//>
    <//>
    <${Section} title="Free conversation">
      <${Notice}><strong>Not in this version.</strong> Free conversation needs speech recognition that understands learners, and a language model whose ${pack.name()} native speakers have checked. It's planned with Indigenius AI. Until then every conversation is a fixed script, so nothing you hear is made up on the spot.<//>
    <//>
  <//>`;
}

// Voice-first guided conversation. No avatar: the partner is a voice, drawn as live audio.
export function Conversation({ id, learner, embedded, onDone, exitTo = '#/speak' }) {
  const c = getConv(id);
  const young = isYoung(learner);
  const firstTime = !((store.progress(learner.id).convs[id] || {}).runs || []).length;
  const [ti, setTi] = useState(0);
  const [log, setLog] = useState([]);
  const [phase, setPhase] = useState('partner'); // partner | learner | confirm | summary
  const [showIg, setShowIg] = useState(true);
  const [showEn, setShowEn] = useState(learner.path !== 'speaking-focus');
  const [rate, setRate] = useState(1);
  const [helped, setHelped] = useState(false);
  const [rec, setRec] = useState(null);
  const [typing, setTyping] = useState(false);
  const [val, setVal] = useState('');
  const [fb, setFb] = useState(null);
  const [voiceOff, setVoiceOff] = useState(null);
  const [paused, setPaused] = useState(false);
  const [retry, setRetry] = useState(0);
  const tok = useRef(0);
  const turn = c.turns[ti];
  const turnRef = useRef(turn); turnRef.current = turn;
  useEffect(() => { document.body.classList.add('is-voice'); return () => document.body.classList.remove('is-voice'); }, []);

  const idxOf = (tid) => c.turns.findIndex((t) => t.id === tid);
  const advance = (nextId, ended) => {
    if (ended) return finish();
    const n = nextId ? idxOf(nextId) : ti + 1;
    if (n < 0 || n >= c.turns.length) return finish();
    setHelped(false); setRec(null); setTyping(false); setVal(''); setFb(null);
    setTi(n);
  };
  const finish = () => { stopVoice(); setPhase('summary'); };

  // Partner turns play, then hand over.
  useEffect(() => {
    if (!turn || phase === 'summary') return;
    const t = ++tok.current;
    if (turn.who === 'partner') {
      setPhase('partner');
      setLog((l) => [...l, { who: 'partner', ig: turn.ig, en: turn.en, clip: clip.conv(id, turn.id) }]);
      (async () => {
        setVoiceOff(null);
        const out = await speak(clip.conv(id, turn.id), { rate });
        if (t !== tok.current) return;
        if (out.status === 'unavailable') { setVoiceOff(out.reason); return; }
        if (!out.played) { setPaused(true); return; } // blocked or interrupted: wait for Resume
        await new Promise((r) => setTimeout(r, 500));
        if (t !== tok.current) return;
        advance(turn.next, turn.end);
      })();
    } else setPhase('learner');
    return () => { tok.current++; };
  }, [ti, retry]);
  // Interrupted: leaving the tab stops the partner. Coming back offers to resume.
  useEffect(() => {
    const v = () => { if (document.hidden && turnRef.current && turnRef.current.who === 'partner') { tok.current++; stopVoice(); setPaused(true); } };
    document.addEventListener('visibilitychange', v);
    return () => document.removeEventListener('visibilitychange', v);
  }, []);
  const resume = () => { setPaused(false); if (turn && turn.who === 'partner') { setLog((l) => l.slice(0, -1)); setRetry((r) => r + 1); } };
  useEffect(() => () => stopVoice(), []);

  const expectText = (e) => personal(item(e.item), learner);
  const commit = (e, how) => {
    const it = item(e.item);
    record(learner.id, { item: e.item, skill: 'converse', ok: true, ctx: { conv: id, helped, how } });
    if (how === 'spoken') recordSpeech(learner.id, { item: e.item, modelFirst: helped, rating: 'said', ctx: 'conversation' });
    setLog((l) => [...l, { who: 'you', ig: expectText(e), en: it.en, helped, how, clip: clip.item(e.item) }]);
    feel.right();
    advance(e.next, turn.end);
  };
  const notYet = () => {
    const e = turn.expect[0];
    record(learner.id, { item: e.item, skill: 'converse', ok: false, ctx: { conv: id, helped } });
    setHelped(true); setRec(null); setPhase('learner');
    setFb({ tone: 'info', title: 'One way to say it', ig: expectText(e) });
    speak(clip.item(e.item), { rate });
  };
  const help = () => { setHelped(true); const e = turn.expect[0]; setFb({ tone: 'info', title: 'One way to say it', ig: expectText(e) }); speak(clip.item(e.item), { rate }); };
  const checkTyped = () => {
    let best = null;
    for (const e of turn.expect) { const accepted = [item(e.item).ig, expectText(e), ...(item(e.item).accept || [])]; const r = checkWritten(val, accepted); if (r.result === 'correct' || (r.result === 'close' && !best)) { best = { e, r }; if (r.result === 'correct') break; } }
    if (best && best.r.result === 'correct') { record(learner.id, { item: best.e.item, skill: 'recall', ok: true, given: val, ctx: 'conversation' }); commit(best.e, 'typed'); return; }
    if (best) { record(learner.id, { item: best.e.item, skill: 'recall', ok: 'close', reason: best.r.reason, given: val, ctx: 'conversation' }); setFb({ tone: 'close', title: 'Almost. ' + (reasonText(best.r.reason) || '').replace(/^Almost\. /, ''), ig: best.r.expected, accept: best.e }); return; }
    const e = turn.expect[0];
    record(learner.id, { item: e.item, skill: 'recall', ok: false, given: val, ctx: 'conversation' });
    setFb({ tone: 'wrong', title: "That's not what fits here. One way:", ig: expectText(e) });
  };
  const replayPartner = () => { const p = [...c.turns.slice(0, ti)].reverse().find((t) => t.who === 'partner'); p && speak(clip.conv(id, p.id), { rate }); };

  if (phase === 'summary') return html`<${ConvSummary} c=${c} learner=${learner} log=${log} embedded=${embedded} onDone=${onDone} exitTo=${exitTo} onRetry=${() => { setLog([]); setHelped(false); setRec(null); setFb(null); setTyping(false); setPhase('partner'); setTi(-1); setTimeout(() => setTi(0), 0); }}/>`;
  const partnerNow = phase === 'partner' && turn && turn.who === 'partner';
  const lastPartner = [...log].reverse().find((x) => x.who === 'partner');
  const replies = c.turns.filter((t) => t.who === 'learner').length;
  return html`<div class="voice conv">
    <div class="conv-top">
      <a class="icon-btn" href=${exitTo} aria-label="Leave the conversation" onClick=${() => stopVoice()}><${Icon} name="close" size=${24}/></a>
      <div class="conv-title"><p>${c.title}</p><p>${c.setting}</p></div>
      <span class="conv-count" aria-label=${`${log.filter((x) => x.who === 'you').length} of ${replies} replies`}>${log.filter((x) => x.who === 'you').length}/${replies}</span>
    </div>
    <div class="conv-body">
      ${firstTime && ti === 0 ? html`<p class="t-small center-text">${c.turns[0].who === 'learner' ? 'You speak first. Answer out loud when it says your turn.' : "Listen to your partner, then answer out loud when it's your turn."}</p>` : null}
      <p class=${'conv-state' + (partnerNow && !voiceOff && !paused ? ' on' : phase === 'learner' ? ' mic' : '')} role="status"><span class="dot" aria-hidden="true"></span>${paused ? 'Paused' : voiceOff && partnerNow ? 'Audio unavailable' : partnerNow ? 'Partner speaking' : phase === 'confirm' ? 'Check your answer' : 'Your turn'}</p>
      <${Waveform} source=${partnerNow ? 'out' : 'in'} height=${88}/>
      ${lastPartner ? html`<div class="conv-line" key=${log.length} aria-live="polite">
        <p class="conv-who">${partnerNow ? 'Speaking' : 'They said'}</p>
        ${showIg ? html`<${Phrase} text=${lastPartner.ig} en=${showEn ? lastPartner.en : ''} size="l" clipId=${clip.conv(id, (c.turns.slice(0, ti + 1).reverse().find((t) => t.who === 'partner') || {}).id)}/>` : html`<p class="ph-l" aria-hidden="true">· · ·</p>${showEn ? html`<p class="ph-en l">${lastPartner.en}</p>` : null}`}
        ${voiceOff && partnerNow ? html`<p class="t-small">${voiceOff} Try the audio again, or read the line and continue.</p>` : null}
      </div>` : null}
      ${phase === 'learner' && turn.who === 'learner' ? html`<div class="conv-goal"><p>Your turn</p><p>${turn.goal}</p></div>` : null}
      ${fb ? html`<div class="sheet info" style="margin:0;border-radius:var(--r-l);animation:enter var(--t-nav) var(--e-out)"><${Feedback} tone=${fb.tone} title=${fb.title}><p class="ph-m" lang=${LANG()}>${fb.ig}</p>${fb.accept ? html`<div><${Button} kind="ghost" size="s" onClick=${() => commit(fb.accept, 'typed')}>Use this and continue<//></div>` : null}<//></div>` : null}
    </div>
    <div class="conv-foot">
      ${paused ? html`<div class="rowc"><${Button} kind="primary" icon="play" onClick=${resume}>Resume<//></div>` : null}
      ${partnerNow && !paused ? html`<div class="rowc">
          <${Button} kind="ghost" size="s" icon="replay" onClick=${() => speak(clip.conv(id, turn.id), { rate })}>Replay<//>
          <${Button} kind="ghost" size="s" onClick=${() => { const r = rate === 1 ? 0.75 : 1; setRate(r); speak(clip.conv(id, turn.id), { rate: r }); }}>${rate === 1 ? 'Slower' : 'Normal speed'}<//>
          ${voiceOff ? html`<${Button} kind="secondary" size="s" icon="replay" onClick=${() => { setLog((l) => l.slice(0, -1)); setRetry((r) => r + 1); }}>Try the audio again<//><${Button} kind="primary" size="s" onClick=${() => advance(turn.next, turn.end)}>Continue<//>` : null}</div>` : null}
      ${phase === 'learner' && turn.who === 'learner' && !rec && !typing && !paused ? html`
        <${Mic} label="Tap and answer" onResult=${(r) => { setRec(r); setPhase('confirm'); setFb(null); }}/>
        <div class="rowc">
          ${ti > 0 ? html`<${Button} kind="ghost" size="s" icon="replay" onClick=${replayPartner}>Replay<//>` : null}
          ${!helped ? html`<${Button} kind="ghost" size="s" icon="help" onClick=${help}>Show me<//>` : null}
          ${!young ? html`<${Button} kind="ghost" size="s" icon="keyboard" onClick=${() => { setTyping(true); setFb(null); }}>Type instead<//>` : null}
        </div>` : null}
      ${phase === 'confirm' && rec && !rec.spoke ? html`<p class="t-small center-text" role="status">Nothing was heard. Hold the phone a little closer and try again.</p>
        <div class="rowc"><${Button} kind="primary" icon="mic" onClick=${() => { setRec(null); setPhase('learner'); }}>Try again<//><${Button} kind="text" onClick=${() => setRec(Object.assign({}, rec, { spoke: true }))}>I did answer<//></div>` : null}
      ${phase === 'confirm' && rec && rec.spoke ? html`<p class="t-small center-text">The app can't understand speech yet. Which did you say?</p>
        <div class="choices">${turn.expect.map((e) => html`<button class="choice ig-choice" lang=${LANG()} onClick=${() => commit(e, 'spoken')}>${expectText(e)}</button>`)}
          <button class="choice" onClick=${notYet}>Something else, or I'm not sure</button></div>
        <div class="rowc"><${MyVoice} url=${rec.url}/><${Button} kind="text" size="s" onClick=${() => { setRec(null); setPhase('learner'); }}>Record again<//></div>` : null}
      ${typing && phase === 'learner' ? html`<div class="type-wrap"><input class="input answer" lang=${LANG()} value=${val} onInput=${(e) => setVal(e.target.value.normalize('NFC'))} onKeyDown=${(e) => { if (e.key === 'Enter' && val.trim()) checkTyped(); }} placeholder=${'Type your answer in ' + pack.name()} aria-label=${'Your answer in ' + pack.name()} autocomplete="off" spellcheck="false"/>
        <${Keys} onKey=${(k) => setVal((val + k).normalize('NFC'))}/>
        <div class="rowc"><${Button} kind="primary" disabled=${!val.trim()} onClick=${checkTyped}>Send<//><${Button} kind="text" onClick=${() => { setTyping(false); setFb(null); }}>Speak instead<//></div></div>` : null}
      <div class="toggles" role="group" aria-label="Help">
        <button class="toggle" aria-pressed=${showIg} onClick=${() => setShowIg(!showIg)}>${pack.name()} text</button>
        <button class="toggle" aria-pressed=${showEn} onClick=${() => setShowEn(!showEn)}>English</button>
      </div>
    </div>
  </div>`;
}

function ConvSummary({ c, learner, log, embedded, onDone, exitTo, onRetry }) {
  const yours = log.filter((x) => x.who === 'you');
  const own = yours.filter((x) => !x.helped).length;
  useEffect(() => {
    store.update(() => { const p = store.progress(learner.id); const s = p.convs[c.id] || (p.convs[c.id] = { runs: [] }); s.done = true; s.runs.push({ at: now(), turns: yours.length, independent: own }); });
    setLast(learner.id, { kind: 'conversation', id: c.id, title: c.title });
    feel.done();
  }, []);
  const practise = yours.filter((x) => x.helped);
  return html`<div class="ob">
    <div class="ob-top"></div>
    <div class="ob-body">
      <div class="done-wrap"><${DoneMark}/>
        <h1 class="t-h1">${own === yours.length ? 'You held the whole conversation' : 'Conversation complete'}</h1>
        <p class="t-lede">${own} of ${yours.length} replies without help.${practise.length ? ' The ones you needed help with come back in review.' : ''}</p></div>
      <${Section} title="What was said" note="Play any line to hear it again."><div class="transcript">${log.map((x) => html`<div class=${'tline' + (x.who === 'you' ? ' you' : '')}><div class="example"><div class="grow"><p class="who">${x.who === 'you' ? 'You' + (x.helped ? ', with help' : x.how === 'typed' ? ', typed' : '') : 'Partner'}</p><p class="ph-s" lang=${LANG()}>${x.ig}</p><p class="t-small">${x.en}</p></div>${x.clip ? html`<${Play} clip=${x.clip} mini label=${'Hear ' + x.en}/>` : null}</div></div>`)}</div><//>
    </div>
    <div class="ob-foot">
      ${embedded ? html`<${Button} full size="l" onClick=${() => onDone({ skill: 'converse', ok: own === yours.length })}>Continue<//>`
        : html`<${Button} full size="l" href="#/learn">Back to Learn<//><${Button} full kind="text" onClick=${onRetry}>Try it again<//>`}
    </div>
  </div>`;
}

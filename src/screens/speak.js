import { html, useState, useEffect, useRef } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Shell } from '../ui/shell.js';
import { Button, PageHead, Section, LRow, Mic, MyVoice, Feedback, Keys, Waveform, Notice, Play } from '../ui/components.js';
import { C, conv as getConv, item, clip, personal, lesson } from '../engine/content.js';
import { checkWritten, REASON_TEXT } from '../engine/check.js';
import { record, recordSpeech, setLast, vocabulary } from '../engine/learner.js';
import { convStatus } from '../engine/plan.js';
import { isYoung } from '../engine/builder.js';
import { store } from '../core/store.js';
import { now } from '../core/clock.js';
import { speak, stop as stopVoice, getClip } from '../speech/voice.js';
import { can } from '../speech/registry.js';

export function SpeakHub({ learner }) {
  const lid = learner.id;
  const v = vocabulary(lid);
  return html`<${Shell} active="speak">
    <${PageHead} eyebrow="Speak" title="Let's talk." lede="Guided conversations with a speaking partner. You answer out loud; the partner responds. Turn on English help when you need it."/>
    <${Section} title="Guided conversations">
      <div class="list">${C.convList.map((c) => {
        const st = convStatus(lid, c);
        const runs = (store.progress(lid).convs[c.id] || {}).runs || [];
        const ul = lesson(c.unlock);
        return html`<${LRow} href=${st === 'open' ? '#/speak/' + c.id : null} locked=${st !== 'open'} icon="speak" dark=${st === 'open'} title=${c.title}
          detail=${st === 'open' ? `${c.setting} · about ${c.minutes} min` : `Opens after lesson ${ul.n} of unit ${ul.unit.slice(1)}: ${ul.title}`} meta=${runs.length ? `Done ${runs.length}×` : null}/>`;
      })}</div>
    <//>
    <${Section} title="Speaking practice">
      <div class="list">
        <${LRow} href="#/practise/speaking" icon="mic" title="Say it from memory" detail=${v.met.length >= 4 ? 'Phrases you have met, from an English cue. You speak first, then hear it.' : 'Opens after your first lesson.'} locked=${v.met.length < 4}/>
        <${LRow} href="#/pronounce" icon="tone" title="Pronunciation Studio" detail="Dotted vowels, tone and rhythm, with your recording beside the model."/>
      </div>
    <//>
    <${Section} title="Open conversation">
      <${Notice}><strong>Not in this version.</strong> Free conversation needs two things that are not reliable for Igbo yet: speech recognition that can understand learners, and a language model whose Igbo has been checked by native speakers. This is planned with Indigenius AI once access is agreed. Until then, every conversation here is a fixed script, so nothing you hear is invented on the spot.<//>
    <//>
  <//>`;
}

// Voice-first guided conversation. No avatar: the partner is a voice, shown as live audio.
export function Conversation({ id, learner, embedded, onDone, exitTo = '#/speak' }) {
  const c = getConv(id);
  const young = isYoung(learner);
  const firstTime = !((store.progress(learner.id).convs[id] || {}).runs || []).length;
  const [ti, setTi] = useState(0);
  const [log, setLog] = useState([]);
  const [phase, setPhase] = useState('partner'); // partner | learner | confirm | typed | summary
  const [showIg, setShowIg] = useState(true);
  const [showEn, setShowEn] = useState(learner.path !== 'speaking-focus');
  const [rate, setRate] = useState(1);
  const [helped, setHelped] = useState(false);
  const [rec, setRec] = useState(null);
  const [typing, setTyping] = useState(false);
  const [val, setVal] = useState('');
  const [fb, setFb] = useState(null);
  const [voiceOff, setVoiceOff] = useState(null);
  const tok = useRef(0);
  const turn = c.turns[ti];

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
      setLog((l) => [...l, { who: 'partner', ig: turn.ig, en: turn.en }]);
      (async () => {
        const out = await speak(clip.conv(id, turn.id), { rate });
        if (t !== tok.current) return;
        if (out.status === 'unavailable') { setVoiceOff(out.reason); return; }
        await new Promise((r) => setTimeout(r, 500));
        if (t !== tok.current) return;
        advance(turn.next, turn.end);
      })();
    } else setPhase('learner');
    return () => { tok.current++; };
  }, [ti]);
  useEffect(() => () => stopVoice(), []);

  const expectText = (e) => personal(item(e.item), learner);
  const commit = (e, how) => {
    const it = item(e.item);
    record(learner.id, { item: e.item, skill: 'converse', ok: true, ctx: { conv: id, helped, how } });
    if (how === 'spoken') recordSpeech(learner.id, { item: e.item, modelFirst: helped, rating: 'said', ctx: 'conversation' });
    setLog((l) => [...l, { who: 'you', ig: expectText(e), en: it.en, helped, how }]);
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
    if (best) { record(learner.id, { item: best.e.item, skill: 'recall', ok: 'close', reason: best.r.reason, given: val, ctx: 'conversation' }); setFb({ tone: 'close', title: REASON_TEXT[best.r.reason], ig: best.r.expected, accept: best.e }); return; }
    const e = turn.expect[0];
    record(learner.id, { item: e.item, skill: 'recall', ok: false, given: val, ctx: 'conversation' });
    setFb({ tone: 'wrong', title: 'Not what the partner expects here. One way:', ig: expectText(e) });
  };

  if (phase === 'summary') return html`<${ConvSummary} c=${c} learner=${learner} log=${log} embedded=${embedded} onDone=${onDone} exitTo=${exitTo} onRetry=${() => { setLog([]); setHelped(false); setRec(null); setFb(null); setTyping(false); setPhase('partner'); setTi(-1); setTimeout(() => setTi(0), 0); }}/>`;
  const partnerNow = phase === 'partner' && turn && turn.who === 'partner';
  const lastPartner = [...log].reverse().find((x) => x.who === 'partner');
  return html`<div class="conv">
    <div class="player-top">
      <a class="icon-btn" href=${exitTo} aria-label="Leave the conversation" onClick=${() => stopVoice()}><${Icon} name="close"/></a>
      <div class="conv-title"><p>${c.title}</p><p>${c.setting}</p></div>
      <span class="count" aria-label="Your replies so far">${log.filter((x) => x.who === 'you').length} of ${c.turns.filter((t) => t.who === 'learner').length}</span>
    </div>
    <div class="conv-body">
      ${firstTime && ti === 0 && phase === 'partner' ? html`<p class="small" style="color:var(--night-muted);text-align:center">A guided conversation. Listen, then answer out loud when it is your turn.</p>` : null}
      <div style="padding:4px 0"><${Waveform} source=${partnerNow ? 'out' : 'in'} color=${partnerNow ? '#7CC3CC' : '#E7B54A'} idle="#2A3A33" height=${96} large/></div>
      <div class="conv-line" aria-live="polite">
        <p class="eyebrow">${partnerNow ? 'Speaking' : 'Partner said'}</p>
        ${lastPartner ? html`${showIg ? html`<p class="ig ig-l" lang="ig">${lastPartner.ig}</p>` : html`<p class="ig ig-l" aria-hidden="true">· · ·</p>`}${showEn ? html`<p class="en en-l">${lastPartner.en}</p>` : null}` : null}
        ${voiceOff && partnerNow ? html`<p class="small" style="color:var(--night-muted)">${voiceOff} Read the line, then continue.</p>` : null}
      </div>
      ${phase === 'learner' && turn.who === 'learner' ? html`<div class="conv-goal"><p class="eyebrow">Your turn</p><p>${turn.goal}</p></div>` : null}
      ${fb ? html`<${Feedback} tone=${fb.tone} title=${fb.title}><p class="ig ig-m" lang="ig">${fb.ig}</p>${fb.accept ? html`<div class="row"><${Button} kind="ghost" size="s" onClick=${() => commit(fb.accept, 'typed')}>Use this and continue<//></div>` : null}<//>` : null}
    </div>
    <div class="conv-foot"><div class="conv-foot-in">
      ${partnerNow ? html`<div class="row center-row">
          <${Button} kind="ghost" size="s" icon="replay" onClick=${() => speak(clip.conv(id, turn.id), { rate })}>Replay<//>
          <${Button} kind="ghost" size="s" onClick=${() => { setRate(rate === 1 ? 0.75 : 1); speak(clip.conv(id, turn.id), { rate: rate === 1 ? 0.75 : 1 }); }}>${rate === 1 ? 'Slower' : 'Normal speed'}<//>
          ${voiceOff ? html`<${Button} kind="inverse" size="s" onClick=${() => advance(turn.next, turn.end)}>Continue<//>` : null}</div>` : null}
      ${phase === 'learner' && turn.who === 'learner' && !rec && !typing ? html`
        <${Mic} label="Tap and answer" onResult=${(r) => { setRec(r); setPhase('confirm'); setFb(null); }}/>
        <div class="row center-row">
          <${Button} kind="ghost" size="s" icon="replay" onClick=${() => { const p = [...c.turns.slice(0, ti)].reverse().find((t) => t.who === 'partner'); p && speak(clip.conv(id, p.id), { rate }); }}>Replay partner<//>
          ${!helped ? html`<${Button} kind="ghost" size="s" icon="help" onClick=${help}>Show me<//>` : null}
          ${!young ? html`<${Button} kind="ghost" size="s" icon="keyboard" onClick=${() => { setTyping(true); setFb(null); }}>Type<//>` : null}
        </div>` : null}
      ${phase === 'confirm' && rec ? html`<p class="small" style="color:var(--night-muted);text-align:center">The app cannot yet understand Igbo speech, so tell it what you said.</p>
        <div class="choices">${turn.expect.map((e) => html`<button class="choice ig-choice" lang="ig" onClick=${() => commit(e, 'spoken')}>${expectText(e)}</button>`)}
          <button class="choice" onClick=${notYet}>Something else, or not sure</button></div>
        <div class="row center-row"><${MyVoice} url=${rec.url}/><${Button} kind="text" onClick=${() => { setRec(null); setPhase('learner'); }}>Record again<//></div>` : null}
      ${typing && phase === 'learner' ? html`<div class="type-wrap"><input class="type-input" lang="ig" value=${val} onInput=${(e) => setVal(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter' && val.trim()) checkTyped(); }} placeholder="Type your answer in Igbo" aria-label="Your answer in Igbo" autocomplete="off" spellcheck="false"/>
        <${Keys} onKey=${(k) => setVal(val + k)}/>
        <div class="row"><${Button} kind="inverse" disabled=${!val.trim()} onClick=${checkTyped}>Send<//><${Button} kind="text" onClick=${() => { setTyping(false); setFb(null); }}>Speak instead<//></div></div>` : null}
      <div class="toggles" role="group" aria-label="Help">
        <button class=${'pill' + (showIg ? ' on' : '')} aria-pressed=${showIg} onClick=${() => setShowIg(!showIg)}>Igbo text</button>
        <button class=${'pill' + (showEn ? ' on' : '')} aria-pressed=${showEn} onClick=${() => setShowEn(!showEn)}>English help</button>
      </div>
    </div></div>
  </div>`;
}

function ConvSummary({ c, learner, log, embedded, onDone, exitTo, onRetry }) {
  const yours = log.filter((x) => x.who === 'you');
  const own = yours.filter((x) => !x.helped).length;
  useEffect(() => {
    store.update((d) => { const p = d.progress[learner.id]; const s = p.convs[c.id] || (p.convs[c.id] = { runs: [] }); s.done = true; s.runs.push({ at: now(), turns: yours.length, independent: own }); });
    setLast(learner.id, { kind: 'conversation', id: c.id, title: c.title });
  }, []);
  const practise = yours.filter((x) => x.helped);
  return html`<div class="ob" style="gap:28px">
    <div class="done-mark"><${Icon} name="check" size=${28}/></div>
    <header class="page-head"><p class="eyebrow">Conversation · ${c.title}</p><h1 class="d-l">${own === yours.length ? 'You held the whole conversation.' : 'Conversation complete.'}</h1>
      <p class="lede">${own} of ${yours.length} replies without help.${practise.length ? ' The ones you needed help with are in your review.' : ''}</p></header>
    <section class="section"><h2 class="h-sec">Transcript</h2><div class="transcript">${log.map((x) => html`<div class=${'tline' + (x.who === 'you' ? ' you' : '')}><span class="who">${x.who === 'you' ? 'You' + (x.helped ? ' · with help' : x.how === 'typed' ? ' · typed' : '') : 'Partner'}</span><p class="ig ig-s" lang="ig">${x.ig}</p><p class="en en-m">${x.en}</p></div>`)}</div></section>
    <div class="ob-foot">
      ${embedded ? html`<${Button} full size="l" onClick=${() => onDone({ skill: 'converse', ok: own === yours.length })} iconRight="next">Continue<//>`
        : html`<${Button} full size="l" href="#/today">Back to Today<//><${Button} full kind="secondary" size="l" onClick=${onRetry}>Try it again<//>`}
    </div>
  </div>`;
}

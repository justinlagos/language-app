import { html, useState, useMemo } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Button, Phrase, Play, Mic, MyVoice, Keys, Feedback, Notice } from '../ui/components.js';
import { C, item, clip } from '../engine/content.js';
import { COMPREHENSION, SPEAKING, MOTIVATIONS, COMMITMENT, place } from '../engine/discovery.js';
import { tiles, rng } from '../engine/builder.js';
import { checkWritten, words } from '../engine/check.js';
import { record, recordSpeech, expose, setLesson } from '../engine/learner.js';
import { store } from '../core/store.js';
import { go } from '../core/router.js';
import { now } from '../core/clock.js';
import { speak, stop as stopVoice, getClip, peekClip } from '../speech/voice.js';

export function Welcome() {
  const learners = store.learners();
  return html`<div class="welcome">
    <div class="welcome-hero">
      <div class="row between"><span class="wordmark" lang="ig">nnọọ. <small>Working name</small></span>${learners.length ? html`<a class="btn btn-text" href="#/profiles">Switch learner</a>` : null}</div>
      <div class="stack" style="gap:14px">
        <p class="eyebrow">Igbo · Asụsụ Igbo</p>
        <h1 class="d-xl">Learn to understand, speak and build sentences in Igbo.</h1>
        <p class="lede">A structured course for children and adults: listening, speaking, reading, writing and real conversation, with tone taught properly.</p>
      </div>
      <div class="welcome-phrase">
        <div class="row between"><div><p class="ig ig-xl" lang="ig">Nnọọ.</p><p class="en en-l">Welcome.</p></div><${Play} clip=${clip.item('nnoo')} big label="Hear it"/></div>
      </div>
      <ul class="pillars">
        <li><b>01</b>For people who understand Igbo but find it hard to reply.</li>
        <li><b>02</b>Tone and the dotted vowels, taught and practised.</li>
        <li><b>03</b>You speak, build and write in every lesson, not just tap answers.</li>
        <li><b>04</b>Separate profiles for each person in the family.</li>
      </ul>
    </div>
    <div class="welcome-foot">
      ${learners.length ? html`<${Button} full size="l" href="#/today">Continue as ${store.learner().name || 'learner'}<//>` : html`<${Button} full size="l" href="#/start" iconRight="next">Get started<//>`}
      ${learners.length ? html`<${Button} full kind="secondary" size="l" href="#/start">Add another learner<//>` : null}
      <p class="tiny">No account needed to try. Progress stays on this device. All Igbo in this version is an unreviewed draft and is labelled as such.</p>
    </div>
  </div>`;
}

const STEPS_SELF = ['language', 'who', 'about', 'comp', 'speak', 'why', 'time', 'offer'];
const STEPS_CHILD = ['language', 'who', 'child', 'time'];

export function Onboarding({ forChild }) {
  const [d, setD] = useState({ language: 'ig', who: forChild ? 'child' : null, age: null, name: '', place: '', comp: null, speak: null, why: [], minutes: 10 });
  const [step, setStep] = useState(forChild ? 2 : 0);
  const [check, setCheck] = useState(null); // null | 'running' | answers[]
  const steps = d.who === 'child' ? STEPS_CHILD : STEPS_SELF;
  const s = steps[step];
  const set = (patch) => setD(Object.assign({}, d, patch));
  const next = () => setStep(step + 1);
  const back = () => (step === 0 ? go('/') : setStep(step - 1));

  if (check === 'running') return html`<${Discovery} name=${d.name} onDone=${(ans) => setCheck(ans)} onQuit=${() => setCheck([])}/>`;
  if (Array.isArray(check)) return html`<${Result} d=${d} answers=${check}/>`;

  const Opt = ({ on, onClick, mark, title, detail, disabled }) => html`<button class=${'opt' + (on ? ' on' : '')} onClick=${onClick} disabled=${disabled} aria-pressed=${on}>${mark ? html`<span class="opt-mark">${mark}</span>` : null}<span><strong>${title}</strong>${detail ? html`<small>${detail}</small>` : null}</span></button>`;
  const body = {
    language: html`<h1 class="d-l">Which language?</h1>
      <div class="opts"><${Opt} on=${d.language === 'ig'} onClick=${() => set({ language: 'ig' })} mark="Ig" title="Igbo" detail="Asụsụ Igbo · Standard Igbo"/>
        ${C.pack.otherLanguages.map((l) => html`<${Opt} disabled mark=${l.name.slice(0, 2)} title=${l.name} detail="Planned. Not available yet."/>`)}</div>`,
    who: html`<h1 class="d-l">Who is learning?</h1>
      <div class="opts"><${Opt} on=${d.who === 'adult'} onClick=${() => set({ who: 'adult', age: d.age === 'teen' ? 'teen' : 'adult' })} mark=${html`<${Icon} name="user"/>`} title="Me" detail="Teenagers and adults."/>
        <${Opt} on=${d.who === 'child'} onClick=${() => set({ who: 'child', age: null })} mark=${html`<${Icon} name="family"/>`} title="My child" detail="Ages 4 to 12. You set up the profile and stay in control."/></div>
      ${d.who === 'adult' ? html`<div class="field"><span class="label">Your age group</span><div class="opts grid2"><${Opt} on=${d.age === 'teen'} onClick=${() => set({ age: 'teen' })} title="13 to 17"/><${Opt} on=${d.age === 'adult'} onClick=${() => set({ age: 'adult' })} title="18 or over"/></div></div>` : null}`,
    about: html`<h1 class="d-l">A little about you</h1><p class="lede">Used to personalise practice, like saying your own name and where you live in Igbo.</p>
      <div class="field"><label for="nm">First name</label><input id="nm" value=${d.name} onInput=${(e) => set({ name: e.target.value })} autocomplete="given-name" maxlength="30"/></div>
      <div class="field"><label for="pl">Town or city you live in (optional)</label><input id="pl" value=${d.place} onInput=${(e) => set({ place: e.target.value })} autocomplete="address-level2" maxlength="30" placeholder="For example, London"/></div>`,
    child: html`<h1 class="d-l">About your child</h1><p class="lede">Only a first name and an age group. No email, surname or birthday.</p>
      <div class="field"><label for="cn">First name or nickname (optional)</label><input id="cn" value=${d.name} onInput=${(e) => set({ name: e.target.value })} maxlength="20"/></div>
      <div class="field"><span class="label">Age group</span><div class="opts"><${Opt} on=${d.age === 'young'} onClick=${() => set({ age: 'young' })} title="4 to 7" detail="Spoken instructions, no typing, short sessions."/><${Opt} on=${d.age === 'child'} onClick=${() => set({ age: 'child' })} title="8 to 12" detail="Reading and writing included, short grammar notes."/></div></div>`,
    comp: html`<h1 class="d-l">How much Igbo do you understand?</h1><div class="opts">${COMPREHENSION.map((o) => html`<${Opt} on=${d.comp === o.id} onClick=${() => set({ comp: o.id })} title=${o.title} detail=${o.detail}/>`)}</div>`,
    speak: html`<h1 class="d-l">And how much can you say?</h1><div class="opts">${SPEAKING.map((o) => html`<${Opt} on=${d.speak === o.id} onClick=${() => set({ speak: o.id })} title=${o.title} detail=${o.detail}/>`)}</div>`,
    why: html`<h1 class="d-l">What are you learning for?</h1><p class="lede">Choose any. This shapes which conversations come first as the course grows.</p>
      <div class="opts">${MOTIVATIONS.map((o) => html`<${Opt} on=${d.why.includes(o.id)} onClick=${() => set({ why: d.why.includes(o.id) ? d.why.filter((x) => x !== o.id) : [...d.why, o.id] })} title=${o.title}/>`)}</div>`,
    time: html`<h1 class="d-l">${d.who === 'child' ? 'Daily time' : 'How much time a day?'}</h1><p class="lede">Short and regular beats long and rare. Today's plan fits this.</p>
      <div class="opts grid2">${COMMITMENT.filter((m) => d.who !== 'child' || m <= 15).map((m) => html`<${Opt} on=${d.minutes === m} onClick=${() => set({ minutes: m })} title=${m + ' minutes'} detail=${{ 5: 'One short lesson', 10: 'A lesson and review', 15: 'Plus speaking', 20: 'Plus listening' }[m]}/>`)}</div>`,
    offer: html`<h1 class="d-l">Find your starting point</h1>
      <p class="lede">A short check: listen to a few phrases, build two sentences, write one word, and answer one question out loud. About four minutes. It stops early if it gets too hard.</p>
      <${Notice}>Skip it and you start at the beginning. ${d.comp === 'much' || d.comp === 'fluent' ? html`<strong>Recommended for you:</strong> you said you understand a lot, and the check lets the course skip what you already know.` : ''}<//>`
  }[s];
  const ok = { language: !!d.language, who: d.who === 'child' || (d.who === 'adult' && d.age), about: d.name.trim().length > 0, child: !!d.age, comp: !!d.comp, speak: !!d.speak, why: true, time: !!d.minutes, offer: true }[s];
  const finishChild = () => { create(d, null); go('/today'); };
  return html`<div class="ob">
    <div class="row between nowrap"><button class="back" onClick=${back}><${Icon} name="back" size=${20}/>Back</button><span class="count">${step + 1} of ${steps.length}</span></div>
    <div class="ob-steps" aria-hidden="true">${steps.map((_, i) => html`<i class=${i <= step ? 'on' : ''}></i>`)}</div>
    <div class="stack-l">${body}</div>
    <div class="ob-foot">
      ${s === 'offer' ? html`<${Button} full size="l" onClick=${() => setCheck('running')}>Take the check<//><${Button} full kind="secondary" size="l" onClick=${() => setCheck([])}>Skip and start at the beginning<//>`
        : s === 'time' && d.who === 'child' ? html`<${Button} full size="l" disabled=${!ok} onClick=${finishChild}>Create profile and start<//>`
        : html`<${Button} full size="l" disabled=${!ok} onClick=${next} iconRight="next">Continue<//>`}
    </div>
  </div>`;
}

function create(d, result) {
  const learner = store.addLearner({
    kind: d.who === 'child' ? 'child' : 'adult', age: d.age, name: d.name.trim(), place: d.place.trim() || null, language: d.language,
    comp: d.comp, speak: d.speak, why: d.why, minutes: d.minutes,
    path: result ? result.path : 'standard', category: result ? result.category : (d.who === 'child' ? 'new' : null), known: result ? result.known : []
  });
  if (result) {
    store.update((x) => { x.progress[learner.id].discovery = { at: now(), result }; });
    if (result.known.length) expose(learner.id, result.known);
    result.testedOut.forEach((id) => setLesson(learner.id, id, { status: 'tested-out', at: now() }));
  }
  return learner;
}

function Result({ d, answers }) {
  const r = useMemo(() => place({ answers, self: { comp: d.comp, speak: d.speak } }), []);
  const start = () => {
    const l = create(d, r);
    // The check's answers are real evidence: they go into the new learner's model.
    answers.forEach((a) => {
      const di = C.discovery.find((x) => x.id === a.id);
      if (!di) return;
      if (di.skill === 'speak') recordSpeech(l.id, { item: di.item, modelFirst: false, rating: a.rating, ctx: 'discovery' });
      else record(l.id, { item: di.item, skill: di.skill === 'construct' ? 'construct' : di.skill, ok: a.ok, ctx: 'discovery' });
    });
    go('/today');
  };
  return html`<div class="ob">
    <p class="eyebrow">${r.tookCheck ? 'Your result' : 'Your starting point'}</p>
    <h1 class="d-l">${r.label}</h1>
    <p class="lede">${r.explain}</p>
    ${r.tookCheck ? html`<div class="result-grid">
      <div><span class="num">${r.listening.ok}<span style="font-size:18px;color:var(--muted)">/${r.listening.n}</span></span><span class="small">Understood when listening or reading</span></div>
      <div><span class="num">${r.production.ok}<span style="font-size:18px;color:var(--muted)">/${r.production.n}</span></span><span class="small">Sentences built or words written</span></div>
    </div><p class="tiny">From ${answers.length} answers in the check. These are counts of what you did, not a test score. Speaking was self-reported.</p>` : html`<p class="small">Based on what you told us. You can take the check later from Progress.</p>`}
    <section class="section"><h2 class="h-sec">Where you start</h2>
      <p class="body">Unit 1, Greetings and introductions${r.testedOut.length ? `, with ${r.testedOut.length} lessons marked as known` : ''}. ${r.path === 'speaking-focus' ? 'Lessons are in speaking focus: you try to say each phrase first, then hear it.' : 'Each new phrase is heard first, then practised.'}</p></section>
    <div class="ob-foot"><${Button} full size="l" onClick=${start} iconRight="next">Start learning<//><p class="tiny">You can change your starting point and speaking focus in Settings.</p></div>
  </div>`;
}

// The proficiency check itself.
function Discovery({ onDone, onQuit, name }) {
  const items = C.discovery;
  const [i, setI] = useState(0);
  const [ans, setAns] = useState([]);
  const [misses, setMisses] = useState(0);
  const r = useMemo(() => rng(7), []);
  const di = items[i];
  const push = (a) => {
    const all = [...ans, Object.assign({ id: di.id }, a)];
    const m = a.ok === false || a.rating === 'notyet' ? misses + 1 : 0;
    setAns(all); setMisses(m);
    if (m >= 3 || i + 1 >= items.length) onDone(all); else setI(i + 1);
  };
  return html`<div class="ob">
    <div class="row between nowrap"><button class="back" onClick=${onQuit}><${Icon} name="close" size=${20}/>Stop the check</button><span class="count">${i + 1} of ${items.length}</span></div>
    <div class="ob-steps" aria-hidden="true">${items.map((_, k) => html`<i class=${k <= i ? 'on' : ''}></i>`)}</div>
    <${DiscoveryItem} key=${di.id} di=${di} r=${r} name=${name} onAnswer=${push}/>
  </div>`;
}

function DiscoveryItem({ di, r, onAnswer }) {
  const it = item(di.item);
  const [picked, setPicked] = useState(null);
  const [placed, setPlaced] = useState([]);
  const [val, setVal] = useState('');
  const [rec, setRec] = useState(null);
  const [noVoice, setNoVoice] = useState(false);
  const t = useMemo(() => (di.skill === 'construct' ? tiles(di.item, r) : []), []);
  useMemo(() => { if (di.skill === 'listen' && peekClip(clip.item(di.item)).status === 'unavailable') setNoVoice(true); }, []);
  if (di.skill === 'listen' || di.skill === 'read') return html`<div class="stack-l">
    <p class="eyebrow accent">${di.skill === 'listen' && !noVoice ? 'Listen' : 'Read'}</p><h1 class="d-m">What does this mean?</h1>
    ${di.skill === 'listen' && !noVoice ? html`<div class="audio-row center-row"><${Play} clip=${clip.item(di.item)} big autoplay label="Play" onPlayed=${(o) => o.status === 'unavailable' && setNoVoice(true)}/></div>` : html`<${Phrase} id=${di.item} showEn=${false} size="xl"/>`}
    ${noVoice && di.skill === 'listen' ? html`<p class="small">No voice is connected, so this is shown as text.</p>` : null}
    <div class="choices">${di.options.map((o, k) => html`<button class=${'choice' + (picked === k ? ' sel' : '')} onClick=${() => setPicked(k)}>${o}</button>`)}
      <button class=${'choice' + (picked === -1 ? ' sel' : '')} onClick=${() => setPicked(-1)}>I don't know</button></div>
    <${Button} full size="l" disabled=${picked === null} onClick=${() => onAnswer({ ok: picked === di.answer })}>Next<//></div>`;
  if (di.skill === 'construct') return html`<div class="stack-l">
    <p class="eyebrow accent">Build</p><h1 class="d-m">“${it.en}”</h1>
    <div class="answer-line">${placed.map((k, j) => html`<button class="tile placed" lang="ig" onClick=${() => setPlaced(placed.filter((_, q) => q !== j))}>${t[k]}</button>`)}</div>
    <div class="tiles">${t.map((w, k) => html`<button class=${'tile' + (placed.includes(k) ? ' used' : '')} disabled=${placed.includes(k)} lang="ig" onClick=${() => setPlaced([...placed, k])}>${w}</button>`)}</div>
    <div class="stack-s"><${Button} full size="l" disabled=${!placed.length} onClick=${() => onAnswer({ ok: checkWritten(placed.map((k) => t[k]).join(' '), [it.ig]).result === 'correct' })}>Next<//><${Button} kind="text" onClick=${() => onAnswer({ ok: false })}>I don't know<//></div></div>`;
  if (di.skill === 'recall') return html`<div class="stack-l">
    <p class="eyebrow accent">Write</p><h1 class="d-m">Write “${it.en}” in Igbo.</h1>
    <input class="type-input" lang="ig" value=${val} onInput=${(e) => setVal(e.target.value)} aria-label="Your answer" autocomplete="off" spellcheck="false"/>
    <${Keys} onKey=${(k) => setVal(val + k)}/>
    <div class="stack-s"><${Button} full size="l" disabled=${!val.trim()} onClick=${() => onAnswer({ ok: checkWritten(val, [it.ig, ...(it.accept || [])]).result !== 'wrong' })}>Next<//><${Button} kind="text" onClick=${() => onAnswer({ ok: false })}>I don't know<//></div></div>`;
  return html`<div class="stack-l">
    <p class="eyebrow accent">Speak</p><h1 class="d-m">${di.prompt}</h1>
    <div class="audio-row"><${Play} clip=${clip.item(di.item)} label="Hear the question"/></div>
    ${!rec ? html`<${Mic} label="Tap and answer" onResult=${setRec}/>` : html`<div class="row"><${MyVoice} url=${rec.url}/></div>`}
    <p class="small">The app cannot judge Igbo speech yet. Tell it honestly how it went.</p>
    <div class="rate"><button onClick=${() => onAnswer({ rating: 'said' })}>I answered it</button><button onClick=${() => onAnswer({ rating: 'close' })}>Partly</button><button onClick=${() => onAnswer({ rating: 'notyet' })}>I couldn't</button></div></div>`;
}

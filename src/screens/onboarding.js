import { html, useState, useMemo } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Button, Phrase, Play, Mic, MyVoice, Keys, Notice, ToneLine, Bar, LANG } from '../ui/components.js';
import { C, item, clip, LANGUAGES, PLANNED, language, pack } from '../engine/content.js';
import { LEVELS, place } from '../engine/discovery.js';
import { yorubaTokens } from '../engine/tones.js';
import { tiles, rng } from '../engine/builder.js';
import { checkWritten } from '../engine/check.js';
import { record, recordSpeech, expose, setLesson } from '../engine/learner.js';
import { store } from '../core/store.js';
import { go } from '../core/router.js';
import { now } from '../core/clock.js';
import { peekClip } from '../speech/voice.js';

export function Welcome() {
  const learners = store.learners();
  const current = store.learner();
  return html`<div class="welcome">
    <div class="top">${learners.length ? html`<span></span><a class="btn btn-text" href="#/profiles">Switch learner</a>` : html`<span></span>`}</div>
    <div class="welcome-body">
      <div class="welcome-head">
        <h1 class="t-display">Learn to speak Igbo and Yoruba</h1>
        <p class="t-lede">Short daily lessons for adults and children. You listen, speak and build sentences, and tone is taught from the first day.</p>
      </div>
      <div class="langs" role="list" aria-label="Choose a language">
        ${LANGUAGES.map((l) => html`<div class="lang-card" role="listitem">
          <a class="lc-link" href=${'#/start?lang=' + l.id} aria-label=${`Learn ${l.name}`}></a>
          <div class="lc-main"><span class="lc-name">${l.name}</span>
            <div class="lc-word">${l.id === 'yo' ? html`<${ToneLine} tokens=${yorubaTokens(l.welcome)} size="l" clipId=${`${l.id}:i.${l.welcomeItem}`}/>` : html`<p class="tl-text ph-l" lang=${l.id}>${l.welcome}</p>`}</div>
            <span class="lc-en">Welcome</span></div>
          <div class="lc-side"><span class="lc-hear"><${Play} clip=${`${l.id}:i.${l.welcomeItem}`} mini label=${`Hear ${l.welcome}, welcome in ${l.name}`}/></span><span class="lc-go" aria-hidden="true"><${Icon} name="next" size=${22}/></span></div>
        </div>`)}
        <p class="t-tiny">${PLANNED.join(', ').replace(/, ([^,]*)$/, ' and $1')} are planned.</p>
      </div>
    </div>
    <div class="welcome-foot">
      ${current ? html`<${Button} full size="l" href="#/learn">Continue as ${current.name || 'learner'}<//>` : null}
      <p class="t-tiny center-text">No account needed. Progress stays on this device. Every lesson is an unreviewed draft until native speakers check it.</p>
    </div>
  </div>`;
}

// Short by design: who, name, one level question, then an optional check.
export function Onboarding({ forChild, lang }) {
  const [d, setD] = useState({ language: lang || C.lang || 'ig', who: forChild ? 'child' : null, age: null, name: '', place: '', level: null });
  const [step, setStep] = useState(forChild ? 1 : 0);
  const [check, setCheck] = useState(null); // null | 'running' | answers[]
  const steps = d.who === 'child' ? ['who', 'child'] : ['who', 'name', 'level', 'check'];
  const s = steps[step];
  const set = (patch) => setD(Object.assign({}, d, patch));
  const next = () => setStep(step + 1);
  const back = () => (step === 0 || (forChild && step === 1) ? go(store.learner() ? '/you' : '/') : setStep(step - 1));
  const L = language(d.language);
  const lv = LEVELS.find((x) => x.id === d.level);
  const self = lv ? { comp: lv.comp, speak: lv.speak } : { comp: 'none', speak: 'none' };

  if (check === 'running') return html`<${Discovery} onDone=${(ans) => setCheck(ans)} onQuit=${() => setCheck([])}/>`;
  if (Array.isArray(check)) return html`<${Result} d=${d} self=${self} answers=${check}/>`;

  const Opt = ({ on, onClick, icon, title, detail }) => html`<button class="opt" onClick=${onClick} aria-pressed=${!!on}>
    ${icon ? html`<span class="opt-ico"><${Icon} name=${icon} size=${22}/></span>` : null}
    <span class="opt-main"><span class="opt-title">${title}</span>${detail ? html`<span class="opt-detail">${detail}</span>` : null}</span>
    <span class="opt-check" aria-hidden="true"><${Icon} name="check" size=${14}/></span></button>`;

  const body = {
    who: html`<h1 class="t-h1">Who's learning ${L.name}?</h1>
      <div class="opts"><${Opt} on=${d.who === 'adult'} onClick=${() => set({ who: 'adult', age: 'adult' })} icon="user" title="Me" detail="Teenagers and adults"/>
        <${Opt} on=${d.who === 'child'} onClick=${() => set({ who: 'child', age: null })} icon="family" title="My child" detail="Ages 4 to 12. You set it up and stay in control."/></div>`,
    name: html`<h1 class="t-h1">What should we call you?</h1>
      <div class="field"><label for="nm">First name</label><input id="nm" class="input" value=${d.name} onInput=${(e) => set({ name: e.target.value })} autocomplete="given-name" maxlength="30"/></div>
      <div class="field"><label for="pl">Where you live <span class="t-tiny">(optional)</span></label><input id="pl" class="input" value=${d.place} onInput=${(e) => set({ place: e.target.value })} autocomplete="address-level2" maxlength="30" placeholder="For example, London"/>
        <p class="t-tiny">You'll learn to say your own name and town in ${L.name}.</p></div>`,
    child: html`<h1 class="t-h1">About your child</h1>
      <div class="field"><label for="cn">First name or nickname <span class="t-tiny">(optional)</span></label><input id="cn" class="input" value=${d.name} onInput=${(e) => set({ name: e.target.value })} maxlength="20"/></div>
      <div class="field"><span class="label">Age</span><div class="opts"><${Opt} on=${d.age === 'young'} onClick=${() => set({ age: 'young' })} title="4 to 7" detail="Spoken instructions, no typing, short sessions"/><${Opt} on=${d.age === 'child'} onClick=${() => set({ age: 'child' })} title="8 to 12" detail="Reading and writing included"/></div></div>
      <p class="t-tiny">Only a first name and an age group. No email, surname or birthday.</p>`,
    level: html`<h1 class="t-h1">How much ${L.name} do you know?</h1>
      <div class="opts">${LEVELS.map((o) => html`<${Opt} on=${d.level === o.id} onClick=${() => set({ level: o.id })} title=${o.title} detail=${o.detail}/>`)}</div>`,
    check: html`<h1 class="t-h1">Find your starting point</h1>
      <p class="t-lede">A short check: listen to a few phrases, build two sentences, write one word and answer one question out loud. About four minutes. It stops early if it gets too hard.</p>
      ${['understand', 'speak'].includes(d.level) ? html`<${Notice}><strong>Recommended for you.</strong> You understand a lot already, and the check lets the course skip what you know.<//>` : null}`
  }[s];
  const ok = { who: !!d.who, name: d.name.trim().length > 0, child: !!d.age, level: !!d.level, check: true }[s];
  const finishChild = () => { create(d, null); go('/learn'); };
  const afterLevel = () => { if (d.level === 'new') { create(d, null, self); go('/learn'); } else next(); };
  return html`<div class="ob">
    <div class="ob-top"><button class="icon-btn" onClick=${back} aria-label="Back"><${Icon} name="back" size=${22}/></button><${Bar} value=${step + 1} max=${steps.length} label=${`Step ${step + 1} of ${steps.length}`}/></div>
    <div class="ob-body" key=${s}>${body}</div>
    <div class="ob-foot">
      ${s === 'check' ? html`<${Button} full size="l" onClick=${() => setCheck('running')}>Take the check<//><${Button} full kind="text" onClick=${() => setCheck([])}>Skip and start at the beginning<//>`
        : s === 'child' ? html`<${Button} full size="l" disabled=${!ok} onClick=${finishChild}>Create profile<//>`
        : s === 'level' ? html`<${Button} full size="l" disabled=${!ok} onClick=${afterLevel}>${d.level === 'new' ? 'Start learning' : 'Continue'}<//>`
        : html`<${Button} full size="l" disabled=${!ok} onClick=${next}>Continue<//>`}
    </div>
  </div>`;
}

function create(d, result, self) {
  const lv = LEVELS.find((x) => x.id === d.level);
  const learner = store.addLearner({
    kind: d.who === 'child' ? 'child' : 'adult', age: d.age, name: d.name.trim(), place: d.place.trim() || null, language: d.language,
    comp: lv ? lv.comp : null, speak: lv ? lv.speak : null, minutes: 10,
    path: result ? result.path : 'standard', category: result ? result.category : d.who === 'child' ? 'new' : d.level === 'new' ? 'new' : null, known: result ? result.known : []
  });
  if (result) {
    store.update(() => { store.progress(learner.id).discovery = { at: now(), result }; });
    if (result.known.length) expose(learner.id, result.known);
    result.testedOut.forEach((id) => setLesson(learner.id, id, { status: 'tested-out', at: now() }));
  }
  return learner;
}

function Result({ d, self, answers }) {
  const r = useMemo(() => place({ answers, self }), []);
  const start = () => {
    const l = create(d, r);
    // The check's answers are real evidence: they go into the new learner's model.
    answers.forEach((a) => {
      const di = C.discovery.find((x) => x.id === a.id);
      if (!di) return;
      if (di.skill === 'speak') recordSpeech(l.id, { item: di.item, modelFirst: false, rating: a.rating, ctx: 'discovery' });
      else record(l.id, { item: di.item, skill: di.skill === 'construct' ? 'construct' : di.skill, ok: a.ok, ctx: 'discovery' });
    });
    go('/learn');
  };
  return html`<div class="ob">
    <div class="ob-top"></div>
    <div class="ob-body">
      <p class="t-small">${r.tookCheck ? 'Your result' : 'Your starting point'}</p>
      <h1 class="t-h1">${r.label}</h1>
      <p class="t-lede">${r.explain}</p>
      ${r.tookCheck ? html`<div class="tally">
        <div><b>${r.listening.ok}/${r.listening.n}</b><span>understood when listening or reading</span></div>
        <div><b>${r.production.ok}/${r.production.n}</b><span>sentences built or words written</span></div>
      </div><p class="t-tiny">Counts of what you did in the check, not a test score. Speaking was your own rating.</p>` : null}
      <p class="t-body">You start at Unit 1, ${C.course.units[0].title.toLowerCase()}${r.testedOut.length ? `, with ${r.testedOut.length} lessons marked as known` : ''}. ${r.path === 'speaking-focus' ? 'You are on Understand to Speak: lessons ask you to say each phrase first, then you hear it.' : 'You hear each new phrase first, then practise it.'}</p>
    </div>
    <div class="ob-foot"><${Button} full size="l" onClick=${start}>Start learning<//><p class="t-tiny center-text">You can change this later in You, then Settings.</p></div>
  </div>`;
}

// The proficiency check.
function Discovery({ onDone, onQuit }) {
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
    <div class="ob-top"><button class="icon-btn" onClick=${onQuit} aria-label="Stop the check"><${Icon} name="close" size=${22}/></button><${Bar} value=${i} max=${items.length} label=${`Question ${i + 1} of ${items.length}`}/></div>
    <${DiscoveryItem} key=${di.id} di=${di} r=${r} onAnswer=${push}/>
  </div>`;
}

function DiscoveryItem({ di, r, onAnswer }) {
  const it = item(di.item);
  const [picked, setPicked] = useState(null);
  const [placed, setPlaced] = useState([]);
  const [val, setVal] = useState('');
  const [rec, setRec] = useState(null);
  const [noVoice, setNoVoice] = useState(() => di.skill === 'listen' && peekClip(clip.item(di.item)).status === 'unavailable');
  const t = useMemo(() => (di.skill === 'construct' ? tiles(di.item, r) : []), []);
  const Body = ({ children }) => html`<div class="ob-body">${children}</div>`;
  const Foot = ({ children }) => html`<div class="ob-foot">${children}</div>`;
  if (di.skill === 'listen' || di.skill === 'read') return html`<${Body}>
      <h1 class="ask">What does this mean?</h1>
      ${di.skill === 'listen' && !noVoice ? html`<div class="stage"><${Play} clip=${clip.item(di.item)} big autoplay label="Play" onPlayed=${(o) => o.status === 'unavailable' && setNoVoice(true)}/></div>` : html`<${Phrase} id=${di.item} showEn=${false} size="xl" center/>`}
      ${noVoice && di.skill === 'listen' ? html`<p class="t-small center-text">No voice is connected, so this is shown as text.</p>` : null}
      <div class="choices">${di.options.map((o, k) => html`<button class=${'choice' + (picked === k ? ' sel' : '')} onClick=${() => setPicked(k)}>${o}</button>`)}
        <button class=${'choice' + (picked === -1 ? ' sel' : '')} onClick=${() => setPicked(-1)}>I don't know</button></div>
    <//><${Foot}><${Button} full size="l" disabled=${picked === null} onClick=${() => onAnswer({ ok: picked === di.answer })}>Next<//><//>`;
  if (di.skill === 'construct') return html`<${Body}>
      <h1 class="ask">Build: “${it.en}”</h1>
      <div class="answer-line">${placed.map((k, j) => html`<button class="tile placed" lang=${LANG()} onClick=${() => setPlaced(placed.filter((_, q) => q !== j))}>${t[k]}</button>`)}</div>
      <div class="tiles">${t.map((w, k) => html`<button class=${'tile' + (placed.includes(k) ? ' used' : '')} disabled=${placed.includes(k)} lang=${LANG()} onClick=${() => setPlaced([...placed, k])}>${w}</button>`)}</div>
    <//><${Foot}><${Button} full size="l" disabled=${!placed.length} onClick=${() => onAnswer({ ok: checkWritten(placed.map((k) => t[k]).join(' '), [it.ig]).result === 'correct' })}>Next<//><${Button} kind="text" full onClick=${() => onAnswer({ ok: false })}>I don't know<//><//>`;
  if (di.skill === 'recall') return html`<${Body}>
      <h1 class="ask">Write “${it.en}” in ${pack.name()}</h1>
      <div class="type-wrap"><input class="input answer" lang=${LANG()} value=${val} onInput=${(e) => setVal(e.target.value.normalize('NFC'))} aria-label="Your answer" autocomplete="off" spellcheck="false"/>
      <${Keys} onKey=${(k) => setVal((val + k).normalize('NFC'))}/></div>
    <//><${Foot}><${Button} full size="l" disabled=${!val.trim()} onClick=${() => onAnswer({ ok: checkWritten(val, [it.ig, ...(it.accept || [])]).result !== 'wrong' })}>Next<//><${Button} kind="text" full onClick=${() => onAnswer({ ok: false })}>I don't know<//><//>`;
  return html`<${Body}>
      <h1 class="ask">${di.prompt}</h1>
      <div class="rowc"><${Play} clip=${clip.item(di.item)} label="Hear the question"/></div>
      ${!rec ? html`<${Mic} label="Tap and answer" onResult=${setRec}/>` : html`<div class="rowc"><${MyVoice} url=${rec.url}/></div>`}
    <//><${Foot}><p class="t-small center-text">The app can't judge speech yet. How did it go?</p>
      <div class="rate"><button onClick=${() => onAnswer({ rating: 'said' })}>I answered</button><button onClick=${() => onAnswer({ rating: 'close' })}>Partly</button><button onClick=${() => onAnswer({ rating: 'notyet' })}>I couldn't</button></div><//>`;
}

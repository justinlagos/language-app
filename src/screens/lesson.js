import { html, useState, useEffect, useRef, useMemo } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Button, Top, Title, Section, Group, Item, Play, Notice, Bar, DoneMark, LANG } from '../ui/components.js';
import { feel } from '../ui/feel.js';
import { EXERCISES } from '../exercises/index.js';
import { Conversation } from './speak.js';
import { lesson as getLesson, unit as getUnit, item, clip } from '../engine/content.js';
import { buildLesson, practiceSet, isYoung } from '../engine/builder.js';
import { lessonState, setLesson, addTime, setLast, vocabulary } from '../engine/learner.js';
import { nextLesson, reviewSet, mistakeSet, lessonStatus, unitDone } from '../engine/plan.js';
import { now } from '../core/clock.js';
import { speak, stop as stopVoice, prefetch } from '../speech/voice.js';

// Runs a list of activities. Progress is saved after each one, so a session can be resumed.
export function Player({ acts, learner, start = 0, onStep, onFinish, exitTo = '#/learn', title }) {
  const [i, setI] = useState(start);
  const results = useRef([]);
  const t0 = useRef(Date.now());
  const young = isYoung(learner);
  useEffect(() => { prefetchNext(acts, i); }, [i]);
  useEffect(() => () => stopVoice(), []);
  const done = (r) => {
    stopVoice();
    results.current.push(Object.assign({ type: acts[i].type }, r));
    addTime(learner.id, (Date.now() - t0.current) / 1000); t0.current = Date.now();
    const n = i + 1;
    onStep && onStep(n, acts.length);
    if (n >= acts.length) onFinish(results.current); else { setI(n); window.scrollTo(0, 0); }
  };
  const a = acts[i];
  if (!a) return null;
  if (a.type === 'conversation') return html`<${Conversation} id=${a.conv} learner=${learner} embedded onDone=${(r) => done(r)} exitTo=${exitTo}/>`;
  const Ex = EXERCISES[a.type];
  return html`<div class=${'player' + (young ? ' young' : '')}>
    <div class="player-top">
      <a class="icon-btn" href=${exitTo} aria-label="Close. Your place is saved." onClick=${() => stopVoice()}><${Icon} name="close" size=${24}/></a>
      <${Bar} value=${i} max=${acts.length} label=${`${title || 'Lesson'}: ${i} of ${acts.length} done`}/>
      <span class="player-count" aria-hidden="true">${i + 1} of ${acts.length}</span>
    </div>
    ${Ex ? html`<${Ex} key=${a.key} act=${a} learner=${learner} young=${young} onDone=${done}/>` : html`<div class="player-body"><p>Unknown activity.</p><${Button} onClick=${() => done({})}>Skip<//></div>`}
  </div>`;
}
// Audio for the next activity is requested only when it is played, so nothing is generated
// in advance. Native recordings are cheap to warm up.
function prefetchNext() {}

export function LessonScreen({ id, learner }) {
  const l = getLesson(id);
  const status = l ? lessonStatus(learner.id, id) : 'missing';
  const saved = lessonState(learner.id, id) || {};
  const resuming = saved.status === 'in-progress';
  const [run, setRun] = useState(0);
  const seed = useMemo(() => (run === 0 && resuming && saved.seed) || ((Date.now() % 100000) + 1), [id, run]);
  const acts = useMemo(() => (l ? buildLesson(l, learner, seed) : []), [id, seed]);
  const [summary, setSummary] = useState(null);
  if (!l || status === 'in-preparation') return html`<div class="ob"><${Top} back="#/learn" backLabel="Learn"/><div class="ob-body"><h1 class="t-h1">This lesson is still being written</h1></div><div class="ob-foot"><${Button} full size="l" href="#/learn">Back to Learn<//></div></div>`;
  if (status === 'locked') {
    const u = getUnit(l.unit), pre = u.prerequisites.length && !unitDone(learner.id, getUnit(u.prerequisites[0])) ? getUnit(u.prerequisites[0]) : null;
    return html`<div class="ob"><${Top} back=${'#/unit/' + l.unit} backLabel="Unit"/>
      <div class="ob-body"><h1 class="t-h1">${l.title} is locked</h1>
      <p class="t-lede">${pre ? `It opens when you finish Unit ${pre.n}, ${pre.title}, including its unit check.` : 'Finish the lesson before it first. Each lesson builds on the one before.'}</p></div>
      <div class="ob-foot"><${Button} full size="l" href=${pre ? '#/unit/' + pre.id : '#/learn'}>${pre ? 'Go to Unit ' + pre.n : 'Back to Learn'}<//></div></div>`;
  }
  if (summary) return html`<${LessonSummary} l=${l} learner=${learner} results=${summary} onRetry=${() => { setSummary(null); setRun(run + 1); }}/>`;
  const start = run === 0 && resuming && saved.seed === seed ? Math.min(saved.pos || 0, acts.length - 1) : 0;
  return html`<${Player} key=${id + ':' + run} acts=${acts} learner=${learner} start=${start} title=${l.title} exitTo="#/learn"
    onStep=${(pos, total) => setLesson(learner.id, id, { status: 'in-progress', pos, seed, total, started: saved.started || now() })}
    onFinish=${(res) => {
      const scored = res.filter((r) => r.ok !== undefined && r.ok !== null && r.skill !== 'speak');
      const ok = scored.filter((r) => r.ok === true).length;
      const pass = l.mode === 'checkpoint' ? (scored.length ? ok / scored.length >= (l.pass || 0.7) : true) : true;
      const prev = lessonState(learner.id, id) || {};
      setLesson(learner.id, id, { status: pass ? 'done' : 'attempted', pos: 0, seed: null, completed: [...(prev.completed || []), now()], score: { ok, n: scored.length } });
      setLast(learner.id, { kind: 'lesson', id, title: l.title });
      setSummary(res);
      if (isYoung(learner)) speak(clip.say('lesson_done'));
    }}/>`;
}

function LessonSummary({ l, learner, results, onRetry }) {
  const scored = results.filter((r) => r.ok !== undefined && r.ok !== null && r.skill !== 'speak');
  const ok = scored.filter((r) => r.ok === true).length;
  const spoken = results.filter((r) => r.skill === 'speak' && r.modelFirst === false).length;
  const newItems = (l.items || []).length;
  const missed = [...new Set(results.filter((r) => r.item && (r.ok === false || r.ok === 'close')).map((r) => r.item))].filter(item);
  const check = l.mode === 'checkpoint';
  const pass = check ? (scored.length ? ok / scored.length >= (l.pass || 0.7) : true) : true;
  const next = nextLesson(learner.id);
  useEffect(() => { if (pass) feel.done(); }, []);
  if (isYoung(learner)) return html`<div class="ob young">
    <div class="ob-top"></div>
    <div class="ob-body">
      <${DoneMark}/>
      <h1 class="t-h1">Well done${learner.name ? ', ' + learner.name : ''}!</h1>
      <p class="t-lede">Today's words. Tap to hear them again.</p>
      <${Group}>${(l.items || []).filter(item).map((id) => { const it = item(id); return html`<div class="item"><span class="item-main"><span class="item-title" lang=${LANG()}>${it.ig}</span><span class="item-detail">${it.en}</span></span><${Play} clip=${clip.item(id)} label=${'Hear ' + it.en} mini/></div>`; })}<//>
      <p class="t-small">For grown-ups: ask your child to say one of these to someone at home today.</p>
    </div>
    <div class="ob-foot"><${Button} full size="l" href="#/learn">Done<//></div></div>`;
  return html`<div class="ob">
    <div class="ob-top"></div>
    <div class="ob-body">
      <div class="done-wrap">
        <${DoneMark} icon=${pass ? 'check' : 'replay'}/>
        <h1 class="t-h1">${check ? (pass ? 'Unit complete' : 'Not yet. You are close') : 'Lesson complete'}</h1>
        <p class="t-lede">${pass ? l.canDo : `You need ${Math.round((l.pass || 0.7) * 100)}% of the checked answers. Practise the phrases below, then try again.`}</p>
      </div>
      <div class="tally">
        ${newItems ? html`<div><b>${newItems}</b><span>new ${newItems === 1 ? 'phrase' : 'phrases'}</span></div>` : null}
        ${scored.length ? html`<div><b>${ok}/${scored.length}</b><span>checked answers right</span></div>` : null}
        <div><b>${spoken}</b><span>said without hearing it first</span></div>
      </div>
      ${missed.length ? html`<${Section} title="Coming back in review" note="Starting tomorrow, so they stick."><${Group}>${missed.map((id) => { const it = item(id); return html`<div class="item"><span class="item-main"><span class="item-title" lang=${LANG()}>${it.toneMarked || it.ig}</span><span class="item-detail">${it.en}</span></span><${Play} clip=${clip.item(id)} label=${'Hear ' + it.en} mini/></div>`; })}<//><//>` : null}
    </div>
    <div class="ob-foot">
      ${!pass ? html`<${Button} full size="l" onClick=${onRetry}>Try the check again<//>` : next ? html`<${Button} full size="l" href=${'#/lesson/' + next.id}>Next lesson: ${next.mode === 'checkpoint' ? 'Unit check' : next.title}<//>` : null}
      <${Button} full kind="text" href="#/learn">Back to Learn<//>
    </div>
  </div>`;
}

const NAMES = { review: 'Review', mistakes: 'Recent mistakes', listening: 'Listening', speaking: 'Speaking from memory', building: 'Building sentences', recall: 'Writing from memory' };

// Review and single-skill practice sessions.
export function PracticeScreen({ kind, learner }) {
  const acts = useMemo(() => {
    if (kind === 'review') return reviewSet(learner);
    if (kind === 'mistakes') return mistakeSet(learner);
    const v = vocabulary(learner.id);
    if (kind === 'building') { const s = v.met.filter((id) => item(id) && item(id).type === 'sentence'); return practiceSet('building', learner, s); }
    return practiceSet(kind, learner, v.met);
  }, [kind]);
  const [res, setRes] = useState(null);
  useEffect(() => { if (res) feel.done(); }, [!!res]);
  if (!acts.length) return html`<div class="ob"><${Top} back="#/practise" backLabel="Practise"/>
    <div class="ob-body"><h1 class="t-h1">${kind === 'review' ? 'Nothing to review right now' : kind === 'mistakes' ? 'No repeated mistakes' : 'Nothing to practise yet'}</h1>
    <p class="t-lede">${kind === 'review' ? 'Phrases come back a day after you first practise them, then after 3, 7, 16 and 35 days. Come back tomorrow, or start your next lesson.' : kind === 'mistakes' ? 'Phrases you get wrong twice or more in 30 days collect here.' : 'Finish a lesson first. Practice uses phrases you have already met.'}</p></div>
    <div class="ob-foot"><${Button} full size="l" href="#/learn">Go to Learn<//></div></div>`;
  if (res) {
    const scored = res.filter((r) => r.ok !== undefined && r.ok !== null && r.skill !== 'speak');
    const ok = scored.filter((r) => r.ok === true).length;
    return html`<div class="ob"><div class="ob-top"></div>
      <div class="ob-body"><div class="done-wrap"><${DoneMark}/><h1 class="t-h1">${NAMES[kind]} done</h1>
      <p class="t-lede">${scored.length ? `${ok} of ${scored.length} checked answers right.` : "Speaking isn't marked by the app."} ${kind === 'review' ? 'Phrases you got right come back later. Missed ones come back tomorrow.' : ''}</p></div></div>
      <div class="ob-foot"><${Button} full size="l" href="#/learn">Back to Learn<//><${Button} full kind="text" href="#/practise">More practice<//></div></div>`;
  }
  return html`<${Player} acts=${acts} learner=${learner} title=${NAMES[kind]} exitTo="#/practise" onFinish=${(r) => { setLast(learner.id, { kind: 'practice', id: kind, title: NAMES[kind] }); setRes(r); }}/>`;
}

import { html, useState, useEffect, useRef, useMemo } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Button, Phrase, Play, Notice } from '../ui/components.js';
import { EXERCISES, LABEL } from '../exercises/index.js';
import { Conversation } from './speak.js';
import { lesson as getLesson, unit as getUnit, item, clip, C } from '../engine/content.js';
import { buildLesson, practiceSet, isYoung } from '../engine/builder.js';
import { lessonState, setLesson, addTime, setLast, vocabulary } from '../engine/learner.js';
import { nextLesson, reviewSet, lessonStatus, unitDone } from '../engine/plan.js';
import { go } from '../core/router.js';
import { now } from '../core/clock.js';
import { speak, stop as stopVoice, prefetch } from '../speech/voice.js';

// Runs a list of activities. Progress is reported after each one so a session can resume.
export function Player({ acts, learner, start = 0, onStep, onFinish, exitTo = '#/today', title }) {
  const [i, setI] = useState(start);
  const results = useRef([]);
  const t0 = useRef(Date.now());
  const young = isYoung(learner);
  useEffect(() => { const ids = acts.slice(i, i + 2).map((a) => a.item).filter(Boolean).map(clip.item); prefetch(ids); }, [i]);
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
      <a class="icon-btn" href=${exitTo} aria-label="Close and save progress" onClick=${() => stopVoice()}><${Icon} name="close"/></a>
      <div class="segs" role="progressbar" aria-valuemin="0" aria-valuemax=${acts.length} aria-valuenow=${i} aria-label=${(title || 'Progress') + `: ${i} of ${acts.length}`}>${acts.map((_, k) => html`<i class=${k < i ? 'on' : k === i ? 'now' : ''}></i>`)}</div>
      <span class="count">${i + 1}/${acts.length}</span>
    </div>
    ${Ex ? html`<${Ex} key=${a.key} act=${a} learner=${learner} young=${young} onDone=${done}/>` : html`<div class="player-body"><p>Unknown activity.</p><${Button} onClick=${() => done({})}>Skip<//></div>`}
  </div>`;
}

export function LessonScreen({ id, learner }) {
  const l = getLesson(id);
  const status = l ? lessonStatus(learner.id, id) : 'missing';
  const saved = lessonState(learner.id, id) || {};
  const resuming = saved.status === 'in-progress';
  const [run, setRun] = useState(0);
  const seed = useMemo(() => (run === 0 && resuming && saved.seed) || ((Date.now() % 100000) + 1), [id, run]);
  const acts = useMemo(() => (l ? buildLesson(l, learner, seed) : []), [id, seed]);
  const [summary, setSummary] = useState(null);
  if (!l || status === 'in-preparation') return html`<div class="ob"><${Notice}>This lesson is still being written.<//><${Button} href="#/learn">Back to the course<//></div>`;
  if (status === 'locked') {
    const u = getUnit(l.unit), pre = u.prerequisites.length && !unitDone(learner.id, getUnit(u.prerequisites[0])) ? getUnit(u.prerequisites[0]) : null;
    return html`<div class="ob"><a class="back" href=${'#/unit/' + l.unit}><${Icon} name="back" size=${20}/>Back</a><p class="eyebrow">Locked</p><h1 class="d-l">${l.title}</h1>
      <p class="lede">${pre ? `This unit opens when you finish Unit ${pre.n}, ${pre.title}, including its unit check.` : 'Finish the lesson before this one first. Lessons build on each other.'}</p>
      <div class="ob-foot"><${Button} full size="l" href=${pre ? '#/unit/' + pre.id : '#/unit/' + l.unit}>${pre ? 'Go to Unit ' + pre.n : 'Back to the unit'}<//></div></div>`;
  }
  if (summary) return html`<${LessonSummary} l=${l} learner=${learner} results=${summary} onRetry=${() => { setSummary(null); setRun(run + 1); }}/>`;
  const start = run === 0 && resuming && saved.seed === seed ? Math.min(saved.pos || 0, acts.length - 1) : 0;
  return html`<${Player} key=${id + ':' + run} acts=${acts} learner=${learner} start=${start} title=${l.title} exitTo=${'#/unit/' + l.unit}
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
  const u = getUnit(l.unit);
  const scored = results.filter((r) => r.ok !== undefined && r.ok !== null && r.skill !== 'speak');
  const ok = scored.filter((r) => r.ok === true).length;
  const spoken = results.filter((r) => r.skill === 'speak' && r.modelFirst === false).length;
  const newItems = (l.items || []).length;
  const missed = [...new Set(results.filter((r) => r.item && (r.ok === false || r.ok === 'close')).map((r) => r.item))];
  const check = l.mode === 'checkpoint';
  const pass = check ? (scored.length ? ok / scored.length >= (l.pass || 0.7) : true) : true;
  const next = nextLesson(learner.id);
  if (isYoung(learner)) return html`<div class="ob young" style="gap:24px">
    <div class="done-mark"><${Icon} name="check" size=${28}/></div>
    <h1 class="d-l" style="font-family:var(--young)">Well done${learner.name ? ', ' + learner.name : ''}!</h1>
    <p class="lede" style="font-family:var(--young)">Today's words. Tap to hear them again.</p>
    <div class="list">${(l.items || []).map((id) => { const it = item(id); return html`<div class="lrow"><span class="lrow-main"><span class="ig ig-m" lang="ig">${it.ig}</span><span class="lrow-detail">${it.en}</span></span><${Play} clip=${clip.item(id)} label=${'Hear ' + it.en} mini showStatus=${false}/></div>`; })}</div>
    <p class="small">For grown-ups: ask your child to say one of these to someone at home today.</p>
    <div class="ob-foot"><${Button} full size="l" href="#/today">Done<//></div></div>`;
  return html`<div class="ob" style="gap:28px">
    <div class="done-mark"><${Icon} name=${pass ? 'check' : 'replay'} size=${28}/></div>
    <header class="page-head"><p class="eyebrow">${u.title} · ${check ? 'Unit check' : 'Lesson ' + l.n}</p>
      <h1 class="d-l">${check ? (pass ? 'Unit complete.' : 'Not yet. Nearly there.') : 'Lesson complete.'}</h1>
      <p class="lede">${pass ? l.canDo : `You need ${Math.round((l.pass || 0.7) * 100)}% of the checked answers. Review the items below, then try again.`}</p></header>
    <div class="kv">
      ${newItems ? html`<div><span class="num">${newItems}</span><span class="small">New phrases</span></div>` : null}
      <div><span class="num">${ok}<span style="font-size:18px;color:var(--muted)">/${scored.length}</span></span><span class="small">Checked answers right</span></div>
      <div><span class="num">${spoken}</span><span class="small">Said without hearing it first</span></div>
    </div>
    ${missed.length ? html`<section class="section"><h2 class="h-sec">To practise again</h2><div class="list">${missed.map((id) => { const it = item(id); return html`<div class="lrow"><span class="lrow-main"><span class="ig ig-s" lang="ig">${it.ig}</span><span class="lrow-detail">${it.en}</span></span><${Play} clip=${clip.item(id)} label="Hear it" mini showStatus=${false}/></div>`; })}</div>
      <p class="small">These come back in your review, starting tomorrow.</p></section>` : null}
    <div class="ob-foot">
      ${!pass ? html`<${Button} full size="l" onClick=${onRetry}>Try the check again<//>` : next ? html`<${Button} full size="l" href=${'#/lesson/' + next.id} iconRight="next">Next: ${next.title}<//>` : null}
      <${Button} full kind="secondary" size="l" href="#/today">Back to Today<//>
    </div>
  </div>`;
}

// Review and focused practice sessions.
export function PracticeScreen({ kind, learner }) {
  const young = isYoung(learner);
  const acts = useMemo(() => {
    if (kind === 'review') return reviewSet(learner);
    const v = vocabulary(learner.id);
    if (kind === 'building') { const s = v.met.filter((id) => item(id) && item(id).type === 'sentence'); return practiceSet('building', learner, s); }
    return practiceSet(kind, learner, v.met);
  }, [kind]);
  const [res, setRes] = useState(null);
  const names = { review: 'Review', listening: 'Listening practice', speaking: 'Speaking practice', building: 'Sentence practice' };
  if (!acts.length) return html`<div class="ob"><a class="back" href="#/practise"><${Icon} name="back" size=${20}/>Practise</a>
    <h1 class="d-l">${kind === 'review' ? 'Nothing due right now.' : 'Not enough to practise yet.'}</h1>
    <p class="lede">${kind === 'review' ? 'Phrases come back for review a day after you first practise them, then at longer gaps: 3, 7, 16 and 35 days. Come back tomorrow, or start the next lesson.' : 'Finish a lesson first. Practice uses phrases you have already met.'}</p>
    <div class="ob-foot"><${Button} full size="l" href="#/today">Back to Today<//></div></div>`;
  if (res) {
    const scored = res.filter((r) => r.ok !== undefined && r.ok !== null && r.skill !== 'speak');
    const ok = scored.filter((r) => r.ok === true).length;
    return html`<div class="ob" style="gap:28px"><div class="done-mark"><${Icon} name="check" size=${28}/></div>
      <header class="page-head"><p class="eyebrow">${names[kind]}</p><h1 class="d-l">Session complete.</h1>
      <p class="lede">${scored.length ? `${ok} of ${scored.length} checked answers right.` : 'Speaking is not marked by the app.'} ${kind === 'review' ? 'Items you got right move to a longer gap. Missed items come back tomorrow.' : ''}</p></header>
      <div class="ob-foot"><${Button} full size="l" href="#/today">Back to Today<//><${Button} full kind="secondary" size="l" href="#/practise">More practice<//></div></div>`;
  }
  return html`<${Player} acts=${acts} learner=${learner} title=${names[kind]} exitTo="#/practise" onFinish=${(r) => { setLast(learner.id, { kind: 'practice', id: kind, title: names[kind] }); setRes(r); }}/>`;
}

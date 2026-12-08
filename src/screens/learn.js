import { html } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Shell, Mark } from '../ui/shell.js';
import { Button, Top, Title, Section, Group, Item, Phrase, Play, Notice, Bar, Avatar, LANG } from '../ui/components.js';
import { C, item, clip, unit as getUnit, unitLessons, isBuilt, timeGreeting, grammar, pack, language } from '../engine/content.js';
import { todayPlan, nextLesson, lessonStatus, lessonProgress, unitDone, unitOpen, mistakeItems } from '../engine/plan.js';
import { dueItems, vocabulary } from '../engine/learner.js';
import { isYoung } from '../engine/builder.js';
import { hour, dayKey } from '../core/clock.js';
import { can } from '../speech/registry.js';
import { voiceIssue } from '../speech/voice.js';

const DONE = ['done', 'tested-out'];
const mins = (n) => `About ${n} min`;

export function VoiceNotice() {
  const tts = can('tts');
  const issue = voiceIssue();
  if (tts.available && !issue) return null;
  return html`<${Notice} tone="warn"><strong>${issue ? 'Audio is unavailable right now.' : 'Audio is not connected.'}</strong> ${issue || tts.reason} Lessons still work: phrases show as text, and listening switches to reading. <a href="#/settings/status">Details</a><//>`;
}

// Which language, always visible on phones. Opens the language switch.
function LangButton({ learner }) {
  const L = language(learner.language);
  return html`<a class="lang-btn" href="#/you" aria-label=${`Learning ${L.name}. Change language`}><${Icon} name="globe" size=${16}/>${L.name}</a>`;
}

// The greeting is the time-of-day greeting in the language, so the home screen teaches something.
function Greeting({ learner }) {
  const g = timeGreeting(hour());
  return html`<header class="title" style="gap:var(--sp1);padding:0">
    <div class="greet-row">
      <h1 class="greet" lang=${LANG()}>${(g.toneMarked || g.ig) + (learner.name ? ', ' + learner.name : '')}</h1>
      <${Play} clip=${clip.item(g.id)} mini label=${'Hear ' + (g.toneMarked || g.ig)}/>
    </div>
    <p class="t-small">${g.en}${learner.name ? ', ' + learner.name : ''}. This is how you say it in ${pack.name()}.</p>
  </header>`;
}

// The one featured panel: the lesson to do next, what it teaches and how far the unit has got.
function NextCard({ lid, learner }) {
  const next = nextLesson(lid);
  if (!next) return html`<section class="hero" aria-label="Course">
    <p class="hero-ctx">Course</p><h2>You've finished every lesson written so far</h2>
    <p class="hero-goal">More units are being written. Keep your phrases alive with review and conversation.</p>
    <${Button} kind="inverse" full size="l" href="#/practise">Practise<//></section>`;
  const u = getUnit(next.unit);
  const ls = unitLessons(u).filter(isBuilt);
  const done = ls.filter((x) => DONE.includes(lessonStatus(lid, x.id))).length;
  const pr = lessonProgress(lid, next, learner);
  const resume = lessonStatus(lid, next.id) === 'in-progress' && pr.pos > 0;
  const m = Math.max(2, Math.round(((pr.total - pr.pos) * 25) / 60));
  const first = (next.items || []).find((id) => item(id));
  const kind = next.mode === 'checkpoint' ? 'unit check' : next.mode === 'conversation' ? 'conversation' : `lesson ${next.n} of ${ls.length}`;
  return html`<section class="hero" aria-label="Next lesson">
    <p class="hero-ctx">Unit ${u.n}, ${kind}</p>
    <h2>${next.mode === 'checkpoint' ? 'Unit check' : next.title}</h2>
    ${next.canDo ? html`<p class="hero-goal"><b>Goal:</b> ${next.canDo}</p>` : next.objective ? html`<p class="hero-goal">${next.objective}</p>` : null}
    ${first && next.mode !== 'checkpoint' ? html`<div class="hero-phrase"><${Phrase} id=${first} size="l"/></div>` : null}
    <div class="hero-foot">
      <${Bar} light value=${resume ? pr.pos : done} max=${resume ? pr.total : ls.length} label=${resume ? `${pr.pos} of ${pr.total} activities done` : `${done} of ${ls.length} lessons in this unit done`}/>
      <div class="hero-meta"><span>${resume ? `${pr.pos} of ${pr.total} activities done` : `${done} of ${ls.length} lessons done`}</span><span>${mins(m)}</span></div>
      <${Button} kind="inverse" full size="l" href=${'#/lesson/' + next.id}>${resume ? 'Continue lesson' : next.mode === 'checkpoint' ? 'Start the check' : 'Start lesson'}<//>
    </div>
  </section>`;
}

// Practice for today, built from the learner's own evidence. Nothing is shown that has no data behind it.
function TodayPractice({ learner }) {
  const lid = learner.id;
  const plan = todayPlan(learner).filter((p) => p.kind !== 'lesson');
  const mis = mistakeItems(lid);
  const rows = [];
  for (const p of plan) {
    if (p.kind === 'review') rows.push(html`<${Item} href=${p.href} icon="practise" tone="primary" title=${`Review ${p.count} ${p.count === 1 ? 'phrase' : 'phrases'}`} detail=${`${mins(p.min)}. Due today, so they stay in memory.`}/>`);
    if (p.kind === 'conversation') rows.push(html`<${Item} href=${p.href} icon="speak" title=${p.conv.title} detail=${`Conversation. ${mins(p.min)}.`}/>`);
    if (p.kind === 'speaking') rows.push(html`<${Item} href=${p.href} icon="mic" tone="accent" title="Say it from memory" detail=${`See the English, say it, then hear it. ${mins(p.min)}.`}/>`);
    if (p.kind === 'listening') rows.push(html`<${Item} href=${p.href} icon="speaker" title="Listening" detail=${`Hear it and choose the meaning. ${mins(p.min)}.`}/>`);
  }
  if (mis.length) rows.splice(1, 0, html`<${Item} href="#/practise/mistakes" icon="almost" title="Recent mistakes" detail=${`${mis.length} ${mis.length === 1 ? 'phrase' : 'phrases'} you missed more than once.`}/>`);
  return html`<section class="block" aria-labelledby="today-h">
    <div class="block-head"><h2 class="t-h2" id="today-h">Today's practice</h2></div>
    ${rows.length ? html`<${Group}>${rows}<//>` : html`<p class="t-small">Practice suggestions appear after your first lesson. They come from what you get right and wrong.</p>`}
  </section>`;
}

// One expression a day, from phrases the learner has met (or the first unit before any lesson).
function DailyExpression({ learner }) {
  const v = vocabulary(learner.id);
  const pool = (v.met.length ? v.met : (unitLessons(C.course.units[0])[0] || {}).items || []).map(item).filter((it) => it && it.type !== 'word');
  if (!pool.length) return null;
  const day = Math.floor(new Date(dayKey() + 'T12:00:00').getTime() / 86400000);
  const it = pool[day % pool.length];
  return html`<section class="expr" aria-labelledby="expr-h">
    <div class="expr-row"><h2 class="expr-label" id="expr-h">Expression of the day</h2><${Play} clip=${clip.item(it.id)} mini label=${'Hear ' + it.en}/></div>
    <${Phrase} id=${it.id} size="l"/>
  </section>`;
}

// The lessons of a unit as a path. Lessons are a real sequence, so they are numbered.
export function Path({ u, lid, learner }) {
  const ls = unitLessons(u);
  return html`<div class="path">${ls.map((l) => {
    const st = lessonStatus(lid, l.id);
    const pr = st === 'in-progress' ? lessonProgress(lid, l, learner) : null;
    const cls = DONE.includes(st) ? 'done' : st === 'available' || st === 'in-progress' || st === 'attempted' ? 'current' : 'locked';
    const node = DONE.includes(st) ? html`<${Icon} name="check" size=${20}/>` : st === 'locked' || st === 'in-preparation' ? html`<${Icon} name=${st === 'locked' ? 'lock' : 'more'} size=${17}/>` : l.mode === 'checkpoint' ? html`<${Icon} name="target" size=${19}/>` : l.n;
    const title = l.mode === 'checkpoint' ? 'Unit check' : l.title;
    const detail = st === 'in-preparation' ? 'Being written' : st === 'tested-out' ? 'Marked as known' : l.mode === 'conversation' ? 'Guided conversation' : l.objective;
    const end = cls === 'current' ? html`<span class="pill">${pr && pr.pos ? 'Continue' : st === 'attempted' ? 'Try again' : 'Start'}</span>` : DONE.includes(st) ? html`<span class="step-meta">Done</span>` : null;
    const inner = html`<span class="node" aria-hidden="true">${node}</span><span class="step-main"><span class="step-title">${title}</span><span class="step-detail">${detail}</span></span>${end}`;
    return ['locked', 'in-preparation'].includes(st)
      ? html`<div class=${'step ' + cls}>${inner}${st === 'locked' ? html`<span class="sr">Locked</span>` : null}</div>`
      : html`<a class=${'step ' + cls} href=${'#/lesson/' + l.id}>${inner}</a>`;
  })}</div>`;
}

// The whole course: the current unit as a path, finished and open units as rows, the rest as an outline.
function Course({ learner, current }) {
  const lid = learner.id;
  const units = C.course.units;
  const built = units.filter((u) => u.status !== 'in-preparation' && unitLessons(u).some(isBuilt));
  const later = units.filter((u) => !built.includes(u));
  return html`<section class="block" aria-labelledby="course-h">
    <div class="block-head"><h2 class="t-h2" id="course-h">Your course</h2><a class="link" href=${'#/unit/' + current.id}>About this unit</a></div>
    ${built.map((u) => {
      const ls = unitLessons(u).filter(isBuilt);
      const done = ls.filter((l) => DONE.includes(lessonStatus(lid, l.id))).length;
      if (u.id === current.id) return html`<div class="unit-block">
        <div class="unit-head"><span class="unit-n">Unit ${u.n} of ${units.length}</span><div class="unit-head-row"><h3 class="t-h3">${u.title}</h3><span class="step-meta">${done} of ${ls.length} done</span></div></div>
        <${Path} u=${u} lid=${lid} learner=${learner}/></div>`;
      const open = unitOpen(lid, u);
      return html`<${Group}><${Item} href=${'#/unit/' + u.id} locked=${!open} icon=${html`<span class="item-ico">${unitDone(lid, u) ? html`<${Icon} name="check" size=${20}/>` : html`<span class="t-num" style="font-weight:650">${u.n}</span>`}</span>`}
        title=${u.title} detail=${unitDone(lid, u) ? 'Complete' : open ? `${done} of ${ls.length} lessons done` : `Opens after Unit ${u.n - 1}`}/><//>`;
    })}
    ${later.length ? html`<div style="display:grid;gap:var(--sp2);margin-top:var(--sp4)">
      <p class="t-small">Being written</p>
      <ul class="units-later">${later.map((u) => html`<li class="ul-row"><b>${u.n}</b><span>${u.title}</span></li>`)}</ul>
    </div>` : null}
    <p class="t-tiny" style="margin-top:var(--sp4)">Every lesson is an AI-assisted draft and the audio is a stand-in AI voice, until native speakers review them. <a class="link" style="font-size:12px" href="#/settings/status">What this means</a></p>
  </section>`;
}

export function Learn({ learner }) {
  if (isYoung(learner)) return html`<${YoungHome} learner=${learner}/>`;
  const lid = learner.id;
  const next = nextLesson(lid);
  const units = C.course.units;
  const current = next ? getUnit(next.unit) : units.find((u) => isBuilt(u) && u.status !== 'in-preparation') || units[0];
  return html`<${Shell} active="learn" home>
    <div class="home-top"><${Mark}/><div class="home-top-r"><${LangButton} learner=${learner}/><a class="avatar-link" href="#/you" aria-label=${'You: ' + (learner.name || 'profile')}><${Avatar} learner=${learner}/></a></div></div>
    <div class="home">
      <${Greeting} learner=${learner}/>
      <div class="block"><${VoiceNotice}/><${NextCard} lid=${lid} learner=${learner}/></div>
      <div class="home-side"><${TodayPractice} learner=${learner}/><${DailyExpression} learner=${learner}/></div>
      <${Course} learner=${learner} current=${current}/>
    </div>
  <//>`;
}

export function Unit({ id, learner }) {
  const u = getUnit(id);
  if (!u) return html`<${Shell} active="learn"><${Top} back="#/learn" backLabel="Learn"/><p>Unit not found.</p><//>`;
  const lid = learner.id;
  const lv = C.levels.find((l) => l.id === u.level) || { name: 'Foundation' };
  const open = unitOpen(lid, u);
  const prep = u.status === 'in-preparation' || !unitLessons(u).length;
  return html`<${Shell} active="learn">
    <${Top} back="#/learn" backLabel="Learn"/>
    <${Title} title=${u.title} sub=${`Unit ${u.n} of ${C.course.units.length}, ${lv.name.toLowerCase()} level. ${u.subtitle}.`}/>
    ${!open && u.prerequisites.length && !prep ? html`<div style="margin-top:var(--sp4)"><${Notice}>Opens when you finish Unit ${getUnit(u.prerequisites[0]).n}, ${getUnit(u.prerequisites[0]).title}.<//></div>` : null}
    <${Section} title="By the end you can">
      <ul class="outcomes">${u.objectives.map((o) => html`<li class=${unitDone(lid, u) ? 'met' : ''}>${o}</li>`)}</ul>
    <//>
    ${prep ? html`<${Section}><${Notice}>This unit is being written. Its goals are set; lessons appear here when they're ready for review.<//><//>`
      : html`<${Section} title="Lessons"><${Path} u=${u} lid=${lid} learner=${learner}/><//>`}
    ${u.grammar && u.grammar.length ? html`<${Section} title="How the language works"><${Group}>${u.grammar.map(grammar).filter(Boolean).map((g) => html`<${Item} href=${'#/grammar/' + g.id} icon="grammar" title=${g.title} detail=${g.summary}/>`)}<//><//>` : null}
  <//>`;
}

function YoungHome({ learner }) {
  const lid = learner.id;
  const next = nextLesson(lid);
  const due = dueItems(lid).length;
  const g = timeGreeting(hour());
  return html`<${Shell} active="learn">
    <div class="home-top keep"><${Mark}/><a class="btn btn-text" href="#/you"><${Icon} name="lock" size=${16}/>Grown-ups</a></div>
    <header class="title" style="gap:var(--sp3)">
      <div class="greet-row"><h1 class="ph-xl" lang=${LANG()}>${g.toneMarked || g.ig}${learner.name ? ', ' + learner.name : ''}!</h1><${Play} clip=${clip.item(g.id)} mini label="Hear it"/></div>
    </header>
    <div style="display:grid;gap:var(--sp6);margin-top:var(--sp5)">
      <${VoiceNotice}/>
      ${next ? html`<section class="hero"><p class="hero-ctx">Today's lesson</p><h2>${next.title}</h2><${Button} kind="inverse" full size="l" href=${'#/lesson/' + next.id}>Start<//></section>` : null}
      <${Group}>
        <${Item} href=${due ? '#/review' : '#/practise/speaking'} icon="mic" tone="accent" title="Practise words" detail=${due ? `${due} words to practise` : 'Say the words you know'}/>
      <//>
    </div>
  <//>`;
}

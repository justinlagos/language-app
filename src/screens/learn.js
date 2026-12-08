import { html } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Shell, Mark } from '../ui/shell.js';
import { Button, Top, Title, Section, Group, Item, Phrase, Play, Notice, Bar, Avatar, LANG } from '../ui/components.js';
import { C, item, clip, unit as getUnit, unitLessons, isBuilt, timeGreeting, grammar, pack } from '../engine/content.js';
import { todayPlan, nextLesson, lessonStatus, lessonProgress, unitDone, unitOpen } from '../engine/plan.js';
import { dueItems, lessonState } from '../engine/learner.js';
import { isYoung } from '../engine/builder.js';
import { hour } from '../core/clock.js';
import { can } from '../speech/registry.js';
import { voiceIssue } from '../speech/voice.js';

const DONE = ['done', 'tested-out'];

export function VoiceNotice() {
  const tts = can('tts');
  const issue = voiceIssue();
  if (tts.available && !issue) return null;
  return html`<${Notice} tone="warn"><strong>${issue ? 'Audio is unavailable right now.' : 'Audio is not connected.'}</strong> ${issue || tts.reason} Lessons still work: phrases show as text, and listening switches to reading. <a href="#/settings/status">Details</a><//>`;
}

// The greeting is the time-of-day greeting in the language, so the home screen teaches something.
function Greeting({ learner }) {
  const g = timeGreeting(hour());
  return html`<header class="title" style="gap:6px">
    <div style="display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap">
      <p class="greet" lang=${LANG()}>${(g.toneMarked || g.ig) + (learner.name ? ', ' + learner.name : '')}</p>
      <${Play} clip=${clip.item(g.id)} mini label=${'Hear ' + g.ig}/>
    </div>
    <p class="t-small">${g.en}${learner.name ? ', ' + learner.name : ''}. This is how you'd say it in ${pack.name()}.</p>
  </header>`;
}

function NextCard({ lid, learner }) {
  const next = nextLesson(lid);
  if (!next) return html`<div class="hero"><p class="hero-ctx">Course</p><h2>You've finished every lesson written so far</h2>
    <p style="color:var(--night-ink-2)">More units are being written. Keep your phrases alive with review and conversation.</p>
    <${Button} kind="inverse" full size="l" href="#/practise">Practise<//></div>`;
  const u = getUnit(next.unit);
  const ls = unitLessons(u).filter(isBuilt);
  const done = ls.filter((x) => DONE.includes(lessonStatus(lid, x.id))).length;
  const pr = lessonProgress(lid, next, learner);
  const resume = lessonStatus(lid, next.id) === 'in-progress' && pr.pos > 0;
  const mins = Math.max(2, Math.round(((pr.total - pr.pos) * 25) / 60));
  const first = (next.items || []).find((id) => item(id));
  const kind = next.mode === 'checkpoint' ? 'Unit check' : next.mode === 'conversation' ? 'Conversation' : `Lesson ${next.n} of ${ls.length}`;
  return html`<section class="hero" aria-label="Next lesson">
    <p class="hero-ctx">Unit ${u.n}, ${kind.toLowerCase()}</p>
    <h2>${next.title}</h2>
    ${first ? html`<div class="hero-phrase"><${Phrase} id=${first} size="l" center=${false}/></div>` : html`<p style="color:var(--night-ink-2)">${next.objective}</p>`}
    <div class="hero-foot">
      <${Bar} light value=${resume ? pr.pos : done} max=${resume ? pr.total : ls.length} label=${resume ? `${pr.pos} of ${pr.total} activities done` : `${done} of ${ls.length} lessons in this unit done`}/>
      <div class="hero-meta"><span>${resume ? `${pr.pos} of ${pr.total} done` : `${done} of ${ls.length} lessons in this unit`}</span><span>About ${mins} min</span></div>
      <${Button} kind="inverse" full size="l" href=${'#/lesson/' + next.id}>${resume ? 'Continue lesson' : next.mode === 'checkpoint' ? 'Start the check' : 'Start lesson'}<//>
    </div>
  </section>`;
}

function DueStrip({ lid }) {
  const due = dueItems(lid).length;
  if (!due) return null;
  return html`<a class="due" href="#/review">
    <span class="item-ico"><${Icon} name="practise" size=${20}/></span>
    <span class="due-main"><span class="due-title">${due} ${due === 1 ? 'phrase' : 'phrases'} to review</span><span class="due-detail">About ${Math.max(1, Math.round((Math.min(due, 10) * 20) / 60))} min. They fade if you skip review.</span></span>
    <${Icon} name="chev" size=${18}/></a>`;
}

// The lessons of a unit as a path. Lessons are a real sequence, so they are numbered.
export function Path({ u, lid, learner }) {
  const ls = unitLessons(u);
  return html`<div class="path">${ls.map((l) => {
    const st = lessonStatus(lid, l.id);
    const pr = st === 'in-progress' ? lessonProgress(lid, l, learner) : null;
    const cls = DONE.includes(st) ? 'done' : st === 'available' || st === 'in-progress' ? 'current' : st === 'attempted' ? 'current' : 'locked';
    const node = DONE.includes(st) ? html`<${Icon} name="check" size=${20}/>` : st === 'locked' || st === 'in-preparation' ? html`<${Icon} name=${st === 'locked' ? 'lock' : 'more'} size=${17}/>` : l.mode === 'checkpoint' ? html`<${Icon} name="target" size=${19}/>` : l.n;
    const title = l.mode === 'checkpoint' ? 'Unit check' : l.title;
    const detail = st === 'in-preparation' ? 'Being written' : st === 'tested-out' ? 'Marked as known' : l.mode === 'conversation' ? 'Guided conversation' : l.objective;
    const end = cls === 'current' ? html`<span class="pill">${pr && pr.pos ? 'Continue' : st === 'attempted' ? 'Try again' : 'Start'}</span>` : DONE.includes(st) ? html`<span class="step-meta">Done</span>` : null;
    const inner = html`<span class="node" aria-hidden="true">${node}</span><span class="step-main"><span class="step-title">${title}</span><span class="step-detail">${detail}</span></span>${end}`;
    return ['locked', 'in-preparation'].includes(st)
      ? html`<div class=${'step ' + cls} aria-label=${`${title}, ${st === 'locked' ? 'locked' : 'being written'}`}>${inner}</div>`
      : html`<a class=${'step ' + cls} href=${'#/lesson/' + l.id} aria-label=${`${title}, ${DONE.includes(st) ? 'done' : 'open'}`}>${inner}</a>`;
  })}</div>`;
}

export function Learn({ learner }) {
  if (isYoung(learner)) return html`<${YoungHome} learner=${learner}/>`;
  const lid = learner.id;
  const next = nextLesson(lid);
  const units = C.course.units;
  const current = next ? getUnit(next.unit) : units.find((u) => isBuilt(u) && u.status !== 'in-preparation') || units[0];
  return html`<${Shell} active="learn">
    <div class="home-top"><${Mark}/><a href="#/you" aria-label=${'You: ' + (learner.name || 'profile')}><${Avatar} learner=${learner}/></a></div>
    <${Greeting} learner=${learner}/>
    <div style="display:grid;gap:14px;margin-top:24px">
      <${VoiceNotice}/>
      <${NextCard} lid=${lid} learner=${learner}/>
      <${DueStrip} lid=${lid}/>
    </div>
    <${Section} title="Your course" action=${{ href: '#/unit/' + current.id, label: 'About this unit' }}>
      ${units.map((u) => {
        const ls = unitLessons(u).filter(isBuilt);
        const done = ls.filter((l) => DONE.includes(lessonStatus(lid, l.id))).length;
        if (u.id === current.id) return html`<div class="unit-block">
          <div class="unit-head"><span class="unit-n">Unit ${u.n}</span><div class="unit-head-row"><h3 class="t-h2">${u.title}</h3><span class="step-meta">${done} of ${ls.length}</span></div></div>
          <${Path} u=${u} lid=${lid} learner=${learner}/></div>`;
        const prep = u.status === 'in-preparation' || !ls.length;
        const open = !prep && unitOpen(lid, u);
        return html`<${Group}><${Item} href=${prep ? null : '#/unit/' + u.id} locked=${!prep && !open} icon=${html`<span class="item-ico">${unitDone(lid, u) ? html`<${Icon} name="check" size=${20}/>` : html`<span class="t-num" style="font-weight:700">${u.n}</span>`}</span>`}
          title=${u.title} detail=${prep ? 'Being written' : unitDone(lid, u) ? 'Complete' : open ? `${done} of ${ls.length} lessons` : `Opens after Unit ${u.n - 1}`} chevron=${!prep}/><//>`;
      })}
    <//>
    <p class="t-tiny" style="margin-top:28px">Every lesson is an AI-assisted draft and the audio is a stand-in AI voice, until native speakers review them. <a class="link" href="#/settings/status">What this means</a></p>
  <//>`;
}

export function Unit({ id, learner }) {
  const u = getUnit(id);
  if (!u) return html`<${Shell} active="learn"><${Top} back="#/learn" backLabel="Learn"/><p>Unit not found.</p><//>`;
  const lid = learner.id;
  const lv = C.levels.find((l) => l.id === u.level);
  const open = unitOpen(lid, u);
  const prep = u.status === 'in-preparation' || !unitLessons(u).length;
  return html`<${Shell} active="learn">
    <${Top} back="#/learn" backLabel="Learn"/>
    <${Title} title=${u.title} sub=${`Unit ${u.n}, ${lv.name.toLowerCase()} level. ${u.subtitle}.`}/>
    ${!open && u.prerequisites.length && !prep ? html`<div style="margin-top:16px"><${Notice}>Opens when you finish Unit ${getUnit(u.prerequisites[0]).n}, ${getUnit(u.prerequisites[0]).title}.<//></div>` : null}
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
    <div class="home-top"><${Mark}/><a class="btn btn-text" href="#/you"><${Icon} name="lock" size=${16}/>Grown-ups</a></div>
    <header class="title" style="gap:10px">
      <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><p class="ph-xl" lang=${LANG()}>${g.toneMarked || g.ig}${learner.name ? ', ' + learner.name : ''}!</p><${Play} clip=${clip.item(g.id)} mini label="Hear it"/></div>
    </header>
    <div style="display:grid;gap:14px;margin-top:20px">
      <${VoiceNotice}/>
      ${next ? html`<section class="hero"><p class="hero-ctx">Today's lesson</p><h2>${next.title}</h2><${Button} kind="inverse" full size="l" href=${'#/lesson/' + next.id}>Start<//></section>` : null}
      <${Group}>
        <${Item} href=${due ? '#/review' : '#/practise/speaking'} icon="mic" tone="saffron" title="Practise words" detail=${due ? `${due} words to practise` : 'Say the words you know'}/>
      <//>
    </div>
  <//>`;
}

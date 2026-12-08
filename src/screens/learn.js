import { html } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Shell } from '../ui/shell.js';
import { Button, PageHead, Section, LRow, Back, Notice } from '../ui/components.js';
import { C, unit as getUnit, unitLessons, isBuilt, grammar, item } from '../engine/content.js';
import { lessonStatus, lessonProgress, unitDone, unitOpen, nextLesson } from '../engine/plan.js';
import { lessonState } from '../engine/learner.js';

const pad = (n) => String(n).padStart(2, '0');

export function Learn({ learner }) {
  const lid = learner.id;
  const next = nextLesson(lid);
  const currentLevel = next ? getUnit(next.unit).level : 'foundation';
  return html`<${Shell} active="learn">
    <${PageHead} eyebrow="Your curriculum" title="Learn Igbo." lede="Six levels, from first words to fluent conversation. Each level has stated outcomes; each unit has objectives you can check off."/>
    ${C.levels.map((lv, li) => {
      const units = lv.units.map(getUnit).filter(Boolean);
      const cur = lv.id === currentLevel;
      return html`<section class=${'level' + (units.length ? '' : ' dim')} aria-label=${lv.name}>
        <div class="level-head"><span class="level-n">${pad(li + 1)}</span><div class="stack-s"><h2 class="d-m">${lv.name}</h2><p class="small">${lv.focus}</p>
          ${cur || !units.length ? html`<ul class="outcomes" aria-label="Outcomes">${lv.outcomes.map((o) => html`<li>${o}</li>`)}</ul>` : null}
          ${!units.length ? html`<p class="tiny">Units for this level are in preparation. The outcomes above define what they will cover.</p>` : null}</div></div>
        ${units.length ? html`<div>${units.map((u) => {
          const ls = unitLessons(u).filter(isBuilt);
          const done = ls.filter((l) => ['done', 'tested-out'].includes(lessonStatus(lid, l.id))).length;
          const ready = u.status !== 'in-preparation';
          const open = ready && unitOpen(lid, u);
          const isCur = next && next.unit === u.id;
          return html`<a class=${'unit-card' + (isCur ? ' current' : '')} href=${'#/unit/' + u.id}>
            <span class="unit-n">${pad(u.n)}</span>
            <span class="stack-s"><span class="d-s">${u.title}</span><span class="small">${u.subtitle}</span>
              ${ready && ls.length ? html`<span class="unit-bar" aria-hidden="true"><span style=${`width:${Math.round((done / ls.length) * 100)}%`}></span></span><span class="tiny">${done} of ${ls.length} ${ls.length === 1 ? 'lesson' : 'lessons'}${unitLessons(u).length > ls.length ? ` written, ${unitLessons(u).length - ls.length} in preparation` : ''}</span>` : html`<span class="tiny">In preparation</span>`}</span>
            ${open ? html`<${Icon} name="chev" size=${18}/>` : html`<${Icon} name="lock" size=${18}/>`}
          </a>`;
        })}</div>` : null}
      </section>`;
    })}
  <//>`;
}

export function Unit({ id, learner }) {
  const u = getUnit(id);
  if (!u) return html`<${Shell} active="learn"><p>Unit not found.</p><//>`;
  const lid = learner.id;
  const lv = C.levels.find((l) => l.id === u.level);
  const ls = unitLessons(u);
  const open = unitOpen(lid, u);
  return html`<${Shell} active="learn">
    <${Back} href="#/learn" label="Curriculum"/>
    <${PageHead} eyebrow=${`Unit ${pad(u.n)} · ${lv.name}`} title=${u.title} lede=${u.subtitle}/>
    ${!open && u.prerequisites.length ? html`<${Notice}>Opens when you finish Unit ${pad(getUnit(u.prerequisites[0]).n)}: ${getUnit(u.prerequisites[0]).title}.<//>` : null}
    <${Section} title="By the end of this unit you can">
      <ul class="outcomes">${u.objectives.map((o) => html`<li>${o}</li>`)}</ul>
    <//>
    ${u.status === 'in-preparation' ? html`<${Notice}>This unit is being written. Its objectives above are fixed; lessons will appear here when they are ready for review.<//>` : html`<${Section} title="Lessons">
      <div class="list">${ls.map((l) => {
        const st = lessonStatus(lid, l.id);
        const s = lessonState(lid, l.id) || {};
        const pr = st === 'in-progress' ? lessonProgress(lid, l, learner) : null;
        const meta = { done: 'Done', 'tested-out': 'Known', 'in-progress': `${pr && pr.pos}/${pr && pr.total}`, available: 'Start', locked: null, 'in-preparation': 'In preparation', attempted: 'Try again' }[st];
        const mark = html`<span class=${'lesson-n' + (st === 'done' || st === 'tested-out' ? ' done' : st === 'in-progress' || st === 'available' ? ' current' : '')}>${st === 'done' || st === 'tested-out' ? html`<${Icon} name="check" size=${18}/>` : l.mode === 'checkpoint' ? html`<${Icon} name="target" size=${18}/>` : l.n}</span>`;
        return html`<${LRow} href=${['locked', 'in-preparation'].includes(st) ? null : '#/lesson/' + l.id} locked=${st === 'locked'} icon=${mark} title=${l.mode === 'checkpoint' ? 'Unit check' : l.title} detail=${l.objective} meta=${meta}/>`;
      })}</div>
    <//>`}
    ${u.grammar && u.grammar.length ? html`<${Section} title="Grammar in this unit"><div class="list">${u.grammar.map(grammar).filter(Boolean).map((g) => html`<${LRow} href=${'#/grammar/' + g.id} icon="grammar" title=${g.title} detail=${g.summary}/>`)}</div><//>` : null}
  <//>`;
}

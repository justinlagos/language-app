import { html } from '../core/html.js';
import { Shell } from '../ui/shell.js';
import { Button, Top, Title, Section, Group, Item, Bar, LANG } from '../ui/components.js';
import { C, item, lesson, unit, pack } from '../engine/content.js';
import { profile, accuracy as profile2, vocabulary, mistakes, activity, completedLessons, SKILLS, MIN_EVIDENCE } from '../engine/learner.js';
import { weakest, nextLesson } from '../engine/plan.js';
import { isYoung } from '../engine/builder.js';
import { store } from '../core/store.js';
import { reasonText } from '../engine/check.js';

const FOCUS = {
  listen: ['Listening', 'Hear phrases at normal speed without reading them first.', '#/practise/listening'],
  read: ['Review', 'Review brings back the phrases you mix up.', '#/review'],
  recall: ['Writing from memory', 'Produce the phrase from English, without options.', '#/practise/recall'],
  construct: ['Building sentences', 'Word order is where most answers slip.', '#/practise/building'],
  grammar: ['Grammar notes', 'Reread the notes for this unit, then try the sentences again.', '#/grammar']
};

function SkillRow({ name, pct, n, note }) {
  const has = pct !== null && pct !== undefined;
  return html`<div class="skill">
    <span class="skill-name">${name}</span>
    <span class=${'skill-val' + (has ? '' : ' none')}>${has ? pct + '%' : 'Not enough practice yet'}</span>
    <div class=${'bar' + (has ? '' : ' empty')} aria-hidden="true"><i style=${`transform:scaleX(${has ? pct / 100 : Math.min(1, n / MIN_EVIDENCE)})`}></i></div>
    <span class="skill-note">${note}</span>
  </div>`;
}

export function ProgressView({ learner, report }) {
  const lid = learner.id;
  const p = profile(lid);
  const v = vocabulary(lid);
  const mis = mistakes(lid).slice(0, 4);
  const days = activity(lid, 14);
  const active = days.filter((d) => d.s > 0).length;
  const mins = Math.round(days.reduce((s, d) => s + d.s, 0) / 60);
  const done = completedLessons(lid).map(lesson).filter(Boolean);
  const w = weakest(lid);
  const disc = store.progress(lid).discovery;
  const young = isYoung(learner);
  const focus = w ? FOCUS[w.skill] : learner.path === 'speaking-focus' ? ['Speaking from memory', 'You understand more than you say. Answer first, then hear the model.', '#/practise/speaking'] : null;
  const ev = (k) => `From ${p[k].n} ${p[k].n === 1 ? 'answer' : 'answers'}${p[k].pct === null ? `. A percentage shows after ${MIN_EVIDENCE}` : ''}. ${SKILLS[k].what}`;
  const maxS = Math.max(300, ...days.map((d) => d.s));
  const pool = (keys) => keys.reduce((a, k) => ({ n: a.n + p[k].n, s: a.s + (p[k].pct === null ? 0 : (p[k].pct / 100) * p[k].n), full: a.full && p[k].pct !== null }), { n: 0, s: 0, full: true });
  const U = pool(['listen', 'read']), Pr = pool(['recall', 'construct']);
  const uN = U.n, pN = Pr.n;
  const understand = uN >= MIN_EVIDENCE ? Math.round((profile2(lid, ['listen', 'read', 'recognise'])) * 100) : null;
  const produce = pN >= MIN_EVIDENCE ? Math.round((profile2(lid, ['recall', 'construct'])) * 100) : null;
  const next = nextLesson(lid);
  const units = C.course.units.map((u) => ({ u, s: store.progress(lid).lessons[u.id + 'cp'] })).filter((x) => x.s && x.s.status !== 'in-progress');
  return html`
    ${focus ? html`<div class="review-card" style="margin-top:20px"><p class="t-small">Work on next</p><h2 class="t-h2">${focus[0]}</h2>
      <p class="t-small">${w ? `${SKILLS[w.skill].label} is your lowest measured skill: ${w.pct}% from ${w.n} answers. ` : ''}${focus[1]}</p>${!report ? html`<div><${Button} href=${focus[2]}>Start<//></div>` : null}</div>` : null}
    <${Section} title="Words and phrases" note="Counted separately, because understanding a phrase and saying it are different skills.">
      <div class="evidence">
        <div><b>${v.met.length}</b><span>met in lessons</span></div>
        <div><b>${v.recognised.length}</b><span>recognised by ear or eye</span></div>
        <div><b>${v.recalled.length}</b><span>produced from memory</span></div>
        <div><b>${v.spoken.length}</b><span>said before hearing it</span></div>
      </div>
      ${v.met.length ? html`<a class="link" href="#/words?f=recognised">See which ones</a>` : null}
    <//>
    ${!young ? html`<${Section} title="Understanding and speaking" note=${learner.path === 'speaking-focus' ? 'You are on Understand to Speak. The gap between these two is what the programme works on.' : 'How what you understand compares with what you can produce.'}>
      <div class="evidence">
        <div><b>${understand === null ? '–' : understand + '%'}</b><span>${understand === null ? `Understanding: not enough answers yet (${uN} of ${MIN_EVIDENCE})` : `Understanding, from ${uN} listening and reading answers`}</span></div>
        <div><b>${produce === null ? '–' : produce + '%'}</b><span>${produce === null ? `Producing: not enough answers yet (${pN} of ${MIN_EVIDENCE})` : `Producing, from ${pN} written and built answers`}</span></div>
      </div>
    <//>` : null}
    ${units.length ? html`<${Section} title="Unit checks"><${Group}>${units.map(({ u, s: st }) => html`<${Item} icon=${st.status === 'done' ? 'check' : 'target'} title=${`Unit ${u.n}: ${u.title}`} detail=${st.score ? `${st.score.ok} of ${st.score.n} checked answers right. ${st.status === 'done' ? 'Passed' : 'Not passed yet'}.` : st.status === 'done' ? 'Passed' : 'Started'}/>`)}<//><//>` : null}
    <${Section} title="Practice time" note=${`${active} active ${active === 1 ? 'day' : 'days'} in the last two weeks, ${mins} ${mins === 1 ? 'minute' : 'minutes'} in total.`}>
      <div class="week" style="grid-template-columns:repeat(14,1fr)" role="img" aria-label=${`${active} active days in the last 14, ${mins} minutes`}>${days.map((d, i) => html`<div class=${'day' + (i === 13 ? ' today' : '')}><i><b style=${`height:${Math.round((d.s / maxS) * 100)}%`}></b></i><span>${'SMTWTFS'[new Date(d.day + 'T12:00:00').getDay()]}</span></div>`)}</div>
    <//>
    <${Section} title="Skills" note="Every number comes from your own answers. Where there isn't enough evidence yet, it says so.">
      <div class="skills">
        ${['listen', 'read', 'recall', 'construct', 'grammar'].map((k) => html`<${SkillRow} name=${SKILLS[k].label} pct=${p[k].pct} n=${p[k].n} note=${ev(k)}/>`)}
        <${SkillRow} name="Speaking on your own" pct=${p.speak.pct} n=${p.speak.n} note=${young ? `Spoken ${p.speak.n} times. Children's speech is never rated.` : `${p.speak.n} spoken attempts, ${p.speak.independent} without hearing the model first. Your own ratings: ${p.speak.said} said it, ${p.speak.close} nearly, ${p.speak.notyet} not yet. The app doesn't mark speech.`}/>
        <${SkillRow} name="Conversation on your own" pct=${p.converse.pct} n=${p.converse.n} note=${`${p.converse.n} conversation turns, ${p.converse.independent} answered without help.`}/>
        <${SkillRow} name="Remembering" pct=${p.retention.pct} n=${p.retention.n} note=${`Answers on phrases practised at least a day earlier: ${p.retention.n} so far.`}/>
        <${SkillRow} name=${SKILLS.tone.label} pct=${p.tone.pct} n=${p.tone.n} note=${ev('tone')}/>
        <div class="skill"><span class="skill-name">Pronunciation</span><span class="skill-val none">Not assessed</span><span class="skill-note">No automatic ${pack.name()} pronunciation assessment has been validated, so none is shown. Use the Tone studio to compare your pitch with a reference.</span></div>
      </div>
    <//>
    <${Section} title="What you can do">
      ${done.length ? html`<ul class="outcomes">${done.map((l) => html`<li class="met">${l.canDo}</li>`)}</ul>` : html`<p class="t-small">Each lesson you finish adds what you can now do.</p>`}
    <//>
    ${next ? html`<${Section} title="Next"><p class="t-body"><b>${next.mode === 'checkpoint' ? 'Unit check' : next.title}.</b> ${next.canDo || next.objective}</p><//>` : null}
    ${mis.length ? html`<${Section} title="Keeps coming up" action=${report ? null : { href: '#/practise/mistakes', label: 'Practise these' }}><${Group}>${mis.map((m) => { const it = item(m.item); return html`<${Item} icon="almost" title=${it.toneMarked || it.ig} lang=${LANG()} detail=${`${it.en}. ${m.n} times. ${m.reason ? (reasonText(m.reason) || m.reason).replace(/^Almost\. /, '') : ''}`}/>`; })}<//><//>` : null}
    ${disc && disc.result.tookCheck ? html`<${Section} title="Placement check"><p class="t-small">Understood ${disc.result.listening.ok} of ${disc.result.listening.n} when listening or reading. Built or wrote ${disc.result.production.ok} of ${disc.result.production.n}. Placed as: ${disc.result.label}.</p><//>` : null}
  `;
}

export function Progress({ learner }) {
  return html`<${Shell} active="you">
    <${Top} back="#/you" backLabel="You"/>
    <${Title} title="Your progress" sub=${`${pack.name()}, from your own answers.`}/>
    <${ProgressView} learner=${learner}/>
  <//>`;
}

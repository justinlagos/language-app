import { html } from '../core/html.js';
import { Shell } from '../ui/shell.js';
import { Button, Top, Title, Section, Group, Item, Bar, LANG } from '../ui/components.js';
import { C, item, lesson, unit, pack } from '../engine/content.js';
import { profile, vocabulary, mistakes, activity, completedLessons, SKILLS, MIN_EVIDENCE } from '../engine/learner.js';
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
  return html`
    ${focus ? html`<div class="review-card" style="margin-top:20px"><p class="t-small">Work on next</p><h2 class="t-h2">${focus[0]}</h2>
      <p class="t-small">${w ? `${SKILLS[w.skill].label} is your lowest measured skill: ${w.pct}% from ${w.n} answers. ` : ''}${focus[1]}</p>${!report ? html`<div><${Button} href=${focus[2]}>Start<//></div>` : null}</div>` : null}
    <${Section} title="Words and phrases">
      <div class="tally"><div><b>${v.met.length}</b><span>met</span></div><div><b>${v.recalled.length}</b><span>produced from memory</span></div><div><b>${v.spoken.length}</b><span>said on your own</span></div></div>
    <//>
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
    ${mis.length ? html`<${Section} title="Keeps coming up"><${Group}>${mis.map((m) => { const it = item(m.item); return html`<${Item} icon="almost" title=${it.toneMarked || it.ig} lang=${LANG()} detail=${`${it.en}. ${m.n} times. ${m.reason ? (reasonText(m.reason) || m.reason).replace(/^Almost\. /, '') : ''}`}/>`; })}<//><//>` : null}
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

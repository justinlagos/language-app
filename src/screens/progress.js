import { html } from '../core/html.js';
import { Shell } from '../ui/shell.js';
import { Button, PageHead, Section, LRow, Back, Notice } from '../ui/components.js';
import { C, item, lesson, unit } from '../engine/content.js';
import { profile, vocabulary, mistakes, activity, completedLessons, SKILLS, MIN_EVIDENCE } from '../engine/learner.js';
import { weakest, nextLesson } from '../engine/plan.js';
import { isYoung } from '../engine/builder.js';
import { store } from '../core/store.js';
import { REASON_TEXT } from '../engine/check.js';

const CAT = { new: 'New to Igbo', some: 'Early learner', receptive: 'Receptive speaker', conversational: 'Conversational speaker' };
const FOCUS = {
  listen: ['Listening practice', 'Hear phrases at normal speed without reading them first.', '#/practise/listening'],
  read: ['Recognition review', 'Your review session brings back the phrases you mix up.', '#/review'],
  recall: ['Writing from memory', 'Produce the Igbo from English, without options.', '#/practise/recall'],
  construct: ['Building sentences', 'Word order is where most answers slip.', '#/practise/building'],
  grammar: ['Grammar notes', 'Reread the notes for this unit, then try the sentences again.', '#/library/grammar']
};

function SkillRow({ name, pct, n, note, unit = '%' }) {
  const has = pct !== null && pct !== undefined;
  return html`<div class="skill">
    <span class="skill-name">${name}</span>
    <span class=${'skill-val' + (has ? '' : ' none')}>${has ? pct + unit : 'Not enough practice yet'}</span>
    <div class=${'skill-bar' + (has ? '' : ' empty')} aria-hidden="true"><span style=${`width:${has ? pct : Math.min(100, (n / MIN_EVIDENCE) * 100)}%`}></span></div>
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
  const next = nextLesson(lid);
  const cur = next ? unit(next.unit) : null;
  const cat = learner.category ? CAT[learner.category] : learner.kind === 'child' ? (young ? 'Child, 4 to 7' : 'Child, 8 to 12') : null;
  const focus = w ? FOCUS[w.skill] : learner.path === 'speaking-focus' ? ['Speaking from memory', 'You understand more than you say. Answer first, then hear the model.', '#/practise/speaking'] : null;
  const ev = (k) => `From ${p[k].n} ${p[k].n === 1 ? 'answer' : 'answers'}${p[k].pct === null ? `; a percentage shows after ${MIN_EVIDENCE}` : ''}. ${SKILLS[k].what}`;
  return html`
    <div class="profile-card"><span class=${'avatar l' + (learner.kind === 'child' ? ' child' : '')}>${(learner.name || '?').slice(0, 1)}</span>
      <div class="stack-s"><p class="d-s">${learner.name || 'Learner'}</p><p class="small">Igbo${cat ? ' · ' + cat : ''}${cur ? ' · ' + C.levels.find((l) => l.id === cur.level).name + ', Unit ' + cur.n : ''}${learner.path === 'speaking-focus' ? ' · Speaking focus' : ''}</p></div></div>
    ${focus ? html`<section class="objective"><p class="eyebrow">Recommended focus</p><p class="d-s">${focus[0]}</p><p class="small">${w ? `${SKILLS[w.skill].label} is your lowest measured skill (${w.pct}% from ${w.n} answers). ` : ''}${focus[1]}</p>${!report ? html`<div><${Button} kind="secondary" size="s" href=${focus[2]}>Start<//></div>` : null}</section>` : null}
    <${Section} title="Skills">
      <div>
        ${['listen', 'read', 'recall', 'construct', 'grammar'].map((k) => html`<${SkillRow} name=${SKILLS[k].label} pct=${p[k].pct} n=${p[k].n} note=${ev(k)}/>`)}
        <${SkillRow} name="Speaking independence" pct=${p.speak.pct} n=${p.speak.n} note=${young ? `${p.speak.n} times spoken. Children's speech is never rated.` : `${p.speak.n} spoken attempts; ${p.speak.independent} without hearing the model first. Your own ratings: ${p.speak.said} said it, ${p.speak.close} close, ${p.speak.notyet} not yet. The app does not mark speech.`}/>
        <${SkillRow} name="Conversational independence" pct=${p.converse.pct} n=${p.converse.n} note=${`${p.converse.n} conversation turns; ${p.converse.independent} answered without help.`}/>
        <${SkillRow} name="Retention" pct=${p.retention.pct} n=${p.retention.n} note=${`Answers on phrases practised at least a day earlier: ${p.retention.n} so far.`}/>
        <${SkillRow} name=${SKILLS.tone.label} pct=${p.tone.pct} n=${p.tone.n} note=${ev('tone')}/>
        <div class="skill"><span class="skill-name">Pronunciation</span><span class="skill-val none">Not assessed</span><span class="skill-note">No automatic Igbo pronunciation assessment has been validated, so none is shown. Use Pronunciation Studio to compare pitch with a reference.</span></div>
      </div>
    <//>
    <${Section} title="Vocabulary">
      <div class="kv"><div><span class="num">${v.met.length}</span><span class="small">Met</span></div><div><span class="num">${v.recalled.length}</span><span class="small">Produced from memory</span></div><div><span class="num">${v.spoken.length}</span><span class="small">Said on your own</span></div></div>
    <//>
    <${Section} title="Consistency">
      <div class="week" style="grid-template-columns:repeat(14,1fr)" role="img" aria-label=${`${active} active days in the last 14, ${mins} minutes`}>${days.map((d) => html`<div class="day"><i><b style=${`height:${Math.min(100, Math.round((d.s / 600) * 100))}%`}></b></i></div>`)}</div>
      <p class="small">${active} active ${active === 1 ? 'day' : 'days'} in the last two weeks · ${mins} minutes${learner.minutes ? ` · daily aim ${learner.minutes} minutes` : ''}</p>
    <//>
    <${Section} title="Objectives completed">
      ${done.length ? html`<ul class="outcomes">${done.map((l) => html`<li>${l.canDo}</li>`)}</ul>` : html`<p class="small">Each lesson you finish adds what you can now do.</p>`}
    <//>
    ${mis.length ? html`<${Section} title="Recurring mistakes"><div class="list">${mis.map((m) => { const it = item(m.item); return html`<${LRow} icon="info" title=${html`<span class="ig ig-s" lang="ig">${it.ig}</span>`} detail=${`${it.en} · ${m.n} times · ${m.reason ? (REASON_TEXT[m.reason] || m.reason).replace(/^Almost\. /, '') : m.skill}`}/>`; })}</div><//>` : null}
    ${disc && disc.result.tookCheck ? html`<${Section} title="Proficiency check"><p class="small">Taken once: understood ${disc.result.listening.ok} of ${disc.result.listening.n} when listening or reading; built or wrote ${disc.result.production.ok} of ${disc.result.production.n}. Placed as: ${disc.result.label}.</p><//>` : null}
  `;
}

export function Progress({ learner }) {
  return html`<${Shell} active="progress">
    <${PageHead} eyebrow="Progress" title="What you can do." lede="Every number here comes from your own answers. Where there is not enough evidence yet, it says so."/>
    <${ProgressView} learner=${learner}/>
  <//>`;
}

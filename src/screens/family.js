import { html, useState } from '../core/html.js';
import { Shell } from '../ui/shell.js';
import { Button, Top, Title, Section, Group, Avatar, Notice } from '../ui/components.js';
import { ProgressView } from './progress.js';
import { activity, vocabulary } from '../engine/learner.js';
import { isYoung } from '../engine/builder.js';
import { language } from '../engine/content.js';
import { store } from '../core/store.js';
import { go } from '../core/router.js';

let unlockedUntil = 0;
export const gateOpen = () => Date.now() < unlockedUntil;

// A grown-ups check before settings and other profiles, when a child is the active learner.
export function Gate({ onPass, back = '#/learn' }) {
  const [q] = useState(() => ({ a: 6 + Math.floor(Math.random() * 4), b: 6 + Math.floor(Math.random() * 4) }));
  const [v, setV] = useState(''), [bad, setBad] = useState(false);
  const check = (e) => { e.preventDefault(); if (Number(v) === q.a * q.b) { unlockedUntil = Date.now() + 10 * 60000; onPass(); } else { setBad(true); setV(''); } };
  return html`<form class="ob" onSubmit=${check}>
    <${Top} back=${back}/>
    <div class="ob-body"><h1 class="t-h1">For grown-ups</h1><p class="t-lede">This area manages profiles and privacy.</p>
      <div class="field"><label for="g">What is ${q.a} × ${q.b}?</label><input id="g" class="input" inputmode="numeric" pattern="[0-9]*" value=${v} onInput=${(e) => setV(e.target.value)} autocomplete="off"/>
      ${bad ? html`<p class="t-small" role="alert" style="color:var(--error)">That's not right. Try again.</p>` : null}</div></div>
    <div class="ob-foot"><${Button} type="submit" full size="l" disabled=${!v}>Continue<//></div></form>`;
}

const needsGate = (learner) => learner && learner.kind === 'child';
const kindLabel = (l) => (l.kind === 'child' ? (isYoung(l) ? 'Child, 4 to 7' : 'Child, 8 to 12') : 'Adult');

export function Family({ learner }) {
  const [open, setOpen] = useState(!needsGate(learner) || gateOpen());
  if (!open) return html`<${Gate} onPass=${() => setOpen(true)}/>`;
  const all = store.learners();
  const s = store.settings();
  return html`<${Shell} active="you">
    <${Top} back="#/you" backLabel="You"/>
    <${Title} title="Family" sub="Each person has their own profile, level and progress. Children's profiles are managed here."/>
    <${Section} title="Profiles">
      <${Group}>${all.map((l) => {
        const w = activity(l.id, 7); const m = Math.round(w.reduce((t, d) => t + d.s, 0) / 60); const v = vocabulary(l.id);
        const active = l.id === store.get().activeLearnerId;
        return html`<div class="member">
          <${Avatar} learner=${l}/>
          <div class="grow"><p class="item-title">${l.name || (l.kind === 'child' ? 'Child' : 'Learner')}${active ? html` <span class="tag">Active</span>` : null}</p>
            <p class="item-detail">${kindLabel(l)}, ${language(l.language).name}. ${m} min this week, ${v.met.length} phrases.</p></div>
          <div class="acts"><a class="btn btn-ghost btn-s" href=${'#/family/' + l.id}>Report</a>${!active ? html`<button class="btn btn-secondary btn-s" onClick=${() => { store.setActive(l.id); go('/learn'); }}>Switch</button>` : null}</div>
        </div>`;
      })}<//>
      <div class="rowc" style="justify-content:flex-start"><${Button} kind="secondary" icon="plus" href="#/start/child">Add a child<//><${Button} kind="ghost" icon="plus" href="#/start">Add an adult<//></div>
    <//>
    <${Section} title="Children's settings">
      <${Group}>
        <div class="toggle-row"><div class="grow"><p class="item-title">Daily time</p><p class="item-detail">Children see a gentle stop message after this.</p></div>
          <div class="seg">${[5, 10, 15].map((n) => html`<button class=${s.childMinutes === n ? 'on' : ''} aria-pressed=${s.childMinutes === n} onClick=${() => store.setSetting('childMinutes', n)}>${n} min</button>`)}</div></div>
        <div class="toggle-row"><div class="grow"><p class="item-title">Microphone in children's lessons</p><p class="item-detail">Recordings stay in the browser and are never uploaded.</p></div>
          <label class="switch"><input type="checkbox" aria-label="Microphone for children" checked=${s.childMic} onChange=${(e) => store.setSetting('childMic', e.target.checked)}/><span></span></label></div>
      <//>
    <//>
    <${Section} title="Privacy">
      <ul class="outcomes">
        <li>Children's profiles hold a first name or nickname and an age group only.</li>
        <li>Voice recordings are analysed on this device. They are never uploaded or kept.</li>
        <li>There is no open AI chat for anyone in this version. Conversations are fixed scripts.</li>
        <li>No leaderboards, no contact with other users, no tutors.</li>
        <li>Progress is stored on this device. Syncing across devices needs accounts, which aren't built yet.</li>
      </ul>
    <//>
  <//>`;
}

export function FamilyReport({ id, learner }) {
  const [open, setOpen] = useState(!needsGate(learner) || gateOpen());
  if (!open) return html`<${Gate} onPass=${() => setOpen(true)}/>`;
  const l = store.learner(id);
  if (!l) return html`<${Shell} active="you"><${Top} back="#/family" backLabel="Family"/><p>Profile not found.</p><//>`;
  const del = () => { if (confirm(`Delete ${l.name || 'this profile'} and all of its progress? This can't be undone.`)) { store.deleteLearner(id); go(store.learner() ? '/family' : '/'); } };
  return html`<${Shell} active="you">
    <${Top} back="#/family" backLabel="Family"/>
    <${Title} title=${l.name || 'Learner'} sub=${l.kind === 'child' ? "What your child has practised. The app records that a child spoke, never how well. Ask them to say the phrases to you." : `Progress in ${language(l.language).name}.`}/>
    <${ProgressView} learner=${l} report/>
    <${Section} title="Manage"><div><${Button} kind="danger" icon="trash" onClick=${del}>Delete this profile<//></div><//>
  <//>`;
}

export function Profiles({ learner }) {
  const all = store.learners();
  const [gate, setGate] = useState(null);
  if (gate) return html`<${Gate} back="#/profiles" onPass=${() => { store.setActive(gate); go('/learn'); }}/>`;
  const pick = (l) => { if (learner && learner.kind === 'child' && l.kind !== 'child' && !gateOpen()) return setGate(l.id); store.setActive(l.id); go('/learn'); };
  return html`<div class="ob">
    <${Top} back=${learner ? '#/learn' : '#/'}/>
    <div class="ob-body"><h1 class="t-h1">Who's learning now?</h1>
      <div class="opts">${all.map((l) => html`<button class="opt" aria-pressed=${!!(learner && l.id === learner.id)} onClick=${() => pick(l)}><${Avatar} learner=${l}/><span class="opt-main"><span class="opt-title">${l.name || 'Learner'}</span><span class="opt-detail">${kindLabel(l)}, learning ${language(l.language).name}</span></span></button>`)}</div></div>
    <div class="ob-foot"><${Button} kind="secondary" full size="l" href=${learner && learner.kind === 'child' ? '#/family' : '#/start'} icon="plus">Add a learner<//></div>
  </div>`;
}

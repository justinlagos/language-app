import { html, useState } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Shell } from '../ui/shell.js';
import { Button, PageHead, Section, LRow, Back, Notice } from '../ui/components.js';
import { ProgressView } from './progress.js';
import { activity, vocabulary } from '../engine/learner.js';
import { isYoung } from '../engine/builder.js';
import { store } from '../core/store.js';
import { go } from '../core/router.js';

let unlockedUntil = 0;
export const gateOpen = () => Date.now() < unlockedUntil;

export function Gate({ onPass, back = '#/today' }) {
  const [q] = useState(() => ({ a: 6 + Math.floor(Math.random() * 4), b: 6 + Math.floor(Math.random() * 4) }));
  const [v, setV] = useState(''), [bad, setBad] = useState(false);
  const check = (e) => { e.preventDefault(); if (Number(v) === q.a * q.b) { unlockedUntil = Date.now() + 10 * 60000; onPass(); } else { setBad(true); setV(''); } };
  return html`<form class="ob" onSubmit=${check}>
    <a class="back" href=${back}><${Icon} name="back" size=${20}/>Back</a>
    <p class="eyebrow">For grown-ups</p><h1 class="d-l">Quick check</h1>
    <p class="lede">This area manages profiles and privacy.</p>
    <div class="field"><label for="g">What is ${q.a} × ${q.b}?</label><input id="g" inputmode="numeric" pattern="[0-9]*" value=${v} onInput=${(e) => setV(e.target.value)} autocomplete="off"/></div>
    ${bad ? html`<p class="small" role="alert">Not quite. Try again.</p>` : null}
    <div class="ob-foot"><${Button} type="submit" full size="l">Continue<//></div></form>`;
}

const needsGate = (learner) => learner && learner.kind === 'child';

export function Family({ learner }) {
  const [open, setOpen] = useState(!needsGate(learner) || gateOpen());
  if (!open) return html`<${Gate} onPass=${() => setOpen(true)}/>`;
  const all = store.learners();
  const s = store.settings();
  return html`<${Shell} active="family">
    <${PageHead} eyebrow="Family" title="Everyone learning." lede="Each person has their own profile, level and progress. Children's profiles are created and managed here."/>
    <${Section} title="Profiles">
      <div>${all.map((l) => {
        const w = activity(l.id, 7); const m = Math.round(w.reduce((t, d) => t + d.s, 0) / 60); const v = vocabulary(l.id);
        return html`<div class="member">
          <span class=${'avatar l' + (l.kind === 'child' ? ' child' : '')}>${(l.name || '?').slice(0, 1)}</span>
          <div class="grow stack-s"><p class="lrow-title">${l.name || (l.kind === 'child' ? 'Child' : 'Learner')}${l.id === store.get().activeLearnerId ? html` <span class="tag tag-dark">Active</span>` : null}</p>
            <p class="small">${l.kind === 'child' ? (isYoung(l) ? 'Child, 4 to 7' : 'Child, 8 to 12') : l.age === 'teen' ? 'Teen' : 'Adult'} · ${m} min this week · ${v.met.length} phrases</p></div>
          <div class="row nowrap"><a class="btn btn-ghost btn-s" href=${'#/family/' + l.id}>Report</a>${l.id !== store.get().activeLearnerId ? html`<button class="btn btn-secondary btn-s" onClick=${() => { store.setActive(l.id); go('/today'); }}>Switch</button>` : null}</div>
        </div>`;
      })}</div>
      <div class="row"><${Button} kind="secondary" icon="plus" href="#/start/child">Add a child<//><${Button} kind="ghost" icon="plus" href="#/start">Add an adult or teen<//></div>
    <//>
    <${Section} title="Children's settings">
      <div class="toggle-row"><div><p class="lrow-title">Daily session length</p><p class="small">Children see a gentle stop message after this.</p></div>
        <div class="seg">${[5, 10, 15].map((n) => html`<button class=${s.childMinutes === n ? 'on' : ''} onClick=${() => store.setSetting('childMinutes', n)}>${n} min</button>`)}</div></div>
      <div class="toggle-row"><div><p class="lrow-title">Microphone in children's lessons</p><p class="small">Recordings stay in the browser and are never uploaded.</p></div>
        <label class="switch"><input type="checkbox" aria-label="Microphone for children" checked=${s.childMic} onChange=${(e) => store.setSetting('childMic', e.target.checked)}/><span></span></label></div>
    <//>
    <${Section} title="Privacy">
      <ul class="outcomes">
        <li>Children's profiles hold a first name or nickname and an age group only.</li>
        <li>Voice recordings are analysed on this device and are not uploaded or kept.</li>
        <li>There is no open AI chat for anyone in this version. Conversations are fixed scripts.</li>
        <li>No leaderboards, no contact with other users, no tutors.</li>
        <li>Progress is stored on this device. Syncing across devices needs accounts, which are not built yet.</li>
      </ul>
    <//>
  <//>`;
}

export function FamilyReport({ id, learner }) {
  const [open, setOpen] = useState(!needsGate(learner) || gateOpen());
  if (!open) return html`<${Gate} onPass=${() => setOpen(true)}/>`;
  const l = store.learner(id);
  if (!l) return html`<${Shell} active="family"><p>Profile not found.</p><//>`;
  const del = () => { if (confirm(`Delete ${l.name || 'this profile'} and all of its progress? This cannot be undone.`)) { store.deleteLearner(id); go(store.learner() ? '/family' : '/'); } };
  return html`<${Shell} active="family">
    <${Back} href="#/family" label="Family"/>
    <${PageHead} eyebrow="Learning report" title=${l.name || 'Learner'} lede=${l.kind === 'child' ? 'What your child has practised. The app records that a child spoke, never how well; ask them to say the phrases to you.' : 'Progress for this profile.'}/>
    <${ProgressView} learner=${l} report/>
    <${Section} title="Manage"><div><${Button} kind="danger" icon="trash" onClick=${del}>Delete this profile<//></div><//>
  <//>`;
}

export function Profiles({ learner }) {
  const all = store.learners();
  const [gate, setGate] = useState(null);
  if (gate) return html`<${Gate} back="#/profiles" onPass=${() => { store.setActive(gate); go('/today'); }}/>`;
  const pick = (l) => { if (learner && learner.kind === 'child' && l.kind !== 'child' && !gateOpen()) return setGate(l.id); store.setActive(l.id); go('/today'); };
  return html`<div class="ob">
    <a class="back" href="#/today"><${Icon} name="back" size=${20}/>Back</a>
    <h1 class="d-l">Who is learning now?</h1>
    <div class="opts">${all.map((l) => html`<button class=${'opt' + (learner && l.id === learner.id ? ' on' : '')} onClick=${() => pick(l)}><span class=${'avatar' + (l.kind === 'child' ? ' child' : '')}>${(l.name || '?').slice(0, 1)}</span><span><strong>${l.name || 'Learner'}</strong><small>${l.kind === 'child' ? 'Child' : l.age === 'teen' ? 'Teen' : 'Adult'}</small></span></button>`)}</div>
    <div class="ob-foot"><${Button} kind="secondary" full href=${learner && learner.kind === 'child' ? '#/family' : '#/start'} icon="plus">Add a learner<//></div>
  </div>`;
}

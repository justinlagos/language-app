import { html, useState } from '../core/html.js';
import { Shell } from '../ui/shell.js';
import { Button, Top, Title, Section, Group, Item, Notice } from '../ui/components.js';
import { Gate, gateOpen } from './family.js';
import { C, LANGUAGES, pack } from '../engine/content.js';
import { store } from '../core/store.js';
import { go } from '../core/router.js';
import { providers, can, serverError, recordings } from '../speech/registry.js';
import { dayKey } from '../core/clock.js';

export function Settings({ learner, sub }) {
  const [open, setOpen] = useState(learner.kind !== 'child' || gateOpen());
  if (!open) return html`<${Gate} onPass=${() => setOpen(true)}/>`;
  return sub === 'status' ? html`<${Status}/>` : html`<${SettingsMain} learner=${learner}/>`;
}

const Switch = ({ label, checked, onChange }) => html`<label class="switch"><input type="checkbox" aria-label=${label} checked=${checked} onChange=${(e) => onChange(e.target.checked)}/><span></span></label>`;
const Row = ({ title, detail, children }) => html`<div class="toggle-row"><div class="grow"><p class="item-title">${title}</p>${detail ? html`<p class="item-detail">${detail}</p>` : null}</div>${children}</div>`;

function SettingsMain({ learner }) {
  const s = store.settings();
  const [name, setName] = useState(learner.name || ''), [place, setPlace] = useState(learner.place || '');
  const off = store.get().testing.dayOffset || 0;
  const download = () => { const b = new Blob([store.exportAll()], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'language-progress.json'; a.click(); };
  const wipe = () => { if (confirm("Delete every profile and all progress on this device? This can't be undone.")) { store.deleteAll(); go('/'); } };
  return html`<${Shell} active="you">
    <${Top} back="#/you" backLabel="You"/>
    <${Title} title="Settings"/>
    <${Section} title=${learner.name || 'This profile'}>
      <div class="field"><label for="sn">First name</label><input id="sn" class="input" value=${name} onInput=${(e) => setName(e.target.value)} onBlur=${() => store.updateLearner(learner.id, { name: name.trim() })}/></div>
      ${learner.kind !== 'child' ? html`<div class="field"><label for="sp">Where you live</label><input id="sp" class="input" value=${place} onInput=${(e) => setPlace(e.target.value)} onBlur=${() => store.updateLearner(learner.id, { place: place.trim() || null })}/><p class="t-tiny">Used when you practise saying where you live.</p></div>` : null}
      <${Group}>
        <${Row} title="Daily aim" detail="How long your daily plan is."><div class="seg">${[5, 10, 15, 20].map((n) => html`<button class=${learner.minutes === n ? 'on' : ''} aria-pressed=${learner.minutes === n} onClick=${() => store.updateLearner(learner.id, { minutes: n })}>${n}</button>`)}</div><//>
        ${learner.kind !== 'child' ? html`<${Row} title="Understand to Speak" detail="For people who understand a lot but find it hard to reply. You try to say each phrase before you hear it, and drills for things you already understand are skipped."><${Switch} label="Understand to Speak" checked=${learner.path === 'speaking-focus'} onChange=${(v) => store.updateLearner(learner.id, { path: v ? 'speaking-focus' : 'standard' })}/><//>` : null}
      <//>
    <//>
    <${Section} title="Sound and motion">
      <${Group}>
        <${Row} title="Answer sounds" detail="A short tone when you answer."><${Switch} label="Answer sounds" checked=${s.sounds !== false} onChange=${(v) => store.setSetting('sounds', v)}/><//>
        <${Row} title="Vibration" detail="On phones that support it."><${Switch} label="Vibration" checked=${s.haptics !== false} onChange=${(v) => store.setSetting('haptics', v)}/><//>
        <${Row} title="Reduce motion" detail="Turns off animation, including live audio drawing."><${Switch} label="Reduce motion" checked=${s.reducedMotion === 'on'} onChange=${(v) => { store.setSetting('reducedMotion', v ? 'on' : 'system'); document.documentElement.dataset.motion = v ? 'reduce' : ''; }}/><//>
      <//>
    <//>
    <${Section} title="Your data" note="Everything is stored in this browser only.">
      <div class="rowc" style="justify-content:flex-start"><${Button} kind="secondary" icon="download" onClick=${download}>Download my data<//><${Button} kind="danger" icon="trash" onClick=${wipe}>Delete everything<//></div>
    <//>
    <${Section} title="Testing tools" note=${`For testing spaced review. Moves this device's clock forward. ${off ? `Now ${off} ${off === 1 ? 'day' : 'days'} ahead (${dayKey()}).` : 'Now on today.'}`}>
      <div class="rowc" style="justify-content:flex-start"><${Button} kind="secondary" size="s" onClick=${() => store.update((d) => { d.testing.dayOffset = off + 1; })}>Move one day ahead<//>${off ? html`<${Button} kind="ghost" size="s" onClick=${() => store.update((d) => { d.testing.dayOffset = 0; })}>Back to today<//>` : null}</div>
    <//>
  <//>`;
}

function Status() {
  const ps = providers();
  const caps = [['tts', `${pack.name()} text to speech`], ['stt', 'Speech recognition'], ['streaming', 'Streaming speech'], ['record', 'Recording and voice detection'], ['playback', 'Playback at slow speed'], ['pitch', 'Pitch display'], ['turns', 'Conversation turn-taking']];
  const counts = C.itemList.reduce((m, it) => { const st = (it.validation && it.validation.status) || 'draft'; m[st] = (m[st] || 0) + 1; return m; }, {});
  return html`<${Shell} active="you">
    <${Top} back="#/settings" backLabel="Settings"/>
    <${Title} title="Voice and content status" sub="What is working in this version, and what is not yet."/>
    ${serverError() ? html`<div style="margin-top:16px"><${Notice} tone="warn">The capability service could not be reached: ${serverError()}<//></div>` : null}
    <${Section} title="Voice">
      <table class="status"><thead><tr><th>Provider</th><th>Role</th><th>State</th></tr></thead><tbody>
        ${ps.map((p) => html`<tr><td>${p.label}</td><td>${p.role}</td><td>${p.configured ? html`<span class="tag ok">Active</span>` : html`<span class="tag">${p.status}</span>`}</td></tr>`)}
        <tr><td>Native recordings</td><td>checked audio</td><td>${recordings().length ? recordings().length + ' clips' : html`<span class="tag">None yet</span>`}</td></tr>
      </tbody></table>
      <p class="t-small">Until native recordings exist, audio is a stand-in AI voice. It hasn't been checked by a native speaker, so tones may be wrong. ElevenLabs lists Yoruba for its current model, but not Igbo.</p>
    <//>
    <${Section} title="Features">
      <table class="status"><tbody>${caps.map(([k, label]) => { const c = can(k); return html`<tr><td>${label}</td><td>${c.available ? html`<span class="tag ok">Available</span>` : html`<span class="tag">Not yet</span>`}</td><td class="t-small">${c.available ? (c.provider || '') + (c.status ? ', ' + c.status : '') : c.reason}</td></tr>`; })}</tbody></table>
    <//>
    <${Section} title=${`${pack.name()} content`}>
      <p class="t-body">${C.itemList.length} words and phrases, ${C.lessonList.filter((l) => l.status !== 'in-preparation').length} lessons, ${C.convList.length} conversations and ${Object.keys(C.grammar).length} grammar notes.</p>
      <table class="status"><tbody>
        <tr><td>Unreviewed draft</td><td>${counts.draft || 0}</td></tr><tr><td>Reviewed by a native speaker</td><td>${counts.reviewed || 0}</td></tr><tr><td>Approved for learners</td><td>${counts.approved || 0}</td></tr>
      </tbody></table>
      <${Notice} tone="warn">All ${pack.name()} in this version is an AI-assisted draft. Native speakers need to review it before it's offered to learners as correct.<//>
    <//>
    <p class="t-tiny" style="margin-top:20px">Languages: ${LANGUAGES.map((l) => l.name).join(' and ')}.</p>
  <//>`;
}

import { html, useState } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Shell } from '../ui/shell.js';
import { Button, PageHead, Section, LRow, Back, Notice } from '../ui/components.js';
import { Gate, gateOpen } from './family.js';
import { C } from '../engine/content.js';
import { store } from '../core/store.js';
import { go } from '../core/router.js';
import { providers, can, serverError, recordings } from '../speech/registry.js';
import { dayKey } from '../core/clock.js';

export function Settings({ learner, sub }) {
  const [open, setOpen] = useState(learner.kind !== 'child' || gateOpen());
  if (!open) return html`<${Gate} onPass=${() => setOpen(true)}/>`;
  return sub === 'status' ? html`<${Status}/>` : html`<${SettingsMain} learner=${learner}/>`;
}

function SettingsMain({ learner }) {
  const s = store.settings();
  const [name, setName] = useState(learner.name || ''), [place, setPlace] = useState(learner.place || '');
  const off = store.get().testing.dayOffset || 0;
  const download = () => { const b = new Blob([store.exportAll()], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'nnoo-progress.json'; a.click(); };
  const wipe = () => { if (confirm('Delete every profile and all progress on this device? This cannot be undone.')) { store.deleteAll(); go('/'); } };
  return html`<${Shell} active="settings">
    <${PageHead} eyebrow="Settings" title="Settings."/>
    <${Section} title=${'Learner: ' + (learner.name || 'this profile')}>
      <div class="field"><label for="sn">First name</label><input id="sn" value=${name} onInput=${(e) => setName(e.target.value)} onBlur=${() => store.updateLearner(learner.id, { name: name.trim() })}/></div>
      ${learner.kind !== 'child' ? html`<div class="field"><label for="sp">Town or city (used in “I live in …” practice)</label><input id="sp" value=${place} onInput=${(e) => setPlace(e.target.value)} onBlur=${() => store.updateLearner(learner.id, { place: place.trim() || null })}/></div>` : null}
      <div class="toggle-row"><div><p class="lrow-title">Daily aim</p><p class="small">Shapes the plan on Today.</p></div><div class="seg">${[5, 10, 15, 20].map((n) => html`<button class=${learner.minutes === n ? 'on' : ''} onClick=${() => store.updateLearner(learner.id, { minutes: n })}>${n}</button>`)}</div></div>
      ${learner.kind !== 'child' ? html`<div class="toggle-row"><div><p class="lrow-title">Speaking focus</p><p class="small">Try to say each phrase before you hear it, and skip recognition drills for things you know. Best if you understand Igbo but find it hard to reply.</p></div>
        <label class="switch"><input type="checkbox" aria-label="Speaking focus" checked=${learner.path === 'speaking-focus'} onChange=${(e) => store.updateLearner(learner.id, { path: e.target.checked ? 'speaking-focus' : 'standard' })}/><span></span></label></div>` : null}
    <//>
    <${Section} title="Display">
      <div class="toggle-row"><div><p class="lrow-title">Reduce motion</p><p class="small">Turns off animation, including live audio drawing.</p></div>
        <label class="switch"><input type="checkbox" aria-label="Reduce motion" checked=${s.reducedMotion === 'on'} onChange=${(e) => { store.setSetting('reducedMotion', e.target.checked ? 'on' : 'system'); document.documentElement.dataset.motion = e.target.checked ? 'reduce' : ''; }}/><span></span></label></div>
    <//>
    <${Section} title="Voice and content"><div class="list"><${LRow} href="#/settings/status" icon="info" title="Voice and content status" detail="Which voice provider is active, what each feature can do, and how much content has been reviewed."/></div><//>
    <${Section} title="Your data">
      <div class="row"><${Button} kind="secondary" icon="download" onClick=${download}>Download my data<//><${Button} kind="danger" icon="trash" onClick=${wipe}>Delete everything<//></div>
      <p class="tiny">Everything is stored in this browser only.</p>
    <//>
    <${Section} title="Testing tools">
      <${Notice}>For testing spaced review and return visits. Moves this device's clock forward. Currently ${off ? `${off} ${off === 1 ? 'day' : 'days'} ahead (${dayKey()})` : 'on today'}.<//>
      <div class="row"><${Button} kind="ghost" size="s" onClick=${() => store.update((d) => { d.testing.dayOffset = off + 1; })}>Move one day ahead<//>${off ? html`<${Button} kind="ghost" size="s" onClick=${() => store.update((d) => { d.testing.dayOffset = 0; })}>Back to today<//>` : null}</div>
    <//>
  <//>`;
}

function Status() {
  const ps = providers();
  const caps = [['tts', 'Igbo text to speech'], ['stt', 'Speech recognition'], ['streaming', 'Streaming speech'], ['record', 'Recording and voice detection'], ['playback', 'Playback with slow speed'], ['pitch', 'Pitch display'], ['turns', 'Conversation turn-taking']];
  const counts = C.itemList.reduce((m, it) => { const st = (it.validation && it.validation.status) || 'draft'; m[st] = (m[st] || 0) + 1; return m; }, {});
  return html`<${Shell} active="settings">
    <${Back} href="#/settings" label="Settings"/>
    <${PageHead} eyebrow="Settings" title="Voice and content status." lede="What is genuinely working in this version, and what is not."/>
    ${serverError() ? html`<${Notice} tone="warn">The capability service could not be reached: ${serverError()}<//>` : null}
    <${Section} title="Voice providers">
      <table class="status"><thead><tr><th>Provider</th><th>Role</th><th>State</th></tr></thead><tbody>
        ${ps.map((p) => html`<tr><td>${p.label}</td><td>${p.role}</td><td>${p.configured ? html`<span class="tag tag-ok">Active</span>` : html`<span class="tag">${p.status}</span>`}</td></tr>`)}
        <tr><td>Native recordings</td><td>verified audio</td><td>${recordings().length ? recordings().length + ' clips' : html`<span class="tag">None yet</span>`}</td></tr>
      </tbody></table>
    <//>
    <${Section} title="Capabilities">
      <table class="status"><tbody>${caps.map(([k, label]) => { const c = can(k); return html`<tr><td>${label}</td><td>${c.available ? html`<span class="tag tag-ok">Available</span>` : html`<span class="tag">Not available</span>`}</td><td class="small">${c.available ? (c.provider || '') + (c.status ? ' · ' + c.status : '') : c.reason}</td></tr>`; })}</tbody></table>
    <//>
    <${Section} title="Content">
      <p class="body">${C.itemList.length} words and phrases, ${C.lessonList.filter((l) => l.status !== 'in-preparation').length} lessons, ${C.convList.length} conversations, ${Object.keys(C.grammar).length} grammar notes.</p>
      <table class="status"><tbody>
        <tr><td>Unreviewed draft</td><td>${counts.draft || 0}</td></tr><tr><td>Reviewed by a native speaker</td><td>${counts.reviewed || 0}</td></tr><tr><td>Approved for learners</td><td>${counts.approved || 0}</td></tr>
      </tbody></table>
      <${Notice} tone="warn">All Igbo in this version is an AI-assisted draft. It must be reviewed by native speakers before it is offered to learners as correct.<//>
    <//>
  <//>`;
}

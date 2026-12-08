import { html } from '../core/html.js';
import { Icon } from './icons.js';
import { store } from '../core/store.js';
import { isYoung } from '../engine/builder.js';

const NAV = [
  { id: 'today', label: 'Today', icon: 'today', href: '#/today' },
  { id: 'learn', label: 'Learn', icon: 'learn', href: '#/learn' },
  { id: 'speak', label: 'Speak', icon: 'speak', href: '#/speak' },
  { id: 'practise', label: 'Practise', icon: 'practise', href: '#/practise' },
  { id: 'library', label: 'Library', icon: 'library', href: '#/library' }
];
const MORE = [
  { id: 'progress', label: 'Progress', icon: 'chart', href: '#/progress' },
  { id: 'family', label: 'Family', icon: 'family', href: '#/family' },
  { id: 'settings', label: 'Settings', icon: 'settings', href: '#/settings' }
];

export function navFor(learner) { return learner && isYoung(learner) ? NAV.filter((n) => ['today', 'learn', 'practise'].includes(n.id)) : NAV; }

export function Shell({ active, children, wide, narrow }) {
  const learner = store.learner();
  const nav = navFor(learner);
  return html`<div class="shell">
    <aside class="sidebar" aria-label="Main">
      <a class="wordmark" href="#/today" lang="ig">nnọọ.</a>
      <nav class="side-nav">${nav.map((n) => html`<a class=${'side-link' + (active === n.id ? ' on' : '')} href=${n.href} aria-current=${active === n.id ? 'page' : undefined}><${Icon} name=${n.icon} size=${20}/>${n.label}</a>`)}</nav>
      <nav class="side-foot">${MORE.map((n) => html`<a class=${'side-link' + (active === n.id ? ' on' : '')} href=${n.href}><${Icon} name=${n.icon} size=${20}/>${n.label}</a>`)}
        ${learner ? html`<a class="side-link" href="#/profiles"><span class=${'avatar' + (learner.kind === 'child' ? ' child' : '')} style="width:28px;height:28px;font-size:12px">${(learner.name || '?').slice(0, 1)}</span>${learner.name || 'Learner'}</a>` : null}</nav>
    </aside>
    <main class="main" id="main">
      <div class=${'page' + (wide ? ' wide' : '') + (narrow ? ' narrow' : '') + (learner && isYoung(learner) ? ' young' : '')}>${children}</div>
    </main>
    <nav class="tabbar" aria-label="Main" style=${`grid-template-columns:repeat(${nav.length},1fr)`}>
      ${nav.map((n) => html`<a class=${'tab' + (active === n.id ? ' on' : '')} href=${n.href} aria-current=${active === n.id ? 'page' : undefined}><${Icon} name=${n.icon} size=${22}/>${n.label}</a>`)}
    </nav>
  </div>`;
}

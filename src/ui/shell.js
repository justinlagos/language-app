import { html } from '../core/html.js';
import { Icon } from './icons.js';
import { Avatar } from './components.js';
import { store } from '../core/store.js';
import { isYoung } from '../engine/builder.js';
import { C, language } from '../engine/content.js';

// Four places, always in the same order. Young children see only Learn and Practise.
const NAV = [
  { id: 'learn', label: 'Learn', icon: 'learn', href: '#/learn' },
  { id: 'speak', label: 'Speak', icon: 'speak', href: '#/speak' },
  { id: 'practise', label: 'Practise', icon: 'practise', href: '#/practise' },
  { id: 'you', label: 'You', icon: 'user', href: '#/you' }
];

export function navFor(learner) { return learner && isYoung(learner) ? NAV.filter((n) => ['learn', 'practise'].includes(n.id)) : NAV; }

// The mark is the word for welcome in the language being learned.
export function Mark({ lang }) {
  const l = language(lang || C.lang);
  return html`<span class="mark" lang=${l.id}>${l.welcome.toLowerCase()}<i aria-hidden="true"></i></span>`;
}

export function Shell({ active, children, wide, narrow }) {
  const learner = store.learner();
  const nav = navFor(learner);
  const young = learner && isYoung(learner);
  return html`<div class="app">
    <aside class="rail" aria-label="Main">
      <a href="#/learn" aria-label="Learn, home"><${Mark}/></a>
      <nav>${nav.map((n) => html`<a class=${'rail-link' + (active === n.id ? ' on' : '')} href=${n.href} aria-current=${active === n.id ? 'page' : undefined}><${Icon} name=${n.icon} size=${22}/>${n.label}</a>`)}</nav>
      ${learner ? html`<div class="rail-foot"><a class="rail-link" href="#/profiles"><${Avatar} learner=${learner} size="s"/>${learner.name || 'Learner'}</a></div>` : null}
    </aside>
    <main class="main" id="main">
      <div class=${'page' + (wide ? ' wide' : '') + (narrow ? ' narrow' : '') + (young ? ' young' : '')} key=${active}>${children}</div>
    </main>
    <nav class="tabbar" aria-label="Main">
      ${nav.map((n) => html`<a class=${'tab' + (active === n.id ? ' on' : '')} href=${n.href} aria-current=${active === n.id ? 'page' : undefined}><${Icon} name=${n.icon} size=${24}/>${n.label}</a>`)}
    </nav>
  </div>`;
}

import { html, render, useState, useEffect } from './core/html.js';
import { store } from './core/store.js';
import { useRoute, go } from './core/router.js';
import { dayKey } from './core/clock.js';
import { C, loadContent, language } from './engine/content.js';
import { initRegistry, loadRecordings } from './speech/registry.js';
import { Button, DoneMark } from './ui/components.js';
import { Welcome, Onboarding } from './screens/onboarding.js';
import { Learn, Unit } from './screens/learn.js';
import { LessonScreen, PracticeScreen } from './screens/lesson.js';
import { SpeakHub, Conversation } from './screens/speak.js';
import { PractiseHub, Studio } from './screens/practise.js';
import { Words, GrammarList, GrammarDetail } from './screens/library.js';
import { Progress } from './screens/progress.js';
import { Family, FamilyReport, Profiles, Gate, gateOpen } from './screens/family.js';
import { Settings } from './screens/settings.js';
import { You } from './screens/you.js';

// Children's daily limit, set by the parent in Family.
function overLimit(learner) {
  if (!learner || learner.kind !== 'child') return false;
  const d = store.progress(learner.id).days[dayKey()];
  return d && d.s >= (store.settings().childMinutes || 10) * 60;
}
function Break({ onOverride }) {
  const [gate, setGate] = useState(false);
  if (gate) return html`<${Gate} onPass=${onOverride}/>`;
  return html`<div class="ob young"><div class="ob-top"></div>
    <div class="ob-body" style="align-items:center;text-align:center;justify-content:center"><${DoneMark}/>
      <h1 class="t-h1">That's your ${language().name} for today</h1>
      <p class="t-lede">Come back tomorrow. Try saying a word to someone at home!</p></div>
    <div class="ob-foot"><${Button} full size="l" href="#/learn">OK<//><${Button} kind="text" full onClick=${() => setGate(true)}>Grown-ups: allow more time today<//></div></div>`;
}
let overrideDay = null;

// Content is loaded for the language being learned. Switching language loads the other pack.
let loading = null;
function ensureLanguage(lang, done) {
  if (loading && loading.lang === lang) return;
  loading = { lang, p: Promise.all([loadContent(lang), loadRecordings(lang)]).then(() => { loading = null; done(); }).catch((e) => { loading = null; console.error(e); showError(); }) };
}

function App() {
  const r = useRoute();
  const [, tick] = useState(0);
  useEffect(() => store.subscribe(() => tick((x) => x + 1)), []);
  const learner = store.learner();
  const a = r.args;
  const want = r.name === 'start' && r.query.get('lang') ? r.query.get('lang') : learner ? learner.language || 'ig' : C.lang || 'ig';
  if (C.lang !== want) { ensureLanguage(want, () => tick((x) => x + 1)); return html`<${Boot}/>`; }
  if (!learner && !['', 'start', 'profiles'].includes(r.name)) { go('/'); return null; }
  const limited = ['lesson', 'review', 'practise'].includes(r.name) && overLimit(learner) && overrideDay !== dayKey();
  if (limited && !(r.name === 'practise' && !a[0])) return html`<${Break} onOverride=${() => { overrideDay = dayKey(); tick((x) => x + 1); }}/>`;
  switch (r.name) {
    case '': return html`<${Welcome}/>`;
    case 'start': return a[0] === 'child' && learner && learner.kind === 'child' && !gateOpen() ? html`<${Gate} onPass=${() => tick((x) => x + 1)}/>` : html`<${Onboarding} key=${location.hash} forChild=${a[0] === 'child'} lang=${want}/>`;
    case 'today': case 'learn': return html`<${Learn} learner=${learner}/>`;
    case 'unit': return html`<${Unit} key=${a[0]} id=${a[0]} learner=${learner}/>`;
    case 'lesson': return html`<${LessonScreen} key=${a[0]} id=${a[0]} learner=${learner}/>`;
    case 'review': return html`<${PracticeScreen} key="review" kind="review" learner=${learner}/>`;
    case 'practise': return a[0] ? html`<${PracticeScreen} key=${a[0]} kind=${a[0]} learner=${learner}/>` : html`<${PractiseHub} learner=${learner}/>`;
    case 'speak': return a[0] ? html`<${Conversation} key=${a[0]} id=${a[0]} learner=${learner}/>` : html`<${SpeakHub} learner=${learner}/>`;
    case 'pronounce': return html`<${Studio} learner=${learner} itemId=${a[0]}/>`;
    case 'words': case 'library': return html`<${Words} learner=${learner} query=${r.query}/>`;
    case 'grammar': return a[0] ? html`<${GrammarDetail} key=${a[0]} id=${a[0]}/>` : html`<${GrammarList}/>`;
    case 'you': return html`<${You} learner=${learner}/>`;
    case 'progress': return html`<${Progress} learner=${learner}/>`;
    case 'family': return a[0] ? html`<${FamilyReport} key=${a[0]} id=${a[0]} learner=${learner}/>` : html`<${Family} learner=${learner}/>`;
    case 'profiles': return html`<${Profiles} learner=${learner}/>`;
    case 'settings': return html`<${Settings} key=${a[0] || 'main'} learner=${learner} sub=${a[0]}/>`;
    default: go(learner ? '/learn' : '/'); return null;
  }
}

const Boot = () => html`<div class="boot" aria-live="polite"><span class="mark">${language().welcome.toLowerCase()}<i></i></span><p class="t-small">Loading the course</p></div>`;
function showError() {
  document.getElementById('app').innerHTML = '<div class="ob"><div class="ob-body"><h1 class="t-h1">The course could not load</h1><p class="t-lede">Check your connection and reload the page.</p></div></div>';
}

async function boot() {
  const root = document.getElementById('app');
  if (store.settings().reducedMotion === 'on') document.documentElement.dataset.motion = 'reduce';
  try {
    const l = store.learner();
    const lang = (l && l.language) || 'ig';
    await Promise.all([loadContent(lang), initRegistry(), loadRecordings(lang)]);
    if (l && (location.hash === '' || location.hash === '#/' || location.hash === '#/today')) go('/learn');
    render(html`<${App}/>`, root);
  } catch (e) { showError(); console.error(e); }
}
boot();

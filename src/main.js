import { html, render, useState, useEffect } from './core/html.js';
import { store } from './core/store.js';
import { useRoute, go } from './core/router.js';
import { dayKey } from './core/clock.js';
import { loadContent } from './engine/content.js';
import { initRegistry } from './speech/registry.js';
import { Icon } from './ui/icons.js';
import { Button } from './ui/components.js';
import { Welcome, Onboarding } from './screens/onboarding.js';
import { Today } from './screens/today.js';
import { Learn, Unit } from './screens/learn.js';
import { LessonScreen, PracticeScreen } from './screens/lesson.js';
import { SpeakHub, Conversation } from './screens/speak.js';
import { PractiseHub, Studio } from './screens/practise.js';
import { Library, Dictionary, GrammarList, GrammarDetail } from './screens/library.js';
import { Progress } from './screens/progress.js';
import { Family, FamilyReport, Profiles, Gate, gateOpen } from './screens/family.js';
import { Settings } from './screens/settings.js';

// Children's daily limit, set by the parent in Family.
function overLimit(learner) {
  if (!learner || learner.kind !== 'child') return false;
  const d = store.progress(learner.id).days[dayKey()];
  return d && d.s >= (store.settings().childMinutes || 10) * 60;
}
function Break({ onOverride }) {
  const [gate, setGate] = useState(false);
  if (gate) return html`<${Gate} onPass=${onOverride}/>`;
  return html`<div class="ob young" style="justify-content:center;text-align:center;align-items:center">
    <div class="done-mark"><${Icon} name="check" size=${28}/></div>
    <h1 class="d-l" style="font-family:var(--young)">That's your Igbo for today.</h1>
    <p class="lede" style="font-family:var(--young)">Come back tomorrow. Try saying a word to someone at home!</p>
    <div class="ob-foot" style="width:100%"><${Button} full size="l" href="#/today">OK<//><${Button} kind="text" onClick=${() => setGate(true)}>Grown-ups: allow more time today<//></div></div>`;
}
let overrideDay = null;

function App() {
  const r = useRoute();
  const [, tick] = useState(0);
  useEffect(() => store.subscribe(() => tick((x) => x + 1)), []);
  const learner = store.learner();
  const a = r.args;
  if (!learner && !['', 'start'].includes(r.name)) { go('/'); return null; }
  const limited = ['lesson', 'review', 'practise'].includes(r.name) && overLimit(learner) && overrideDay !== dayKey();
  if (limited && !(r.name === 'practise' && !a[0])) return html`<${Break} onOverride=${() => { overrideDay = dayKey(); tick((x) => x + 1); }}/>`;
  switch (r.name) {
    case '': return html`<${Welcome}/>`;
    case 'start': return a[0] === 'child' && learner && learner.kind === 'child' && !gateOpen() ? html`<${Gate} onPass=${() => tick((x) => x + 1)}/>` : html`<${Onboarding} key=${location.hash} forChild=${a[0] === 'child'}/>`;
    case 'today': return html`<${Today} learner=${learner}/>`;
    case 'learn': return html`<${Learn} learner=${learner}/>`;
    case 'unit': return html`<${Unit} key=${a[0]} id=${a[0]} learner=${learner}/>`;
    case 'lesson': return html`<${LessonScreen} key=${a[0]} id=${a[0]} learner=${learner}/>`;
    case 'review': return html`<${PracticeScreen} key="review" kind="review" learner=${learner}/>`;
    case 'practise': return a[0] ? html`<${PracticeScreen} key=${a[0]} kind=${a[0]} learner=${learner}/>` : html`<${PractiseHub} learner=${learner}/>`;
    case 'speak': return a[0] ? html`<${Conversation} key=${a[0]} id=${a[0]} learner=${learner}/>` : html`<${SpeakHub} learner=${learner}/>`;
    case 'pronounce': return html`<${Studio} learner=${learner} itemId=${a[0]}/>`;
    case 'library': return a[0] === 'dictionary' ? html`<${Dictionary} learner=${learner}/>` : a[0] === 'grammar' ? html`<${GrammarList}/>` : html`<${Library} learner=${learner} query=${r.query}/>`;
    case 'grammar': return html`<${GrammarDetail} id=${a[0]}/>`;
    case 'progress': return html`<${Progress} learner=${learner}/>`;
    case 'family': return a[0] ? html`<${FamilyReport} key=${a[0]} id=${a[0]} learner=${learner}/>` : html`<${Family} learner=${learner}/>`;
    case 'profiles': return html`<${Profiles} learner=${learner}/>`;
    case 'settings': return html`<${Settings} key=${a[0] || 'main'} learner=${learner} sub=${a[0]}/>`;
    default: go(learner ? '/today' : '/'); return null;
  }
}

async function boot() {
  const root = document.getElementById('app');
  if (store.settings().reducedMotion === 'on') document.documentElement.dataset.motion = 'reduce';
  try {
    await Promise.all([loadContent('ig'), initRegistry()]);
    if (store.learner() && (location.hash === '' || location.hash === '#/')) go('/today');
    render(html`<${App}/>`, root);
  } catch (e) {
    root.innerHTML = '<div class="ob"><h1 class="d-l">The course could not load.</h1><p class="lede">Check your connection and reload the page.</p></div>';
    console.error(e);
  }
}
boot();

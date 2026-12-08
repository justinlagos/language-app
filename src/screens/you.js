import { html, useState } from '../core/html.js';
import { Shell } from '../ui/shell.js';
import { Top, Section, Group, Item, Avatar, Notice } from '../ui/components.js';
import { Gate, gateOpen } from './family.js';
import { LANGUAGES, language } from '../engine/content.js';
import { vocabulary } from '../engine/learner.js';
import { isYoung } from '../engine/builder.js';
import { store } from '../core/store.js';

const CAT = { new: 'New learner', some: 'Knows a little already', receptive: 'Understand to Speak', conversational: 'Already speaks some' };

// Everything about the person: language, progress, family and settings, in one place.
export function You({ learner }) {
  const [open, setOpen] = useState(learner.kind !== 'child' || gateOpen());
  if (!open) return html`<${Gate} back="#/learn" onPass=${() => setOpen(true)}/>`;
  const L = language(learner.language);
  const v = vocabulary(learner.id);
  const cat = learner.kind === 'child' ? (isYoung(learner) ? 'Child, 4 to 7' : 'Child, 8 to 12') : CAT[learner.category] || null;
  const started = store.languagesFor(learner.id);
  const switchTo = (id) => { if (id !== learner.language) store.updateLearner(learner.id, { language: id }); };
  return html`<${Shell} active="you">
    <div class="top"></div>
    <div class="profile-head"><${Avatar} learner=${learner} size="l"/><div class="grow"><h1 class="t-h2">${learner.name || 'Learner'}</h1><p class="t-small">Learning ${L.name}${cat ? `. ${cat}` : ''}</p></div></div>
    <${Section} title="Language" note="Each language keeps its own progress. You can switch back at any time.">
      <div class="lang-switch" role="group" aria-label="Language you are learning">
        ${LANGUAGES.map((l) => html`<button class="lang-opt" aria-pressed=${l.id === learner.language} onClick=${() => switchTo(l.id)}>
          <b lang=${l.id}>${l.native}</b><span>${l.name}${l.id === learner.language ? ', learning now' : started.includes(l.id) ? ', started' : ''}</span></button>`)}
      </div>
    <//>
    <${Section} title="Progress">
      <${Group}>
        <${Item} href="#/progress" icon="chart" title="Your progress" detail=${v.met.length ? `${v.met.length} words and phrases met. Skills, practice time and what to work on.` : 'Skills, practice time and what to work on.'}/>
      <//>
    <//>
    <${Section} title="Family">
      <${Group}>
        <${Item} href="#/family" icon="family" title="Family and reports" detail="Everyone learning on this device, and children's settings."/>
        <${Item} href="#/profiles" icon="user" title="Switch learner"/>
      <//>
    <//>
    <${Section} title="App">
      <${Group}>
        <${Item} href="#/settings" icon="settings" title="Settings" detail="Name, daily aim, Understand to Speak, sounds and motion."/>
        <${Item} href="#/settings/status" icon="info" title="Voice and content status" detail="What is working in this version and what is still a draft."/>
      <//>
    <//>
  <//>`;
}

import { html, useState } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Shell } from '../ui/shell.js';
import { Button, PageHead, Section, LRow, Back, Play, ContentTag, Marks, Notice } from '../ui/components.js';
import { C, item, clip, grammar as getGrammar, lesson } from '../engine/content.js';
import { vocabulary, itemState } from '../engine/learner.js';
import { norm } from '../engine/check.js';

const Tabs = ({ on }) => html`<nav class="seg" aria-label="Library sections">
  <a class=${on === 'words' ? 'on' : ''} href="#/library" aria-current=${on === 'words' ? 'page' : undefined}>My words</a>
  <a class=${on === 'dictionary' ? 'on' : ''} href="#/library/dictionary" aria-current=${on === 'dictionary' ? 'page' : undefined}>Dictionary</a>
  <a class=${on === 'grammar' ? 'on' : ''} href="#/library/grammar" aria-current=${on === 'grammar' ? 'page' : undefined}>Grammar</a></nav>`;

const usedIn = (id) => C.lessonList.filter((l) => (l.items || []).includes(id)).map((l) => l);

function Entry({ id, learner, showState }) {
  const it = item(id);
  const [open, setOpen] = useState(false);
  const r = learner ? itemState(learner.id, id) : null;
  const sk = (k) => (r && r.skills[k]) || { c: 0, n: 0 };
  const level = r ? ((sk('listen').c || sk('read').c) ? 1 : 0) + ((sk('recall').c || sk('construct').c) ? 1 : 0) + (r.speak.independent ? 1 : 0) : 0;
  const ls = usedIn(id);
  return html`<div class="entry">
    <button class="grow" style="background:none;border:0;padding:0;text-align:left;cursor:pointer" onClick=${() => setOpen(!open)} aria-expanded=${open}>
      <p class="ig ig-m" lang="ig">${it.toneMarked || it.ig}</p><p class="en">${it.en}</p></button>
    <div class="row nowrap">${showState ? html`<${Marks} n=${level} label=${['Met', 'Recognised', 'Produced from memory', 'Said on your own'][level]}/>` : null}<${Play} clip=${clip.item(id)} label="Hear it" mini showStatus=${false}/></div>
    ${open ? html`<div class="entry-more">
      ${it.lit && it.lit !== it.en ? html`<p class="small"><em>Literally:</em> ${it.lit}</p>` : null}
      ${it.note ? html`<p class="body">${it.note}</p>` : null}
      <dl class="facts-list">
        <dt>Type</dt><dd>${it.type}</dd>
        ${ls.length ? html`<dt>Taught in</dt><dd>${ls.map((l) => html`<a href=${'#/lesson/' + l.id}>${l.title}</a>`)}</dd>` : null}
        ${it.grammar ? html`<dt>Grammar</dt><dd><a href=${'#/grammar/' + it.grammar}>${getGrammar(it.grammar).title}</a></dd>` : null}
        ${r ? html`<dt>Your practice</dt><dd>${['listen', 'read', 'recall', 'construct'].filter((k) => sk(k).n).map((k) => `${{ listen: 'heard', read: 'read', recall: 'written', construct: 'built' }[k]} ${Math.round(sk(k).c)}/${sk(k).n}`).join(' · ') || 'Seen in a lesson'}${r.speak.independent || r.speak.model ? ` · said ${r.speak.independent + r.speak.model}×` : ''}</dd>
          <dt>Next review</dt><dd>${r.srs.due || 'Not scheduled'}</dd>` : null}
        <dt>Status</dt><dd><${ContentTag} item=${it}/> ${it.source ? html`<span class="tiny">Tones: ${it.source}</span>` : null}</dd>
      </dl>
      ${it.toneMarked ? html`<${Button} kind="ghost" size="s" icon="tone" href=${'#/pronounce/' + id}>Open in Pronunciation Studio<//>` : null}
    </div>` : null}
  </div>`;
}

export function Library({ learner, query }) {
  const v = vocabulary(learner.id);
  const f = query.get('f');
  const groups = [
    { id: 'spoken', title: 'Said on your own', ids: v.spoken, note: 'Spoken without hearing the model first.' },
    { id: 'recall', title: 'Produced from memory', ids: v.recalled.filter((x) => !v.spoken.includes(x)), note: 'Written or built correctly from the English.' },
    { id: 'recognised', title: 'Recognised', ids: v.recognised.filter((x) => !v.recalled.includes(x) && !v.spoken.includes(x)), note: 'Understood when heard or read.' },
    { id: 'met', title: 'Met', ids: v.met.filter((x) => !v.recognised.includes(x) && !v.recalled.includes(x) && !v.spoken.includes(x)), note: 'Seen in a lesson, not yet checked.' }
  ].filter((g) => !f || g.id === f || (f === 'recall' && g.id === 'spoken'));
  return html`<${Shell} active="library">
    <${PageHead} eyebrow="Library" title="Your Igbo." lede=${v.met.length ? `${v.met.length} words and phrases so far. Tap one for its details and your practice history.` : 'Words and phrases appear here as you meet them in lessons.'}/>
    <${Tabs} on="words"/>
    ${f ? html`<a class="btn btn-text" href="#/library">Show all</a>` : null}
    ${v.met.length ? groups.map((g) => g.ids.length ? html`<${Section} title=${`${g.title} · ${g.ids.length}`}><p class="tiny">${g.note}</p><div>${g.ids.map((id) => html`<${Entry} key=${id} id=${id} learner=${learner} showState/>`)}</div><//>` : null)
      : html`<div class="stack"><p class="body">Nothing yet. Your first lesson takes about five minutes.</p><div><${Button} href="#/today">Go to Today<//></div></div>`}
  <//>`;
}

export function Dictionary({ learner }) {
  const [q, setQ] = useState('');
  const nq = norm(q).replace(/[̣̇]/g, '');
  const all = C.itemList;
  const res = nq ? all.filter((it) => norm(it.ig).replace(/[̣̇]/g, '').includes(nq) || it.en.toLowerCase().includes(q.toLowerCase().trim())) : all;
  return html`<${Shell} active="library">
    <${PageHead} eyebrow="Library" title="Dictionary." lede="Every word and phrase in the course, with audio. Search in Igbo or English; dots and tone marks are optional when searching."/>
    <${Tabs} on="dictionary"/>
    <label class="search"><${Icon} name="search" size=${20}/><span class="sr">Search</span><input type="search" value=${q} onInput=${(e) => setQ(e.target.value)} placeholder="Search Igbo or English" autocomplete="off" spellcheck="false"/></label>
    <p class="tiny">${res.length} ${res.length === 1 ? 'entry' : 'entries'}. All entries are drafts awaiting native-speaker review.</p>
    <div>${res.map((it) => html`<${Entry} key=${it.id} id=${it.id} learner=${learner}/>`)}</div>
    ${!res.length ? html`<p class="body">No match for “${q}”. The dictionary covers the words in the course so far.</p>` : null}
  <//>`;
}

export function GrammarList() {
  return html`<${Shell} active="library">
    <${PageHead} eyebrow="Library" title="Grammar." lede="How Igbo sentences work, in short notes with examples you can hear."/>
    <${Tabs} on="grammar"/>
    <div class="list">${Object.values(C.grammar).map((g) => html`<${LRow} href=${'#/grammar/' + g.id} icon="grammar" title=${g.title} detail=${g.summary}/>`)}</div>
  <//>`;
}

export function GrammarDetail({ id }) {
  const g = getGrammar(id);
  if (!g) return html`<${Shell} active="library"><p>Not found.</p><//>`;
  return html`<${Shell} active="library" narrow>
    <${Back} href="#/library/grammar" label="Grammar"/>
    <${PageHead} eyebrow=${'Grammar · ' + (g.level === 'foundation' ? 'Foundation' : g.level)} title=${g.title} lede=${g.summary}/>
    <div class="stack">${g.body.map((p) => html`<p class="body">${p}</p>`)}</div>
    <${Section} title="Examples"><div>${g.examples.map((e) => { const it = item(e.item); return html`<div class="entry"><div><p class="ig ig-m" lang="ig">${it.toneMarked || it.ig}</p><p class="en">${it.en}</p></div><${Play} clip=${clip.item(e.item)} label="Hear it" mini showStatus=${false}/></div>`; })}</div><//>
    <p class="tiny">${g.source ? 'Source: ' + g.source : 'Draft explanation, pending review by an Igbo teacher.'}</p>
  <//>`;
}

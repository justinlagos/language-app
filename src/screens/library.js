import { html, useState } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Shell } from '../ui/shell.js';
import { Button, Top, Title, Section, Group, Item, Play, Marks, LANG } from '../ui/components.js';
import { C, item, clip, grammar as getGrammar, pack } from '../engine/content.js';
import { vocabulary, itemState } from '../engine/learner.js';
import { norm } from '../engine/check.js';

const usedIn = (id) => C.lessonList.filter((l) => (l.items || []).includes(id));
const STAGE = ['Met', 'Recognised', 'Produced from memory', 'Said on your own'];

function Entry({ id, learner }) {
  const it = item(id);
  const [open, setOpen] = useState(false);
  const r = learner ? itemState(learner.id, id) : null;
  const sk = (k) => (r && r.skills[k]) || { c: 0, n: 0 };
  const level = r ? ((sk('listen').c || sk('read').c) ? 1 : 0) + ((sk('recall').c || sk('construct').c) ? 1 : 0) + (r.speak.independent ? 1 : 0) : 0;
  const ls = usedIn(id);
  return html`<div class="entry">
    <button class="entry-btn" onClick=${() => setOpen(!open)} aria-expanded=${open}>
      <span class="ph-s" lang=${LANG()}>${it.toneMarked || it.ig}</span><span class="t-small">${it.en}</span></button>
    ${r ? html`<${Marks} n=${level} label=${STAGE[level]}/>` : null}
    <${Play} clip=${clip.item(id)} label=${'Hear ' + it.en} mini/>
    ${open ? html`<div class="entry-more">
      ${it.lit && it.lit !== it.en ? html`<p class="t-small">Literally: ${it.lit}</p>` : null}
      ${it.note ? html`<p class="t-body">${it.note}</p>` : null}
      <dl class="facts-list">
        ${ls.length ? html`<dt>Taught in</dt><dd>${ls.map((l) => html`<a href=${'#/lesson/' + l.id}>${l.title}</a>`)}</dd>` : null}
        ${it.grammar && getGrammar(it.grammar) ? html`<dt>Grammar</dt><dd><a href=${'#/grammar/' + it.grammar}>${getGrammar(it.grammar).title}</a></dd>` : null}
        ${r ? html`<dt>Your practice</dt><dd>${['listen', 'read', 'recall', 'construct'].filter((k) => sk(k).n).map((k) => `${{ listen: 'heard', read: 'read', recall: 'written', construct: 'built' }[k]} ${Math.round(sk(k).c)} of ${sk(k).n}`).join(', ') || 'Seen in a lesson'}${r.speak.independent || r.speak.model ? `, said ${r.speak.independent + r.speak.model} times` : ''}</dd>
          <dt>Next review</dt><dd>${r.srs.due ? new Date(r.srs.due + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : 'Not scheduled'}</dd>` : null}
        <dt>Checked by</dt><dd>${(it.validation && it.validation.status) === 'approved' ? 'A native speaker' : 'Not yet reviewed'}${it.source ? `. Tones: ${it.source}` : ''}</dd>
      </dl>
      ${it.toneMarked ? html`<div><${Button} kind="ghost" size="s" icon="tone" href=${'#/pronounce/' + id}>Open in Tone studio<//></div>` : null}
    </div>` : null}
  </div>`;
}

export function Words({ learner, query }) {
  const v = vocabulary(learner.id);
  const [q, setQ] = useState('');
  const [f, setF] = useState(query && query.get('f') ? (['met', 'recognised', 'recalled', 'spoken'].includes(query.get('f')) ? query.get('f') : 'met') : 'all');
  const strip = (s) => norm(s).replace(/[̣̇]/g, '');
  const nq = strip(q);
  const pool = f === 'all' ? C.itemList : v[f].map(item).filter(Boolean);
  const FILTERS = [['all', 'All', C.itemList.length], ['met', 'Met', v.met.length], ['recognised', 'Recognised', v.recognised.length], ['recalled', 'Produced', v.recalled.length], ['spoken', 'Said aloud', v.spoken.length]];
  const res = nq ? pool.filter((it) => strip(it.ig).includes(nq) || it.en.toLowerCase().includes(q.toLowerCase().trim())) : pool;
  return html`<${Shell} active="practise">
    <${Top} back="#/practise" backLabel="Practise"/>
    <${Title} title="Words" sub=${`Every word and phrase in the course, with audio. Search in English or ${pack.name()}. Dots and tone marks are optional.`}/>
    <div style="display:grid;gap:12px;margin-top:20px">
      <label class="search"><${Icon} name="search" size=${20}/><span class="sr">Search</span><input type="search" value=${q} onInput=${(e) => setQ(e.target.value)} placeholder=${`Search ${pack.name()} or English`} autocomplete="off" spellcheck="false"/></label>
      <div class="chips" role="group" aria-label="Show">
        ${FILTERS.map(([id, label, n]) => html`<button class=${'chip' + (f === id ? ' on' : '')} aria-pressed=${f === id} onClick=${() => setF(id)} disabled=${id !== 'all' && !n}>${label} <span class="n">${n}</span></button>`)}
      </div>
      ${f !== 'all' ? html`<p class="t-small">${{ met: 'Everything you have seen in a lesson.', recognised: 'You chose the right meaning when hearing or reading it.', recalled: 'You wrote it or built it from English, without options.', spoken: 'You said it before hearing the model.' }[f]}</p>` : null}
    </div>
    <div style="margin-top:8px">${res.map((it) => html`<${Entry} key=${it.id} id=${it.id} learner=${learner}/>`)}</div>
    ${!res.length ? html`<p class="t-body" style="margin-top:16px">${f !== 'all' && !pool.length ? 'Nothing here yet. Words appear as you practise them.' : `No match for “${q}”. The list covers the words in the course so far.`}</p>` : null}
    <p class="t-tiny" style="margin-top:20px">All entries are drafts until a native speaker reviews them.</p>
  <//>`;
}

export function GrammarList() {
  return html`<${Shell} active="practise">
    <${Top} back="#/practise" backLabel="Practise"/>
    <${Title} title="How the language works" sub=${`Short notes on how ${pack.name()} sentences fit together, with examples you can hear.`}/>
    <div style="margin-top:24px"><${Group}>${Object.values(C.grammar).map((g) => html`<${Item} href=${'#/grammar/' + g.id} icon="grammar" title=${g.title} detail=${g.summary}/>`)}<//></div>
  <//>`;
}

export function GrammarDetail({ id }) {
  const g = getGrammar(id);
  if (!g) return html`<${Shell} active="practise"><${Top} back="#/grammar" backLabel="Grammar"/><p>Not found.</p><//>`;
  return html`<${Shell} active="practise" narrow>
    <${Top} back="#/grammar" backLabel="Grammar"/>
    <${Title} title=${g.title} sub=${g.summary}/>
    <div style="display:grid;gap:14px;margin-top:20px">${g.body.map((p) => html`<p class="t-body">${p}</p>`)}</div>
    <${Section} title="Examples"><div class="card-note">${g.examples.map((e) => { const it = item(e.item); return html`<div class="example"><div class="grow"><p class="ph-s" lang=${LANG()}>${it.toneMarked || it.ig}</p><p class="t-small">${it.en}</p></div><${Play} clip=${clip.item(e.item)} label=${'Hear ' + it.en} mini/></div>`; })}</div><//>
    <p class="t-tiny" style="margin-top:20px">${g.source ? 'Source: ' + g.source : `Draft explanation, waiting for review by a ${pack.name()} teacher.`}</p>
  <//>`;
}

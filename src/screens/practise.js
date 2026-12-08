import { html, useState, useEffect } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Shell } from '../ui/shell.js';
import { Button, PageHead, Section, LRow, Back, Notice, Mic, MyVoice, Play, Speed, ContentTag, AudioTag, useClip } from '../ui/components.js';
import { C, item, clip } from '../engine/content.js';
import { dueItems, vocabulary, itemState } from '../engine/learner.js';
import { isYoung } from '../engine/builder.js';
import { store } from '../core/store.js';
import { dayKey } from '../core/clock.js';
import { clipContour, speak } from '../speech/voice.js';
import { can } from '../speech/registry.js';

export function PractiseHub({ learner }) {
  const lid = learner.id;
  const due = dueItems(lid);
  const v = vocabulary(lid);
  const sentences = v.met.filter((id) => item(id) && item(id).type === 'sentence');
  const nextDue = Object.values(store.progress(lid).items).map((r) => r.srs.due).filter((d) => d && d > dayKey()).sort()[0];
  const young = isYoung(learner);
  const need = (n) => (v.met.length >= n ? null : 'Opens after your first lesson.');
  return html`<${Shell} active="practise">
    <${PageHead} eyebrow="Practise" title="Keep it, use it." lede="Review brings phrases back just before you would forget them. The other sessions train one skill at a time, using only what you have met."/>
    <${Section} title="Review">
      <div class="list"><${LRow} href=${due.length ? '#/review' : null} icon="practise" dark=${!!due.length} title=${due.length ? `${due.length} ${due.length === 1 ? 'phrase' : 'phrases'} due` : 'Nothing due right now'}
        detail=${due.length ? 'Each one is practised through the skill you are weakest at for it.' : nextDue ? `Next review: ${nextDue === addDay(dayKey()) ? 'tomorrow' : nextDue}.` : 'Phrases come back for review the day after you first meet them.'} meta=${due.length ? `${Math.max(1, Math.round(Math.min(due.length, 10) * 20 / 60))} min` : null}/></div>
    <//>
    <${Section} title="Skills">
      <div class="list">
        <${LRow} href=${need(4) ? null : '#/practise/listening'} locked=${!!need(4)} icon="headphones" title="Listening" detail=${need(4) || 'Hear phrases at normal and slower speed and choose the meaning.'}/>
        <${LRow} href=${need(4) ? null : '#/practise/speaking'} locked=${!!need(4)} icon="mic" title="Speaking from memory" detail=${need(4) || 'See the English, say the Igbo, then hear it.'}/>
        ${!young ? html`<${LRow} href=${sentences.length >= 2 ? '#/practise/building' : null} locked=${sentences.length < 2} icon="grammar" title="Building sentences" detail=${sentences.length >= 2 ? 'Put the words of sentences you know in order.' : 'Opens after the lesson How are you?'}/>
        <${LRow} href=${need(4) ? null : '#/practise/recall'} locked=${!!need(4)} icon="keyboard" title="Writing from memory" detail=${need(4) || 'Type the Igbo for an English prompt.'}/>` : null}
        <${LRow} href="#/pronounce" icon="tone" title="Pronunciation Studio" detail="Vowels, tone and rhythm, with your voice beside the model."/>
      </div>
    <//>
  <//>`;
}
const addDay = (k) => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + 1); return dayKey(d.getTime()); };

// ---------- Pronunciation Studio ----------
const W = 340, H = 140, PADX = 14;
function path(c, dur) {
  if (!c || !c.points.length) return '';
  let d = '', pen = false;
  for (const p of c.points) {
    if (p.st == null) { pen = false; continue; }
    const x = PADX + (p.t / dur) * (W - 2 * PADX), y = H / 2 - Math.max(-6, Math.min(6, p.st)) * (H / 14);
    d += (pen ? ' L' : ' M') + x.toFixed(1) + ' ' + y.toFixed(1); pen = true;
  }
  return d;
}

export function Studio({ learner, itemId }) {
  return itemId ? html`<${StudioWord} key=${itemId} learner=${learner} itemId=${itemId}/>` : html`<${StudioList} learner=${learner}/>`;
}

function StudioList({ learner }) {
  const sets = C.sounds;
  const v = vocabulary(learner.id);
  const learned = v.met.filter((id) => item(id) && item(id).type !== 'word' && !item(id).toneMarked).slice(0, 8);
  return html`<${Shell} active="practise">
    <${Back} href="#/practise" label="Practise"/>
    <${PageHead} eyebrow="Pronunciation Studio" title="Sounds and tone." lede="Hear a reference, record yourself and compare the two pitch lines. It shows how your pitch moves. It does not score your pronunciation."/>
    ${sets.map((s) => {
      const rows = s.fromLearned ? learned.map((id) => ({ label: item(id).en, item: id })) : s.rows;
      return html`<${Section} title=${s.title}><p class="small">${s.summary}</p>
        ${rows.length ? html`<div class="list">${rows.map((r) => { const it = item(r.item); return html`<${LRow} href=${'#/pronounce/' + r.item} icon=${html`<span class="lesson-n" style="font-family:var(--serif);font-size:17px" lang="ig">${s.id === 'vowels' ? r.label : html`<${Icon} name="tone" size=${18}/>`}</span>`} title=${html`<span class="ig ig-s" lang="ig">${it.toneMarked || it.ig}</span>`} detail=${s.tone ? `${it.en} · ${r.label}` : it.en}/>`; })}</div>`
          : html`<p class="tiny">Phrases appear here as you learn them.</p>`}
      <//>`;
    })}
  <//>`;
}

function StudioWord({ learner, itemId }) {
  const sets = C.sounds;
  const it = item(itemId);
  const ref = clip.item(it.id);
  const refSt = useClip(ref);
  const [refC, setRefC] = useState(null), [mine, setMine] = useState(null), [rate, setRate] = useState(1);
  useEffect(() => { setMine(null); setRefC(null); clipContour(ref).then(setRefC).catch(() => setRefC(null)); }, [itemId]);
  const dur = Math.max(refC ? refC.duration : 0, mine && mine.contour ? mine.contour.duration : 0, 0.4);
  const set = sets.find((s) => s.rows.some((r) => r.item === itemId));
  const pitch = can('pitch');
  const noRef = refSt.status === 'unavailable';
  return html`<${Shell} active="practise" narrow>
    <${Back} href="#/pronounce" label="Pronunciation Studio"/>
    <div class="studio-word">
      <p class="ig ig-xl" lang="ig">${it.toneMarked || it.ig}</p>
      <p class="en en-l">${it.en}</p>
      ${it.syllables ? html`<div class="syllables" aria-label="Syllables">${it.syllables.map((s, i) => html`<span lang="ig">${s}<small>${({ H: 'high', L: 'low', D: 'step' })[it.tones[i]]}</small></span>`)}</div>` : null}
      <div class="status-line" style="justify-content:center"><${ContentTag} item=${it}/>${it.source ? html`<span class="tag tag-ok">Tones from cited source</span>` : null}${refSt.status && !noRef ? html`<${AudioTag} status=${refSt.status}/>` : null}</div>
    </div>
    <div class="audio-row center-row"><${Play} clip=${ref} big rate=${rate} label="Play reference" showStatus=${false}/><${Speed} rate=${rate} onChange=${setRate}/></div>
    <figure class="stack-s" style="margin:0">
      <svg class="contour" viewBox=${`0 0 ${W} ${H}`} role="img" aria-label="Pitch lines for the reference and your recording">
        <line x1=${PADX} x2=${W - PADX} y1=${H / 2} y2=${H / 2} stroke="#DEDACF" stroke-dasharray="3 5"/>
        <text x=${PADX} y="16" font-size="9" fill="#5E5B52" font-family="Noto Sans" letter-spacing=".06em">HIGHER</text><text x=${PADX} y=${H - 8} font-size="9" fill="#5E5B52" font-family="Noto Sans" letter-spacing=".06em">LOWER</text>
        ${refC ? html`<path d=${path(refC, dur)} fill="none" stroke="#173D32" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` : null}
        ${mine && mine.contour ? html`<path d=${path(mine.contour, dur)} fill="none" stroke="#A4472A" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>` : null}
      </svg>
      <figcaption class="legend"><span><i style="background:#173D32"></i>Reference</span><span><i style="background:#A4472A"></i>You</span></figcaption>
    </figure>
    ${noRef ? html`<${Notice} tone="warn">${refSt.reason} With no reference audio there is no line to compare against.${it.tones ? ' The tone pattern above is from a published source.' : ''}<//>`
      : html`<p class="small">The reference is a <strong>provisional AI voice</strong>; its tones have not been checked by a native speaker. Treat the line as a guide.</p>`}
    ${pitch.available ? html`<${Mic} label="Tap and say it" onResult=${setMine}/>` : html`<${Notice} tone="warn">${pitch.reason}<//>`}
    ${mine ? html`<div class="row center-row"><${MyVoice} url=${mine.url}/></div>
      <p class="small" style="text-align:center">${mine.contour && mine.contour.voiced > 8 ? 'Look at where each line rises and falls, not at small wobbles. Both lines are drawn relative to each speaker\'s own voice range.' : 'The pitch line could not be traced from that recording. Try again a little closer to the microphone.'}</p>` : null}
    ${set && set.rows.length > 1 ? html`<${Section} title=${set.title}><div class="set-grid">${set.rows.map((r) => { const x = item(r.item); return html`<a class=${'set-cell' + (r.item === itemId ? ' on' : '')} href=${'#/pronounce/' + r.item} aria-current=${r.item === itemId ? 'true' : undefined}><span class="ig" lang="ig">${x.toneMarked || x.ig}</span><small>${x.en}</small></a>`; })}</div><//>` : null}
    <p class="tiny">This is not a pronunciation score. Pitch similarity alone cannot judge pronunciation, and no automatic Igbo speech assessment has been validated. A native speaker is the judge.</p>
  <//>`;
}

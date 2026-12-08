import { html, useState, useEffect } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Shell } from '../ui/shell.js';
import { Button, Top, Title, Section, Group, Item, Notice, Mic, MyVoice, Play, Speed, Phrase, useClip, LANG } from '../ui/components.js';
import { C, item, clip, pack } from '../engine/content.js';
import { dueItems, vocabulary } from '../engine/learner.js';
import { mistakeItems } from '../engine/plan.js';
import { isYoung } from '../engine/builder.js';
import { store } from '../core/store.js';
import { dayKey, addDays } from '../core/clock.js';
import { clipContour } from '../speech/voice.js';
import { can } from '../speech/registry.js';

export function PractiseHub({ learner }) {
  const lid = learner.id;
  const due = dueItems(lid);
  const v = vocabulary(lid);
  const sentences = v.met.filter((id) => item(id) && item(id).type === 'sentence');
  const nextDue = Object.values(store.progress(lid).items).map((r) => r.srs.due).filter((d) => d && d > dayKey()).sort()[0];
  const young = isYoung(learner);
  const open = v.met.length >= 4;
  const lockedNote = 'Opens after your first lesson.';
  return html`<${Shell} active="practise">
    <div class="top"></div>
    <${Title} title="Practise" sub="Bring phrases back before they fade, or train one skill at a time."/>
    <div style="margin-top:24px">
      ${due.length ? html`<section class="review-card" aria-label="Review">
          <h2 class="t-h2">${due.length} ${due.length === 1 ? 'phrase' : 'phrases'} to review</h2>
          <p class="t-small">Each one comes back through the skill you find hardest for it. About ${Math.max(1, Math.round((Math.min(due.length, 10) * 20) / 60))} min.</p>
          <${Button} size="l" full href="#/review">Start review<//></section>`
        : html`<section class="review-card empty" aria-label="Review"><h2 class="t-h2">Nothing to review today</h2>
          <p class="t-small">${nextDue ? `Your next review is ${nextDue === addDays(dayKey(), 1) ? 'tomorrow' : 'on ' + new Date(nextDue + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}.` : 'Phrases come back for review the day after you first meet them.'}</p></section>`}
    </div>
    ${!young && mistakeItems(lid).length ? html`<${Section} title="Recent mistakes"><${Group}><${Item} href="#/practise/mistakes" icon="almost" title=${`${mistakeItems(lid).length} ${mistakeItems(lid).length === 1 ? 'phrase' : 'phrases'} to fix`} detail="Missed more than once in the last 30 days. Practised through the skill that slipped."/><//><//>` : null}
    <${Section} title="One skill at a time">
      <${Group}>
        <${Item} href=${open ? '#/practise/listening' : null} locked=${!open} icon="headphones" title="Listening" detail=${open ? 'Hear phrases at normal and slow speed.' : lockedNote}/>
        <${Item} href=${open ? '#/practise/speaking' : null} locked=${!open} icon="mic" tone=${open ? 'accent' : null} title="Speaking from memory" detail=${open ? 'See the English, say it, then hear it.' : lockedNote}/>
        ${!young ? html`<${Item} href=${sentences.length >= 2 ? '#/practise/building' : null} locked=${sentences.length < 2} icon="grammar" title="Building sentences" detail=${sentences.length >= 2 ? 'Put the words in order.' : 'Opens after the lesson How are you?'}/>
        <${Item} href=${open ? '#/practise/recall' : null} locked=${!open} icon="keyboard" title="Writing from memory" detail=${open ? `Type the ${pack.name()} for an English cue.` : lockedNote}/>` : null}
        <${Item} href="#/pronounce" icon="tone" title="Tone studio" detail="Compare your pitch with a reference."/>
      <//>
    <//>
    ${!young ? html`<${Section} title="Look things up">
      <${Group}>
        <${Item} href="#/words" icon="words" title="Words" detail=${v.met.length ? `${v.met.length} met so far, and every word in the course` : 'Every word in the course, with audio'}/>
        <${Item} href="#/grammar" icon="book" title="How the language works" detail="Short grammar notes with examples"/>
      <//>
    <//>` : null}
  <//>`;
}

// ---------- Tone studio ----------
const W = 340, H = 150, PADX = 14;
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
  const v = vocabulary(learner.id);
  const learned = v.met.filter((id) => item(id) && item(id).type !== 'word' && !item(id).toneMarked).slice(0, 8);
  return html`<${Shell} active="practise">
    <${Top} back="#/practise" backLabel="Practise"/>
    <${Title} title="Tone studio" sub="Hear a word, record yourself, and see both pitch lines. It shows how your pitch moves. It doesn't score you."/>
    ${C.sounds.map((s) => {
      const rows = s.fromLearned ? learned.map((id) => ({ label: item(id).en, item: id })) : s.rows;
      return html`<${Section} title=${s.title} note=${s.summary}>
        ${rows.length ? html`<${Group}>${rows.map((r) => { const it = item(r.item); return html`<${Item} href=${'#/pronounce/' + r.item}
            icon=${html`<span class="item-ico" lang=${LANG()} style="font-weight:700;font-size:17px">${s.tone ? html`<${Icon} name="tone" size=${20}/>` : s.fromLearned ? html`<${Icon} name="speaker" size=${20}/>` : r.label}</span>`}
            title=${it.toneMarked || it.ig} lang=${LANG()} detail=${s.tone ? `${it.en}, ${r.label}` : it.en}/>`; })}<//>`
          : html`<p class="t-tiny">Phrases appear here as you learn them.</p>`}
      <//>`;
    })}
  <//>`;
}

function StudioWord({ learner, itemId }) {
  const it = item(itemId);
  const ref = clip.item(it.id);
  const refSt = useClip(ref);
  const [refC, setRefC] = useState(null), [mine, setMine] = useState(null), [rate, setRate] = useState(1);
  useEffect(() => { setMine(null); setRefC(null); clipContour(ref).then(setRefC).catch(() => setRefC(null)); }, [itemId]);
  const dur = Math.max(refC ? refC.duration : 0, mine && mine.contour ? mine.contour.duration : 0, 0.4);
  const set = C.sounds.find((s) => s.rows.some((r) => r.item === itemId));
  const pitch = can('pitch');
  const noRef = refSt.status === 'unavailable';
  return html`<${Shell} active="practise" narrow>
    <${Top} back="#/pronounce" backLabel="Tone studio"/>
    <div class="studio-word"><${Phrase} id=${itemId} size="xl" center/>${it.source ? html`<p class="t-tiny">Tones from ${it.source.split(';')[0]}</p>` : null}</div>
    <div class="listen-row" style="margin:12px 0 20px"><${Play} clip=${ref} big rate=${rate} label="Play the reference"/><${Speed} rate=${rate} onChange=${setRate}/></div>
    <figure style="display:grid;gap:10px">
      <svg class="contour" viewBox=${`0 0 ${W} ${H}`} role="img" aria-label="Pitch of the reference and of your recording">
        <line x1=${PADX} x2=${W - PADX} y1=${H / 2} y2=${H / 2} stroke="#D6DAE5" stroke-dasharray="3 6"/>
        <text x=${PADX} y="18" font-size="11" fill="#626A8A" font-family="Onest, sans-serif">Higher</text><text x=${PADX} y=${H - 10} font-size="11" fill="#626A8A" font-family="Onest, sans-serif">Lower</text>
        ${refC ? html`<path class="c-ref tl-path draw" d=${path(refC, dur)} pathLength="1" style="stroke-width:4"/>` : null}
        ${mine && mine.contour ? html`<path class="c-you tl-path draw" d=${path(mine.contour, dur)} pathLength="1" style="stroke:var(--brand-accent);stroke-width:3.5"/>` : null}
      </svg>
      <figcaption class="legend"><span><i style="background:var(--brand-primary)"></i>Reference</span><span><i style="background:var(--brand-accent)"></i>You</span></figcaption>
    </figure>
    <div style="margin:18px 0">${noRef ? html`<${Notice} tone="warn">${refSt.reason} Without reference audio there's no line to compare.${it.tones ? ' The tone pattern above is from a published source.' : ''}<//>`
      : html`<p class="t-small center-text">The reference is a stand-in AI voice. Its tones haven't been checked by a native speaker, so treat the line as a guide.</p>`}</div>
    ${pitch.available ? html`<${Mic} label="Tap and say it" onResult=${setMine}/>` : html`<${Notice} tone="warn">${pitch.reason}<//>`}
    ${mine ? html`<div class="rowc" style="margin-top:12px"><${MyVoice} url=${mine.url}/></div>
      <p class="t-small center-text">${mine.contour && mine.contour.voiced > 8 ? "Look at where each line rises and falls, not at small wobbles. Both lines are relative to each speaker's own range." : "The pitch couldn't be traced from that recording. Try again a little closer to the microphone."}</p>` : null}
    ${set && set.rows.length > 1 ? html`<${Section} title=${set.title}><div class="set-grid">${set.rows.map((r) => { const x = item(r.item); return html`<a class=${'set-cell' + (r.item === itemId ? ' on' : '')} href=${'#/pronounce/' + r.item} aria-current=${r.item === itemId ? 'true' : undefined}><span lang=${LANG()}>${x.toneMarked || x.ig}</span><small>${x.en}</small></a>`; })}</div><//>` : null}
    <p class="t-tiny" style="margin-top:24px">This isn't a pronunciation score. Pitch alone can't judge pronunciation, and no automatic ${pack.name()} speech assessment has been validated. A native speaker is the judge.</p>
  <//>`;
}

import { html, useState, useEffect, useRef } from '../core/html.js';
import { Icon } from './icons.js';
import { feel } from './feel.js';
import { speak, peekClip, onClip, onSpeaking, stop as stopVoice, outputLevel } from '../speech/voice.js';
import { record, ensureMic, inputLevel } from '../speech/recorder.js';
import { C, item as getItem, personal, pack } from '../engine/content.js';
import { tonePattern, LEVEL, TONE_WORD } from '../engine/tones.js';

export const LANG = () => C.lang || 'ig';

export function Button({ children, kind = 'primary', onClick, disabled, icon, iconRight, size, full, label, type = 'button', href, busy }) {
  const cls = `btn btn-${kind}${size ? ' btn-' + size : ''}${full ? ' btn-full' : ''}`;
  const inner = html`${icon ? html`<${Icon} name=${icon} size=${size === 's' ? 18 : 20}/>` : null}${children ? html`<span>${children}</span>` : null}${iconRight ? html`<${Icon} name=${iconRight} size=${20}/>` : null}`;
  if (href) return html`<a class=${cls} href=${href} aria-label=${label} onClick=${() => feel.tap()}>${inner}</a>`;
  return html`<button type=${type} class=${cls} onClick=${(e) => { feel.tap(); onClick && onClick(e); }} disabled=${disabled} aria-label=${label} aria-busy=${busy ? 'true' : undefined}>${inner}</button>`;
}

// Top of a page: a way back (when there is one) and an optional action on the right.
export function Top({ back, backLabel = 'Back', onBack, right }) {
  return html`<div class="top">
    ${back || onBack ? html`<a class="back" href=${back || '#'} onClick=${(e) => { stopVoice(); if (onBack) { e.preventDefault(); onBack(); } }}><${Icon} name="back" size=${22}/><span>${backLabel}</span></a>` : html`<span></span>`}
    ${right || null}
  </div>`;
}

export function Title({ title, sub, size = 'h1', children }) {
  return html`<header class="title">
    <h1 class=${'t-' + size}>${title}</h1>
    ${sub ? html`<p class="t-lede">${sub}</p>` : null}
    ${children}
  </header>`;
}

export function Section({ title, action, children, id, note }) {
  return html`<section class="sec" id=${id} aria-label=${typeof title === 'string' ? title : undefined}>
    ${title ? html`<div class="sec-head"><h2 class="t-h2">${title}</h2>${action ? html`<a class="link" href=${action.href}>${action.label}</a>` : null}</div>` : null}
    ${note ? html`<p class="t-small sec-note">${note}</p>` : null}
    ${children}
  </section>`;
}

export const Group = ({ children }) => html`<div class="group">${children}</div>`;

// One row in a group. Rows that do something always show a chevron; locked rows say so.
export function Item({ href, onClick, icon, title, detail, meta, locked, chevron = true, tone, lang }) {
  const ico = icon ? (typeof icon === 'string' ? html`<span class=${'item-ico' + (tone ? ' ' + tone : '')}><${Icon} name=${icon} size=${20}/></span>` : icon) : null;
  const inner = html`${ico}
    <span class="item-main"><span class="item-title" lang=${lang}>${title}</span>${detail ? html`<span class="item-detail">${detail}</span>` : null}</span>
    ${meta ? html`<span class="item-meta">${meta}</span>` : null}
    ${locked ? html`<span class="item-end"><${Icon} name="lock" size=${18}/></span>` : chevron && (href || onClick) ? html`<span class="item-end"><${Icon} name="chev" size=${18}/></span>` : null}`;
  const cls = 'item' + (ico ? '' : ' no-ico');
  if (locked) return html`<div class=${cls + ' locked'} aria-disabled="true">${inner}</div>`;
  if (href) return html`<a class=${cls} href=${href}>${inner}</a>`;
  if (onClick) return html`<button class=${cls} onClick=${onClick}>${inner}</button>`;
  return html`<div class=${cls}>${inner}</div>`;
}
// Kept so older screens keep working.
export const LRow = Item;

// ---------- Tone line: the pitch of each syllable, drawn above the words ----------
const TL_H = { xl: 36, l: 28, m: 22, s: 18 };
export function ToneLine({ tokens, size: sz = 'xl', clipId, center }) {
  const size = sz === 'xxl' ? 'xl' : sz;
  const wrap = useRef(null);
  const [geo, setGeo] = useState(null);
  const [run, setRun] = useState(0);
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const measure = () => {
      const text = el.querySelector('.tl-text'); if (!text) return;
      const box = text.getBoundingClientRect();
      const spans = [...text.querySelectorAll('.syl')];
      if (!spans.length) return setGeo(null);
      const first = spans[0].getBoundingClientRect().top;
      const pts = [];
      for (const s of spans) {
        const r = s.getBoundingClientRect();
        if (Math.abs(r.top - first) > 6) return setGeo(null); // wrapped onto two lines: no line
        if (s.dataset.tone) pts.push({ x: r.left - box.left + r.width / 2, w: r.width, tone: s.dataset.tone });
      }
      setGeo({ w: box.width, pts, off: box.left - el.getBoundingClientRect().left });
    };
    measure();
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(measure);
    const ro = window.ResizeObserver ? new ResizeObserver(measure) : null; ro && ro.observe(el);
    return () => ro && ro.disconnect();
  }, [tokens.map((t) => t.t).join('|')]);
  useEffect(() => (clipId ? onSpeaking((e) => { if (e.type === 'start' && e.id === clipId) setRun((r) => r + 1); }) : undefined), [clipId]);
  const H = TL_H[size] || 32, pad = 4;
  const y = (t) => pad + (LEVEL[t] ?? 0.5) * (H - pad * 2);
  let d = '';
  if (geo && geo.pts.length) {
    geo.pts.forEach((p, i) => {
      const half = Math.max(5, Math.min(p.w * 0.3, size === 'xl' ? 20 : 16));
      const xs = p.x - half, xe = p.x + half, yy = y(p.tone);
      if (i === 0) d += `M${xs.toFixed(1)} ${yy.toFixed(1)}`;
      else { const q = geo.pts[i - 1], qx = q.x + Math.max(5, Math.min(q.w * 0.3, size === 'xl' ? 20 : 16)), dx = (xs - qx) / 2; d += ` C${(qx + dx).toFixed(1)} ${y(q.tone).toFixed(1)} ${(xs - dx).toFixed(1)} ${yy.toFixed(1)} ${xs.toFixed(1)} ${yy.toFixed(1)}`; }
      d += ` L${xe.toFixed(1)} ${yy.toFixed(1)}`;
    });
  }
  const label = 'Tones: ' + tokens.filter((t) => t.tone).map((t) => TONE_WORD[t.tone] || t.tone).join(', ');
  return html`<div class=${'tl tl-' + size + (center ? ' tl-center' : '')} ref=${wrap}>
    <svg class="tl-svg" width=${geo ? geo.w : 0} height=${H} style=${geo ? `margin-left:${geo.off}px` : 'visibility:hidden'} viewBox=${`0 0 ${geo ? geo.w : 1} ${H}`} role="img" aria-label=${label}>
      ${[0, 0.5, 1].map((l) => html`<line class="tl-guide" x1="0" x2=${geo ? geo.w : 1} y1=${pad + l * (H - pad * 2)} y2=${pad + l * (H - pad * 2)}/>`)}
      ${d ? html`<path key=${run} class="tl-path draw" d=${d} pathLength="1"/>` : null}
    </svg>
    <p class=${'tl-text ph-' + size} lang=${LANG()}>${tokens.map((t) => (t.sep ? t.t : html`<span class="syl" data-tone=${t.tone || undefined}>${t.t}</span>`))}</p>
  </div>`;
}

// A target-language phrase with its meaning. The language leads; English supports.
export function Phrase({ id, text, en, size: sz = 'l', showEn = true, center, lit, learner, tones = true, clipId }) {
  const size = sz === 'xxl' ? 'xl' : sz;
  const it = id ? getItem(id) : null;
  const t = text || (it ? (learner ? personal(it, learner) : (it.toneMarked || it.ig)) : '');
  const meaning = en !== undefined ? en : it ? it.en : '';
  const pattern = tones && ['xl', 'l'].includes(size) ? tonePattern(it, t) : null;
  return html`<div class=${'phrase' + (center ? ' center' : '')}>
    ${pattern ? html`<${ToneLine} tokens=${pattern} size=${size} clipId=${clipId || (id ? `${LANG()}:i.${id}` : null)} center=${center}/>` : html`<p class=${'ph-' + size} lang=${LANG()}>${t}</p>`}
    ${showEn && meaning ? html`<p class=${'ph-en' + (['xl', 'l'].includes(size) ? ' l' : '')}>${meaning}</p>` : null}
    ${lit && it && it.lit && it.lit !== it.en ? html`<p class="ph-lit">Literally: ${it.lit}</p>` : null}
  </div>`;
}

// Status of a clip without generating it. Updates when the clip is played or fails.
export function useClip(clipId) {
  const read = () => { const c = clipId ? peekClip(clipId) : { status: null }; return { status: c.status === 'pending' ? null : c.status, reason: c.reason, fallback: c.fallbackVoice }; };
  const [st, set] = useState(read);
  useEffect(() => { set(read()); return onClip((id) => { if (id === clipId || peekClip(clipId).status === 'unavailable') set(read()); }); }, [clipId]);
  return st;
}

// Live audio drawing. source: 'out' (what is playing), 'in' (the microphone) or a function.
// Colours come from CSS (color and --wave-idle on the canvas), so it follows light and voice modes.
export function Waveform({ source = 'out', bars = 44, height = 56, cls = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const reduce = document.documentElement.dataset.motion === 'reduce' || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const dpr = window.devicePixelRatio || 1;
    let w = 0, h = 0, raf = 0, sm = 0, f = 0;
    const hist = new Array(bars).fill(0);
    const size = () => { const r = cv.getBoundingClientRect(); w = r.width; h = r.height; cv.width = w * dpr; cv.height = h * dpr; };
    size();
    const cs = getComputedStyle(cv);
    const on = cs.color, idle = cs.getPropertyValue('--wave-idle').trim() || '#D8DCE6';
    const get = typeof source === 'function' ? source : source === 'in' ? inputLevel : outputLevel;
    const draw = () => {
      const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
      const gap = w / bars, bw = Math.max(3, gap * 0.46), mid = h / 2;
      for (let i = 0; i < bars; i++) {
        const v = hist[i], bh = Math.max(4, v * (h - 4));
        c.fillStyle = v > 0.03 ? on : idle;
        const x = i * gap + (gap - bw) / 2, r = Math.min(bw / 2, bh / 2);
        c.beginPath(); c.roundRect ? c.roundRect(x, mid - bh / 2, bw, bh, r) : c.rect(x, mid - bh / 2, bw, bh); c.fill();
      }
    };
    const tick = () => {
      const v = Math.max(0, Math.min(1, get() || 0));
      sm = sm * 0.5 + v * 0.5;
      if (++f % 2 === 0) { hist.shift(); hist.push(reduce ? 0 : sm); }
      draw(); raf = requestAnimationFrame(tick);
    };
    const ro = window.ResizeObserver ? new ResizeObserver(() => { size(); draw(); }) : null; ro && ro.observe(cv);
    tick();
    return () => { cancelAnimationFrame(raf); ro && ro.disconnect(); };
  }, [source]);
  return html`<canvas ref=${ref} class=${'wave ' + cls} style=${`height:${height}px`} aria-hidden="true"></canvas>`;
}

// A ring that grows with the real audio level. It is still when there is no sound and hidden for reduced motion.
function Level({ get, on }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (!on) { el.style.setProperty('--lv', '0'); return; }
    let raf = 0, sm = 0;
    const tick = () => { const v = Math.max(0, Math.min(1, get() || 0)); sm = sm * 0.6 + v * 0.4; el.style.setProperty('--lv', sm.toFixed(3)); raf = requestAnimationFrame(tick); };
    tick();
    return () => { cancelAnimationFrame(raf); el.style.setProperty('--lv', '0'); };
  }, [on]);
  return html`<span class="lvl" ref=${ref} aria-hidden="true"></span>`;
}

export function Speed({ rate, onChange }) {
  return html`<div class="speed" role="group" aria-label="Playback speed">
    ${[1, 0.75].map((r) => html`<button class=${rate === r ? 'on' : ''} aria-pressed=${rate === r} onClick=${() => onChange(r)}>${r === 1 ? 'Normal' : 'Slow'}</button>`)}
  </div>`;
}

// Play control. Explains when it cannot play.
export function Play({ clip, rate = 1, big, mini, label = 'Listen', onPlayed, autoplay, kind = 'secondary' }) {
  const st = useClip(clip);
  const [busy, setBusy] = useState(false);
  const play = async () => {
    if (busy) { stopVoice(); return; }
    setBusy(true);
    const out = await speak(clip, { rate });
    setBusy(false);
    onPlayed && onPlayed(out);
  };
  useEffect(() => { if (autoplay) { const t = setTimeout(play, 280); return () => clearTimeout(t); } }, [clip]);
  const off = st.status === 'unavailable';
  const name = busy ? 'Stop' : label;
  if (mini) return html`<button class=${'play-mini' + (busy ? ' playing' : '')} onClick=${play} disabled=${off} aria-label=${name} title=${off ? st.reason : name}><${Icon} name=${busy ? 'pause' : 'speaker'} size=${18}/></button>`;
  if (big) return html`<button class=${'play-big' + (busy ? ' playing' : '')} onClick=${play} disabled=${off} aria-label=${name}><${Level} get=${outputLevel} on=${busy}/><${Icon} name=${busy ? 'pause' : 'speaker'} size=${34}/></button>`;
  return html`<${Button} kind=${kind} size="s" icon=${busy ? 'pause' : 'speaker'} onClick=${play} disabled=${off}>${label}<//>`;
}

export function VoiceMissing({ clip, children }) {
  const st = useClip(clip);
  if (st.status !== 'unavailable') return null;
  return html`<p class="t-small center-text" role="note">${st.reason} ${children || 'Read the words instead.'}</p>`;
}

// Microphone. Records on this device only. onResult({ spoke, url, contour, duration }).
// States: idle, asking (permission), waiting (listening for speech), hearing (recording),
// processing (closing the recording), denied, unsupported, error. The ring and bars show the real input level.
export function Mic({ onResult, onStart, young, label = 'Tap and say it', disabled, autoStart }) {
  const [phase, setPhase] = useState('idle');
  const ctl = useRef(null);
  const start = async () => {
    if (phase === 'waiting' || phase === 'hearing') { ctl.current && ctl.current.stop(); return; }
    stopVoice();
    setPhase('asking');
    const perm = await ensureMic();
    if (perm !== 'granted') { setPhase(perm === 'unsupported' ? 'unsupported' : perm === 'denied' ? 'denied' : 'error'); return; }
    onStart && onStart();
    const r = record({ onState: (s) => setPhase(s === 'hearing' ? 'hearing' : s === 'waiting' ? 'waiting' : 'processing') });
    ctl.current = r;
    const out = await r.promise;
    ctl.current = null;
    if (out.error) { setPhase(out.error === 'denied' ? 'denied' : 'error'); return; }
    setPhase('idle');
    onResult && onResult(out);
  };
  useEffect(() => { if (autoStart) start(); return () => ctl.current && ctl.current.stop(); }, []);
  const live = phase === 'waiting' || phase === 'hearing';
  const problem = ['denied', 'unsupported', 'error'].includes(phase);
  const text = { idle: label, asking: 'Allow the microphone', waiting: 'Listening. Speak now', hearing: 'Recording', processing: 'One moment', denied: 'Microphone blocked', unsupported: 'No microphone here', error: 'The microphone stopped' }[phase];
  return html`<div class=${'mic ' + phase + (live ? ' live' : '') + (young ? ' young' : '')}>
    <div class="mic-wave">${live ? html`<${Waveform} source="in" height=${40} cls="wave-mic"/>` : null}</div>
    <button class="mic-btn" onClick=${start} disabled=${disabled || phase === 'asking' || phase === 'processing' || phase === 'unsupported'} aria-label=${live ? 'Stop recording' : problem && phase !== 'unsupported' ? 'Try the microphone again' : label}>
      <${Level} get=${inputLevel} on=${live}/><${Icon} name=${live ? 'stop' : 'mic'} size=${young ? 40 : 32}/>
    </button>
    <p class="mic-label" role="status">${problem ? html`<span class="mic-state"><${Icon} name="info" size=${18}/>${text}</span>` : text}</p>
    ${phase === 'denied' ? html`<p class="mic-help">Allow the microphone for this site in your browser settings, then tap the button again.</p>` : null}
    ${phase === 'error' ? html`<p class="mic-help">Tap the button to try again. If it keeps stopping, check that no other app is using the microphone.</p>` : null}
    ${phase === 'unsupported' ? html`<p class="mic-help">This browser can't record. Say it out loud and carry on.</p>` : null}
  </div>`;
}

export function MyVoice({ url, label = 'Hear yourself' }) {
  if (!url) return null;
  const play = () => { stopVoice(); const a = new Audio(url); a.play().catch(() => {}); };
  return html`<${Button} kind="ghost" size="s" icon="user" onClick=${play}>${label}<//>`;
}

// Answer feedback. Lives in the bottom sheet; says the result in words and with an icon.
export function Feedback({ tone = 'ok', title, children }) {
  const icon = { ok: 'check', close: 'almost', wrong: 'close', info: 'info' }[tone];
  useEffect(() => { if (tone === 'ok') feel.right(); else if (tone === 'wrong') feel.wrong(); else if (tone === 'close') feel.close(); }, []);
  return html`<div class=${'fb fb-' + tone} role="status" aria-live="polite">
    <p class="fb-title"><span class="fb-ico"><${Icon} name=${icon} size=${18}/></span>${title}</p>
    ${children ? html`<div class="fb-body">${children}</div>` : null}
  </div>`;
}

export function RateSelf({ onRate }) {
  return html`<div class="rate-wrap"><p class="t-small center-text">How did it go? You decide: the app doesn't mark speech.</p>
    <div class="rate"><button onClick=${() => onRate('said')}>I said it</button><button onClick=${() => onRate('close')}>Nearly</button><button onClick=${() => onRate('notyet')}>Not yet</button></div></div>`;
}

// Letters that are hard to type on most keyboards, from the language pack. Yoruba adds tone marks,
// which are inserted as combining marks after the letter before the cursor.
export function Keys({ onKey }) {
  const letters = pack.keys();
  const tones = C.pack && C.pack.toneKeys;
  return html`<div class="keys" role="group" aria-label=${'Special letters for ' + pack.name()}>
    ${letters.map((k) => html`<button type="button" class="key" onMouseDown=${(e) => e.preventDefault()} onClick=${() => onKey(k)} aria-label=${'Insert ' + k} lang=${LANG()}>${k}</button>`)}
    ${tones ? html`<button type="button" class="key key-tone" onMouseDown=${(e) => e.preventDefault()} onClick=${() => onKey('́')} aria-label="Add a high tone mark to the last letter"><span>◌́</span><small>High</small></button>
      <button type="button" class="key key-tone" onMouseDown=${(e) => e.preventDefault()} onClick=${() => onKey('̀')} aria-label="Add a low tone mark to the last letter"><span>◌̀</span><small>Low</small></button>` : null}
  </div>`;
}

export function Notice({ tone = 'info', children, icon }) {
  return html`<div class=${'notice' + (tone === 'warn' ? ' warn' : '')} role=${tone === 'warn' ? 'note' : undefined}>
    <${Icon} name=${icon || (tone === 'warn' ? 'info' : 'info')} size=${20}/><div>${children}</div></div>`;
}

export function Marks({ n, of = 3, label }) {
  return html`<span class="marks" role="img" aria-label=${label || `${n} of ${of}`}>${Array.from({ length: of }, (_, i) => html`<i class=${i < n ? 'on' : ''}></i>`)}</span>`;
}

export function Avatar({ learner, size = 'm' }) {
  return html`<span class=${'avatar ' + size + (learner && learner.kind === 'child' ? ' child' : '')} aria-hidden="true">${((learner && learner.name) || '?').slice(0, 1).toUpperCase()}</span>`;
}

export function Bar({ value, max = 1, label, light }) {
  const p = max ? Math.max(0, Math.min(1, value / max)) : 0;
  return html`<div class=${'bar' + (light ? ' light' : '')} role="progressbar" aria-valuemin="0" aria-valuemax=${max} aria-valuenow=${value} aria-label=${label}><i style=${`transform:scaleX(${p})`}></i></div>`;
}

export function DoneMark({ icon = 'check' }) {
  return html`<div class="done-mark" aria-hidden="true"><svg class="dm-svg" viewBox="0 0 96 96"><circle class="dm-ring" cx="48" cy="48" r="44" pathLength="1"/></svg><${Icon} name=${icon} size=${40}/></div>`;
}

// Kept for older imports. Status tags no longer appear on every phrase.
export const ContentTag = () => null;
export const AudioTag = () => null;

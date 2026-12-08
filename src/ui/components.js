import { html, useState, useEffect, useRef } from '../core/html.js';
import { Icon } from './icons.js';
import { speak, getClip, peekClip, onClip, stop as stopVoice, outputLevel } from '../speech/voice.js';
import { record, ensureMic, inputLevel } from '../speech/recorder.js';
import { AUDIO_STATUS, CONTENT_STATUS } from '../speech/contracts.js';
import { go } from '../core/router.js';
import { item as getItem, personal } from '../engine/content.js';

export function Button({ children, kind = 'primary', onClick, disabled, icon, iconRight, size, full, label, type = 'button', href }) {
  const cls = `btn btn-${kind}${size ? ' btn-' + size : ''}${full ? ' btn-full' : ''}`;
  const inner = html`${icon ? html`<${Icon} name=${icon} size=${20}/>` : null}${children ? html`<span>${children}</span>` : null}${iconRight ? html`<${Icon} name=${iconRight} size=${20}/>` : null}`;
  if (href) return html`<a class=${cls} href=${href} aria-label=${label}>${inner}</a>`;
  return html`<button type=${type} class=${cls} onClick=${onClick} disabled=${disabled} aria-label=${label}>${inner}</button>`;
}

export function Back({ href = '#/', label = 'Back', onClick }) {
  return html`<a class="back" href=${href} onClick=${(e) => { stopVoice(); if (onClick) { e.preventDefault(); onClick(); } }}><${Icon} name="back" size=${20}/><span>${label}</span></a>`;
}

export function PageHead({ eyebrow, title, lede, size = 'l', children }) {
  return html`<header class="page-head">
    ${eyebrow ? html`<p class="eyebrow">${eyebrow}</p>` : null}
    <h1 class=${'d-' + size}>${title}</h1>
    ${lede ? html`<p class="lede">${lede}</p>` : null}
    ${children}
  </header>`;
}

export function Section({ title, action, children, id }) {
  return html`<section class="section" id=${id} aria-label=${title}>
    ${title ? html`<div class="section-head"><h2 class="h-sec">${title}</h2>${action ? html`<a href=${action.href}>${action.label}</a>` : null}</div>` : null}
    ${children}
  </section>`;
}

export function LRow({ href, onClick, icon, dark, title, detail, meta, locked, children, chevron = true }) {
  const inner = html`${icon ? (typeof icon === 'string' ? html`<span class=${'lrow-ico' + (dark ? ' dark' : '')}><${Icon} name=${icon} size=${20}/></span>` : icon) : null}
    <span class="lrow-main"><span class="lrow-title">${title}</span>${detail ? html`<span class="lrow-detail">${detail}</span>` : null}${children}</span>
    ${meta ? html`<span class="lrow-meta">${meta}</span>` : null}
    ${locked ? html`<${Icon} name="lock" size=${18}/>` : chevron && (href || onClick) ? html`<${Icon} name="chev" size=${18}/>` : null}`;
  if (locked) return html`<div class=${'lrow locked'} aria-disabled="true">${inner}</div>`;
  if (href) return html`<a class="lrow" href=${href}>${inner}</a>`;
  if (onClick) return html`<button class="lrow" onClick=${onClick}>${inner}</button>`;
  return html`<div class="lrow">${inner}</div>`;
}

// An Igbo phrase with its meaning. Igbo leads; English supports.
export function Phrase({ id, text, en, size = 'l', showEn = true, center, lit, learner }) {
  const it = id ? getItem(id) : null;
  const ig = text || (it ? (learner ? personal(it, learner) : (it.toneMarked || it.ig)) : '');
  const meaning = en !== undefined ? en : it ? it.en : '';
  return html`<div class=${'phrase' + (center ? ' phrase-center' : '')}>
    <p class=${'ig ig-' + size} lang="ig">${ig}</p>
    ${showEn && meaning ? html`<p class=${'en ' + (size === 'xl' || size === 'l' ? 'en-l' : 'en-m')}>${meaning}</p>` : null}
    ${lit && it && it.lit && it.lit !== it.en ? html`<p class="lit">Literally: ${it.lit}</p>` : null}
  </div>`;
}

export function ContentTag({ id, item }) {
  const it = item || getItem(id);
  const st = (it && it.validation && it.validation.status) || 'draft';
  const s = CONTENT_STATUS[st];
  return html`<span class=${'tag ' + (st === 'approved' ? 'tag-ok' : 'tag-warn')} title=${s.label}>${s.short}</span>`;
}
export function AudioTag({ status, fallback }) {
  if (!status) return null;
  const s = AUDIO_STATUS[status] || AUDIO_STATUS.provisional;
  return html`<span class=${'tag ' + (s.tone === 'ok' ? 'tag-ok' : s.tone === 'warn' ? 'tag-warn' : '')} title=${fallback ? 'Stock AI voice standing in for the intended voice. Not checked by a native speaker.' : s.label}>${fallback ? 'Stand-in voice' : s.short}</span>`;
}

// Status of a clip without generating it. Updates when the clip is played or fails.
export function useClip(clipId) {
  const read = () => { const c = clipId ? peekClip(clipId) : { status: null }; return { status: c.status === 'pending' ? null : c.status, reason: c.reason, fallback: c.fallbackVoice }; };
  const [st, set] = useState(read);
  useEffect(() => { set(read()); return onClip((id) => { if (id === clipId || peekClip(clipId).status === 'unavailable') set(read()); }); }, [clipId]);
  return st;
}

// Live audio drawing. source: 'out' (what is playing), 'in' (the microphone) or a function.
export function Waveform({ source = 'out', color = '#173D32', idle = '#CFC9BB', bars = 48, height = 56, large }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const reduce = document.documentElement.dataset.motion === 'reduce' || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const dpr = window.devicePixelRatio || 1;
    let w = 0, h = 0, raf = 0, hist = new Array(bars).fill(0), sm = 0, f = 0;
    const size = () => { const r = cv.getBoundingClientRect(); w = r.width; h = r.height; cv.width = w * dpr; cv.height = h * dpr; };
    size();
    const get = typeof source === 'function' ? source : source === 'in' ? inputLevel : outputLevel;
    const draw = () => {
      const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
      const gap = w / bars, bw = Math.max(2, gap * 0.42), mid = h / 2;
      for (let i = 0; i < bars; i++) {
        const v = hist[i];
        const bh = Math.max(3, v * (h - 6));
        c.fillStyle = v > 0.02 ? color : idle;
        const x = i * gap + (gap - bw) / 2;
        const r = Math.min(bw / 2, bh / 2);
        c.beginPath(); c.roundRect ? c.roundRect(x, mid - bh / 2, bw, bh, r) : c.rect(x, mid - bh / 2, bw, bh); c.fill();
      }
    };
    const tick = () => {
      const v = Math.max(0, Math.min(1, get() || 0));
      sm = sm * 0.55 + v * 0.45;
      if (++f % 2 === 0) { hist.shift(); hist.push(reduce ? 0 : sm); }
      draw();
      raf = requestAnimationFrame(tick);
    };
    const ro = window.ResizeObserver ? new ResizeObserver(() => { size(); draw(); }) : null; ro && ro.observe(cv);
    tick();
    return () => { cancelAnimationFrame(raf); ro && ro.disconnect(); };
  }, [source, color]);
  return html`<canvas ref=${ref} class=${'wave' + (large ? ' l' : '')} style=${height ? `height:${height}px` : ''} aria-hidden="true"></canvas>`;
}

export function Speed({ rate, onChange }) {
  return html`<div class="speed" role="group" aria-label="Playback speed">
    ${[1, 0.75].map((r) => html`<button class=${rate === r ? 'on' : ''} aria-pressed=${rate === r} onClick=${() => onChange(r)}>${r === 1 ? '1×' : '0.75×'}</button>`)}
  </div>`;
}

// Play control. Shows the clip's real status, or why it cannot play.
export function Play({ clip, rate = 1, big, mini, label = 'Listen', onPlayed, autoplay, kind = 'secondary', showStatus = true }) {
  const st = useClip(clip);
  const [busy, setBusy] = useState(false);
  const play = async () => {
    if (busy) { stopVoice(); return; }
    setBusy(true);
    const out = await speak(clip, { rate });
    setBusy(false);
    onPlayed && onPlayed(out);
  };
  useEffect(() => { if (autoplay) { const t = setTimeout(play, 250); return () => clearTimeout(t); } }, [clip]);
  const off = st.status === 'unavailable';
  return html`<span class="row" style="gap:10px">
    ${mini ? html`<button class=${'play-mini' + (busy ? ' playing' : '')} onClick=${play} disabled=${off} aria-label=${busy ? 'Stop' : label}><${Icon} name=${busy ? 'pause' : 'play'} size=${16}/></button>`
      : big ? html`<button class=${'play-big' + (busy ? ' playing' : '')} onClick=${play} disabled=${off} aria-label=${busy ? 'Stop' : label}><${Icon} name=${busy ? 'pause' : 'play'} size=${30}/></button>`
          : html`<${Button} kind=${kind} size="s" icon=${busy ? 'pause' : 'play'} onClick=${play} disabled=${off}>${label}<//>`}
    ${showStatus && st.status && st.status !== 'unavailable' ? html`<${AudioTag} status=${st.status} fallback=${st.fallback}/>` : null}
  </span>`;
}

export function VoiceMissing({ clip, children }) {
  const st = useClip(clip);
  if (st.status !== 'unavailable') return null;
  return html`<p class="small" role="note">${st.reason} ${children || 'Read the words instead.'}</p>`;
}

// Microphone. Records on this device only. onResult({ spoke, url, contour, duration }).
export function Mic({ onResult, onStart, young, label = 'Tap to speak', disabled, autoStart }) {
  const [phase, setPhase] = useState('idle');
  const ctl = useRef(null);
  const start = async () => {
    if (phase === 'waiting' || phase === 'hearing') { ctl.current && ctl.current.stop(); return; }
    stopVoice();
    setPhase('asking');
    const perm = await ensureMic();
    if (perm !== 'granted') { setPhase(perm === 'unsupported' ? 'unsupported' : perm === 'denied' ? 'denied' : 'error'); return; }
    onStart && onStart();
    const r = record({ onState: (s) => setPhase(s === 'hearing' ? 'hearing' : s === 'waiting' ? 'waiting' : 'done') });
    ctl.current = r;
    const out = await r.promise;
    ctl.current = null;
    if (out.error) { setPhase(out.error === 'denied' ? 'denied' : 'error'); return; }
    setPhase('idle');
    onResult && onResult(out);
  };
  useEffect(() => { if (autoStart) start(); return () => ctl.current && ctl.current.stop(); }, []);
  const live = phase === 'waiting' || phase === 'hearing';
  const text = { idle: label, asking: 'Allow the microphone', waiting: 'Listening. Speak now', hearing: 'Listening', done: 'Got it', denied: 'Microphone blocked', unsupported: 'No microphone available', error: 'Microphone problem' }[phase];
  return html`<div class=${'mic ' + phase + (live ? ' live' : '') + (young ? ' young' : '')}>
    ${live ? html`<div style="width:100%;max-width:320px"><${Waveform} source="in" color="#A4472A" height=${44}/></div>` : null}
    <button class="mic-btn" onClick=${start} disabled=${disabled || phase === 'asking'} aria-label=${live ? 'Stop recording' : label}>
      <span class="halo"></span><${Icon} name=${live ? 'stop' : 'mic'} size=${young ? 40 : 30}/>
    </button>
    <p class="mic-label" role="status">${text}</p>
    ${phase === 'denied' ? html`<p class="mic-help">The microphone is blocked for this site. Allow it in the browser's site settings and tap again, or use the option below.</p>` : null}
    ${phase === 'unsupported' ? html`<p class="mic-help">This browser cannot record. You can still say it out loud and carry on.</p>` : null}
  </div>`;
}

export function MyVoice({ url, label = 'Hear yourself' }) {
  if (!url) return null;
  const play = () => { stopVoice(); const a = new Audio(url); a.play().catch(() => {}); };
  return html`<${Button} kind="ghost" size="s" icon="ear" onClick=${play}>${label}<//>`;
}

export function Feedback({ tone = 'ok', title, children }) {
  const icon = { ok: 'check', close: 'info', wrong: 'close', info: 'info' }[tone];
  return html`<div class=${'fb fb-' + tone} role="status" aria-live="polite"><p class="fb-title"><${Icon} name=${icon} size=${18}/>${title}</p>${children}</div>`;
}

export function RateSelf({ onRate }) {
  return html`<div class="stack-s"><p class="small">How did it go? You decide: the app does not mark speech.</p>
    <div class="rate"><button onClick=${() => onRate('said')}>I said it</button><button onClick=${() => onRate('close')}>Close</button><button onClick=${() => onRate('notyet')}>Not yet</button></div></div>`;
}

export function Keys({ onKey, letters = ['ị', 'ọ', 'ụ', 'ṅ'] }) {
  return html`<div class="keys" role="group" aria-label="Igbo letters">${letters.map((k) => html`<button type="button" class="key" onMouseDown=${(e) => e.preventDefault()} onClick=${() => onKey(k)} aria-label=${'Insert ' + k}>${k}</button>`)}</div>`;
}

export function Notice({ tone = 'info', children }) { return html`<div class=${'notice' + (tone === 'warn' ? ' notice-warn' : '')} role=${tone === 'warn' ? 'note' : undefined}>${children}</div>`; }

export function Marks({ n, of = 3, label }) {
  return html`<span class="marks" role="img" aria-label=${label || `${n} of ${of}`}>${Array.from({ length: of }, (_, i) => html`<i class=${i < n ? 'on' : ''}></i>`)}</span>`;
}

// Audio for any clip id: native recording first, then a configured provider, else unavailable.
// Playback uses an audio element so slow speed keeps the speaker's pitch (essential for tone).
import { recordings } from './registry.js';
import { contour } from './pitch.js';

export const CONTENT_VERSION = '1';
const cache = new Map();
let current = null;
let currentEnv = null;
let ctx = null;
const listeners = new Set();
export function onSpeaking(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(e) { listeners.forEach((f) => f(e)); }

export function audioContext() {
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (A) ctx = new A(); }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export async function getClip(id) {
  if (cache.has(id)) return cache.get(id);
  const p = (async () => {
    const rec = recordings().find((r) => r.clip === id);
    if (rec) return { id, status: rec.status, provider: 'recorded', url: rec.url, speaker: rec.speaker };
    try {
      const r = await fetch(`/api/tts?id=${encodeURIComponent(id)}&v=${CONTENT_VERSION}`);
      if (!r.ok) {
        let reason = 'No voice provider is configured yet.';
        try { const j = await r.json(); if (j.error === 'bad_key') reason = 'The voice provider rejected the key.'; else if (j.error === 'provider_failed') reason = 'The voice provider failed to respond.'; else if (j.error === 'unknown_clip') reason = 'This line is not in the approved content.'; } catch (e) {}
        return { id, status: 'unavailable', reason };
      }
      const blob = await r.blob();
      return { id, status: r.headers.get('X-Audio-Status') || 'provisional', provider: r.headers.get('X-Audio-Provider') || 'unknown', fallbackVoice: r.headers.get('X-Audio-Fallback-Voice') === '1', url: URL.createObjectURL(blob) };
    } catch (e) {
      return { id, status: 'unavailable', reason: navigator.onLine === false ? 'You are offline. Audio needs a connection the first time it plays.' : 'The voice service could not be reached.' };
    }
  })();
  cache.set(id, p);
  const v = await p;
  if (v.status === 'unavailable') cache.delete(id); // try again next time
  return v;
}

export function prefetch(ids) { ids.filter(Boolean).forEach((id) => getClip(id)); }

export function stop() { if (current) { try { current.pause(); } catch (e) {} current = null; currentEnv = null; emit({ type: 'end' }); } }

// Loudness envelope of a clip (50 frames a second), so the interface can draw the real
// shape of the audio while it plays. Computed from the decoded file, not by routing playback.
async function envelope(clip) {
  if (clip.env) return clip.env;
  const c = audioContext(); if (!c) return null;
  try {
    const buf = await fetch(clip.url).then((r) => r.arrayBuffer());
    const audio = await new Promise((ok, no) => c.decodeAudioData(buf, ok, no));
    const d = audio.getChannelData(0), hop = Math.floor(audio.sampleRate / 50), env = [];
    let peak = 0.0001;
    for (let i = 0; i + hop <= d.length; i += hop) { let e = 0; for (let k = i; k < i + hop; k++) e += d[k] * d[k]; const v = Math.sqrt(e / hop); env.push(v); if (v > peak) peak = v; }
    clip.env = env.map((v) => Math.min(1, v / peak));
    return clip.env;
  } catch (e) { return null; }
}
// Current playback level 0..1, or 0 when nothing is playing.
export function outputLevel() {
  if (!current || !currentEnv || current.paused) return 0;
  return currentEnv[Math.floor(current.currentTime * 50)] || 0;
}
export function isPlaying() { return !!(current && !current.paused); }

// Resolves { status, played } when playback ends. Never throws.
export async function speak(id, { rate = 1, speaker } = {}) {
  const clip = await getClip(id);
  if (clip.status === 'unavailable') return { status: 'unavailable', reason: clip.reason, played: false };
  stop();
  const a = new Audio(clip.url);
  a.playbackRate = rate;
  if ('preservesPitch' in a) a.preservesPitch = true;
  if ('webkitPreservesPitch' in a) a.webkitPreservesPitch = true;
  current = a; currentEnv = clip.env || null;
  if (!clip.env) envelope(clip).then((e) => { if (current === a) currentEnv = e; });
  return new Promise((resolve) => {
    let done = false;
    const finish = (played) => { if (done) return; done = true; if (current === a) { current = null; currentEnv = null; } emit({ type: 'end', speaker, id }); resolve({ status: clip.status, played, provider: clip.provider, fallbackVoice: clip.fallbackVoice }); };
    a.onended = () => finish(true);
    a.onerror = () => finish(false);
    a.onpause = () => { if (!a.ended) finish(true); };
    emit({ type: 'start', speaker, id });
    a.play().catch(() => finish(false));
  });
}

// Pitch movement of a clip, for display in Tone Studio. Display only.
export async function clipContour(id) {
  const clip = await getClip(id);
  if (clip.status === 'unavailable') return null;
  if (clip.contour) return clip.contour;
  const c = audioContext(); if (!c) return null;
  const buf = await fetch(clip.url).then((r) => r.arrayBuffer());
  const audio = await new Promise((ok, no) => c.decodeAudioData(buf, ok, no));
  clip.contour = contour(audio.getChannelData(0), audio.sampleRate);
  return clip.contour;
}

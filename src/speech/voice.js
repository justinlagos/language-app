// Audio for any clip id: native recording first, then a configured provider, else unavailable.
// Playback uses an audio element so slow speed keeps the speaker's pitch (essential for tone).
import { recordings } from './registry.js';
import { contour } from './pitch.js';

export const CONTENT_VERSION = '9';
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

// Account-level problems (no provider, blocked plan, bad key) stop further requests for this visit.
let down = null;
const clipListeners = new Set();
export function onClip(fn) { clipListeners.add(fn); return () => clipListeners.delete(fn); }
export function voiceIssue() { return down; }
const REASONS = {
  provider_restricted: 'The voice account needs a paid plan: ElevenLabs has turned off free access for this key.',
  bad_key: 'The voice provider rejected the key.',
  no_provider: 'No voice provider is configured yet.',
  provider_failed: 'The voice provider failed to respond.',
  busy: 'The voice service is busy. Try again in a moment.',
  unknown_clip: 'This line is not in the approved content.'
};
const ACCOUNT_LEVEL = ['provider_restricted', 'bad_key', 'no_provider'];

// At most two requests to the voice service at once (provider plans cap concurrency).
let active = 0; const waiting = [];
function slot() { return new Promise((go) => { if (active < 2) { active++; go(); } else waiting.push(go); }); }
function release() { active--; const n = waiting.shift(); if (n) { active++; n(); } }

// What is known about a clip without requesting it. Audio is only generated when played.
export function peekClip(id) {
  const done = cache.get(id);
  if (done && done.value) return done.value;
  const rec = recordings().find((r) => r.clip === id);
  if (rec) return { id, status: rec.status, provider: rec.provider || 'recorded' };
  if (down) return { id, status: 'unavailable', reason: down };
  return { id, status: 'pending' };
}

export async function getClip(id) {
  if (cache.has(id)) return cache.get(id).promise;
  if (down) return { id, status: 'unavailable', reason: down };
  const entry = {};
  entry.promise = (async () => {
    const rec = recordings().find((r) => r.clip === id);
    if (rec) return { id, status: rec.status, provider: rec.provider || 'recorded', url: rec.url, speaker: rec.speaker };
    await slot();
    try {
      const r = await fetch(`/api/tts?id=${encodeURIComponent(id)}&v=${CONTENT_VERSION}`);
      if (!r.ok) {
        let code = r.status === 503 ? 'no_provider' : 'provider_failed';
        try { const j = await r.json(); if (j.error) code = j.error; } catch (e) {}
        const reason = REASONS[code] || REASONS.provider_failed;
        if (ACCOUNT_LEVEL.includes(code)) down = reason;
        return { id, status: 'unavailable', reason, code };
      }
      const blob = await r.blob();
      return { id, status: r.headers.get('X-Audio-Status') || 'provisional', provider: r.headers.get('X-Audio-Provider') || 'unknown', fallbackVoice: r.headers.get('X-Audio-Fallback-Voice') === '1', url: URL.createObjectURL(blob) };
    } catch (e) {
      return { id, status: 'unavailable', reason: navigator.onLine === false ? 'You are offline. Audio needs a connection the first time it plays.' : 'The voice service could not be reached.' };
    } finally { if (!rec) release(); }
  })();
  cache.set(id, entry);
  const v = await entry.promise;
  if (v.status === 'unavailable') cache.delete(id); else entry.value = v;
  clipListeners.forEach((f) => f(id, v));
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
    a.onloadedmetadata = () => emit({ type: 'duration', speaker, id, duration: a.duration / rate });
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

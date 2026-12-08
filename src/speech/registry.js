// Capability registry: what is genuinely available right now, per capability and language.
// Built from the server's report plus what this browser supports. Screens ask the registry
// before offering a feature, so nothing is shown as working when it is not.
const state = { server: null, serverError: null, recordings: [], browser: {} };

function browserCaps() {
  const w = window;
  return {
    microphone: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    recorder: typeof w.MediaRecorder !== 'undefined',
    audioContext: !!(w.AudioContext || w.webkitAudioContext),
    secure: w.isSecureContext !== false
  };
}

export async function initRegistry() {
  state.browser = browserCaps();
  try {
    const r = await fetch('/api/capabilities', { cache: 'no-store' });
    if (!r.ok) throw new Error('capabilities ' + r.status);
    state.server = await r.json();
  } catch (e) { state.server = { providers: [] }; state.serverError = String(e.message || e); }
  return state;
}

// Native recordings for the language being learned. Clip ids in the file carry the language code.
export async function loadRecordings(lang) {
  try {
    const r = await fetch(`/content/${lang}/recordings.json`);
    state.recordings = r.ok ? (await r.json()).recordings || [] : [];
  } catch (e) { state.recordings = []; }
}

export function providers() { return (state.server && state.server.providers) || []; }
export function recordings() { return state.recordings; }
export function serverError() { return state.serverError; }

// Returns { available, provider, status, reason }
export function can(cap, lang = document.documentElement.dataset.lang || 'ig') {
  const b = state.browser;
  if (cap === 'tts') {
    const p = providers().find((x) => x.configured && x.capabilities.tts && x.capabilities.tts.languages.includes(lang));
    if (p) return { available: true, provider: p.id, status: p.capabilities.tts.status };
    if (state.recordings.length) return { available: true, provider: 'recorded', status: 'native', partial: true };
    return { available: false, reason: state.serverError ? 'The voice service could not be reached.' : 'No voice provider is configured yet.' };
  }
  if (cap === 'stt') return { available: false, reason: 'Not wired in this build. speech recognition for these languages is not yet accurate enough to judge a learner, and children\'s voices never leave the device.' };
  if (cap === 'streaming') return { available: false, reason: 'Not wired in this build.' };
  if (cap === 'vad' || cap === 'record') return b.microphone && b.recorder && b.audioContext ? { available: true, provider: 'device' } : { available: false, reason: b.secure ? 'This browser cannot record audio.' : 'Recording needs a secure (https) connection.' };
  if (cap === 'pitch') return b.audioContext ? { available: true, provider: 'device', status: 'display-only' } : { available: false, reason: 'This browser cannot analyse audio.' };
  if (cap === 'playback') return { available: true, provider: 'device' };
  if (cap === 'turns') return { available: true, provider: 'conversation-engine' };
  return { available: false, reason: 'Unknown capability.' };
}

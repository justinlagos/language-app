// Records the learner on the device. Detects when they start and stop speaking.
// Audio stays in this browser tab: it is never uploaded.
import { audioContext } from './voice.js';
import { contour } from './pitch.js';

let stream = null, analyser = null, source = null, level = 0;
export function inputLevel() { return level; }

export async function micPermission() {
  try { if (navigator.permissions) { const p = await navigator.permissions.query({ name: 'microphone' }); return p.state; } } catch (e) {}
  return stream ? 'granted' : 'prompt';
}

export async function ensureMic() {
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) || typeof MediaRecorder === 'undefined') return 'unsupported';
  if (stream && stream.active) return 'granted';
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const c = audioContext();
    source = c.createMediaStreamSource(stream);
    analyser = c.createAnalyser(); analyser.fftSize = 1024;
    source.connect(analyser);
    return 'granted';
  } catch (e) {
    return e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'denied' : 'error';
  }
}

// Starts a recording. onLevel(0..1) for the visual ring, onState('waiting'|'hearing'|'stopping').
// Resolves { url, spoke, duration, contour } . spoke=false means no voice was detected.
export function record({ maxMs = 7000, waitMs = 6000, silenceMs = 900, onLevel, onState } = {}) {
  let stopped = false, rec, raf;
  const promise = (async () => {
    const perm = await ensureMic();
    if (perm !== 'granted') return { error: perm };
    const chunks = [];
    const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t));
    rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
    const buf = new Float32Array(analyser.fftSize);
    const t0 = performance.now();
    let noise = 0.008, spokeAt = 0, lastVoice = 0, spoke = false, frames = 0;
    const ended = new Promise((res) => { rec.onstop = res; });
    rec.start(100);
    onState && onState('waiting');
    await new Promise((resolve) => {
      const tick = () => {
        if (stopped) return resolve();
        analyser.getFloatTimeDomainData(buf);
        let e = 0; for (let i = 0; i < buf.length; i++) e += buf[i] * buf[i];
        const rms = Math.sqrt(e / buf.length), now = performance.now();
        frames++;
        if (frames < 15) noise = Math.max(noise, rms * 0.9);
        const thr = Math.max(0.02, noise * 2.6);
        level = Math.min(1, rms / 0.18); onLevel && onLevel(level);
        if (rms > thr) { if (!spoke) { spoke = true; spokeAt = now; onState && onState('hearing'); } lastVoice = now; }
        const elapsed = now - t0;
        if ((spoke && now - lastVoice > silenceMs && now - spokeAt > 350) || elapsed > maxMs || (!spoke && elapsed > waitMs)) {
          onState && onState('stopping'); return resolve();
        }
        raf = requestAnimationFrame(tick);
      };
      tick();
    });
    cancelAnimationFrame(raf);
    if (rec.state !== 'inactive') rec.stop();
    await ended;
    level = 0; onLevel && onLevel(0);
    const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
    const url = URL.createObjectURL(blob);
    let shape = null;
    try {
      const ab = await blob.arrayBuffer();
      const audio = await new Promise((ok, no) => audioContext().decodeAudioData(ab, ok, no));
      shape = contour(audio.getChannelData(0), audio.sampleRate);
    } catch (e) { shape = null; }
    const voiced = shape ? shape.voiced : 0;
    return { url, spoke: spoke && (voiced > 8 || !shape), duration: (performance.now() - t0) / 1000, contour: shape };
  })();
  return { promise, stop: () => { stopped = true; } };
}

export function releaseMic() {
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null; analyser = null; source = null;
}

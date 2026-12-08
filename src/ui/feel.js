// Feedback you can hear and feel: short tones and vibration on answers. Both are optional
// (Settings), quiet by default, and never the only signal: every result is also shown in words.
import { store } from '../core/store.js';
import { audioContext } from '../speech/voice.js';

function tone(freqs, { dur = 0.09, gap = 0.07, gain = 0.06, type = 'sine' } = {}) {
  const c = audioContext(); if (!c) return;
  const t0 = c.currentTime + 0.01;
  freqs.forEach((f, i) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f;
    const s = t0 + i * gap;
    g.gain.setValueAtTime(0, s);
    g.gain.linearRampToValueAtTime(gain, s + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    o.connect(g).connect(c.destination);
    o.start(s); o.stop(s + dur + 0.02);
  });
}
const buzz = (p) => { try { if (store.settings().haptics && navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
const on = () => store.settings().sounds !== false;

export const feel = {
  right() { if (on()) tone([659.25, 987.77], { dur: 0.16, gap: 0.08, gain: 0.05 }); buzz(12); },
  wrong() { if (on()) tone([220, 196], { dur: 0.14, gap: 0.09, gain: 0.05, type: 'triangle' }); buzz([18, 50, 18]); },
  close() { if (on()) tone([523.25, 587.33], { dur: 0.12, gap: 0.07, gain: 0.04 }); buzz(10); },
  done() { if (on()) tone([523.25, 659.25, 783.99, 1046.5], { dur: 0.22, gap: 0.09, gain: 0.045 }); buzz([10, 40, 10, 40, 20]); },
  tap() { buzz(6); }
};

export const reducedMotion = () => document.documentElement.dataset.motion === 'reduce' || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

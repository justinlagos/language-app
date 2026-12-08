// Pitch contour for display. Autocorrelation per 40 ms frame, 10 ms hop.
// Output is in semitones relative to the speaker's own median, so a child's
// voice and a grandmother's voice can be drawn on the same axes.
// This shows how pitch moves. It is not, and is never presented as, a pronunciation score.
function framePitch(buf, start, n, sr) {
  let e = 0;
  for (let i = 0; i < n; i++) { const x = buf[start + i]; e += x * x; }
  if (Math.sqrt(e / n) < 0.01) return 0;
  const lo = Math.floor(sr / 500), hi = Math.min(Math.floor(sr / 70), (n >> 1) - 1);
  let best = -1, bl = 0;
  const c = new Float32Array(hi + 2);
  for (let l = lo; l <= hi; l++) {
    let s = 0, a = 0, b = 0;
    for (let i = 0; i < n - l; i += 2) { const x = buf[start + i], y = buf[start + i + l]; s += x * y; a += x * x; b += y * y; }
    const v = s / Math.sqrt(a * b + 1e-12); c[l] = v;
    if (v > best) { best = v; bl = l; }
  }
  if (best < 0.62) return 0;
  for (let l = lo + 1; l < bl; l++) if (c[l] > 0.9 * best && c[l] >= c[l - 1] && c[l] >= c[l + 1]) { bl = l; break; }
  return sr / bl;
}

export function contour(samples, sr) {
  const n = Math.floor(sr * 0.04), hop = Math.floor(sr * 0.01), raw = [];
  for (let s = 0; s + n < samples.length; s += hop) {
    const f = framePitch(samples, s, n, sr);
    raw.push({ t: s / sr, st: f ? 12 * Math.log2(f / 100) : null });
  }
  // trim silence at both ends
  let a = raw.findIndex((p) => p.st != null), b = raw.length - 1 - [...raw].reverse().findIndex((p) => p.st != null);
  if (a < 0) return { points: [], duration: 0, voiced: 0 };
  const pts = raw.slice(a, b + 1);
  // median smoothing over 5 frames, ignoring unvoiced
  const sm = pts.map((p, i) => {
    if (p.st == null) return { t: p.t - pts[0].t, st: null };
    const w = pts.slice(Math.max(0, i - 2), i + 3).map((q) => q.st).filter((x) => x != null).sort((x, y) => x - y);
    return { t: p.t - pts[0].t, st: w[w.length >> 1] };
  });
  const voiced = sm.filter((p) => p.st != null).map((p) => p.st).sort((x, y) => x - y);
  const med = voiced[voiced.length >> 1] || 0;
  return { points: sm.map((p) => ({ t: p.t, st: p.st == null ? null : p.st - med })), duration: sm.length ? sm[sm.length - 1].t : 0, voiced: voiced.length };
}

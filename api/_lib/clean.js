// Clean-up layer for generated speech. Keeps only the words the app asked for.
//
// Indigenius adds a spoken sentence crediting itself after the requested text, and leaves up to
// 3 seconds of silence at the start. Their job record tells us the full text that was spoken
// (requested text plus the credit). We find where the requested text ends in the audio, then keep
// only that part:
//   1. Forced alignment (ElevenLabs /v1/forced-alignment) gives the time of every word of the full
//      text; the cut goes in the gap between the last requested word and the first credit word.
//   2. If alignment is unavailable or implausible, a loudness estimate: the requested text's share
//      of syllables gives an expected end, snapped to the nearest dip in loudness.
// Every result is checked against a plausible length for its syllables; if both methods fail the
// check, the clip is refused so the caller can fall back to another provider.

function parseWav(buf) {
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return null;
  let p = 12, fmt = null;
  while (p + 8 <= buf.length) {
    const id = buf.toString('ascii', p, p + 4), size = buf.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { ch: buf.readUInt16LE(p + 10), rate: buf.readUInt32LE(p + 12), bits: buf.readUInt16LE(p + 22) };
    if (id === 'data' && fmt && fmt.bits === 16) {
      const off = p + 8, frame = 2 * fmt.ch, n = Math.floor(Math.min(size, buf.length - off) / frame);
      const x = new Float32Array(n);
      for (let i = 0; i < n; i++) x[i] = buf.readInt16LE(off + i * frame);
      return { rate: fmt.rate, x };
    }
    p += 8 + size + (size % 2);
  }
  return null;
}

function writeWav(x, rate, a, b) {
  const s = Math.max(0, Math.round(a * rate)), e = Math.min(x.length, Math.round(b * rate));
  const n = Math.max(0, e - s), fin = Math.round(rate * 0.01), fout = Math.round(rate * 0.03);
  const out = Buffer.alloc(44 + n * 2);
  out.write('RIFF', 0); out.writeUInt32LE(36 + n * 2, 4); out.write('WAVE', 8); out.write('fmt ', 12);
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    let g = 1;
    if (i < fin) g = i / fin;
    if (n - i < fout) g = Math.min(g, (n - i) / fout);
    out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[s + i] * g))), 44 + i * 2);
  }
  return out;
}

const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const letters = (s) => plain(s).replace(/[^a-z]/g, '');
// Every vowel letter is a syllable in Igbo and Yoruba; a lone m or n before a consonant is one too.
function syllables(s) {
  const b = plain(s).replace(/indigenius/g, 'in di ge ni us').replace(/\bai\b/g, 'e ai');
  return Math.max(1, (b.match(/[aeiou]/g) || []).length + (b.match(/(^|[^a-z])[mn](?=[^aeiouy]|$)/g) || []).length);
}

// Loudness per 10 ms, in dB below the loudest frame.
function loudness(x, rate) {
  const fr = Math.round(rate * 0.01), n = Math.floor(x.length / fr), db = new Float32Array(n);
  let max = 1e-9;
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < fr; j++) s += x[i * fr + j] ** 2; db[i] = Math.sqrt(s / fr) + 1e-9; if (db[i] > max) max = db[i]; }
  for (let i = 0; i < n; i++) db[i] = 20 * Math.log10(db[i] / max);
  return db;
}

function speechSpan(db) {
  let on = 0, off = db.length - 1;
  while (on < db.length && db[on] <= -35) on++;
  while (off > on && db[off] <= -35) off--;
  return [on, off];
}

function smooth(db) {
  return db.map((_, i) => { let s = 0, c = 0; for (let j = i - 2; j <= i + 2; j++) if (j >= 0 && j < db.length) { s += db[j]; c++; } return s / c; });
}

function plausible(text, seconds) {
  const n = syllables(text);
  return seconds >= 0.1 * n + 0.08 && seconds <= 0.45 * n + 1.2;
}

// Where the requested words end, from aligned word times: the last requested word and the next word.
function lastWord(words, text) {
  const want = letters(text).length;
  let got = 0;
  for (let i = 0; i < words.length; i++) { got += letters(words[i].text).length; if (got >= want) return i; }
  return -1;
}

// Turn aligned times into a cut. The end goes at the start of the pause after the last requested
// word if there is one (Yoruba has a clear pause between sentences); otherwise at the end of that
// word (Igbo often runs straight into the next sentence). The start goes back to silence.
// Aligned word times are often 50 to 150 ms off at word edges, so the cut is not placed at those
// times. The end goes into the gap after the last requested word: the quietest point between that
// word and a little past where the next word is said to start, with a penalty of 2 dB per 10 ms for
// going past it, so a closure inside the next word is not mistaken for the gap. `reach` is how far past is allowed: small (60 ms) when the next word is the spoken credit,
// whose first syllable must never be heard; larger between two requested lines. In a real pause the
// cut goes 50 ms into it; in run-on speech (Igbo often runs on) it goes at the low point between words,
// never before the aligned end of the last word.
// The start goes back from the first word to silence, never before `from` (the previous line's end).
function cutFromWords(x, rate, words, text, opts = {}) {
  const reach = opts.reach == null ? 6 : opts.reach;
  const i = lastWord(words, text);
  if (i < 0) return null;
  const db = loudness(x, rate), sm = smooth(db), N = db.length;
  const fr = (t) => Math.max(0, Math.min(N - 1, Math.round(t * 100)));
  const le = fr(words[i].end), ns = words[i + 1] ? fr(words[i + 1].start) : N - 1;
  let q = le, best = Infinity;
  for (let f = le; f <= Math.min(N - 1, Math.max(le, ns + reach)); f++) {
    const c = sm[f] + 2 * Math.max(0, f - ns);
    if (c < best) { best = c; q = f; }
  }
  let end = q;
  if (db[q] < -30) { let p = q; while (p > Math.max(0, le - 5) && db[p - 1] < -30) p--; end = Math.min(q, p + 5); }
  const lo = opts.from ? fr(opts.from) : 0;
  const s0 = Math.max(lo, fr(words[0].start));
  let start;
  if (db[s0] < -30) { let o = s0; while (o < Math.min(N - 1, s0 + 30) && db[o] < -30) o++; start = Math.max(lo, o - 3); }
  else { let f = s0; while (f > Math.max(lo, s0 - 30) && db[f] >= -30) f--; start = db[f] < -30 ? Math.max(lo, f - 2) : Math.max(lo, f); }
  if (end <= start) return null;
  return { start: start / 100, end: end / 100, method: 'alignment' };
}

async function alignCut(wav, x, rate, full, text, meta) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key || process.env.CLEAN_ALIGN === 'off') return null;
  const form = new FormData();
  form.append('file', new Blob([wav], { type: 'audio/wav' }), 'clip.wav');
  form.append('text', full);
  const r = await fetch('https://api.elevenlabs.io/v1/forced-alignment', { method: 'POST', headers: { 'xi-api-key': key }, body: form });
  if (!r.ok) { console.warn(`clean: alignment refused ${r.status} ${(await r.text()).slice(0, 160)}`); return null; }
  const a = await r.json();
  const words = (a.words || []).filter((w) => letters(w.text || ''));
  // Diagnostics for tuning: word times and the source file, in the function logs only.
  console.info('clean_debug ' + JSON.stringify({ text, spoken: full, file: meta && meta.file, loss: a.loss, words: words.map((w) => [w.text, +(+w.start).toFixed(3), +(+w.end).toFixed(3)]) }));
  return cutFromWords(x, rate, words, text);
}

function loudnessCut(x, rate, full, text) {
  const db = loudness(x, rate), [on, off] = speechSpan(db);
  const sm = smooth(db);
  const P = syllables(text), S = syllables(full);
  const est = on + ((off - on) * P) / S, span = est - on;
  const lo = Math.round(on + Math.max(0.8 * span, P * 17)), hi = Math.round(Math.min(off, est + 0.6 * span + 20));
  let best = -1, bc = Infinity;
  for (let i = Math.max(lo, 1); i < hi; i++) {
    if (sm[i] <= sm[i - 1] && sm[i] <= sm[i + 1]) { const c = sm[i] + (12 * Math.abs(i - est)) / Math.max(span, 10); if (c < bc) { bc = c; best = i; } }
  }
  if (best < 0) best = Math.round(est);
  return { start: Math.max(0, (on - 8) / 100), end: (best + 2) / 100, method: 'loudness' };
}

// Returns { audio, method, seconds } or null when no cut passes the plausibility check.
async function cleanSpeech(buf, requested, spoken, meta) {
  const w = parseWav(buf);
  if (!w) return { audio: buf, method: 'none' };
  const same = letters(requested) === letters(spoken || requested);
  if (same) {
    const db = loudness(w.x, w.rate), [on, off] = speechSpan(db);
    return { audio: writeWav(w.x, w.rate, Math.max(0, (on - 8) / 100), (off + 12) / 100), method: 'trim', seconds: (off - on) / 100 };
  }
  let cut = null;
  try { cut = await alignCut(buf, w.x, w.rate, spoken, requested, meta); } catch (e) { console.warn('clean: alignment failed', String(e).slice(0, 120)); }
  if (!cut || !plausible(requested, cut.end - cut.start)) {
    if (cut) console.warn(`clean: alignment cut implausible ${(cut.end - cut.start).toFixed(2)}s`);
    cut = loudnessCut(w.x, w.rate, spoken, requested);
    if (!plausible(requested, cut.end - cut.start)) return null;
  }
  return { audio: writeWav(w.x, w.rate, cut.start, cut.end), method: cut.method, seconds: +(cut.end - cut.start).toFixed(2), loss: cut.loss };
}

module.exports = { cleanSpeech, cutFromWords, writeWav, syllables, parseWav };

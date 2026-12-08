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
  const n = Math.max(0, e - s), fin = Math.round(rate * 0.01), fout = Math.round(rate * 0.02);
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

// Alignment times for these languages land slightly early. Move the end forward to the first real
// pause (60 ms or more below -30 dB) within 400 ms, else to the quietest point there; move the start
// back to silence. This keeps the last syllable whole and never reaches into the next sentence.
function snapToPauses(x, rate, cut) {
  const db = loudness(x, rate), sm = smooth(db);
  const e = Math.round(cut.end * 100), s = Math.round(cut.start * 100);
  let end = -1, quietest = e, qv = Infinity;
  for (let i = Math.max(0, e - 5); i < Math.min(sm.length - 6, e + 40); i++) {
    if (sm[i] < qv) { qv = sm[i]; quietest = i; }
    let run = 0; while (run < 6 && sm[i + run] < -30) run++;
    if (run === 6) { end = i + 3; break; }
  }
  if (end < 0) end = quietest + 2;
  let start = s;
  for (let i = s; i >= Math.max(0, s - 30); i--) { start = i; if (db[i] < -40) break; }
  return Object.assign({}, cut, { start: start / 100, end: end / 100 });
}

function plausible(text, seconds) {
  const n = syllables(text);
  return seconds >= 0.1 * n + 0.08 && seconds <= 0.45 * n + 1.2;
}

async function alignCut(wav, full, text, meta) {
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
  const want = letters(text).length;
  let got = 0, last = -1;
  for (let i = 0; i < words.length; i++) { got += letters(words[i].text).length; if (got >= want) { last = i; break; } }
  if (last < 0 || !words.length) return null;
  const start = Math.max(0, words[0].start - 0.08);
  const next = words[last + 1];
  const end = next ? Math.min(next.start - 0.02, (words[last].end + next.start) / 2 + 0.06) : words[last].end + 0.12;
  return { start, end, method: 'alignment', loss: a.loss };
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
  return snapToPauses(x, rate, { start: Math.max(0, (on - 8) / 100), end: (best + 2) / 100, method: 'loudness' });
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
  try { cut = await alignCut(buf, spoken, requested, meta); } catch (e) { console.warn('clean: alignment failed', String(e).slice(0, 120)); }
  if (cut) cut = snapToPauses(w.x, w.rate, cut);
  if (!cut || !plausible(requested, cut.end - cut.start)) {
    if (cut) console.warn(`clean: alignment cut implausible ${(cut.end - cut.start).toFixed(2)}s`);
    cut = loudnessCut(w.x, w.rate, spoken, requested);
    if (!plausible(requested, cut.end - cut.start)) return null;
  }
  return { audio: writeWav(w.x, w.rate, cut.start, cut.end), method: cut.method, seconds: +(cut.end - cut.start).toFixed(2), loss: cut.loss };
}

module.exports = { cleanSpeech, syllables, parseWav };

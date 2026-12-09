// Builds a fixed set of Indigenius AI clips for a partner preview build, so the preview does not
// call Indigenius each time a line plays.
//
//   INDIGENIUS_API_KEY=... ELEVENLABS_API_KEY=... node tools/partner_voices.js <outDir> [--dry] [--batch=6] [--recut]
//   --recut cuts every kept line again from the jobs already made, at no Indigenius cost.
//
// 1. Reuses clips this account already generated (listed by the Indigenius API), at no cost.
// 2. Generates the rest in small batches of lines in the same voice, read as separate sentences.
//    Each Indigenius job ends with a spoken credit, so a batch pays for it once instead of per line.
// 3. Cuts every line out with ElevenLabs forced alignment (the same rules as api/_lib/clean.js),
//    checks its length is plausible for its syllables, and writes <outDir>/audio/<lang>/<id>.mp3
//    and <outDir>/indigenius.json (clip, url, status, provider, voice, method).
// Lines are done in course order, both languages lesson by lesson, so if credits run out the
// earliest lessons are covered. Keys are read from the environment and never printed.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { cleanSpeech, cutFromWords, writeWav, parseWav } = require('../api/_lib/clean');

const OUT = process.argv[2];
const DRY = process.argv.includes('--dry');
const BATCH = Number((process.argv.find((a) => a.startsWith('--batch=')) || '--batch=6').split('=')[1]);
if (!OUT) { console.error('usage: node tools/partner_voices.js <outDir> [--dry] [--batch=6]'); process.exit(1); }
const IKEY = process.env.INDIGENIUS_API_KEY, EKEY = process.env.ELEVENLABS_API_KEY;
if (!IKEY || !EKEY) { console.error('INDIGENIUS_API_KEY and ELEVENLABS_API_KEY are needed'); process.exit(1); }

const ROOT = path.join(__dirname, '..');
const API = 'https://api.indigenius.ai/v1/create-studio/text-to-speech';
const H = { 'X-API-Key': IKEY, 'content-type': 'application/json', accept: 'application/json' };
const VOICES = { ig: { f1: 'Igbo Female', m1: 'Igbo Male' }, yo: { f1: 'Yoruba Female', m1: 'Yoruba Male' } };
const LANG = { ig: ['Igbo', 'ibo'], yo: ['Yoruba', 'yor'] };
const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const letters = (s) => plain(s).replace(/[^a-z]/g, '');
const norm = (s) => String(s || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim(); // keeps tone marks (\p{M})
const safe = (id) => id.replace(/[^a-z0-9_.-]/gi, '_');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The clip index, exactly as /api/tts builds it.
function clipIndex() {
  const file = path.join(ROOT, 'api/_lib/clips.js');
  const Module = require('module');
  const m = new Module(file, module); m.filename = file; m.paths = Module._nodeModulePaths(path.dirname(file));
  m._compile(fs.readFileSync(file, 'utf8').replace('module.exports = {', 'module.exports = { build,'), file);
  return m.exports.build();
}

// Course order: lesson n of Igbo, lesson n of Yoruba, and so on. Then anything not in a lesson.
function ordered(ix) {
  const seen = new Set(), list = [];
  const push = (id) => { if (ix[id] && !seen.has(id)) { seen.add(id); list.push({ id, ...ix[id] }); } };
  const packs = {};
  for (const lang of ['ig', 'yo']) {
    packs[lang] = { course: require(path.join(ROOT, `content/${lang}/course.json`)), convs: require(path.join(ROOT, `content/${lang}/conversations.json`)).conversations };
  }
  const most = Math.max(...Object.values(packs).map((p) => p.course.lessons.length));
  for (let n = 0; n < most; n++) {
    for (const lang of ['ig', 'yo']) {
      const l = packs[lang].course.lessons[n];
      if (!l) continue;
      for (const it of l.items || []) push(`${lang}:i.${it}`);
      for (const a of l.extra || []) if (a.type === 'comprehension') a.lines.forEach((_, k) => push(`${lang}:l.${l.id}.${a.id}.${k}`));
      for (const c of packs[lang].convs) if (c.unlock === l.id) for (const t of c.turns) if (t.who === 'partner') push(`${lang}:c.${c.id}.${t.id}`);
    }
  }
  for (const id of Object.keys(ix)) if (ix[id].lang !== 'en') push(id);
  return list;
}

async function getJson(url, opts) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(url, opts);
    if (r.status === 429) { await sleep(3000 * (i + 1)); continue; }
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok && j.success !== false, status: r.status, j };
  }
  return { ok: false, status: 429, j: {} };
}

async function pastJobs() {
  const all = [];
  for (let p = 1; p < 100; p++) {
    const { j } = await getJson(`${API}?page=${p}&limit=10`, { headers: H });
    const d = j.data || {};
    all.push(...(d.record || []));
    if (!d.hasNextPage) break;
  }
  return all.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

async function download(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'language-app/1.0' } });
  if (!r.ok) throw new Error('download ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}

async function align(wav, text) {
  const form = new FormData();
  form.append('file', new Blob([wav], { type: 'audio/wav' }), 'clip.wav');
  form.append('text', text);
  for (let i = 0; i < 3; i++) {
    const r = await fetch('https://api.elevenlabs.io/v1/forced-alignment', { method: 'POST', headers: { 'xi-api-key': EKEY }, body: form });
    if (r.ok) return ((await r.json()).words || []).filter((w) => letters(w.text || ''));
    if (r.status !== 429) throw new Error('alignment ' + r.status);
    await sleep(3000);
  }
  throw new Error('alignment busy');
}

function syllables(s) {
  const b = plain(s);
  return Math.max(1, (b.match(/[aeiou]/g) || []).length + (b.match(/(^|[^a-z])[mn](?=[^aeiouy]|$)/g) || []).length);
}
const plausible = (t, s) => s >= 0.1 * syllables(t) + 0.08 && s <= 0.45 * syllables(t) + 1.2;
// Lines read one after another in a batch come out faster, especially in Igbo, so the floor is lower.
const plausibleInBatch = (t, s) => s >= 0.085 * syllables(t) + 0.05 && s <= 0.45 * syllables(t) + 1.2;

function toMp3(wavBuf, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = dest + '.wav';
  fs.writeFileSync(tmp, wavBuf);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-ac', '1', '-ar', '24000', '-b:a', '48k', dest]);
  fs.unlinkSync(tmp);
}

const withStop = (t) => (/[.?!]$/.test(t.trim()) ? t.trim() : t.trim() + '.');

(async () => {
  const ix = clipIndex();
  const todo = ordered(ix);
  const manifestFile = path.join(OUT, 'indigenius.json');
  const done = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')).clips : [];
  const have = new Set(done.map((d) => d.clip));
  const save = () => fs.writeFileSync(manifestFile, JSON.stringify({ note: 'Indigenius AI clips for the partner preview. Provisional AI voice, not checked by a native speaker.', made: new Date().toISOString(), clips: done }, null, 1));
  const keep = (c, buf, method, job) => {
    if (have.has(c.id)) return;
    const rel = `audio/${c.lang}/${safe(c.id)}.mp3`;
    toMp3(buf, path.join(OUT, rel));
    const voice = VOICES[c.lang][c.voice] || VOICES[c.lang].f1;
    done.push({ clip: c.id, url: '/' + rel, status: 'provisional', provider: 'indigenius', voice, method, job });
    have.add(c.id);
    // Other lines with the same words in the same voice use the same file.
    for (const o of todo) {
      if (have.has(o.id) || o.lang !== c.lang || (VOICES[o.lang][o.voice] || VOICES[o.lang].f1) !== voice || norm(o.text) !== norm(c.text)) continue;
      done.push({ clip: o.id, url: '/' + rel, status: 'provisional', provider: 'indigenius', voice, method: method + '-shared', job });
      have.add(o.id);
    }
    save();
  };
  fs.mkdirSync(OUT, { recursive: true });
  const jobs0 = await pastJobs();

  // --recut: cut every line again from the jobs already made (free), with the current cut rules.
  if (process.argv.includes('--recut')) {
    const byJob = new Map(jobs0.map((j) => [j.id, j]));
    const used = [...new Set(done.map((d) => d.job).filter(Boolean))];
    done.length = 0; have.clear();
    fs.rmSync(path.join(OUT, 'audio'), { recursive: true, force: true });
    // Jobs that gave kept lines before come first, then every other job, newest first, which can
    // fill a line exactly as written (for example the single-word tone tests).
    const order = [...used, ...jobs0.map((x) => x.id).filter((x) => !used.includes(x))];
    for (const id of order) {
      const j = byJob.get(id);
      if (!j || !j.fileUrl || !j.language) continue;
      const lang = j.language === 'Igbo' ? 'ig' : 'yo', role = /Female/.test(j.voiceId) ? 'f1' : 'm1';
      // Map the job's text back to course lines, longest match first, word by word.
      const roleOf = (x) => (VOICES[lang][x.voice] ? x.voice : 'f1');
      const toks = j.content.trim().split(/\s+/), lines = [];
      for (let k = 0; k < toks.length;) {
        let best = null;
        for (const x of todo) {
          if (x.lang !== lang || roleOf(x) !== role) continue;
          const xt = x.text.trim().split(/\s+/);
          if (xt.length > toks.length - k || !/[.?!]$/.test(toks[k + xt.length - 1])) continue;
          if (!xt.every((wd, m) => norm(wd) === norm(toks[k + m]))) continue;
          if (!best || xt.length > best.n || (xt.length === best.n && have.has(best.x.id) && !have.has(x.id))) best = { x, n: xt.length };
        }
        if (best) { lines.push(best.x); k += best.n; continue; }
        let e = k; while (e < toks.length - 1 && !/[.?!]$/.test(toks[e])) e++;
        const st = toks.slice(k, e + 1).join(' ');
        if (!/indigenius/i.test(st)) lines.push({ text: st.replace(/[.?!]$/, ''), skip: true });
        k = e + 1;
      }
      if (!lines.some((x) => !x.skip && !have.has(x.id))) continue;
      let wav;
      try { wav = await download(j.fileUrl); } catch (e) { console.warn('download failed', id); continue; }
      if (lines.length === 1 && !lines[0].skip) {
        const clean = await cleanSpeech(wav, lines[0].text, j.content, { file: j.fileUrl });
        if (clean) keep(lines[0], clean.audio, 'single-' + clean.method, id); else console.warn('  cut failed', lines[0].id);
        continue;
      }
      const p = parseWav(wav), words = await align(wav, j.content);
      let w = 0, prevEnd = 0;
      for (let k = 0; k < lines.length; k++) {
        const c = lines[k], slice = words.slice(w);
        const cut = cutFromWords(p.x, p.rate, slice, c.text, { reach: k === lines.length - 1 ? 6 : 20, from: prevEnd });
        let got = 0, n = 0; const want = letters(c.text).length;
        while (n < slice.length && got < want) { got += letters(slice[n].text).length; n++; }
        const match = letters(slice.slice(0, n).map((x) => x.text).join('')) === letters(c.text);
        w += n; prevEnd = cut ? cut.end : slice[n - 1] ? +slice[n - 1].end : prevEnd;
        if (c.skip) continue;
        const secs = cut ? cut.end - cut.start : 0;
        if (!cut || !match || !plausibleInBatch(c.text, secs)) { console.warn(`  cut failed ${c.id} (${c.text}) match=${match} secs=${secs.toFixed(2)}`); continue; }
        keep(c, writeWav(p.x, p.rate, cut.start, cut.end), 'batch-alignment', id);
      }
    }
    console.log(`recut: kept ${done.length} of ${todo.length} Igbo and Yoruba lines`);
    return;
  }

  // 1. Reuse past single-line jobs.
  const jobs = jobs0;
  let reused = 0;
  for (const c of todo) {
    if (have.has(c.id)) continue;
    const voice = VOICES[c.lang][c.voice] || VOICES[c.lang].f1, t = norm(c.text);
    const j = jobs.find((x) => x.voiceId === voice && (norm(x.content) === t || norm(x.content).startsWith(t + ' ')));
    if (!j) continue;
    if (DRY) { reused++; continue; }
    try {
      const clean = await cleanSpeech(await download(j.fileUrl), c.text, j.content, { file: j.fileUrl });
      if (clean) { keep(c, clean.audio, 'reused-' + clean.method, j.id); reused++; }
    } catch (e) { console.warn('reuse failed', c.id, e.message); }
  }
  console.log(`reused ${reused} past clips`);

  // 2. Batches of the remaining lines, grouped by language and voice, in course order.
  const rest = todo.filter((c) => !have.has(c.id));
  const batches = [];
  const open = {};
  for (const c of rest) {
    const k = c.lang + c.voice;
    if (!open[k] || open[k].length >= BATCH) { open[k] = []; batches.push(open[k]); }
    open[k].push(c);
  }
  console.log(`${rest.length} lines left in ${batches.length} batches`);
  if (DRY) { batches.forEach((b, i) => console.log(i, b[0].lang, b[0].voice, b.map((c) => c.text).join(' | '))); return; }

  let failedInARow = 0;
  for (const b of batches) {
    const { lang, voice: role } = b[0];
    const voice = VOICES[lang][role] || VOICES[lang].f1, [language, languageCode] = LANG[lang];
    const content = b.map((c) => withStop(c.text)).join(' ');
    // A batch made on an earlier run is reused rather than paid for twice.
    const prev = jobs.find((x) => x.voiceId === voice && norm(x.content).startsWith(norm(content) + ' '));
    const made = prev ? { ok: true, j: { data: { id: prev.id } } } : await getJson(API, { method: 'POST', headers: H, body: JSON.stringify({ content, speed: 1, voiceId: voice, voiceName: voice, voiceGender: /Female/.test(voice) ? 'female' : 'male', provider: 'indigenius_voice_native', languageCode, language }) });
    if (!made.ok) {
      console.warn(`batch refused ${made.status}: ${JSON.stringify(made.j).slice(0, 200)}`);
      if (++failedInARow >= 2) { console.warn('stopping: Indigenius refused two batches in a row (likely out of credits)'); break; }
      continue;
    }
    failedInARow = 0;
    const det = (await getJson(`${API}/${made.j.data.id}`, { headers: H })).j.data;
    const bills = [].concat(det.billingHistories || []);
    const cost = prev ? 0 : bills.reduce((s, x) => s + (x.cost || 0), 0);
    const wav = await download(det.fileUrl);
    const p = parseWav(wav);
    const words = await align(wav, det.content);
    let w = 0, prevEnd = 0;
    for (const c of b) {
      const slice = words.slice(w);
      const last = c === b[b.length - 1];
      const cut = cutFromWords(p.x, p.rate, slice, c.text, { reach: last ? 6 : 20, from: prevEnd });
      // Find how many aligned words belong to this line, the same way cutFromWords does.
      let got = 0, n = 0; const want = letters(c.text).length;
      while (n < slice.length && got < want) { got += letters(slice[n].text).length; n++; }
      const match = letters(slice.slice(0, n).map((x) => x.text).join('')) === letters(c.text);
      w += n;
      const secs = cut ? cut.end - cut.start : 0;
      // The next line may not start before this one ends, or before this line's last aligned word.
      prevEnd = cut ? cut.end : slice[n - 1] ? +slice[n - 1].end : prevEnd;
      if (!cut || !match || !plausibleInBatch(c.text, secs)) { console.warn(`  cut failed ${c.id} (${c.text}) match=${match} secs=${secs.toFixed(2)}`); continue; }
      keep(c, writeWav(p.x, p.rate, cut.start, cut.end), 'batch-alignment', made.j.data.id);
    }
    console.log(`batch ${lang} ${role} ${b.length} lines, ${bills[0] ? (+bills[0].duration).toFixed(1) : '?'}s, ${cost.toFixed(0)} credits, total kept ${done.length}`);
  }
  console.log(`kept ${done.length} of ${todo.length} Igbo and Yoruba lines`);
})();

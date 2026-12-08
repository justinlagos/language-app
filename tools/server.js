// Local test server: static files + the real /api functions.
// MOCK_VOICE=1 answers /api/tts with a synthetic voiced tone (labelled provisional) so
// playback, turn-taking and pitch display can be tested without a provider key.
const http = require('http'), fs = require('fs'), path = require('path'), url = require('url');
const ROOT = process.argv[2];
const PORT = +process.argv[3] || 8790;
const MOCK = process.env.MOCK_VOICE === '1';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png' };

function wav(tones, dur = 0.7) {
  const sr = 22050, n = Math.floor(sr * dur), data = Buffer.alloc(n * 2);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const k = i / n, seg = Math.min(tones.length - 1, Math.floor(k * tones.length));
    const f = tones[seg] === 'H' ? 220 : tones[seg] === 'M' ? 190 : 165, env = Math.min(1, i / 600, (n - i) / 900) * (k % (1 / tones.length) < 0.06 ? 0.2 : 1);
    ph += (2 * Math.PI * f) / sr;
    const s = (Math.sin(ph) * 0.5 + Math.sin(2 * ph) * 0.25 + Math.sin(3 * ph) * 0.12) * env * 0.6;
    data.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(s * 32767))), i * 2);
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

function shim(res) {
  return Object.assign(res, {
    status(c) { res.statusCode = c; return res; },
    json(o) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); return res; },
    send(b) { res.end(b); return res; }
  });
}

http.createServer(async (req, res) => {
  const u = url.parse(req.url, true);
  try {
    if (u.pathname === '/api/tts' && MOCK) {
      const clips = require(path.join(ROOT, 'api/_lib/clips.js'));
      const c = clips.getClip(String(u.query.id || ''));
      if (!c) { res.statusCode = 404; return res.end('{"error":"unknown_clip"}'); }
      const m = /^(ig|yo):i\.([^.]+)$/.exec(u.query.id);
      const items = m ? require(path.join(ROOT, `content/${m[1]}/items.json`)).items : [];
      const it = m && items.find((x) => x.id === m[2]);
      const tones = it && it.tones ? it.tones : ['L', 'H', 'L'];
      res.writeHead(200, { 'Content-Type': 'audio/wav', 'X-Audio-Status': 'provisional', 'X-Audio-Provider': 'mock', 'X-Audio-Fallback-Voice': '0' });
      return res.end(wav(tones, Math.min(1.6, 0.35 + c.text.length * 0.03)));
    }
    if (u.pathname === '/api/capabilities' && MOCK) {
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify({ clips: 0, providers: [
        { id: 'mock', label: 'Test tone generator', role: 'local testing only', configured: true, status: 'active', capabilities: { tts: { languages: ['ig', 'yo', 'en'], status: 'provisional' }, stt: null } },
        { id: 'indigenius', label: 'Indigenius AI', role: 'intended production partner', configured: false, status: 'pending partnership: no API access yet', capabilities: { tts: null, stt: null } }] }));
    }
    if (u.pathname.startsWith('/api/')) {
      const f = path.join(ROOT, u.pathname + '.js');
      if (!fs.existsSync(f)) { res.statusCode = 404; return res.end('not found'); }
      delete require.cache[f];
      req.query = u.query;
      return await require(f)(req, shim(res));
    }
    let p = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!path.extname(p)) { const d = path.join(p, 'index.html'); p = fs.existsSync(d) ? d : path.join(ROOT, 'index.html'); }
    if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.statusCode = 404; return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
    fs.createReadStream(p).pipe(res);
  } catch (e) { res.statusCode = 500; res.end(String(e.stack || e)); }
}).listen(PORT, () => console.log('ready', PORT, MOCK ? 'mock voice' : 'no voice'));

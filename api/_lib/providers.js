// Server-side speech providers. Each adapter declares what it can really do.
// The app never calls a provider directly; it asks for a clip id and gets audio
// plus a status label (provisional, native verified, production approved).

// Neutral voice roles mapped to provider voices. Override with ELEVENLABS_VOICE_MAP
// (JSON) without touching code. These are ElevenLabs library voices described as
// Nigerian English speakers; how they render Igbo has not been verified.
const ELEVENLABS_DEFAULT_VOICES = {
  f1: 'd1KWwYqv9dirTwU7JEaC', // Igbo lines, female voice
  m1: 'ideEOMYLgcyF9rr94ycz', // Igbo lines, male voice
  en: 'oMOr93P0PMQVUWoMChOG'  // spoken English instructions
};
// Stock voices every ElevenLabs plan can use through the API, one per role. Used only when a
// library voice is refused (free plans cannot use library voices through the API).
const ELEVENLABS_STOCK_VOICES = { f1: 'EXAVITQu4vr4xnSDxMaL', m1: 'JBFqnCBsd6RMkjVDRZzb', en: 'EXAVITQu4vr4xnSDxMaL' };
const ELEVENLABS_LAST_RESORT = 'EXAVITQu4vr4xnSDxMaL';
// Voices refused for plan reasons in this instance, so each request does not retry them.
const refused = new Set();

function parseMap(name, base) {
  try { return Object.assign({}, base, JSON.parse(process.env[name] || '{}')); } catch (e) { return base; }
}
const elevenVoices = () => parseMap('ELEVENLABS_VOICE_MAP', ELEVENLABS_DEFAULT_VOICES);
const stockVoices = () => parseMap('ELEVENLABS_STOCK_MAP', ELEVENLABS_STOCK_VOICES);

const elevenlabs = {
  id: 'elevenlabs',
  label: 'ElevenLabs',
  role: 'development',
  configured: () => !!process.env.ELEVENLABS_API_KEY,
  capabilities: () => ({
    tts: process.env.ELEVENLABS_API_KEY ? { languages: ['ig', 'yo', 'en'], status: 'provisional' } : null,
    // ElevenLabs offers speech-to-text, but it is not wired in: children's voice data is never
    // sent off the device, and Igbo recognition accuracy is too low to judge a learner.
    stt: null
  }),
  async synthesize(clip) {
    const key = process.env.ELEVENLABS_API_KEY;
    if (!key) return { ok: false, error: 'not_configured' };
    const preferred = elevenVoices()[clip.voice] || elevenVoices().f1;
    const stock = stockVoices()[clip.voice] || ELEVENLABS_LAST_RESORT;
    const voiceIds = [...new Set([preferred, stock, ELEVENLABS_LAST_RESORT])].filter((v) => !refused.has(v));
    const models = [process.env.ELEVENLABS_MODEL, 'eleven_v3', 'eleven_multilingual_v2'].filter(Boolean);
    let last = '';
    let noLangCode = false;
    for (const voiceId of voiceIds) {
      for (let mi = 0; mi < models.length; mi++) {
        const model = models[mi];
        try {
          const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
            method: 'POST',
            headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
            // Eleven v3 lists Yoruba, so the language is stated for Yoruba lines. Igbo is not listed.
            body: JSON.stringify(Object.assign({ text: clip.text, model_id: model }, clip.lang === 'yo' && model === 'eleven_v3' && !noLangCode ? { language_code: 'yo' } : {}))
          });
          if (r.ok) {
            const stand = voiceId !== preferred;
            console.info(`elevenlabs ok voice=${voiceId} model=${model} standIn=${stand}`);
            return { ok: true, audio: Buffer.from(await r.arrayBuffer()), model, voiceId, fallbackVoice: stand };
          }
          last = `${r.status} ${(await r.text()).slice(0, 300)}`;
          // Logged without the key, so refusals can be diagnosed.
          console.warn(`elevenlabs refused voice=${voiceId} model=${model}: ${last}`);
          if (r.status === 401) return { ok: false, error: /unusual_activity|Free Tier/i.test(last) ? 'provider_restricted' : 'bad_key', detail: last };
          if (r.status === 429) { await new Promise((w) => setTimeout(w, 1200)); continue; }
          if (r.status === 400 && /language/i.test(last) && !noLangCode) { noLangCode = true; mi--; continue; }
          if (r.status === 402 || /paid_plan_required/.test(last)) { refused.add(voiceId); break; }
        } catch (e) { last = String(e).slice(0, 200); }
      }
    }
    return { ok: false, error: /concurrent_limit|rate_limit/.test(last) ? 'busy' : 'provider_failed', detail: last };
  }
};

// Indigenius AI (https://docs.indigenius.ai). Native Igbo and Yoruba voices through Create Studio.
// Off unless INDIGENIUS_API_KEY is set and INDIGENIUS_TTS is "on" (first choice for Igbo and Yoruba)
// or "test" (only when a request asks for it with &p=indigenius). Switched on 8 Dec 2026 for internal
// testing, before any learners. Most clips currently end with a spoken line crediting Indigenius AI;
// when that is removed, raise CONTENT_VERSION in src/speech/voice.js so cached clips are replaced.
// Indigenius clips start with up to 3 seconds of silence. Cut it to 80 ms before the first sound.
// 16-bit PCM WAV only; anything else is returned unchanged.
function trimLeadingSilence(buf) {
  try {
    if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return buf;
    let p = 12, fmt = null, off = -1, len = 0;
    while (p + 8 <= buf.length) {
      const id = buf.toString('ascii', p, p + 4), size = buf.readUInt32LE(p + 4);
      if (id === 'fmt ') fmt = { ch: buf.readUInt16LE(p + 10), rate: buf.readUInt32LE(p + 12), bits: buf.readUInt16LE(p + 22) };
      if (id === 'data') { off = p + 8; len = Math.min(size, buf.length - off); break; }
      p += 8 + size + (size % 2);
    }
    if (!fmt || fmt.bits !== 16 || off < 0) return buf;
    const frame = 2 * fmt.ch, n = Math.floor(len / frame);
    let first = 0;
    for (let i = 0; i < n; i++) if (Math.abs(buf.readInt16LE(off + i * frame)) > 700) { first = i; break; }
    const start = Math.max(0, first - Math.round(fmt.rate * 0.08));
    if (start < fmt.rate * 0.15) return buf;
    const body = buf.subarray(off + start * frame, off + n * frame);
    const h = Buffer.alloc(44);
    h.write('RIFF', 0); h.writeUInt32LE(36 + body.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
    h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(fmt.ch, 22); h.writeUInt32LE(fmt.rate, 24);
    h.writeUInt32LE(fmt.rate * frame, 28); h.writeUInt16LE(frame, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(body.length, 40);
    return Buffer.concat([h, body]);
  } catch (e) { return buf; }
}

const INDIGENIUS_VOICES = { ig: { f1: 'Igbo Female', m1: 'Igbo Male' }, yo: { f1: 'Yoruba Female', m1: 'Yoruba Male' } };
const INDIGENIUS_LANG = { ig: ['Igbo', 'ibo'], yo: ['Yoruba', 'yor'] };
const indigeniusMode = () => (process.env.INDIGENIUS_API_KEY ? (process.env.INDIGENIUS_TTS || 'off') : 'off');
const indigenius = {
  id: 'indigenius',
  label: 'Indigenius AI',
  role: 'intended production partner',
  configured: () => indigeniusMode() === 'on',
  testable: () => indigeniusMode() === 'test' || indigeniusMode() === 'on',
  capabilities: () => ({ tts: indigeniusMode() !== 'off' ? { languages: ['ig', 'yo'], status: 'provisional' } : null, stt: null }),
  get status() {
    const m = indigeniusMode();
    return m === 'on' ? 'active' : m === 'test' ? 'connected for testing, not used in lessons yet' : 'API access received, not switched on';
  },
  async synthesize(clip) {
    const key = process.env.INDIGENIUS_API_KEY;
    if (!key || !INDIGENIUS_LANG[clip.lang]) return { ok: false, error: 'not_available' };
    const [language, languageCode] = INDIGENIUS_LANG[clip.lang];
    const voice = INDIGENIUS_VOICES[clip.lang][clip.voice] || INDIGENIUS_VOICES[clip.lang].f1;
    const api = 'https://api.indigenius.ai/v1/create-studio/text-to-speech';
    const headers = { 'X-API-Key': key, 'content-type': 'application/json', accept: 'application/json' };
    try {
      const r = await fetch(api, { method: 'POST', headers, body: JSON.stringify({ content: clip.text, speed: 1, voiceId: voice, voiceName: voice, voiceGender: /Female/.test(voice) ? 'female' : 'male', provider: 'indigenius_voice_native', languageCode, language }) });
      const made = await r.json().catch(() => ({}));
      if (!r.ok || !made.success) { console.warn(`indigenius refused ${r.status}`); return { ok: false, error: r.status === 429 ? 'busy' : r.status === 401 ? 'bad_key' : 'provider_failed' }; }
      const d = await (await fetch(`${api}/${made.data.id}`, { headers })).json();
      const file = d && d.data && d.data.fileUrl;
      if (!file) return { ok: false, error: 'provider_failed' };
      const a = await fetch(file, { headers: { 'user-agent': 'language-app/1.0' } });
      if (!a.ok) return { ok: false, error: 'provider_failed' };
      return { ok: true, audio: trimLeadingSilence(Buffer.from(await a.arrayBuffer())), mime: 'audio/wav', model: 'indigenius_voice_native', voiceId: voice, fallbackVoice: false, cache: 'week' };
    } catch (e) { return { ok: false, error: 'provider_failed' }; }
  }
};

// Order matters: Indigenius is first for Igbo and Yoruba once switched on.
module.exports = { providers: [indigenius, elevenlabs], elevenlabs, indigenius, trimLeadingSilence };

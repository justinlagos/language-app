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

// Registered so the app knows it exists. No endpoints, models or capabilities are
// assumed: they are added when access and documentation are provided.
const indigenius = {
  id: 'indigenius',
  label: 'Indigenius AI',
  role: 'intended production partner',
  configured: () => false,
  capabilities: () => ({ tts: null, stt: null }),
  status: 'pending partnership: no API access yet',
  async synthesize() { return { ok: false, error: 'not_available' }; }
};

module.exports = { providers: [elevenlabs, indigenius], elevenlabs, indigenius };

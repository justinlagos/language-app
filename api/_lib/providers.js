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
const ELEVENLABS_FALLBACK_VOICE = 'EXAVITQu4vr4xnSDxMaL'; // stock voice, used only if a library voice is refused

function elevenVoices() {
  try { return Object.assign({}, ELEVENLABS_DEFAULT_VOICES, JSON.parse(process.env.ELEVENLABS_VOICE_MAP || '{}')); }
  catch (e) { return ELEVENLABS_DEFAULT_VOICES; }
}

const elevenlabs = {
  id: 'elevenlabs',
  label: 'ElevenLabs',
  role: 'development',
  configured: () => !!process.env.ELEVENLABS_API_KEY,
  capabilities: () => ({
    tts: process.env.ELEVENLABS_API_KEY ? { languages: ['ig', 'en'], status: 'provisional' } : null,
    // ElevenLabs offers speech-to-text, but it is not wired in: children's voice data is never
    // sent off the device, and Igbo recognition accuracy is too low to judge a learner.
    stt: null
  }),
  async synthesize(clip) {
    const key = process.env.ELEVENLABS_API_KEY;
    if (!key) return { ok: false, error: 'not_configured' };
    const voices = elevenVoices();
    const voiceIds = [voices[clip.voice] || voices.f1, ELEVENLABS_FALLBACK_VOICE];
    const models = [process.env.ELEVENLABS_MODEL, 'eleven_v3', 'eleven_multilingual_v2'].filter(Boolean);
    let last = '';
    for (const voiceId of voiceIds) {
      for (const model of models) {
        try {
          const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
            method: 'POST',
            headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
            body: JSON.stringify({ text: clip.text, model_id: model })
          });
          if (r.ok) {
            return { ok: true, audio: Buffer.from(await r.arrayBuffer()), model, voiceId, fallbackVoice: voiceId === ELEVENLABS_FALLBACK_VOICE };
          }
          last = `${r.status} ${(await r.text()).slice(0, 300)}`;
          // Logged without the key, so refusals (for example a plan limit on library voices) can be diagnosed.
          console.warn(`elevenlabs refused voice=${voiceId} model=${model}: ${last}`);
          if (r.status === 401) return { ok: false, error: 'bad_key', detail: last };
        } catch (e) { last = String(e).slice(0, 200); }
      }
    }
    return { ok: false, error: 'provider_failed', detail: last };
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

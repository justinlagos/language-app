// Text-to-speech for approved clip ids only.
// GET /api/tts?id=<clip id>&v=<content version>
const { getClip } = require('./_lib/clips');
const { providers } = require('./_lib/providers');
const TEST_MODELS = { v4: 'eleven_v4' };

module.exports = async (req, res) => {
  const id = String((req.query && req.query.id) || '');
  const clip = getClip(id);
  if (!clip) return res.status(404).json({ error: 'unknown_clip' });
  // ?p=indigenius asks for one provider, for side-by-side tests. Only providers open to testing honour it.
  const want = String((req.query && req.query.p) || '');
  const list = want ? providers.filter((p) => p.id === want && (p.testable ? p.testable() : p.configured())) : providers.filter((p) => p.configured());
  // &m=v4 with &p=elevenlabs asks for one named ElevenLabs model, for the listening test. Fixed list only.
  const model = want === 'elevenlabs' ? TEST_MODELS[String((req.query && req.query.m) || '')] : undefined;
  if (req.query && req.query.m && !model) return res.status(400).json({ error: 'unknown_model' });
  for (const p of list) {
    const caps = p.capabilities();
    if (!caps.tts || !caps.tts.languages.includes(clip.lang)) continue;
    const out = await p.synthesize(model ? Object.assign({}, clip, { model }) : clip);
    if (out.ok) {
      res.setHeader('Content-Type', out.mime || 'audio/mpeg');
      res.setHeader('X-Audio-Status', caps.tts.status);
      res.setHeader('X-Audio-Provider', p.id);
      res.setHeader('X-Audio-Fallback-Voice', out.fallbackVoice ? '1' : '0');
      res.setHeader('X-Audio-Model', out.model || '');
      if (out.clean) res.setHeader('X-Audio-Clean', out.clean);
      if (out.langCode) res.setHeader('X-Audio-Lang-Code', out.langCode);
      res.setHeader('Access-Control-Expose-Headers', 'X-Audio-Status, X-Audio-Provider, X-Audio-Fallback-Voice, X-Audio-Model, X-Audio-Clean, X-Audio-Lang-Code');
      // Stand-in voices are cached briefly, so the intended voice takes over once the plan allows it.
      // Indigenius clips are cached for a week: each generation costs credits, and the clips will change.
      res.setHeader('Cache-Control', out.fallbackVoice ? 'public, max-age=3600, s-maxage=21600' : out.cache === 'week' ? 'public, max-age=86400, s-maxage=604800' : 'public, max-age=86400, s-maxage=31536000, immutable');
      return res.status(200).send(out.audio);
    }
    // Failed: try the next provider (for example when Indigenius credits run out), unless one was asked for.
    console.warn(`tts ${p.id} failed for ${id}: ${out.error}`);
    if (!want && p !== list[list.length - 1]) continue;
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: out.error, provider: p.id });
  }
  res.setHeader('Cache-Control', 'no-store');
  return res.status(503).json({ error: 'no_provider' });
};

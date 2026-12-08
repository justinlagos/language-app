# Indigenius AI integration package

For the conversation with Indigenius AI. Covers Igbo and Yoruba. Revised for Product Elevation V4, 8 Dec 2026. Nothing below assumes an endpoint, model or capability that Indigenius has not confirmed. The app already has a registered Indigenius adapter that reports "pending partnership: no API access yet".

## 1. How the app talks to any voice provider

Screens never call a provider. They ask for a clip by id that carries the language (for example `ig:i.adi_m_mma_daalu`, `yo:i.bawo_ni`, or `yo:c.meeting-someone.p3` for a conversation line). The server looks the id up in an allow-list built from the approved content files, so only approved text can be voiced. It then asks the active provider adapter and returns audio with three headers: status (provisional, native, production), provider, and whether a stand-in voice was used.

Each adapter declares its capabilities. The app shows or hides features from those declarations alone.

| Capability | Contract | Today |
| --- | --- | --- |
| Text to speech | `synthesize({ text, lang, voice }) → audio + status` | ElevenLabs eleven_v3 (development stand-in, provisional). Yoruba sent with `language_code: yo` |
| Speech to text | `transcribe(audio, lang) → { text, confidence, words[] }` | Not wired. No provider is trusted for learner Igbo or Yoruba. |
| Streaming speech | `open(lang) → partial transcripts` | Not wired |
| Pronunciation assessment | `assess(audio, reference) → per-syllable findings with confidence` | Not wired. The app shows pitch lines only and never a score. |
| Voice activity detection | on device | Working |
| Playback with slow speed | on device, pitch preserved | Working |
| Turn-taking | conversation engine in the app | Working (fixed scripts) |

Voice roles are internal and neutral: `f1` and `m1` per language, `en` for spoken English instructions to young children. Each provider maps roles to its own voice ids in one server file, so content never holds a provider's voice id and a provider can be swapped without touching content.

## 2. What Indigenius would plug into

1. **Igbo and Yoruba text to speech** for every clip id, replacing the ElevenLabs stand-in. Output would be labelled provisional until native reviewers approve it, then production.
2. **Igbo and Yoruba speech recognition** for adults' answers in conversations and speaking drills. The app already has the place for it: today the learner tells the app what they said; with recognition, the app would suggest it and the learner confirms.
3. **Pronunciation and tone assessment**, only if validated. The interface already reserves a slot per syllable for findings.
4. **Open conversation** (later): a model that can hold a level-appropriate Igbo or Yoruba conversation. Only for adults and teens, and only after review of its Igbo.

## 3. Requirements we would ask Indigenius to meet

- Standard Igbo (Igbo Izugbe) and Standard Yoruba at minimum; named dialect support stated per model.
- Correct rendering of dotted letters (ị ọ ụ ṅ; ẹ ọ ṣ) and tone: Igbo high, low and downstep; Yoruba high, mid and low, including text with and without tone marks.
- Speech rates suitable for learners; slow speech generated or time-stretched without pitch change.
- For recognition: word-level timestamps and confidence; accuracy figures on non-native and heritage-learner speech, not only native speech.
- Data: audio sent for recognition is not stored or used for training without consent; no children's audio is ever sent (children's speech stays on the device in this product).
- Commercial: per-character or per-minute pricing, caching rights for generated audio, uptime and latency targets.

## 4. Evaluation plan before any switch

1. **TTS listening test.** 120 clips from the course, rated blind by at least three native speakers for intelligibility, tone accuracy and naturalness (1 to 5), against the ElevenLabs stand-in and native recordings.
2. **Tone set check.** The Igbo akwa set (cry, cloth, egg, bed), the Yoruba ọkọ set (husband, vehicle, hoe) and igba set, and 20 further minimal pairs per language must be distinguishable by native listeners at 95% or better.
3. **Recognition test.** 300 learner recordings across beginner, heritage and native speakers; word error rate reported per group; false "correct" rate below an agreed threshold before any feedback is shown to learners.
4. **Latency.** Time to first audio under 800ms for cached clips and under 2s for uncached.
5. **Sign-off.** Native reviewers approve before status moves from provisional to production.

## 5. Open questions for Indigenius

1. Which capabilities exist today, and which are planned: TTS, STT, streaming, pronunciation assessment, conversation?
2. Which dialects, and how is tone handled in input text (marked, unmarked, both)?
3. What voices are available, and can voices be commissioned from consenting native speakers?
4. Accuracy figures for recognition on learner speech?
5. Data handling: retention, training use, region of processing?
6. Licensing of generated audio: can it be cached and served to all learners?
7. Pricing, rate limits, uptime commitments?
8. Documentation, sandbox keys and a technical contact?

## 6. What happens on our side when access arrives

Add the adapter's real endpoints and declared capabilities in `api/_lib/providers.js`, map the voice roles, set the key as an encrypted environment variable, run the evaluation above, then change the provider order. No screen changes are needed for text to speech; recognition adds one step to the speaking and conversation flows that is already designed.


## 7. Product requirements from Product Elevation V4

These hold whichever provider is used, and are what Indigenius would integrate into:

1. **Provider-independent interfaces.** Screens ask for capabilities (`tts`, `stt`, `streaming`, `assessment`, `conversation`), never for a provider. Each adapter declares what it can do per language; the interface shows a feature only when an adapter declares it.
2. **Internal voice ids.** Content and progress use internal roles (`f1`, `m1`, `en`). Provider voice ids live only in the server mapping.
3. **Status travels with every clip.** `provisional` (generated, not reviewed), `native` (recorded or approved by a native speaker), `production`. The interface never presents provisional audio as native-approved; the status page states which voice is in use.
4. **Children's audio stays on the device.** Recordings by children are never uploaded or sent to any provider. Adults' audio would be sent for recognition only with consent and only to a provider that does not retain or train on it.
5. **Keys stay server-side** as encrypted environment variables.
6. **Speak states the integration must support**: playing, listening, recording, processing, interrupted, silence detected, permission denied, network error with retry, completed. Recognition would add one state, "Checking what you said", between processing and the result, and must return confidence so the app can fall back to the learner confirming what they said.
7. **No fabricated scores.** Pronunciation feedback appears only from a method validated on learner speech, with its confidence shown.

## 8. First API test (8 Dec 2026)

Done with a developer key on the free 5,000 credits. About 1,500 credits used. Listening page with both voices side by side: "Indigenius voice test" artifact.

- **API**: `https://api.indigenius.ai/v1`, `X-API-Key` header. Text to speech is `POST /create-studio/text-to-speech` with `content`, `speed`, `voiceId`, `voiceName`, `voiceGender`, `provider: indigenius_voice_native`, `languageCode` (`yor`, `ibo`), `language` (`Yoruba`, `Igbo`). The call returns when the audio is ready (median 2.0 s, up to 3.7 s); `GET .../text-to-speech/{id}` gives `fileUrl`, a public WAV.
- **Voices**: native Igbo Female, Igbo Male, Yoruba Female, Yoruba Male (marked pro). The "premium" list reuses ElevenLabs stock voice ids.
- **Spoken credit**: 14 of 16 clips end with a sentence crediting Indigenius AI in the same language, worded differently each time and billed. Must be switched off for this product.
- **Audio**: 16 kHz mono WAV; median 1.6 s of silence before speech (up to 3.1 s). Cost about 6.7 credits per second of audio.
- **Speech to text**: `POST /create-studio/speech-to-text` (multipart, `language`, `file`) returns text with segment times. Close on short sentences; single tone words collapse (all four akwa words heard as "Aqua", the ọkọ set as "Oko" or "Okay"); tone marks inconsistent.
- **Data**: audio uploaded for transcription stays at a public URL, and remains after the job is deleted. No learner audio is sent until this changes.
- **Tones**: an automatic pitch check was inconclusive; native listeners must judge the ọkọ and akwa sets.

In the app: `api/_lib/providers.js` has a working Indigenius adapter, off by default. `INDIGENIUS_API_KEY` plus `INDIGENIUS_TTS=test` lets `/api/tts?id=...&p=indigenius` serve their voice for side-by-side checks; `INDIGENIUS_TTS=on` makes it the first choice for Igbo and Yoruba. **Switched on 8 Dec 2026, 20:00, for internal testing before any learners, then set back to `test` at 21:15 when all speech moved to ElevenLabs Eleven v4**: the key is a sensitive Vercel variable, Igbo and Yoruba clips come from the native voices with leading silence trimmed, English instructions stay on ElevenLabs, and any Indigenius failure (for example no credits left) falls back to ElevenLabs. Clips are cached for a week; when the spoken credit is removed, raise `CONTENT_VERSION` in `src/speech/voice.js` to replace them.

Asks for Yinka, from this test: remove the spoken credit for this account; trim leading silence; 24 or 44.1 kHz output; private storage for uploads with real deletion; Igbo tonal model timeline; pricing for cached, reused clips.

### Clean-up layer (8 Dec 2026, 20:20)

`api/_lib/clean.js` keeps only the words the app asked for. Indigenius returns the full text it spoke (requested text plus its credit). The layer aligns that text to the audio with ElevenLabs forced alignment, cuts at the pause after the last requested word (Yoruba) or at the end of that word when the speech runs straight on (Igbo), cuts the leading silence back to the first sound, and fades the edges. If alignment is unavailable it estimates the boundary from syllable counts and loudness. A clip whose kept length is implausible for its syllables is refused, and ElevenLabs serves that clip instead. Responses carry `X-Audio-Clean: alignment | loudness | trim`.

Checked with Indigenius speech-to-text on cleaned clips: no credit words remain in any of 15 cleaned clips; "Ṣé dáadáa ni?", "Ẹ káàbọ̀" and "Ndewo" came back word for word. Single tone words are still misheard by their speech-to-text, so native listeners must judge those. This is a workaround: the credit should still be switched off by Indigenius, which also saves the credits spent on it.

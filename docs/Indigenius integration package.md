# Indigenius AI integration package

For the conversation with Indigenius AI. Nothing below assumes an endpoint, model or capability that Indigenius has not confirmed. The app already has a registered Indigenius adapter that reports "pending partnership: no API access yet".

## 1. How the app talks to any voice provider

Screens never call a provider. They ask for a clip by id (for example `i.adi_m_mma_daalu`, or `c.meeting-someone.p3` for a conversation line). The server looks the id up in an allow-list built from the approved content files, so only approved text can be voiced. It then asks the active provider adapter and returns audio with three headers: status (provisional, native, production), provider, and whether a stand-in voice was used.

Each adapter declares its capabilities. The app shows or hides features from those declarations alone.

| Capability | Contract | Today |
| --- | --- | --- |
| Text to speech | `synthesize({ text, lang, voice }) → audio + status` | ElevenLabs (development stand-in, provisional) |
| Speech to text | `transcribe(audio, lang) → { text, confidence, words[] }` | Not wired. No provider is trusted for learner Igbo. |
| Streaming speech | `open(lang) → partial transcripts` | Not wired |
| Pronunciation assessment | `assess(audio, reference) → per-syllable findings with confidence` | Not wired. The app shows pitch lines only and never a score. |
| Voice activity detection | on device | Working |
| Playback with slow speed | on device, pitch preserved | Working |
| Turn-taking | conversation engine in the app | Working (fixed scripts) |

Voice roles are neutral: `f1` and `m1` for Igbo, `en` for spoken English instructions to young children. Each provider maps roles to its own voices in one server file.

## 2. What Indigenius would plug into

1. **Igbo text to speech** for every clip id, replacing the ElevenLabs stand-in. Output would be labelled provisional until native reviewers approve it, then production.
2. **Igbo speech recognition** for adults' answers in conversations and speaking drills. The app already has the place for it: today the learner tells the app what they said; with recognition, the app would suggest it and the learner confirms.
3. **Pronunciation and tone assessment**, only if validated. The interface already reserves a slot per syllable for findings.
4. **Open conversation** (later): a model that can hold a level-appropriate Igbo conversation. Only for adults and teens, and only after review of its Igbo.

## 3. Requirements we would ask Indigenius to meet

- Standard Igbo (Igbo Izugbe) at minimum; named dialect support stated per model.
- Correct rendering of dotted vowels and tone, including high, low and downstep.
- Speech rates suitable for learners; slow speech generated or time-stretched without pitch change.
- For recognition: word-level timestamps and confidence; accuracy figures on non-native and heritage-learner speech, not only native speech.
- Data: audio sent for recognition is not stored or used for training without consent; no children's audio is ever sent (children's speech stays on the device in this product).
- Commercial: per-character or per-minute pricing, caching rights for generated audio, uptime and latency targets.

## 4. Evaluation plan before any switch

1. **TTS listening test.** 120 clips from the course, rated blind by at least three native speakers for intelligibility, tone accuracy and naturalness (1 to 5), against the ElevenLabs stand-in and native recordings.
2. **Tone set check.** The akwa set (cry, cloth, egg, bed) and 20 further minimal pairs must be distinguishable by native listeners at 95% or better.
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

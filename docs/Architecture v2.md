# Nnọọ: product and learning architecture (v2)

Supersedes the character-led direction and the Gate 1 story architecture. Working name: nnọọ.

## 1. Audit decisions

| Keep | Why |
| --- | --- |
| Speech layer: provider adapters, allow-listed `/api/tts`, `/api/capabilities`, playback with pitch-preserving slow speed, on-device recording and voice detection, pitch contour | Provider independent already. Nothing in it depends on characters. |
| Local data repository, hash router, test clock (day offset) | Work as designed. Repository interface lets a server store replace it later. |
| Content status model (draft, reviewed, approved) and audio status model (provisional, native, production) | Required by the brief. |

| Remove | Why |
| --- | --- |
| Characters, portraits, illustrated veranda, scene engine | Conflict with the new direction. |
| Stories, story engine, story-based onboarding and home | A scenario is lesson content, not the product architecture. |
| Character voice roles (grandma, cousin and so on) | Replaced by neutral voice roles. |

## 2. Information architecture

Primary navigation (bottom bar on phone and tablet, sidebar on desktop):

1. **Today**: the personal plan. Answers: what to do now, where I stopped, what is due, what I am working towards.
2. **Learn**: the curriculum. Levels, units, lessons, objectives, prerequisites.
3. **Speak**: guided conversations and speaking drills.
4. **Practise**: review (spaced repetition), listening, Pronunciation Studio.
5. **Library**: my vocabulary, dictionary, grammar.

Secondary (from the profile button): Progress, Family, Settings.

Every destination has working content in the first build. Items that depend on unavailable technology (open AI conversation, Igbo speech recognition) are described on the screen where a learner would look for them, with the reason, never as a dead button.

## 3. Curriculum model

Language pack → Course → Level → Unit → Lesson → Activity. All content lives in JSON under `content/<lang>/`. The app has no Igbo text in its code.

- **Level**: Foundation, Beginner, Elementary, Intermediate, Upper intermediate, Advanced. Each has stated outcomes.
- **Unit**: title, level, objectives, prerequisites (unit ids), grammar points, lessons.
- **Lesson**: objective, "can do" statement, new items, review items, grammar point, sentences for construction, optional explicit activities. Prerequisite: previous lesson, or test-out.
- **Item**: a word or phrase with English meaning, type, parts, accepted written forms, notes, tone marks where sourced, validation status and source.
- **Activity**: an exercise type plus its data. Lessons can list activities explicitly; otherwise the lesson builder generates a sequence from the lesson's items, adapted to the learner (section 6).

Language-specific behaviour (special letters, tone mark handling, vowel harmony notes) is declared in the language pack, so a second language is a new folder, not new code.

## 4. Exercise engine

| Type | What the learner does | Skill evidence | How it is checked |
| --- | --- | --- | --- |
| introduce | Hears a phrase, sees it, repeats it, can slow it | exposure, speaking (with model) | Self-rated. Not marked. |
| listen-choose | Hears audio only, picks the meaning. Normal or slow speed | listening | Machine checked |
| read-choose | Reads Igbo, picks the meaning | reading, recognition | Machine checked |
| build | Puts word tiles in order to make a sentence | construction | Machine checked |
| type | Writes the Igbo for an English prompt, with a dotted-letter keyboard row | recall, writing | Machine checked; tone marks ignored; missing dots flagged as "close" |
| gap | Fills the missing word in a sentence | recall, grammar | Machine checked |
| grammar | Applies a rule (word order, vowel prefix) | grammar | Machine checked |
| fix | Finds the error in a sentence | grammar, construction | Machine checked |
| comprehension | Hears a short exchange, answers a question about it | listening | Machine checked |
| respond | Hears a question, answers out loud | speaking, conversation | Self-rated against a model answer |
| speak | Says something from an English cue, without a model first | speaking independence | Self-rated against a model answer |
| tone | Hears two words that differ only in tone and tells them apart | tone perception | Machine checked |
| conversation | Multi-turn guided conversation with branching | conversation | Self-rated per turn, or typed and machine checked |
| review | Any of the above, chosen by the spaced repetition scheduler | retention | As per type |
| discovery / checkpoint | Mixed items at rising difficulty | placement, unit mastery | As per type |

Multiple choice is used for listening and reading checks only. Every lesson includes production: typing, building, speaking.

## 5. Learner model

Stored per learner, per item and per skill. Every number shown comes from recorded attempts.

Dimensions: vocabulary recognition, independent recall, listening comprehension, reading, sentence construction, grammar, speaking (attempts, with or without a model first, self-rated), conversational independence (turns completed without help), tone perception, retention (correct on review at least one day after last practice), recurring mistakes (by item and error type), consistency (active days).

Rules:
- A percentage is shown only after at least 8 scored attempts in that skill, always with the count ("from 23 answers").
- Speaking is never shown as accuracy. It shows what the learner did: spoke without hearing the model first, and how they rated themselves.
- Pronunciation is shown as "not assessed" until a validated method exists. Tone perception (a listening skill) is measured and labelled as such.
- Children's speech is never rated. The app records that a child spoke, not what they said.

Spaced repetition: per item interval ladder 1, 3, 7, 16, 35 days. Wrong answer drops to 1 day and logs a lapse. Review chooses the item's weakest skill as the exercise type.

## 6. Personalisation

Learner categories from onboarding and the optional proficiency check:
- **New to Igbo**: full lesson sequence, model before production.
- **Receptive heritage speaker** (understands, struggles to respond): recognition checks for known items are skipped; lessons switch to a speaking-focus sequence (recall, build, respond, speak, answer first and hear the model after).
- **Some speaking**: tested-out lessons marked as known; starts at the first unit objective not demonstrated.
- **Young child (4 to 7)**: no typing, short sessions, instructions spoken, larger targets, no grammar notes, no self-rating.
- **Child (8 to 12)** and **teen**: typing allowed, grammar notes in short form.

Recommendation order for Today: unfinished lesson, due reviews (if 5 or more), next lesson, weakest skill practice, conversation unlocked by recent lessons.

## 7. Speech architecture

Unchanged contracts (TTS, STT, streaming, voice detection, playback, pronunciation display, turn-taking). Changes:
- Neutral voice roles: `voice_f1`, `voice_m1` (Igbo speech), `voice_en` (spoken English instructions for young children). Mapped to provider voices in one server file and overridable by environment variable.
- Playback routed through an analyser so the interface can draw real audio levels.
- Clip ids built from the new content files: items, conversation turns, comprehension passages, instructions.
- STT stays off. Children's audio never leaves the device.

## 8. Safeguarding

Parent-created child profiles with first name (optional) and age band only. Parent area behind a gate. No open AI chat for anyone in this build; children's conversations are fixed scripts. No leaderboards. Recordings stay in the browser tab and are not kept unless the family turns that on.

## 9. Vertical slice scope

Welcome and onboarding; learner profile; optional proficiency check; Today; curriculum (6 levels, outcomes for all, Foundation units listed); Unit 1 complete (8 lessons plus checkpoint); Unit 2 first lesson; guided conversations; review; listening practice; Pronunciation Studio; vocabulary; dictionary; grammar; progress; family; settings; return visits with real persistence.

## 10. Assumptions

- Standard Igbo (Igbo Izugbe) spelling. Tone marks only where a source is cited.
- All Igbo content is an AI-assisted draft until a native reviewer signs it off. The app says so on every item.
- ElevenLabs voices are a development stand-in and their Igbo has not been checked.

## 11. Dependencies

Native Igbo reviewer(s) for all content and audio. Recorded native audio. Indigenius AI access and documentation. ElevenLabs key (development). Cross-device accounts (needs a backend such as Supabase). Object photography for young children's vocabulary. Final product name.

## 12. Acceptance criteria per pass

| Pass | Done when |
| --- | --- |
| 1 Architecture | This document exists; every brief requirement maps to a screen, engine module or listed dependency. |
| 2 Design system | Type scale, colour tokens with measured contrast, spacing, components and audio states defined in code; Igbo with dotted letters and tone marks renders correctly in every type style. |
| 3 Journeys | New adult, receptive adult, child and returning learner journeys run end to end without dead ends. |
| 4 Engine | Lessons generate from content; answers are checked; progress persists across reloads; review schedules by day; Today changes after each session. |
| 5 Voice | Every clip resolves to audio or an honest unavailable state; recording works with a real microphone stream; slow playback keeps pitch. |
| 6 Craft | Screens reviewed from rendered screenshots at 390, 820 and 1280 wide; no overflow, no orphaned controls, motion respects reduced-motion. |
| 7 QA | Text contrast at least 4.5:1, targets at least 44px (64px for young children), keyboard reachable, labelled controls, no console errors on the main journeys. |
| 8 Demo ready | Deployed; status page shows real provider state; Indigenius integration package written. |

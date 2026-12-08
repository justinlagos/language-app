# Product and learning architecture (v2, revised 8 Dec 2026 for Yoruba and for Product Elevation V4)

Supersedes the character-led direction and the Gate 1 story architecture. Languages: Igbo and Yoruba. The in-app mark is the word for welcome in the language being learned (nnọọ, ẹ káàbọ̀) until a product name is chosen.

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

Four places, always in the same order (bottom bar on phones, left rail on desktop):

1. **Learn**: greeting in the language, the one next lesson, review due, the unit as a path. Unit pages hold objectives and grammar.
2. **Speak**: guided conversations, speaking from memory, Tone studio.
3. **Practise**: review (spaced repetition), single-skill sessions, Words (all items with search), grammar notes.
4. **You**: language switch, progress, family and reports, switch learner, settings, voice and content status.

Young children (4 to 7) see Learn and Practise only; You sits behind a grown-ups check. Items that depend on unavailable technology (free AI conversation, speech recognition) are explained where a learner would look for them, never shown as a dead button.

## 3. Curriculum model

Language pack → Course → Level → Unit → Lesson → Activity. All content lives in JSON under `content/<lang>/` (`ig`, `yo`). The app has no target-language text in its code. Inside a pack, target-language text is under `ig` for Igbo and under the language code otherwise (`yo`); it is copied to one internal field on load.

- **Level**: Foundation, Beginner, Elementary, Intermediate, Upper intermediate, Advanced. Each has stated outcomes.
- **Shared foundation framework (V4)**: both languages follow the same twelve themes in the same order: greetings and introductions, everyday expressions, family and relationships, numbers and time, food and drink, home and routines, questions and responses, shopping and money, directions and travel, actions and sentence patterns, past and future, everyday conversations. What goes inside a theme is written for the language, not translated (for example, the Yoruba units teach respect forms with elders from Unit 1; the Igbo units use na- for ongoing actions and ga- for the future). Units without lessons carry status `in-preparation`, their objectives and a one-line scope, and show as "Being written". Finishing written units comes before adding new ones.
- **Unit**: title, level, theme number, objectives, prerequisites (unit ids), grammar points, lessons, status.
- **Lesson**: objective, "can do" statement, new items, review items, grammar point, sentences for construction, optional explicit activities, and, since V4, `prerequisites` (lesson ids: the previous lesson, or the previous unit's check), `assessment` (the criteria the lesson is passed on), `dialect`, `version` and `validation` (`status: unreviewed-draft`, reviewer, date). Activities and audio references are generated from the items: every item has the clip id `<lang>:i.<id>`. `tools/content_check.py` fails the build if a lesson lacks any of these fields, references an unknown item, holds text that is not NFC, is marked approved without a named reviewer, or if the two languages' theme order differs.
- **Item**: a word or phrase with English meaning, type, parts, accepted written forms, notes, tone marks where sourced, validation status and source.
- **Activity**: an exercise type plus its data. Lessons can list activities explicitly; otherwise the lesson builder generates a sequence from the lesson's items, adapted to the learner (section 6).

Language-specific behaviour is declared in `pack.json`, so a language is a new folder, not new code:
- `keys`: the special-letter row (Igbo ị ọ ụ ṅ; Yoruba ẹ ọ ṣ), `toneKeys` adds high and low tone marks.
- `checking.tones`: `ignore` (Igbo, written without tone marks) or `lenient` (Yoruba: an answer typed without tone marks is accepted and the full spelling shown; different tone marks are "close").
- `orthography.toneMarksInEverydayText`: when true, tone lines are read from the spelling.
- `soundsLesson`: the letter words and tone set for the sounds lesson and tone review.
- `greetingsByTime`, `hello`, `dottedLetters`.

Progress is stored per learner and per language (`<learnerId>:<lang>`; Igbo keeps the original key). Clip ids carry the language (`yo:i.bawo_ni`).

## 4. Exercise engine

| Type | What the learner does | Skill evidence | How it is checked |
| --- | --- | --- | --- |
| introduce | Hears a phrase, sees it, repeats it, can slow it | exposure, speaking (with model) | Self-rated. Not marked. |
| listen-choose | Hears audio only, picks the meaning. Normal or slow speed | listening | Machine checked |
| read-choose | Reads the phrase, picks the meaning | reading, recognition | Machine checked |
| build | Puts word tiles in order to make a sentence | construction | Machine checked |
| type | Writes the phrase for an English prompt, with a special-letter row | recall, writing | Machine checked; tone handling per pack; missing dots flagged as "close" |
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

Learner categories from one onboarding question (new; a few words; understand a lot but struggle to reply; can hold a simple conversation) and the optional proficiency check:
- **New to the language**: full lesson sequence, model before production.
- **Receptive heritage speaker** (understands, struggles to respond): recognition checks for known items are skipped; lessons switch to a speaking-focus sequence (recall, build, respond, speak, answer first and hear the model after).
- **Some speaking**: tested-out lessons marked as known; starts at the first unit objective not demonstrated.
- **Young child (4 to 7)**: no typing, short sessions, instructions spoken, larger targets, no grammar notes, no self-rating.
- **Child (8 to 12)** and **teen**: typing allowed, grammar notes in short form.

Learn shows one next lesson (unfinished first) and review when due. Progress recommends the weakest measured skill.

## 7. Speech architecture

Unchanged contracts (TTS, STT, streaming, voice detection, playback, pronunciation display, turn-taking). Changes:
- Neutral voice roles: `voice_f1`, `voice_m1` (target-language speech), `voice_en` (spoken English instructions for young children). Yoruba lines are sent to Eleven v3 with `language_code: yo` (ElevenLabs lists Yoruba for v3, not Igbo). Mapped to provider voices in one server file and overridable by environment variable.
- Playback routed through an analyser so the interface can draw real audio levels.
- Clip ids built from the new content files: items, conversation turns, comprehension passages, instructions.
- STT stays off. Children's audio never leaves the device.

## 8. Safeguarding

Parent-created child profiles with first name (optional) and age band only. Parent area behind a gate. No open AI chat for anyone in this build; children's conversations are fixed scripts. No leaderboards. Recordings stay in the browser tab and are not kept unless the family turns that on.

## 9. Vertical slice scope

Welcome and onboarding; learner profile; optional proficiency check; Today; curriculum (6 levels, outcomes for all, Foundation units listed); Unit 1 complete (8 lessons plus checkpoint); Unit 2 first lesson; guided conversations; review; listening practice; Pronunciation Studio; vocabulary; dictionary; grammar; progress; family; settings; return visits with real persistence.

## 10. Assumptions

- Standard Igbo (Igbo Izugbe) spelling. Tone marks only where a source is cited.
- Standard Yoruba spelling with full tone marks. The two tone sets (ọkọ, igba) come from the UCLA Phonetics Lab Archive Yoruba word list and Yorùbá Yé Mi (COERLL); other items are drafted from university teaching materials.
- All content in both languages is an AI-assisted draft until native reviewers sign it off. The app says so on Learn, in Words and on the status page.
- ElevenLabs voices are a development stand-in and have not been checked by native speakers.

## 11. Dependencies

Native Igbo and Yoruba reviewers for all content and audio. Recorded native audio. Indigenius AI access and documentation. ElevenLabs key (development). Cross-device accounts (needs a backend such as Supabase). Object photography for young children's vocabulary. Final product name.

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


## V4 additions (8 Dec 2026)

- **Learning Home** shows only real data: the time-of-day greeting in the language, the current language, the next lesson with its goal (the lesson's "can do"), unit progress, today's practice (review due, repeated mistakes, the next conversation, speaking and listening when the learner's daily time allows), an expression of the day drawn from phrases the learner has met, and the course as a path plus the twelve-theme outline.
- **Recent mistakes**: phrases answered wrong twice or more in 30 days (`mistakes()` in the learner model) form their own practice set (`#/practise/mistakes`), each practised through the skill that slipped.
- **Recognised vs produced**: Words can be filtered by met, recognised (right meaning chosen by ear or eye), produced (written or built from English) and said aloud (said before hearing the model). Progress shows the same four counts and, separately, understanding accuracy (listening and reading) against producing accuracy (writing and building), each only after 8 answers.
- **Understand to Speak** is the name of the programme for receptive heritage speakers (stored as `path: speaking-focus`): answer first, then hear the model; recognition drills skipped for what the placement check showed they understand; the gap between understanding and producing shown on Progress.
- **Speak states**: Idle, Listening (waiting for speech), Recording, Processing, Playing (partner speaking), Interrupted (leaving the tab stops the partner; Resume replays the line), Silence detected (nothing heard: try again, or confirm you answered), Permission denied (with how to allow it), Network error (audio unavailable: try again or read and continue), Completed (summary with every line replayable). The microphone ring and waveforms follow the real input and output level.
- **Design review export**: `tools/review_export.py` renders 19 screens and states at 320, 375, 390, 430, 768, 1024, 1440 and 1920 and writes `design-review.json`: route, user, objective, viewport, component hierarchy, bounding boxes, typography, computed colours and token names, contrast, spacing, radii, states, accessible names and roles, focus order, overflow, overlap and rule-based findings. No scores. `tools/a11y_scan.py` runs axe-core (WCAG 2.0 to 2.2 A and AA rules) and overflow checks; `tools/capture.py` takes before and after screenshots.

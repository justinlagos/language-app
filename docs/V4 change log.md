# Product Elevation V4: change log

8 Dec 2026. An evolution of the live build, not a reset: routes, navigation, the Igbo and Yoruba courses, voice integration and stored learner progress are unchanged and still load.

## Passes

| Pass | What was done | Acceptance evidence |
| --- | --- | --- |
| 1. Audit and baseline | Before screenshots of the live build at 390 and 1440 for 10 screens (`tools/capture.py`). Noto Sans checked for every Igbo and Yoruba letter and mark. | All letters present in the three subsets; rendered specimen shows only Noto Sans (no fallback) with correct stacking. |
| 2. Design system migration | Exact V4 tokens; old tokens (paper, mist, ink, indigo, night, saffron, ok, bad) and hardcoded colours removed; derived states documented; Noto Sans Variable self-hosted; V4 type scale, spacing scale, radii, button heights; bounce removed. | `grep` finds no old token names in code. Review export flags no non-token colours. |
| 3. Layout and visual elevation | Flat lists with rules instead of grey cards; one ultramarine featured panel; dark Speak area including the shell; desktop sidebar with current language; 12-column Learn with a supporting panel at 1200 and up. | Screens at 8 widths in the review export; no horizontal overflow at any width. |
| 4. Learning architecture | 12-theme shared framework in both languages; lesson metadata (prerequisites, assessment criteria, dialect, version, validation status); content checker. | `tools/content_check.py`: 12 units each, every lesson complete, all text NFC, theme order identical. |
| 5. Adaptive intelligence | Learning Home built from real data (goal, unit progress, today's practice, expression of the day); recent-mistakes practice; recognised vs produced filters in Words; understanding vs producing on Progress; Understand to Speak named in the interface. | Shown only when evidence exists; percentages only after 8 answers. |
| 6. Voice | Speak states: listening, recording, processing, partner speaking, interrupted with resume, silence detected, permission denied, network error with retry, completed with replayable transcript. Level rings follow real audio. | Conversation and lesson runs in both languages and young mode complete without console errors. |
| 7. Motion and responsiveness | Durations 120, 180, 260, 400 ms, ease-out entry; reduced motion respected (system and in-app). Layout checked at 320, 375, 390, 430, 768, 1024, 1440, 1920. | No overflow at any width or route (a11y scan). |
| 8. QA | Lesson runs, accessibility scan, design review export, before and after images. | Results below. |
| 9. Demo readiness | Pushed to main, verified live, docs updated, Indigenius requirements written. | See Test build notes. |

## Decisions

- **Speak area is dark, shell included.** V4 asks for an immersive #101323 Speak. Applying it to the hub as well as conversations makes the speaking part of the product a recognisable place.
- **One featured panel per screen.** Learn (next lesson), Practise (review), Progress (work on next). Everything else is flat.
- **Language text capped at 48px.** Single short words used to reach 96px; the cap follows the V4 type table.
- **Section headings use the 20 to 24 role**, lesson instructions the 18 to 20 role, so the language is always the largest text in a lesson.
- **Orange on white** is used only for the microphone, which is identified by its ink icon and label (2.74:1 fill edge, 6.34:1 icon).
- **Derived interaction states** are stored as hex mixes of locked tokens, not `color-mix()`, so older Safari shows them.
- **Cards that link and contain a play button** (Welcome language cards) keep the stretched-link pattern. The review export reports the overlap; both controls are separate in keyboard order and the play button sits above the link.

## Limits and what is not done

- **Accessibility**: automated checks pass (below). That is not a WCAG 2.2 AA claim. Not yet done: screen reader passes with VoiceOver and TalkBack, 200% text zoom on a phone, testing with disabled users.
- **Native review**: every lesson, item and grammar note is an unreviewed AI-assisted draft and says so. Units 5 to 12 have objectives only.
- **Audio**: ElevenLabs stock voices on the free plan are a stand-in, labelled provisional. Nigerian library voices need a paid plan.
- **Speech recognition and pronunciation scoring**: not available; the learner confirms what they said, and no score is shown.
- **Design review system**: none is connected. `design-review.json` is the submission package; findings come from fixed rules on measured values, with no subjective scores.

## Dependencies

- Noto Sans Variable 5.3.1 subsets from @fontsource-variable/noto-sans (OFL, licence in `/fonts`).
- axe-core for the accessibility scan, Playwright for runs and exports (test tools only, not shipped).
- ElevenLabs API (server-side key) until Indigenius AI access exists.

## Test results (8 Dec 2026, local build with mock voice)

- `tools/content_check.py`: ok. Igbo 12 units, 13 lessons, 56 items; Yoruba 12 units, 9 lessons, 50 items; all lessons unreviewed drafts.
- `tools/lessons.py`: every built lesson completed in Yoruba and Igbo and in young-child mode; no console errors. (The unit check is failed on purpose by the generic answers; Igbo Unit 2 stays locked behind it.)
- `tools/a11y_scan.py`: 20 routes, 2 languages, 8 widths (320 loads, 375 with reduced motion): no horizontal overflow. axe-core with WCAG 2.0, 2.1 and 2.2 A and AA rules at 390 and 1440 in both languages: no violations. (First run found label-in-name mismatches on the sidebar and lesson path links; fixed.)
- `tools/review_export.py`: 19 screens and states at 8 widths, 152 renders, 5,164 measured components, 2,107 focus stops. First run found targets under 44px (language button, avatar, standalone links, speed and segment buttons, chips); fixed. Final run: one rule fires, the stretched-link overlap on the two Welcome language cards (16 renders), kept by decision above. No contrast, token, font, name, focus-visibility, overflow or console findings.
- Live check (`tools/prod_check.py` on https://language-app-xi-eosin.vercel.app after deploy fbfd048): all routes render, no console errors, no overflow, Igbo and Yoruba audio returns 200 from eleven_v3 with the stand-in voice flag.

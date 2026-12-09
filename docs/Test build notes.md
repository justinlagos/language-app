# Project status

As of 8 Dec 2026, 18:20.

## Live

- App: https://language-app-xi-eosin.vercel.app (public production address)
- Code: https://github.com/justinlagos/language-app (private, `main` auto-deploys). Latest: "Product Elevation V4" (fbfd048), then a marketing landing page at /landing from another session, then the V4 change log (fdf3f41).
- Vercel project: `language-app` under MotionPlay Labs.
- `ELEVENLABS_API_KEY` stored in Vercel as a sensitive variable (production and preview). It is not in the repo.

## Languages

- **Igbo**: Foundation Unit 1 (8 lessons plus unit check), Unit 2 lessons.
- **Yoruba**: Foundation Unit 1 (8 lessons plus unit check). 50 items, 7 grammar notes, 2 guided conversations, Tone studio sets for ọkọ and igba.
- Both follow the shared 12-theme foundation framework (V4). Units without lessons show their goals as "Being written".
- Every lesson carries prerequisites, assessment criteria, dialect, version and validation status. All are unreviewed AI-assisted drafts.

## Interface (Product Elevation V4, 8 Dec 2026)

See `Design system v4.md` and `V4 change log.md`. Noto Sans Variable; locked palette (ultramarine #2938C8, Signal Orange #FF7048 for the microphone and key moments, Midnight Ink #17192A); flat lists; one ultramarine featured panel per screen; dark Speak area. Desktop: sidebar, and a 12-column Learn with a supporting panel at 1200 and up. Learn shows the lesson goal, today's practice from real data, recent mistakes, an expression of the day and the 12-theme course. Understand to Speak is the named programme for receptive heritage speakers.

## Voice status

- **All speech uses ElevenLabs Eleven v4 (8 Dec 2026, 21:15)**: English, Igbo and Yoruba. v3 is tried only if a v4 request fails. Yoruba is sent with language code `yo`; v4 refused `ig`, so Igbo is sent without one and is a guess from the general model. `CONTENT_VERSION` raised to 9 to replace cached clips.
- **Partner preview for Indigenius (9 Dec 2026)**: https://igbo-yoruba-preview.netlify.app, a separate Netlify site (`igbo-yoruba-preview`, renamed from `igbo-yoruba-indigenius-preview` on 9 Dec). The app at the root with 130 of the 142 Igbo and Yoruba lines bundled as Indigenius AI clips, cut to remove the spoken credit; English and the other 12 lines come from the live API (Eleven v4) through a Netlify proxy. Rebuild: `node tools/partner_voices.js <dir> --recut` (free; reuses the jobs already made) then `python3 -I tools/build_partner.py <dir> <site>`. Most lines were made in batches of six to save credits; about 1,400 credits went on it, so the account is close to empty.
- Found while making it: in batch requests Indigenius sometimes changes the text before speaking it (igba and ìgbá became Ìgbà, ewé became Ẹwé, short lines were merged). Those lines were not used. The 40 single-line clips from the live switch-on on 8 Dec were all spoken exactly as written. The live adapter now refuses any clip whose spoken text differs from the request.
- The clean-up cut was clipping the end of the last word, because aligned word times are often 50 to 150 ms early. `cutFromWords` now cuts in the gap after the word (or at the low point between words in run-on speech) and never before the aligned end.
- **Indigenius AI is in test mode** (`INDIGENIUS_TTS=test`): not used in lessons, still reachable with `/api/tts?...&p=indigenius` for side-by-side checks. Set it back to `on` to make the native voices first choice for Igbo and Yoruba again. It was on from 20:00 to 21:15 on 8 Dec 2026.
- A rough pitch check on the tone sets found v4 no better than v3 on tone: it gave all four Igbo akwa words the same falling shape and lost the rise on Yoruba ọkọ́. Native review on the listening page decides.
- The key is on a free plan, so the mapped Nigerian library voices are refused and stock voices stand in. A paid plan switches to the intended voices with no code change.
- Audio is generated only when played, two requests at a time.
- Consider rotating the key, since it was shared in chat.

## Checks run (V4)

- `tools/content_check.py`: both languages pass (12 units, metadata complete, NFC text, same theme order).
- `tools/lessons.py`: every lesson end to end in Igbo and Yoruba for an adult, and in Yoruba for a 4 to 7 year old. No console errors.
- `tools/a11y_scan.py`: 20 routes, both languages, 320 to 1920 wide: no sideways overflow. axe-core (WCAG 2.0, 2.1, 2.2 A and AA rules) at 390 and 1440: no violations.
- `tools/review_export.py`: 19 screens and states at 8 widths. Only remaining finding: the Welcome language cards' stretched link overlaps their play button, kept on purpose.
- Live (`tools/prod_check.py`): every route, no console errors, no overflow, real Igbo and Yoruba audio.
- Not done: screen reader passes (VoiceOver, TalkBack), 200% zoom on phones, testing with disabled users. No WCAG compliance claim is made.

## Open dependencies

- Paid ElevenLabs plan, or recorded native audio.
- Native Igbo and Yoruba reviewers for all content and audio.
- Indigenius AI access and documentation.
- Lessons for units 2 to 12 in Yoruba and 3 to 12 in Igbo.
- Accounts and sync (backend, likely Supabase under MotionPlay Labs).
- Final product name.

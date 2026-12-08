# Design system v3: tone first

Replaces Design system v2 (cream paper, serif display, clay accent). 8 Dec 2026.

## What was removed and why

| Removed | Why |
| --- | --- |
| Cream paper (#F5F2EA) with a serif display and a clay accent | The most common generated look. It said nothing about these languages. |
| Noto Serif Display for target-language text | Tone marks on dotted vowels read less clearly in a high-contrast serif. |
| Uppercase tracked labels above headings | Template chrome. Headings now stand on their own. |
| 01 / 02 / 03 numbering on things that are not a sequence | Numbers are kept only where order is real: lessons in a unit. |
| Middle-dot meta lines | Replaced by plain sentences ("Unit 1, lesson 3 of 9"). |
| Full stops on headlines, arrows on every button | Generic tells. Buttons say what happens ("Start lesson", "Check"). |
| Status tags on every phrase, stat tiles, an explanation under every title | Clutter. The draft and stand-in voice status is stated once on Learn and in full on the status page. |
| Five tabs plus three "more" places, an 8-step onboarding | Too many places to get lost. |

## Colour

| Token | Hex | Role |
| --- | --- | --- |
| paper | #FFFFFF | Page background |
| mist | #F3F4F8 | Grouped rows, inputs, quiet fills |
| ink | #131A3A | Text (indigo-black) |
| ink-2 / ink-3 | #474F72 / #626A8A | Secondary and tertiary text |
| indigo | #2B3A9E | Actions, progress, tone line on white (adire indigo) |
| night | #121A47 | Voice mode background, next-lesson card |
| saffron | #F4B12A | Tone line on dark, microphone, review: voice and tone only |
| ok / bad | #11734A / #B8352A | Answer results, always with an icon and words |
| control | #8C93AD | Input and switch borders (3:1 on white) |

Measured contrast: ink on paper 16.98, ink-2 7.99, ink-3 5.32 (4.84 on mist), white on indigo 9.54, ink on saffron 9.03, night-ink-2 on night 9.59, ok on ok wash 5.11, bad on bad wash 5.05, saffron-deep on saffron wash 5.42, control on paper 3.05.

## Type

One family: **Onest** (variable, self-hosted in `/fonts`, OFL). Chosen after testing ten sans families against Igbo and Yoruba text: it is the only one with ṣ, ṅ and ǹ built in and correct mark stacking on dotted vowels. The others fell back to a serif for at least one letter.

| Style | Size | Weight | Use |
| --- | --- | --- | --- |
| t-display | 36 to 60 | 720 | Welcome headline only |
| t-h1 | 28 to 36 | 700 | Page titles |
| t-h2 / t-h3 | 22 / 18 | 660 / 640 | Section and card titles |
| ask | 22 | 660 | The task on each exercise screen |
| ph-xxl / xl / l / m / s | 60 to 96 / 38 to 60 / 30 to 40 / 22 / 18 | 720 to 620 | Target-language text. Line height leaves room for stacked tone marks |
| body / small / tiny | 16.5 / 15 / 13.5 | 400 | Text |

## The signature: the tone line

Above Yoruba phrases (and Igbo words with sourced tones) a line shows each syllable's pitch: high, mid or low, on three faint guides. Yoruba spelling marks every tone, so the line is read from the text itself (`src/engine/tones.js`); Igbo uses hand-entered tones from a cited source. The line draws itself when the phrase appears and again each time its audio plays. Indigo on white, saffron on dark. It appears on welcome, the next-lesson card, listen-and-repeat, tone practice, the Tone studio and conversation lines. It is display only and never judges the learner.

## Layout and navigation

- Four places, always in the same order: **Learn**, **Speak**, **Practise**, **You**. Bottom bar on phones, left rail from 1000px. Young children see Learn and Practise.
- Learn: greeting in the language, the one next lesson (dark card, one button), review due, then the unit as a numbered path.
- Exercises: full screen, close button and progress bar only. One task title, one main button in the same place at the bottom. Results rise from the bottom in a sheet with an icon, a word ("Correct", "Almost", "Not quite") and the answer.
- Voice mode: conversations turn the whole screen deep indigo.
- Single column, left aligned; target-language phrases centred on exercise screens.

## Components

Buttons (primary indigo, secondary mist, ghost, text, inverse, danger; 50px, 56px large, 44px small), grouped rows, path steps, choice rows (60px, number shortcuts on keyboards only), word tiles, answer input (64px) with a special-letter row (Igbo ị ọ ụ ṅ; Yoruba ẹ ọ ṣ plus high and low tone marks), big play (92px), microphone (84px, 112px for young children), speed toggle, result sheet, switches, segmented controls.

## Motion

Durations 140, 220 and 380ms; ease-out for entering, a slight spring for the result sheet. What moves: press feedback (scale), the page rising in on route change, the next exercise sliding in, the progress bar filling, the result sheet rising, a wrong choice shaking, the tone line drawing, the finish mark drawing once. Optional answer sounds and vibration (Settings). `prefers-reduced-motion` and the in-app switch turn all of it off.

## Copy

Sentence case, no full stops on headings, no em dashes. Buttons name the action. Errors say what happened and what to do. No marketing words.

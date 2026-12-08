# Design system v4: Modern Language Modernism

Replaces Design system v3 (Onest, adire indigo, saffron). 8 Dec 2026. Implements Product Elevation V4. The colour system is locked: no new colours without a documented functional requirement.

Direction: Swiss typographic discipline, contemporary African creative culture and premium consumer technology. Confident, precise, accessible. One featured ultramarine panel per screen, flat lists divided by rules, the language always the largest thing on a lesson screen.

## Colour

### Locked tokens

| Token | Hex | Use |
| --- | --- | --- |
| --brand-primary | #2938C8 | Primary actions, active navigation, progress, selected controls, the featured panel |
| --brand-primary-hover | #202DAA | Hover on primary |
| --brand-accent | #FF7048 | Microphone, tone line and progress on the featured panel, the dot in the mark. Nothing else |
| --text-primary | #17192A | Text |
| --text-secondary | #586176 | Supporting text |
| --text-on-primary | #FFFFFF | Text on ultramarine |
| --text-on-accent | #17192A | Text and icons on orange. Never white |
| --background | #FFFFFF | Page |
| --surface | #F2F4F8 | Quiet fills, hover |
| --surface-selected | #EAEDFF | Selected rows and options; secondary text on the featured panel |
| --border | #D9DEE8 | Dividers (decorative only) |
| --control-border | #7A8499 | Input, option and choice borders |
| --focus-ring | #2938C8 | Focus on light screens |
| --success / --success-surface | #08765C / #E5F5EE | Right answers. Always with an icon and words |
| --error / --error-surface | #B42338 / #FDECEF | Wrong answers. Always with an icon and words |
| --warning / --warning-surface | #895000 / #FFF2D9 | "Almost" answers, audio notices |
| --audio-background | #101323 | Speak area and conversations |
| --audio-surface | #1A1E31 | Panels and choices in audio mode |
| --audio-primary | #B7C2FF | Waveforms, tone line, active navigation and focus in audio mode |
| --audio-text / --audio-text-secondary | #FFFFFF / #AAB1C5 | Text in audio mode |

### Derived states (not new hues)

Interaction states are fixed mixes of locked tokens, stored as hex so they work without `color-mix()`.

| Token | Hex | Mix | Why it exists |
| --- | --- | --- | --- |
| --surface-hover | #E7E9EE | surface + 5% text-primary | Hover on surface fills |
| --surface-pressed | #DEE0E5 | surface + 9% text-primary | Pressed state |
| --selected-hover | #D7DBFA | surface-selected + 10% brand-primary | Hover on selected fills, text selection |
| --primary-pressed | #1E288A | primary-hover + 25% text-primary | Pressed primary button |
| --accent-hover | #EC6946 | accent + 8% text-primary | Hover on the microphone |
| --on-primary-track | #212A81 | primary + 45% text-primary | Progress track on the featured panel: 4.47:1 with orange |
| --audio-border | #3A3E4E | audio-surface + 14% white | Dividers and outlines in audio mode |
| --audio-hover | #2C3041 | audio-surface + 8% white | Hover in audio mode |
| --error-hover | #F7DCE0 | error-surface + 8% error | Hover on the danger button |

### Measured contrast (WCAG formula)

| Pair | Ratio | Needed |
| --- | --- | --- |
| text-primary on background / surface / surface-selected | 17.37 / 15.78 / 14.94 | 4.5 |
| text-secondary on background / surface / surface-selected | 6.20 / 5.63 / 5.33 | 4.5 |
| brand-primary on background (links, tone line) | 8.42 | 4.5 |
| white on brand-primary | 8.42 | 4.5 |
| surface-selected on brand-primary (secondary text on the panel) | 7.24 | 4.5 |
| text-on-accent (ink) on brand-accent (mic icon) | 6.34 | 3 |
| brand-accent on brand-primary (tone line on the panel) | 3.07 | 3 |
| brand-accent on on-primary-track (progress fill) | 4.47 | 3 |
| control-border on background / surface | 3.76 / 3.41 | 3 |
| success, error, warning on their surfaces | 4.96 / 5.69 / 5.90 | 4.5 |
| audio-text / audio-text-secondary on audio-background | 18.43 / 8.60 | 4.5 |
| audio-primary on audio-background / audio-surface | 10.68 / 9.56 | 3 |
| brand-accent on audio-background (mic in Speak) | 6.73 | 3 |

Known limit: brand-accent on white is 2.74:1. The microphone on a white lesson screen is identified by its ink icon (6.34:1 on orange) and the text label under it, not by the fill edge. White text on orange is never used (2.74:1).

### Composition

About 60% white, 20% ultramarine, 10% surfaces, 5% ink, 5% orange. One ultramarine featured panel per screen at most (the next lesson on Learn, the review card on Practise, "Work on next" on Progress). Orange appears on the microphone, the tone line and progress inside the featured panel, and the dot in the mark.

## Type

One family: **Noto Sans Variable** (OFL), self-hosted in `/fonts` as three subsets of the same font: latin (36 KB), latin-ext (59 KB, cut down to Latin Extended A, B and Additional plus combining marks) and vietnamese (14 KB, holds ẹ ọ ị ụ and their capitals). Each subset that holds a base letter also holds the combining tone marks, so a letter and its marks are always shaped by one face and stack correctly.

Verified by rendering in Chromium (`CSS.getPlatformFontsForNode` reports only Noto Sans, no fallback): ẹ ọ ị ụ ṣ ṅ ǹ ń ḿ m̀ n̄ ẹ̄ ọ̄, stacked marks ọ́ ẹ̀ ụ́ ị̀ ṅ́ ṅ̀ Ṅ́ Ọ̀ Ẹ́, capitals Ẹ Ọ Ị Ụ Ṣ Ṅ, at weights 400 to 750 and sizes 14 to 64. All text is stored NFC; typed answers are normalised to NFC as they are entered.

| Role | Class | Size | Weight | Line height |
| --- | --- | --- | --- | --- |
| Display | .t-display | 48 to 64 | 750 | 1.15 |
| Language expression | .ph-xl | 36 to 48 | 650 | 1.35 |
| Secondary expression | .ph-l | 28 to 34 | 650 | 1.35 |
| Page heading | .t-h1, .greet | 28 to 36 | 700 | 1.25 to 1.3 |
| Section heading | .t-h2 | 20 to 24 | 650 | 1.35 |
| Sub-heading | .t-h3 | 18 | 650 | 1.35 |
| Lesson instruction | .ask | 18 to 20 | 600 | 1.5 |
| Body | .t-body | 16 | 400 | 1.5 |
| Buttons | .btn | 15 to 16 | 650 | 1.2 |
| Supporting | .t-small | 14 | 400 | 1.5 |
| Metadata | .t-tiny, .t-meta | 12 | 500 | 1.4 to 1.5 |

No uppercase, no tracking tighter than -0.01em. Language line heights leave room for a tone mark above a dotted vowel. Sizes scale with `clamp()` between 320 and 1440 wide.

## Space, shape, elevation

- Spacing scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80 (`--sp1` to `--sp20`).
- Page margins: 16 under 360 wide, 20 on phones, 32 on tablets, 40 to 64 on desktop.
- Radii: 8 small controls (chips, keys, tags), 12 buttons and inputs, 16 panels, 20 the featured panel. Circles only where functional (play, mic, avatar, path nodes).
- Buttons: 52 standard, 56 large, 48 small. Every target is at least 44 by 44.
- Flat: no shadows except a 4px selection halo on the current path node. No glass, no gradients, no decorative shapes.

## Layout

- Phone: bottom navigation (Learn, Speak, Practise, You). Young children see Learn and Practise.
- 1024 and up: 240px sidebar with navigation, the current language and the learner.
- 1200 and up, Learn: a 12-column grid. Greeting, next lesson and course take 8 columns; today's practice and the expression of the day take 4 and stay in view while scrolling. On phones the same blocks stack in reading order.
- Lessons and conversations stay single-column at every width, centred at 640, so a lesson never stretches.

## Components

- **Lists** are flat rows divided by rules. Hover fills the row with surface; the fill extends into the gutter so text stays on the grid.
- **Featured panel** (`.hero`): ultramarine, 20 radius, context line, title, goal, a phrase with its tone line, progress, one white button.
- **Tone line**: ultramarine on white, orange on the featured panel, #B7C2FF in audio mode. Drawn from measured syllable positions; redrawn when the phrase plays.
- **Play and microphone**: the ring around them grows with the real output or input level and is still when there is no sound. It is hidden with reduced motion.
- **Feedback sheet**: rises from the bottom; colour, icon and words together.
- **Choices, options, inputs**: 1.5px control-border outline; selected adds a 1px inset in the state colour.

## Audio mode

The Speak tab and every conversation use the audio palette, shell included (sidebar and tab bar turn dark). Waveforms and the tone line in #B7C2FF, microphone orange with an ink icon, language text white. A status line under the header says what is happening: Partner speaking, Your turn, Check your answer, Audio unavailable, Paused.

## Motion

| Kind | Duration | Easing |
| --- | --- | --- |
| Feedback (press, answer marks) | 120 ms | ease-out |
| Controls (hover, toggles, sheets on small parts) | 180 ms | ease-out |
| Navigation (page enter, next activity, sheet) | 260 ms | ease-out |
| Completion (tone line draw, done ring) | 400 ms | ease-out |

Entry eases out, exit eases in. No overshoot or spring. No looping decoration: the only continuous motion is the level ring and waveform, which follow real audio. Wrong answers nudge 4px once. `prefers-reduced-motion` and the in-app Reduce motion setting cut all animation to 1 ms and hide the level ring.

## What changed from v3

| v3 | v4 |
| --- | --- |
| Onest | Noto Sans Variable |
| Adire indigo #2B3A9E, saffron #F4B12A, night #121A47 | Locked V4 palette |
| Grey grouped cards | Flat rows with rules |
| Night-blue next-lesson card with a decorative circle | Flat ultramarine panel with the lesson goal |
| Spring easing, pop overshoot, pulsing rings | Ease-out only; rings follow real audio |
| Up to 96px language text | Capped at 48px |
| Grey translucent tab bar with blur | Solid tab bar |
| One-column layout stretched on desktop | Sidebar plus a 12-column home with a supporting panel |

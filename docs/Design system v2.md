# nnọọ design system (v2)

Pass 2 of the reset. No characters, mascots or illustration. Language is the hero; identity comes from typography, sound and restraint. All values below are live in `styles.css`.

## Principles

1. The Igbo phrase is the largest thing on any learning screen. English sits beneath it, smaller and muted.
2. One primary action per screen, at the bottom on phones.
3. Editorial structure: hairline rules and generous space instead of cards and shadows.
4. Sound is visible: live waveforms for playback and recording, nothing decorative.
5. Every number is earned. Where evidence is thin, the interface says so.

## Typography

| Role | Face | Size / line height (phone → 768px+) |
| --- | --- | --- |
| Display XL (greetings, welcome) | Noto Serif Display 600 | 40/1.08 → 48 |
| Display L (screen titles) | Noto Serif Display 600 | 31/1.14 → 36 |
| Display M (prompts, section titles) | Noto Serif Display 600 | 24/1.22 |
| Igbo hero (phrase being learned) | Noto Serif Display 700 | 42/1.22 → 52 |
| Igbo large / medium / small | Noto Serif Display 600 | 30 → 34, 21, 17 |
| English beside Igbo | Noto Sans 400, muted | 18/26 or 15/22 |
| Body | Noto Sans 400 | 16/24 |
| UI labels, buttons | Noto Sans 600 | 15.5 |
| Eyebrow | Noto Sans 600, uppercase, +0.1em | 12/16 |
| Young children (4 to 7) | Andika 400/700 | titles and instructions only |

Igbo coverage tested in all styles: ị ọ ụ ṅ (precomposed and with combining dot below), tone marks on dotted vowels (ị́, ọ̀), and ñ as an alternative for ṅ. Line heights for Igbo are at least 1.22 so marks above and below do not collide. Fraunces was rejected earlier for missing ṅ and mark positioning.

## Colour

| Token | Hex | Use | Contrast |
| --- | --- | --- | --- |
| paper | #F5F2EA | page | |
| surface | #FBF9F4 | raised controls | |
| ink | #191C19 | primary text | 15.4:1 on paper |
| ink-2 | #3B3D38 | body text | 9.8:1 |
| muted | #5E5B52 | secondary text | 6.1:1 on paper, 5.6:1 on paper-2 |
| forest | #173D32 | primary action, Continue block | 10.7:1 (paper on forest) |
| clay | #A4472A | recording, accents | 5.3:1 |
| lagoon | #2C6F79 | links, focus ring | 5.1:1 |
| sun | #E7B54A | progress fill on forest, objective rule | fill only |
| control | #918A7B | control borders | 3.1:1 on paper (non-text minimum 3:1) |
| night | #0F1A16 | conversation screen | night-text 14.9:1, night-muted 8.3:1 |
| ok / warn / err | #1F5E42 on #E1EDE5, #5A3C00 on #F6E7C1, #7A2F16 on #F7DED3 | feedback | 6.4, 8.2, 7.3:1 |

No gradients except the fade behind sticky footers. No patterns.

## Space and grid

4px base. Steps 4, 8, 12, 16, 24, 32, 48, 64. Phone gutter 20px, tablet 40px, desktop 56px. Content column 720px (lessons 640px). Desktop adds a 248px sidebar; Today becomes two columns (main plus a 300px side rail).

## Components

Button (primary, secondary, ghost, text, inverse, record, danger; 44px minimum, 56px large), list row, section, phrase, play (large 76px, compact, mini 44px), speed toggle (1× and 0.75×, pitch preserved), microphone (84px, 120px for young children) with live input waveform, waveform (playback or microphone), choices (numbered, keys 1 to 3), word tiles, typing field with an Igbo letter row (ị ọ ụ ṅ), feedback sheet (right, close, not quite, info), self-rating (I said it, close, not yet), segmented control, switch, tags for content and audio status, notices.

## States

Every audio element has: loading, playing, provisional voice, native, approved, and unavailable with the reason. The microphone has: idle, asking permission, waiting, hearing, done, blocked, unsupported, error. Every list has an empty state that says what fills it. Locked lessons and conversations say what opens them.

## Motion

140, 240 and 420ms with one easing curve. Exercises rise 8px on entry. Feedback slides up. Waveforms are the only continuous motion. All motion stops with the system setting or the in-app Reduce motion switch.

## Age adaptation

Same brand for everyone. Young children get Andika for instructions, larger targets (choices 76px, microphone 120px), spoken instructions, pictograms where they aid recognition, no typing, no self-rating, shorter lessons, a three-tab navigation and a parent door. Adults and teens get grammar notes, typing, self-rating and the full navigation.

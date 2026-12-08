# Screen review (vertical slice, v2)

Method: every major screen and every exercise type was rendered in a real browser at 390×844 (phone), with tablet (820) and desktop (1280) checks for the main screens. For each, the page itself was measured and exported as structured JSON (`Screen specs.json`, 35 screens): purpose, user objective, educational objective, component hierarchy with geometry, every type style in use, every text/background colour pair with its measured contrast, gaps in the main column, text alignment edges, navigation targets, every interactive control with its size and accessible name, headings and Igbo-language tagging. Screenshots were reviewed alongside, since the JSON cannot judge craft.

## Automated results (current build)

| Check | Result |
| --- | --- |
| Text contrast (4.5:1, or 3:1 for large text) | 0 failures across 35 screens |
| Control borders (3:1 non-text) | Raised to 3.1:1 after review |
| Touch targets (44px minimum, our standard) | 0 below after review (were 12: segmented controls, small buttons, avatar, speed toggle) |
| Controls without an accessible name | 0 (switches were labelled only by surrounding text; now named) |
| Igbo text tagged `lang="ig"` | All Igbo phrases |
| Console errors on full journeys | 0 |

## Journeys run end to end

| Journey | Result |
| --- | --- |
| New adult: onboarding, lessons 1 to 3, guided conversation, next-day return, review | Passed. Lessons of 14, 21 and 18 activities. |
| Receptive heritage speaker: onboarding, lessons 1 and 2, review | Passed. Lessons open with "say it first"; recognition drills for assumed-known items skipped. |
| Child 4 to 7: parent setup, lessons 1 and 2, review | Passed. Lessons of 10 and 12 activities, spoken instructions, no typing or self-rating. |
| Proficiency check: 12 items, early stop, placement | Passed. Answers feed the learner model. |
| Unit check: 9 activities, 70% pass mark | Passed. Below the mark, Unit 2 stays locked and the summary lists what to practise. |

## Fixed during review

- Lesson 2 was 26 activities. Now 21: one comprehension check per pair, one warm-up, capped written recall and question-answer.
- Young children saw a reading-heavy situation question. Removed from their path; their summary is now a word list to replay.
- Receptive learners who skipped the check still got recognition drills. Their lessons now open with speaking first.
- Desktop Today ignored its two-column layout (CSS order). Fixed.
- Progress showed an empty proficiency-check line when the check was skipped. Removed.
- Retry after a failed unit check reloaded the page. Now restarts in place with a new sequence.
- A locked lesson in a locked unit gave the wrong reason. Now names the unit to finish.
- Dense lists used full "Hear" buttons. Replaced with compact 44px play buttons.

## Known limits (honest list)

- All Igbo is an AI-assisted draft. Native review is a dependency, not done.
- With no voice key, every screen works with text and listening switches to reading, clearly labelled.
- Speech is never machine-judged. Learners rate themselves; children are never rated.
- Answer distractors are drawn from the course by type; quality improves as the item bank grows.
- Young children's recognition uses a few pictograms. Object photography is a listed dependency.
- Progress is stored on the device. Accounts and sync need a backend.
- Units 3 and 4 and levels Beginner to Advanced have outcomes but no lessons yet; they say so.

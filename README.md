# nnọọ (working name)

Igbo language course for children and adults: structured curriculum, listening, speaking, reading, writing, guided conversation, spaced review and a learner model. No build step.

## Run locally

    node tools/server.js "$PWD" 8790              # static files and the real /api functions
    MOCK_VOICE=1 node tools/server.js "$PWD" 8790 # same, with a test tone instead of a voice provider

Open http://localhost:8790 for the landing page and http://localhost:8790/app/ for the app. Test scripts take the app address as their base, for example `python3 tools/walk.py http://localhost:8790/app/ out yo`.

## Structure

- `index.html`, `img/`: marketing landing page (served at `/`)
- `app/index.html`, `styles.css`: app shell and design system (served at `/app/`)
- `src/`: app (Preact and htm, ES modules, hash router)
  - `engine/`: content loader, curriculum builder, answer checking, learner model, planner, proficiency check
  - `exercises/`: 15 exercise types
  - `speech/`: provider-independent playback, recording, pitch, capability registry
  - `screens/`, `ui/`: screens and components
- `content/ig/`: all Igbo content (items, course, grammar, conversations, sounds, proficiency check). Every item is an unreviewed draft until a native speaker approves it.
- `api/`: Vercel functions. `/api/tts` voices allow-listed clip ids only; `/api/capabilities` reports what providers can do. Keys stay server-side.
- `docs/`: architecture, design system, screen review, Indigenius integration package
- `tools/`: local server and browser test scripts (journeys, screenshots, JSON screen export)

## Environment

- `ELEVENLABS_API_KEY` (encrypted, server only): development voice
- `ELEVENLABS_VOICE_MAP` (optional JSON): map voice roles `f1`, `m1`, `en` to voice ids
- `ELEVENLABS_MODEL` (optional): preferred model id

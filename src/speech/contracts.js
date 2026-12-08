// Provider-independent speech contracts. Screens and the learning engine depend on
// these shapes only; providers (ElevenLabs now, Indigenius when available, native
// recordings always) implement them. Nothing here names a provider.
//
// TextToSpeech      getClip(clipId) -> { status, provider, url } | { status: 'unavailable', reason }
//                   status: 'production' | 'native' | 'provisional' | 'unavailable'
// SpeechToText      transcribe(audio, lang) -> { text, confidence }        [not wired: see registry]
// StreamingSpeech   open(lang) -> stream of partial transcripts             [not wired]
// VoiceActivity     detects when someone starts and stops speaking         [on device]
// AudioPlayback     play(clipId, { rate }) with pitch-preserving slow speed [on device]
// Pronunciation     contour(audio) -> pitch movement for display only       [on device]
//                   It is never turned into a score.
// TurnTaking        who speaks next in a guided conversation: conversation engine
export const CAPABILITIES = ['tts', 'stt', 'streaming', 'vad', 'playback', 'pitch', 'turns'];

export const AUDIO_STATUS = {
  production: { label: 'Production approved', short: 'Approved', tone: 'ok' },
  native: { label: 'Native speaker verified', short: 'Native', tone: 'ok' },
  provisional: { label: 'Provisional AI voice, not checked by a native speaker', short: 'Provisional voice', tone: 'warn' },
  unavailable: { label: 'No voice available for this line yet', short: 'No voice yet', tone: 'off' }
};

export const CONTENT_STATUS = {
  draft: { label: 'AI draft, not reviewed by a native speaker', short: 'Unreviewed' },
  reviewed: { label: 'Reviewed by a native speaker', short: 'Reviewed' },
  approved: { label: 'Approved for learners', short: 'Approved' }
};

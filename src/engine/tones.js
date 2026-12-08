// Tone patterns for display. Igbo items carry hand-entered syllables and tones from a cited source.
// Yoruba spelling marks every tone (acute high, grave low, unmarked mid), so its pattern is read
// straight from the text. Display only: nothing here judges a learner's pronunciation.
import { C } from './content.js';

const ACUTE = '́', GRAVE = '̀', MACRON = '̄', DOT = '̣';
const isMark = (ch) => /[̀-ͯ]/.test(ch);
const VOWELS = 'aeiou';

// Splits NFD text into clusters: a base letter with its combining marks.
function clusters(word) {
  const out = [];
  for (const ch of Array.from(word.normalize('NFD'))) {
    if (isMark(ch) && out.length) out[out.length - 1] += ch; else out.push(ch);
  }
  return out;
}
const base = (cl) => cl[0].toLowerCase();
const toneOf = (cl) => (cl.includes(ACUTE) ? 'H' : cl.includes(GRAVE) ? 'L' : 'M');
const hasTone = (cl) => cl.includes(ACUTE) || cl.includes(GRAVE) || cl.includes(MACRON);

// Yoruba: one tone-bearing unit per vowel or syllabic nasal. Returns display tokens in order:
// syllables { t, tone } and separators { t, sep: true } (spaces, punctuation), so the phrase can be
// shown exactly as written with each syllable measurable for the tone line.
export function yorubaTokens(text) {
  const cl = clusters(String(text)), out = [];
  let onset = '';
  const isLetter = (c) => /\p{L}/u.test(c[0]);
  const flush = () => {
    if (!onset) return;
    const last = out[out.length - 1];
    if (last && !last.sep) last.t = (last.t.normalize('NFD') + onset).normalize('NFC');
    else out.push({ t: onset.normalize('NFC'), tone: null });
    onset = '';
  };
  for (let i = 0; i < cl.length; i++) {
    const c = cl[i];
    if (!isLetter(c)) { flush(); out.push({ t: c.normalize('NFC'), sep: true }); continue; }
    const b = base(c);
    if (VOWELS.includes(b)) {
      let s = onset + c; onset = '';
      // n after a vowel, before a consonant or the end of the word, marks a nasal vowel.
      const n = cl[i + 1], after = cl[i + 2];
      if (n && base(n) === 'n' && !hasTone(n) && (!after || !isLetter(after) || !VOWELS.includes(base(after)))) { s += n; i++; }
      out.push({ t: s.normalize('NFC'), tone: toneOf(c) });
    } else if ((b === 'n' || b === 'm') && hasTone(c) && !onset) {
      out.push({ t: c.normalize('NFC'), tone: toneOf(c) });
    } else onset += c;
  }
  flush();
  return out;
}

// Tone pattern for an item, or null when none is known.
export function tonePattern(it, text) {
  if (!it && !text) return null;
  if (it && it.syllables && it.tones && (!text || text === it.toneMarked || text === it.ig)) return it.syllables.map((s, i) => ({ t: s, tone: it.tones[i] }));
  const writes = C.pack && C.pack.orthography && C.pack.orthography.toneMarksInEverydayText;
  if (!writes) return null;
  const toks = yorubaTokens(text || it.ig);
  return toks.some((x) => x.tone) ? toks : null;
}

export const LEVEL = { H: 0, D: 0.32, M: 0.5, L: 1 };
export const TONE_WORD = { H: 'high', M: 'mid', L: 'low', D: 'downstep' };

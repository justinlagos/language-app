// Checks written answers in the target language. What counts as an error comes from the language pack:
//   Igbo: tone marks are ignored (everyday Igbo is written without them). Dotted letters are required.
//   Yoruba: dotted letters are required. An answer typed without any tone marks is accepted, and the full
//   spelling is shown. An answer with tone marks that differ is "close", with the reason.
import { C } from './content.js';

const TONE = /[̀́̂̄̌]/g; // grave, acute, circumflex, macron, caron
const DOTS = /[̣̇]/g;                   // dot below (ị ọ ụ ẹ ṣ), dot above (ṅ)
const PUNCT = /[.,!?;:"“”‘’'…()\-]/g;

const base = (s) => String(s || '').normalize('NFD').replace(/ñ/gi, 'ṅ').toLowerCase().replace(PUNCT, ' ').replace(/\s+/g, ' ').trim();
export function norm(s) { return base(s).replace(TONE, ''); }
const undot = (s) => s.replace(DOTS, '');
const withTones = (s) => base(s);
const HAS_TONE = /[\u0300\u0301\u0302\u0304\u030C]/;
const typedTones = (s) => HAS_TONE.test(String(s || '').normalize('NFD'));

function lev(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let k = 1; k <= n; k++) cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

const tonePolicy = () => (C.pack && C.pack.checking && C.pack.checking.tones) || 'ignore';

// Returns { result: 'correct' | 'close' | 'wrong', reason, expected, note }
export function checkWritten(given, accepted) {
  const g = norm(given);
  const list = accepted.filter(Boolean);
  if (!g) return { result: 'wrong', reason: 'empty', expected: list[0] };
  for (const a of list) {
    if (norm(a) !== g) continue;
    if (tonePolicy() === 'lenient') {
      if (!typedTones(given)) return { result: 'correct', expected: a, note: 'tones-missing' };
      if (withTones(a) !== withTones(given)) return { result: 'close', reason: 'tones', expected: a };
    }
    return { result: 'correct', expected: a };
  }
  for (const a of list) if (undot(norm(a)) === undot(g)) return { result: 'close', reason: 'dots', expected: a };
  for (const a of list) {
    const na = norm(a);
    const wa = na.split(' ').sort().join(' '), wg = g.split(' ').sort().join(' ');
    if (na.includes(' ') && wa === wg) return { result: 'wrong', reason: 'order', expected: a };
    if (na.length >= 5 && lev(undot(na), undot(g)) === 1) return { result: 'close', reason: 'typo', expected: a };
  }
  return { result: 'wrong', reason: 'different', expected: list[0] };
}

export function reasonText(reason) {
  const dotted = (C.pack && C.pack.dottedLetters) || 'ị ọ ụ ṅ';
  return {
    dots: `Almost. Check the dotted letters: ${dotted} are separate letters in ${(C.pack && C.pack.name) || 'Igbo'}.`,
    tones: 'Almost. The letters are right but a tone mark is different.',
    typo: 'Almost. One letter is off.',
    order: 'The words are right but the order is not.',
    different: 'Not quite.',
    empty: 'Type your answer first.'
  }[reason];
}
// Kept for screens that index it directly.
export const REASON_TEXT = new Proxy({}, { get: (_, k) => reasonText(k) });

// Words of a sentence for tile exercises, keeping capitals and dropping end punctuation.
export function words(s) { return String(s).replace(/[.?!,]/g, '').split(/\s+/).filter(Boolean); }

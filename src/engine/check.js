// Checks written Igbo. Tone marks are ignored (everyday Igbo is written without them).
// Dotted letters are required: a missing dot is reported as "close", with the reason.
const TONE = /[̀́̂̄̌]/g;   // grave, acute, circumflex, macron, caron
const DOTS = /[̣̇]/g;                       // dot below (ị ọ ụ), dot above (ṅ)

export function norm(s) {
  return String(s || '').normalize('NFD')
    .replace(/ñ/gi, 'ṅ')                  // ñ is an accepted spelling of ṅ
    .replace(TONE, '')
    .toLowerCase()
    .replace(/[.,!?;:"“”‘’'…()\-]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
const undot = (s) => s.replace(DOTS, '');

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

// Returns { result: 'correct' | 'close' | 'wrong', reason, expected }
export function checkWritten(given, accepted) {
  const g = norm(given);
  const list = accepted.filter(Boolean);
  if (!g) return { result: 'wrong', reason: 'empty', expected: list[0] };
  for (const a of list) if (norm(a) === g) return { result: 'correct', expected: a };
  for (const a of list) if (undot(norm(a)) === undot(g)) return { result: 'close', reason: 'dots', expected: a };
  for (const a of list) {
    const na = norm(a);
    const wa = na.split(' ').sort().join(' '), wg = g.split(' ').sort().join(' ');
    if (na.includes(' ') && wa === wg) return { result: 'wrong', reason: 'order', expected: a };
    if (na.length >= 5 && lev(undot(na), undot(g)) === 1) return { result: 'close', reason: 'typo', expected: a };
  }
  return { result: 'wrong', reason: 'different', expected: list[0] };
}

export const REASON_TEXT = {
  dots: 'Almost. Check the dotted letters: ị ọ ụ ṅ are separate letters in Igbo.',
  typo: 'Almost. One letter is off.',
  order: 'The words are right but the order is not.',
  different: 'Not quite.',
  empty: 'Type your answer first.'
};

// Words of a sentence for tile exercises, keeping capitals and dropping end punctuation.
export function words(s) { return String(s).replace(/[.?!,]/g, '').split(/\s+/).filter(Boolean); }

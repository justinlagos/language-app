// Content store. Everything the learner sees in the target language comes from content/<lang>/*.json.
// Inside the app, `ig` on an item, line or turn always means "the target-language text", whatever the
// language. Packs other than Igbo author that text under their own code (for example `yo`), and it is
// copied across on load, so screens and exercises stay language independent.
export const C = { lang: null, pack: null, items: {}, itemList: [], course: null, levels: [], units: {}, lessons: {}, lessonList: [], grammar: {}, convs: {}, convList: [], sounds: [], discovery: [], instructions: {} };

// Languages the app can teach, in the order they are offered.
export const LANGUAGES = [
  { id: 'ig', name: 'Igbo', native: 'Asụsụ Igbo', welcome: 'Nnọọ', welcomeItem: 'nnoo', status: 'available' },
  { id: 'yo', name: 'Yoruba', native: 'Èdè Yorùbá', welcome: 'Ẹ káàbọ̀', welcomeItem: 'e_kaabo', status: 'available' }
];
export const PLANNED = ['Hausa', 'Nigerian Pidgin', 'Twi', 'Swahili'];
export const language = (id) => LANGUAGES.find((l) => l.id === (id || C.lang)) || LANGUAGES[0];

async function j(path) { const r = await fetch(path, { cache: 'no-cache' }); if (!r.ok) throw new Error(path + ' ' + r.status); return r.json(); }
const nfc = (s) => (typeof s === 'string' ? s.normalize('NFC') : s);

export async function loadContent(lang = 'ig') {
  if (C.lang === lang && C.pack) return C;
  const base = `/content/${lang}/`;
  const [pack, items, course, grammar, convs, sounds, discovery, instr] = await Promise.all([
    j(base + 'pack.json'), j(base + 'items.json'), j(base + 'course.json'), j(base + 'grammar.json'),
    j(base + 'conversations.json'), j(base + 'sounds.json'), j(base + 'discovery.json'), j('/content/instructions.json')
  ]);
  const text = (o) => { if (o && o[lang] !== undefined && lang !== 'ig') o.ig = o[lang]; if (o) { o.ig = nfc(o.ig); if (o.toneMarked) o.toneMarked = nfc(o.toneMarked); if (o.frame) o.frame = nfc(o.frame); } return o; };
  C.lang = lang; C.pack = pack;
  const def = items.defaults || {};
  C.itemList = items.items.map((it) => text(Object.assign({ validation: def.validation, voice: def.voice || 'f1' }, it)));
  C.items = Object.fromEntries(C.itemList.map((x) => [x.id, x]));
  course.lessons.forEach((l) => (l.extra || []).forEach((a) => (a.lines || []).forEach(text)));
  convs.conversations.forEach((c) => c.turns.forEach(text));
  C.course = course; C.levels = course.levels;
  C.units = Object.fromEntries(course.units.map((u) => [u.id, u]));
  C.lessons = Object.fromEntries(course.lessons.map((l) => [l.id, l]));
  C.lessonList = course.units.flatMap((u) => u.lessons.map((id) => C.lessons[id]).filter(Boolean));
  C.grammar = Object.fromEntries(grammar.points.map((g) => [g.id, g]));
  C.convList = convs.conversations; C.convs = Object.fromEntries(convs.conversations.map((c) => [c.id, c]));
  C.sounds = sounds.sets; C.discovery = discovery.items; C.instructions = instr.lines;
  document.documentElement.dataset.lang = lang;
  return C;
}

export const item = (id) => C.items[id] || null;
export const lesson = (id) => C.lessons[id] || null;
export const unit = (id) => C.units[id] || null;
export const conv = (id) => C.convs[id] || null;
export const grammar = (id) => C.grammar[id] || null;
export const isBuilt = (l) => l && l.status !== 'in-preparation';
export const unitLessons = (u) => (u.lessons || []).map((id) => C.lessons[id]).filter(Boolean);

// Clip ids. Must match api/_lib/clips.js. Target-language clips carry the language code.
export const clip = {
  item: (id) => `${C.lang}:i.${id}`,
  conv: (cid, tid) => `${C.lang}:c.${cid}.${tid}`,
  line: (lid, aid, n) => `${C.lang}:l.${lid}.${aid}.${n}`,
  say: (key) => `e.${key}`
};

// Items a lesson introduces or revisits, in order, without duplicates.
export function lessonItems(l) { return [...new Set([...(l.items || []), ...(l.review || [])])].filter((id) => C.items[id]); }

// Personalised display text for frame items ("Aha m bụ {name}").
export function personal(it, learner) {
  if (!it || !it.frame || !learner) return it ? it.ig : '';
  const v = it.slot === 'name' ? learner.name : it.slot === 'place' ? learner.place : null;
  return v ? it.frame.replace(`{${it.slot}}`, v) : it.ig;
}

export function timeGreeting(h) {
  const g = (C.pack.greetingsByTime || []).find((x) => h >= x.from && h < x.to);
  return g ? C.items[g.item] : C.items[C.pack.hello] || C.itemList[0];
}

// Pack settings with safe defaults, so screens never need to know which language is loaded.
export const pack = {
  name: () => (C.pack && C.pack.name) || 'Igbo',
  keys: () => (C.pack && C.pack.keys) || ['ị', 'ọ', 'ụ', 'ṅ'],
  toneLabel: (t) => ((C.pack && C.pack.tones && C.pack.tones.labels) || { H: 'high', L: 'low', M: 'mid', D: 'downstep' })[t] || t,
  writesTones: () => !!(C.pack && C.pack.orthography && C.pack.orthography.toneMarksInEverydayText),
  sounds: () => (C.pack && C.pack.soundsLesson) || {}
};

// Content store. Everything the learner sees in Igbo comes from content/<lang>/*.json.
export const C = { lang: null, pack: null, items: {}, itemList: [], course: null, levels: [], units: {}, lessons: {}, lessonList: [], grammar: {}, convs: {}, convList: [], sounds: [], discovery: [], instructions: {} };

async function j(path) { const r = await fetch(path, { cache: 'no-cache' }); if (!r.ok) throw new Error(path + ' ' + r.status); return r.json(); }

export async function loadContent(lang = 'ig') {
  const base = `/content/${lang}/`;
  const [pack, items, course, grammar, convs, sounds, discovery, instr] = await Promise.all([
    j(base + 'pack.json'), j(base + 'items.json'), j(base + 'course.json'), j(base + 'grammar.json'),
    j(base + 'conversations.json'), j(base + 'sounds.json'), j(base + 'discovery.json'), j('/content/instructions.json')
  ]);
  C.lang = lang; C.pack = pack;
  const def = items.defaults || {};
  C.itemList = items.items.map((it) => Object.assign({ validation: def.validation, voice: def.voice || 'f1' }, it));
  C.items = Object.fromEntries(C.itemList.map((x) => [x.id, x]));
  C.course = course; C.levels = course.levels;
  C.units = Object.fromEntries(course.units.map((u) => [u.id, u]));
  C.lessons = Object.fromEntries(course.lessons.map((l) => [l.id, l]));
  C.lessonList = course.units.flatMap((u) => u.lessons.map((id) => C.lessons[id]).filter(Boolean));
  C.grammar = Object.fromEntries(grammar.points.map((g) => [g.id, g]));
  C.convList = convs.conversations; C.convs = Object.fromEntries(convs.conversations.map((c) => [c.id, c]));
  C.sounds = sounds.sets; C.discovery = discovery.items; C.instructions = instr.lines;
  return C;
}

export const item = (id) => C.items[id] || null;
export const lesson = (id) => C.lessons[id] || null;
export const unit = (id) => C.units[id] || null;
export const conv = (id) => C.convs[id] || null;
export const grammar = (id) => C.grammar[id] || null;
export const isBuilt = (l) => l && l.status !== 'in-preparation';
export const unitLessons = (u) => (u.lessons || []).map((id) => C.lessons[id]).filter(Boolean);

// Clip ids. Must match api/_lib/clips.js.
export const clip = {
  item: (id) => `i.${id}`,
  conv: (cid, tid) => `c.${cid}.${tid}`,
  line: (lid, aid, n) => `l.${lid}.${aid}.${n}`,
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
  return g ? C.items[g.item] : C.items.ndewo;
}

// Builds a lesson's activity sequence from its content, adapted to the learner.
// The same lesson produces a different sequence for a new adult, a receptive heritage
// speaker and a young child. Deterministic per seed, so a lesson resumes where it stopped.
import { C, item, lessonItems, pack } from './content.js';
import { words } from './check.js';
import { store } from '../core/store.js';

export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function shuffle(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; }

export function ageBand(learner) { return learner.age || (learner.kind === 'child' ? 'child' : 'adult'); }
export const isYoung = (learner) => ageBand(learner) === 'young';

// Meaning options: the right one plus distractors with different meanings.
export function meaningOptions(id, r, n = 3) {
  const t = item(id);
  const pool = C.itemList.filter((x) => x.id !== id && x.en !== t.en && !x.toneMarked && (x.type === t.type || (t.type !== 'word' && x.type !== 'word')));
  const pick = shuffle(pool, r).slice(0, n - 1).map((x) => x.en);
  return shuffle([t.en, ...pick], r);
}

// Tiles for sentence building: the words plus one or two distractors.
export function tiles(id, r) {
  const t = item(id);
  const w = words(t.ig);
  const extra = shuffle(C.itemList.filter((x) => x.type === 'word' && !x.toneMarked && !w.includes(x.ig)).map((x) => x.ig), r).slice(0, w.length > 3 ? 2 : 1);
  return shuffle([...w, ...extra], r);
}

function known(learner, id) {
  if ((learner.known || []).includes(id)) return true;
  const r = store.progress(learner.id).items[id];
  return !!(r && ((r.skills.listen && r.skills.listen.c) || (r.skills.read && r.skills.read.c)));
}

export function buildLesson(l, learner, seed) {
  const r = rng(seed || 1);
  const band = ageBand(learner);
  const young = band === 'young';
  const focus = learner.path === 'speaking-focus' && !young;
  // Receptive speakers understand before they can say: they try first, then hear the model.
  const assume = focus && ['receptive', 'conversational'].includes(learner.category);
  const acts = [];
  const add = (a) => acts.push(Object.assign({ key: `${a.type}:${a.item || a.id || acts.length}:${acts.length}` }, a));

  if (l.mode === 'conversation') { add({ type: 'conversation', conv: l.conversation }); return acts; }
  if (l.mode === 'checkpoint') return checkpoint(l, learner, r);
  if (l.mode === 'sounds') return sounds(l, learner, r);

  // Warm-up: bring back earlier items first (retrieval before new learning).
  (l.review || []).slice(0, 1).forEach((id) => add(young ? { type: 'listen', item: id, options: meaningOptions(id, r) } : { type: 'type', item: id, warmup: true }));

  const items = (l.items || []).filter((id) => item(id));
  for (let i = 0; i < items.length; i += 2) {
    const chunk = items.slice(i, i + 2);
    for (const id of chunk) {
      if (focus && (assume || known(learner, id))) add({ type: 'speak', item: id, answerFirst: true });
      else add({ type: 'intro', item: id, rate: !young });
    }
    // One comprehension check per pair, alternating listening and reading.
    if (!focus || (!assume && chunk.some((id) => !known(learner, id))) || i === 0) {
      const k = chunk[chunk.length - 1];
      const listenTurn = young || focus || (i / 2) % 2 === 0;
      add({ type: listenTurn ? 'listen' : 'read', item: k, options: meaningOptions(k, r) });
    }
  }
  if (young) {
    (l.speak || []).slice(0, 2).forEach((id) => add({ type: 'speak', item: id, young: true }));
    return acts;
  }
  if (l.grammar) add({ type: 'grammar-card', id: l.grammar, short: band === 'child' });
  (l.extra || []).filter((a) => a.type === 'grammar').forEach((a) => add(Object.assign({}, a)));
  if (!focus) (l.extra || []).filter((a) => a.type === 'situation').forEach((a) => add(Object.assign({}, a)));
  (l.build || []).forEach((id) => item(id) && add({ type: 'build', item: id, tiles: tiles(id, r) }));
  (l.type || []).slice(0, 2).forEach((id) => add({ type: 'type', item: id }));
  (l.gap || []).forEach((g) => add({ type: 'gap', item: g.item, word: g.word }));
  (l.extra || []).filter((a) => a.type === 'comprehension' || a.type === 'fix').forEach((a) => add(Object.assign({ lesson: l.id }, a)));
  (l.qa || []).slice(0, focus ? 2 : 1).forEach((q) => add({ type: 'respond', item: q.q, answers: q.a, personal: q.personal }));
  (l.speak || []).forEach((id) => add({ type: 'speak', item: id, answerFirst: true }));
  if (l.personal) add({ type: 'speak', item: l.personal.item, personal: l.personal.slot, answerFirst: true });
  return acts;
}

function sounds(l, learner, r) {
  const young = isYoung(learner);
  const sp = pack.sounds();
  const acts = [];
  const add = (a) => acts.push(Object.assign({ key: `${a.type}:${a.item || a.id}:${acts.length}` }, a));
  if (!young && sp.lettersNote) add({ type: 'grammar-card', id: sp.lettersNote });
  (sp.letterWords || []).filter(item).forEach((id) => add({ type: 'intro', item: id, rate: !young }));
  (l.extra || []).filter((a) => a.type === 'letter').forEach((a) => add(Object.assign({}, a)));
  if (!young && sp.toneNote) add({ type: 'grammar-card', id: sp.toneNote });
  (sp.toneSet || []).filter(item).forEach((id) => add({ type: 'intro', item: id, rate: !young, tone: true }));
  (l.extra || []).filter((a) => a.type === 'tone').forEach((a) => add(Object.assign({}, a)));
  return acts;
}

function checkpoint(l, learner, r) {
  const young = isYoung(learner);
  const c = l.check, acts = [];
  const add = (a) => acts.push(Object.assign({ key: `${a.type}:${a.item}:${acts.length}`, check: true }, a));
  c.listen.forEach((id) => add({ type: 'listen', item: id, options: meaningOptions(id, r), noHelp: true }));
  if (!young) {
    c.type.forEach((id) => add({ type: 'type', item: id, noHelp: true }));
    c.build.forEach((id) => add({ type: 'build', item: id, tiles: tiles(id, r), noHelp: true }));
  }
  c.speak.forEach((id) => add({ type: 'speak', item: id, answerFirst: true, young }));
  return acts;
}

// Short practice sets built from what the learner has met. Used by Practise and Today.
export function practiceSet(kind, learner, ids, seed) {
  const r = rng(seed || Date.now());
  const young = isYoung(learner);
  const pick = shuffle(ids.filter((id) => item(id) && !item(id).toneMarked), r);
  if (kind === 'listening') return pick.slice(0, 8).map((id, i) => ({ key: `listen:${id}:${i}`, type: 'listen', item: id, options: meaningOptions(id, r), rateChoice: true, slowFirst: i % 3 === 2 }));
  if (kind === 'building') return pick.filter((id) => words(item(id).ig).length >= 2).slice(0, 6).map((id, i) => ({ key: `build:${id}:${i}`, type: 'build', item: id, tiles: tiles(id, r) }));
  if (kind === 'recall') return pick.slice(0, 8).map((id, i) => ({ key: `type:${id}:${i}`, type: 'type', item: id }));
  if (kind === 'speaking') return pick.slice(0, 6).map((id, i) => ({ key: `speak:${id}:${i}`, type: 'speak', item: id, answerFirst: !young, young }));
  return [];
}

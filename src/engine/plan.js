// What the learner should do next: lesson availability, review sets and the daily plan.
import { C, lesson, unit, isBuilt, unitLessons, item, pack } from './content.js';
import { store } from '../core/store.js';
import { lessonState, dueItems, reviewSkill, profile, vocabulary, mistakes, SKILLS } from './learner.js';
import { buildLesson, meaningOptions, tiles, rng, shuffle, isYoung } from './builder.js';

const DONE = ['done', 'tested-out'];
export const SECONDS_PER_ACTIVITY = 25;

export function unitDone(lid, u) { const ls = unitLessons(u).filter(isBuilt); return ls.length > 0 && ls.every((l) => DONE.includes((lessonState(lid, l.id) || {}).status)); }
export function unitOpen(lid, u) { return (u.prerequisites || []).every((p) => unitDone(lid, unit(p))) || unitLessons(u).some((l) => lessonState(lid, l.id)); }

export function lessonStatus(lid, id) {
  const l = lesson(id); if (!l) return 'missing';
  if (!isBuilt(l)) return 'in-preparation';
  const s = lessonState(lid, id);
  if (s && DONE.includes(s.status)) return s.status;
  if (s && s.status === 'in-progress') return 'in-progress';
  const u = unit(l.unit);
  if (!unitOpen(lid, u)) return 'locked';
  const ls = unitLessons(u);
  const i = ls.findIndex((x) => x.id === id);
  if (i === 0) return 'available';
  const prev = ls[i - 1];
  return DONE.includes((lessonState(lid, prev.id) || {}).status) ? 'available' : 'locked';
}

export function nextLesson(lid) {
  const all = C.lessonList.filter(isBuilt);
  return all.find((l) => lessonStatus(lid, l.id) === 'in-progress') || all.find((l) => lessonStatus(lid, l.id) === 'available') || null;
}

export function lessonProgress(lid, l, learner) {
  const s = lessonState(lid, l.id);
  const total = s && s.total ? s.total : buildLesson(l, learner, 1).length;
  return { pos: (s && s.status === 'in-progress' && s.pos) || 0, total };
}

export function convStatus(lid, c) {
  const s = lessonState(lid, c.unlock);
  return s && DONE.includes(s.status) ? 'open' : 'locked';
}

// Review: due items, each practised through its weakest skill.
export function reviewSet(learner, max = 10, pool) {
  const lid = learner.id, r = rng(Date.now() % 100000);
  const young = isYoung(learner);
  const ids = shuffle(pool || dueItems(lid), r).slice(0, max);
  return ids.map((id, i) => {
    const sk = reviewSkill(lid, id, { young });
    const key = `rev:${id}:${i}`;
    if (sk === 'tone') { const others = (pack.sounds().toneSet || []).filter((x) => x !== id && item(x)); if (others.length) return { key, type: 'tone', pair: shuffle([id, others[Math.floor(r() * others.length)]], r), ask: id, review: true }; }
    if (sk === 'construct') return { key, type: 'build', item: id, tiles: tiles(id, r), review: true };
    if (sk === 'recall') return young ? { key, type: 'listen', item: id, options: meaningOptions(id, r), review: true } : { key, type: 'type', item: id, review: true };
    if (sk === 'speak') return { key, type: 'speak', item: id, answerFirst: !young, young, review: true };
    return { key, type: 'listen', item: id, options: meaningOptions(id, r), review: true };
  });
}

// Phrases the learner got wrong more than once in the last 30 days, practised through their weakest skill.
export function mistakeItems(lid) { return [...new Set(mistakes(lid).map((m) => m.item))].filter((id) => item(id)); }
export function mistakeSet(learner, max = 8) { return reviewSet(learner, max, mistakeItems(learner.id)).map((a) => Object.assign(a, { review: false, mistakes: true })); }

export function practiceKinds(learner) {
  const v = vocabulary(learner.id);
  const sentences = v.met.filter((id) => item(id) && item(id).type === 'sentence');
  return { met: v.met, sentences };
}

// Weakest measured skill, used for a specific recommendation. Null when there is not enough evidence.
export function weakest(lid) {
  const p = profile(lid);
  const scored = Object.keys(SKILLS).filter((k) => p[k].pct !== null && k !== 'tone').sort((a, b) => p[a].pct - p[b].pct);
  return scored.length ? { skill: scored[0], pct: p[scored[0]].pct, n: p[scored[0]].n } : null;
}

export function todayPlan(learner) {
  const lid = learner.id;
  const minutes = learner.minutes || 10;
  const young = isYoung(learner);
  const due = dueItems(lid);
  const next = nextLesson(lid);
  const v = vocabulary(lid);
  const out = [];
  if (next) {
    const pr = lessonProgress(lid, next, learner);
    out.push({ kind: 'lesson', lesson: next, unit: unit(next.unit), pos: pr.pos, total: pr.total, min: Math.max(1, Math.round(((pr.total - pr.pos) * SECONDS_PER_ACTIVITY) / 60)), href: `#/lesson/${next.id}` });
  }
  if (due.length) out.push({ kind: 'review', count: due.length, min: Math.max(1, Math.round((Math.min(due.length, 10) * 20) / 60)), href: '#/review' });
  if (!young && minutes >= 10 && v.met.length >= 4) {
    const conv = C.convList.find((c) => convStatus(lid, c) === 'open' && !(store.progress(lid).convs[c.id] || {}).done);
    out.push(conv ? { kind: 'conversation', conv, min: conv.minutes, href: `#/speak/${conv.id}` } : { kind: 'speaking', min: 3, href: '#/practise/speaking' });
  }
  if (minutes >= 15 && v.met.length >= 4) out.push({ kind: 'listening', min: 3, href: '#/practise/listening' });
  if (young && v.met.length >= 3 && !due.length) out.push({ kind: 'speaking', min: 2, href: '#/practise/speaking' });
  // Unfinished lesson first; otherwise a large review backlog comes before new material.
  if (out[0] && out[0].kind === 'lesson' && out[0].pos === 0 && due.length >= 8) out.unshift(out.splice(1, 1)[0]);
  return out;
}

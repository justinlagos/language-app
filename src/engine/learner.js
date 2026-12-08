// The learner model. Every metric the app shows is computed here from recorded attempts.
// Nothing is estimated or invented: below the evidence threshold a skill reads "not enough practice yet".
import { store } from '../core/store.js';
import { now, dayKey, addDays, daysBetween } from '../core/clock.js';
import { C } from './content.js';

export const INTERVALS = [1, 3, 7, 16, 35];
export const MIN_EVIDENCE = 8;
const SCORED = ['recognise', 'recall', 'listen', 'read', 'construct', 'grammar', 'tone'];

export const SKILLS = {
  listen: { label: 'Listening comprehension', short: 'Listening', what: 'Understanding the spoken language without seeing it.' },
  read: { label: 'Vocabulary recognition', short: 'Recognition', what: 'Knowing what written words and phrases mean.' },
  recall: { label: 'Independent recall', short: 'Recall', what: 'Producing the phrase from the English, without options.' },
  construct: { label: 'Sentence construction', short: 'Sentences', what: 'Putting words together in the right order.' },
  grammar: { label: 'Grammar', short: 'Grammar', what: 'Applying rules such as word order.' },
  tone: { label: 'Tone perception', short: 'Tone', what: 'Hearing which tone pattern a word has. This is listening, not pronunciation.' }
};

const P = (lid) => store.progress(lid);
const blankItem = () => ({ first: null, last: null, skills: {}, speak: { model: 0, independent: 0, said: 0, close: 0, notyet: 0 }, srs: { step: -1, due: null, lapses: 0, reps: 0, lastDay: null } });

export function itemState(lid, id) { return P(lid).items[id] || null; }

// Exposure: the learner has met the item. Schedules a first review for tomorrow.
export function expose(lid, ids) {
  const today = dayKey();
  store.update((d) => {
    const p = store.progress(lid);
    for (const id of ids) {
      const r = p.items[id] || (p.items[id] = blankItem());
      if (!r.first) { r.first = now(); r.srs.due = addDays(today, 1); }
      r.last = now();
    }
  });
}

// One scored attempt. ok: true | false | 'close'.
export function record(lid, { item, skill, ok, reason, given, ctx }) {
  const today = dayKey(), t = now();
  store.update((d) => {
    const p = store.progress(lid);
    const r = item ? (p.items[item] || (p.items[item] = blankItem())) : null;
    const review = !!(r && r.last && daysBetween(dayKey(r.last), today) >= 1);
    p.attempts.push({ t, day: today, skill, item: item || null, ok, reason: reason || null, given: given ? String(given).slice(0, 80) : undefined, ctx: ctx || null, review });
    if (p.attempts.length > 3000) p.attempts.splice(0, p.attempts.length - 3000);
    if (!r) return;
    if (!r.first) r.first = t;
    r.last = t;
    const s = r.skills[skill] || (r.skills[skill] = { c: 0, n: 0 });
    s.n++; if (ok === true) s.c++; else if (ok === 'close') s.c += 0.5;
    if (SCORED.includes(skill)) schedule(r, ok, today);
  });
}

function schedule(r, ok, today) {
  const srs = r.srs;
  if (ok === false) { srs.step = 0; srs.lapses++; srs.due = addDays(today, 1); srs.lastDay = today; return; }
  if (ok !== true) return;
  if (srs.lastDay === today) return; // one step per day, however many times it is practised
  srs.step = Math.min(srs.step + 1, INTERVALS.length - 1);
  srs.reps++; srs.lastDay = today;
  srs.due = addDays(today, INTERVALS[srs.step]);
}

// Speaking: never marked by the app. Records what the learner did and how they rated it.
// rating: 'said' | 'close' | 'notyet' | null (children: not rated)
export function recordSpeech(lid, { item, modelFirst, rating, ctx }) {
  const today = dayKey(), t = now();
  store.update((d) => {
    const p = store.progress(lid);
    const r = item ? (p.items[item] || (p.items[item] = blankItem())) : null;
    p.attempts.push({ t, day: today, skill: 'speak', item: item || null, ok: null, rating: rating || null, modelFirst: !!modelFirst, ctx: ctx || null });
    if (!r) return;
    if (!r.first) { r.first = t; r.srs.due = addDays(today, 1); }
    r.last = t;
    if (modelFirst) r.speak.model++; else r.speak.independent++;
    if (rating) r.speak[rating === 'notyet' ? 'notyet' : rating]++;
  });
}

export function addTime(lid, seconds) {
  const k = dayKey();
  store.update((d) => { const p = store.progress(lid); const x = p.days[k] || (p.days[k] = { s: 0, a: 0 }); x.s += Math.min(seconds, 120); x.a++; });
}
export function setLast(lid, last) { store.update(() => { store.progress(lid).last = Object.assign({ at: now() }, last); }); }

export function dueItems(lid) {
  const today = dayKey();
  return Object.entries(P(lid).items).filter(([id, r]) => r.srs.due && r.srs.due <= today && C.items[id]).map(([id]) => id);
}

// Which exercise a review should use for an item: its weakest demonstrated skill.
export function reviewSkill(lid, id, opts = {}) {
  const r = P(lid).items[id];
  const it = C.items[id];
  if (!r) return 'listen';
  const acc = (k) => { const s = r.skills[k]; return s && s.n ? s.c / s.n : null; };
  if (it && it.tones && C.items[id].toneMarked) return 'tone';
  if (opts.young) return 'listen';
  const rec = acc('recall');
  if (acc('listen') === null && acc('read') === null) return 'listen';
  if (rec === null || rec < 0.75) return it && it.ig.split(' ').length >= 3 && !opts.noBuild ? 'construct' : 'recall';
  return r.speak.independent < 2 ? 'speak' : 'recall';
}

function recent(lid, filter, n = 60) {
  const a = P(lid).attempts.filter(filter);
  return a.slice(-n);
}

// Skill profile. Percentages only with enough evidence, always with the count.
export function profile(lid) {
  const out = {};
  for (const k of Object.keys(SKILLS)) {
    const keys = k === 'read' ? ['read', 'recognise'] : [k];
    const a = recent(lid, (x) => keys.includes(x.skill) && x.ok !== null && x.ok !== undefined);
    const score = a.reduce((s, x) => s + (x.ok === true ? 1 : x.ok === 'close' ? 0.5 : 0), 0);
    out[k] = { n: a.length, pct: a.length >= MIN_EVIDENCE ? Math.round((score / a.length) * 100) : null };
  }
  const sp = P(lid).attempts.filter((x) => x.skill === 'speak');
  const conv = P(lid).attempts.filter((x) => x.skill === 'converse');
  out.speak = { n: sp.length, independent: sp.filter((x) => !x.modelFirst).length, said: sp.filter((x) => x.rating === 'said').length, close: sp.filter((x) => x.rating === 'close').length, notyet: sp.filter((x) => x.rating === 'notyet').length };
  out.speak.pct = sp.length >= MIN_EVIDENCE ? Math.round((out.speak.independent / sp.length) * 100) : null;
  out.converse = { n: conv.length, independent: conv.filter((x) => x.ok === true && !(x.ctx && x.ctx.helped)).length };
  out.converse.pct = conv.length >= MIN_EVIDENCE ? Math.round((out.converse.independent / conv.length) * 100) : null;
  const rev = recent(lid, (x) => x.review && x.ok !== null && x.ok !== undefined);
  out.retention = { n: rev.length, pct: rev.length >= MIN_EVIDENCE ? Math.round((rev.filter((x) => x.ok === true).length / rev.length) * 100) : null };
  return out;
}

// Share of right answers across several skills (close counts half), from the most recent 60.
export function accuracy(lid, skills) {
  const a = recent(lid, (x) => skills.includes(x.skill) && x.ok !== null && x.ok !== undefined);
  return a.length ? a.reduce((s, x) => s + (x.ok === true ? 1 : x.ok === 'close' ? 0.5 : 0), 0) / a.length : 0;
}

export function vocabulary(lid) {
  const items = P(lid).items;
  const met = [], recognised = [], recalled = [], spoken = [];
  for (const [id, r] of Object.entries(items)) {
    if (!C.items[id]) continue;
    met.push(id);
    const ok = (k) => r.skills[k] && r.skills[k].c >= 1;
    if (ok('listen') || ok('read') || ok('recognise')) recognised.push(id);
    if (ok('recall') || ok('construct')) recalled.push(id);
    if (r.speak.independent > 0) spoken.push(id);
  }
  return { met, recognised, recalled, spoken };
}

export function mistakes(lid, days = 30) {
  const since = now() - days * 86400000;
  const groups = {};
  for (const a of P(lid).attempts) {
    if (a.t < since || !a.item || (a.ok !== false && a.ok !== 'close')) continue;
    const k = a.item + '|' + (a.reason || a.skill);
    (groups[k] = groups[k] || { item: a.item, reason: a.reason, skill: a.skill, n: 0, last: 0 }).n++;
    groups[k].last = Math.max(groups[k].last, a.t);
  }
  return Object.values(groups).filter((g) => g.n >= 2).sort((a, b) => b.n - a.n);
}

export function activity(lid, days = 14) {
  const p = P(lid), today = dayKey(), out = [];
  for (let i = days - 1; i >= 0; i--) { const k = addDays(today, -i); out.push({ day: k, s: (p.days[k] && p.days[k].s) || 0 }); }
  return out;
}

export function lessonState(lid, id) { return P(lid).lessons[id] || null; }
export function setLesson(lid, id, patch) { store.update((d) => { const p = store.progress(lid); p.lessons[id] = Object.assign({}, p.lessons[id], patch); }); }
export function completedLessons(lid) { return Object.entries(P(lid).lessons).filter(([, s]) => s.status === 'done' || s.status === 'tested-out').map(([id]) => id); }

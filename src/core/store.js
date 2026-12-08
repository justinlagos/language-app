// Learner data repository. The app talks only to this interface.
// LocalRepository keeps data on this device. A server-backed repository
// (accounts, sync across devices) can replace it without touching screens.
const KEY = 'nnoo.v2';
const SCHEMA = 2;

function blank() {
  return {
    schema: SCHEMA,
    family: { id: uid(), createdAt: Date.now(), settings: { keepRecordings: false, reducedMotion: 'system', showEnglish: true, childMinutes: 10, childMic: true, sounds: true, haptics: true } },
    learners: [],
    activeLearnerId: null,
    progress: {},
    testing: { dayOffset: 0 }
  };
}
export function blankProgress() { return { items: {}, lessons: {}, convs: {}, attempts: [], days: {}, discovery: null, last: null }; }
export function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }

class LocalRepository {
  constructor() { this.data = this.load(); this.listeners = new Set(); }
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      const d = JSON.parse(raw);
      if (d.schema !== SCHEMA) return blank();
      return d;
    } catch (e) { return blank(); }
  }
  persist() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); this.lastError = null; }
    catch (e) { this.lastError = 'Progress could not be saved on this device. Storage may be full or blocked.'; }
    this.listeners.forEach((fn) => fn(this.data));
  }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  get() { return this.data; }
  update(fn) { fn(this.data); this.persist(); }

  learners() { return this.data.learners; }
  learner(id) { return this.data.learners.find((l) => l.id === (id || this.data.activeLearnerId)) || null; }
  addLearner(l) {
    const learner = Object.assign({ id: uid(), createdAt: Date.now(), lastActiveAt: Date.now(), language: 'ig', dialect: 'standard' }, l);
    this.update((d) => { d.learners.push(learner); d.activeLearnerId = learner.id; d.progress[learner.language && learner.language !== 'ig' ? `${learner.id}:${learner.language}` : learner.id] = blankProgress(); });
    return learner;
  }
  updateLearner(id, patch) { this.update((d) => { const l = d.learners.find((x) => x.id === id); if (l) Object.assign(l, patch); }); }
  setActive(id) { this.update((d) => { d.activeLearnerId = id; const l = d.learners.find((x) => x.id === id); if (l) l.lastActiveAt = Date.now(); }); }
  // Progress is kept per learner and per language, so one person can learn Igbo and Yoruba
  // without the two mixing. Igbo keeps the original key, so earlier progress carries over.
  pkey(id) { const k = id || this.data.activeLearnerId; const l = this.data.learners.find((x) => x.id === k); return l && l.language && l.language !== 'ig' ? `${k}:${l.language}` : k; }
  progress(id) { const k = this.pkey(id); return this.data.progress[k] || (this.data.progress[k] = blankProgress()); }
  languagesFor(id) { return Object.keys(this.data.progress).filter((k) => k === id || k.startsWith(id + ':')).map((k) => (k.includes(':') ? k.split(':')[1] : 'ig')); }
  settings() { return Object.assign({ sounds: true, haptics: true }, this.data.family.settings); }
  setSetting(k, v) { this.update((d) => { d.family.settings[k] = v; }); }
  deleteLearner(id) { this.update((d) => { d.learners = d.learners.filter((l) => l.id !== id); Object.keys(d.progress).forEach((k) => { if (k === id || k.startsWith(id + ':')) delete d.progress[k]; }); if (d.activeLearnerId === id) d.activeLearnerId = d.learners[0] ? d.learners[0].id : null; }); }
  deleteAll() { this.data = blank(); try { localStorage.removeItem(KEY); } catch (e) {} this.persist(); }
  exportAll() { return JSON.stringify(this.data, null, 2); }
}

export const store = new LocalRepository();

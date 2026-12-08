import { store } from './store.js';
// One place for "today", so spaced review can be tested with a day offset.
export function now() { return Date.now() + (store.get().testing.dayOffset || 0) * 86400000; }
export function dayKey(t) {
  const d = new Date(t == null ? now() : t);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export function addDays(key, n) { const d = new Date(key + 'T12:00:00'); d.setDate(d.getDate() + n); return dayKey(d.getTime()); }
export function daysBetween(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000); }
export function hour() { return new Date(now()).getHours(); }

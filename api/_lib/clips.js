// Builds the list of every line the app is allowed to speak, from the content files.
// /api/tts only accepts ids from this index, so it cannot be used to voice arbitrary text.
// Id scheme (shared with src/engine/content.js):
//   i.<itemId>                  an item, in its voice role
//   c.<conversationId>.<turnId> a partner line in a guided conversation
//   l.<lessonId>.<activityId>.<n> a line in a listening passage
//   e.<key>                     a spoken English instruction (young children)
const items = require('../../content/ig/items.json');
const course = require('../../content/ig/course.json');
const convs = require('../../content/ig/conversations.json').conversations;
const instructions = require('../../content/instructions.json').lines;

const VOICE_ROLES = ['f1', 'm1', 'en'];
const clean = (s) => String(s || '').replace(/…/g, '').replace(/\{[a-z]+\}/g, '').replace(/\s+/g, ' ').trim();

let INDEX = null;
function build() {
  const ix = {};
  const add = (id, text, lang, voice) => { const t = clean(text); if (t) ix[id] = { text: t, lang, voice: VOICE_ROLES.includes(voice) ? voice : 'f1' }; };
  const defVoice = (items.defaults && items.defaults.voice) || 'f1';
  for (const it of items.items) add(`i.${it.id}`, it.toneMarked || it.ig, 'ig', it.voice || defVoice);
  for (const l of course.lessons) {
    for (const a of l.extra || []) {
      if (a.type === 'comprehension') a.lines.forEach((ln, n) => add(`l.${l.id}.${a.id}.${n}`, ln.ig, 'ig', ln.v));
    }
  }
  for (const c of convs) for (const t of c.turns) if (t.who === 'partner') add(`c.${c.id}.${t.id}`, t.ig, 'ig', c.voice);
  for (const [k, v] of Object.entries(instructions)) add(`e.${k}`, v, 'en', 'en');
  return ix;
}
function getClip(id) { if (!INDEX) INDEX = build(); return INDEX[id] || null; }
function count() { if (!INDEX) INDEX = build(); return Object.keys(INDEX).length; }
module.exports = { getClip, count, VOICE_ROLES };

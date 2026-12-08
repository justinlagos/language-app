// Builds the list of every line the app is allowed to speak, from the content files.
// /api/tts only accepts ids from this index, so it cannot be used to voice arbitrary text.
// Id scheme (shared with src/engine/content.js):
//   <lang>:i.<itemId>                  an item, in its voice role
//   <lang>:c.<conversationId>.<turnId> a partner line in a guided conversation
//   <lang>:l.<lessonId>.<activityId>.<n> a line in a listening passage
//   e.<key>                            a spoken English instruction (young children)
// Inside each pack, target-language text is under `ig` for Igbo and under the language code otherwise.
const LANGS = ['ig', 'yo'];
const packs = {
  ig: { items: require('../../content/ig/items.json'), course: require('../../content/ig/course.json'), convs: require('../../content/ig/conversations.json').conversations },
  yo: { items: require('../../content/yo/items.json'), course: require('../../content/yo/course.json'), convs: require('../../content/yo/conversations.json').conversations }
};
const instructions = require('../../content/instructions.json').lines;

const VOICE_ROLES = ['f1', 'm1', 'en'];
const clean = (s) => String(s || '').replace(/…/g, '').replace(/\{[a-z]+\}/g, '').replace(/\s+/g, ' ').trim().normalize('NFC');

let INDEX = null;
function build() {
  const ix = {};
  const add = (id, text, lang, voice) => { const t = clean(text); if (t) ix[id] = { text: t, lang, voice: VOICE_ROLES.includes(voice) ? voice : 'f1' }; };
  for (const lang of LANGS) {
    const { items, course, convs } = packs[lang];
    const txt = (o) => (lang === 'ig' ? o.ig : o[lang] !== undefined ? o[lang] : o.ig);
    const defVoice = (items.defaults && items.defaults.voice) || 'f1';
    for (const it of items.items) add(`${lang}:i.${it.id}`, it.toneMarked || txt(it), lang, it.voice || defVoice);
    for (const l of course.lessons) {
      for (const a of l.extra || []) {
        if (a.type === 'comprehension') a.lines.forEach((ln, n) => add(`${lang}:l.${l.id}.${a.id}.${n}`, txt(ln), lang, ln.v));
      }
    }
    for (const c of convs) for (const t of c.turns) if (t.who === 'partner') add(`${lang}:c.${c.id}.${t.id}`, txt(t), lang, c.voice);
  }
  for (const [k, v] of Object.entries(instructions)) add(`e.${k}`, v, 'en', 'en');
  return ix;
}
function getClip(id) { if (!INDEX) INDEX = build(); return INDEX[id] || null; }
function count() { if (!INDEX) INDEX = build(); return Object.keys(INDEX).length; }
module.exports = { getClip, count, VOICE_ROLES, LANGS };

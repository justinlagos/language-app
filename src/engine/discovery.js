// Optional proficiency check. Places the learner from what they actually did, combined with
// what they said about themselves. The result explains itself and can be changed later.
import { C, lesson } from './content.js';

export const COMPREHENSION = [
  { id: 'none', title: 'None yet', detail: 'I am starting from the beginning.' },
  { id: 'words', title: 'A few words', detail: 'I know some greetings and single words.' },
  { id: 'much', title: 'I understand a lot', detail: 'I follow most everyday conversation.' },
  { id: 'fluent', title: 'I understand nearly everything', detail: 'Including fast speech between family members.' }
];
export const SPEAKING = [
  { id: 'none', title: 'Not at all', detail: 'I do not speak Igbo.' },
  { id: 'words', title: 'Single words', detail: 'I can say a few words or greetings.' },
  { id: 'answers-english', title: 'I understand, but answer in English', detail: 'Replying in Igbo is the hard part.' },
  { id: 'conversation', title: 'I can hold a conversation', detail: 'With some effort or mistakes.' }
];
export const MOTIVATIONS = [
  { id: 'family', title: 'Speak with family' },
  { id: 'children', title: 'Pass it on to my children' },
  { id: 'heritage', title: 'Connect with my heritage' },
  { id: 'travel', title: 'Travel to Nigeria' },
  { id: 'school', title: 'School or study' },
  { id: 'other', title: 'Another reason' }
];
export const COMMITMENT = [5, 10, 15, 20];

// answers: [{ id, ok }] from the check. self: { comp, speak }
export function place({ answers = [], self }) {
  const byId = Object.fromEntries(answers.map((a) => [a.id, a]));
  const items = C.discovery;
  const listenItems = items.filter((x) => x.skill === 'listen' || x.skill === 'read');
  const prodItems = items.filter((x) => x.skill === 'construct' || x.skill === 'recall');
  const lis = listenItems.filter((x) => byId[x.id]).map((x) => byId[x.id].ok);
  const prod = prodItems.filter((x) => byId[x.id]).map((x) => byId[x.id].ok);
  const spoke = items.filter((x) => x.skill === 'speak' && byId[x.id]).map((x) => byId[x.id].rating);
  const lisScore = lis.filter(Boolean).length, prodScore = prod.filter(Boolean).length;
  const tookCheck = answers.length > 0;

  const strongListening = tookCheck ? lisScore >= 6 : ['much', 'fluent'].includes(self.comp);
  const weakProduction = tookCheck ? prodScore <= 1 || spoke.includes('notyet') : ['none', 'words', 'answers-english'].includes(self.speak);
  const strongProduction = tookCheck ? prodScore >= 3 && spoke.includes('said') : self.speak === 'conversation';

  let category, path = 'standard';
  if (strongListening && weakProduction) { category = 'receptive'; path = 'speaking-focus'; }
  else if (strongListening && strongProduction) { category = 'conversational'; path = 'speaking-focus'; }
  else if ((tookCheck && lisScore >= 3) || self.comp === 'words') category = 'some';
  else category = 'new';

  // Items understood in the check feed the learner model as known, so lessons skip re-teaching them.
  const known = items.filter((x) => byId[x.id] && byId[x.id].ok && (x.skill === 'listen' || x.skill === 'read')).map((x) => x.item);
  // Test-out: lessons whose check items were all understood. Speaking-focus learners still do them,
  // in speaking mode, unless their production was also strong.
  const testedOut = category === 'conversational'
    ? [...new Set(items.filter((x) => byId[x.id] && byId[x.id].ok).map((x) => x.unit))].filter((id) => lesson(id) && lesson(id).unit === 'u1')
    : [];

  const label = { new: 'New to Igbo', some: 'Early learner', receptive: 'Receptive speaker', conversational: 'Conversational speaker' }[category];
  const explain = {
    new: 'You will start at the beginning, hearing each phrase before you use it.',
    some: 'You will start at the beginning, and phrases you already know will move quickly.',
    receptive: 'You understand far more than you can say. Your lessons focus on producing Igbo: you try first, then hear it. Recognition drills for things you already know are skipped.',
    conversational: 'You can already produce Igbo. Lessons you showed you know are marked as known, and the rest focus on speaking and accuracy.'
  }[category];
  return { category, label, explain, path, known, testedOut, listening: { ok: lisScore, n: lis.length }, production: { ok: prodScore, n: prod.length }, spoke, tookCheck };
}

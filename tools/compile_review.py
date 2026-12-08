"""Combines exported screen JSON into one spec file and a findings summary."""
import json, glob, re, sys
META = {
 'today': ('Personal daily plan', 'Know what to do now, where I stopped and what is due', 'Continuity: resume the next objective and keep review on schedule'),
 'learn': ('Curriculum overview', 'See the whole path and where I am on it', 'Makes levels, outcomes and progression visible'),
 'unit': ('Unit detail', 'See objectives, lessons and grammar for a unit', 'States what the learner will be able to do and in what order'),
 'speak': ('Speaking hub', 'Choose a conversation or speaking drill', 'Moves learners from recognition to production'),
 'practise': ('Practice hub', 'Review due phrases or train one skill', 'Spaced retrieval and skill-specific practice'),
 'studio': ('Pronunciation Studio index', 'Pick a sound, tone set or phrase to practise', 'Dotted vowels and tone, taught explicitly'),
 'studio-word': ('Pronunciation Studio word', 'Compare my pitch with a reference', 'Tone awareness without a fabricated score'),
 'library': ('My vocabulary', 'See what I have met, recognise, recall and say', 'Makes retention and production visible per phrase'),
 'dictionary': ('Dictionary', 'Look up any word with audio', 'Reference with honest content status'),
 'grammar': ('Grammar note', 'Understand one rule with examples I can hear', 'Explicit grammar for sentence construction'),
 'progress': ('Progress', 'See what I can do, measured from my answers', 'Multidimensional learner model with evidence thresholds'),
 'family': ('Family', 'Manage profiles and children\'s settings', 'Parental oversight and privacy'),
 'settings': ('Settings', 'Change my details, aim, focus and data', 'Learner control of path and data'),
 'status': ('Voice and content status', 'See what genuinely works in this build', 'Honesty about provisional audio and unreviewed content'),
 'profiles': ('Learner switcher', 'Switch to another family member', 'Separate progress per person'),
 'listen and repeat': ('Exercise: listen and repeat', 'Hear a new phrase, repeat it, rate myself', 'First exposure with a spoken model'),
 'listen': ('Exercise: listen and choose', 'Identify the meaning from audio alone', 'Listening comprehension'),
 'read': ('Exercise: read and choose', 'Identify the meaning of written Igbo', 'Reading and recognition'),
 'in context': ('Exercise: situation', 'Choose what to say in a situation', 'Pragmatic use'),
 'write it in igbo': ('Exercise: write', 'Produce the Igbo from English', 'Independent recall and spelling with dotted letters'),
 'say it in igbo': ('Exercise: speak', 'Say the Igbo before hearing it', 'Speaking independence'),
 'warm up from memory': ('Exercise: warm-up recall', 'Retrieve earlier phrases before new learning', 'Retrieval practice'),
 'how it works': ('Grammar note in lesson', 'Read a short rule with audio examples', 'Explicit grammar'),
 'grammar': ('Exercise: grammar application', 'Choose the correct form', 'Grammar'),
 'build the sentence': ('Exercise: build', 'Put words in order', 'Sentence construction'),
 'fill the gap': ('Exercise: missing word', 'Type the missing word', 'Recall in context'),
 'listening': ('Exercise: audio comprehension', 'Understand a short exchange', 'Listening comprehension of connected speech'),
 'question and answer': ('Exercise: question and response', 'Answer a spoken question out loud', 'Conversational response'),
 'conversation': ('Guided conversation', 'Hold a short conversation by voice', 'Turn-taking and independent production'),
 'your turn': ('Young child: say it', 'Say the word after hearing it', 'Speaking with a model'),
 'review': ('Review session item', 'Retrieve a due phrase', 'Spaced repetition'),
 'review from memory': ('Review: write from memory', 'Produce a due phrase', 'Spaced retrieval'),
 'review say it': ('Review: say it', 'Say a due phrase', 'Spaced spoken retrieval'),
}
def meta(name):
    n = re.sub(r'^[a-z0-9]+-ex-\d+-', '', name).replace('-', ' ')
    for k, v in META.items():
        if n == k or name == k: return v
    return ('', '', '')
specs, findings = [], []
for f in sorted(glob.glob(sys.argv[1] + '/*.json')) + sorted(glob.glob(sys.argv[2] + '/*-ex-*.json')) + sorted(glob.glob(sys.argv[3] + '/*-ex-*.json')):
    d = json.load(open(f))
    if 'recording' in d['screen']: continue
    p, u, e = meta(d['screen'])
    d = dict(screen=d['screen'], purpose=p, userObjective=u, educationalObjective=e, **{k: v for k, v in d.items() if k != 'screen'})
    specs.append(d)
    fl = d['contrastFailures'] + d['interactive']['belowTargetSize'] + d['interactive']['unnamed']
    findings.append((d['screen'], len(d['contrastFailures']), len(d['interactive']['belowTargetSize']), len(d['interactive']['unnamed']), d['interactive']['belowTargetSize'][:3], d['interactive']['unnamed'][:3]))
json.dump({'generated': 'from rendered screens at 390x844', 'screens': specs}, open(sys.argv[4], 'w'), ensure_ascii=False, indent=1)
for s in findings: print(s)
print(len(specs), 'screens')

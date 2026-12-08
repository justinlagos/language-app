# Checks both language packs against the curriculum rules.
# Usage: python3 -I tools/content_check.py [repo root]
# Fails (exit 1) on missing metadata, broken references, text that is not NFC, or a theme order
# that differs between languages.
import json, sys, unicodedata, os

root = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LESSON_FIELDS = ['id', 'unit', 'n', 'title', 'objective', 'canDo', 'prerequisites', 'assessment', 'dialect', 'version', 'validation']
problems, themes = [], {}

def nfc(where, s):
    if isinstance(s, str) and unicodedata.normalize('NFC', s) != s:
        problems.append(f'{where}: text is not NFC: {s!r}')

def walk(where, v):
    if isinstance(v, dict):
        for k, x in v.items(): walk(f'{where}.{k}', x)
    elif isinstance(v, list):
        for i, x in enumerate(v): walk(f'{where}[{i}]', x)
    else:
        nfc(where, v)

for lang in ('ig', 'yo'):
    base = f'{root}/content/{lang}'
    course = json.load(open(f'{base}/course.json'))
    items = {it['id']: it for it in json.load(open(f'{base}/items.json'))['items']}
    for name in os.listdir(base):
        if name.endswith('.json'): walk(f'{lang}/{name}', json.load(open(f'{base}/{name}')))
    units = course['units']
    themes[lang] = [u['title'] for u in units]
    lessons = {l['id']: l for l in course['lessons']}
    if len(units) != 12: problems.append(f'{lang}: {len(units)} units, expected 12')
    for u in units:
        for p in u.get('prerequisites', []):
            if p not in {x['id'] for x in units}: problems.append(f'{lang}/{u["id"]}: unknown prerequisite unit {p}')
        for lid in u.get('lessons', []):
            if lid not in lessons: problems.append(f'{lang}/{u["id"]}: lesson {lid} listed but not defined')
    for l in course['lessons']:
        miss = [f for f in LESSON_FIELDS if f not in l]
        if miss: problems.append(f'{lang}/{l["id"]}: missing {", ".join(miss)}')
        for p in l.get('prerequisites', []):
            if p not in lessons: problems.append(f'{lang}/{l["id"]}: prerequisite {p} is not a lesson')
        for it in l.get('items', []):
            if it not in items: problems.append(f'{lang}/{l["id"]}: unknown item {it}')
        v = l.get('validation') or {}
        if v.get('status') == 'approved' and not v.get('reviewedBy'):
            problems.append(f'{lang}/{l["id"]}: marked approved without a named reviewer')
    print(f'{lang}: {len(units)} units, {len(lessons)} lessons, {len(items)} items, {sum(1 for l in course["lessons"] if (l.get("validation") or {}).get("status") != "approved")} lessons unreviewed')

if themes.get('ig') != themes.get('yo'):
    problems.append('theme order differs between Igbo and Yoruba')
for p in problems: print('PROBLEM', p)
print('ok' if not problems else f'{len(problems)} problems')
sys.exit(1 if problems else 0)

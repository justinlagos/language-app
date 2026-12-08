# Design review export. Renders every major screen and state at each test width and writes the
# measured values to JSON, with a screenshot per screen. Findings come only from rules applied to
# measured values (contrast, target size, overflow, overlap, tokens, names, focus); no scores.
# Usage: python3 -I tools/review_export.py <base url> <out dir> [widths]
import asyncio, json, os, sys
from playwright.async_api import async_playwright

BASE, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2]
WIDTHS = [int(x) for x in (sys.argv[3] if len(sys.argv) > 3 else '320,375,390,430,768,1024,1440,1920').split(',')]
ONLY = os.environ.get('ONLY')

# Seeded learners. 'kay' is an adult learning Yoruba, part way through Unit 1, with real attempts.
SEED = r"""(kind) => { const now = Date.now(); const id = 'rev';
 const lang = kind === 'ig' ? 'ig' : 'yo'; const k = lang === 'ig' ? id : id + ':' + lang;
 const young = kind === 'young';
 const d = { schema: 2, family: { id: 'f', createdAt: now, settings: { keepRecordings: false, reducedMotion: 'system', showEnglish: true, childMinutes: 10, childMic: true, sounds: false, haptics: false } },
  learners: [{ id, name: young ? 'Ada' : 'Kay', kind: young ? 'child' : 'adult', age: young ? '4-7' : 'adult', language: lang, path: kind === 'uts' ? 'speaking-focus' : 'standard', category: kind === 'uts' ? 'receptive' : 'some', minutes: 15, place: 'London', createdAt: now }],
  activeLearnerId: id, progress: {}, testing: { dayOffset: 0 } };
 const ids = lang === 'ig' ? ['ndewo','nnoo','daalu','ee','mba','kedu','o_di_mma','adi_m_mma'] : ['bawo_ni','e_kaabo','e_se','o_se','beeni','rara','se_daadaa_ni','daadaa_ni','e_kaaaro','o_dabo'];
 const items = {}, attempts = [];
 ids.forEach((x, i) => { items[x] = { first: now - 86400000 * 3, last: now - 86400000, skills: { listen: { c: i % 3 ? 1 : 0, n: 1 }, recall: { c: i % 2, n: 1 } }, speak: { model: 1, independent: i % 2, said: 1, close: 0, notyet: 0 }, srs: { step: 0, due: new Date(now - 86400000).toISOString().slice(0, 10), lapses: 0, reps: 1, lastDay: null } };
  attempts.push({ t: now - 86400000 * 2, item: x, skill: 'listen', ok: i % 3 !== 0 }); attempts.push({ t: now - 86400000 * 2, item: x, skill: 'recall', ok: i % 2 === 0, reason: i % 2 ? 'dots' : null });
  if (i < 2) attempts.push({ t: now - 86400000, item: x, skill: 'recall', ok: false, reason: 'dots' }); });
 d.progress[k] = { items, lessons: { u1l1: { status: 'done' }, u1l2: { status: 'done' }, u1l3: { status: 'done' } }, convs: {}, attempts, days: {}, discovery: null, last: null };
 if (kind === 'new') { d.progress[k] = { items: {}, lessons: {}, convs: {}, attempts: [], days: {}, discovery: null, last: null }; }
 localStorage.setItem('nnoo.v2', JSON.stringify(d)); }"""

# id, route, seeded user, the screen's job, the learning objective it serves, optional state script
SCREENS = [
    ('welcome', '', None, 'Choose a language to start', None, None),
    ('learn', 'learn', 'kay', 'Show where the learner is and start the next lesson', 'Continue Unit 1', None),
    ('learn-new', 'learn', 'new', 'First visit after onboarding: start lesson 1', 'Unit 1, lesson 1', None),
    ('learn-igbo', 'learn', 'ig', 'Home in Igbo', 'Continue Unit 1', None),
    ('learn-young', 'learn', 'young', 'Child home: one lesson and one practice', 'Today\'s lesson', None),
    ('unit', 'unit/u1', 'kay', 'Unit goals and lesson path', 'Greetings and introductions', None),
    ('lesson-intro', 'lesson/u1l4', 'kay', 'One instruction, the language, audio and the microphone', 'Sounds of Yoruba', None),
    ('lesson-choice', 'lesson/u1l1', 'new', 'Choose the meaning', 'Hello and thank you', 'choice'),
    ('lesson-answered', 'lesson/u1l1', 'new', 'Feedback after an answer', 'Hello and thank you', 'answer'),
    ('speak', 'speak', 'kay', 'Choose a conversation or speaking practice', None, None),
    ('conversation', 'speak/meeting-someone', 'kay', 'Answer the partner out loud', 'Meeting someone', None),
    ('practise', 'practise', 'kay', 'Review and single-skill practice', None, None),
    ('words', 'words', 'kay', 'Look up words, filter by what you can do', None, None),
    ('progress', 'progress', 'kay', 'Evidence of what the learner can do', None, None),
    ('progress-uts', 'progress', 'uts', 'Understand to Speak: understanding vs producing', None, None),
    ('studio', 'pronounce/oko_vehicle', 'kay', 'Compare pitch with a reference', 'Tones', None),
    ('you', 'you', 'kay', 'Language, progress, family and settings', None, None),
    ('settings', 'settings', 'kay', 'Preferences', None, None),
    ('status', 'settings/status', 'kay', 'What is real and what is a draft', None, None),
]

MEASURE = r"""() => {
 const root = getComputedStyle(document.documentElement);
 const tokens = {};
 for (const n of ['--brand-primary','--brand-primary-hover','--brand-accent','--text-primary','--text-secondary','--text-on-primary','--text-on-accent','--background','--surface','--surface-selected','--border','--control-border','--focus-ring','--success','--success-surface','--error','--error-surface','--warning','--warning-surface','--audio-background','--audio-surface','--audio-primary','--audio-text','--audio-text-secondary','--surface-hover','--surface-pressed','--selected-hover','--primary-pressed','--accent-hover','--on-primary-track','--audio-border','--audio-hover','--error-hover']) tokens[n] = root.getPropertyValue(n).trim().toUpperCase();
 const hex = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); if (p.length > 3 && p[3] === 0) return 'TRANSPARENT'; return '#' + p.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, '0')).join('').toUpperCase() + (p.length > 3 && p[3] < 1 ? '@' + p[3] : ''); };
 const tokenOf = (h) => { if (!h || h === 'TRANSPARENT') return h; const base = h.split('@')[0]; const t = Object.entries(tokens).find(([, v]) => v === base); return t ? t[0] : null; };
 const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
 const ratio = (a, b) => { const x = lum(a), y = lum(b); return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100; };
 const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const h = hex(getComputedStyle(e).backgroundColor); if (h && h !== 'TRANSPARENT' && !h.includes('@')) return h; } return hex(getComputedStyle(document.body).backgroundColor); };
 const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05; };
 const box = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) }; };
 const ROLE = { A: 'link', BUTTON: 'button', INPUT: 'textbox', H1: 'heading', H2: 'heading', H3: 'heading', NAV: 'navigation', MAIN: 'main', ASIDE: 'complementary', SECTION: 'region', HEADER: 'banner', UL: 'list', LI: 'listitem', CANVAS: 'img', SVG: 'img', LABEL: 'label', TABLE: 'table' };
 const name = (el) => (el.getAttribute('aria-label') || (el.labels && el.labels.length ? el.labels[0].textContent : '') || (el.getAttribute('aria-labelledby') && document.getElementById(el.getAttribute('aria-labelledby'))?.textContent) || el.getAttribute('title') || el.textContent || el.getAttribute('placeholder') || '').replace(/\s+/g, ' ').trim().slice(0, 120);
 const COMP = '.rail,.tabbar,.tab,.rail-link,.hero,.block,.home-side,.sec,.group,.item,.step,.btn,.icon-btn,.play-big,.play-mini,.mic-btn,.mic,.choice,.tile,.input,.search,.chip,.notice,.lang-card,.lang-btn,.opt,.sheet,.fb,.key,.speed,.toggle,.conv-goal,.conv-state,.review-card,.evidence,.skill,.entry,.expr,.tl,.bar,.lang-opt,.switch,.seg,.player-top,.player-foot,.conv-top,.conv-foot,.title,h1,h2,h3,[lang]:not(html)';
 const comps = [];
 const all = [...document.querySelectorAll(COMP)].filter(visible);
 const idx = new Map(all.map((e, i) => [e, i]));
 for (const el of all) {
  const s = getComputedStyle(el);
  let parent = null; for (let p = el.parentElement; p; p = p.parentElement) if (idx.has(p)) { parent = idx.get(p); break; }
  const fg = hex(s.color), bg = bgOf(el);
  const textOwn = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const fs = parseFloat(s.fontSize), fw = +s.fontWeight;
  const c = { i: idx.get(el), parent, tag: el.tagName.toLowerCase(), cls: (el.getAttribute('class') || '').trim(), role: el.getAttribute('role') || ROLE[el.tagName] || null, name: name(el), lang: el.getAttribute('lang') || null, box: box(el),
   typography: { family: s.fontFamily.split(',')[0].replace(/['"]/g, ''), size: fs, weight: fw, lineHeight: s.lineHeight, letterSpacing: s.letterSpacing, transform: s.textTransform },
   colour: { text: fg, textToken: tokenOf(fg), background: hex(s.backgroundColor), backgroundToken: tokenOf(hex(s.backgroundColor)), effectiveBackground: bg, effectiveBackgroundToken: tokenOf(bg), border: parseFloat(s.borderTopWidth) > 0 ? hex(s.borderTopColor) : null },
   contrast: textOwn && fg && bg && fg !== 'TRANSPARENT' ? ratio(fg.split('@')[0], bg) : null, large: fs >= 24 || (fs >= 18.66 && fw >= 700),
   spacing: { padding: [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(parseFloat), gap: s.gap === 'normal' ? null : s.gap, margin: [s.marginTop, s.marginBottom].map(parseFloat) },
   radius: s.borderTopLeftRadius, interactive: ['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName),
   state: { disabled: el.disabled || el.getAttribute('aria-disabled') === 'true' || null, pressed: el.getAttribute('aria-pressed'), current: el.getAttribute('aria-current'), expanded: el.getAttribute('aria-expanded') } };
  comps.push(c);
 }
 // Interactive elements outside the component list still count for names, targets and overlap.
 const inter = [...document.querySelectorAll('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(visible).map((el) => {
  const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
  const inline = el.tagName === 'A' && s.display === 'inline';
  let fixed = false; for (let e = el; e; e = e.parentElement) if (['fixed', 'sticky'].includes(getComputedStyle(e).position)) { fixed = true; break; }
  return { tag: el.tagName.toLowerCase(), cls: el.getAttribute('class') || '', name: name(el), box: box(el), inline, fixed, disabled: !!el.disabled, el };
 });
 const overlaps = [];
 for (let a = 0; a < inter.length; a++) for (let b = a + 1; b < inter.length; b++) {
  const A = inter[a], B = inter[b]; if (A.el.contains(B.el) || B.el.contains(A.el) || A.fixed !== B.fixed) continue; // a fixed bar over scrolling content is not an overlap
  const ix = Math.min(A.box.x + A.box.w, B.box.x + B.box.w) - Math.max(A.box.x, B.box.x), iy = Math.min(A.box.y + A.box.h, B.box.y + B.box.h) - Math.max(A.box.y, B.box.y);
  if (ix > 2 && iy > 2) overlaps.push({ a: A.name || A.cls, b: B.name || B.cls, area: ix * iy });
 }
 const clipped = [...document.querySelectorAll('body *')].filter(visible).filter((el) => { const s = getComputedStyle(el); return ['hidden', 'clip'].includes(s.overflowX) && el.scrollWidth > el.clientWidth + 1 && el.textContent.trim() && !el.classList.contains('sr') && s.textOverflow !== 'ellipsis'; }).map((el) => ({ cls: el.getAttribute('class'), text: el.textContent.trim().slice(0, 60) }));
 return { tokens, components: comps, interactive: inter.map(({ el, ...x }) => x), overlaps, clipped,
  page: { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, scrollHeight: document.documentElement.scrollHeight, title: document.title, lang: document.documentElement.lang, h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim()) } };
}"""

FOCUS = r"""() => { const el = document.activeElement; if (!el || el === document.body) return null; const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
 return { tag: el.tagName.toLowerCase(), cls: el.getAttribute('class') || '', name: (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80), box: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 ? s.outlineWidth + ' ' + s.outlineColor : null }; }"""

SCALE = {0, 2, 3, 4, 8, 12, 16, 20, 24, 32, 40, 48, 56, 64, 80}

def findings(m, width):
    out = []
    add = lambda rule, sev, msg, ref=None: out.append({'rule': rule, 'severity': sev, 'message': msg, 'ref': ref})
    if m['page']['scrollWidth'] > m['page']['clientWidth'] + 1: add('overflow-x', 'high', f"Page is {m['page']['scrollWidth']}px wide at {width}px")
    for c in m['clipped']: add('text-clipped', 'medium', f"Text clipped in .{c['cls']}: {c['text']}")
    for o in m['overlaps']: add('overlap', 'high', f"Interactive elements overlap: {o['a']} / {o['b']} ({o['area']}px²)")
    for c in m['components']:
        t = c['typography']
        if c['contrast'] is not None and c['contrast'] < (3 if c['large'] else 4.5): add('contrast', 'high', f"{c['contrast']}:1 for {c['tag']}.{c['cls']} '{c['name'][:40]}' ({c['colour']['text']} on {c['colour']['effectiveBackground']})", c['i'])
        if t['family'] != 'Noto Sans': add('font', 'high', f"{t['family']} on {c['tag']}.{c['cls']}", c['i'])
        if t['transform'] == 'uppercase': add('uppercase', 'medium', f"Forced uppercase on .{c['cls']}", c['i'])
        ls = t['letterSpacing']
        if ls.endswith('px') and t['size'] and float(ls[:-2]) / t['size'] < -0.02: add('tracking', 'medium', f"Letter spacing {ls} at {t['size']}px on .{c['cls']}", c['i'])
        for k in ('textToken', 'backgroundToken'):
            v = c['colour'][k.replace('Token', '')]
            if v and v != 'TRANSPARENT' and not c['colour'][k] and '@' not in v: add('token', 'medium', f"{k[:-5]} colour {v} on .{c['cls']} is not a token", c['i'])
    for i in m['interactive']:
        if not i['name']: add('name', 'high', f"Interactive {i['tag']}.{i['cls']} has no accessible name")
        if not i['inline'] and not i['disabled'] and (i['box']['w'] < 44 or i['box']['h'] < 44) and i['box']['w'] > 0:
            add('target', 'medium' if min(i['box']['w'], i['box']['h']) >= 24 else 'high', f"Target {i['box']['w']}×{i['box']['h']} for {i['tag']}.{i['cls']} '{i['name'][:30]}'")
    return out

async def run():
    os.makedirs(OUT, exist_ok=True)
    report = {'generated': None, 'base': BASE, 'widths': WIDTHS, 'method': 'Measured from the rendered DOM in Chromium. Findings come from fixed rules on measured values. No subjective scores.', 'reviewSystem': 'No external design review system is connected. This file is the submission package.', 'screens': []}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'])
        for sid, route, user, job, objective, state in SCREENS:
            if ONLY and sid not in ONLY.split(','): continue
            for w in WIDTHS:
                h = 900 if w >= 768 else 844
                ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1)
                pg = await ctx.new_page()
                errs = []
                pg.on('pageerror', lambda e: errs.append(str(e)))
                pg.on('console', lambda msg: errs.append(msg.text) if msg.type == 'error' else None)
                await pg.goto(BASE); await pg.wait_for_timeout(250)
                await pg.evaluate('localStorage.clear()')
                if user: await pg.evaluate(SEED, user)
                await pg.goto(BASE + '?r=' + sid + '#/' + route); await pg.wait_for_timeout(1500)
                label = sid
                if state in ('choice', 'answer'):
                    for _ in range(14):
                        if await pg.locator('.choice').count(): break
                        for nm in ("I can't speak right now", 'Got it', 'Continue', 'Next'):
                            l = pg.get_by_role('button', name=nm, exact=True)
                            if await l.count(): await l.first.click(); break
                        await pg.wait_for_timeout(500)
                    if state == 'answer' and await pg.locator('.choice').count():
                        await pg.locator('.choice').first.click(); await pg.wait_for_timeout(600)
                m = await pg.evaluate(MEASURE)
                # Focus order: Tab through until it cycles or 40 stops.
                focus, seen = [], set()
                await pg.evaluate('window.scrollTo(0,0); document.activeElement && document.activeElement.blur()')
                for _ in range(40):
                    await pg.keyboard.press('Tab'); f = await pg.evaluate(FOCUS)
                    if not f: continue
                    key = (f['tag'], f['name'], f['box']['x'], f['box']['y'])
                    if key in seen: break
                    seen.add(key); focus.append(f)
                shot = f'{sid}-{w}.png'
                await pg.evaluate('window.scrollTo(0,0)')
                await pg.screenshot(path=f'{OUT}/{shot}', full_page=sid not in ('conversation', 'lesson-intro', 'lesson-choice', 'lesson-answered'))
                fs = findings(m, w)
                fs += [{'rule': 'focus-visible', 'severity': 'high', 'message': f"No outline on focus: {f['tag']}.{f['cls']} '{f['name'][:30]}'", 'ref': None} for f in focus if not f['outline'] and 'switch' not in f['cls'] and f['tag'] != 'input']
                fs += [{'rule': 'console', 'severity': 'high', 'message': e[:200], 'ref': None} for e in errs]
                report['screens'].append({'id': sid, 'route': '#/' + route, 'user': user, 'objective': job, 'learningObjective': objective, 'state': state or 'default', 'viewport': {'width': w, 'height': h},
                                          'screenshot': shot, 'page': m['page'], 'components': m['components'], 'interactive': m['interactive'], 'focusOrder': focus, 'findings': fs,
                                          'tokenCompliance': {'components': len(m['components']), 'nonTokenColours': sum(1 for f in fs if f['rule'] == 'token')}})
                await ctx.close()
                print(sid, w, len(m['components']), 'components', len(fs), 'findings', flush=True)
        await b.close()
    import datetime
    report['generated'] = datetime.datetime.now(datetime.timezone.utc).isoformat()
    report['tokens'] = m['tokens'] if report['screens'] else {}
    json.dump(report, open(f'{OUT}/design-review.json', 'w'), ensure_ascii=False, indent=1)
    # Summary of findings by rule and screen
    from collections import Counter
    c = Counter((f['rule'], f['severity']) for s in report['screens'] for f in s['findings'])
    print('FINDINGS', dict(c))

asyncio.run(run())

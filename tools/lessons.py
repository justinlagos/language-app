# Runs every built lesson of a language for a test learner, answering generically.
# Captures the first screen of each activity type and reports console errors.
# Usage: python3 tools/lessons.py <base url> <out dir> <lang> [young]
import asyncio, sys, os, re, json, functools
print = functools.partial(print, flush=True)
from playwright.async_api import async_playwright
BASE, OUT, LANG = sys.argv[1], sys.argv[2], sys.argv[3]
AGE = sys.argv[4] if len(sys.argv) > 4 else 'adult'
os.makedirs(OUT, exist_ok=True)
errs, seen = [], set()
async def btn(pg, name, exact=True):
    l = pg.get_by_role('button', name=name, exact=exact)
    if await l.count(): await l.first.click(); return True
    return False
async def run_lesson(pg, lid):
    await pg.goto(BASE + '#/lesson/' + lid); await pg.wait_for_timeout(900)
    for step in range(45):
        await pg.wait_for_timeout(450)
        if await pg.locator('.done-mark').count(): return 'done'
        if await pg.locator('.conv').count():
            # Conversation: answer each learner turn with the first expected reply.
            for t in range(30):
                await pg.wait_for_timeout(1300)
                if await pg.locator('.done-mark').count():
                    await btn(pg, 'Continue'); break
                if await pg.locator('.mic-btn:not([disabled])').count():
                    await btn(pg, 'Show me'); await pg.wait_for_timeout(300)
                    await pg.locator('.mic-btn').click(); await pg.wait_for_timeout(2600)
                    if await pg.locator('.mic-btn').count(): await pg.locator('.mic-btn').click()
                    await pg.wait_for_timeout(600)
                    if await btn(pg, 'I did answer'): await pg.wait_for_timeout(300)
                    if await pg.locator('.choice.ig-choice').count(): await pg.locator('.choice.ig-choice').first.click()
            continue
        ask = await pg.locator('.ask').first.text_content() if await pg.locator('.ask').count() else 'none'
        key = re.sub(r'[^a-z]+', '-', (ask or '').lower())[:24]
        if key not in seen:
            seen.add(key); await pg.screenshot(path=f'{OUT}/{lid}-{key}.png')
        if await pg.locator('.choice:not([disabled])').count():
            await pg.locator('.choice:not([disabled])').first.click()
        elif await pg.get_by_role('button', name='Check', exact=True).count():
            if await pg.locator('input.answer').count(): await pg.locator('input.answer').fill('ẹ ṣé' if LANG == 'yo' else 'daalu')
            else:
                for _ in range(3):
                    if await pg.locator('.tiles .tile:not([disabled])').count(): await pg.locator('.tiles .tile:not([disabled])').first.click()
            await btn(pg, 'Check')
        elif await pg.locator('.tiles .tile:not([disabled])').count():
            await pg.locator('.tiles .tile:not([disabled])').first.click()
        elif await btn(pg, "I can't speak right now"): continue
        elif await btn(pg, 'I said it without the mic'):
            await pg.wait_for_timeout(300); await btn(pg, 'I said it'); continue
        elif await btn(pg, 'Got it'): continue
        elif await btn(pg, 'Next'): continue
        elif await pg.locator('.mic-btn').count():
            await pg.locator('.mic-btn').click(); await pg.wait_for_timeout(2500)
            if await pg.locator('.mic.live').count(): await pg.locator('.mic-btn').click()
            await pg.wait_for_timeout(500)
            if await btn(pg, 'I said it'): continue
            await btn(pg, 'Next'); continue
        await pg.wait_for_timeout(350)
        if not await btn(pg, 'Continue'): await btn(pg, 'Skip')
    return 'stuck'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1)
        pg = await ctx.new_page()
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        await pg.goto(BASE); await pg.wait_for_timeout(500)
        kind = 'child' if AGE in ('young', 'child') else 'adult'
        await pg.evaluate("""([lang, kind, age]) => { const id='t'+Date.now(); const k = lang==='ig'?id:id+':'+lang;
          const d={schema:2,family:{id:'f',createdAt:Date.now(),settings:{keepRecordings:false,reducedMotion:'system',showEnglish:true,childMinutes:60,childMic:true,sounds:true,haptics:true}},
          learners:[{id,name:'Ada',kind,age,language:lang,path:'standard',category:'new',minutes:10,place:'London',createdAt:Date.now()}],activeLearnerId:id,progress:{},testing:{dayOffset:0}};
          d.progress[k]={items:{},lessons:{},convs:{},attempts:[],days:{},discovery:null,last:null}; localStorage.setItem('nnoo.v2',JSON.stringify(d)); }""", [LANG, kind, AGE if AGE != 'adult' else 'adult'])
        await pg.goto(BASE + '#/learn'); await pg.reload(); await pg.wait_for_timeout(900)
        course = json.load(open(f'content/{LANG}/course.json'))
        for l in course['lessons']:
            if l.get('status') == 'in-preparation': continue
            r = await run_lesson(pg, l['id'])
            txt = await pg.locator('h1').first.text_content() if await pg.locator('h1').count() else ''
            print(l['id'], r, '|', txt)
        await pg.goto(BASE + '#/review'); await pg.wait_for_timeout(600); print('review page:', await pg.locator('h1').first.text_content())
        print('errors:', errs[:10])
        await b.close()
asyncio.run(main())

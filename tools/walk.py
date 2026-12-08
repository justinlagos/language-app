# Walks a new learner through onboarding and the first lesson, capturing every screen.
# Usage: python3 tools/walk.py <base url> <out dir> <lang> [phone|desk]
import asyncio, sys, os, re
from playwright.async_api import async_playwright
BASE, OUT, LANG = sys.argv[1], sys.argv[2], sys.argv[3]
MODE = sys.argv[4] if len(sys.argv) > 4 else 'phone'
LEVEL = sys.argv[5] if len(sys.argv) > 5 else 'understand'
VP = {'phone': {'width': 390, 'height': 844}, 'desk': {'width': 1280, 'height': 820}}[MODE]
os.makedirs(OUT, exist_ok=True)
errs = []
n = 0
async def shot(pg, name, full=True):
    global n; n += 1
    await pg.wait_for_timeout(450)
    await pg.screenshot(path=f'{OUT}/{n:02d}-{name}.png', full_page=full)
async def click_text(pg, text, exact=False):
    loc = pg.get_by_role('button', name=text, exact=exact)
    if await loc.count() == 0: loc = pg.get_by_role('link', name=text, exact=exact)
    await loc.first.click()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'])
        ctx = await b.new_context(viewport=VP, device_scale_factor=2)
        pg = await ctx.new_page()
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        await pg.goto(BASE); await pg.wait_for_timeout(1200)
        await shot(pg, 'welcome')
        await pg.locator(f'a.lc-link[href="#/start?lang={LANG}"]').click()
        await pg.wait_for_timeout(600); await shot(pg, 'ob-who')
        await pg.get_by_role('button', name=re.compile('^Me')).click(); await click_text(pg, 'Continue')
        await pg.fill('#nm', 'Justin'); await pg.fill('#pl', 'London'); await shot(pg, 'ob-name')
        await click_text(pg, 'Continue')
        if LEVEL == 'new':
            await pg.get_by_role('button', name=re.compile("new to it")).click(); await shot(pg, 'ob-level')
            await click_text(pg, 'Start learning'); await pg.wait_for_timeout(900); await shot(pg, 'learn')
        else:
            await pg.get_by_role('button', name=re.compile('understand a lot')).click(); await shot(pg, 'ob-level')
            await click_text(pg, 'Continue'); await shot(pg, 'ob-check')
            await click_text(pg, 'Skip and start at the beginning'); await shot(pg, 'ob-result')
            await click_text(pg, 'Start learning'); await pg.wait_for_timeout(900); await shot(pg, 'learn')
        await pg.get_by_role('link', name=re.compile('Start lesson|Continue lesson')).first.click()
        seen = set()
        for step in range(40):
            await pg.wait_for_timeout(700)
            if await pg.locator('.done-mark').count(): await shot(pg, 'lesson-done'); break
            ask = await pg.locator('.ask').first.text_content() if await pg.locator('.ask').count() else 'intro'
            key = re.sub(r'[^a-z]+', '-', (ask or 'x').lower())[:28]
            first = key not in seen; seen.add(key)
            if first: await shot(pg, 'ex-' + key, full=False)
            if await pg.locator('.choice:not([disabled])').count():
                await pg.locator('.choice:not([disabled])').first.click()
            elif await pg.locator('.tiles .tile:not([disabled])').count() and await pg.get_by_role('button', name='Check').count():
                tl = pg.locator('.tiles .tile:not([disabled])')
                for _ in range(min(3, await tl.count())): await pg.locator('.tiles .tile:not([disabled])').first.click()
                await click_text(pg, 'Check', exact=True)
            elif await pg.locator('input.answer:not([disabled])').count():
                await pg.locator('input.answer').fill('ẹ ṣé' if LANG == 'yo' else 'daalu'); await click_text(pg, 'Check', exact=True)
            elif await pg.locator('.tiles .tile:not([disabled])').count():
                await pg.locator('.tiles .tile:not([disabled])').first.click()
            elif await pg.get_by_role('button', name="I can't speak right now").count():
                await click_text(pg, "I can't speak right now"); continue
            elif await pg.get_by_role('button', name='I said it without the mic').count():
                await click_text(pg, 'I said it without the mic'); await pg.wait_for_timeout(300)
                if await pg.get_by_role('button', name='I said it').count(): await click_text(pg, 'I said it', exact=True)
                continue
            elif await pg.get_by_role('button', name='Got it').count():
                await click_text(pg, 'Got it'); continue
            await pg.wait_for_timeout(500)
            if first and await pg.locator('.sheet').count(): await shot(pg, 'fb-' + key, full=False)
            if await pg.get_by_role('button', name='Continue', exact=True).count(): await click_text(pg, 'Continue', exact=True)
            elif await pg.get_by_role('button', name='I said it', exact=True).count(): await click_text(pg, 'I said it', exact=True)
        await pg.goto(BASE + '#/learn'); await pg.wait_for_timeout(800); await shot(pg, 'learn-after')
        for r in ['speak', 'practise', 'words', 'grammar', 'you', 'progress', 'settings', 'settings/status', 'pronounce', 'unit/u1']:
            await pg.goto(BASE + '#/' + r); await pg.wait_for_timeout(700); await shot(pg, 'r-' + r.replace('/', '-'))
        # Open the conversations by marking their unlock lessons done.
        await pg.evaluate("""() => { const d = JSON.parse(localStorage.getItem('nnoo.v2')); const id = d.activeLearnerId; const l = d.learners.find(x=>x.id===id); const k = l.language==='ig'?id:id+':'+l.language; ['u1l3','u1l6'].forEach(x=>d.progress[k].lessons[x]={status:'done'}); localStorage.setItem('nnoo.v2', JSON.stringify(d)); }""")
        conv = 'morning-elder' if LANG == 'yo' else 'morning-greeting'
        await pg.goto(BASE + '#/speak/' + conv); await pg.reload(); await pg.wait_for_timeout(2500); await shot(pg, 'conv', full=False)
        await pg.goto(BASE + '#/pronounce/' + ('oko_vehicle' if LANG == 'yo' else 'akwa_egg')); await pg.wait_for_timeout(1500); await shot(pg, 'studio')
        print('errors:', errs)
        await b.close()
asyncio.run(main())

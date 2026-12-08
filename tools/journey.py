"""Plays real lessons end to end with a generic solver and screenshots each exercise type.
Usage: python3 -I journey.py <outdir> <profile: adult|receptive|young> [width height]"""
import asyncio, sys, json, time, re
from playwright.async_api import async_playwright
OUT, PROFILE = sys.argv[1], sys.argv[2]
W = int(sys.argv[3]) if len(sys.argv) > 3 else 390; H = int(sys.argv[4]) if len(sys.argv) > 4 else 844
BASE = 'http://localhost:8790'
FONTCSS = open('/home/claude/nnoo/app/_testfonts/fonts.css').read()
ITEMS = json.load(open('/home/claude/nnoo/app/content/ig/items.json'))['items']
EN2IG = {}
for it in ITEMS: EN2IG.setdefault(it['en'], it['ig'])
seen = set()

async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2)
        await ctx.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(status=200, content_type='text/css', body=FONTCSS))
        await ctx.route('https://fonts.gstatic.com/**', lambda r: r.abort())
        pg = await ctx.new_page()
        pg.on('console', lambda m: errs.append(f'{m.type}: {m.text}') if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        EXTRACT = open('/home/claude/nnoo/devtools/extract.js').read()
        async def shot(n, full=False):
            await pg.wait_for_timeout(400); await pg.screenshot(path=f'{OUT}/{n}.png', full_page=full)
            try:
                spec = await pg.evaluate(EXTRACT); spec['screen'] = n
                open(f'{OUT}/{n}.json', 'w').write(json.dumps(spec, ensure_ascii=False, indent=1))
            except Exception as e: print('extract failed', n, e)
        async def click(t, exact=False):
            await pg.get_by_text(t, exact=exact).first.click(timeout=6000); await pg.wait_for_timeout(300)
        async def vis(sel):
            l = pg.locator(sel)
            return await l.count() and await l.first.is_visible()

        async def solve(tag, limit=240, right=True):
            t0 = time.time(); last = None; stuck = 0
            while time.time() - t0 < limit:
                await pg.wait_for_timeout(350)
                if await vis('.done-mark'): return True
                lab = None
                if await vis('.ex-head .eyebrow'): lab = (await pg.locator('.ex-head .eyebrow').first.inner_text()).strip()
                elif await vis('.conv'): lab = 'conversation'
                if lab and lab not in seen:
                    seen.add(lab); await shot(f'{tag}-ex-{len(seen):02d}-' + re.sub(r'[^a-z]+', '-', lab.lower()).strip('-'))
                html = await pg.content()
                key = html[-3000:]
                stuck = stuck + 1 if key == last else 0; last = key
                if stuck > 40: print('STUCK at', lab); await shot(f'{tag}-stuck'); return False
                if await vis('.rate button'): await pg.locator('.rate button').first.click(); continue
                for name in ['Continue', 'Got it', 'Next', 'Skip', 'Use this and continue']:
                    btn = pg.locator('.player-foot button, .conv-foot button, .conv-body button').filter(has_text=re.compile('^' + name)).first
                    if await btn.count() and await btn.is_visible() and await btn.is_enabled():
                        await btn.click(); break
                else:
                    if await vis('.choices .choice:not([disabled])'):
                        opts = await pg.locator('.choices .choice').all_inner_texts()
                        k = 0
                        await pg.locator('.choices .choice').nth(k).click(); continue
                    if await vis('.tiles .tile:not(.used):not(.placed)') and await vis('.answer-line'):
                        title = (await pg.locator('.ex-title').first.inner_text()).strip('“” ')
                        target = EN2IG.get(title, '')
                        ws = re.sub(r'[.?!,]', '', target).split()
                        tiles = pg.locator('.tiles .tile')
                        texts = await tiles.all_inner_texts()
                        used = set()
                        for w in (ws if right else []):
                            for j, tx in enumerate(texts):
                                if tx == w and j not in used: used.add(j); await tiles.nth(j).click(); await pg.wait_for_timeout(80); break
                        if not used: await tiles.first.click()
                        await pg.locator('.player-foot button').filter(has_text='Check').first.click(); continue
                    if await vis('input.type-input') and await pg.locator('input.type-input').first.is_enabled():
                        en = (await pg.locator('.ex .d-m').first.inner_text()).strip() if await vis('.ex .d-m') else ''
                        ans = EN2IG.get(en, 'mma')
                        if 'Missing' in (await pg.locator('input.type-input').first.get_attribute('placeholder') or ''): ans = 'mma'
                        await pg.fill('input.type-input', ans); await pg.keyboard.press('Enter'); continue
                    if await vis('.player-body .mic-btn, .conv .mic-btn'):
                        if await vis('.mic.idle .mic-btn'):
                            await pg.locator('.mic.idle .mic-btn').first.click(); await pg.wait_for_timeout(1500)
                            if lab and (lab + '-rec') not in seen: seen.add(lab + '-rec'); await shot(f'{tag}-ex-{len(seen):02d}-recording')
                            await pg.wait_for_timeout(6500)
                        continue
                    if await vis('.player-foot .btn-text'):
                        await pg.locator('.player-foot .btn-text').first.click(); continue
            return False

        if PROFILE == 'checkpoint':
            await pg.goto(BASE + '/'); await pg.evaluate("(d) => localStorage.setItem('nnoo.v2', d)", open('cp_store.json').read())
            await pg.goto(BASE + '/#/lesson/u1cp'); await pg.reload(); await pg.wait_for_timeout(1000)
            ok = await solve('cp'); await shot('cp-summary', True); print('checkpoint', ok)
            await pg.goto(BASE + '/#/unit/u1'); await pg.wait_for_timeout(800); await shot('cp-unit', True)
            await pg.goto(BASE + '/#/learn'); await pg.wait_for_timeout(800); await shot('cp-learn', True)
            await pg.goto(BASE + '/#/lesson/u2l1'); await pg.wait_for_timeout(800); await shot('u2-start')
            await b.close(); print('\n'.join(dict.fromkeys(errs)) or 'no errors'); return
        # Onboarding
        await pg.goto(BASE + '/'); await pg.wait_for_timeout(900)
        await click('Get started'); await click('Continue')
        if PROFILE == 'young':
            await click('My child'); await click('Continue'); await pg.fill('#cn', 'Kamsi'); await click('4 to 7'); await click('Continue'); await click('10 minutes'); await click('Create profile and start')
        else:
            await click('Me'); await click('18 or over'); await click('Continue'); await pg.fill('#nm', 'Ada'); await pg.fill('#pl', 'Leeds'); await click('Continue')
            if PROFILE == 'receptive':
                await click('I understand a lot'); await click('Continue'); await click('I understand, but answer in English'); await click('Continue')
            else:
                await click('None yet'); await click('Continue'); await click('Not at all'); await click('Continue')
            await click('Continue'); await click('15 minutes'); await click('Continue'); await click('Skip and start at the beginning'); await click('Start learning')
        await pg.wait_for_timeout(800); await shot('00-today-first', True)
        lessons = ['u1l1', 'u1l2'] if PROFILE != 'adult' else ['u1l1', 'u1l2', 'u1l3']
        for lid in lessons:
            await pg.goto(BASE + '/#/lesson/' + lid); await pg.wait_for_timeout(900)
            ok = await solve(lid)
            await shot(f'{lid}-summary', True)
            print(lid, 'finished' if ok else 'NOT finished')
        await pg.goto(BASE + '/#/today'); await pg.wait_for_timeout(800); await shot('10-today-after', True)
        if PROFILE == 'adult':
            await pg.goto(BASE + '/#/speak/morning-greeting'); await pg.wait_for_timeout(600)
            await shot('20-conv-start'); ok = await solve('conv'); await shot('21-conv-summary', True); print('conversation', ok)
        # Next day: return visit and review
        await pg.evaluate("() => { const d = JSON.parse(localStorage.getItem('nnoo.v2')); d.testing.dayOffset = 1; localStorage.setItem('nnoo.v2', JSON.stringify(d)); }")
        await pg.goto(BASE + '/#/today'); await pg.reload(); await pg.wait_for_timeout(1000); await shot('30-today-return', True)
        await pg.goto(BASE + '/#/review'); await pg.wait_for_timeout(800)
        ok = await solve('review'); await shot('31-review-summary', True); print('review', ok)
        await pg.goto(BASE + '/#/progress'); await pg.wait_for_timeout(800); await shot('40-progress', True)
        await pg.goto(BASE + '/#/library'); await pg.wait_for_timeout(800); await shot('41-library', True)
        open(f'{OUT}/store.json', 'w').write(await pg.evaluate("() => localStorage.getItem('nnoo.v2')") or '')
        await b.close()
    print('\n'.join(dict.fromkeys(errs)) or 'no errors')

asyncio.run(main())

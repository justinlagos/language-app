"""Smoke test: onboard an adult with the proficiency check, then open every route.
Usage: python3 -I smoke.py <outdir> [width] [height]"""
import asyncio, sys, time, re
from playwright.async_api import async_playwright
OUT = sys.argv[1]; W = int(sys.argv[2]) if len(sys.argv) > 2 else 390; H = int(sys.argv[3]) if len(sys.argv) > 3 else 844
BASE = 'http://localhost:8790'
FONTCSS = open('/home/claude/nnoo/app/_testfonts/fonts.css').read()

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
        async def shot(n, full=True):
            await pg.wait_for_timeout(500); await pg.screenshot(path=f'{OUT}/{n}.png', full_page=full)
        async def click(t, exact=False):
            await pg.get_by_text(t, exact=exact).first.click(timeout=6000); await pg.wait_for_timeout(350)
        await pg.goto(BASE + '/'); await pg.wait_for_timeout(1200); await shot('a01-welcome')
        await click('Get started'); await shot('a02-language', False)
        await click('Continue'); await click('Me'); await click('18 or over'); await shot('a03-who', False)
        await click('Continue'); await pg.fill('#nm', 'Justin'); await pg.fill('#pl', 'London'); await click('Continue')
        await click('I understand a lot'); await shot('a04-comp', False); await click('Continue')
        await click('I understand, but answer in English'); await click('Continue')
        await click('Speak with family'); await click('Continue')
        await click('10 minutes'); await click('Continue'); await shot('a05-offer', False)
        await click('Take the check'); await shot('a06-check-listen', False)
        for i in range(12):
            await pg.wait_for_timeout(500)
            if await pg.locator('.choices .choice').count():
                # answer correctly where possible: pick the option matching known answers
                opts = await pg.locator('.choices .choice').all_inner_texts()
                good = ['Hello', 'Thank you', 'How are you doing?', 'Good evening', 'What is your name?', 'Where do you live?', 'No problem', 'What do you want?']
                k = next((j for j, o in enumerate(opts) if o.strip() in good), 0)
                await pg.locator('.choices .choice').nth(k).click(); await click('Next', True); continue
            if await pg.locator('.tiles').count():
                if i == 8: await shot('a07-check-build', False)
                await click("I don't know"); continue
            if await pg.locator('input.type-input').count():
                await pg.fill('input.type-input', 'Daalu'); await click('Next', True); continue
            if await pg.get_by_text('I answered it').count():
                await shot('a08-check-speak', False); await click('Partly'); continue
            break
        await shot('a09-result')
        await click('Start learning'); await pg.wait_for_timeout(900); await shot('a10-today')
        for route, name in [('#/learn', 'a11-learn'), ('#/unit/u1', 'a12-unit'), ('#/speak', 'a13-speak'), ('#/practise', 'a14-practise'), ('#/pronounce', 'a15-studio'), ('#/pronounce/akwa_egg', 'a16-studio-word'),
                            ('#/library', 'a17-library'), ('#/library/dictionary', 'a18-dictionary'), ('#/library/grammar', 'a19-grammar'), ('#/grammar/g_tone', 'a20-grammar-detail'), ('#/progress', 'a21-progress'),
                            ('#/family', 'a22-family'), ('#/settings', 'a23-settings'), ('#/settings/status', 'a24-status'), ('#/profiles', 'a25-profiles')]:
            await pg.goto(BASE + '/' + route); await pg.wait_for_timeout(900); await shot(name)
        open(f'{OUT}/store.json', 'w').write(await pg.evaluate("() => localStorage.getItem('nnoo.v2')") or '')
        await b.close()
    print('\n'.join(dict.fromkeys(errs)) or 'no errors')

asyncio.run(main())

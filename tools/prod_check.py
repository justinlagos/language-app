"""Checks a live deployment: real audio in both languages, onboarding, the first lesson, every
screen for console errors and sideways overflow. Usage: python3 -I tools/prod_check.py <base url> <outdir>"""
import asyncio, sys, os, json, re
from playwright.async_api import async_playwright
BASE, OUT = sys.argv[1].rstrip('/'), sys.argv[2]
os.makedirs(OUT, exist_ok=True)
ROUTES = ['#/learn', '#/unit/u1', '#/speak', '#/practise', '#/pronounce', '#/pronounce/oko_vehicle', '#/words', '#/grammar', '#/grammar/g_tone', '#/you', '#/progress', '#/family', '#/settings', '#/settings/status', '#/lesson/u1l1', '#/']

async def main():
    errs, tts = [], []
    proxy = os.environ.get('HTTPS_PROXY')
    async with async_playwright() as p:
        b = await p.chromium.launch(proxy={'server': proxy} if proxy else None, args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, ignore_https_errors=True)
        pg = await ctx.new_page()
        pg.on('console', lambda m: errs.append(f'{m.type}: {m.text}') if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        async def on_resp(r):
            if '/api/tts' in r.url:
                h = r.headers
                tts.append({'id': r.url.split('id=')[1].split('&')[0], 'status': r.status, 'standIn': h.get('x-audio-fallback-voice'), 'model': h.get('x-audio-model')})
        pg.on('response', lambda r: asyncio.ensure_future(on_resp(r)))
        await pg.goto(BASE + '/'); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=f'{OUT}/01-welcome.png')
        caps = await pg.evaluate("() => fetch('/api/capabilities').then(r => r.json())")
        probe = await pg.evaluate("""async () => { const out = []; for (const id of ['ig:i.nnoo', 'yo:i.e_kaabo', 'yo:i.oko_vehicle', 'e.listen_repeat', 'yo:c.meeting-someone.p1']) { const r = await fetch('/api/tts?id=' + encodeURIComponent(id) + '&v=3'); const b = await r.arrayBuffer(); out.push({ id, status: r.status, standIn: r.headers.get('x-audio-fallback-voice'), model: r.headers.get('x-audio-model'), bytes: b.byteLength }); } return out; }""")
        async def click(name):
            loc = pg.get_by_role('button', name=name)
            if await loc.count() == 0: loc = pg.get_by_role('link', name=name)
            await loc.first.click(timeout=8000); await pg.wait_for_timeout(450)
        await pg.locator('a.lc-link[href="#/start?lang=yo"]').click(); await pg.wait_for_timeout(800)
        await click(re.compile('^Me')); await click('Continue')
        await pg.fill('#nm', 'Justin'); await pg.fill('#pl', 'Kent'); await click('Continue')
        await click(re.compile("new to it")); await click('Start learning')
        await pg.wait_for_timeout(1500); await pg.screenshot(path=f'{OUT}/02-learn.png')
        await click('Start lesson'); await pg.wait_for_timeout(4000)
        await pg.screenshot(path=f'{OUT}/03-lesson.png')
        over = {}
        for route in ROUTES:
            await pg.goto(BASE + '/' + route); await pg.wait_for_timeout(1500)
            w = await pg.evaluate("() => [document.documentElement.scrollWidth, innerWidth]")
            if w[0] > w[1]: over[route] = w
            await pg.screenshot(path=f"{OUT}/r-{route.strip('#/').replace('/', '-') or 'welcome'}.png", full_page=True)
        await b.close()
    print(json.dumps({'providers': [(x['id'], x['configured'], x['status']) for x in caps['providers']], 'probe': probe, 'lessonAudio': tts[:6], 'horizontalOverflow': over}, indent=1))
    print('\n'.join(dict.fromkeys(errs)) or 'no console errors')

asyncio.run(main())

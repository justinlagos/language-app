"""Checks a live deployment: real audio per voice role, onboarding, first lesson, console errors.
Usage: python3 -I tools/prod_check.py <base url> <outdir>"""
import asyncio, sys, os, json
from playwright.async_api import async_playwright
BASE, OUT = sys.argv[1].rstrip('/'), sys.argv[2]
os.makedirs(OUT, exist_ok=True)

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
                tts.append({'id': r.url.split('id=')[1].split('&')[0], 'status': r.status, 'standIn': h.get('x-audio-fallback-voice'), 'model': h.get('x-audio-model'), 'type': h.get('content-type')})
        pg.on('response', lambda r: asyncio.ensure_future(on_resp(r)))
        await pg.goto(BASE + '/'); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=f'{OUT}/01-welcome.png')
        caps = await pg.evaluate("() => fetch('/api/capabilities').then(r => r.json())")
        probe = await pg.evaluate("""async () => { const out = []; for (const id of ['i.nnoo', 'i.achoro_m_nri', 'e.listen_repeat', 'c.morning-greeting.p1']) { const r = await fetch('/api/tts?id=' + id + '&v=2'); const b = await r.arrayBuffer(); out.push({ id, status: r.status, standIn: r.headers.get('x-audio-fallback-voice'), model: r.headers.get('x-audio-model'), bytes: b.byteLength }); } return out; }""")
        async def click(t):
            await pg.get_by_text(t).first.click(timeout=8000); await pg.wait_for_timeout(400)
        await click('Get started'); await click('Continue'); await click('Me'); await click('18 or over'); await click('Continue')
        await pg.fill('#nm', 'Justin'); await pg.fill('#pl', 'Kent'); await click('Continue')
        await click('None yet'); await click('Continue'); await click('Not at all'); await click('Continue'); await click('Continue')
        await click('10 minutes'); await click('Continue'); await click('Skip and start at the beginning'); await click('Start learning')
        await pg.wait_for_timeout(1500); await pg.screenshot(path=f'{OUT}/02-today.png')
        await click('Start lesson'); await pg.wait_for_timeout(4000)
        await pg.screenshot(path=f'{OUT}/03-lesson.png')
        over = {}
        for route in ['#/today', '#/learn', '#/unit/u1', '#/speak', '#/practise', '#/pronounce', '#/pronounce/akwa_egg', '#/library', '#/library/dictionary', '#/grammar/g_tone', '#/progress', '#/family', '#/settings', '#/settings/status', '#/lesson/u1l1', '#/']:
            await pg.goto(BASE + '/' + route); await pg.wait_for_timeout(1500)
            w = await pg.evaluate("() => [document.documentElement.scrollWidth, innerWidth]")
            if w[0] > w[1]: over[route] = w
            await pg.screenshot(path=f"{OUT}/r-{route.strip('#/').replace('/', '-') or 'welcome'}.png", full_page=True)
        played = await pg.evaluate("() => !!document.querySelector('.play-big.playing') || performance.getEntriesByType('resource').some(e => e.name.includes('/api/tts'))")
        await b.close()
    print(json.dumps({'providers': [(x['id'], x['configured'], x['status']) for x in caps['providers']], 'probe': probe, 'lessonAudio': tts[:6], 'audioRequested': played, 'horizontalOverflow': over}, indent=1))
    print('\n'.join(dict.fromkeys(errs)) or 'no console errors')

asyncio.run(main())

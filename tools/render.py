"""Render routes with a saved store. python3 -I render.py <store.json> <outdir> <w> <h> <name=route> ..."""
import asyncio, sys, json
from playwright.async_api import async_playwright
store, OUT, W, H = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
routes = [a.split('=', 1) for a in sys.argv[5:]]
FONTCSS = open('/home/claude/nnoo/app/_testfonts/fonts.css').read()
data = open(store).read()

async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2)
        await ctx.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(status=200, content_type='text/css', body=FONTCSS))
        await ctx.route('https://fonts.gstatic.com/**', lambda r: r.abort())
        await ctx.add_init_script("localStorage.setItem('nnoo.v2', " + repr(data) + ")")
        pg = await ctx.new_page()
        pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        for name, route in routes:
            await pg.goto('http://localhost:8790/app/' + route); await pg.wait_for_timeout(1200)
            await pg.screenshot(path=f'{OUT}/{name}.png', full_page=True)
            spec = await pg.evaluate(open('/home/claude/nnoo/devtools/extract.js').read()); spec['screen'] = name
            open(f'{OUT}/{name}.json', 'w').write(json.dumps(spec, ensure_ascii=False, indent=1))
        await b.close()
    print('\n'.join(errs) or 'no errors')
asyncio.run(main())

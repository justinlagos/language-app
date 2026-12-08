# Accessibility scan: axe-core (WCAG 2.0, 2.1 and 2.2 A and AA rules) on every main route, plus horizontal
# overflow at every test width, in both languages and in light, audio and reduced-motion modes.
# Automated checks find only part of the problems. Keyboard and screen reader checks are separate.
# Usage: python3 -I tools/a11y_scan.py <base url> <path to axe.min.js>
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE, AXE = sys.argv[1].rstrip('/') + '/', open(sys.argv[2]).read()
import os
WIDTHS = [int(x) for x in os.environ.get('WIDTHS', '320,375,390,430,768,1024,1440,1920').split(',')]
SEED = """([lang]) => { const id='a11y'; const k = lang==='ig'?id:id+':'+lang;
 const d={schema:2,family:{id:'f',createdAt:Date.now(),settings:{keepRecordings:false,reducedMotion:'system',showEnglish:true,childMinutes:10,childMic:true,sounds:true,haptics:true}},
 learners:[{id,name:'Ada',kind:'adult',age:'adult',language:lang,path:'standard',category:'new',minutes:10,place:'London',createdAt:Date.now()}],activeLearnerId:id,progress:{},testing:{dayOffset:0}};
 d.progress[k]={items:{},lessons:{u1l1:{status:'done'},u1l2:{status:'done'},u1l3:{status:'done'}},convs:{},attempts:[],days:{},discovery:null,last:null}; localStorage.setItem('nnoo.v2',JSON.stringify(d)); }"""
ROUTES = ['', 'learn', 'unit/u1', 'unit/u7', 'lesson/u1l4', 'speak', 'speak/morning-elder', 'practise', 'practise/mistakes', 'words', 'grammar', 'pronounce', 'pronounce/oko_vehicle', 'you', 'progress', 'family', 'settings', 'settings/status', 'profiles', 'start']
async def main():
    out, over, n = {}, [], 0
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'])
        for lang in ('yo', 'ig'):
            for w in WIDTHS:
                ctx = await b.new_context(viewport={'width': w, 'height': 800}, reduced_motion='reduce' if w == 375 else 'no-preference'); pg = await ctx.new_page()
                for r in ROUTES:
                    await pg.goto(BASE); await pg.wait_for_timeout(200)
                    await pg.evaluate('localStorage.clear()')
                    if r not in ('', 'start'): await pg.evaluate(SEED, [lang])
                    await pg.goto(BASE + '?a=' + str(n) + '#/' + r); n += 1; await pg.wait_for_timeout(1100)
                    ov = await pg.evaluate('document.documentElement.scrollWidth - innerWidth')
                    if ov > 0: over.append((lang, w, r, ov))
                    if w in (390, 1440):
                        await pg.add_script_tag(content=AXE)
                        res = await pg.evaluate("""async () => { const r = await axe.run(document, {runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}}); return r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,t:v.nodes.slice(0,3).map(n=>n.target.join(' '))})); }""")
                        if res: out[f'{lang} {w} {r or "welcome"}'] = res
                await ctx.close()
        await b.close()
    print('routes', len(ROUTES), 'widths', len(WIDTHS), 'languages 2')
    print('overflow', over or 'none')
    print('axe violations', json.dumps(out, indent=1) if out else 'none')
asyncio.run(main())

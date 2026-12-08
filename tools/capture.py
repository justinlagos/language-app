# Captures a fixed set of screens at the agreed test widths, for before and after comparisons.
# Seeds a Yoruba learner with Unit 1 lessons 1 to 3 done, so Learn, Speak and Practise show real states.
# Usage: python3 -I tools/capture.py <base url> <out dir> [widths comma separated]
import asyncio, sys, os
from playwright.async_api import async_playwright
BASE, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2]
WIDTHS = [int(x) for x in (sys.argv[3] if len(sys.argv) > 3 else '320,375,390,430,768,1024,1440,1920').split(',')]
SCREENS = [('welcome', ''), ('learn', 'learn'), ('lesson', 'lesson/u1l4'), ('speak', 'speak'), ('conversation', 'speak/meeting-someone'),
           ('practise', 'practise'), ('words', 'words'), ('you', 'you'), ('progress', 'progress'), ('studio', 'pronounce/oko_vehicle')]
SEED = """() => { const id='cap'; const k=id+':yo'; const now=Date.now();
 const d={schema:2,family:{id:'f',createdAt:now,settings:{keepRecordings:false,reducedMotion:'system',showEnglish:true,childMinutes:10,childMic:true,sounds:false,haptics:false}},
 learners:[{id,name:'Kay',kind:'adult',age:'adult',language:'yo',path:'standard',category:'some',minutes:10,place:'London',createdAt:now}],activeLearnerId:id,progress:{},testing:{dayOffset:0}};
 const items={}; ['bawo_ni','e_kaabo','e_se','o_se','beeni','rara','se_daadaa_ni','daadaa_ni','e_kaaaro','o_dabo'].forEach((x,i)=>items[x]={first:now-86400000*3,last:now-86400000,skills:{listen:{c:i%3?1:0,n:1},recall:{c:i%2,n:1}},speak:{model:1,independent:i%2,said:1,close:0,notyet:0},srs:{step:0,due:new Date(now-86400000).toISOString().slice(0,10),lapses:i%3?0:1,reps:1,lastDay:null}});
 const attempts=[]; Object.keys(items).forEach((x,i)=>{attempts.push({t:now-86400000*2,day:'',skill:'listen',item:x,ok:i%3!==0}); attempts.push({t:now-86400000*2,day:'',skill:'recall',item:x,ok:i%2===0,reason:i%2?'dots':null});});
 d.progress[k]={items,lessons:{u1l1:{status:'done',completed:[now]},u1l2:{status:'done'},u1l3:{status:'done'},u1l6:{status:'done'}},convs:{},attempts,days:{},discovery:null,last:{at:now,kind:'lesson',id:'u1l3',title:'Morning, afternoon, evening'}};
 localStorage.setItem('nnoo.v2',JSON.stringify(d)); }"""
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
                                    proxy={'server': os.environ['HTTPS_PROXY']} if os.environ.get('HTTPS_PROXY') and BASE.startswith('https') else None)
        for w in WIDTHS:
            ctx = await b.new_context(viewport={'width': w, 'height': 900 if w >= 768 else 844}, device_scale_factor=1, ignore_https_errors=True)
            pg = await ctx.new_page()
            errs = []
            pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
            pg.on('pageerror', lambda e: errs.append(str(e)))
            only = os.environ.get('ONLY')
            for name, route in SCREENS:
                if only and name not in only.split(','): continue
                await pg.goto(BASE); await pg.wait_for_timeout(300)
                if name == 'welcome': await pg.evaluate('localStorage.clear()')
                else: await pg.evaluate(SEED)
                await pg.goto(BASE + '?r=' + name + '#/' + route); await pg.wait_for_timeout(2200 if name in ('conversation', 'lesson') else 1300)
                await pg.screenshot(path=f'{OUT}/{name}-{w}.png', full_page=name not in ('lesson', 'conversation'))
            if errs: print(w, 'console errors:', errs[:5])
            await ctx.close()
        await b.close()
asyncio.run(main())

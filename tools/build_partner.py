"""Partner preview build: the app with a fixed set of Indigenius AI clips, for hosting on its own.

    python3 -I tools/build_partner.py <clipsDir> <outDir>

<clipsDir> is the output of tools/partner_voices.js (indigenius.json plus audio/). The build is the
app at the site root, with the clips listed in content/<lang>/recordings.json as provisional
Indigenius AI audio, so they play before anything else. Every other request goes to the live
API, which the host proxies (Netlify: _redirects), so English and any line without a clip use the
main app's voice. Nothing in the repo is changed.
"""
import json, os, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src, out = sys.argv[1], sys.argv[2]
API = 'https://language-app-xi-eosin.vercel.app'
if os.path.exists(out):
    shutil.rmtree(out)
os.makedirs(out)
for d in ('src', 'content', 'fonts', 'vendor'):
    shutil.copytree(os.path.join(ROOT, d), os.path.join(out, d))
shutil.copy(os.path.join(ROOT, 'styles.css'), out)
shutil.copy(os.path.join(ROOT, 'app', 'index.html'), os.path.join(out, 'index.html'))
shutil.copytree(os.path.join(src, 'audio'), os.path.join(out, 'audio'))
clips = json.load(open(os.path.join(src, 'indigenius.json')))['clips']
for lang in ('ig', 'yo'):
    p = os.path.join(out, 'content', lang, 'recordings.json')
    rec = json.load(open(p))
    rec['note'] = 'Partner preview: Indigenius AI clips, cut to remove the spoken credit. Provisional AI voice, not checked by a native speaker.'
    rec['recordings'] = [{'clip': c['clip'], 'url': c['url'], 'status': 'provisional', 'provider': 'indigenius', 'speaker': c['voice']} for c in clips if c['clip'].startswith(lang + ':')]
    json.dump(rec, open(p, 'w'), ensure_ascii=False, indent=1)
open(os.path.join(out, 'netlify.toml'), 'w').write('[build]\n  publish = "."\n  command = ""\n')
open(os.path.join(out, '_redirects'), 'w').write(f'/api/*  {API}/api/:splat  200\n')
open(os.path.join(out, '_headers'), 'w').write(
    '/*\n  Permissions-Policy: microphone=(self)\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n'
    '/audio/*\n  Cache-Control: public, max-age=86400\n/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n')
n = {l: sum(1 for c in clips if c['clip'].startswith(l + ':')) for l in ('ig', 'yo')}
size = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(out) for f in fs)
print(f'built {out}: Igbo {n["ig"]} clips, Yoruba {n["yo"]} clips, {size / 1e6:.1f} MB')

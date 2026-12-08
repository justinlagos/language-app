// Produces dist/: one minified module bundle, minified CSS and JSON, the API functions.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const esbuild = require('esbuild');
const APP = path.resolve(__dirname, '..'), OUT = path.resolve(__dirname, '../dist');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const hash = (b) => crypto.createHash('sha1').update(b).digest('hex').slice(0, 8);
(async () => {
  // htm drops whitespace that contains a newline, so indentation inside templates can go.
  const strip = { name: 'strip-indent', setup(b) { b.onLoad({ filter: /\.js$/ }, (a) => ({ contents: fs.readFileSync(a.path, 'utf8').replace(/\n[ \t]+/g, '\n'), loader: 'js' })); } };
  const js = await esbuild.build({ entryPoints: [path.join(APP, 'src/main.js')], bundle: true, minify: true, format: 'esm', target: 'es2020', write: false, legalComments: 'none', plugins: [strip] });
  const jsBuf = Buffer.from(js.outputFiles[0].contents);
  const jsName = `app.${hash(jsBuf)}.js`;
  fs.writeFileSync(path.join(OUT, jsName), jsBuf);
  const css = await esbuild.transform(fs.readFileSync(path.join(APP, 'styles.css'), 'utf8'), { loader: 'css', minify: true });
  const cssName = `styles.${hash(css.code)}.css`;
  fs.writeFileSync(path.join(OUT, cssName), css.code);
  let html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8')
    .replace('<link rel="stylesheet" href="/styles.css">', `<link rel="stylesheet" href="/${cssName}">`)
    .replace('<link rel="modulepreload" href="/vendor/preact.js">\n', '')
    .replace('<script type="module" src="/src/main.js"></script>', `<script type="module" src="/${jsName}"></script>`);
  fs.writeFileSync(path.join(OUT, 'index.html'), html);
  const copyJson = (rel) => { const d = JSON.parse(fs.readFileSync(path.join(APP, rel), 'utf8')); fs.mkdirSync(path.dirname(path.join(OUT, rel)), { recursive: true }); fs.writeFileSync(path.join(OUT, rel), JSON.stringify(d)); };
  for (const f of fs.readdirSync(path.join(APP, 'content/ig'))) copyJson('content/ig/' + f);
  copyJson('content/instructions.json');
  for (const rel of ['api/tts.js', 'api/capabilities.js', 'api/_lib/clips.js', 'api/_lib/providers.js', 'vercel.json']) {
    fs.mkdirSync(path.dirname(path.join(OUT, rel)), { recursive: true });
    fs.copyFileSync(path.join(APP, rel), path.join(OUT, rel));
  }
  let total = 0; const list = [];
  const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else { const s = fs.statSync(p).size; total += s; list.push([path.relative(OUT, p), s]); } } };
  walk(OUT);
  list.forEach(([f, s]) => console.log(String(s).padStart(7), f));
  console.log('TOTAL', total);
})();

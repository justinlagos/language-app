// Runs in the page. Returns a structured description of the rendered screen.
(() => {
  const root = document.getElementById('app');
  const r = (el) => { const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y + scrollY), w: Math.round(b.width), h: Math.round(b.height) }; };
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const hex = (c) => c ? '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase() : null;
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const bgOf = (el) => { let e = el; while (e && e !== document.documentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0.5) return c; e = e.parentElement; } return parse(getComputedStyle(document.body).backgroundColor); };
  const visible = (el) => { const s = getComputedStyle(el); const b = el.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && b.width > 0 && b.height > 0 && s.opacity !== '0'; };
  const name = (el) => (el.getAttribute('aria-label') || (el.labels && el.labels[0] ? el.labels[0].innerText : '') || el.innerText || el.getAttribute('title') || el.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 60);

  // Component hierarchy: elements with a class name, to depth 6.
  const tree = (el, d) => {
    if (d > 6 || !visible(el)) return null;
    const kids = [...el.children].map((c) => tree(c, d + 1)).filter(Boolean);
    const cls = (el.getAttribute('class') || '').trim();
    const node = { el: el.tagName.toLowerCase() + (cls ? '.' + cls.split(/\s+/).join('.') : ''), box: r(el) };
    if (el.getAttribute('role')) node.role = el.getAttribute('role');
    if (kids.length) node.children = kids; else { const t = (el.innerText || '').trim(); if (t) node.text = t.slice(0, 50); }
    return cls || kids.length ? node : null;
  };

  const texts = [...root.querySelectorAll('*')].filter((e) => visible(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  const type = {}, colors = {}, contrast = [];
  for (const e of texts) {
    const s = getComputedStyle(e);
    const k = `${s.fontFamily.split(',')[0].replace(/"/g, '')} ${s.fontWeight} ${s.fontSize}/${s.lineHeight}`;
    (type[k] = type[k] || { n: 0, sample: (e.innerText || e.textContent || "").trim().slice(0, 30), lang: e.closest('[lang]') ? e.closest('[lang]').getAttribute('lang') : null }).n++;
    const fg = parse(s.color), bg = bgOf(e);
    if (fg && bg) {
      const cr = ratio(fg, bg), size = parseFloat(s.fontSize), bold = parseInt(s.fontWeight, 10) >= 700;
      const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
      const key = hex(fg) + ' on ' + hex(bg);
      colors[key] = Math.round(cr * 100) / 100;
      if (cr < need && !e.closest('[disabled],[aria-disabled="true"]')) contrast.push({ text: (e.innerText || e.textContent || "").trim().slice(0, 40), pair: key, ratio: Math.round(cr * 100) / 100, need });
    }
  }
  const interactive = [...root.querySelectorAll('a[href],button,input,[role="button"],[tabindex]')].filter(visible).map((e) => {
    const b = e.getBoundingClientRect();
    return { el: e.tagName.toLowerCase() + (e.className ? '.' + String(e.className).split(/\s+/)[0] : ''), name: name(e), w: Math.round(b.width), h: Math.round(b.height), disabled: !!e.disabled };
  });
  const small = interactive.filter((i) => !i.disabled && (i.w < 44 || i.h < 44) && !/^a\.(btn-text|back)$/.test(i.el)).map((i) => `${i.el} "${i.name}" ${i.w}x${i.h}`);
  const unnamed = interactive.filter((i) => !i.name).map((i) => i.el);
  const headings = [...root.querySelectorAll('h1,h2,h3')].filter(visible).map((h) => h.tagName.toLowerCase() + ': ' + (h.innerText || "").trim().slice(0, 40));
  const igText = [...root.querySelectorAll('[lang="ig"]')].filter(visible).length;
  // Spacing: vertical gaps between direct children of the main column.
  const col = root.querySelector('.page, .player-body .ex, .ob, .conv-body, .welcome-hero');
  const gaps = [];
  if (col) { const k = [...col.children].filter(visible).map((c) => c.getBoundingClientRect()); for (let i = 1; i < k.length; i++) gaps.push(Math.round(k[i].top - k[i - 1].bottom)); }
  const lefts = {};
  texts.forEach((e) => { const x = Math.round(e.getBoundingClientRect().left); lefts[x] = (lefts[x] || 0) + 1; });
  const nav = [...root.querySelectorAll('a[href]')].filter(visible).map((a) => ({ to: a.getAttribute('href'), name: name(a) }));
  return {
    route: location.hash || '#/', viewport: { w: innerWidth, h: innerHeight }, documentHeight: document.documentElement.scrollHeight,
    hierarchy: tree(root, 0),
    typography: Object.entries(type).map(([k, v]) => Object.assign({ style: k }, v)).sort((a, b) => b.n - a.n),
    colours: colors,
    contrastFailures: contrast,
    spacing: { mainColumnGaps: gaps },
    alignment: { textLeftEdges: Object.entries(lefts).map(([x, n]) => ({ x: +x, n })).sort((a, b) => b.n - a.n).slice(0, 6) },
    navigation: nav,
    interactive: { count: interactive.length, items: interactive, belowTargetSize: small, unnamed },
    accessibility: { headings, igboTextNodesWithLang: igText, imagesWithoutAlt: [...root.querySelectorAll('img:not([alt])')].length, reducedMotion: document.documentElement.dataset.motion || 'system' }
  };
})();

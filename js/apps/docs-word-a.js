/* Docs Word A: Word-style commands for the Docs editor, part 1.
   Shared helpers (K.docWord), the page layout engine (page size, margins, columns, headers, watermark, line numbers),
   and the Font, Paragraph, Lists, Styles and View groups. Loads after docs-plus2.js.
   Edits to the text save a Version history snapshot first. Page settings are stored on the document (doc.layout). */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc, EP = K.edPlus, H = EP.h, { N, T, S, C } = H;
  const A = 'docs', L = EP.apps[A].lib;
  const W = (K.docWord = { v: 1 });
  const add = (c, l, i, f) => EP.add(A, c, l, i, f), ask = (c, l, i, fl, f) => EP.ask(A, c, l, i, fl, f);
  [['WFont', 'Font and characters', 'edit'], ['WPara', 'Paragraph', 'list'], ['WList', 'Bullets and numbering', 'hash'], ['WStyle', 'Styles and themes', 'palette'], ['WLayout', 'Page layout', 'expand'], ['WView', 'View', 'search']].forEach((c) => EP.cat(A, c[0], c[1], c[2]));

  /* ---------- helpers ---------- */
  const BLOCK = 'p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,td,th,dd,dt';
  W.BLOCK = BLOCK;
  W.range = (x) => { x.restore(); const s = getSelection(); return s.rangeCount ? s.getRangeAt(0) : null; };
  W.hasSel = (x) => !!(x.sel() && x.sel().trim());
  W.mut = (x, label, fn) => { const n = fn(); if (n === 0 || n === false) { UI.toast('Nothing to change'); return; } x.snap('Before: ' + label); x.touch(); UI.toast(label + (typeof n === 'number' ? ': ' + n + ' change' + (n === 1 ? '' : 's') : '')); };
  /* the blocks touched by the selection, or the one holding the caret */
  W.blocks = (x) => {
    const ed = x.ed(), r = W.range(x); if (!r) return [];
    const all = Array.from(ed.querySelectorAll(BLOCK)).filter((b) => !b.querySelector(BLOCK));
    if (r.collapsed || !x.sel().trim()) { let n = r.startContainer; n = n.nodeType === 1 ? n : n.parentElement; const b = n && n.closest(BLOCK); return b && ed.contains(b) ? [b] : []; }
    const out = all.filter((b) => { try { return r.intersectsNode(b); } catch (e) { return false; } });
    return out;
  };
  W.blocksOrAll = (x, whole) => { const b = whole ? [] : W.blocks(x); return b.length ? b : Array.from(x.ed().querySelectorAll(BLOCK)).filter((e) => !e.querySelector(BLOCK)); };
  /* wrap the selection in a span with css (an object or a string) */
  W.wrapSel = (x, css, label, cls) => {
    if (!W.hasSel(x)) { UI.toast('Select some text in the document first'); return; }
    const r = W.range(x); if (!r) return;
    W.mut(x, label, () => {
      const sp = document.createElement('span'); if (cls) sp.className = cls;
      if (typeof css === 'string') sp.setAttribute('style', css); else Object.assign(sp.style, css);
      try { r.surroundContents(sp); } catch (e) { sp.appendChild(r.extractContents()); r.insertNode(sp); }
      return 1;
    });
  };
  /* make a tool that styles the selected text */
  const fmt = (c, l, i, css, cls) => add(c, l, i, (x) => W.wrapSel(x, css, l, cls));
  const fmtAsk = (c, l, i, fields, fn) => ask(c, l, i, fields, (v, x) => { const css = fn(v); if (css) W.wrapSel(x, css, l.replace(/…$/, '')); });
  /* styles for paragraphs (the caret's, the selection's, or all) */
  const para = (c, l, i, css, whole) => add(c, l, i, (x) => W.mut(x, l, () => { const b = W.blocksOrAll(x, whole); b.forEach((e) => Object.entries(css).forEach(([k, v]) => { e.style[k] = v; })); return b.length; }));
  const paraAsk = (c, l, i, fields, fn, whole) => ask(c, l, i, fields, (v, x) => { const css = fn(v); if (css) W.mut(x, l.replace(/…$/, ''), () => { const b = W.blocksOrAll(x, whole); b.forEach((e) => Object.entries(css).forEach(([k, val]) => { e.style[k] = val; })); return b.length; }); });
  W.fmt = fmt; W.fmtAsk = fmtAsk; W.para = para; W.paraAsk = paraAsk; W.add = add; W.ask = ask;
  W.num = (v, d) => (Number.isFinite(+v) ? +v : d);

  /* ---------- page layout engine ---------- */
  const PAGES = { A3: [1123, 1587], A4: [794, 1123], A5: [559, 794], B5: [665, 945], Letter: [816, 1056], Legal: [816, 1344], Tabloid: [1056, 1632], Executive: [696, 1008], Statement: [528, 816] };
  const MARGINS = { Normal: [96, 96, 96, 96], Narrow: [48, 48, 48, 48], Moderate: [96, 72, 96, 72], Wide: [96, 192, 96, 192], Mirrored: [96, 96, 96, 120], 'Office 2003 default': [96, 120, 96, 120] };
  W.PAGES = PAGES; W.MARGINS = MARGINS;
  W.layout = (x) => Object.assign({}, (x.doc() && x.doc().layout) || {});
  W.setLayout = (x, patch, label) => { const cur = W.layout(x), nx = Object.assign({}, cur, patch); Object.keys(nx).forEach((k) => { if (nx[k] === null || nx[k] === undefined || nx[k] === '') delete nx[k]; }); K.db.update('docs', x.id(), { layout: nx }, { label: label || 'Page layout' }); W.apply(); UI.toast(label || 'Page layout'); };
  let styleEl = null;
  W.apply = () => {
    const ed = document.querySelector('.view-docs .doc-editor'); if (!ed) return;
    const id = K.shell.route && K.shell.route.id, d = id && K.db.get('docs', id), l = (d && d.layout) || {};
    if (!styleEl) { styleEl = document.getElementById('docw-css'); if (!styleEl) { styleEl = document.createElement('style'); styleEl.id = 'docw-css'; document.head.appendChild(styleEl); } }
    const sz = PAGES[l.size || 'A4'] || PAGES.A4, land = l.orient === 'landscape', pw = land ? sz[1] : sz[0], ph = land ? sz[0] : sz[1];
    const m = l.margins || MARGINS.Normal;
    const css = [];
    if (l.size || l.orient || l.margins) css.push('.doc-editor[data-wl]{box-sizing:border-box;max-width:' + pw + 'px;margin-left:auto;margin-right:auto;padding:' + m[0] + 'px ' + m[1] + 'px ' + m[2] + 'px ' + (m[3] + (l.gutter || 0)) + 'px}');
    /* never let columns get narrower than about 120px: tiny multi-column boxes make the browser lay out for minutes */
    const usable = pw - m[1] - m[3] - (l.gutter || 0), gap = l.colGap || 36, cols = Math.max(1, Math.min(l.cols | 0, Math.floor((usable + gap) / (120 + gap))));
    if (cols > 1) css.push('.doc-editor[data-wl]{column-count:' + cols + ';column-gap:' + gap + 'px' + (l.colRule ? ';column-rule:1px solid #999' : '') + '}');
    if (l.hyphens) css.push('.doc-editor[data-wl]{hyphens:auto;-webkit-hyphens:auto}');
    if (l.justify) css.push('.doc-editor[data-wl] p{text-align:justify}');
    if (l.pageColor) css.push('.doc-editor[data-wl]{background:' + l.pageColor + '}');
    if (l.pageBorder) css.push('.doc-editor[data-wl]{border:' + l.pageBorder + '}');
    if (l.zoom) css.push('.doc-editor[data-wl]{zoom:' + l.zoom + '%}');
    if (l.lineNo) css.push('.doc-editor[data-wl]{counter-reset:docwln}.doc-editor[data-wl] p,.doc-editor[data-wl] li{counter-increment:docwln;position:relative}.doc-editor[data-wl] p::before,.doc-editor[data-wl] li::before{content:counter(docwln);position:absolute;left:-2.6em;width:2em;text-align:right;color:#999;font-size:.75em}');
    if (l.marks) css.push('.doc-editor[data-wl] p::after,.doc-editor[data-wl] li::after,.doc-editor[data-wl] h1::after,.doc-editor[data-wl] h2::after,.doc-editor[data-wl] h3::after{content:"¶";color:#8aa;margin-left:.3em;font-size:.8em}');
    if (l.watermark) css.push('.doc-editor[data-wl]{background-image:url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="500" height="300"><text x="250" y="170" font-size="64" font-family="sans-serif" font-weight="700" fill="#888" fill-opacity=".16" text-anchor="middle" transform="rotate(-30 250 150)">' + String(l.watermark).replace(/[<&>]/g, '') + '</text></svg>') + '");background-repeat:repeat-y;background-position:center top}');
    if (l.readMode) css.push('.doc-editor[data-wl]{max-width:680px!important;font-size:1.12em;line-height:1.75;margin:0 auto}');
    if (l.pageBreakLines) css.push('.doc-editor[data-wl]{background-image:repeating-linear-gradient(to bottom,transparent 0,transparent ' + (ph - 2) + 'px,#c9d3ea ' + (ph - 2) + 'px,#c9d3ea ' + ph + 'px)}');
    if (l.theme) css.push(W.themeCss(l.theme));
    if (l.dark) css.push('.doc-editor[data-wl]{background:#1d1f24!important;color:#e6e6e6}.doc-editor[data-wl] a{color:#8ab4ff}');
    css.push('@media print{@page{size:' + (l.size || 'A4') + (land ? ' landscape' : '') + ';margin:' + Math.round(m[0] * 0.2646) + 'mm ' + Math.round(m[1] * 0.2646) + 'mm ' + Math.round(m[2] * 0.2646) + 'mm ' + Math.round(m[3] * 0.2646) + 'mm' + (l.footer || l.pageNums || l.header ? ';@bottom-center{content:' + (l.pageNums ? (l.pageNumFormat === 'of' ? '"Page " counter(page) " of " counter(pages)' : 'counter(page)') : '""') + ';font-size:9pt}' : '') + (l.header ? '@top-center{content:"' + String(l.header).replace(/["\\]/g, '') + '";font-size:9pt}' : '') + (l.footer ? '@bottom-left{content:"' + String(l.footer).replace(/["\\]/g, '') + '";font-size:9pt}' : '') + '}.doc-editor[data-wl]{padding:0!important;max-width:none!important;zoom:100%!important}}');
    styleEl.textContent = css.join('\n');
    ed.setAttribute('data-wl', '1');
    ed.style.fontFamily = l.font || ed.style.fontFamily;
    if (l.fontSize) ed.style.fontSize = l.fontSize + 'px'; else if (ed.dataset.wlfs) ed.style.fontSize = '';
    ed.style.lineHeight = l.lineHeight || '';
    ed.dataset.wlfs = l.fontSize ? '1' : '';
    ed.setAttribute('spellcheck', l.spell === false ? 'false' : 'true');
    if (l.rtl) ed.setAttribute('dir', 'rtl'); else ed.removeAttribute('dir');
    if (l.lang) ed.setAttribute('lang', l.lang); else ed.removeAttribute('lang');
    if (l.locked) ed.setAttribute('contenteditable', 'false'); else if (ed.getAttribute('contenteditable') === 'false') ed.setAttribute('contenteditable', 'true');
  };
  W.themes = {
    Office: { h: '#2f5496', a: '#2f5496', hf: 'Calibri, Arial, sans-serif', bf: 'Calibri, Arial, sans-serif' },
    Classic: { h: '#222222', a: '#8b0000', hf: 'Georgia, serif', bf: 'Georgia, serif' },
    Modern: { h: '#0f766e', a: '#0f766e', hf: '"Segoe UI", Arial, sans-serif', bf: '"Segoe UI", Arial, sans-serif' },
    Warm: { h: '#9a3412', a: '#c2410c', hf: 'Georgia, serif', bf: 'Arial, sans-serif' },
    Ocean: { h: '#075985', a: '#0284c7', hf: 'Verdana, sans-serif', bf: 'Verdana, sans-serif' },
    Forest: { h: '#166534', a: '#15803d', hf: 'Trebuchet MS, sans-serif', bf: 'Georgia, serif' },
    Mono: { h: '#111111', a: '#444444', hf: '"Courier New", monospace', bf: '"Courier New", monospace' },
    Violet: { h: '#6d28d9', a: '#7c3aed', hf: 'Arial, sans-serif', bf: 'Arial, sans-serif' },
    Sunset: { h: '#be123c', a: '#e11d48', hf: 'Palatino, serif', bf: 'Helvetica, Arial, sans-serif' },
    Slate: { h: '#334155', a: '#475569', hf: 'Tahoma, sans-serif', bf: 'Tahoma, sans-serif' }
  };
  W.themeCss = (name) => { const t = W.themes[name]; if (!t) return ''; return '.doc-editor[data-wl] h1,.doc-editor[data-wl] h2,.doc-editor[data-wl] h3,.doc-editor[data-wl] h4{color:' + t.h + ';font-family:' + t.hf + '}.doc-editor[data-wl]{font-family:' + t.bf + '}.doc-editor[data-wl] a{color:' + t.a + '}.doc-editor[data-wl] th{background:' + t.a + ';color:#fff}.doc-editor[data-wl] blockquote{border-left:4px solid ' + t.a + '}'; };
  let queued = false;
  const queue = () => { if (!queued) { queued = true; (window.requestAnimationFrame || setTimeout)(() => { queued = false; try { W.apply(); } catch (e) { console.warn(e); } }); } };
  if (typeof MutationObserver !== 'undefined') { new MutationObserver((ml) => { if (ml.some((m) => Array.from(m.addedNodes).some((n) => n.nodeType === 1 && (n.matches('.doc-editor') || n.querySelector('.doc-editor'))))) queue(); }).observe(document.getElementById('view') || document.body, { childList: true, subtree: true }); }
  window.addEventListener('hashchange', queue); queue();

  /* ---------- Font and characters (WFont) ---------- */
  const FONTS = [['Arial', 'Arial, Helvetica, sans-serif'], ['Calibri', 'Calibri, Carlito, sans-serif'], ['Cambria', 'Cambria, Georgia, serif'], ['Courier New', '"Courier New", monospace'], ['Garamond', 'Garamond, Georgia, serif'], ['Georgia', 'Georgia, serif'], ['Helvetica', 'Helvetica, Arial, sans-serif'], ['Impact', 'Impact, sans-serif'], ['Palatino', '"Palatino Linotype", Palatino, serif'], ['Segoe UI', '"Segoe UI", sans-serif'], ['Tahoma', 'Tahoma, sans-serif'], ['Times New Roman', '"Times New Roman", Times, serif'], ['Trebuchet MS', '"Trebuchet MS", sans-serif'], ['Verdana', 'Verdana, sans-serif'], ['System UI', 'system-ui, sans-serif'], ['Serif', 'serif'], ['Sans serif', 'sans-serif'], ['Monospace', 'monospace'], ['Cursive', 'cursive'], ['Fantasy', 'fantasy']];
  W.FONTS = FONTS;
  const fontOpts = FONTS.map((f) => [f[1], f[0]]);
  const COLORS = [['Black', '#000000'], ['Dark grey', '#444444'], ['Grey', '#888888'], ['Red', '#c62828'], ['Orange', '#ef6c00'], ['Yellow', '#f9a825'], ['Green', '#2e7d32'], ['Teal', '#00796b'], ['Blue', '#1565c0'], ['Indigo', '#3949ab'], ['Purple', '#6a1b9a'], ['Pink', '#c2185b'], ['Brown', '#5d4037'], ['White', '#ffffff']];
  const HILITES = [['Yellow', '#fff176'], ['Green', '#a5d6a7'], ['Cyan', '#80deea'], ['Pink', '#f48fb1'], ['Orange', '#ffcc80'], ['Lilac', '#ce93d8'], ['Light grey', '#e0e0e0'], ['Light blue', '#90caf9']];
  W.COLORS = COLORS; W.HILITES = HILITES;
  const colorOpts = COLORS.map((c) => [c[1], c[0]]), hiOpts = HILITES.map((c) => [c[1], c[0]]);
  fmtAsk('WFont', 'Font for the selection…', 'edit', [S('f', 'Font', fontOpts)], (v) => ({ fontFamily: v.f }));
  fmtAsk('WFont', 'Font size for the selection…', 'edit', [N('n', 'Size (points)', 12)], (v) => ({ fontSize: Math.min(200, Math.max(1, v.n)) + 'pt' }));
  add('WFont', 'Grow the selected text (one step)', 'up', (x) => stepSize(x, 1.15, 'Grow font'));
  add('WFont', 'Shrink the selected text (one step)', 'down', (x) => stepSize(x, 1 / 1.15, 'Shrink font'));
  const stepSize = (x, f, label) => { if (!W.hasSel(x)) return UI.toast('Select some text in the document first'); const r = W.range(x); let n = r.startContainer; n = n.nodeType === 1 ? n : n.parentElement; const cur = parseFloat(getComputedStyle(n).fontSize) || 16; W.wrapSel(x, { fontSize: Math.round(Math.min(300, Math.max(4, cur * f))) + 'px' }, label); };
  fmtAsk('WFont', 'Text colour from the palette…', 'palette', [S('c', 'Colour', colorOpts)], (v) => ({ color: v.c }));
  fmtAsk('WFont', 'Custom text colour (hex)…', 'palette', [T('c', 'Colour, like #1a73e8', '#1a73e8')], (v) => (/^#[0-9a-f]{3,8}$/i.test(v.c.trim()) ? { color: v.c.trim() } : (UI.toast('Use a hex colour like #1a73e8', { error: true }), null)));
  fmtAsk('WFont', 'Highlight colour from the palette…', 'pen', [S('c', 'Colour', hiOpts)], (v) => ({ backgroundColor: v.c }));
  fmt('WFont', 'Remove highlight from the selection', 'eraser', { backgroundColor: 'transparent' });
  fmt('WFont', 'Small capitals', 'edit', { fontVariant: 'small-caps' });
  fmt('WFont', 'All capitals (display only)', 'edit', { textTransform: 'uppercase' });
  fmt('WFont', 'Lowercase look (display only)', 'edit', { textTransform: 'lowercase' });
  fmt('WFont', 'Capitalise each word (display only)', 'edit', { textTransform: 'capitalize' });
  fmt('WFont', 'Double underline', 'edit', { textDecoration: 'underline', textDecorationStyle: 'double' });
  fmt('WFont', 'Dotted underline', 'edit', { textDecoration: 'underline', textDecorationStyle: 'dotted' });
  fmt('WFont', 'Dashed underline', 'edit', { textDecoration: 'underline', textDecorationStyle: 'dashed' });
  fmt('WFont', 'Wavy underline', 'edit', { textDecoration: 'underline', textDecorationStyle: 'wavy' });
  fmt('WFont', 'Thick underline', 'edit', { textDecoration: 'underline', textDecorationThickness: '3px' });
  fmtAsk('WFont', 'Underline colour…', 'palette', [S('c', 'Colour', colorOpts)], (v) => ({ textDecoration: 'underline', textDecorationColor: v.c }));
  fmt('WFont', 'Double strikethrough', 'edit', { textDecoration: 'line-through', textDecorationStyle: 'double' });
  fmt('WFont', 'Overline', 'edit', { textDecoration: 'overline' });
  fmt('WFont', 'Bold (heavy 900)', 'edit', { fontWeight: '900' });
  fmt('WFont', 'Light weight', 'edit', { fontWeight: '300' });
  fmt('WFont', 'Normal weight and style', 'eraser', { fontWeight: 'normal', fontStyle: 'normal' });
  fmt('WFont', 'Italic (oblique)', 'edit', { fontStyle: 'oblique' });
  fmtAsk('WFont', 'Letter spacing…', 'edit', [N('n', 'Spacing in points (negative to condense)', 1)], (v) => ({ letterSpacing: v.n + 'pt' }));
  fmt('WFont', 'Expand letter spacing (1 pt)', 'expand', { letterSpacing: '1pt' });
  fmt('WFont', 'Condense letter spacing (-0.5 pt)', 'minus', { letterSpacing: '-0.5pt' });
  fmt('WFont', 'Normal letter spacing', 'eraser', { letterSpacing: 'normal' });
  fmtAsk('WFont', 'Word spacing…', 'edit', [N('n', 'Extra space in points', 3)], (v) => ({ wordSpacing: v.n + 'pt' }));
  fmtAsk('WFont', 'Scale the text width…', 'expand', [N('n', 'Percent (50 to 300)', 120)], (v) => ({ display: 'inline-block', transform: 'scaleX(' + Math.min(3, Math.max(0.5, v.n / 100)) + ')', transformOrigin: 'left' }));
  fmtAsk('WFont', 'Raise or lower the text…', 'up', [N('n', 'Points (positive raises, negative lowers)', 3)], (v) => ({ position: 'relative', top: -v.n + 'pt' }));
  fmt('WFont', 'Text shadow', 'edit', { textShadow: '1px 1px 2px rgba(0,0,0,.45)' });
  fmt('WFont', 'Glow', 'edit', { textShadow: '0 0 6px #4da3ff, 0 0 12px #4da3ff' });
  fmt('WFont', 'Outline text', 'edit', { color: 'transparent', webkitTextStroke: '1px #222' });
  fmt('WFont', 'Embossed text', 'edit', { textShadow: '-1px -1px 0 #fff, 1px 1px 0 #666', color: '#999' });
  fmt('WFont', 'Engraved text', 'edit', { textShadow: '1px 1px 0 #fff, -1px -1px 0 #777', color: '#999' });
  fmtAsk('WFont', 'Text opacity…', 'edit', [N('n', 'Opacity percent', 60)], (v) => ({ opacity: Math.min(100, Math.max(5, v.n)) / 100 }));
  fmtAsk('WFont', 'Box around the selected text…', 'board', [S('c', 'Colour', colorOpts)], (v) => ({ border: '1px solid ' + v.c, padding: '0 3px', borderRadius: '3px' }));
  fmt('WFont', 'Pill label (rounded shaded box)', 'board', { backgroundColor: '#e3ecff', padding: '1px 8px', borderRadius: '999px', fontSize: '.9em' });
  fmt('WFont', 'Keyboard key look', 'board', { fontFamily: 'monospace', border: '1px solid #aaa', borderBottomWidth: '2px', borderRadius: '4px', padding: '0 5px', backgroundColor: '#f4f4f4', fontSize: '.9em' });
  fmt('WFont', 'Inline code look', 'edit', { fontFamily: 'ui-monospace, Menlo, Consolas, monospace', backgroundColor: '#f0f0f0', padding: '0 4px', borderRadius: '3px', fontSize: '.92em' });
  fmt('WFont', 'Marker underline (thick yellow)', 'pen', { backgroundImage: 'linear-gradient(transparent 60%, #ffe066 60%)' });
  fmt('WFont', 'Redacted (black bar)', 'eraser', { backgroundColor: '#000', color: '#000' });
  fmt('WFont', 'Hidden text', 'eraser', { display: 'none' }, 'docw-hidden');
  add('WFont', 'Show or hide the hidden text', 'search', (x) => { const ed = x.ed(), on = ed.dataset.showHidden === '1'; ed.dataset.showHidden = on ? '' : '1'; ed.querySelectorAll('.docw-hidden').forEach((e) => { e.style.display = on ? 'none' : 'inline'; e.style.opacity = on ? '' : '.5'; }); UI.toast(on ? 'Hidden text hidden' : 'Hidden text shown'); });
  fmt('WFont', 'Do not spell-check the selection', 'check', {}, 'docw-nospell');
  add('WFont', 'Set the language of the selection…', 'edit', async (x) => { if (!W.hasSel(x)) return UI.toast('Select some text in the document first'); const v = await UI.form({ title: 'Language', ok: 'Apply', fields: [S('l', 'Language', [['en-US', 'English (US)'], ['en-GB', 'English (UK)'], ['fr', 'French'], ['de', 'German'], ['es', 'Spanish'], ['it', 'Italian'], ['pt', 'Portuguese'], ['nl', 'Dutch'], ['sv', 'Swedish'], ['pl', 'Polish'], ['ru', 'Russian'], ['ar', 'Arabic'], ['he', 'Hebrew'], ['ja', 'Japanese'], ['zh', 'Chinese'], ['ko', 'Korean'], ['hi', 'Hindi'], ['tr', 'Turkish']])] }); if (!v) return; const r = W.range(x); W.mut(x, 'Language', () => { const sp = document.createElement('span'); sp.lang = v.l; if (/^(ar|he)/.test(v.l)) sp.dir = 'rtl'; try { r.surroundContents(sp); } catch (e) { sp.appendChild(r.extractContents()); r.insertNode(sp); } return 1; }); });
  add('WFont', 'Right-to-left selection', 'left', (x) => W.wrapSel(x, { direction: 'rtl', unicodeBidi: 'embed' }, 'Right to left'));
  add('WFont', 'Left-to-right selection', 'right', (x) => W.wrapSel(x, { direction: 'ltr', unicodeBidi: 'embed' }, 'Left to right'));
  add('WFont', 'Toggle case of the selection (aA)', 'edit', (x) => { if (!x.needSel()) return; x.replaceSel(x.sel().replace(/\p{L}/gu, (c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()))); });
  add('WFont', 'Alternate case (aLtErNaTe)', 'edit', (x) => { if (!x.needSel()) return; let i = 0; x.replaceSel(x.sel().replace(/\p{L}/gu, (c) => (i++ % 2 ? c.toUpperCase() : c.toLowerCase()))); });
  add('WFont', 'Reverse the selected text', 'edit', (x) => { if (!x.needSel()) return; x.replaceSel(Array.from(x.sel()).reverse().join('')); });
  add('WFont', 'Wrap the selection in brackets…', 'edit', async (x) => { if (!x.needSel()) return; const v = await UI.form({ title: 'Brackets', ok: 'Wrap', fields: [S('b', 'Brackets', [['()', '( )'], ['[]', '[ ]'], ['{}', '{ }'], ['<>', '< >'], ['«»', '« »'], ['“”', '“ ”'], ['‘’', '‘ ’'], ['**', '** **']])] }); if (v) x.replaceSel(v.b[0] + x.sel() + v.b[v.b.length - 1]); });
  add('WFont', 'Copy the look of the selection (format painter)', 'copy', (x) => { if (!W.hasSel(x)) return UI.toast('Select some text in the document first'); const r = W.range(x); let n = r.startContainer; n = n.nodeType === 1 ? n : n.parentElement; const cs = getComputedStyle(n); W.painter = { fontFamily: cs.fontFamily, fontSize: cs.fontSize, color: cs.color, fontWeight: cs.fontWeight, fontStyle: cs.fontStyle, textDecoration: cs.textDecorationLine, backgroundColor: cs.backgroundColor }; UI.toast('Look copied. Select text and use “Apply the copied look”.'); });
  add('WFont', 'Apply the copied look (format painter)', 'edit', (x) => { if (!W.painter) return UI.toast('Copy a look first'); W.wrapSel(x, W.painter, 'Apply look'); });
  add('WFont', 'Clear formatting of the whole document', 'eraser', (x) => x.edit('Clear all formatting', (d) => { let n = 0; d.querySelectorAll('[style],font,span,b,strong,i,em,u,s,mark').forEach((e) => { if (e.closest('pre')) return; if (/^(SPAN|FONT|B|STRONG|I|EM|U|S|MARK)$/.test(e.tagName)) L.unwrap(e); else e.removeAttribute('style'); n++; }); return n; }));
  ask('WFont', 'Default font size for the document…', 'edit', [N('n', 'Size in pixels (0 to reset)', 16)], (v, x) => W.setLayout(x, { fontSize: v.n > 0 ? Math.min(40, Math.max(8, v.n)) : null }, 'Document font size'));
  ask('WFont', 'Default line height for the document…', 'edit', [N('n', 'Line height (1 to 3, 0 to reset)', 1.5)], (v, x) => W.setLayout(x, { lineHeight: v.n > 0 ? String(Math.min(3, Math.max(1, v.n))) : null }, 'Line height'));
  ask('WFont', 'Default font for the document (saved with it)…', 'edit', [S('f', 'Font', fontOpts)], (v, x) => W.setLayout(x, { font: v.f }, 'Document font'));
  add('WFont', 'Special characters: insert a symbol…', 'plus', async (x) => { const v = await UI.form({ title: 'Insert symbol', ok: 'Insert', fields: [S('g', 'Group', Object.keys(W.SYMS)), T('s', 'Or type the symbols to insert')] }); if (!v) return; x.insertHtml(esc(v.s || W.SYMS[v.g].join(' '))); });
  W.SYMS = { 'Common': ['©', '®', '™', '§', '¶', '†', '‡', '•', '·', '…', '°', '′', '″', '№'], 'Currency': ['$', '€', '£', '¥', '¢', '₹', '₽', '₩', '₺', '₿', '฿', '₫', '₴', '₦'], 'Maths': ['±', '×', '÷', '≈', '≠', '≤', '≥', '∞', '√', '∑', '∏', '∫', '∂', '∆', 'π', 'µ', '∈', '∉', '∩', '∪', '⊂', '⊃', '∴', '∵'], 'Fractions': ['½', '⅓', '⅔', '¼', '¾', '⅕', '⅛', '⅜', '⅝', '⅞'], 'Superscripts': ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹', 'ⁿ'], 'Arrows': ['←', '↑', '→', '↓', '↔', '↕', '⇐', '⇒', '⇔', '↩', '↪', '➜', '➤'], 'Shapes': ['■', '□', '▲', '△', '▼', '▽', '◆', '◇', '●', '○', '★', '☆', '♠', '♣', '♥', '♦'], 'Marks': ['✓', '✔', '✗', '✘', '☐', '☑', '☒', '✚', '✱', '❝', '❞'], 'Greek': ['α', 'β', 'γ', 'δ', 'ε', 'θ', 'λ', 'μ', 'σ', 'φ', 'ω', 'Δ', 'Σ', 'Ω'], 'Latin': ['à', 'á', 'â', 'ä', 'ã', 'å', 'æ', 'ç', 'è', 'é', 'ê', 'ë', 'ì', 'í', 'î', 'ï', 'ñ', 'ò', 'ó', 'ô', 'ö', 'õ', 'ø', 'œ', 'ß', 'ù', 'ú', 'û', 'ü', 'ý', 'ÿ'] };
  Object.keys(W.SYMS).forEach((g) => add('WFont', 'Insert symbols: ' + g.toLowerCase(), 'plus', (x) => x.insertHtml(esc(W.SYMS[g].join(' ')))));
  add('WFont', 'Insert a non-breaking space', 'plus', (x) => x.insertHtml('&nbsp;'));
  add('WFont', 'Insert a non-breaking hyphen', 'plus', (x) => x.insertHtml('&#8209;'));
  add('WFont', 'Insert an optional hyphen (soft)', 'plus', (x) => x.insertHtml('&shy;'));
  add('WFont', 'Insert a thin space', 'plus', (x) => x.insertHtml('&thinsp;'));
  add('WFont', 'Insert an en space', 'plus', (x) => x.insertHtml('&ensp;'));
  add('WFont', 'Insert an em space', 'plus', (x) => x.insertHtml('&emsp;'));
  add('WFont', 'Insert a line break', 'plus', (x) => x.insertHtml('<br>'));
  add('WFont', 'Insert a zero-width space', 'plus', (x) => x.insertHtml('&#8203;'));
  add('WFont', 'Insert the date in a format…', 'calendar', async (x) => { const v = await UI.form({ title: 'Insert date', ok: 'Insert', fields: [S('f', 'Format', W.DATEFMT.map((f, i) => [i, f[0] + '   ' + f[1](new Date())]))] }); if (v) x.insertHtml(esc(W.DATEFMT[+v.f][1](new Date()))); });
  const dd = (d) => String(d).padStart(2, '0');
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  W.DATEFMT = [['ISO', (d) => d.getFullYear() + '-' + dd(d.getMonth() + 1) + '-' + dd(d.getDate())], ['Day/Month/Year', (d) => dd(d.getDate()) + '/' + dd(d.getMonth() + 1) + '/' + d.getFullYear()], ['Month/Day/Year', (d) => dd(d.getMonth() + 1) + '/' + dd(d.getDate()) + '/' + d.getFullYear()], ['Long', (d) => d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear()], ['US long', (d) => MON[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear()], ['With weekday', (d) => DAY[d.getDay()] + ', ' + d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear()], ['Short month', (d) => d.getDate() + ' ' + MON[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear()], ['Month and year', (d) => MON[d.getMonth()] + ' ' + d.getFullYear()], ['Time 24h', (d) => dd(d.getHours()) + ':' + dd(d.getMinutes())], ['Time 12h', (d) => ((d.getHours() % 12) || 12) + ':' + dd(d.getMinutes()) + ' ' + (d.getHours() < 12 ? 'AM' : 'PM')], ['Date and time', (d) => d.getFullYear() + '-' + dd(d.getMonth() + 1) + '-' + dd(d.getDate()) + ' ' + dd(d.getHours()) + ':' + dd(d.getMinutes())], ['Year', (d) => String(d.getFullYear())], ['Week number', (d) => 'Week ' + Math.ceil((((d - new Date(d.getFullYear(), 0, 1)) / 86400000) + new Date(d.getFullYear(), 0, 1).getDay() + 1) / 7)]];
  /* ---------- Paragraph (WPara) ---------- */
  [['left', 'Align left', 'left'], ['center', 'Centre', 'board'], ['right', 'Align right', 'right'], ['justify', 'Justify', 'list']].forEach(([k, l, i]) => para('WPara', l + ' (current paragraph or selection)', i, { textAlign: k }));
  para('WPara', 'Align left (whole document)', 'left', { textAlign: 'left' }, true);
  para('WPara', 'Justify (whole document)', 'list', { textAlign: 'justify' }, true);
  paraAsk('WPara', 'Left indent…', 'right', [N('n', 'Indent in cm', 1.25)], (v) => ({ marginLeft: v.n + 'cm' }));
  paraAsk('WPara', 'Right indent…', 'left', [N('n', 'Indent in cm', 1.25)], (v) => ({ marginRight: v.n + 'cm' }));
  paraAsk('WPara', 'Hanging indent…', 'right', [N('n', 'Hang by (cm)', 1.25)], (v) => ({ paddingLeft: v.n + 'cm', textIndent: -v.n + 'cm' }));
  paraAsk('WPara', 'First-line indent…', 'right', [N('n', 'Indent in cm (negative for outdent)', 1.25)], (v) => ({ textIndent: v.n + 'cm' }));
  add('WPara', 'Increase indent (1.25 cm)', 'right', (x) => W.mut(x, 'Increase indent', () => { const b = W.blocks(x); b.forEach((e) => { e.style.marginLeft = (parseFloat(e.style.marginLeft) || 0) + 1.25 + 'cm'; }); return b.length; }));
  add('WPara', 'Decrease indent (1.25 cm)', 'left', (x) => W.mut(x, 'Decrease indent', () => { const b = W.blocks(x); b.forEach((e) => { e.style.marginLeft = Math.max(0, (parseFloat(e.style.marginLeft) || 0) - 1.25) + 'cm'; }); return b.length; }));
  para('WPara', 'Remove indents', 'eraser', { marginLeft: '', marginRight: '', textIndent: '', paddingLeft: '' });
  [['1', 'Single'], ['1.15', '1.15'], ['1.5', '1.5'], ['2', 'Double'], ['2.5', '2.5'], ['3', 'Triple']].forEach(([k, l]) => para('WPara', 'Line spacing: ' + l, 'list', { lineHeight: k }));
  paraAsk('WPara', 'Line spacing: exactly…', 'list', [N('n', 'Points', 18)], (v) => ({ lineHeight: Math.max(6, v.n) + 'pt' }));
  paraAsk('WPara', 'Space before paragraph…', 'up', [N('n', 'Points', 12)], (v) => ({ marginTop: v.n + 'pt' }));
  paraAsk('WPara', 'Space after paragraph…', 'down', [N('n', 'Points', 8)], (v) => ({ marginBottom: v.n + 'pt' }));
  para('WPara', 'No space between paragraphs', 'minus', { marginTop: '0', marginBottom: '0' }, true);
  para('WPara', 'Open space between paragraphs (12 pt after)', 'expand', { marginBottom: '12pt' }, true);
  para('WPara', 'Keep the paragraph on one page', 'check', { breakInside: 'avoid' });
  para('WPara', 'Keep with the next paragraph', 'link', { breakAfter: 'avoid' });
  para('WPara', 'Start the paragraph on a new page', 'down', { breakBefore: 'page' });
  para('WPara', 'Allow the paragraph to split across pages', 'eraser', { breakInside: 'auto', breakAfter: 'auto', breakBefore: 'auto' });
  add('WPara', 'Keep every heading with the text after it', 'check', (x) => W.mut(x, 'Headings keep with next', () => { const h = x.ed().querySelectorAll('h1,h2,h3,h4,h5,h6'); h.forEach((e) => { e.style.breakAfter = 'avoid'; }); return h.length; }));
  paraAsk('WPara', 'Paragraph shading…', 'palette', [S('c', 'Colour', hiOpts)], (v) => ({ backgroundColor: v.c, padding: '4px 8px' }));
  para('WPara', 'Remove paragraph shading', 'eraser', { backgroundColor: '', padding: '' });
  [['Box', { border: '1px solid #666', padding: '6px 10px' }], ['Top border', { borderTop: '1px solid #666', paddingTop: '6px' }], ['Bottom border', { borderBottom: '1px solid #666', paddingBottom: '6px' }], ['Left border (bar)', { borderLeft: '4px solid #2f5bea', paddingLeft: '10px' }], ['Right border', { borderRight: '1px solid #666', paddingRight: '6px' }], ['Double border', { border: '3px double #666', padding: '6px 10px' }], ['Dashed border', { border: '1px dashed #666', padding: '6px 10px' }], ['Rounded box', { border: '1px solid #999', borderRadius: '8px', padding: '8px 12px' }], ['Shadow box', { border: '1px solid #ccc', boxShadow: '3px 3px 6px rgba(0,0,0,.2)', padding: '8px 12px' }]].forEach(([l, css]) => para('WPara', 'Border: ' + l, 'board', css));
  para('WPara', 'Border: remove', 'eraser', { border: '', borderTop: '', borderBottom: '', borderLeft: '', borderRight: '', boxShadow: '', borderRadius: '', padding: '' });
  paraAsk('WPara', 'Border colour…', 'palette', [S('c', 'Colour', colorOpts)], (v) => ({ borderColor: v.c }));
  paraAsk('WPara', 'Border width…', 'board', [N('n', 'Pixels', 2)], (v) => ({ borderWidth: v.n + 'px', borderStyle: 'solid' }));
  para('WPara', 'Right-to-left paragraph', 'left', { direction: 'rtl', textAlign: 'right' });
  para('WPara', 'Left-to-right paragraph', 'right', { direction: 'ltr', textAlign: 'left' });
  para('WPara', 'Orphan and widow control', 'check', { orphans: '2', widows: '2' }, true);
  para('WPara', 'Hyphenate paragraphs', 'edit', { hyphens: 'auto' }, true);
  para('WPara', 'Do not hyphenate paragraphs', 'edit', { hyphens: 'none' }, true);
  para('WPara', 'Paragraph in two columns', 'table', { columnCount: '2', columnGap: '28px' });
  para('WPara', 'Paragraph in three columns', 'table', { columnCount: '3', columnGap: '22px' });
  para('WPara', 'Single column paragraph', 'eraser', { columnCount: '', columnGap: '' });
  paraAsk('WPara', 'Paragraph width limit…', 'expand', [N('n', 'Maximum width in characters', 60)], (v) => ({ maxWidth: Math.max(10, v.n) + 'ch' }));
  para('WPara', 'Centre a narrow paragraph block', 'board', { maxWidth: '36em', marginLeft: 'auto', marginRight: 'auto' });
  add('WPara', 'Drop cap on the first letter of the paragraph', 'edit', (x) => W.mut(x, 'Drop cap', () => { const b = W.blocks(x)[0]; if (!b) return 0; const tn = L.tnodes(b)[0]; if (!tn || !tn.data.trim()) return 0; const s = tn.data, i = s.search(/\S/); const sp = document.createElement('span'); sp.className = 'docw-dropcap'; sp.setAttribute('style', 'float:left;font-size:3.2em;line-height:.85;padding:.05em .1em 0 0;font-weight:700'); sp.textContent = s[i]; tn.data = s.slice(i + 1); tn.parentNode.insertBefore(sp, tn); return 1; }));
  add('WPara', 'Remove drop caps', 'eraser', (x) => W.mut(x, 'Remove drop caps', () => { const l = x.ed().querySelectorAll('.docw-dropcap'); l.forEach((e) => { e.replaceWith(document.createTextNode(e.textContent)); }); return l.length; }));
  add('WPara', 'Sort the selected paragraphs A to Z', 'sort', (x) => W.mut(x, 'Sort paragraphs', () => { const b = W.blocks(x); if (b.length < 2) return 0; const par = b[0].parentNode; const s = b.slice().sort((p, q) => p.textContent.localeCompare(q.textContent)); const marker = document.createComment('s'); par.insertBefore(marker, b[0]); s.forEach((e) => par.insertBefore(e, marker)); marker.remove(); return b.length; }));
  add('WPara', 'Sort the selected paragraphs Z to A', 'sort', (x) => W.mut(x, 'Sort paragraphs', () => { const b = W.blocks(x); if (b.length < 2) return 0; const par = b[0].parentNode; const s = b.slice().sort((p, q) => q.textContent.localeCompare(p.textContent)); const marker = document.createComment('s'); par.insertBefore(marker, b[0]); s.forEach((e) => par.insertBefore(e, marker)); marker.remove(); return b.length; }));
  add('WPara', 'Move the paragraph up', 'up', (x) => W.mut(x, 'Move up', () => { const b = W.blocks(x)[0]; if (!b) return 0; const t = b.closest('li') || b, p = t.previousElementSibling; if (!p) return 0; t.parentNode.insertBefore(t, p); return 1; }));
  add('WPara', 'Move the paragraph down', 'down', (x) => W.mut(x, 'Move down', () => { const b = W.blocks(x)[0]; if (!b) return 0; const t = b.closest('li') || b, n = t.nextElementSibling; if (!n) return 0; t.parentNode.insertBefore(n, t); return 1; }));
  add('WPara', 'Duplicate the paragraph', 'copy', (x) => W.mut(x, 'Duplicate paragraph', () => { const b = W.blocks(x)[0]; if (!b) return 0; b.after(b.cloneNode(true)); return 1; }));
  add('WPara', 'Delete the paragraph', 'trash', (x) => W.mut(x, 'Delete paragraph', () => { const b = W.blocks(x)[0]; if (!b) return 0; b.remove(); return 1; }));
  add('WPara', 'Insert an empty paragraph before', 'plus', (x) => W.mut(x, 'Empty paragraph before', () => { const b = W.blocks(x)[0]; if (!b) return 0; const t = b.closest('li,td,th') ? b : b; const p = document.createElement('p'); p.innerHTML = '<br>'; (t.closest('li,td,th') || t).before(p); return 1; }));
  add('WPara', 'Insert an empty paragraph after', 'plus', (x) => W.mut(x, 'Empty paragraph after', () => { const b = W.blocks(x)[0]; if (!b) return 0; const p = document.createElement('p'); p.innerHTML = '<br>'; (b.closest('li,td,th') || b).after(p); return 1; }));
  add('WPara', 'Split the paragraph at the cursor', 'minus', (x) => { const r = W.range(x); if (!r) return; W.mut(x, 'Split paragraph', () => { const b = W.blocks(x)[0]; if (!b || !r.collapsed) return 0; const tail = document.createRange(); tail.setStart(r.startContainer, r.startOffset); tail.setEndAfter(b.lastChild || b); const frag = tail.extractContents(); const nb = b.cloneNode(false); nb.appendChild(frag); b.after(nb); return 1; }); });
  add('WPara', 'Merge the paragraph with the next', 'down', (x) => W.mut(x, 'Merge paragraphs', () => { const b = W.blocks(x)[0], n = b && b.nextElementSibling; if (!b || !n || n.tagName !== b.tagName) return 0; b.append(' '); while (n.firstChild) b.appendChild(n.firstChild); n.remove(); return 1; }));
  add('WPara', 'Select the paragraph', 'target', (x) => { const b = W.blocks(x)[0]; if (!b) return; const r = document.createRange(); r.selectNodeContents(b); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.dispatchEvent(new Event('selectionchange')); });
  add('WPara', 'Show or hide paragraph marks (¶)', 'search', (x) => W.setLayout(x, { marks: W.layout(x).marks ? null : 1 }, 'Paragraph marks'));
  add('WPara', 'Turn on line numbers', 'list', (x) => W.setLayout(x, { lineNo: 1 }, 'Line numbers on'));
  add('WPara', 'Turn off line numbers', 'eraser', (x) => W.setLayout(x, { lineNo: null }, 'Line numbers off'));
  add('WPara', 'Justify all text in the document (saved)', 'list', (x) => W.setLayout(x, { justify: W.layout(x).justify ? null : 1 }, 'Justified text'));
  add('WPara', 'Hyphenate the document (saved)', 'edit', (x) => W.setLayout(x, { hyphens: W.layout(x).hyphens ? null : 1 }, 'Hyphenation'));
  add('WPara', 'Turn paragraphs into a table of two columns (term and text)', 'table', (x) => W.mut(x, 'Paragraphs to two columns', () => { const b = W.blocks(x).filter((e) => e.tagName === 'P'); if (!b.length) return 0; const rows = b.map((p) => { const t = p.textContent, i = t.search(/[:\-–—]\s/); return i > 0 ? [t.slice(0, i), t.slice(i + 1).trim()] : [t, '']; }); const tb = document.createElement('table'); tb.innerHTML = rows.map((r) => '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>').join(''); b[0].before(tb); b.forEach((p) => p.remove()); return rows.length; }));
  /* ---------- Bullets and numbering (WList) ---------- */
  const listOf = (x) => { const b = W.blocks(x)[0]; return b && b.closest('ul,ol'); };
  const listStyle = (label, type, tag) => add('WList', label, 'list', (x) => W.mut(x, label, () => { let l = listOf(x); if (!l) { const b = W.blocks(x)[0]; if (!b || b.tagName !== 'P') return 0; l = document.createElement(tag); const li = document.createElement('li'); li.innerHTML = b.innerHTML; l.appendChild(li); b.replaceWith(l); } else if (l.tagName.toLowerCase() !== tag) l = L.retag(l, tag); l.style.listStyleType = type; return 1; }));
  [['Bullets: disc', 'disc', 'ul'], ['Bullets: circle', 'circle', 'ul'], ['Bullets: square', 'square', 'ul'], ['Bullets: dash', '"– "', 'ul'], ['Bullets: arrow', '"➜ "', 'ul'], ['Bullets: check mark', '"✓ "', 'ul'], ['Bullets: star', '"★ "', 'ul'], ['Bullets: diamond', '"◆ "', 'ul'], ['Bullets: none', 'none', 'ul'], ['Numbers: 1, 2, 3', 'decimal', 'ol'], ['Numbers: 01, 02, 03', 'decimal-leading-zero', 'ol'], ['Numbers: a, b, c', 'lower-alpha', 'ol'], ['Numbers: A, B, C', 'upper-alpha', 'ol'], ['Numbers: i, ii, iii', 'lower-roman', 'ol'], ['Numbers: I, II, III', 'upper-roman', 'ol'], ['Numbers: Greek α, β, γ', 'lower-greek', 'ol'], ['Numbers: Hebrew', 'hebrew', 'ol'], ['Numbers: Hiragana', 'hiragana', 'ol']].forEach((a) => listStyle(a[0] + ' (current list)', a[1], a[2]));
  add('WList', 'Make the paragraph a list item', 'list', (x) => W.mut(x, 'Paragraph to list', () => { const b = W.blocks(x).filter((e) => e.tagName === 'P'); if (!b.length) return 0; const ul = document.createElement('ul'); b.forEach((p) => { const li = document.createElement('li'); li.innerHTML = p.innerHTML; ul.appendChild(li); }); b[0].before(ul); b.forEach((p) => p.remove()); return b.length; }));
  add('WList', 'Make the paragraph a numbered item', 'hash', (x) => W.mut(x, 'Paragraph to numbered list', () => { const b = W.blocks(x).filter((e) => e.tagName === 'P'); if (!b.length) return 0; const ol = document.createElement('ol'); b.forEach((p) => { const li = document.createElement('li'); li.innerHTML = p.innerHTML; ol.appendChild(li); }); b[0].before(ol); b.forEach((p) => p.remove()); return b.length; }));
  add('WList', 'Turn the list into paragraphs', 'eraser', (x) => W.mut(x, 'List to paragraphs', () => { const l = listOf(x); if (!l) return 0; const f = document.createDocumentFragment(); Array.from(l.children).forEach((li) => { const p = document.createElement('p'); p.innerHTML = li.innerHTML; f.appendChild(p); }); l.replaceWith(f); return 1; }));
  add('WList', 'Increase list level (nest the item)', 'right', (x) => W.mut(x, 'Nest list item', () => { const li = W.blocks(x)[0]; const it = li && li.closest('li'); if (!it) return 0; const prev = it.previousElementSibling; if (!prev) return 0; let sub = prev.querySelector(':scope > ul,:scope > ol'); if (!sub) { sub = document.createElement(it.parentElement.tagName.toLowerCase()); prev.appendChild(sub); } sub.appendChild(it); return 1; }));
  add('WList', 'Decrease list level (move the item out)', 'left', (x) => W.mut(x, 'Outdent list item', () => { const b = W.blocks(x)[0]; const it = b && b.closest('li'); if (!it) return 0; const sub = it.parentElement, up = sub.parentElement && sub.parentElement.closest('li'); if (!up) return 0; up.after(it); if (!sub.children.length) sub.remove(); return 1; }));
  add('WList', 'Restart numbering at 1', 'refresh', (x) => W.mut(x, 'Restart numbering', () => { const l = listOf(x); if (!l || l.tagName !== 'OL') return 0; l.start = 1; return 1; }));
  ask('WList', 'Start numbering at…', 'hash', [N('n', 'First number', 1)], (v, x) => W.mut(x, 'Start numbering', () => { const l = listOf(x); if (!l || l.tagName !== 'OL') return 0; l.start = Math.trunc(v.n); return 1; }));
  add('WList', 'Continue numbering from the previous list', 'down', (x) => W.mut(x, 'Continue numbering', () => { const l = listOf(x); if (!l || l.tagName !== 'OL') return 0; let p = l.previousElementSibling; while (p && p.tagName !== 'OL') p = p.previousElementSibling; if (!p) return 0; l.start = p.start + p.children.length; return 1; }));
  add('WList', 'Multilevel numbering (1, 1.1, 1.1.1) on this list', 'hash', (x) => W.mut(x, 'Multilevel numbering', () => { const l = listOf(x); if (!l) return 0; const top = l.parentElement && l.parentElement.closest('ol,ul') ? l.parentElement.closest('ol,ul') : l; if (!x.ed().querySelector('#docw-ml')) { /* counters */ } top.classList.add('docw-ml'); const id = 'docw-ml-css'; if (!document.getElementById(id)) { const s = document.createElement('style'); s.id = id; s.textContent = '.docw-ml,.docw-ml ol,.docw-ml ul{list-style:none;counter-reset:ml}.docw-ml li{counter-increment:ml}.docw-ml li::before{content:counters(ml,".") ". ";font-weight:600}'; document.head.appendChild(s); } return 1; }));
  add('WList', 'Remove multilevel numbering', 'eraser', (x) => W.mut(x, 'Remove multilevel numbering', () => { const l = x.ed().querySelectorAll('.docw-ml'); l.forEach((e) => e.classList.remove('docw-ml')); return l.length; }));
  add('WList', 'Merge the list with the next list', 'down', (x) => W.mut(x, 'Merge lists', () => { const l = listOf(x), n = l && l.nextElementSibling; if (!l || !n || n.tagName !== l.tagName) return 0; while (n.firstChild) l.appendChild(n.firstChild); n.remove(); return 1; }));
  add('WList', 'Split the list at the item', 'minus', (x) => W.mut(x, 'Split list', () => { const b = W.blocks(x)[0], li = b && b.closest('li'); if (!li || !li.previousElementSibling) return 0; const l = li.parentElement, nl = l.cloneNode(false); while (li.nextSibling) nl.appendChild(li.nextSibling); nl.insertBefore(li, nl.firstChild); l.after(nl); return 1; }));
  add('WList', 'Reverse the order of the list', 'sort', (x) => W.mut(x, 'Reverse list', () => { const l = listOf(x); if (!l) return 0; Array.from(l.children).reverse().forEach((c) => l.appendChild(c)); return l.children.length; }));
  add('WList', 'Sort the list A to Z', 'sort', (x) => W.mut(x, 'Sort list', () => { const l = listOf(x); if (!l) return 0; Array.from(l.children).sort((a, b) => a.textContent.localeCompare(b.textContent)).forEach((c) => l.appendChild(c)); return l.children.length; }));
  add('WList', 'Sort the list Z to A', 'sort', (x) => W.mut(x, 'Sort list', () => { const l = listOf(x); if (!l) return 0; Array.from(l.children).sort((a, b) => b.textContent.localeCompare(a.textContent)).forEach((c) => l.appendChild(c)); return l.children.length; }));
  add('WList', 'Remove duplicate items from the list', 'filter', (x) => W.mut(x, 'Remove duplicates', () => { const l = listOf(x); if (!l) return 0; const s = new Set(); let n = 0; Array.from(l.children).forEach((c) => { const k = c.textContent.trim().toLowerCase(); if (s.has(k)) { c.remove(); n++; } else s.add(k); }); return n; }));
  add('WList', 'Add an item at the end of the list', 'plus', (x) => W.mut(x, 'Add list item', () => { const l = listOf(x); if (!l) return 0; const li = document.createElement('li'); li.innerHTML = '<br>'; l.appendChild(li); return 1; }));
  add('WList', 'Convert the list to a checklist', 'check', (x) => W.mut(x, 'List to checklist', () => { const l = listOf(x); if (!l) return 0; const n = l.tagName === 'UL' ? l : L.retag(l, 'ul'); n.classList.add('checklist'); Array.from(n.children).forEach((li) => { li.dataset.checked = 'false'; }); return 1; }));
  add('WList', 'Convert the checklist to bullets', 'list', (x) => W.mut(x, 'Checklist to bullets', () => { const l = listOf(x); if (!l || !l.classList.contains('checklist')) return 0; l.classList.remove('checklist'); Array.from(l.children).forEach((li) => li.removeAttribute('data-checked')); return 1; }));
  add('WList', 'Compact list (no space between items)', 'minus', (x) => W.mut(x, 'Compact list', () => { const l = listOf(x); if (!l) return 0; Array.from(l.children).forEach((li) => { li.style.margin = '0'; }); return 1; }));
  add('WList', 'Spaced list (6 pt between items)', 'expand', (x) => W.mut(x, 'Spaced list', () => { const l = listOf(x); if (!l) return 0; Array.from(l.children).forEach((li) => { li.style.marginBottom = '6pt'; }); return 1; }));
  add('WList', 'Bold the first words of each item (up to the colon)', 'edit', (x) => W.mut(x, 'Bold item lead-in', () => { const l = listOf(x); if (!l) return 0; let n = 0; Array.from(l.children).forEach((li) => { const t = li.firstChild; if (t && t.nodeType === 3) { const i = t.data.indexOf(':'); if (i > 0 && i < 60) { const b = document.createElement('b'); b.textContent = t.data.slice(0, i + 1); t.data = t.data.slice(i + 1); li.insertBefore(b, t); n++; } } }); return n; }));
  add('WList', 'Lettered outline for the numbered lists (a, b, c) in the document', 'hash', (x) => W.mut(x, 'Lettered lists', () => { const l = x.ed().querySelectorAll('ol'); l.forEach((o) => { o.style.listStyleType = 'lower-alpha'; }); return l.length; }));
  add('WList', 'List statistics', 'chart', (x) => { const u = x.ed().querySelectorAll('ul:not(.checklist)').length, o = x.ed().querySelectorAll('ol').length, c = x.ed().querySelectorAll('ul.checklist').length, it = x.ed().querySelectorAll('li').length; H.report('Lists', H.kv([['Bullet lists', u], ['Numbered lists', o], ['Checklists', c], ['Items in all lists', it], ['Longest list', Math.max(0, ...Array.from(x.ed().querySelectorAll('ul,ol')).map((l) => l.children.length))]])); });

  /* ---------- Styles and themes (WStyle) ---------- */
  const setTag = (x, tag, label, cls, css) => W.mut(x, label, () => { const b = W.blocks(x); let n = 0; b.forEach((e) => { if (e.closest('li,td,th') && tag !== 'p') return; const t = e.tagName.toLowerCase() === tag ? e : L.retag(e, tag); if (cls) t.className = cls; else t.removeAttribute('class'); if (css) t.setAttribute('style', css); else t.removeAttribute('style'); n++; }); return n; });
  const STY = [['Normal', 'p', '', ''], ['Title', 'h1', 'docw-title', 'font-size:2.4em;font-weight:300;letter-spacing:-.01em;border-bottom:1px solid #ccc;padding-bottom:.2em'], ['Subtitle', 'p', 'docw-subtitle', 'font-size:1.3em;color:#666;letter-spacing:.02em'], ['Heading 1', 'h1', '', ''], ['Heading 2', 'h2', '', ''], ['Heading 3', 'h3', '', ''], ['Heading 4', 'h4', '', ''], ['Heading 5', 'h5', '', ''], ['Heading 6', 'h6', '', ''], ['Quote', 'blockquote', '', ''], ['Intense quote', 'blockquote', 'docw-iq', 'border-left:4px solid #2f5bea;border-right:4px solid #2f5bea;padding:10px 20px;text-align:center;font-style:italic;color:#2f5bea'], ['No spacing', 'p', 'docw-nospace', 'margin:0'], ['Caption', 'p', 'docw-caption', 'font-size:.85em;color:#555;font-style:italic;margin:.3em 0 1em'], ['Emphasis block', 'p', 'docw-emph', 'font-style:italic'], ['Strong block', 'p', 'docw-strong', 'font-weight:700'], ['Subtle block', 'p', 'docw-subtle', 'color:#777;font-style:italic'], ['Code block (paragraph)', 'pre', 'docw-code', 'background:#f4f4f4;padding:10px;border-radius:6px;font-family:ui-monospace,Consolas,monospace;white-space:pre-wrap'], ['Footnote text', 'p', 'docw-fnt', 'font-size:.8em;color:#444;margin:0'], ['Header style', 'p', 'docw-hdr', 'font-size:.85em;color:#777;border-bottom:1px solid #ddd;padding-bottom:3px'], ['Footer style', 'p', 'docw-ftr', 'font-size:.85em;color:#777;border-top:1px solid #ddd;padding-top:3px'], ['Book title', 'p', 'docw-book', 'font-variant:small-caps;font-weight:700;letter-spacing:.05em'], ['Block text', 'p', 'docw-block', 'margin:1em 2em;padding:.6em 1em;background:#f5f5f5;border-left:3px solid #aaa'], ['Salutation', 'p', 'docw-salut', 'margin-bottom:1em'], ['Signature', 'p', 'docw-sig', 'margin-top:2em'], ['Lead paragraph', 'p', 'docw-lead', 'font-size:1.2em;line-height:1.6;color:#333'], ['Small print', 'p', 'docw-small', 'font-size:.75em;color:#666'], ['Pull quote', 'blockquote', 'docw-pull', 'font-size:1.4em;font-weight:300;margin:1em 2em;padding:0 1em;border-left:6px solid #2f5bea']];
  W.STY = STY;
  STY.forEach(([l, tag, cls, css]) => add('WStyle', 'Apply style: ' + l, 'edit', (x) => setTag(x, tag, 'Style ' + l, cls, css)));
  add('WStyle', 'Update every “Title” paragraph to Heading 1', 'edit', (x) => W.mut(x, 'Title to Heading 1', () => { const l = x.ed().querySelectorAll('.docw-title'); l.forEach((e) => { e.className = ''; e.removeAttribute('style'); }); return l.length; }));
  add('WStyle', 'Clear style from the paragraph (back to Normal)', 'eraser', (x) => setTag(x, 'p', 'Clear style', '', ''));
  add('WStyle', 'Select every paragraph with the same style', 'target', (x) => { const b = W.blocks(x)[0]; if (!b) return; const sel = b.tagName.toLowerCase() + (b.className ? '.' + b.className.split(' ')[0] : ''); const l = x.ed().querySelectorAll(sel); UI.toast(l.length + ' paragraphs share this style'); if (l.length) { const r = document.createRange(); r.setStartBefore(l[0]); r.setEndAfter(l[l.length - 1]); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.dispatchEvent(new Event('selectionchange')); } });
  add('WStyle', 'Styles in use', 'chart', (x) => { const m = {}; Array.from(x.ed().querySelectorAll(BLOCK)).forEach((b) => { const k = b.tagName.toLowerCase() + (b.className ? '.' + String(b.className).split(' ')[0] : ''); m[k] = (m[k] || 0) + 1; }); H.report('Styles in use', H.bar(Object.entries(m).sort((a, b) => b[1] - a[1]))); });
  add('WStyle', 'Save the paragraph look as my style…', 'plus', async (x) => { const b = W.blocks(x)[0]; if (!b) return UI.toast('Click in a paragraph first'); const v = await UI.form({ title: 'Save style', ok: 'Save', fields: [T('n', 'Style name')] }); if (!v || !v.n.trim()) return; const st = W.loadLocal('styles', {}); st[v.n.trim()] = { tag: b.tagName.toLowerCase(), css: b.getAttribute('style') || '', cls: b.className || '' }; W.saveLocal('styles', st); UI.toast('Style saved: ' + v.n.trim()); });
  add('WStyle', 'Apply one of my saved styles…', 'edit', async (x) => { const st = W.loadLocal('styles', {}), k = Object.keys(st); if (!k.length) return UI.toast('No saved styles yet'); const v = await UI.form({ title: 'My styles', ok: 'Apply', fields: [S('n', 'Style', k)] }); if (v) setTag(x, st[v.n].tag, 'Style ' + v.n, st[v.n].cls, st[v.n].css); });
  add('WStyle', 'Delete my saved styles…', 'trash', async (x) => { const st = W.loadLocal('styles', {}), k = Object.keys(st); if (!k.length) return UI.toast('No saved styles'); const v = await UI.form({ title: 'Delete style', ok: 'Delete', fields: [S('n', 'Style', k)] }); if (v) { delete st[v.n]; W.saveLocal('styles', st); UI.toast('Deleted'); } });
  W.loadLocal = (k, d) => { try { const v = JSON.parse(localStorage.getItem('gsd.docw.' + k)); return v == null ? d : v; } catch (e) { return d; } };
  W.saveLocal = (k, v) => { try { localStorage.setItem('gsd.docw.' + k, JSON.stringify(v)); } catch (e) { UI.toast('Could not save in this browser', { error: true }); } };
  Object.keys(W.themes).forEach((n) => add('WStyle', 'Document theme: ' + n, 'palette', (x) => W.setLayout(x, { theme: n }, 'Theme ' + n)));
  add('WStyle', 'Remove the document theme', 'eraser', (x) => W.setLayout(x, { theme: null }, 'Theme removed'));
  add('WStyle', 'Heading colour for the whole document…', 'palette', (x) => { UI.form({ title: 'Heading colour', ok: 'Apply', fields: [S('c', 'Colour', colorOpts)] }).then((v) => { if (v) W.mut(x, 'Heading colour', () => { const h = x.ed().querySelectorAll('h1,h2,h3,h4,h5,h6'); h.forEach((e) => { e.style.color = v.c; }); return h.length; }); }); });
  add('WStyle', 'Heading font for the whole document…', 'edit', (x) => { UI.form({ title: 'Heading font', ok: 'Apply', fields: [S('f', 'Font', fontOpts)] }).then((v) => { if (v) W.mut(x, 'Heading font', () => { const h = x.ed().querySelectorAll('h1,h2,h3,h4,h5,h6'); h.forEach((e) => { e.style.fontFamily = v.f; }); return h.length; }); }); });
  add('WStyle', 'Underline every Heading 1', 'edit', (x) => W.mut(x, 'Underline headings', () => { const h = x.ed().querySelectorAll('h1'); h.forEach((e) => { e.style.borderBottom = '2px solid #2f5bea'; e.style.paddingBottom = '.2em'; }); return h.length; }));
  add('WStyle', 'Centre every Heading 1', 'board', (x) => W.mut(x, 'Centre headings', () => { const h = x.ed().querySelectorAll('h1'); h.forEach((e) => { e.style.textAlign = 'center'; }); return h.length; }));
  add('WStyle', 'Small capitals for every Heading 2', 'edit', (x) => W.mut(x, 'Small caps headings', () => { const h = x.ed().querySelectorAll('h2'); h.forEach((e) => { e.style.fontVariant = 'small-caps'; }); return h.length; }));
  add('WStyle', 'Remove all heading formatting overrides', 'eraser', (x) => W.mut(x, 'Heading overrides removed', () => { const h = x.ed().querySelectorAll('h1,h2,h3,h4,h5,h6'); h.forEach((e) => e.removeAttribute('style')); return h.length; }));
  add('WStyle', 'Title case for every heading', 'edit', (x) => x.edit('Title case headings', (d) => { let n = 0; d.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach((h) => { const t = H.title(h.textContent); if (t !== h.textContent) { h.textContent = t; n++; } }); return n; }));
  add('WStyle', 'Style sets: Formal letter look', 'docs', (x) => W.setLayout(x, { font: 'Georgia, serif', fontSize: 16, lineHeight: '1.5', theme: 'Classic', margins: W.MARGINS.Normal, size: 'A4' }, 'Formal letter look'));
  add('WStyle', 'Style sets: Report look', 'docs', (x) => W.setLayout(x, { font: 'Calibri, Carlito, sans-serif', fontSize: 15, lineHeight: '1.4', theme: 'Office', margins: W.MARGINS.Normal, size: 'A4' }, 'Report look'));
  add('WStyle', 'Style sets: Compact notes look', 'docs', (x) => W.setLayout(x, { font: 'Arial, Helvetica, sans-serif', fontSize: 14, lineHeight: '1.25', theme: 'Slate', margins: W.MARGINS.Narrow, size: 'A4' }, 'Compact look'));
  add('WStyle', 'Style sets: Manuscript look', 'docs', (x) => W.setLayout(x, { font: '"Times New Roman", Times, serif', fontSize: 17, lineHeight: '2', theme: 'Mono', margins: W.MARGINS.Normal, size: 'Letter' }, 'Manuscript look'));
  add('WStyle', 'Style sets: Reading look', 'docs', (x) => W.setLayout(x, { font: 'Georgia, serif', fontSize: 19, lineHeight: '1.75', readMode: 1 }, 'Reading look'));
  add('WStyle', 'Reset the document look (font, size, theme, page)', 'eraser', (x) => { K.db.update('docs', x.id(), { layout: {} }, { label: 'Reset look' }); const ed = x.ed(); ed.style.fontFamily = ''; ed.style.fontSize = ''; ed.style.lineHeight = ''; W.apply(); UI.toast('Document look reset'); });
  /* ---------- Page layout (WLayout) ---------- */
  Object.keys(PAGES).forEach((k) => add('WLayout', 'Page size: ' + k + ' (' + Math.round(PAGES[k][0] * 0.2646) + ' × ' + Math.round(PAGES[k][1] * 0.2646) + ' mm)', 'expand', (x) => W.setLayout(x, { size: k, margins: W.layout(x).margins || W.MARGINS.Normal }, 'Page size ' + k)));
  add('WLayout', 'Orientation: portrait', 'up', (x) => W.setLayout(x, { orient: 'portrait', margins: W.layout(x).margins || W.MARGINS.Normal }, 'Portrait'));
  add('WLayout', 'Orientation: landscape', 'right', (x) => W.setLayout(x, { orient: 'landscape', margins: W.layout(x).margins || W.MARGINS.Normal }, 'Landscape'));
  Object.keys(MARGINS).forEach((k) => add('WLayout', 'Margins: ' + k, 'expand', (x) => W.setLayout(x, { margins: MARGINS[k] }, 'Margins ' + k)));
  ask('WLayout', 'Custom margins…', 'expand', [N('t', 'Top (cm)', 2.5), N('b', 'Bottom (cm)', 2.5), N('l', 'Left (cm)', 2.5), N('r', 'Right (cm)', 2.5)], (v, x) => { const p = (c) => Math.round(Math.max(0, Math.min(12, c)) / 0.02646); W.setLayout(x, { margins: [p(v.t), p(v.r), p(v.b), p(v.l)] }, 'Custom margins'); });
  ask('WLayout', 'Gutter margin…', 'expand', [N('n', 'Extra left space (cm)', 1)], (v, x) => W.setLayout(x, { gutter: Math.round(Math.max(0, v.n) / 0.02646) }, 'Gutter'));
  [1, 2, 3, 4].forEach((n) => add('WLayout', 'Columns: ' + n, 'table', (x) => W.setLayout(x, { cols: n > 1 ? n : null }, n + ' column' + (n === 1 ? '' : 's'))));
  ask('WLayout', 'Column gap…', 'table', [N('n', 'Gap in pixels', 36)], (v, x) => W.setLayout(x, { colGap: Math.max(4, v.n) }, 'Column gap'));
  add('WLayout', 'Line between columns', 'minus', (x) => W.setLayout(x, { colRule: W.layout(x).colRule ? null : 1 }, 'Column rule'));
  add('WLayout', 'Page break here (new page)', 'down', (x) => x.insertHtml('<hr class="docw-pb" style="break-after:page;page-break-after:always;border:0;border-top:2px dashed #b0b8cc;margin:2em 0" data-label="Page break"><p><br></p>'));
  add('WLayout', 'Section break (next page) here', 'down', (x) => x.insertHtml('<hr class="docw-sb" style="break-after:page;page-break-after:always;border:0;border-top:3px double #7a86a6;margin:2em 0" data-label="Section break"><p><br></p>'));
  add('WLayout', 'Section break (continuous) here', 'minus', (x) => x.insertHtml('<hr class="docw-sbc" style="border:0;border-top:3px double #9aa5c0;margin:1.2em 0" data-label="Continuous section break"><p><br></p>'));
  add('WLayout', 'Blank page here', 'plus', (x) => x.insertHtml('<hr class="docw-pb" style="break-after:page;border:0;border-top:2px dashed #b0b8cc"><p><br></p><hr class="docw-pb" style="break-after:page;border:0;border-top:2px dashed #b0b8cc"><p><br></p>'));
  add('WLayout', 'Remove all page breaks', 'eraser', (x) => W.mut(x, 'Remove page breaks', () => { const l = x.ed().querySelectorAll('hr.docw-pb,hr.docw-sb,hr.docw-sbc'); l.forEach((e) => e.remove()); return l.length; }));
  add('WLayout', 'Count page and section breaks', 'hash', (x) => H.report('Breaks', H.kv([['Page breaks', x.ed().querySelectorAll('hr.docw-pb').length], ['Section breaks (next page)', x.ed().querySelectorAll('hr.docw-sb').length], ['Continuous breaks', x.ed().querySelectorAll('hr.docw-sbc').length], ['Pages (estimate, A4)', Math.max(1, Math.ceil(H.words(x.text()).length / 500))]])));
  ask('WLayout', 'Header text for printing…', 'docs', [T('t', 'Header text (blank to remove)', '')], (v, x) => W.setLayout(x, { header: v.t.trim() || null }, 'Header'));
  ask('WLayout', 'Footer text for printing…', 'docs', [T('t', 'Footer text (blank to remove)', '')], (v, x) => W.setLayout(x, { footer: v.t.trim() || null }, 'Footer'));
  add('WLayout', 'Page numbers when printing: “1”', 'hash', (x) => W.setLayout(x, { pageNums: 1, pageNumFormat: 'n' }, 'Page numbers'));
  add('WLayout', 'Page numbers when printing: “Page 1 of 5”', 'hash', (x) => W.setLayout(x, { pageNums: 1, pageNumFormat: 'of' }, 'Page numbers'));
  add('WLayout', 'Remove page numbers', 'eraser', (x) => W.setLayout(x, { pageNums: null, pageNumFormat: null }, 'No page numbers'));
  add('WLayout', 'Remove header and footer', 'eraser', (x) => W.setLayout(x, { header: null, footer: null }, 'Header and footer removed'));
  ask('WLayout', 'Watermark…', 'edit', [T('t', 'Text, like DRAFT (blank to remove)', 'DRAFT')], (v, x) => W.setLayout(x, { watermark: v.t.trim() || null }, 'Watermark'));
  [['DRAFT'], ['CONFIDENTIAL'], ['SAMPLE'], ['DO NOT COPY'], ['URGENT']].forEach(([t]) => add('WLayout', 'Watermark: ' + t, 'edit', (x) => W.setLayout(x, { watermark: t }, 'Watermark ' + t)));
  add('WLayout', 'Remove the watermark', 'eraser', (x) => W.setLayout(x, { watermark: null }, 'Watermark removed'));
  ask('WLayout', 'Page colour…', 'palette', [S('c', 'Colour', [['#ffffff', 'White'], ['#fffbe6', 'Cream'], ['#f3f7ff', 'Pale blue'], ['#f0fff4', 'Pale green'], ['#fff5f5', 'Pale pink'], ['#f5f5f5', 'Light grey'], ['#1d1f24', 'Dark']])], (v, x) => W.setLayout(x, { pageColor: v.c === '#ffffff' ? null : v.c }, 'Page colour'));
  [['Thin line', '1px solid #444'], ['Thick line', '4px solid #444'], ['Double', '4px double #444'], ['Dashed', '2px dashed #444'], ['Blue frame', '3px solid #2f5bea']].forEach(([l, b]) => add('WLayout', 'Page border: ' + l, 'board', (x) => W.setLayout(x, { pageBorder: b }, 'Page border')));
  add('WLayout', 'Remove the page border', 'eraser', (x) => W.setLayout(x, { pageBorder: null }, 'Page border removed'));
  add('WLayout', 'Hyphenation for the whole document', 'edit', (x) => W.setLayout(x, { hyphens: W.layout(x).hyphens ? null : 1 }, 'Hyphenation'));
  add('WLayout', 'Show where the pages end (A4 guide lines)', 'minus', (x) => W.setLayout(x, { pageBreakLines: W.layout(x).pageBreakLines ? null : 1 }, 'Page guides'));
  add('WLayout', 'Print this document', 'download', (x) => { W.apply(); setTimeout(() => window.print(), 50); });
  add('WLayout', 'Page setup summary', 'info', (x) => { const l = W.layout(x); H.report('Page setup', H.kv([['Size', l.size || 'A4 (default)'], ['Orientation', l.orient || 'portrait'], ['Margins (top, right, bottom, left px)', (l.margins || W.MARGINS.Normal).join(', ')], ['Columns', l.cols || 1], ['Header', l.header || '(none)'], ['Footer', l.footer || '(none)'], ['Page numbers', l.pageNums ? 'on' : 'off'], ['Watermark', l.watermark || '(none)'], ['Theme', l.theme || '(none)'], ['Line numbers', l.lineNo ? 'on' : 'off']])); });
  /* ---------- View (WView) ---------- */
  [50, 75, 90, 100, 110, 125, 150, 175, 200].forEach((z) => add('WView', 'Zoom: ' + z + '%', 'search', (x) => W.setLayout(x, { zoom: z === 100 ? null : z }, 'Zoom ' + z + '%')));
  add('WView', 'Reading mode (narrow column, larger text)', 'docs', (x) => W.setLayout(x, { readMode: W.layout(x).readMode ? null : 1 }, 'Reading mode'));
  add('WView', 'Dark page', 'contrast', (x) => W.setLayout(x, { dark: W.layout(x).dark ? null : 1 }, 'Dark page'));
  add('WView', 'Show or hide the page guides', 'minus', (x) => W.setLayout(x, { pageBreakLines: W.layout(x).pageBreakLines ? null : 1 }, 'Page guides'));
  add('WView', 'Lock the document (read only)', 'eye', (x) => W.setLayout(x, { locked: 1 }, 'Document locked'));
  add('WView', 'Unlock the document', 'edit', (x) => W.setLayout(x, { locked: null }, 'Document unlocked'));
  add('WView', 'Turn spell-check off for this document', 'check', (x) => W.setLayout(x, { spell: false }, 'Spell-check off'));
  add('WView', 'Turn spell-check on for this document', 'check', (x) => W.setLayout(x, { spell: null }, 'Spell-check on'));
  add('WView', 'Document direction: right to left', 'left', (x) => W.setLayout(x, { rtl: 1 }, 'Right to left'));
  add('WView', 'Document direction: left to right', 'right', (x) => W.setLayout(x, { rtl: null }, 'Left to right'));
  add('WView', 'Document language…', 'edit', async (x) => { const v = await UI.form({ title: 'Document language', ok: 'Set', fields: [S('l', 'Language', [['en-US', 'English (US)'], ['en-GB', 'English (UK)'], ['fr', 'French'], ['de', 'German'], ['es', 'Spanish'], ['it', 'Italian'], ['pt', 'Portuguese'], ['nl', 'Dutch']])] }); if (v) W.setLayout(x, { lang: v.l }, 'Language'); });
  add('WView', 'Outline view: fold everything under headings', 'list', (x) => { const hs = Array.from(x.ed().children); let n = 0; hs.forEach((e) => { if (!/^H[1-3]$/.test(e.tagName)) { e.style.display = 'none'; e.dataset.docwFold = '1'; n++; } }); UI.toast(n + ' blocks folded. Use “Outline view: show everything” to unfold.'); });
  add('WView', 'Outline view: show everything', 'expand', (x) => { x.ed().querySelectorAll('[data-docw-fold]').forEach((e) => { e.style.display = ''; e.removeAttribute('data-docw-fold'); }); UI.toast('All shown'); });
  add('WView', 'Outline view: show headings down to level 2', 'list', (x) => { x.ed().querySelectorAll('h3').forEach((e) => { e.style.display = 'none'; e.dataset.docwFold = '1'; }); UI.toast('Level 3 headings folded'); });
  add('WView', 'Navigation pane: headings with jump links', 'list', (x) => { const hs = Array.from(x.ed().querySelectorAll('h1,h2,h3,h4')); if (!hs.length) return UI.toast('No headings'); const box = document.createElement('div'); box.innerHTML = hs.map((h, i) => '<div data-i="' + i + '" style="padding:3px 0 3px ' + (+h.tagName[1] - 1) * 16 + 'px;cursor:pointer">' + esc(h.textContent.trim().slice(0, 80)) + '</div>').join(''); box.onclick = (e) => { const d = e.target.closest('[data-i]'); if (d) hs[+d.dataset.i].scrollIntoView({ behavior: 'smooth', block: 'start' }); }; UI.modal({ title: 'Navigation', body: box, actions: [{ label: 'Close', primary: true }] }); });
  add('WView', 'Show the character, word and page counts', 'hash', (x) => { const t = x.text(), w = H.words(t).length; H.report('Counts', H.kv([['Characters (with spaces)', t.length], ['Characters (no spaces)', t.replace(/\s/g, '').length], ['Words', w], ['Paragraphs', x.ed().querySelectorAll('p,li,h1,h2,h3,h4,h5,h6,blockquote').length], ['Lines (estimate)', Math.ceil(t.length / 80)], ['Pages (estimate, 500 words)', H.rd(w / 500, 1)]])); });
  add('WView', 'Scroll to the top', 'up', (x) => { x.ed().scrollIntoView({ block: 'start' }); window.scrollTo(0, 0); });
  add('WView', 'Scroll to the end', 'down', (x) => { const l = x.ed().lastElementChild; if (l) l.scrollIntoView({ block: 'end' }); });
  add('WView', 'Reset all view settings', 'eraser', (x) => { const l = W.layout(x); ['zoom', 'readMode', 'dark', 'pageBreakLines', 'marks', 'lineNo'].forEach((k) => delete l[k]); K.db.update('docs', x.id(), { layout: l }, { label: 'Reset view' }); W.apply(); UI.toast('View reset'); });
})();

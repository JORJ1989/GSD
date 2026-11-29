/* GSD Docs Pro: objects.
   Floating text boxes (placed anywhere, linked so text flows from one to the next), text wrapping
   (in line, square, tight, through, top and bottom, behind text, in front of text), editable shapes,
   SmartArt, editable charts (data grid, paste, or a live link to a Sheet range), picture crop,
   background removal and compression, icons, 3D models (OBJ, STL, GLB), screenshots, video,
   linked Sheet ranges, embedded files, and Draw (pen, pencil, highlighter, eraser, ink to shape).
   Shapes, SmartArt, charts and ink are stored as SVG pictures with their settings in data attributes,
   so they stay editable and survive the document sanitizer. */
(function () {
  'use strict';
  const DP = K.dp, U = K.util, UI = K.ui, esc = U.esc;
  const OB = (DP.obj = {});
  const svgUrl = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  const xe = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const PALETTES = {
    Office: ['#4472c4', '#ed7d31', '#a5a5a5', '#ffc000', '#5b9bd5', '#70ad47', '#264478', '#9e480e'],
    Colorful: ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4', '#46f0f0', '#f032e6', '#bcf60c'],
    Blue: ['#08306b', '#08519c', '#2171b5', '#4292c6', '#6baed6', '#9ecae1', '#c6dbef', '#deebf7'],
    Green: ['#00441b', '#006d2c', '#238b45', '#41ab5d', '#74c476', '#a1d99b', '#c7e9c0', '#e5f5e0'],
    Warm: ['#7f0000', '#b30000', '#d7301f', '#ef6548', '#fc8d59', '#fdbb84', '#fdd49e', '#fee8c8'],
    Grey: ['#252525', '#525252', '#737373', '#969696', '#bdbdbd', '#d9d9d9', '#555', '#999'],
  };
  OB.PALETTES = PALETTES;

  DP.css('dp-obj-css', `
.doc-editor { position: relative; }
.doc-editor .fl-obj { cursor: default; }
.doc-editor img.fl-obj, .doc-editor .tbx { max-width: none; }
.doc-editor .tbx { box-sizing: border-box; border: 1px solid #555; padding: 6px 8px; background: #fff; overflow: hidden; min-width: 40px; min-height: 24px; }
.doc-editor .tbx > :first-child { margin-top: 0; } .doc-editor .tbx > :last-child { margin-bottom: 0; }
.doc-editor .tbx[data-tb-next]::after { content: ''; position: absolute; right: 2px; bottom: 2px; width: 8px; height: 8px; border-right: 2px solid #2f5bea; border-bottom: 2px solid #2f5bea; opacity: .6; }
.doc-editor .tbx.tbx-full { outline: 2px solid #e53935; outline-offset: -2px; }
.doc-editor .dp-link-obj { outline: 1px dashed #93a4d4; outline-offset: 2px; }
.doc-editor .dp-embed { display: inline-flex; align-items: center; gap: 6px; border: 1px solid #c9d0e0; border-radius: 6px; padding: 4px 10px; background: #f6f8fc; font-size: 13px; cursor: pointer; user-select: none; }
.dp-sel { position: absolute; z-index: 6; border: 1px solid #2f5bea; pointer-events: none; box-sizing: border-box; }
.dp-sel .h { position: absolute; width: 9px; height: 9px; background: #fff; border: 1px solid #2f5bea; border-radius: 2px; pointer-events: auto; margin: -5px 0 0 -5px; }
.dp-sel .rot { position: absolute; left: 50%; top: -26px; width: 12px; height: 12px; margin-left: -6px; border-radius: 50%; background: #fff; border: 1px solid #2f5bea; pointer-events: auto; cursor: grab; }
.dp-sel .lo { position: absolute; right: -32px; top: 0; pointer-events: auto; width: 24px; height: 24px; border-radius: 4px; background: #fff; border: 1px solid #c9d0e0; display: flex; align-items: center; justify-content: center; cursor: pointer; font-size: 13px; }
.dp-ink-layer { position: absolute; z-index: 7; touch-action: none; cursor: crosshair; }
.dp-gal { display: grid; grid-template-columns: repeat(auto-fill, minmax(56px, 1fr)); gap: 6px; }
.dp-gal button { border: 1px solid var(--line, #ddd); background: var(--surface, #fff); border-radius: 6px; padding: 4px; cursor: pointer; aspect-ratio: 1; display: flex; align-items: center; justify-content: center; }
.dp-gal button:hover { border-color: #2f5bea; }
.dp-gal img { width: 100%; height: 100%; object-fit: contain; }
.dp-grid-ed { border-collapse: collapse; font-size: 12px; }
.dp-grid-ed td { border: 1px solid #ccd; padding: 0; } .dp-grid-ed input { border: 0; width: 64px; padding: 3px 4px; font: inherit; background: transparent; }
.dp-grid-ed tr:first-child input, .dp-grid-ed td:first-child input { font-weight: 600; }
.dp-crop { position: relative; display: inline-block; user-select: none; max-width: 100%; }
.dp-crop canvas { max-width: 100%; display: block; }
.dp-crop .box { position: absolute; border: 2px solid #2f5bea; box-shadow: 0 0 0 9999px rgba(0,0,0,.45); cursor: move; }
.dp-crop .box i { position: absolute; width: 12px; height: 12px; background: #fff; border: 2px solid #2f5bea; }
.dp-3d canvas { width: 100%; height: 340px; background: #f3f4f7; border-radius: 6px; cursor: grab; display: block; }
`);

  /* insert object markup at the caret without letting the browser rewrite it:
     inline things (pictures, spans) go at the caret, blocks (divs, tables, video) after the current paragraph */
  OB.put = (html) => {
    const e = ed(); const r = DP.restore(); const tpl = document.createElement('template'); tpl.innerHTML = U.sanitizeHtml(html);
    const nodes = Array.from(tpl.content.childNodes); if (!nodes.length) return null;
    const isBlock = (n) => n.nodeType === 1 && /^(DIV|TABLE|VIDEO|AUDIO|P|UL|OL|H[1-6]|HR|FIGURE|BLOCKQUOTE)$/.test(n.tagName) && !(n.classList.contains('tbx'));
    const first = nodes.find((n) => n.nodeType === 1);
    if (nodes.some(isBlock)) {
      let top = r && r.startContainer; top = top && (top.nodeType === 1 ? top : top.parentElement);
      while (top && top.parentElement !== e) top = top.parentElement;
      const after = top && top.nextSibling;
      nodes.forEach((n) => (top ? e.insertBefore(n, after) : e.appendChild(n)));
    } else if (first && first.classList && first.classList.contains('tbx')) {
      /* floating text boxes sit before the paragraph they are anchored to */
      let top = r && r.startContainer; top = top && (top.nodeType === 1 ? top : top.parentElement);
      while (top && top.parentElement !== e) top = top.parentElement;
      nodes.forEach((n) => (top ? e.insertBefore(n, top) : e.appendChild(n)));
    } else if (r && e.contains(r.startContainer)) {
      r.deleteContents(); const frag = document.createDocumentFragment(); nodes.forEach((n) => frag.appendChild(n)); const last = frag.lastChild; r.insertNode(frag);
      const s = getSelection(); const nr = document.createRange(); nr.setStartAfter(last); nr.collapse(true); s.removeAllRanges(); s.addRange(nr); DP.range = nr.cloneRange();
    } else nodes.forEach((n) => e.appendChild(n));
    DP.fire(); return first;
  };

  /* ======================================================================
     WRAPPING AND POSITION
     ====================================================================== */
  const WRAPS = [['inline', 'In line with text'], ['square', 'Square'], ['tight', 'Tight'], ['through', 'Through'], ['topbottom', 'Top and bottom'], ['behind', 'Behind text'], ['front', 'In front of text']];
  OB.WRAPS = WRAPS;
  const ed = () => DP.ed();
  /* polygon around the opaque part of a picture, for tight and through wrapping */
  OB.contour = (img) => new Promise((res) => {
    const done = (poly) => res(poly);
    const im = new Image(); im.onload = () => {
      const n = 48, w = 120, h = Math.max(8, Math.round(120 * im.naturalHeight / Math.max(1, im.naturalWidth)));
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h);
      let data; try { data = g.getImageData(0, 0, w, h).data; } catch (e) { return done(null); }
      const solid = (x, y) => { const i = (y * w + x) * 4; const a = data[i + 3]; if (a < 40) return false; const r = data[i], gg = data[i + 1], b = data[i + 2]; return !(r > 245 && gg > 245 && b > 245); };
      /* left and right edge per row band */
      const left = [], right = [];
      for (let k = 0; k <= n; k++) { const y = Math.min(h - 1, Math.round(k * (h - 1) / n)); let a = -1, b = -1; for (let x = 0; x < w; x++) if (solid(x, y)) { if (a < 0) a = x; b = x; } left.push([a, y]); right.push([b, y]); }
      if (left.every((p) => p[0] < 0)) return done(null);
      const pts = [];
      left.forEach(([x, y]) => { if (x >= 0) pts.push([x / w * 100, y / (h - 1) * 100]); });
      right.slice().reverse().forEach(([x, y]) => { if (x >= 0) pts.push([(x + 1) / w * 100, y / (h - 1) * 100]); });
      done(pts);
    };
    im.onerror = () => done(null); im.src = img.getAttribute('src');
  });
  OB.setWrap = async (el, mode, opts = {}) => {
    const e = ed(); if (!el || !e) return;
    const s = el.style;
    const keepW = el.getBoundingClientRect().width;
    ['float', 'position', 'left', 'top', 'zIndex', 'shapeOutside', 'shapeMargin', 'clear', 'margin', 'display', 'marginLeft', 'marginRight', 'marginTop', 'marginBottom'].forEach((k) => { s[k] = ''; });
    el.classList.add('fl-obj'); el.dataset.wrap = mode;
    const side = opts.side || el.dataset.side || 'left';
    if (mode === 'inline') { el.classList.remove('fl-obj'); delete el.dataset.wrap; }
    else if (mode === 'square' || mode === 'tight' || mode === 'through') {
      s.float = side; s.margin = side === 'left' ? '4px 14px 8px 0' : '4px 0 8px 14px'; el.dataset.side = side;
      if (mode !== 'square') {
        let poly = null;
        if (el.tagName === 'IMG') poly = await OB.contour(el);
        if (poly) { s.shapeOutside = 'polygon(' + poly.map((p) => p[0].toFixed(1) + '% ' + p[1].toFixed(1) + '%').join(',') + ')'; s.shapeMargin = mode === 'through' ? '2px' : '8px'; }
        else s.shapeOutside = 'margin-box';
      }
    } else if (mode === 'topbottom') { s.display = 'block'; s.clear = 'both'; s.margin = '8px ' + (side === 'right' ? '0 8px auto' : side === 'center' ? 'auto 8px' : 'auto 8px 0'); }
    else if (mode === 'behind' || mode === 'front') {
      /* keep it where it is on screen */
      const er = e.getBoundingClientRect(), r = el.getBoundingClientRect();
      s.position = 'absolute'; s.left = Math.round(opts.x != null ? opts.x : r.left - er.left) + 'px'; s.top = Math.round(opts.y != null ? opts.y : r.top - er.top) + 'px'; s.zIndex = mode === 'behind' ? '-1' : '5';
      if (mode === 'behind' && el.classList.contains('tbx')) s.background = 'transparent';
    }
    if (keepW && !s.width) s.width = Math.round(keepW) + 'px';
    DP.fire();
  };
  OB.wrapMenu = (el, anchor) => UI.menu(anchor || el, WRAPS.map(([k, l]) => ({ label: (el.dataset.wrap === k || (!el.dataset.wrap && k === 'inline') ? '● ' : '') + l, run: () => OB.setWrap(el, k).then(() => OB.select(el)) })).concat(['-', { label: 'Position: left', run: () => { el.dataset.side = 'left'; OB.setWrap(el, el.dataset.wrap || 'square'); } }, { label: 'Position: right', run: () => { el.dataset.side = 'right'; OB.setWrap(el, el.dataset.wrap || 'square'); } }, { label: 'Position: centre (top and bottom)', run: () => { el.dataset.side = 'center'; OB.setWrap(el, 'topbottom'); } }, '-', { label: 'Bring to front', run: () => { el.style.zIndex = String((+el.style.zIndex || 0) + 1); DP.fire(); } }, { label: 'Send to back', run: () => { el.style.zIndex = String((+el.style.zIndex || 0) - 1); DP.fire(); } }, { label: 'Alt text…', run: async () => { const t = await UI.prompt('Describe this object for people who cannot see it', el.getAttribute('alt') || el.getAttribute('title') || ''); if (t !== null) { if (el.tagName === 'IMG') el.setAttribute('alt', t); else el.setAttribute('title', t); DP.fire(); } } }]));

  /* ======================================================================
     SELECTION FRAME: move, resize, rotate
     ====================================================================== */
  let selEl = null, frame = null;
  const OBJ_SEL = 'img, .tbx, video, .dp-embed, .dp-link-obj';
  OB.selected = () => selEl;
  OB.deselect = () => { selEl = null; if (frame) frame.remove(); frame = null; };
  const placeFrame = () => {
    if (!selEl || !frame) return; const host = frame.parentElement; if (!host || !selEl.isConnected) return OB.deselect();
    const hr = host.getBoundingClientRect(), r = selEl.getBoundingClientRect();
    Object.assign(frame.style, { left: (r.left - hr.left + host.scrollLeft) + 'px', top: (r.top - hr.top + host.scrollTop) + 'px', width: r.width + 'px', height: r.height + 'px' });
  };
  OB.select = (el) => {
    OB.deselect(); if (!el || !ed().contains(el)) return;
    selEl = el;
    const host = el.closest('.doc-page') || ed().parentElement;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    frame = U.h('<div class="dp-sel"></div>');
    const H = [['nw', 0, 0], ['n', 50, 0], ['ne', 100, 0], ['e', 100, 50], ['se', 100, 100], ['s', 50, 100], ['sw', 0, 100], ['w', 0, 50]];
    H.forEach(([k, x, y]) => { const h = U.h('<span class="h" data-h="' + k + '" style="left:' + x + '%;top:' + y + '%;cursor:' + k + '-resize"></span>'); frame.appendChild(h); });
    if (el.tagName === 'IMG' || el.classList.contains('tbx')) frame.appendChild(U.h('<span class="rot" title="Rotate"></span>'));
    const lo = U.h('<span class="lo" title="Layout options">⤧</span>'); lo.onclick = (ev) => { ev.stopPropagation(); OB.wrapMenu(el, lo); }; frame.appendChild(lo);
    host.appendChild(frame); placeFrame();
    /* resize */
    frame.querySelectorAll('.h').forEach((h) => h.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); ev.stopPropagation(); h.setPointerCapture(ev.pointerId);
      const k = h.dataset.h, r0 = el.getBoundingClientRect(), x0 = ev.clientX, y0 = ev.clientY, ratio = r0.width / Math.max(1, r0.height);
      const keep = el.tagName === 'IMG' && !ev.shiftKey && k.length === 2;
      const l0 = parseFloat(el.style.left) || 0, t0 = parseFloat(el.style.top) || 0;
      const mv = (e2) => {
        let w = r0.width, hh = r0.height; const dx = e2.clientX - x0, dy = e2.clientY - y0;
        if (k.includes('e')) w = r0.width + dx; if (k.includes('w')) w = r0.width - dx;
        if (k.includes('s')) hh = r0.height + dy; if (k.includes('n')) hh = r0.height - dy;
        w = Math.max(16, w); hh = Math.max(12, hh); if (keep) hh = w / ratio;
        el.style.width = Math.round(w) + 'px'; el.style.height = Math.round(hh) + 'px';
        if (el.style.position === 'absolute') { if (k.includes('w')) el.style.left = Math.round(l0 + r0.width - w) + 'px'; if (k.includes('n')) el.style.top = Math.round(t0 + r0.height - hh) + 'px'; }
        placeFrame();
      };
      const up = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); OB.rerender(el); DP.fire(); placeFrame(); };
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up);
    }));
    const rot = frame.querySelector('.rot');
    if (rot) rot.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); ev.stopPropagation(); rot.setPointerCapture(ev.pointerId);
      const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const mv = (e2) => { let a = Math.atan2(e2.clientY - cy, e2.clientX - cx) * 180 / Math.PI + 90; if (e2.shiftKey) a = Math.round(a / 15) * 15; el.style.transform = 'rotate(' + Math.round(a) + 'deg)'; };
      const up = () => { rot.removeEventListener('pointermove', mv); rot.removeEventListener('pointerup', up); DP.fire(); placeFrame(); };
      rot.addEventListener('pointermove', mv); rot.addEventListener('pointerup', up);
    });
  };
  OB.rerender = (el) => { if (el.dataset.shape) OB.shape.render(el); else if (el.dataset.chart) OB.chart.render(el); else if (el.dataset.smart) OB.smart.render(el); };
  /* move by dragging: absolute objects move freely, others move to where they are dropped in the text */
  const startMove = (el, ev) => {
    const x0 = ev.clientX, y0 = ev.clientY; let moved = false;
    const abs = el.style.position === 'absolute';
    const l0 = parseFloat(el.style.left) || 0, t0 = parseFloat(el.style.top) || 0;
    const ghost = abs ? null : el.cloneNode(true);
    const mv = (e2) => {
      const dx = e2.clientX - x0, dy = e2.clientY - y0; if (!moved && Math.hypot(dx, dy) < 4) return; moved = true;
      if (abs) { el.style.left = Math.round(l0 + dx) + 'px'; el.style.top = Math.round(t0 + dy) + 'px'; placeFrame(); }
      else if (ghost && !ghost.isConnected) { ghost.style.opacity = '.45'; ghost.style.position = 'fixed'; ghost.style.pointerEvents = 'none'; ghost.style.zIndex = 9999; document.body.appendChild(ghost); }
      if (ghost) { const r = el.getBoundingClientRect(); ghost.style.left = (r.left + dx) + 'px'; ghost.style.top = (r.top + dy) + 'px'; ghost.style.width = r.width + 'px'; }
    };
    const up = (e2) => {
      document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up);
      if (ghost) ghost.remove();
      if (!moved) return;
      if (!abs) {
        const pos = document.caretPositionFromPoint ? document.caretPositionFromPoint(e2.clientX, e2.clientY) : null;
        const cr = pos ? (() => { const r = document.createRange(); r.setStart(pos.offsetNode, pos.offset); return r; })() : document.caretRangeFromPoint(e2.clientX, e2.clientY);
        if (cr && ed().contains(cr.startContainer) && !el.contains(cr.startContainer)) {
          if (el.dataset.wrap && el.dataset.wrap !== 'inline' && el.dataset.wrap !== 'topbottom') { const blk = DP.blockOf(cr.startContainer); const er = ed().getBoundingClientRect(); el.dataset.side = e2.clientX < er.left + er.width / 2 ? 'left' : 'right'; if (blk) blk.insertBefore(el, blk.firstChild); else cr.insertNode(el); OB.setWrap(el, el.dataset.wrap); }
          else cr.insertNode(el);
        }
      }
      DP.fire(); setTimeout(() => OB.select(el), 30);
    };
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
  };
  DP.onEditor((e) => {
    e.addEventListener('pointerdown', (ev) => {
      const t = ev.target.closest(OBJ_SEL);
      if (!t || !e.contains(t) || t.closest('.dp-gap')) { if (selEl && !(frame && frame.contains(ev.target))) OB.deselect(); return; }
      /* clicking inside a text box edits its text unless on the border */
      if (t.classList.contains('tbx')) { const r = t.getBoundingClientRect(); const edge = ev.clientX - r.left < 6 || r.right - ev.clientX < 6 || ev.clientY - r.top < 6 || r.bottom - ev.clientY < 6; if (!edge) { OB.select(t); return; } }
      if (t.tagName === 'IMG' || t.tagName === 'VIDEO' || t.classList.contains('tbx') || t.classList.contains('dp-embed')) { ev.preventDefault(); OB.select(t); if (ev.button === 0) startMove(t, ev); }
    });
    e.addEventListener('dblclick', (ev) => { const t = ev.target.closest('img,.dp-embed,.dp-link-obj'); if (!t || !e.contains(t)) return; if (t.dataset.shape) OB.shape.edit(t); else if (t.dataset.chart) OB.chart.edit(t); else if (t.dataset.smart) OB.smart.edit(t); else if (t.dataset.ink) OB.ink.start(t); else if (t.dataset.m3d) OB.m3d.open(t); else if (t.classList.contains('dp-embed')) OB.embed.open(t); else if (t.classList.contains('dp-link-obj')) OB.linked.refresh(t, true); else if (t.tagName === 'IMG') OB.pic.pane(t); });
    e.addEventListener('keydown', (ev) => { if (!selEl) return; if ((ev.key === 'Delete' || ev.key === 'Backspace') && document.activeElement === e && !(selEl.classList.contains('tbx') && selEl.contains(getSelection().anchorNode))) { ev.preventDefault(); selEl.remove(); OB.deselect(); DP.fire(); } else if (ev.key === 'Escape') OB.deselect(); else if (/^Arrow/.test(ev.key) && selEl.style.position === 'absolute' && !(selEl.classList.contains('tbx') && selEl.contains(getSelection().anchorNode))) { ev.preventDefault(); const d = ev.shiftKey ? 10 : 1; if (ev.key === 'ArrowLeft') selEl.style.left = (parseFloat(selEl.style.left) - d) + 'px'; if (ev.key === 'ArrowRight') selEl.style.left = (parseFloat(selEl.style.left) + d) + 'px'; if (ev.key === 'ArrowUp') selEl.style.top = (parseFloat(selEl.style.top) - d) + 'px'; if (ev.key === 'ArrowDown') selEl.style.top = (parseFloat(selEl.style.top) + d) + 'px'; placeFrame(); DP.fire(); } }, true);
    e.addEventListener('input', () => { placeFrame(); OB.tb.flowAll(); });
    const wrap = e.closest('.doc-wrap'); if (wrap) wrap.addEventListener('scroll', placeFrame, { passive: true });
    OB.linked.refreshAll();
  });
  window.addEventListener('resize', placeFrame);

  /* ======================================================================
     TEXT BOXES (with linking)
     ====================================================================== */
  const TB = (OB.tb = {});
  TB.insert = (opts = {}) => {
    DP.restore();
    const id = 't' + Math.random().toString(36).slice(2, 7);
    const st = opts.style || 'border:1px solid #555;background:#fff';
    const html = '<div class="tbx fl-obj" data-tb="' + id + '" data-wrap="' + (opts.wrap || 'square') + '" style="' + st + ';width:' + (opts.w || 220) + 'px;height:' + (opts.h || 110) + 'px;float:left;margin:4px 14px 8px 0"><p>' + (opts.text || 'Type here') + '</p></div>';
    OB.put(html);
    const el = ed().querySelector('[data-tb="' + id + '"]');
    if (el && opts.wrap && opts.wrap !== 'square') OB.setWrap(el, opts.wrap);
    if (el) OB.select(el);
    return el;
  };
  TB.STYLES = [['Simple', 'border:1px solid #555;background:#fff'], ['No border', 'border:0;background:transparent'], ['Shaded', 'border:0;background:#eef2fb'], ['Sidebar', 'border:0;border-left:4px solid #2f5bea;background:#f4f6fb'], ['Pull quote', 'border:0;border-top:3px solid #2f5bea;border-bottom:3px solid #2f5bea;background:transparent;font-size:1.3em;font-style:italic'], ['Rounded', 'border:1px solid #9aa;border-radius:12px;background:#fff'], ['Shadow', 'border:1px solid #ddd;background:#fff;box-shadow:3px 3px 8px rgba(0,0,0,.25)'], ['Dark', 'border:0;background:#1f2937;color:#fff']];
  TB.link = async (from) => {
    from = from || (selEl && selEl.classList.contains('tbx') ? selEl : null);
    if (!from) return UI.toast('Select a text box first');
    const boxes = Array.from(ed().querySelectorAll('.tbx[data-tb]')).filter((b) => b !== from && !Array.from(ed().querySelectorAll('.tbx')).some((x) => x.dataset.tbNext === b.dataset.tb));
    if (!boxes.length) { UI.toast('Insert another empty text box to link to'); return; }
    UI.toast('Click the text box the text should flow into');
    const pick = (ev) => { const t = ev.target.closest('.tbx[data-tb]'); document.removeEventListener('pointerdown', pick, true); if (!t || t === from) return UI.toast('Linking cancelled'); ev.preventDefault(); ev.stopPropagation(); if (t.textContent.trim() && t.textContent.trim() !== 'Type here') return UI.toast('The text box you link to must be empty'); t.innerHTML = ''; from.dataset.tbNext = t.dataset.tb; TB.flow(TB.head(from)); DP.fire(); UI.toast('Linked: text now flows into the next box'); };
    setTimeout(() => document.addEventListener('pointerdown', pick, true), 20);
  };
  TB.unlink = (box) => { box = box || selEl; if (!box || !box.dataset.tbNext) return; const chain = TB.chain(TB.head(box)); const i = chain.indexOf(box); /* bring text back */ chain.slice(i + 1).forEach((b) => { while (b.firstChild) box.appendChild(b.firstChild); }); delete box.dataset.tbNext; TB.merge(box); DP.fire(); };
  TB.head = (b) => { let cur = b, guard = 0; for (;;) { const prev = ed().querySelector('.tbx[data-tb-next="' + cur.dataset.tb + '"]'); if (!prev || guard++ > 50) return cur; cur = prev; } };
  TB.chain = (h) => { const out = [h]; let cur = h; while (cur.dataset.tbNext && out.length < 50) { const n = ed().querySelector('.tbx[data-tb="' + cur.dataset.tbNext + '"]'); if (!n || out.includes(n)) break; out.push(n); cur = n; } return out; };
  /* join paragraphs that were split between boxes */
  TB.merge = (box) => { box.querySelectorAll('[data-tbcont]').forEach((p) => { const prev = p.previousElementSibling; if (prev && prev.tagName === p.tagName) { while (p.firstChild) prev.appendChild(p.firstChild); p.remove(); prev.normalize(); } else p.removeAttribute('data-tbcont'); }); };
  const overflows = (b) => b.scrollHeight > b.clientHeight + 1;
  TB.flow = (head) => {
    const chain = TB.chain(head); if (chain.length < 2) { chain[0].classList.toggle('tbx-full', overflows(chain[0])); return; }
    /* remember the caret as a character offset in the chain */
    const s = getSelection(); let caret = null;
    const textBefore = (node, off) => { let n = 0; for (const b of chain) { if (b.contains(node)) { const r = document.createRange(); r.setStart(b, 0); r.setEnd(node, off); return n + r.toString().length; } n += b.textContent.length; } return null; };
    if (s.rangeCount && chain.some((b) => b.contains(s.anchorNode))) caret = textBefore(s.anchorNode, s.anchorOffset);
    /* gather everything into the first box, then pour it forward */
    const first = chain[0]; chain.slice(1).forEach((b) => { while (b.firstChild) first.appendChild(b.firstChild); }); TB.merge(first);
    for (let i = 0; i < chain.length - 1; i++) {
      const box = chain[i], next = chain[i + 1];
      let guard = 0;
      while (overflows(box) && box.lastChild && guard++ < 500) {
        const last = box.lastElementChild || box.lastChild;
        if (box.childNodes.length > 1 && last.nodeType === 1 && last.getBoundingClientRect().top >= box.getBoundingClientRect().bottom - 2) { next.insertBefore(last, next.firstChild); continue; }
        /* split the last block by words */
        if (last.nodeType === 1 && /^(P|H[1-6]|LI|DIV|BLOCKQUOTE)$/.test(last.tagName)) {
          const words = DP.textNodes(last); const bottom = box.getBoundingClientRect().bottom - parseFloat(getComputedStyle(box).paddingBottom || 0);
          let cut = null; const r = document.createRange();
          const cs = getComputedStyle(last); const lhv = cs.lineHeight === 'normal' ? parseFloat(cs.fontSize) * 1.2 : parseFloat(cs.lineHeight);
          for (const n of words) { const re = /\S+/g; let m; while ((m = re.exec(n.data))) { r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const rb = r.getBoundingClientRect(); if (rb.bottom + Math.max(0, (lhv - rb.height) / 2) > bottom + 0.5) { cut = { n, i: m.index }; break; } } if (cut) break; }
          if (cut && !(cut.n === words[0] && cut.i === 0)) {
            const rr = document.createRange(); rr.setStart(cut.n, cut.i); rr.setEndAfter(last.lastChild);
            const frag = rr.extractContents(); const cont = document.createElement(last.tagName); cont.dataset.tbcont = '1'; cont.appendChild(frag);
            if (last.getAttribute('style')) cont.setAttribute('style', last.getAttribute('style'));
            next.insertBefore(cont, next.firstChild); continue;
          }
          if (box.childNodes.length > 1) { next.insertBefore(last, next.firstChild); continue; }
        }
        break;
      }
    }
    chain.forEach((b, i) => b.classList.toggle('tbx-full', i === chain.length - 1 && overflows(b)));
    /* put the caret back */
    if (caret != null) { let left = caret; for (const b of chain) { const len = b.textContent.length; if (left <= len) { const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (left <= n.length) { const r = document.createRange(); r.setStart(n, left); r.collapse(true); s.removeAllRanges(); s.addRange(r); return; } left -= n.length; } } left -= len; } }
  };
  TB.flowAll = U.debounce(() => { const e = ed(); if (!e) return; const heads = Array.from(e.querySelectorAll('.tbx[data-tb-next]')).map(TB.head); new Set(heads).forEach((h) => TB.flow(h)); }, 150);

  /* ======================================================================
     SHAPES
     ====================================================================== */
  const SH = (OB.shape = {});
  const star = (n, w, h, inner) => { const pts = []; for (let i = 0; i < n * 2; i++) { const a = Math.PI / n * i - Math.PI / 2; const r = i % 2 ? inner : 1; pts.push([w / 2 + Math.cos(a) * r * w / 2, h / 2 + Math.sin(a) * r * h / 2]); } return 'M' + pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' L') + ' Z'; };
  const poly = (pts) => 'M' + pts.map((p) => p.join(',')).join(' L') + ' Z';
  const ngon = (n, w, h) => { const pts = []; for (let i = 0; i < n; i++) { const a = Math.PI * 2 / n * i - Math.PI / 2; pts.push([(w / 2 + Math.cos(a) * w / 2).toFixed(1), (h / 2 + Math.sin(a) * h / 2).toFixed(1)]); } return poly(pts); };
  SH.TYPES = {
    rect: ['Rectangle', (w, h) => poly([[0, 0], [w, 0], [w, h], [0, h]])],
    round: ['Rounded rectangle', (w, h) => { const r = Math.min(w, h) * 0.16; return 'M' + r + ',0 H' + (w - r) + ' Q' + w + ',0 ' + w + ',' + r + ' V' + (h - r) + ' Q' + w + ',' + h + ' ' + (w - r) + ',' + h + ' H' + r + ' Q0,' + h + ' 0,' + (h - r) + ' V' + r + ' Q0,0 ' + r + ',0 Z'; }],
    ellipse: ['Oval', (w, h) => 'M0,' + h / 2 + ' A' + w / 2 + ',' + h / 2 + ' 0 1 0 ' + w + ',' + h / 2 + ' A' + w / 2 + ',' + h / 2 + ' 0 1 0 0,' + h / 2 + ' Z'],
    triangle: ['Triangle', (w, h) => poly([[w / 2, 0], [w, h], [0, h]])],
    rtriangle: ['Right triangle', (w, h) => poly([[0, 0], [w, h], [0, h]])],
    diamond: ['Diamond', (w, h) => poly([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]])],
    parallelogram: ['Parallelogram', (w, h) => poly([[w * 0.25, 0], [w, 0], [w * 0.75, h], [0, h]])],
    trapezoid: ['Trapezoid', (w, h) => poly([[w * 0.2, 0], [w * 0.8, 0], [w, h], [0, h]])],
    pentagon: ['Pentagon', (w, h) => ngon(5, w, h)],
    hexagon: ['Hexagon', (w, h) => poly([[w * 0.25, 0], [w * 0.75, 0], [w, h / 2], [w * 0.75, h], [w * 0.25, h], [0, h / 2]])],
    octagon: ['Octagon', (w, h) => { const a = w * 0.29, b = h * 0.29; return poly([[a, 0], [w - a, 0], [w, b], [w, h - b], [w - a, h], [a, h], [0, h - b], [0, b]]); }],
    star5: ['5-point star', (w, h) => star(5, w, h, 0.42)],
    star6: ['6-point star', (w, h) => star(6, w, h, 0.55)],
    star8: ['8-point star', (w, h) => star(8, w, h, 0.65)],
    burst: ['Explosion', (w, h) => star(12, w, h, 0.7)],
    arrowR: ['Right arrow', (w, h) => poly([[0, h * 0.3], [w * 0.65, h * 0.3], [w * 0.65, 0], [w, h / 2], [w * 0.65, h], [w * 0.65, h * 0.7], [0, h * 0.7]])],
    arrowL: ['Left arrow', (w, h) => poly([[w, h * 0.3], [w * 0.35, h * 0.3], [w * 0.35, 0], [0, h / 2], [w * 0.35, h], [w * 0.35, h * 0.7], [w, h * 0.7]])],
    arrowU: ['Up arrow', (w, h) => poly([[w * 0.3, h], [w * 0.3, h * 0.35], [0, h * 0.35], [w / 2, 0], [w, h * 0.35], [w * 0.7, h * 0.35], [w * 0.7, h]])],
    arrowD: ['Down arrow', (w, h) => poly([[w * 0.3, 0], [w * 0.3, h * 0.65], [0, h * 0.65], [w / 2, h], [w, h * 0.65], [w * 0.7, h * 0.65], [w * 0.7, 0]])],
    arrowLR: ['Left-right arrow', (w, h) => poly([[0, h / 2], [w * 0.2, 0], [w * 0.2, h * 0.3], [w * 0.8, h * 0.3], [w * 0.8, 0], [w, h / 2], [w * 0.8, h], [w * 0.8, h * 0.7], [w * 0.2, h * 0.7], [w * 0.2, h]])],
    chevron: ['Chevron', (w, h) => poly([[0, 0], [w * 0.75, 0], [w, h / 2], [w * 0.75, h], [0, h], [w * 0.25, h / 2]])],
    pentArrow: ['Pentagon arrow', (w, h) => poly([[0, 0], [w * 0.8, 0], [w, h / 2], [w * 0.8, h], [0, h]])],
    plus: ['Plus', (w, h) => poly([[w / 3, 0], [w * 2 / 3, 0], [w * 2 / 3, h / 3], [w, h / 3], [w, h * 2 / 3], [w * 2 / 3, h * 2 / 3], [w * 2 / 3, h], [w / 3, h], [w / 3, h * 2 / 3], [0, h * 2 / 3], [0, h / 3], [w / 3, h / 3]])],
    heart: ['Heart', (w, h) => 'M' + w / 2 + ',' + h * 0.3 + ' C' + w / 2 + ',' + h * 0.05 + ' 0,' + h * 0.05 + ' 0,' + h * 0.35 + ' C0,' + h * 0.6 + ' ' + w / 2 + ',' + h * 0.8 + ' ' + w / 2 + ',' + h + ' C' + w / 2 + ',' + h * 0.8 + ' ' + w + ',' + h * 0.6 + ' ' + w + ',' + h * 0.35 + ' C' + w + ',' + h * 0.05 + ' ' + w / 2 + ',' + h * 0.05 + ' ' + w / 2 + ',' + h * 0.3 + ' Z'],
    lightning: ['Lightning bolt', (w, h) => poly([[w * 0.4, 0], [w * 0.75, 0], [w * 0.55, h * 0.38], [w * 0.85, h * 0.38], [w * 0.25, h], [w * 0.42, h * 0.52], [w * 0.15, h * 0.52]])],
    callout: ['Speech bubble', (w, h) => { const r = Math.min(w, h) * 0.12, b = h * 0.78; return 'M' + r + ',0 H' + (w - r) + ' Q' + w + ',0 ' + w + ',' + r + ' V' + (b - r) + ' Q' + w + ',' + b + ' ' + (w - r) + ',' + b + ' H' + w * 0.42 + ' L' + w * 0.2 + ',' + h + ' L' + w * 0.26 + ',' + b + ' H' + r + ' Q0,' + b + ' 0,' + (b - r) + ' V' + r + ' Q0,0 ' + r + ',0 Z'; }],
    cloud: ['Cloud', (w, h) => 'M' + w * 0.25 + ',' + h * 0.85 + ' A' + w * 0.2 + ',' + h * 0.2 + ' 0 0 1 ' + w * 0.15 + ',' + h * 0.45 + ' A' + w * 0.2 + ',' + h * 0.25 + ' 0 0 1 ' + w * 0.45 + ',' + h * 0.2 + ' A' + w * 0.22 + ',' + h * 0.22 + ' 0 0 1 ' + w * 0.8 + ',' + h * 0.35 + ' A' + w * 0.18 + ',' + h * 0.25 + ' 0 0 1 ' + w * 0.8 + ',' + h * 0.85 + ' Z'],
    can: ['Cylinder', (w, h) => { const e = h * 0.12; return 'M0,' + e + ' A' + w / 2 + ',' + e + ' 0 0 1 ' + w + ',' + e + ' V' + (h - e) + ' A' + w / 2 + ',' + e + ' 0 0 1 0,' + (h - e) + ' Z M0,' + e + ' A' + w / 2 + ',' + e + ' 0 0 0 ' + w + ',' + e; }],
    frame: ['Frame', (w, h) => { const t = Math.min(w, h) * 0.12; return poly([[0, 0], [w, 0], [w, h], [0, h]]) + ' ' + poly([[t, t], [t, h - t], [w - t, h - t], [w - t, t]]); }],
    bracket: ['Brace pair', (w, h) => 'M' + w * 0.15 + ',0 Q0,0 0,' + h * 0.15 + ' V' + h * 0.85 + ' Q0,' + h + ' ' + w * 0.15 + ',' + h + ' M' + w * 0.85 + ',0 Q' + w + ',0 ' + w + ',' + h * 0.15 + ' V' + h * 0.85 + ' Q' + w + ',' + h + ' ' + w * 0.85 + ',' + h],
    line: ['Line', (w, h) => 'M0,' + h / 2 + ' L' + w + ',' + h / 2],
    lineArrow: ['Arrow line', (w, h) => 'M0,' + h / 2 + ' L' + (w - 2) + ',' + h / 2],
    lineDouble: ['Double arrow line', (w, h) => 'M2,' + h / 2 + ' L' + (w - 2) + ',' + h / 2],
    diag: ['Diagonal line', (w, h) => 'M0,' + h + ' L' + w + ',0'],
  };
  const LINE_T = /^(line|lineArrow|lineDouble|diag|bracket)$/;
  SH.defaults = (t) => ({ t, fill: LINE_T.test(t) ? 'none' : '#4472c4', stroke: LINE_T.test(t) ? '#333333' : '#2f528f', sw: LINE_T.test(t) ? 2.5 : 1.5, dash: '', text: '', color: '#ffffff', fs: 16, bold: false, align: 'middle', shadow: false, grad: false, opacity: 1 });
  /* wrap text into lines that fit a width (canvas measuring) */
  const mctx = document.createElement('canvas').getContext('2d');
  const wrapText = (text, maxW, font) => { mctx.font = font; const out = []; String(text).split('\n').forEach((para) => { let line = ''; para.split(/\s+/).forEach((w) => { const t = line ? line + ' ' + w : w; if (mctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }); out.push(line); }); return out; };
  OB.wrapText = wrapText;
  SH.svg = (d, w, h) => {
    const def = SH.TYPES[d.t] || SH.TYPES.rect; const pad = Math.max(2, d.sw);
    const iw = w - pad * 2, ih = h - pad * 2;
    let path = def[1](iw, ih);
    const fill = d.fill === 'none' ? 'none' : d.grad ? 'url(#g)' : d.fill;
    const dash = d.dash === 'dash' ? ' stroke-dasharray="' + d.sw * 4 + ' ' + d.sw * 2 + '"' : d.dash === 'dot' ? ' stroke-dasharray="' + d.sw + ' ' + d.sw * 1.6 + '" stroke-linecap="round"' : '';
    const markers = d.t === 'lineArrow' ? ' marker-end="url(#a)"' : d.t === 'lineDouble' ? ' marker-end="url(#a)" marker-start="url(#b)"' : '';
    let s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '"><defs>' +
      (d.grad ? '<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + xe(d.fill) + '" stop-opacity=".7"/><stop offset="1" stop-color="' + xe(d.fill) + '"/></linearGradient>' : '') +
      '<marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="' + xe(d.stroke) + '"/></marker><marker id="b" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M10,0 L0,5 L10,10 z" fill="' + xe(d.stroke) + '"/></marker>' +
      (d.shadow ? '<filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="3" dy="3" stdDeviation="2.5" flood-opacity=".35"/></filter>' : '') + '</defs>' +
      '<g transform="translate(' + pad + ',' + pad + ')"' + (d.shadow ? ' filter="url(#s)"' : '') + ' opacity="' + (d.opacity == null ? 1 : d.opacity) + '"><path d="' + path + '" fill="' + xe(fill) + '" fill-rule="evenodd" stroke="' + xe(d.stroke === 'none' ? 'none' : d.stroke) + '" stroke-width="' + d.sw + '"' + dash + markers + ' stroke-linejoin="round"/></g>';
    if (d.text) {
      const font = (d.bold ? 'bold ' : '') + d.fs + 'px ' + (d.font || 'Calibri, Arial, sans-serif');
      const lines = wrapText(d.text, iw * 0.8, font); const lh = d.fs * 1.25;
      const y0 = (d.align === 'top' ? pad + d.fs + 6 : d.align === 'bottom' ? h - pad - 6 - (lines.length - 1) * lh : h / 2 - (lines.length - 1) * lh / 2 + d.fs * 0.35);
      s += '<text font-family="' + xe(d.font || 'Calibri, Arial, sans-serif') + '" font-size="' + d.fs + '"' + (d.bold ? ' font-weight="bold"' : '') + ' fill="' + xe(d.color) + '" text-anchor="middle">' + lines.map((l, i) => '<tspan x="' + w / 2 + '" y="' + (y0 + i * lh).toFixed(1) + '">' + xe(l) + '</tspan>').join('') + '</text>';
    }
    return s + '</svg>';
  };
  SH.render = (el) => { const d = DP.jsonAttr(el, 'data-shape', null); if (!d) return; const r = el.getBoundingClientRect(); const w = Math.round(parseFloat(el.style.width) || r.width || 160), h = Math.round(parseFloat(el.style.height) || r.height || 100); el.src = svgUrl(SH.svg(d, w, h)); el.alt = el.alt || (SH.TYPES[d.t] ? SH.TYPES[d.t][0] : 'Shape') + (d.text ? ': ' + d.text : ''); };
  SH.insert = (t, opts = {}) => {
    const d = Object.assign(SH.defaults(t), opts);
    const w = LINE_T.test(t) ? 220 : 160, h = LINE_T.test(t) ? (t === 'diag' ? 120 : 24) : t === 'line' ? 24 : 110;
    DP.restore();
    const id = 'sh' + Math.random().toString(36).slice(2, 7);
    OB.put('<img class="fl-obj dp-shape" data-oid="' + id + '" data-wrap="front" data-shape="' + esc(JSON.stringify(d)) + '" src="' + svgUrl(SH.svg(d, w, h)) + '" alt="' + esc(SH.TYPES[t][0]) + '" style="width:' + w + 'px;height:' + h + 'px">');
    const el = ed().querySelector('[data-oid="' + id + '"]');
    if (el) { OB.setWrap(el, opts.wrap || 'front'); OB.select(el); }
    return el;
  };
  SH.gallery = () => {
    const body = U.h('<div class="dp-gal"></div>');
    Object.keys(SH.TYPES).forEach((k) => { const d = SH.defaults(k); const b = U.h('<button title="' + esc(SH.TYPES[k][0]) + '"><img alt="" src="' + svgUrl(SH.svg(d, 60, LINE_T.test(k) && k !== 'diag' ? 24 : 44)) + '"></button>'); b.onclick = () => { UI.closeTop(); SH.insert(k); }; body.appendChild(b); });
    DP.dlg('Shapes', body);
  };
  const shapeForm = (d) => [
    { name: 'fill', label: 'Fill colour (or “none”)', type: 'text', value: d.fill },
    { name: 'stroke', label: 'Outline colour (or “none”)', type: 'text', value: d.stroke },
    { name: 'sw', label: 'Outline width', type: 'number', value: d.sw },
    { name: 'dash', label: 'Outline style', type: 'select', value: d.dash || '', options: [{ value: '', label: 'Solid' }, { value: 'dash', label: 'Dashed' }, { value: 'dot', label: 'Dotted' }] },
    { name: 'text', label: 'Text in the shape', type: 'textarea', value: d.text, rows: 2 },
    { name: 'color', label: 'Text colour', type: 'text', value: d.color },
    { name: 'fs', label: 'Text size (px)', type: 'number', value: d.fs },
    { name: 'align', label: 'Text position', type: 'select', value: d.align, options: [{ value: 'top', label: 'Top' }, { value: 'middle', label: 'Middle' }, { value: 'bottom', label: 'Bottom' }] },
    { name: 'bold', label: 'Bold text', type: 'checkbox', value: d.bold },
    { name: 'grad', label: 'Gradient fill', type: 'checkbox', value: d.grad },
    { name: 'shadow', label: 'Shadow', type: 'checkbox', value: d.shadow },
    { name: 'opacity', label: 'Opacity (0–1)', type: 'number', value: d.opacity == null ? 1 : d.opacity },
    { name: 't', label: 'Change shape', type: 'select', value: d.t, options: Object.keys(SH.TYPES).map((k) => ({ value: k, label: SH.TYPES[k][0] })) },
  ];
  SH.edit = async (el) => {
    const d = DP.jsonAttr(el, 'data-shape', SH.defaults('rect'));
    const r = await DP.form('Format shape', shapeForm(d), 'Apply'); if (!r) return;
    const nd = Object.assign(d, r, { sw: +r.sw || 0, fs: +r.fs || 16, opacity: Math.max(0, Math.min(1, r.opacity == null ? 1 : +r.opacity)) });
    DP.setJson(el, 'data-shape', nd); SH.render(el); DP.fire(); OB.select(el);
  };

  /* ======================================================================
     SMARTART
     ====================================================================== */
  const SM = (OB.smart = {});
  SM.LAYOUTS = { list: 'Basic block list', process: 'Basic process', chevron: 'Chevron process', cycle: 'Basic cycle', hierarchy: 'Organisation chart', pyramid: 'Basic pyramid', venn: 'Basic Venn', matrix: 'Basic matrix', radial: 'Basic radial', timeline: 'Basic timeline', vlist: 'Vertical bullet list', funnel: 'Funnel' };
  const parseOutline = (text) => { const root = { t: '', kids: [] }; const stack = [{ lvl: -1, n: root }]; String(text).split(/\r?\n/).forEach((line) => { if (!line.trim()) return; const lvl = (line.match(/^[\t ]*/)[0].replace(/\t/g, '  ').length) >> 1; const n = { t: line.trim().replace(/^[-*•]\s*/, ''), kids: [] }; while (stack.length > 1 && stack[stack.length - 1].lvl >= lvl) stack.pop(); stack[stack.length - 1].n.kids.push(n); stack.push({ lvl, n }); }); return root.kids; };
  SM.parse = parseOutline;
  const box = (x, y, w, h, fill, text, o = {}) => { const fs = o.fs || 14; const lines = wrapText(text, w - 12, (o.bold ? 'bold ' : '') + fs + 'px Calibri, Arial, sans-serif').slice(0, 5); const lh = fs * 1.2; const ty = y + h / 2 - (lines.length - 1) * lh / 2 + fs * 0.35; return (o.shape === 'ellipse' ? '<ellipse cx="' + (x + w / 2) + '" cy="' + (y + h / 2) + '" rx="' + w / 2 + '" ry="' + h / 2 + '" fill="' + fill + '"' + (o.op ? ' fill-opacity="' + o.op + '"' : '') + ' stroke="#fff" stroke-width="2"/>' : o.shape === 'chev' ? '<path d="M' + x + ',' + y + ' h' + (w - h / 3) + ' l' + h / 3 + ',' + h / 2 + ' l-' + h / 3 + ',' + h / 2 + ' h-' + (w - h / 3) + ' l' + h / 3 + ',-' + h / 2 + ' z" fill="' + fill + '"/>' : o.shape === 'raw' ? '' : '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (o.r == null ? 6 : o.r) + '" fill="' + fill + '"' + (o.stroke ? ' stroke="' + o.stroke + '"' : '') + '/>') + '<text font-family="Calibri, Arial, sans-serif" font-size="' + fs + '" fill="' + (o.color || '#fff') + '" text-anchor="middle"' + (o.bold ? ' font-weight="bold"' : '') + '>' + lines.map((l, i) => '<tspan x="' + (x + w / 2) + '" y="' + (ty + i * lh).toFixed(1) + '">' + xe(l) + '</tspan>').join('') + '</text>'; };
  SM.svg = (d, W, H) => {
    const items = parseOutline(d.text || ''); const pal = PALETTES[d.pal || 'Office']; const col = (i) => (d.mono ? pal[0] : pal[i % pal.length]);
    const n = Math.max(1, items.length); let s = '';
    const arrow = (x1, y1, x2, y2) => '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#9aa4b8" stroke-width="3" marker-end="url(#ar)"/>';
    const defs = '<defs><marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#9aa4b8"/></marker></defs>';
    switch (d.layout) {
      case 'process': case 'chevron': { const gap = d.layout === 'process' ? 34 : 4; const w = (W - gap * (n - 1)) / n, h = Math.min(H * 0.6, w * 0.7), y = (H - h) / 2; items.forEach((it, i) => { const x = i * (w + gap); s += box(x, y, w, h, col(i), it.t + (it.kids.length ? '\n' + it.kids.map((k) => '• ' + k.t).join('\n') : ''), { shape: d.layout === 'chevron' ? 'chev' : 'rect', fs: 13 }); if (d.layout === 'process' && i < n - 1) s += arrow(x + w + 4, H / 2, x + w + gap - 4, H / 2); }); break; }
      case 'cycle': { const R = Math.min(W, H) / 2 - 46, cx = W / 2, cy = H / 2, bw = Math.min(130, R * 1.1), bh = 46; items.forEach((it, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; s += box(x - bw / 2, y - bh / 2, bw, bh, col(i), it.t, { r: 22, fs: 13 }); const a2 = a + Math.PI / n; s += '<path d="M' + (cx + Math.cos(a2 - 0.25) * R) + ',' + (cy + Math.sin(a2 - 0.25) * R) + ' A' + R + ',' + R + ' 0 0 1 ' + (cx + Math.cos(a2 + 0.25) * R) + ',' + (cy + Math.sin(a2 + 0.25) * R) + '" fill="none" stroke="#9aa4b8" stroke-width="3" marker-end="url(#ar)"/>'; }); break; }
      case 'hierarchy': { const levels = []; const walk = (nodes, l, parent) => nodes.forEach((nd) => { (levels[l] = levels[l] || []).push({ nd, parent }); walk(nd.kids, l + 1, nd); }); walk(items, 0, null); const L = levels.length, bh = Math.min(52, (H - 20 * (L - 1)) / L), pos = new Map(); levels.forEach((row, l) => { const bw = Math.min(150, (W - 12 * (row.length - 1)) / row.length); const tot = row.length * bw + (row.length - 1) * 12; row.forEach((o, i) => { const x = (W - tot) / 2 + i * (bw + 12), y = l * (bh + 20); pos.set(o.nd, { x: x + bw / 2, y, b: y + bh }); if (o.parent) { const pp = pos.get(o.parent); s += '<path d="M' + pp.x + ',' + pp.b + ' V' + (pp.b + 10) + ' H' + (x + bw / 2) + ' V' + y + '" fill="none" stroke="#9aa4b8" stroke-width="1.5"/>'; } s += box(x, y, bw, bh, col(l), o.nd.t, { fs: 12 }); }); }); break; }
      case 'pyramid': case 'funnel': { const h = H / n; items.forEach((it, i) => { const k = d.layout === 'pyramid' ? i : n - 1 - i; const top = (k / n) * W / 2, bot = ((k + 1) / n) * W / 2; const y = i * h; const pts = d.layout === 'pyramid' ? [[W / 2 - top, y], [W / 2 + top, y], [W / 2 + bot, y + h - 3], [W / 2 - bot, y + h - 3]] : [[W / 2 - bot, y], [W / 2 + bot, y], [W / 2 + top, y + h - 3], [W / 2 - top, y + h - 3]]; s += '<path d="M' + pts.map((p) => p.join(',')).join(' L') + ' Z" fill="' + col(i) + '"/>' + box(W / 2 - 80, y, 160, h - 3, 'none', it.t, { shape: 'raw', fs: 13 }); }); break; }
      case 'venn': { const R = Math.min(W / (n + 1), H / 2) * 0.95, cy = H / 2; items.forEach((it, i) => { const cx = W / 2 + (i - (n - 1) / 2) * R * 1.15; s += box(cx - R, cy - R, R * 2, R * 2, col(i), it.t, { shape: 'ellipse', op: 0.55, color: '#111', fs: 14 }); }); break; }
      case 'matrix': { const c = Math.ceil(Math.sqrt(n)), r = Math.ceil(n / c), w = (W - 8 * (c - 1)) / c, h = (H - 8 * (r - 1)) / r; items.forEach((it, i) => s += box((i % c) * (w + 8), Math.floor(i / c) * (h + 8), w, h, col(i), it.t, { fs: 14 })); break; }
      case 'radial': { const [hub, ...rest] = items.length > 1 && items[0].kids.length === 0 ? [items[0], ...items.slice(1)] : [{ t: (items[0] || {}).t || '' }, ...((items[0] && items[0].kids) || [])]; const R = Math.min(W, H) / 2 - 40, cx = W / 2, cy = H / 2, m = Math.max(1, rest.length); rest.forEach((it, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / m; const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; s += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x + '" y2="' + y + '" stroke="#9aa4b8" stroke-width="2"/>' + box(x - 50, y - 28, 100, 56, col(i + 1), it.t, { shape: 'ellipse', fs: 12 }); }); s += box(cx - 60, cy - 36, 120, 72, col(0), hub.t, { shape: 'ellipse', fs: 14, bold: true }); break; }
      case 'timeline': { const y = H / 2; s += '<line x1="10" y1="' + y + '" x2="' + (W - 10) + '" y2="' + y + '" stroke="#9aa4b8" stroke-width="4" marker-end="url(#ar)"/>'; const step = (W - 40) / n; items.forEach((it, i) => { const x = 20 + step * (i + 0.5); s += '<circle cx="' + x + '" cy="' + y + '" r="9" fill="' + col(i) + '"/>' + box(x - step / 2 + 4, i % 2 ? y + 18 : y - 70, step - 8, 52, 'none', it.t + (it.kids.length ? '\n' + it.kids.map((k) => k.t).join('\n') : ''), { shape: 'raw', color: '#222', fs: 12 }); }); break; }
      case 'vlist': { const h = (H - 6 * (n - 1)) / n; items.forEach((it, i) => { const y = i * (h + 6); s += box(0, y, W * 0.3, h, col(i), it.t, { fs: 14, bold: true }) + '<rect x="' + W * 0.3 + '" y="' + y + '" width="' + W * 0.7 + '" height="' + h + '" fill="' + col(i) + '" fill-opacity=".15"/>' + box(W * 0.3, y, W * 0.7, h, 'none', it.kids.map((k) => '• ' + k.t).join('\n'), { shape: 'raw', color: '#222', fs: 12 }); }); break; }
      default: { const c = Math.min(n, 3), r = Math.ceil(n / c), w = (W - 10 * (c - 1)) / c, h = (H - 10 * (r - 1)) / r; items.forEach((it, i) => s += box((i % c) * (w + 10), Math.floor(i / c) * (h + 10), w, h, col(i), it.t + (it.kids.length ? '\n' + it.kids.map((k) => '• ' + k.t).join('\n') : ''), { fs: 14 })); }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="-6 -6 ' + (W + 12) + ' ' + (H + 12) + '">' + defs + s + '</svg>';
  };
  SM.render = (el) => { const d = DP.jsonAttr(el, 'data-smart', null); if (!d) return; const w = Math.round(parseFloat(el.style.width) || 560), h = Math.round(parseFloat(el.style.height) || 300); el.src = svgUrl(SM.svg(d, w, h)); el.alt = SM.LAYOUTS[d.layout] + ': ' + parseOutline(d.text).map((x) => x.t).join(', '); };
  SM.form = (d) => [
    { name: 'layout', label: 'Layout', type: 'select', value: d.layout, options: Object.keys(SM.LAYOUTS).map((k) => ({ value: k, label: SM.LAYOUTS[k] })) },
    { name: 'text', label: 'Text (one item per line; indent with two spaces for a sub-item)', type: 'textarea', rows: 8, value: d.text },
    { name: 'pal', label: 'Colours', type: 'select', value: d.pal || 'Office', options: Object.keys(PALETTES) },
    { name: 'mono', label: 'One colour for every item', type: 'checkbox', value: !!d.mono },
  ];
  SM.insert = async (layout) => {
    const sample = { hierarchy: 'Director\n  Manager A\n    Team 1\n    Team 2\n  Manager B\n    Team 3', radial: 'Goal\nPeople\nProcess\nTools\nData', vlist: 'Plan\n  Define scope\n  Set budget\nBuild\n  Develop\nLaunch\n  Release' }[layout] || 'Step one\nStep two\nStep three\nStep four';
    const r = await DP.form('Insert SmartArt', SM.form({ layout: layout || 'process', text: sample, pal: 'Office' }), 'Insert'); if (!r) return;
    DP.restore();
    const id = 'sa' + Math.random().toString(36).slice(2, 7);
    const d = { layout: r.layout, text: r.text, pal: r.pal, mono: r.mono };
    OB.put('<img class="dp-smart" data-oid="' + id + '" data-smart="' + esc(JSON.stringify(d)) + '" src="' + svgUrl(SM.svg(d, 560, 300)) + '" style="width:560px;height:300px;display:block;margin:10px auto" alt="SmartArt">');
    const el = ed().querySelector('[data-oid="' + id + '"]'); if (el) { SM.render(el); OB.select(el); } DP.fire();
  };
  SM.edit = async (el) => { const d = DP.jsonAttr(el, 'data-smart', {}); const r = await DP.form('Edit SmartArt', SM.form(d), 'Apply'); if (!r) return; DP.setJson(el, 'data-smart', Object.assign(d, r)); SM.render(el); DP.fire(); };

  /* ======================================================================
     CHARTS
     ====================================================================== */
  const CH = (OB.chart = {});
  CH.TYPES = { column: 'Clustered column', stacked: 'Stacked column', bar: 'Clustered bar', line: 'Line', area: 'Area', pie: 'Pie', doughnut: 'Doughnut', scatter: 'Scatter', combo: 'Column and line' };
  const nice = (max) => { if (max <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(max))); const f = max / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
  const fmtN = (v) => (Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : Math.abs(v) >= 1e4 ? (v / 1e3).toFixed(0) + 'k' : Math.round(v * 100) / 100 + '');
  CH.svg = (d, W, H) => {
    const rows = d.data || [['', 'Series 1'], ['A', 1]]; const cats = rows.slice(1).map((r) => String(r[0])); const names = rows[0].slice(1);
    const ser = names.map((nm, j) => ({ nm, v: rows.slice(1).map((r) => +r[j + 1] || 0) }));
    const pal = PALETTES[d.pal || 'Office']; const T = d.title || '';
    let s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" font-family="Calibri, Arial, sans-serif"><rect width="' + W + '" height="' + H + '" fill="#fff"/>';
    const top = T ? 34 : 12; if (T) s += '<text x="' + W / 2 + '" y="22" text-anchor="middle" font-size="16" fill="#333">' + xe(T) + '</text>';
    const legend = d.legend !== false && (ser.length > 1 || /pie|doughnut/.test(d.type));
    const legItems = /pie|doughnut/.test(d.type) ? cats : names;
    const legH = legend ? 26 : 0;
    if (legend) { let x = 10; const items = legItems.map((nm, i) => { const w = 18 + Math.min(140, nm.length * 7 + 10); const it = '<rect x="' + x + '" y="' + (H - 18) + '" width="10" height="10" fill="' + pal[i % pal.length] + '"/><text x="' + (x + 14) + '" y="' + (H - 9) + '" font-size="11" fill="#444">' + xe(nm) + '</text>'; x += w; return it; }); s += '<g transform="translate(' + Math.max(0, (W - x) / 2) + ',0)">' + items.join('') + '</g>'; }
    if (/pie|doughnut/.test(d.type)) {
      const vals = ser[0] ? ser[0].v : []; const tot = vals.reduce((a, b) => a + Math.max(0, b), 0) || 1; const cx = W / 2, cy = top + (H - top - legH) / 2, R = Math.min(W, H - top - legH) / 2 - 8, r0 = d.type === 'doughnut' ? R * 0.55 : 0; let a = -Math.PI / 2;
      vals.forEach((v, i) => { const da = Math.max(0, v) / tot * Math.PI * 2; const a2 = a + da; const big = da > Math.PI ? 1 : 0; const p = (rr, ang) => (cx + Math.cos(ang) * rr).toFixed(1) + ',' + (cy + Math.sin(ang) * rr).toFixed(1); s += '<path d="M' + p(R, a) + ' A' + R + ',' + R + ' 0 ' + big + ' 1 ' + p(R, a2) + (r0 ? ' L' + p(r0, a2) + ' A' + r0 + ',' + r0 + ' 0 ' + big + ' 0 ' + p(r0, a) : ' L' + cx + ',' + cy) + ' Z" fill="' + pal[i % pal.length] + '" stroke="#fff" stroke-width="1.5"/>'; if (d.labels !== false && da > 0.25) { const m = (a + a2) / 2, lr = r0 ? (R + r0) / 2 : R * 0.65; s += '<text x="' + (cx + Math.cos(m) * lr) + '" y="' + (cy + Math.sin(m) * lr + 4) + '" text-anchor="middle" font-size="12" fill="#fff">' + Math.round(v / tot * 100) + '%</text>'; } a = a2; });
      return s + '</svg>';
    }
    const L = 48, R = 12, B = 28 + legH, Tp = top + 6, iw = W - L - R, ih = H - Tp - B;
    const horiz = d.type === 'bar';
    let mx, mn;
    if (d.type === 'stacked') { mx = Math.max(0, ...cats.map((_, i) => ser.reduce((a, x) => a + Math.max(0, x.v[i]), 0))); mn = Math.min(0, ...cats.map((_, i) => ser.reduce((a, x) => a + Math.min(0, x.v[i]), 0))); }
    else { const all = ser.flatMap((x) => x.v); mx = Math.max(0, ...all); mn = Math.min(0, ...all); }
    if (d.type === 'scatter') { const xs = rows.slice(1).map((r) => +r[0] || 0); const xmx = nice(Math.max(...xs, 1)), xmn = Math.min(0, ...xs); const ymx = nice(mx || 1), ymn = mn < 0 ? -nice(-mn) : 0; for (let k = 0; k <= 5; k++) { const y = Tp + ih - k / 5 * ih; s += '<line x1="' + L + '" x2="' + (L + iw) + '" y1="' + y + '" y2="' + y + '" stroke="#e5e7eb"/><text x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11" fill="#666">' + fmtN(ymn + (ymx - ymn) * k / 5) + '</text><text x="' + (L + k / 5 * iw) + '" y="' + (Tp + ih + 16) + '" text-anchor="middle" font-size="11" fill="#666">' + fmtN(xmn + (xmx - xmn) * k / 5) + '</text>'; } ser.forEach((x, j) => x.v.forEach((v, i) => { s += '<circle cx="' + (L + (xs[i] - xmn) / (xmx - xmn || 1) * iw) + '" cy="' + (Tp + ih - (v - ymn) / (ymx - ymn || 1) * ih) + '" r="4.5" fill="' + pal[j % pal.length] + '"/>'; })); return s + '</svg>'; }
    const vmax = nice(mx || 1), vmin = mn < 0 ? -nice(-mn) : 0, span = vmax - vmin || 1;
    const ticks = 5;
    for (let k = 0; k <= ticks; k++) { const val = vmin + span * k / ticks; if (horiz) { const x = L + (val - vmin) / span * iw; s += '<line x1="' + x + '" x2="' + x + '" y1="' + Tp + '" y2="' + (Tp + ih) + '" stroke="#e5e7eb"/><text x="' + x + '" y="' + (Tp + ih + 16) + '" text-anchor="middle" font-size="11" fill="#666">' + fmtN(val) + '</text>'; } else { const y = Tp + ih - (val - vmin) / span * ih; s += '<line x1="' + L + '" x2="' + (L + iw) + '" y1="' + y + '" y2="' + y + '" stroke="#e5e7eb"/><text x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11" fill="#666">' + fmtN(val) + '</text>'; } }
    const n = Math.max(1, cats.length), band = (horiz ? ih : iw) / n;
    const zero = horiz ? L + (0 - vmin) / span * iw : Tp + ih - (0 - vmin) / span * ih;
    cats.forEach((c, i) => { if (horiz) s += '<text x="' + (L - 6) + '" y="' + (Tp + band * (i + 0.5) + 4) + '" text-anchor="end" font-size="11" fill="#444">' + xe(c.slice(0, 14)) + '</text>'; else s += '<text x="' + (L + band * (i + 0.5)) + '" y="' + (Tp + ih + 16) + '" text-anchor="middle" font-size="11" fill="#444">' + xe(c.slice(0, Math.max(4, Math.floor(band / 6.5)))) + '</text>'; });
    const barSer = d.type === 'combo' ? ser.slice(0, Math.max(1, ser.length - 1)) : ser;
    const lineSer = d.type === 'combo' ? ser.slice(Math.max(1, ser.length - 1)) : /line|area/.test(d.type) ? ser : [];
    if (/column|bar|stacked|combo/.test(d.type)) {
      const k = d.type === 'stacked' ? 1 : barSer.length, bw = band * 0.7 / k;
      cats.forEach((c, i) => { let acc = 0, accN = 0; barSer.forEach((x, j) => { const v = x.v[i]; let a, b; if (d.type === 'stacked') { if (v >= 0) { a = acc; b = acc + v; acc = b; } else { a = accN + v; b = accN; accN = a; } } else { a = Math.min(0, v); b = Math.max(0, v); } const off = d.type === 'stacked' ? 0 : j * bw; const col = pal[j % pal.length]; if (horiz) { const x1 = L + (a - vmin) / span * iw, x2 = L + (b - vmin) / span * iw; s += '<rect x="' + x1.toFixed(1) + '" y="' + (Tp + band * i + band * 0.15 + off).toFixed(1) + '" width="' + Math.max(0, x2 - x1).toFixed(1) + '" height="' + bw.toFixed(1) + '" fill="' + col + '"/>'; if (d.labels) s += '<text x="' + (x2 + 3) + '" y="' + (Tp + band * i + band * 0.15 + off + bw / 2 + 4) + '" font-size="10" fill="#333">' + fmtN(v) + '</text>'; } else { const y1 = Tp + ih - (b - vmin) / span * ih, y2 = Tp + ih - (a - vmin) / span * ih; s += '<rect x="' + (L + band * i + band * 0.15 + off).toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(0, y2 - y1).toFixed(1) + '" fill="' + col + '"/>'; if (d.labels) s += '<text x="' + (L + band * i + band * 0.15 + off + bw / 2) + '" y="' + (y1 - 3) + '" text-anchor="middle" font-size="10" fill="#333">' + fmtN(v) + '</text>'; } }); });
    }
    lineSer.forEach((x, jj) => { const j = d.type === 'combo' ? barSer.length + jj : jj; const col = pal[j % pal.length]; const pts = x.v.map((v, i) => [L + band * (i + 0.5), Tp + ih - (v - vmin) / span * ih]); if (d.type === 'area') s += '<path d="M' + pts[0][0] + ',' + zero + ' L' + pts.map((p) => p.join(',')).join(' L') + ' L' + pts[pts.length - 1][0] + ',' + zero + ' Z" fill="' + col + '" fill-opacity=".35"/>'; s += '<polyline points="' + pts.map((p) => p.map((q) => q.toFixed(1)).join(',')).join(' ') + '" fill="none" stroke="' + col + '" stroke-width="2.5" stroke-linejoin="round"/>' + pts.map((p) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.5" fill="' + col + '"/>').join(''); if (d.labels) s += pts.map((p, i) => '<text x="' + p[0] + '" y="' + (p[1] - 7) + '" text-anchor="middle" font-size="10" fill="#333">' + fmtN(x.v[i]) + '</text>').join(''); });
    s += horiz ? '<line x1="' + zero + '" x2="' + zero + '" y1="' + Tp + '" y2="' + (Tp + ih) + '" stroke="#999"/>' : '<line x1="' + L + '" x2="' + (L + iw) + '" y1="' + zero + '" y2="' + zero + '" stroke="#999"/>';
    if (d.ytitle) s += '<text transform="translate(12,' + (Tp + ih / 2) + ') rotate(-90)" text-anchor="middle" font-size="11" fill="#555">' + xe(d.ytitle) + '</text>';
    return s + '</svg>';
  };
  CH.render = (el) => { const d = DP.jsonAttr(el, 'data-chart', null); if (!d) return; if (d.link) { const rows = OB.linked.read(d.link); if (rows) d.data = rows; DP.setJson(el, 'data-chart', d); } const w = Math.round(parseFloat(el.style.width) || 560), h = Math.round(parseFloat(el.style.height) || 320); el.src = svgUrl(CH.svg(d, w, h)); el.alt = (CH.TYPES[d.type] || 'Chart') + (d.title ? ': ' + d.title : '') + '. ' + (d.data || []).slice(1).map((r) => r[0] + ' ' + r.slice(1).join(', ')).join('; '); };
  CH.SAMPLE = [['', 'Series 1', 'Series 2', 'Series 3'], ['Category 1', 4.3, 2.4, 2], ['Category 2', 2.5, 4.4, 2], ['Category 3', 3.5, 1.8, 3], ['Category 4', 4.5, 2.8, 5]];
  /* the data editor: a small grid, paste from a spreadsheet, or link to a Sheet range */
  CH.editor = (d) => new Promise((resolve) => {
    let data = (d.data || CH.SAMPLE).map((r) => r.slice());
    const body = U.h('<div style="min-width:640px"><div class="dp-sugg"><label>Type <select class="inp" data-k="type">' + Object.keys(CH.TYPES).map((k) => '<option value="' + k + '"' + (k === d.type ? ' selected' : '') + '>' + CH.TYPES[k] + '</option>').join('') + '</select></label><label>Title <input class="inp" data-k="title" value="' + esc(d.title || '') + '"></label><label>Colours <select class="inp" data-k="pal">' + Object.keys(PALETTES).map((k) => '<option' + (k === (d.pal || 'Office') ? ' selected' : '') + '>' + k + '</option>').join('') + '</select></label><label><input type="checkbox" data-k="labels"' + (d.labels ? ' checked' : '') + '> Data labels</label><label><input type="checkbox" data-k="legend"' + (d.legend !== false ? ' checked' : '') + '> Legend</label></div><div style="display:flex;gap:12px;align-items:flex-start"><div style="overflow:auto;max-height:300px"><table class="dp-grid-ed"></table><div class="dp-sugg"><button class="btn sm" data-a="row">+ Row</button><button class="btn sm" data-a="col">+ Series</button><button class="btn sm" data-a="delrow">− Row</button><button class="btn sm" data-a="delcol">− Series</button><button class="btn sm" data-a="paste">Paste table…</button><button class="btn sm" data-a="link">Link to a Sheet…</button></div><div class="dp-muted" data-linkinfo></div></div><img data-prev style="width:300px;border:1px solid #ddd;border-radius:4px"></div></div>');
    const tbl = body.querySelector('table'), prev = body.querySelector('[data-prev]');
    let link = d.link || null;
    const opts = () => { const o = {}; body.querySelectorAll('[data-k]').forEach((x) => { o[x.dataset.k] = x.type === 'checkbox' ? x.checked : x.value; }); return o; };
    const draw = () => { tbl.innerHTML = ''; data.forEach((r, i) => { const tr = document.createElement('tr'); r.forEach((v, j) => { const td = document.createElement('td'); const inp = document.createElement('input'); inp.value = v == null ? '' : v; inp.disabled = !!link; inp.oninput = () => { data[i][j] = i > 0 && j > 0 && inp.value.trim() !== '' && !isNaN(+inp.value) ? +inp.value : inp.value; upd(); }; td.appendChild(inp); tr.appendChild(td); }); tbl.appendChild(tr); }); body.querySelector('[data-linkinfo]').textContent = link ? 'Linked to “' + ((K.db.get('sheets', link.id) || {}).title || 'a sheet') + '” ' + link.range + '. The chart updates when the sheet changes.' : ''; upd(); };
    const upd = () => { prev.src = svgUrl(CH.svg(Object.assign({}, opts(), { data }), 560, 320)); };
    body.querySelectorAll('[data-k]').forEach((x) => { x.oninput = x.onchange = upd; });
    body.querySelector('[data-a=row]').onclick = () => { data.push(['Category ' + data.length].concat(data[0].slice(1).map(() => 0))); draw(); };
    body.querySelector('[data-a=col]').onclick = () => { data.forEach((r, i) => r.push(i ? 0 : 'Series ' + r.length)); draw(); };
    body.querySelector('[data-a=delrow]').onclick = () => { if (data.length > 2) data.pop(); draw(); };
    body.querySelector('[data-a=delcol]').onclick = () => { if (data[0].length > 2) data.forEach((r) => r.pop()); draw(); };
    body.querySelector('[data-a=paste]').onclick = async () => { const t = await UI.prompt('Paste rows from a spreadsheet (tab or comma separated). The first row holds the series names.', ''); if (!t) return; const rows = t.trim().split(/\r?\n/).map((l) => l.split(l.includes('\t') ? '\t' : ',').map((x, j) => (j > 0 && x.trim() !== '' && !isNaN(+x) ? +x : x.trim()))); if (rows.length > 1) { data = rows; link = null; draw(); } };
    body.querySelector('[data-a=link]').onclick = async () => { const l = await OB.linked.pick(); if (!l) return; const rows = OB.linked.read(l); if (!rows || rows.length < 2) return UI.toast('That range has no data'); link = l; data = rows.map((r, i) => r.map((v, j) => (i > 0 && j > 0 ? +v || 0 : v))); draw(); };
    draw();
    DP.dlg('Chart data', body, [{ label: 'Cancel', value: false }, { label: 'OK', primary: true, value: true }]).then((ok) => resolve(ok ? Object.assign({}, d, opts(), { data, link }) : null));
  });
  CH.insert = async (type) => {
    const d = await CH.editor({ type: type || 'column', data: CH.SAMPLE, title: 'Chart title', legend: true }); if (!d) return;
    DP.restore();
    const id = 'ch' + Math.random().toString(36).slice(2, 7);
    OB.put('<img class="dp-chart" data-oid="' + id + '" data-chart="' + esc(JSON.stringify(d)) + '" src="' + svgUrl(CH.svg(d, 560, 320)) + '" style="width:560px;height:320px;display:block;margin:10px auto" alt="Chart">');
    const el = ed().querySelector('[data-oid="' + id + '"]'); if (el) { CH.render(el); OB.select(el); } DP.fire();
  };
  CH.edit = async (el) => { const d = await CH.editor(DP.jsonAttr(el, 'data-chart', {})); if (!d) return; DP.setJson(el, 'data-chart', d); CH.render(el); DP.fire(); };

  /* ======================================================================
     LINKED SHEET RANGES AND EMBEDDED FILES
     ====================================================================== */
  const LK = (OB.linked = {});
  LK.pick = async () => {
    const sheets = K.db.all('sheets').filter((s) => !s.trashed);
    if (!sheets.length) { UI.toast('There are no spreadsheets in Sheets yet'); return null; }
    const r = await DP.form('Link to a Sheet range', [{ name: 'id', label: 'Spreadsheet', type: 'select', value: sheets[0].id, options: sheets.map((s) => ({ value: s.id, label: s.title || 'Untitled' })) }, { name: 'range', label: 'Range (e.g. A1:D10)', type: 'text', value: 'A1:D10' }], 'Link');
    if (!r) return null;
    if (!/^[A-Z]{1,3}\d+:[A-Z]{1,3}\d+$/i.test(r.range.trim())) { UI.toast('Use a range like A1:D10'); return null; }
    return { app: 'sheets', id: r.id, range: r.range.trim().toUpperCase() };
  };
  LK.read = (l) => {
    const s = K.db.get('sheets', l.id); if (!s || !K.formula) return null;
    const F = K.formula; const [a, b] = l.range.split(':').map(F.parseAddr); if (!a || !b) return null;
    const ev = F.evaluator(s.cells || {}); const out = [];
    for (let r = Math.min(a.r, b.r); r <= Math.max(a.r, b.r); r++) { const row = []; for (let c = Math.min(a.c, b.c); c <= Math.max(a.c, b.c); c++) { const ad = F.addr(r, c); let v = ev.get(ad); const fm = s.fmt && s.fmt[ad] && s.fmt[ad].num; row.push(typeof v === 'number' && fm ? F.format(v, fm) : F.format(v)); } out.push(row); }
    return out;
  };
  LK.tableHtml = (rows, l) => '<table class="dp-link-obj" data-link="' + esc(JSON.stringify(l)) + '" style="border-collapse:collapse;margin:8px 0"><tbody>' + rows.map((r, i) => '<tr>' + r.map((v) => (i === 0 ? '<th' : '<td') + ' style="border:1px solid #bbb;padding:3px 8px' + (i === 0 ? ';background:#f1f3f8' : '') + (!isNaN(parseFloat(v)) && i ? ';text-align:right' : '') + '">' + esc(v) + (i === 0 ? '</th>' : '</td>')).join('') + '</tr>').join('') + '</tbody></table>';
  LK.insert = async () => { const l = await LK.pick(); if (!l) return; const rows = LK.read(l); if (!rows) return UI.toast('Could not read that range'); DP.restore(); OB.put(LK.tableHtml(rows, l) + '<p><br></p>'); UI.toast('Linked. Double-click the table to update it from the sheet.'); };
  LK.refresh = (t, notify) => { const l = DP.jsonAttr(t, 'data-link', null); if (!l) return; const rows = LK.read(l); if (!rows) { if (notify) UI.toast('The linked spreadsheet is gone'); return; } const n = U.h(LK.tableHtml(rows, l)); if (n.innerHTML !== t.innerHTML) { t.innerHTML = n.innerHTML; DP.fire(); } if (notify) UI.toast('Link updated'); };
  LK.refreshAll = () => { const e = ed(); if (!e) return; e.querySelectorAll('table.dp-link-obj[data-link]').forEach((t) => LK.refresh(t)); e.querySelectorAll('img[data-chart]').forEach((c) => { const d = DP.jsonAttr(c, 'data-chart', null); if (d && d.link) CH.render(c); }); };
  const EM = (OB.embed = {});
  EM.insert = async () => {
    const f = await DP.pickFile(''); if (!f) return;
    if (f.size > 20 * 1024 * 1024) return UI.toast('Files over 20 MB cannot be embedded');
    const url = await DP.fileToDataUrl(f);
    DP.restore();
    OB.put('<span class="dp-embed" contenteditable="false" data-name="' + esc(f.name) + '" data-type="' + esc(f.type || 'application/octet-stream') + '" data-size="' + f.size + '" data-blob="' + esc(url) + '" title="Double-click to open or save">📎 ' + esc(f.name) + ' <small>(' + Math.max(1, Math.round(f.size / 1024)) + ' KB)</small></span>&nbsp;');
  };
  EM.open = async (t) => {
    const url = t.dataset.blob; if (!url) return; const name = t.dataset.name || 'file';
    const blob = await (await fetch(url)).blob().catch(() => null); if (!blob) return UI.toast('This embedded file cannot be read');
    const act = await DP.dlg('Embedded file', U.h('<p>' + esc(name) + ' · ' + Math.round(blob.size / 1024) + ' KB</p>'), [{ label: 'Save a copy', value: 'save', primary: true }, /^(image|text|application\/pdf|audio|video)/.test(blob.type) ? { label: 'Open', value: 'open' } : null, { label: 'Close', value: false }].filter(Boolean));
    if (act === 'save') DP.download(name, blob); else if (act === 'open') { const u = URL.createObjectURL(blob); window.open(u, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(u), 60000); }
  };

  /* ======================================================================
     PICTURES: crop, remove background, compress, reset
     ====================================================================== */
  const PIC = (OB.pic = {});
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const keepOrig = (img) => { if (!img.dataset.orig) { const k = 'po' + Math.random().toString(36).slice(2, 9); DP.store.set('pic:' + k, img.src).catch(() => {}); img.dataset.orig = k; } };
  PIC.crop = async (img) => {
    const im = await loadImg(img.src); const W = im.naturalWidth, H = im.naturalHeight;
    const body = U.h('<div><div class="dp-sugg"><label>Aspect <select class="inp" data-a><option value="">Free</option><option value="1">1:1</option><option value="1.3333">4:3</option><option value="1.7778">16:9</option><option value="0.75">3:4</option><option value="1.5">3:2</option></select></label><label>Shape <select class="inp" data-s><option value="">Rectangle</option><option value="circle">Circle / oval</option><option value="round">Rounded</option></select></label></div><div class="dp-crop"><canvas></canvas><div class="box"><i style="left:-7px;top:-7px;cursor:nw-resize" data-c="nw"></i><i style="right:-7px;top:-7px;cursor:ne-resize" data-c="ne"></i><i style="left:-7px;bottom:-7px;cursor:sw-resize" data-c="sw"></i><i style="right:-7px;bottom:-7px;cursor:se-resize" data-c="se"></i></div></div></div>');
    const cv = body.querySelector('canvas'); const sc = Math.min(1, 620 / W, 420 / H); cv.width = W * sc; cv.height = H * sc; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    const bx = body.querySelector('.box'); let c = { x: cv.width * 0.1, y: cv.height * 0.1, w: cv.width * 0.8, h: cv.height * 0.8 };
    const put = () => Object.assign(bx.style, { left: c.x + 'px', top: c.y + 'px', width: c.w + 'px', height: c.h + 'px' });
    const asp = () => +body.querySelector('[data-a]').value || 0;
    body.querySelector('[data-a]').onchange = () => { const a = asp(); if (a) { c.h = c.w / a; if (c.y + c.h > cv.height) { c.h = cv.height - c.y; c.w = c.h * a; } put(); } };
    bx.addEventListener('pointerdown', (ev) => { ev.preventDefault(); bx.setPointerCapture(ev.pointerId); const k = ev.target.dataset.c; const x0 = ev.clientX, y0 = ev.clientY, c0 = Object.assign({}, c); const mv = (e2) => { const dx = e2.clientX - x0, dy = e2.clientY - y0; if (!k) { c.x = Math.max(0, Math.min(cv.width - c.w, c0.x + dx)); c.y = Math.max(0, Math.min(cv.height - c.h, c0.y + dy)); } else { if (k.includes('e')) c.w = Math.max(10, Math.min(cv.width - c0.x, c0.w + dx)); if (k.includes('s')) c.h = Math.max(10, Math.min(cv.height - c0.y, c0.h + dy)); if (k.includes('w')) { const nx = Math.max(0, Math.min(c0.x + c0.w - 10, c0.x + dx)); c.w = c0.w + (c0.x - nx); c.x = nx; } if (k.includes('n')) { const ny = Math.max(0, Math.min(c0.y + c0.h - 10, c0.y + dy)); c.h = c0.h + (c0.y - ny); c.y = ny; } const a = asp(); if (a) c.h = Math.min(cv.height - c.y, c.w / a); } put(); }; const up = () => { bx.removeEventListener('pointermove', mv); bx.removeEventListener('pointerup', up); }; bx.addEventListener('pointermove', mv); bx.addEventListener('pointerup', up); });
    put();
    const ok = await DP.dlg('Crop picture', body, [{ label: 'Cancel', value: false }, { label: 'Crop', primary: true, value: true }]);
    if (!ok) return;
    keepOrig(img);
    const out = document.createElement('canvas'); out.width = Math.round(c.w / sc); out.height = Math.round(c.h / sc);
    const g = out.getContext('2d'); const shape = body.querySelector('[data-s]').value;
    if (shape === 'circle') { g.beginPath(); g.ellipse(out.width / 2, out.height / 2, out.width / 2, out.height / 2, 0, 0, Math.PI * 2); g.clip(); }
    else if (shape === 'round') { const r = Math.min(out.width, out.height) * 0.12; g.beginPath(); g.roundRect(0, 0, out.width, out.height, r); g.clip(); }
    g.drawImage(im, c.x / sc, c.y / sc, c.w / sc, c.h / sc, 0, 0, out.width, out.height);
    const w0 = img.getBoundingClientRect().width;
    img.src = out.toDataURL(shape || /png|gif|webp|svg/.test(img.src.slice(0, 30)) ? 'image/png' : 'image/jpeg', 0.92);
    img.style.width = Math.round(w0 * (c.w / cv.width)) + 'px'; img.style.height = 'auto';
    DP.fire(); UI.toast('Picture cropped. “Reset picture” brings back the original.');
  };
  /* remove the background: flood fill from the edges with a colour tolerance, plus click-to-remove spots */
  PIC.removeBg = async (img) => {
    const im = await loadImg(img.src); const sc = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
    const cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * sc); cv.height = Math.round(im.naturalHeight * sc);
    const g = cv.getContext('2d'); g.drawImage(im, 0, 0, cv.width, cv.height);
    const orig = g.getImageData(0, 0, cv.width, cv.height);
    const body = U.h('<div><div class="dp-sugg"><label>Tolerance <input type="range" min="2" max="120" value="38" data-t></label><label>Edge softness <input type="range" min="0" max="6" value="1" data-f></label><span class="dp-muted">Click the picture to remove more areas of that colour.</span></div><div style="background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/16px 16px;display:inline-block;max-width:100%"><canvas style="max-width:620px;max-height:420px;display:block;cursor:crosshair"></canvas></div></div>');
    const view = body.querySelector('canvas'); view.width = cv.width; view.height = cv.height; const vg = view.getContext('2d');
    const seeds = []; // extra seed points
    const run = () => {
      const tol = +body.querySelector('[data-t]').value, soft = +body.querySelector('[data-f]').value;
      const w = cv.width, h = cv.height, src = orig.data; const out = new ImageData(new Uint8ClampedArray(src), w, h); const d = out.data;
      const mask = new Uint8Array(w * h); const stack = [];
      const near = (i, r, gg, b) => { const dr = src[i] - r, dg = src[i + 1] - gg, db = src[i + 2] - b; return dr * dr + dg * dg + db * db <= tol * tol * 3; };
      const fill = (sx, sy) => { const si = (sy * w + sx) * 4; const r = src[si], gg = src[si + 1], b = src[si + 2]; stack.push(sy * w + sx); while (stack.length) { const p = stack.pop(); if (mask[p]) continue; const i = p * 4; if (src[i + 3] < 10 || near(i, r, gg, b)) { mask[p] = 1; const x = p % w, y = (p / w) | 0; if (x > 0) stack.push(p - 1); if (x < w - 1) stack.push(p + 1); if (y > 0) stack.push(p - w); if (y < h - 1) stack.push(p + w); } } };
      /* from the border: sample corners and edge midpoints */
      [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1], [w >> 1, 0], [w >> 1, h - 1], [0, h >> 1], [w - 1, h >> 1]].forEach(([x, y]) => fill(x, y));
      seeds.forEach(([x, y]) => fill(x, y));
      for (let p = 0; p < w * h; p++) if (mask[p]) d[p * 4 + 3] = 0;
      if (soft) { for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x; if (mask[p]) continue; let n = 0; for (let k = -soft; k <= soft; k++) { if (mask[p + k]) n++; if (mask[p + k * w]) n++; } if (n) d[p * 4 + 3] = Math.round(d[p * 4 + 3] * (1 - Math.min(0.85, n / (soft * 4 + 2)))); } }
      vg.clearRect(0, 0, w, h); vg.putImageData(out, 0, 0);
      return out;
    };
    body.querySelectorAll('input').forEach((x) => { x.oninput = run; });
    view.onclick = (ev) => { const r = view.getBoundingClientRect(); seeds.push([Math.round((ev.clientX - r.left) / r.width * cv.width), Math.round((ev.clientY - r.top) / r.height * cv.height)]); run(); };
    run();
    const ok = await DP.dlg('Remove background', body, [{ label: 'Undo last click', value: 'undo' }, { label: 'Cancel', value: false }, { label: 'Keep changes', primary: true, value: true }]);
    if (ok === 'undo') { seeds.pop(); return PIC.removeBg(img); }
    if (!ok) return;
    keepOrig(img); g.putImageData(run(), 0, 0); img.src = cv.toDataURL('image/png'); DP.fire(); UI.toast('Background removed');
  };
  /* compress: downscale to a target resolution for the size the picture is shown at, re-encode */
  PIC.compress = async (one) => {
    const imgs = one ? [one] : Array.from(ed().querySelectorAll('img')).filter((i) => /^data:image\/(png|jpe?g|webp|bmp)/i.test(i.src));
    if (!imgs.length) return UI.toast('No pictures to compress');
    const r = await DP.form('Compress pictures', [{ name: 'ppi', label: 'Resolution', type: 'select', value: '150', options: [{ value: '330', label: 'High fidelity (330 ppi)' }, { value: '220', label: 'Print (220 ppi)' }, { value: '150', label: 'Web (150 ppi)' }, { value: '96', label: 'E-mail (96 ppi)' }] }, { name: 'q', label: 'JPEG quality (photos)', type: 'select', value: '0.82', options: ['0.95', '0.9', '0.82', '0.7', '0.6'] }, { name: 'drop', label: 'Delete cropped and original copies kept for “Reset picture”', type: 'checkbox', value: false }], 'Compress');
    if (!r) return;
    let before = 0, after = 0;
    for (const img of imgs) {
      const im = await loadImg(img.src).catch(() => null); if (!im) continue;
      const shown = img.getBoundingClientRect().width || im.naturalWidth; const target = shown / 96 * +r.ppi;
      const sc = Math.min(1, target / im.naturalWidth);
      const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(im.naturalWidth * sc)); cv.height = Math.max(1, Math.round(im.naturalHeight * sc));
      const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, cv.width, cv.height);
      let alpha = false; try { const dd = g.getImageData(0, 0, cv.width, cv.height).data; for (let i = 3; i < dd.length; i += 16) if (dd[i] < 250) { alpha = true; break; } } catch (e) { alpha = true; }
      const url = alpha ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', +r.q);
      before += img.src.length; if (url.length < img.src.length) { img.src = url; after += url.length; } else after += img.src.length;
      if (r.drop && img.dataset.orig) { DP.store.del('pic:' + img.dataset.orig); delete img.dataset.orig; }
    }
    DP.fire(); UI.toast('Pictures: ' + Math.round(before * 0.75 / 1024) + ' KB → ' + Math.round(after * 0.75 / 1024) + ' KB');
  };
  PIC.reset = async (img) => { const k = img.dataset.orig; if (!k) return UI.toast('This picture has not been changed'); const src = await DP.store.get('pic:' + k); if (!src) return UI.toast('The original is no longer stored'); img.src = src; delete img.dataset.orig; img.style.height = 'auto'; DP.fire(); };
  PIC.pane = (img) => {
    OB.select(img);
    DP.pane('picture', 'Picture', (b) => {
      const btn = (l, f) => { const x = U.h('<button class="btn sm">' + esc(l) + '</button>'); x.onclick = () => f(img); return x; };
      const g = U.h('<div class="dp-sugg"></div>');
      g.append(btn('Crop…', PIC.crop), btn('Remove background…', PIC.removeBg), btn('Compress…', PIC.compress), btn('Reset picture', PIC.reset), btn('Wrap text ▾', (i) => OB.wrapMenu(i, g)), btn('Alt text…', async (i) => { const t = await UI.prompt('Alt text', i.alt || ''); if (t !== null) { i.alt = t; DP.fire(); } }));
      b.append(U.h('<p class="dp-muted">Double-click any picture to open these tools. Drag the corners to resize, the round handle to rotate.</p>'), g);
    });
  };

  /* ======================================================================
     ICONS, SCREENSHOTS, VIDEO
     ====================================================================== */
  OB.icons = () => {
    const names = (K.icon && Array.from(new Set(Object.keys(K.iconNames || {}))).length) ? Object.keys(K.iconNames) : null;
    const body = U.h('<div><div class="dp-sugg"><input class="inp" placeholder="Search icons" style="flex:1"><input type="color" value="#2f5bea" title="Colour"></div><div class="dp-gal" style="max-height:380px;overflow:auto"></div></div>');
    const [q, col] = body.querySelectorAll('input'); const gal = body.querySelector('.dp-gal');
    const all = names || (() => { const svgSrc = document.createElement('div'); const list = []; for (const n of ICON_NAMES) { svgSrc.innerHTML = K.icon(n); list.push(n); } return list; })();
    const svgOf = (n, c, size) => K.icon(n).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '"').replace(/currentColor/g, c).replace(/class="[^"]*"/, '');
    const draw = () => { gal.innerHTML = ''; all.filter((n) => n.includes(q.value.trim().toLowerCase())).forEach((n) => { const b = U.h('<button title="' + esc(n) + '"><img alt="" src="' + svgUrl(svgOf(n, col.value, 48)) + '"></button>'); b.onclick = () => { UI.closeTop(); DP.restore(); OB.put('<img class="dp-icon" alt="' + esc(n) + ' icon" src="' + svgUrl(svgOf(n, col.value, 96)) + '" style="width:48px;height:48px;vertical-align:middle">'); }; gal.appendChild(b); }); };
    q.oninput = draw; col.oninput = draw; draw();
    DP.dlg('Icons', body);
  };
  const ICON_NAMES = 'health tag beach building calc chat clipboard contract cup gavel globe id key laptop loop map megaphone mic music package palette party pencil quote2 rocket shuffle sun tree trophy truck users target bug roadmap shield ticket feedback box briefcase userplus book form database pen mindmap quote cards school wallet repeat bill bank trend piggy journal habit smile books film chef cart plane bag gift lock dumbbell heart pill wrench plant paw car gem apps dashboard docs sheets slides calendar tasks notes projects calculator contacts bookmarks files settings search plus minus undo redo menu close trash pin link download upload play left right down up contrast more star edit copy folder file image check board list grid external mail phone clock eye chart sort filter expand keyboard archive refresh print table hash user save eraser timer code sliders volume sparkles sigma shapes cube video columns layers textbox signature'.split(' ');
  OB.screenshot = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) return UI.toast('This browser cannot take screenshots');
    let stream; try { stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'window' }, audio: false }); } catch (e) { return; }
    const v = document.createElement('video'); v.srcObject = stream; v.muted = true; await v.play(); await new Promise((r) => setTimeout(r, 350));
    const cv = document.createElement('canvas'); cv.width = v.videoWidth; cv.height = v.videoHeight; cv.getContext('2d').drawImage(v, 0, 0); stream.getTracks().forEach((t) => t.stop());
    const url = cv.toDataURL('image/png');
    const choice = await DP.dlg('Screenshot', U.h('<img src="' + url + '" style="max-width:620px;max-height:380px">'), [{ label: 'Cancel', value: false }, { label: 'Clip part of it…', value: 'clip' }, { label: 'Insert', primary: true, value: 'all' }]);
    if (!choice) return;
    DP.restore(); const id = 'ss' + Math.random().toString(36).slice(2, 7);
    OB.put('<img data-oid="' + id + '" src="' + url + '" alt="Screenshot" style="width:100%;max-width:' + Math.min(cv.width, 640) + 'px">');
    const img = ed().querySelector('[data-oid="' + id + '"]'); if (choice === 'clip' && img) PIC.crop(img);
  };
  OB.video = async () => {
    const f = await DP.pickFile('video/*,audio/*'); if (!f) return;
    if (f.size > 60 * 1024 * 1024) return UI.toast('Videos over 60 MB are too large to keep inside a document');
    const url = await DP.fileToDataUrl(f); DP.restore();
    if (/^audio/.test(f.type)) OB.put('<audio controls src="' + url + '"></audio>');
    else OB.put('<video controls src="' + url + '" style="max-width:100%;width:480px" title="' + esc(f.name) + '"></video><p><br></p>');
    if (f.size > 15 * 1024 * 1024) UI.toast('Large media makes the document slow to save and share');
  };
  OB.onlinePicture = () => DP.dlg('Online pictures', U.h('<div style="max-width:460px"><p>GSD never connects to the internet, so it cannot search for pictures online.</p><p>Save the picture from your browser first, then use <b>Insert › Picture</b>, drag it into the document, or paste it.</p></div>'));

  /* ======================================================================
     3D MODELS (OBJ, STL, GLB): a small WebGL viewer; the chosen view is inserted as a picture
     ====================================================================== */
  const M3 = (OB.m3d = {});
  M3.parse = (buf, name) => {
    const ext = (name.split('.').pop() || '').toLowerCase(); const pos = []; let color = [0.55, 0.62, 0.8];
    if (ext === 'obj') { const v = []; new TextDecoder().decode(buf).split('\n').forEach((l) => { const p = l.trim().split(/\s+/); if (p[0] === 'v') v.push([+p[1], +p[2], +p[3]]); else if (p[0] === 'f') { const idx = p.slice(1).map((x) => { const i = parseInt(x, 10); return i < 0 ? v.length + i : i - 1; }); for (let k = 1; k < idx.length - 1; k++) [idx[0], idx[k], idx[k + 1]].forEach((i) => pos.push(...(v[i] || [0, 0, 0]))); } }); }
    else if (ext === 'stl') { const dv = new DataView(buf); const n = buf.byteLength > 84 ? dv.getUint32(80, true) : 0; if (84 + n * 50 === buf.byteLength) { for (let i = 0; i < n; i++) { const o = 84 + i * 50 + 12; for (let k = 0; k < 9; k++) pos.push(dv.getFloat32(o + k * 4, true)); } } else { const re = /vertex\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/g; const t = new TextDecoder().decode(buf); let m; while ((m = re.exec(t))) pos.push(+m[1], +m[2], +m[3]); } }
    else if (ext === 'glb') {
      const dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('Not a GLB file');
      let off = 12, json = null, bin = null; while (off < buf.byteLength) { const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true); if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off + 8, len))); else if (type === 0x004e4942) bin = new Uint8Array(buf, off + 8, len); off += 8 + len; }
      if (!json || !bin) throw new Error('This GLB file has no geometry');
      const acc = (i) => { const a = json.accessors[i], bv = json.bufferViews[a.bufferView]; const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type]; const start = (bv.byteOffset || 0) + (a.byteOffset || 0); const stride = bv.byteStride || 0; const out = []; const bdv = new DataView(bin.buffer, bin.byteOffset); for (let k = 0; k < a.count; k++) for (let c = 0; c < comps; c++) { const o = start + (stride ? k * stride : k * comps * ({ 5126: 4, 5123: 2, 5125: 4, 5121: 1 }[a.componentType])) + c * ({ 5126: 4, 5123: 2, 5125: 4, 5121: 1 }[a.componentType]); out.push(a.componentType === 5126 ? bdv.getFloat32(o, true) : a.componentType === 5123 ? bdv.getUint16(o, true) : a.componentType === 5125 ? bdv.getUint32(o, true) : bdv.getUint8(o)); } return out; };
      (json.meshes || []).forEach((m) => m.primitives.forEach((pr) => { if (pr.attributes.POSITION == null) return; const P = acc(pr.attributes.POSITION); const I = pr.indices != null ? acc(pr.indices) : P.map((_, i) => i).filter((i) => i < P.length / 3); I.forEach((i) => pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); const mat = json.materials && json.materials[pr.material]; if (mat && mat.pbrMetallicRoughness && mat.pbrMetallicRoughness.baseColorFactor) color = mat.pbrMetallicRoughness.baseColorFactor.slice(0, 3); }));
    } else throw new Error('Use an OBJ, STL or GLB file');
    if (!pos.length) throw new Error('No triangles found in the model');
    /* centre and scale to a unit box */
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i + k]); mx[k] = Math.max(mx[k], pos[i + k]); }
    const c = mn.map((v, k) => (v + mx[k]) / 2), s = 2 / Math.max(...mx.map((v, k) => v - mn[k]), 1e-9);
    const P = new Float32Array(pos.length); for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) P[i + k] = (pos[i + k] - c[k]) * s;
    const N = new Float32Array(P.length); for (let i = 0; i < P.length; i += 9) { const ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2], bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; for (let k = 0; k < 3; k++) { N[i + k * 3] = nx; N[i + k * 3 + 1] = ny; N[i + k * 3 + 2] = nz; } }
    return { P, N, color };
  };
  M3.view = (canvas, model, st) => {
    const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: true }); if (!gl) throw new Error('3D is not available in this browser');
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec3 p;attribute vec3 n;uniform mat4 m;uniform float a;varying float l;void main(){vec4 q=m*vec4(p,1.0);gl_Position=vec4(q.x/a,q.y,q.z*0.3,1.0+q.z*0.0);vec3 nn=normalize((m*vec4(n,0.0)).xyz);l=0.35+0.65*abs(dot(nn,normalize(vec3(0.4,0.6,1.0))));}'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;uniform vec3 c;varying float l;void main(){gl_FragColor=vec4(c*l,1.0);}'));
    gl.linkProgram(pr); gl.useProgram(pr);
    const buf = (data, attr) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); const loc = gl.getAttribLocation(pr, attr); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0); };
    buf(model.P, 'p'); buf(model.N, 'n');
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.GREATER); gl.clearDepth(0);
    const draw = () => {
      const w = canvas.clientWidth || 600, h = canvas.clientHeight || 340; canvas.width = w * devicePixelRatio; canvas.height = h * devicePixelRatio; gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const cx = Math.cos(st.rx), sx = Math.sin(st.rx), cy = Math.cos(st.ry), sy = Math.sin(st.ry), z = st.zoom * 0.8;
      const m = [cy * z, sx * sy * z, -cx * sy * z, 0, 0, cx * z, sx * z, 0, sy * z, -sx * cy * z, cx * cy * z, 0, 0, 0, 0, 1];
      gl.uniformMatrix4fv(gl.getUniformLocation(pr, 'm'), false, new Float32Array(m));
      gl.uniform1f(gl.getUniformLocation(pr, 'a'), w / h); gl.uniform3fv(gl.getUniformLocation(pr, 'c'), new Float32Array(st.color || model.color));
      gl.drawArrays(gl.TRIANGLES, 0, model.P.length / 3);
    };
    draw(); return draw;
  };
  M3.open = async (img) => {
    let buf, name, st = { rx: -0.4, ry: 0.6, zoom: 1 };
    if (img) { const d = DP.jsonAttr(img, 'data-m3d', null); if (!d) return; const blob = d.key ? await DP.store.get('m3d:' + d.key) : null; if (!blob) return UI.toast('The model data is not on this device'); buf = await (await fetch(blob)).arrayBuffer(); name = d.name; st = Object.assign(st, d.view || {}); }
    else { const f = await DP.pickFile('.obj,.stl,.glb'); if (!f) return; buf = await f.arrayBuffer(); name = f.name; }
    let model; try { model = M3.parse(buf, name); } catch (e) { return UI.toast(e.message); }
    const body = U.h('<div class="dp-3d" style="width:620px"><canvas></canvas><div class="dp-sugg"><span class="dp-muted">Drag to turn the model, scroll to zoom.</span><span style="flex:1"></span>Colour <input type="color" value="#8c9ecc"></div></div>');
    const cv = body.querySelector('canvas'); const col = body.querySelector('input');
    let draw;
    setTimeout(() => { try { draw = M3.view(cv, model, st); } catch (e) { UI.toast(e.message); } }, 30);
    cv.addEventListener('pointerdown', (ev) => { cv.setPointerCapture(ev.pointerId); const x0 = ev.clientX, y0 = ev.clientY, s0 = Object.assign({}, st); const mv = (e2) => { st.ry = s0.ry + (e2.clientX - x0) / 120; st.rx = s0.rx + (e2.clientY - y0) / 120; draw && draw(); }; const up = () => { cv.removeEventListener('pointermove', mv); cv.removeEventListener('pointerup', up); }; cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up); });
    cv.addEventListener('wheel', (ev) => { ev.preventDefault(); st.zoom = Math.max(0.2, Math.min(4, st.zoom * (ev.deltaY < 0 ? 1.1 : 0.9))); draw && draw(); }, { passive: false });
    col.oninput = () => { const h = col.value; st.color = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); draw && draw(); };
    const ok = await DP.dlg('3D model: ' + name, body, [{ label: 'Cancel', value: false }, { label: img ? 'Update view' : 'Insert', primary: true, value: true }]);
    if (!ok || !draw) return;
    draw(); const url = cv.toDataURL('image/png');
    let key = img && DP.jsonAttr(img, 'data-m3d', {}).key;
    if (!key) { key = 'm' + Math.random().toString(36).slice(2, 9); const u8 = new Uint8Array(buf); let bin = ''; for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); await DP.store.set('m3d:' + key, 'data:application/octet-stream;base64,' + btoa(bin)); }
    const meta = { name, key, view: { rx: st.rx, ry: st.ry, zoom: st.zoom, color: st.color } };
    if (img) { img.src = url; DP.setJson(img, 'data-m3d', meta); DP.fire(); return; }
    DP.restore(); OB.put('<img class="dp-3d-img" data-m3d="' + esc(JSON.stringify(meta)) + '" src="' + url + '" alt="3D model: ' + esc(name) + '" style="width:360px">');
    UI.toast('Double-click the model to turn it again');
  };

  /* ======================================================================
     DRAW AND INK
     ====================================================================== */
  const INK = (OB.ink = {});
  INK.TOOLS = { pen: { w: 2.5, op: 1, label: 'Pen' }, pencil: { w: 1.5, op: 0.75, label: 'Pencil' }, marker: { w: 5, op: 1, label: 'Marker' }, highlighter: { w: 16, op: 0.35, label: 'Highlighter' } };
  INK.state = { tool: 'pen', color: '#1a1a1a', width: 1, shapes: false };
  const strokeSvg = (strokes, w, h) => '<svg xmlns="http://www.w3.org/2000/svg" width="' + Math.ceil(w) + '" height="' + Math.ceil(h) + '" viewBox="0 0 ' + Math.ceil(w) + ' ' + Math.ceil(h) + '">' + strokes.map((s) => s.shape ? s.shape : '<path d="' + INK.path(s.p) + '" fill="none" stroke="' + xe(s.c) + '" stroke-width="' + s.w + '" stroke-opacity="' + s.o + '" stroke-linecap="round" stroke-linejoin="round"' + (s.o < 1 ? ' style="mix-blend-mode:multiply"' : '') + '/>').join('') + '</svg>';
  INK.path = (p) => { if (!p.length) return ''; if (p.length < 3) return 'M' + p.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' L'); let d = 'M' + p[0][0].toFixed(1) + ',' + p[0][1].toFixed(1); for (let i = 1; i < p.length - 1; i++) { const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2; d += ' Q' + p[i][0].toFixed(1) + ',' + p[i][1].toFixed(1) + ' ' + mx.toFixed(1) + ',' + my.toFixed(1); } return d; };
  /* recognise a stroke as a line, rectangle, ellipse or triangle */
  INK.recognise = (s) => {
    const p = s.p; if (p.length < 6) return null;
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); const w = x1 - x0, h = y1 - y0;
    const len = p.reduce((a, q, i) => a + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
    const closed = Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < Math.max(18, len * 0.12);
    const st = ' fill="none" stroke="' + xe(s.c) + '" stroke-width="' + s.w + '" stroke-opacity="' + s.o + '" stroke-linecap="round" stroke-linejoin="round"';
    if (!closed) { const straight = Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) / len; if (straight > 0.92) return '<line x1="' + p[0][0] + '" y1="' + p[0][1] + '" x2="' + p[p.length - 1][0] + '" y2="' + p[p.length - 1][1] + '"' + st + '/>'; return null; }
    if (w < 12 || h < 12) return null;
    /* how much of the bounding box perimeter the stroke follows */
    const perim = 2 * (w + h), ell = Math.PI * (3 * (w + h) / 2 - Math.sqrt((3 * w / 2 + h / 2) * (w / 2 + 3 * h / 2)));
    const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((c) => Math.min(...p.map((q) => Math.hypot(q[0] - c[0], q[1] - c[1])))); const cornerHit = corners.filter((d) => d < Math.min(w, h) * 0.18).length;
    if (cornerHit >= 3 && Math.abs(len - perim) / perim < 0.25) return '<rect x="' + x0 + '" y="' + y0 + '" width="' + w + '" height="' + h + '"' + st + '/>';
    if (cornerHit <= 1 && Math.abs(len - ell) / ell < 0.25) return '<ellipse cx="' + (x0 + w / 2) + '" cy="' + (y0 + h / 2) + '" rx="' + w / 2 + '" ry="' + h / 2 + '"' + st + '/>';
    if (cornerHit === 2) { const top = p.reduce((a, q) => (q[1] < a[1] ? q : a)); return '<path d="M' + top[0] + ',' + y0 + ' L' + x1 + ',' + y1 + ' L' + x0 + ',' + y1 + ' Z"' + st + '/>'; }
    return null;
  };
  /* drawing session over the page; on finish the ink becomes one picture placed in front of the text */
  INK.start = (existing) => {
    if (INK.layer) return INK.finish();
    const e = ed(); const host = e.closest('.doc-page') || e.parentElement; if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const er = e.getBoundingClientRect(), hr = host.getBoundingClientRect();
    const layer = document.createElement('canvas'); layer.className = 'dp-ink-layer';
    Object.assign(layer.style, { left: (er.left - hr.left) + 'px', top: (er.top - hr.top) + 'px', width: er.width + 'px', height: e.scrollHeight + 'px' });
    layer.width = er.width * devicePixelRatio; layer.height = e.scrollHeight * devicePixelRatio;
    host.appendChild(layer); INK.layer = layer;
    const g = layer.getContext('2d'); g.scale(devicePixelRatio, devicePixelRatio);
    let strokes = [];
    if (existing) { strokes = DP.jsonAttr(existing, 'data-ink', { s: [] }).s.map((s) => Object.assign({}, s, { p: s.p.map((q) => [q[0] + (parseFloat(existing.style.left) || 0), q[1] + (parseFloat(existing.style.top) || 0)]) })); existing.remove(); }
    INK.strokes = strokes;
    const redraw = () => { g.clearRect(0, 0, layer.width, layer.height); strokes.forEach((s) => { g.save(); g.globalAlpha = s.o; g.strokeStyle = s.c; g.lineWidth = s.w; g.lineCap = g.lineJoin = 'round'; if (s.shape) { const img = new Image(); img.src = svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="' + er.width + '" height="' + e.scrollHeight + '">' + s.shape + '</svg>'); img.onload = () => g.drawImage(img, 0, 0); } else { g.beginPath(); s.p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); } g.restore(); }); };
    redraw();
    let cur = null;
    layer.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); layer.setPointerCapture(ev.pointerId);
      const r = layer.getBoundingClientRect(); const pt = (x) => [x.clientX - r.left, x.clientY - r.top];
      if (INK.state.tool === 'eraser') { const er2 = (x) => { const [px, py] = pt(x); const before = strokes.length; strokes = strokes.filter((s) => !s.p.some((q) => Math.hypot(q[0] - px, q[1] - py) < 10)); INK.strokes = strokes; if (strokes.length !== before) redraw(); }; er2(ev); const mv = (e2) => er2(e2); const up = () => { layer.removeEventListener('pointermove', mv); layer.removeEventListener('pointerup', up); }; layer.addEventListener('pointermove', mv); layer.addEventListener('pointerup', up); return; }
      const t = INK.TOOLS[INK.state.tool] || INK.TOOLS.pen;
      const pressure = ev.pressure && ev.pointerType === 'pen' ? 0.5 + ev.pressure : 1;
      cur = { p: [pt(ev)], c: INK.state.color, w: +(t.w * INK.state.width * pressure).toFixed(2), o: t.op };
      strokes.push(cur);
      const mv = (e2) => { cur.p.push(pt(e2)); const a = cur.p[cur.p.length - 2], b = cur.p[cur.p.length - 1]; g.save(); g.globalAlpha = cur.o; g.strokeStyle = cur.c; g.lineWidth = cur.w; g.lineCap = 'round'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.restore(); };
      const up = () => { layer.removeEventListener('pointermove', mv); layer.removeEventListener('pointerup', up); if (INK.state.shapes) { const sh = INK.recognise(cur); if (sh) { cur.shape = sh; redraw(); } } cur = null; };
      layer.addEventListener('pointermove', mv); layer.addEventListener('pointerup', up);
    });
    DP.banner('ink', '✏️ Drawing', Object.keys(INK.TOOLS).map((k) => ({ label: INK.TOOLS[k].label, run: () => { INK.state.tool = k; if (k === 'highlighter' && INK.state.color === '#1a1a1a') INK.state.color = '#ffeb3b'; } })).concat([
      { label: 'Eraser', run: () => { INK.state.tool = 'eraser'; } },
      { label: 'Colour…', run: async () => { const c = await DP.form('Ink colour', [{ name: 'c', label: 'Colour (hex)', type: 'text', value: INK.state.color }, { name: 'w', label: 'Thickness (×)', type: 'select', value: String(INK.state.width), options: ['0.5', '1', '1.5', '2', '3', '4'] }]); if (c) { INK.state.color = c.c; INK.state.width = +c.w; } } },
      { label: (INK.state.shapes ? '☑' : '☐') + ' Ink to shape', run: () => { INK.state.shapes = !INK.state.shapes; DP.banner('ink', null); INK.layer.remove(); INK.layer = null; INK.start(); } },
      { label: 'Undo stroke', run: () => { strokes.pop(); INK.strokes = strokes; redraw(); } },
      { label: 'Done', primary: true, run: () => INK.finish() },
    ]));
  };
  INK.finish = () => {
    const layer = INK.layer; if (!layer) return; const strokes = INK.strokes || [];
    layer.remove(); INK.layer = null; DP.banner('ink', null);
    if (!strokes.length) return;
    const pts = strokes.flatMap((s) => s.p); const pad = Math.max(...strokes.map((s) => s.w)) + 2;
    const x0 = Math.min(...pts.map((q) => q[0])) - pad, y0 = Math.min(...pts.map((q) => q[1])) - pad, x1 = Math.max(...pts.map((q) => q[0])) + pad, y1 = Math.max(...pts.map((q) => q[1])) + pad;
    const local = strokes.map((s) => Object.assign({}, s, { p: s.p.map((q) => [+(q[0] - x0).toFixed(1), +(q[1] - y0).toFixed(1)]), shape: s.shape ? s.shape.replace(/(x1?|cx|x2)="([\d.-]+)"/g, (m, k, v) => k + '="' + (+v - x0).toFixed(1) + '"').replace(/(y1?|cy|y2)="([\d.-]+)"/g, (m, k, v) => k + '="' + (+v - y0).toFixed(1) + '"').replace(/d="M([\d.-]+),([\d.-]+) L([\d.-]+),([\d.-]+) L([\d.-]+),([\d.-]+) Z"/, (m, a, b, c, d2, e2, f) => 'd="M' + (a - x0) + ',' + (b - y0) + ' L' + (c - x0) + ',' + (d2 - y0) + ' L' + (e2 - x0) + ',' + (f - y0) + ' Z"') : undefined }));
    const img = document.createElement('img'); img.className = 'fl-obj dp-ink'; img.dataset.wrap = 'front'; img.alt = 'Ink drawing';
    img.src = svgUrl(strokeSvg(local, x1 - x0, y1 - y0));
    img.setAttribute('data-ink', JSON.stringify({ s: local }));
    Object.assign(img.style, { position: 'absolute', left: Math.round(x0) + 'px', top: Math.round(y0) + 'px', width: Math.ceil(x1 - x0) + 'px', height: Math.ceil(y1 - y0) + 'px', zIndex: '5' });
    const e = ed(); const anchor = Array.from(e.children).find((c) => c.getBoundingClientRect().bottom - e.getBoundingClientRect().top > y0) || e.lastElementChild;
    if (anchor && anchor.tagName !== 'HR' && anchor.tagName !== 'TABLE') anchor.insertBefore(img, anchor.firstChild); else e.appendChild(img);
    /* position is relative to the editor even when anchored inside a paragraph */
    if (img.offsetParent !== e) { const er = e.getBoundingClientRect(), pr = img.offsetParent.getBoundingClientRect(); img.style.left = Math.round(x0 - (pr.left - er.left)) + 'px'; img.style.top = Math.round(y0 - (pr.top - er.top)) + 'px'; }
    DP.fire();
  };
  INK.canvas = () => { DP.restore(); OB.put('<div class="dp-canvas" style="height:260px;border:1px dashed #b7c0d8;margin:10px 0" title="Drawing canvas"><br></div>'); setTimeout(() => INK.start(), 50); };

  /* ---------- registrations ---------- */
  DP.cat('objects', 'Objects, shapes and drawing', 'shapes');
  DP.feature('objects', 'Text box (placed anywhere)…', 'textbox', async () => { const r = await DP.form('Text box', [{ name: 'st', label: 'Style', type: 'select', value: '0', options: TB.STYLES.map((s, i) => ({ value: String(i), label: s[0] })) }, { name: 'wrap', label: 'Wrapping', type: 'select', value: 'square', options: WRAPS.filter((w) => w[0] !== 'inline').map((w) => ({ value: w[0], label: w[1] })) }], 'Insert'); if (r) TB.insert({ style: TB.STYLES[+r.st][1], wrap: r.wrap }); });
  DP.feature('objects', 'Link text boxes (text flows to the next)', 'link', () => TB.link());
  DP.feature('objects', 'Break the text box link', 'link', () => TB.unlink());
  DP.feature('objects', 'Wrap text around the selected object…', 'expand', () => { if (!selEl) return UI.toast('Click a picture, shape or text box first'); OB.wrapMenu(selEl, frame || selEl); });
  DP.feature('objects', 'Shapes…', 'shapes', () => SH.gallery());
  DP.feature('objects', 'SmartArt…', 'mindmap', () => SM.insert());
  DP.feature('objects', 'Chart…', 'chart', () => CH.insert());
  DP.feature('objects', 'Icons…', 'star', () => OB.icons());
  DP.feature('objects', '3D model (OBJ, STL, GLB)…', 'cube', () => M3.open());
  DP.feature('objects', 'Screenshot…', 'image', () => OB.screenshot());
  DP.feature('objects', 'Video or audio from a file…', 'video', () => OB.video());
  DP.feature('objects', 'Online pictures', 'globe', () => OB.onlinePicture());
  DP.feature('objects', 'Linked Sheet range…', 'sheets', () => LK.insert());
  DP.feature('objects', 'Update all links', 'refresh', () => { LK.refreshAll(); UI.toast('Links updated'); });
  DP.feature('objects', 'Embed a file…', 'files', () => EM.insert());
  DP.feature('objects', 'Crop the selected picture…', 'image', () => { const i = selEl && selEl.tagName === 'IMG' ? selEl : null; i ? PIC.crop(i) : UI.toast('Click a picture first'); });
  DP.feature('objects', 'Remove picture background…', 'image', () => { const i = selEl && selEl.tagName === 'IMG' ? selEl : null; i ? PIC.removeBg(i) : UI.toast('Click a picture first'); });
  DP.feature('objects', 'Compress pictures…', 'image', () => PIC.compress());
  DP.feature('objects', 'Reset picture', 'undo', () => { const i = selEl && selEl.tagName === 'IMG' ? selEl : null; i ? PIC.reset(i) : UI.toast('Click a picture first'); });
  DP.feature('objects', 'Draw with ink', 'pen', () => INK.start());
  DP.feature('objects', 'Drawing canvas', 'pen', () => INK.canvas());
})();

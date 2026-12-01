/* GSD Docs Pro: page layout.
   Print Layout with real pagination as you type (blocks move to the next page, long paragraphs split by line,
   widow/orphan control, headings kept with the next paragraph, table rows moved whole), sections with their own
   page size, orientation and margins, headers and footers (different first page, odd/even, link to previous, fields),
   footnotes at the bottom of their page, a print dialog (page ranges, booklet, pages per sheet, manual duplex),
   and the Print Layout, Web Layout, Draft, Split and Side by side views.
   Layout state never changes the saved text: the spacing rules live in a generated stylesheet and the few
   line-split spacers are [data-dpt] elements that are removed on save. */
(function () {
  'use strict';
  const DP = K.dp, U = K.util, UI = K.ui, esc = U.esc, W = K.docWord;
  const LY = (DP.layout = {});
  const MM = 96 / 25.4, GAP = 28;
  const SIZES = { A3: [297, 420], A4: [210, 297], A5: [148, 210], B5: [176, 250], Letter: [215.9, 279.4], Legal: [215.9, 355.6], Tabloid: [279.4, 431.8], Executive: [184.2, 266.7], Statement: [139.7, 215.9], Envelope_DL: [110, 220], Envelope_10: [104.8, 241.3], Envelope_C5: [162, 229] };
  LY.SIZES = SIZES;

  DP.css('dp-layout-css', `
.doc-page[data-pl] { background: transparent !important; border: 0 !important; box-shadow: none !important; padding: 0 !important; max-width: none !important; min-height: 0 !important; position: relative; }
.doc-page[data-pl] > .doc-editor { position: relative; z-index: 1; background: transparent !important; border: 0 !important; margin: 0 auto !important; box-sizing: border-box; column-count: auto !important; max-width: none !important; outline: none; }
.doc-page[data-pl] > .doc-editor > .docw-footnotes { display: none !important; }
.doc-page[data-pl] > .doc-editor > hr.docw-pb, .doc-page[data-pl] > .doc-editor > hr.docw-sb { border-top-style: dotted !important; opacity: .55; margin: 0 !important; }
.dp-pages { position: absolute; left: 0; top: 0; width: 100%; z-index: 0; pointer-events: none; }
.dp-pg { position: absolute; background: #fff; color: #000; box-shadow: 0 1px 3px rgba(0,0,0,.18), 0 0 0 1px rgba(0,0,0,.05); overflow: hidden; }
.dp-pg .hf { position: absolute; left: 0; right: 0; font-size: 10.5pt; color: #444; overflow: hidden; }
.dp-pg .hf.hd { } .dp-pg .hf.ft { }
.dp-pg .hf:empty::before { content: ''; }
.dp-pg .hf p { margin: 0; }
.dp-pg .fn { position: absolute; left: 0; right: 0; font-size: 9pt; line-height: 1.3; }
.dp-pg .fn::before { content: ''; display: block; width: 33%; border-top: 1px solid #888; margin-bottom: 4px; }
.dp-pg .fn p { margin: 0 0 2px; }
.dp-pg .wm { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font: 700 72px sans-serif; color: rgba(0,0,0,.1); transform: rotate(-35deg); white-space: nowrap; }
.dp-pg .pn-tag { position: absolute; right: -46px; top: 4px; font-size: 10px; color: var(--text-3, #999); }
.dp-pages.hf-dim .dp-pg .hf { opacity: .55; }
.dp-pages.hf-edit .dp-pg .hf { opacity: .35; }
.dp-hfed { position: absolute; z-index: 3; outline: 1px dashed #2f5bea; background: rgba(255,255,255,.92); font-size: 10.5pt; color: #222; min-height: 1.4em; padding: 0; }
.dp-hfed p { margin: 0; }
.dp-hflabel { position: absolute; z-index: 3; font-size: 10px; background: #2f5bea; color: #fff; padding: 1px 6px; border-radius: 0 0 4px 4px; }
span.dp-gap { display: block; pointer-events: none; user-select: none; }
.doc-wrap.dp-print-bg { background: var(--bg-2, #eef0f4); }
.doc-page.dp-web { max-width: none !important; border: 0 !important; box-shadow: none !important; padding: 16px 24px !important; }
.doc-page.dp-web > .doc-editor { max-width: none !important; padding: 0 !important; }
.doc-page.dp-draft { max-width: none !important; border: 0 !important; box-shadow: none !important; padding: 12px 28px !important; background: var(--surface) !important; }
.doc-page.dp-draft > .doc-editor { max-width: 900px !important; padding: 0 !important; margin: 0 !important; column-count: auto !important; background: none !important; font-family: var(--font, system-ui) !important; }
.doc-page.dp-draft > .doc-editor img { max-height: 120px; }
.doc-page.dp-draft > .doc-editor hr.docw-pb::after { content: 'Page break'; }
.dp-split { border-top: 4px double var(--line, #ccc); overflow: auto; background: var(--bg-1); }
.dp-split .doc-editor, .dp-sbs .doc-editor { pointer-events: auto; }
.dp-sbs { flex: 1; overflow: auto; border-left: 1px solid var(--line, #ccc); padding: 28px 16px; }
.dp-sbs-head { position: sticky; top: -28px; background: var(--bg-1); font-size: 12px; padding: 4px; margin: -28px -16px 10px; display: flex; gap: 8px; align-items: center; z-index: 2; border-bottom: 1px solid var(--line); }
.dp-mirror { max-width: 794px; margin: 0 auto; background: var(--surface); padding: 56px 72px; box-shadow: 0 1px 2px rgba(0,0,0,.08); }
#dp-print-root { display: none; }
@media print {
  body.dp-printing > *:not(#dp-print-root) { display: none !important; }
  body.dp-printing #dp-print-root { display: block !important; }
  #dp-print-root .ps { break-after: page; page-break-after: always; position: relative; overflow: hidden; margin: 0; }
  #dp-print-root .ps:last-child { break-after: auto; page-break-after: auto; }
}
#dp-print-root .pp { position: absolute; overflow: hidden; background: #fff; }
#dp-print-root .pp .doc-editor { position: absolute; margin: 0 !important; background: transparent !important; border: 0 !important; column-count: auto !important; }
`);

  /* ---------- page geometry ---------- */
  const mmPx = (mm) => mm * MM;
  const layoutOf = (d) => (d && d.layout) || {};
  LY.sections = (d) => (d = d || DP.doc(), (d && d.sections) || {});
  /* the section settings for an id, with inheritance from the previous section */
  LY.secSettings = (sid, order, d) => {
    d = d || DP.doc(); const l = layoutOf(d), secs = LY.sections(d);
    const base = { size: l.size || 'A4', orient: l.orient || 'portrait', margins: l.margins || (W && W.MARGINS.Normal) || [96, 96, 96, 96], gutter: l.gutter || 0, custom: l.customSize || null, hdr: 48, ftr: 48 };
    let cur = Object.assign({}, base, secs.main || {}, { size: base.size, orient: base.orient, margins: base.margins, gutter: base.gutter, custom: base.custom });
    if (!order || sid === 'main') return cur;
    for (const id of order) { if (id === 'main') continue; const s = secs[id] || {}; cur = Object.assign({}, cur, { h: undefined, f: undefined, diffFirst: undefined, diffOdd: undefined, numStart: undefined }, s); if (id === sid) break; }
    return cur;
  };
  LY.dims = (s) => {
    let w, h;
    if (s.custom) { w = mmPx(s.custom[0]); h = mmPx(s.custom[1]); }
    else { const sz = SIZES[s.size] || SIZES.A4; w = mmPx(sz[0]); h = mmPx(sz[1]); }
    if (s.orient === 'landscape') [w, h] = [h, w];
    const m = s.margins; return { w: Math.round(w), h: Math.round(h), mt: m[0], mr: m[1], mb: m[2], ml: m[3] + (s.gutter || 0), hdr: s.hdr == null ? 48 : s.hdr, ftr: s.ftr == null ? 48 : s.ftr };
  };
  LY.view = () => { const d = DP.doc(); return (d && d.view) || DP.get('defaultView') || 'print'; };

  /* ---------- state ---------- */
  let pages = [], order = ['main'], rules = new Map(), secRules = '', sheet = null, running = false, lastRun = 0;
  LY.pages = () => pages;
  const ed = () => DP.ed();
  const pageEl = () => document.querySelector('.view-docs .doc-page');
  const isPL = () => !!(pageEl() && pageEl().hasAttribute('data-pl'));
  const pathOf = (el) => { const e = ed(), parts = []; let n = el; while (n && n !== e) { const p = n.parentElement; parts.unshift(':nth-child(' + (Array.prototype.indexOf.call(p.children, n) + 1) + ')'); n = p; } return '.doc-editor[data-pl] > ' + parts.join(' > '); };
  const writeRules = () => { if (!sheet) { sheet = document.getElementById('dp-pl-rules') || DP.css('dp-pl-rules', ''); } sheet.textContent = secRules + '\n' + Array.from(rules.values()).join('\n'); };

  /* section ids on breaks */
  const breaks = () => Array.from(ed().querySelectorAll(':scope > hr.docw-sb, :scope > hr.docw-sbc'));
  const ensureSids = () => { breaks().forEach((b) => { if (!b.dataset.sid) b.dataset.sid = 's' + Math.random().toString(36).slice(2, 8); }); order = ['main'].concat(breaks().map((b) => b.dataset.sid)); return order; };
  LY.order = () => order;
  LY.sectionOf = (node) => { const e = ed(); if (!e) return 'main'; let top = node && (node.nodeType === 1 ? node : node.parentElement); while (top && top.parentElement !== e) top = top.parentElement; let sid = 'main'; if (!top) return sid; let p = top.previousElementSibling; while (p) { if (p.matches('hr.docw-sb,hr.docw-sbc') && p.dataset.sid) { sid = p.dataset.sid; break; } p = p.previousElementSibling; } return sid; };

  /* ---------- the pagination pass ---------- */
  const LEAF_SPLIT = /^(P|LI|PRE|BLOCKQUOTE|DD|DT|H[1-6]|DIV)$/;
  const CONTAINER = /^(UL|OL|BLOCKQUOTE|DIV|SECTION|ARTICLE|DL|TABLE|TBODY|THEAD|TFOOT|FIGURE)$/;
  const flowKids = (el) => Array.from(el.children).filter((c) => { if (c.matches('[data-dpt]:not(.dp-gap)')) return false; const cs = getComputedStyle(c); return cs.display !== 'none' && cs.position !== 'absolute' && cs.position !== 'fixed' && cs.float === 'none'; });
  const lineBoxes = (el) => {
    const r = document.createRange(); r.selectNodeContents(el);
    const rects = Array.from(r.getClientRects()).filter((x) => x.height > 0 && x.width >= 0);
    const lines = [];
    rects.sort((a, b) => a.top - b.top).forEach((x) => { const l = lines.find((y) => Math.abs(y.top - x.top) < Math.max(3, Math.min(y.bottom - y.top, x.height) * 0.5)); if (l) { l.top = Math.min(l.top, x.top); l.bottom = Math.max(l.bottom, x.bottom); l.left = Math.min(l.left, x.left); } else lines.push({ top: x.top, bottom: x.bottom, left: x.left }); });
    lines.sort((a, b) => a.top - b.top);
    return lines;
  };
  const removeGaps = () => { const e = ed(); const g = e.querySelectorAll('span.dp-gap'); if (!g.length) return; const s = getSelection(); let saved = null; if (s.rangeCount && e.contains(s.anchorNode)) { const blk = DP.blockOf(s.anchorNode) || e; const r = document.createRange(); r.setStart(blk, 0); r.setEnd(s.anchorNode, s.anchorOffset); saved = { blk, off: r.toString().length }; } g.forEach((x) => { const p = x.parentNode; x.remove(); p && p.normalize(); }); if (saved && saved.blk.isConnected) { let left = saved.off; const w = document.createTreeWalker(saved.blk, NodeFilter.SHOW_TEXT); let n, done = false; while ((n = w.nextNode())) { if (left <= n.length) { const r = document.createRange(); r.setStart(n, left); r.collapse(true); s.removeAllRanges(); s.addRange(r); done = true; break; } left -= n.length; } if (!done) { const r = document.createRange(); r.selectNodeContents(saved.blk); r.collapse(false); s.removeAllRanges(); s.addRange(r); } } };
  /* the first character whose line starts at or below y (viewport px); works off screen */
  const posAtLine = (blk, y) => {
    const nodes = DP.textNodes(blk).filter((n) => n.length && !(n.parentElement && n.parentElement.closest('.dp-gap')));
    const r = document.createRange();
    const topOf = (n, i) => { r.setStart(n, i); r.setEnd(n, i + 1); const rs = r.getClientRects(); const x = rs[rs.length - 1] || r.getBoundingClientRect(); return x.height ? x.top : null; };
    for (const n of nodes) {
      r.selectNodeContents(n); const nr = r.getBoundingClientRect(); if (nr.bottom <= y) continue;
      let lo = 0, hi = n.length - 1, ans = -1;
      while (lo <= hi) { const m = (lo + hi) >> 1; const t = topOf(n, m); if (t === null) { lo = m + 1; continue; } if (t >= y - 1) { ans = m; hi = m - 1; } else lo = m + 1; }
      if (ans >= 0) { /* do not start a page with a space */ while (ans < n.length && /\s/.test(n.data[ans]) && ans > 0) ans++; return { node: n, off: ans }; }
    }
    return null;
  };
  const insertGapAt = (blk, x, y, h) => {
    const at = posAtLine(blk, y); if (!at) return false;
    let node = at.node, off = at.off;
    const g = document.createElement('span'); g.className = 'dp-gap'; g.dataset.dpt = '1'; g.contentEditable = 'false'; g.style.height = Math.max(0, h) + 'px';
    if (off >= node.length) node.parentNode.insertBefore(g, node.nextSibling);
    else { if (off > 0) node = node.splitText(off); node.parentNode.insertBefore(g, node); }
    return true;
  };
  /* footnote text for a reference */
  const noteFor = (ref) => { const a = ref.querySelector('a[href^="#"]'); const id = a ? decodeURIComponent(a.getAttribute('href').slice(1)) : ''; const p = id && ed().querySelector('[id="' + CSS.escape(id) + '"]'); return p; };
  let measure = null;
  const noteHeight = (notes, width) => { if (!notes.length) return 0; if (!measure) { measure = document.createElement('div'); measure.className = 'dp-pg'; measure.style.cssText = 'visibility:hidden;left:-9999px;top:0;height:auto'; document.body.appendChild(measure); } measure.innerHTML = '<div class="fn" style="position:static">' + notes.map((n) => n.outerHTML).join('') + '</div>'; measure.style.width = width + 'px'; measure.firstChild.style.width = width + 'px'; return measure.firstChild.getBoundingClientRect().height + 6; };

  LY.run = (opts = {}) => {
    const e = ed(), pg = pageEl(); if (!e || !pg || !isPL() || running) return;
    running = true;
    try {
      ensureSids();
      const d = DP.doc();
      /* page widths per section and the editor width */
      const secDims = {}; order.forEach((sid) => { secDims[sid] = LY.dims(LY.secSettings(sid, order, d)); });
      const maxW = Math.max(...Object.values(secDims).map((x) => x.w));
      const d0 = secDims.main;
      const padL = (maxW - d0.w) / 2 + d0.ml, padR = (maxW - d0.w) / 2 + d0.mr;
      e.style.width = maxW + 'px'; e.style.paddingLeft = padL + 'px'; e.style.paddingRight = padR + 'px'; e.style.paddingTop = d0.mt + 'px';
      secRules = order.slice(1).map((sid) => { const s = secDims[sid]; const l = (maxW - s.w) / 2 + s.ml - padL, r = (maxW - s.w) / 2 + s.mr - padR; return (l || r) ? '.doc-editor[data-pl] > hr[data-sid="' + sid + '"] ~ * { margin-left: ' + l.toFixed(1) + 'px !important; margin-right: ' + r.toFixed(1) + 'px !important; }' : ''; }).join('\n');
      /* start again from scratch (simple and predictable) */
      removeGaps(); rules = new Map(); writeRules();
      const eTop = () => e.getBoundingClientRect().top;
      pages = [];
      const pageNumbers = {}; /* per-section counters */
      const newPage = (sid, top) => { const dm = secDims[sid] || d0; const prev = pages[pages.length - 1]; const t = prev ? prev.top + prev.h + GAP : 0; const p = { i: pages.length, sid, top: t, h: dm.h, w: dm.w, dm, left: (maxW - dm.w) / 2, notes: [], noteH: 0, firstOfSec: !prev || prev.sid !== sid }; void top; pages.push(p); return p; };
      let page = newPage('main');
      const cBottom = (p) => p.top + p.h - p.dm.mb - p.noteH;
      const cTop = (p) => p.top + p.dm.mt;
      let units = flowKids(e);
      let forceNext = null, curSid = 'main';
      const push = (u, toPage) => {
        const rt = u.getBoundingClientRect().top - eTop();
        const shift = cTop(toPage) - rt;
        if (shift <= 0.5) return;
        if (u.tagName === 'TR') { const cells = Array.from(u.cells); const pad = parseFloat(getComputedStyle(cells[0] || u).paddingTop) || 0; const key = pathOf(u); const prev = rules.get(key); const old = prev ? parseFloat(prev.match(/padding-top: ([\d.]+)/)[1]) : pad; rules.set(key, key + ' > td, ' + key + ' > th { padding-top: ' + (old + shift).toFixed(1) + 'px !important; }'); }
        else { const key = pathOf(u); const cur = parseFloat(getComputedStyle(u).marginTop) || 0; rules.set(key, key + ' { margin-top: ' + (cur + shift).toFixed(1) + 'px !important; }'); }
        writeRules();
        /* margin collapsing can swallow part of the shift: correct once */
        const now = u.getBoundingClientRect().top - eTop(); const miss = cTop(toPage) - now;
        if (Math.abs(miss) > 0.75 && u.tagName !== 'TR') { const key = pathOf(u); const cur = parseFloat(getComputedStyle(u).marginTop) || 0; rules.set(key, key + ' { margin-top: ' + (cur + miss).toFixed(1) + 'px !important; }'); writeRules(); }
      };
      let guard = 0; const t0 = performance.now(); /* a time budget keeps odd page sizes and zoom levels from freezing the editor */
      for (let i = 0; i < units.length && guard < 20000; i++, guard++) {
        if ((guard & 7) === 0 && performance.now() - t0 > 1500) break;
        const u = units[i];
        /* section and page breaks */
        if (u.matches('hr.docw-sb,hr.docw-sbc')) { curSid = u.dataset.sid || curSid; if (u.matches('hr.docw-sb')) forceNext = curSid; continue; }
        if (u.matches('hr.docw-pb') || /page|always/.test(getComputedStyle(u).breakAfter)) { forceNext = forceNext || curSid; if (u.matches('hr.docw-pb')) continue; }
        let r = u.getBoundingClientRect(); let top = r.top - eTop(); let bottom = r.bottom - eTop();
        if (forceNext && !u.matches('hr.docw-pb')) { page = newPage(forceNext); push(u, page); forceNext = null; r = u.getBoundingClientRect(); top = r.top - eTop(); bottom = r.bottom - eTop(); }
        else if (/page|always/.test(getComputedStyle(u).breakBefore) && i > 0 && top > cTop(page) + 1) { page = newPage(curSid); push(u, page); r = u.getBoundingClientRect(); top = r.top - eTop(); bottom = r.bottom - eTop(); }
        if (/page|always/.test(getComputedStyle(u).breakAfter)) forceNext = curSid;
        /* the block starts beyond this page (pushed earlier or after big margins) */
        while (top >= cBottom(page) - 0.5 && top >= page.top + page.h - 0.5 && pages.length < 3000) page = newPage(curSid);
        /* footnotes referenced in this unit reserve room at the page bottom */
        const refs = Array.from(u.querySelectorAll('sup.docw-ref[data-note^="footnote"]'));
        let added = [];
        if (refs.length) {
          refs.forEach((ref) => { const rt = ref.getBoundingClientRect().top - eTop(); if (rt >= page.top - GAP && rt < cBottom(page)) { const n = noteFor(ref); if (n && !page.notes.includes(n)) { page.notes.push(n); added.push(n); } } });
          if (added.length) page.noteH = noteHeight(page.notes, page.w - page.dm.ml - page.dm.mr);
        }
        if (bottom <= cBottom(page) + 0.5) continue;
        /* it crosses the bottom of the page */
        if (added.length) { page.notes = page.notes.filter((n) => !added.includes(n)); page.noteH = noteHeight(page.notes, page.w - page.dm.ml - page.dm.mr); }
        const avail = cBottom(page) - Math.max(top, cTop(page));
        const tag = u.tagName;
        if (CONTAINER.test(tag) && u.children.length && !(tag === 'DIV' && !u.querySelector(DP.BLOCK + ',div,table,img')) && (tag !== 'BLOCKQUOTE' || u.querySelector('p,div,ul,ol'))) {
          let kids = tag === 'TABLE' ? Array.from(u.rows) : flowKids(u);
          if (tag === 'TABLE' && top >= cTop(page) - 0.5 && bottom - top <= cBottom(page) - cTop(page) && avail < 60) kids = [];
          if (kids.length) { units.splice(i + 1, 0, ...kids); /* keep a small table or list together when only a sliver would stay */ if (tag !== 'TABLE' && avail < 24 && top > cTop(page) + 1) { units.splice(i + 1, kids.length); page = newPage(curSid); push(u, page); } continue; }
        }
        const atTop = top <= cTop(page) + 1;
        const lines = LEAF_SPLIT.test(tag) && !u.querySelector('img,table,hr,video,iframe') ? lineBoxes(u) : [];
        const lh = lines.length ? (lines[lines.length - 1].bottom - lines[0].top) / lines.length : 0;
        const pageLimit = cBottom(page) + eTop();
        const fitLines = lines.filter((l) => l.bottom <= pageLimit + 0.5).length;
        const canSplit = lines.length >= 4 && fitLines >= 2 && lines.length - fitLines >= 2 && !/^H[1-6]$/.test(tag);
        const hugeLeaf = lines.length >= 2 && fitLines >= 1 && (bottom - top) > (cBottom(page) - cTop(page)) * 0.9;
        if (canSplit || hugeLeaf) {
          const at = canSplit ? fitLines : Math.max(1, fitLines);
          const ln = lines[at];
          const prevPage = page; page = newPage(curSid);
          const gapH = cTop(page) - (ln.top - eTop());
          const cr = u.getBoundingClientRect();
          if (insertGapAt(u, Math.max(ln.left + 1, cr.left + 2), ln.top, gapH)) {
            void prevPage;
            /* re-check this unit for further page crossings */
            i--; continue;
          }
          pages.pop(); page = prevPage;
        }
        if (atTop) { /* taller than a page and cannot split: let it overflow */ const pagesNeeded = Math.ceil((bottom - cBottom(page)) / (page.h - page.dm.mt - page.dm.mb)); for (let k = 0; k < pagesNeeded; k++) page = newPage(curSid); continue; }
        /* keep headings with the next paragraph */
        let target = u;
        const prev = units[i - 1];
        if (prev && /^H[1-6]$/.test(prev.tagName) && prev.parentElement === u.parentElement) { const pt = prev.getBoundingClientRect().top - eTop(); if (pt > cTop(page) + 1) target = prev; }
        page = newPage(curSid);
        push(target, page);
        /* look at the moved block again on its new page (it may need splitting, and its notes move with it) */
        i -= target !== u ? 2 : 1;
      }
      /* the last page reaches to its own bottom */
      const last = pages[pages.length - 1];
      const contentEnd = e.scrollHeight;
      void contentEnd;
      e.style.minHeight = (last.top + last.h) + 'px';
      e.style.paddingBottom = last.dm.mb + 'px';
      /* page numbers */
      pages.forEach((p, k) => {
        const s = LY.secSettings(p.sid, order, d);
        if (p.firstOfSec && s.numStart != null && s.numStart !== '') pageNumbers[p.sid] = +s.numStart - 1;
        else if (p.firstOfSec && k > 0 && pageNumbers[p.sid] == null) pageNumbers[p.sid] = pages[k - 1].num;
        pageNumbers[p.sid] = (pageNumbers[p.sid] == null ? 0 : pageNumbers[p.sid]) + 1;
        p.num = pageNumbers[p.sid]; p.fmt = s.numFmt || '1'; p.secPage = pages.slice(0, k + 1).filter((x) => x.sid === p.sid).length;
      });
      LY.draw();
      lastRun = Date.now();
    } catch (x) { console.warn('pagination', x); } finally { running = false; }
    DP.drawStatus();
  };

  /* ---------- drawing pages, headers, footers and footnotes ---------- */
  const roman = (n, up) => { let r = ''; const m = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]; m.forEach(([v, s]) => { while (n >= v) { r += s; n -= v; } }); return up ? r.toUpperCase() : r; };
  const alpha = (n, up) => { let s = ''; while (n > 0) { n--; s = String.fromCharCode(97 + (n % 26)) + s; n = Math.floor(n / 26); } return up ? s.toUpperCase() : s; };
  LY.fmtNum = (n, f) => ({ 1: String(n), i: roman(n), I: roman(n, true), a: alpha(n), A: alpha(n, true), '-1-': '- ' + n + ' -', '01': String(n).padStart(2, '0') })[f || '1'] || String(n);
  LY.fieldValue = (name, p, arg) => {
    const d = DP.doc() || {};
    switch (String(name).toUpperCase()) {
      case 'PAGE': return p ? LY.fmtNum(p.num, p.fmt) : '1';
      case 'NUMPAGES': return String(pages.length || 1);
      case 'SECTIONPAGES': return p ? String(pages.filter((x) => x.sid === p.sid).length) : '1';
      case 'SECTION': return p ? String(order.indexOf(p.sid) + 1) : '1';
      case 'DATE': return new Date().toLocaleDateString(undefined, arg ? undefined : { year: 'numeric', month: 'long', day: 'numeric' });
      case 'TIME': return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      case 'TITLE': case 'FILENAME': return d.title || 'Untitled';
      case 'AUTHOR': return (DP.user && DP.user().name) || '';
      case 'STYLEREF': { if (!p) return ''; const hs = Array.from(ed().querySelectorAll(arg || 'h1')); const eT = ed().getBoundingClientRect().top; let found = ''; hs.forEach((h) => { const t = h.getBoundingClientRect().top - eT; if (t < p.top + p.h) found = h.textContent.trim(); }); return found; }
      default: return null;
    }
  };
  const fillFields = (html, p) => { const box = document.createElement('div'); box.innerHTML = html; box.querySelectorAll('[data-field]').forEach((f) => { const parts = String(f.dataset.field).trim().split(/\s+/); const v = LY.fieldValue(parts[0], p, parts.slice(1).join(' ').replace(/^"|"$/g, '')); if (v != null) f.textContent = v; }); return box.innerHTML; };
  /* which header/footer html applies to a page */
  LY.hfFor = (p, which) => {
    const d = DP.doc(), l = layoutOf(d), secs = LY.sections(d);
    const kind = (s) => (s.diffFirst && p.firstOfSec ? 'first' : s.diffOdd && p.num % 2 === 0 ? 'even' : 'odd');
    /* walk back through linked sections */
    const idx = order.indexOf(p.sid);
    const s0 = secs[p.sid] || {}; const k = kind(Object.assign({}, secs.main || {}, s0));
    for (let i = idx; i >= 0; i--) { const s = secs[order[i]] || {}; const v = s[which] && s[which][k]; if (v != null && v !== '') return v; if (s[which] && s[which]['_set_' + k]) return ''; if (i === idx && s.link === false) break; }
    if (k !== 'odd') return '';
    /* the older single-line header, footer and page numbers */
    if (which === 'h' && l.header) return '<p style="text-align:center">' + esc(l.header) + '</p>';
    if (which === 'f' && (l.footer || l.pageNums)) return '<p style="display:flex;justify-content:space-between"><span>' + esc(l.footer || '') + '</span><span>' + (l.pageNums ? (l.pageNumFormat === 'of' ? 'Page <span data-field="PAGE"></span> of <span data-field="NUMPAGES"></span>' : '<span data-field="PAGE"></span>') : '') + '</span><span></span></p>';
    return '';
  };
  LY.draw = () => {
    const pg = pageEl(), e = ed(); if (!pg || !e) return;
    let host = pg.querySelector(':scope > .dp-pages');
    if (!host) { host = document.createElement('div'); host.className = 'dp-pages'; host.setAttribute('aria-hidden', 'true'); pg.insertBefore(host, pg.firstChild); }
    const l = layoutOf(DP.doc());
    const ox = e.offsetLeft, oy = e.offsetTop;
    host.style.height = (pages.length ? pages[pages.length - 1].top + pages[pages.length - 1].h : 0) + oy + 'px';
    const parts = pages.map((p) => {
      const hd = fillFields(LY.hfFor(p, 'h'), p), ft = fillFields(LY.hfFor(p, 'f'), p);
      const cw = p.w - p.dm.ml - p.dm.mr;
      const notes = p.notes.map((n) => n.outerHTML).join('');
      return '<div class="dp-pg" data-pg="' + p.i + '" style="left:' + (ox + p.left) + 'px;top:' + (oy + p.top) + 'px;width:' + p.w + 'px;height:' + p.h + 'px;' + (l.pageColor ? 'background:' + l.pageColor + ';' : '') + (l.pageBorder ? 'outline:' + l.pageBorder + ';outline-offset:-24px;' : '') + '">' +
        (l.watermark ? '<div class="wm">' + esc(l.watermark) + '</div>' : '') +
        '<div class="hf hd" style="top:' + p.dm.hdr + 'px;left:' + p.dm.ml + 'px;width:' + cw + 'px;max-height:' + Math.max(16, p.dm.mt - p.dm.hdr) + 'px">' + hd + '</div>' +
        (notes ? '<div class="fn" style="left:' + p.dm.ml + 'px;width:' + cw + 'px;bottom:' + p.dm.mb + 'px">' + notes + '</div>' : '') +
        '<div class="hf ft" style="bottom:' + p.dm.ftr + 'px;left:' + p.dm.ml + 'px;width:' + cw + 'px;max-height:' + Math.max(16, p.dm.mb - p.dm.ftr) + 'px">' + ft + '</div>' +
        '</div>';
    });
    host.innerHTML = U.sanitizeHtml ? U.sanitizeHtml(parts.join('')) : parts.join('');
    /* sanitizer may drop data-pg: put it back */
    Array.from(host.children).forEach((c, i) => { c.dataset.pg = i; });
  };

  /* ---------- switching views ---------- */
  const runSoon = U.debounce(() => LY.run(), 280);
  LY.apply = () => {
    const pg = pageEl(), e = ed(); if (!pg || !e) return;
    const v = LY.view();
    const wrap = pg.parentElement;
    pg.classList.remove('dp-web', 'dp-draft'); wrap.classList.remove('dp-print-bg');
    if (v === 'print') {
      pg.setAttribute('data-pl', '1'); e.setAttribute('data-pl', '1'); wrap.classList.add('dp-print-bg');
      LY.run();
    } else {
      pg.removeAttribute('data-pl'); e.removeAttribute('data-pl');
      e.style.width = e.style.paddingLeft = e.style.paddingRight = e.style.paddingTop = e.style.paddingBottom = e.style.minHeight = '';
      const host = pg.querySelector(':scope > .dp-pages'); if (host) host.remove();
      removeGaps(); rules = new Map(); writeRules(); pages = [];
      if (v === 'web') pg.classList.add('dp-web'); if (v === 'draft') pg.classList.add('dp-draft');
    }
    DP.drawStatus();
  };
  LY.setView = (v) => { DP.patch({ view: v }); LY.apply(); UI.toast({ print: 'Print Layout', web: 'Web Layout', draft: 'Draft' }[v] || v); };
  /* keep the layout engine's own styles in step */
  if (W && W.apply) { const orig = W.apply; W.apply = function () { const r = orig.apply(this, arguments); setTimeout(() => LY.apply(), 0); return r; }; }
  DP.onEditor((e) => {
    LY.apply();
    e.addEventListener('input', () => { if (isPL()) runSoon(); });
    e.addEventListener('load', () => { if (isPL()) runSoon(); }, true);
    e.addEventListener('dblclick', (ev) => { if (!isPL()) return; const hit = LY.hitHF(ev.clientX, ev.clientY); if (hit) { ev.preventDefault(); LY.editHF(hit.page, hit.which); } });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (isPL()) runSoon(); });
  });
  window.addEventListener('resize', U.debounce(() => { if (isPL()) LY.run(); }, 200));
  /* layout spacers never reach the saved text (DP.clean removes [data-dpt]); section ids do */

  /* ---------- headers and footers ---------- */
  LY.hitHF = (x, y) => {
    const host = pageEl() && pageEl().querySelector('.dp-pages'); if (!host) return null;
    for (const el of host.children) {
      const r = el.getBoundingClientRect(); if (y < r.top || y > r.bottom || x < r.left || x > r.right) continue;
      const p = pages[+el.dataset.pg]; if (!p) return null;
      if (y < r.top + p.dm.mt) return { page: p, which: 'h' };
      if (y > r.bottom - p.dm.mb) return { page: p, which: 'f' };
      return null;
    }
    return null;
  };
  LY.editHF = (p, which) => {
    LY.closeHF();
    const d = DP.doc(), secs = Object.assign({}, LY.sections(d));
    const sid = p.sid; const s = Object.assign({}, secs[sid] || {});
    const kind = s.diffFirst && p.firstOfSec ? 'first' : s.diffOdd && p.num % 2 === 0 ? 'even' : 'odd';
    const pgEl = pageEl(), host = pgEl.querySelector('.dp-pages'), pe = host.children[p.i];
    const area = pe.querySelector(which === 'h' ? '.hf.hd' : '.hf.ft');
    const box = document.createElement('div'); box.className = 'dp-hfed'; box.contentEditable = 'true';
    box.innerHTML = LY.hfFor(p, which) || '<p><br></p>';
    const pr = pgEl.getBoundingClientRect(), ar = area.getBoundingClientRect();
    box.style.left = (ar.left - pr.left) + 'px'; box.style.width = ar.width + 'px';
    if (which === 'h') box.style.top = (ar.top - pr.top) + 'px'; else box.style.top = (ar.bottom - pr.top - Math.max(22, ar.height)) + 'px';
    const lab = document.createElement('div'); lab.className = 'dp-hflabel';
    lab.textContent = (kind === 'first' ? 'First Page ' : kind === 'even' ? 'Even Page ' : s.diffOdd ? 'Odd Page ' : '') + (which === 'h' ? 'Header' : 'Footer') + (order.length > 1 ? ' – Section ' + (order.indexOf(sid) + 1) : '') + (sid !== 'main' && s.link !== false && !(s[which] && s[which][kind] != null) ? ' (Same as Previous)' : '');
    lab.style.left = box.style.left; lab.style.top = which === 'h' ? (parseFloat(box.style.top) - 16) + 'px' : (parseFloat(box.style.top) + Math.max(22, ar.height)) + 'px';
    pgEl.append(box, lab); host.classList.add('hf-edit');
    LY.hfState = { box, lab, p, which, kind, sid };
    const save = () => { const st = LY.hfState; if (!st) return; const cur = Object.assign({}, LY.sections()); const sec = Object.assign({}, cur[st.sid] || {}); sec[st.which] = Object.assign({}, sec[st.which] || {}); let html = U.sanitizeHtml(st.box.innerHTML); if (!st.box.textContent.trim() && !st.box.querySelector('img,[data-field]')) html = ''; sec[st.which][st.kind] = html; sec[st.which]['_set_' + st.kind] = true; cur[st.sid] = sec; DP.patch({ sections: cur }, 'Header and footer'); };
    LY.hfState.save = save;
    box.addEventListener('input', U.debounce(save, 400));
    box.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); LY.closeHF(); LY.run(); } });
    const field = (f) => () => { box.focus(); document.execCommand('insertHTML', false, '<span data-field="' + f + '" contenteditable="false" style="background:#eef">' + esc(LY.fieldValue(f, p) || f) + '</span>&#8203;'); save(); };
    const tog = (k, label) => ({ label: (s[k] ? '☑ ' : '☐ ') + label, run: () => { save(); const cur = Object.assign({}, LY.sections()); cur[sid] = Object.assign({}, cur[sid] || {}, { [k]: !(cur[sid] || {})[k] }); if (k === 'link') cur[sid].link = (cur[sid] || {}).link === false; DP.patch({ sections: cur }); LY.closeHF(); LY.run(); LY.editHF(pages[p.i], which); } });
    const linkLabel = { label: (s.link === false ? '☐ ' : '☑ ') + 'Link to previous', run: () => { save(); const cur = Object.assign({}, LY.sections()); cur[sid] = Object.assign({}, cur[sid] || {}, { link: (cur[sid] || {}).link === false }); DP.patch({ sections: cur }); LY.closeHF(); LY.run(); LY.editHF(pages[p.i], which); } };
    DP.banner('hf', '<b>' + (which === 'h' ? 'Header' : 'Footer') + '</b> · double-click the page body or press Esc to return', [
      { label: 'Page number', run: field('PAGE') }, { label: 'Total pages', run: field('NUMPAGES') }, { label: 'Date', run: field('DATE') }, { label: 'Title', run: field('TITLE') }, { label: 'Chapter heading', run: field('STYLEREF h1') },
      { label: 'Page number format…', run: () => LY.numberFormat(sid) },
      { label: 'Options ▾', run: (ev) => UI.menu(ev.target, [tog('diffFirst', 'Different first page'), tog('diffOdd', 'Different odd and even pages'), sid !== 'main' ? linkLabel : null, { label: 'Header from top…', run: () => LY.pageSetup('hf') }, { label: 'Remove this ' + (which === 'h' ? 'header' : 'footer'), run: () => { box.innerHTML = ''; save(); LY.closeHF(); LY.run(); } }]) },
      { label: 'Go to ' + (which === 'h' ? 'footer' : 'header'), run: () => { save(); LY.closeHF(); LY.editHF(pages[p.i], which === 'h' ? 'f' : 'h'); } },
      { label: 'Close header and footer', primary: true, run: () => { save(); LY.closeHF(); LY.run(); } },
    ]);
    box.focus();
    const r = document.createRange(); r.selectNodeContents(box); r.collapse(false); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    const away = (ev) => { if (!LY.hfState) return document.removeEventListener('mousedown', away, true); if (box.contains(ev.target) || ev.target.closest('.dp-banner,.menu,.modal')) return; document.removeEventListener('mousedown', away, true); save(); LY.closeHF(); LY.run(); };
    setTimeout(() => document.addEventListener('mousedown', away, true), 50);
  };
  LY.closeHF = () => { const st = LY.hfState; if (!st) return; try { st.save && st.save(); } catch (e) { /* ignore */ } st.box.remove(); st.lab.remove(); LY.hfState = null; DP.banner('hf', null); const host = pageEl() && pageEl().querySelector('.dp-pages'); if (host) host.classList.remove('hf-edit'); };
  LY.editHeader = (which) => { if (!isPL()) LY.setView('print'); setTimeout(() => { const s = getSelection(); let p = pages[0]; if (s.rangeCount && pages.length) { const t = s.getRangeAt(0).getBoundingClientRect().top - ed().getBoundingClientRect().top; p = pages.find((x) => t >= x.top && t < x.top + x.h + GAP) || p; } if (p) LY.editHF(p, which); }, 60); };
  LY.numberFormat = async (sid) => {
    sid = sid || LY.sectionOf(getSelection().anchorNode);
    const cur = Object.assign({}, LY.sections()); const s = cur[sid] || {};
    const r = await DP.form('Page number format', [{ name: 'fmt', label: 'Number format', type: 'select', value: s.numFmt || '1', options: [{ value: '1', label: '1, 2, 3' }, { value: '-1-', label: '- 1 -, - 2 -' }, { value: '01', label: '01, 02, 03' }, { value: 'i', label: 'i, ii, iii' }, { value: 'I', label: 'I, II, III' }, { value: 'a', label: 'a, b, c' }, { value: 'A', label: 'A, B, C' }] }, { name: 'start', label: 'Start at (empty to continue from the previous section)', type: 'number', value: s.numStart == null ? '' : s.numStart }]);
    if (!r) return; cur[sid] = Object.assign({}, s, { numFmt: r.fmt, numStart: r.start == null ? null : r.start }); DP.patch({ sections: cur }, 'Page numbers'); LY.run();
  };
  /* quick page numbers: top or bottom, left, centre or right */
  LY.pageNumbers = (pos, align, fmtOf) => {
    const sid = 'main'; const cur = Object.assign({}, LY.sections()); const s = Object.assign({}, cur[sid] || {});
    const which = pos === 'top' ? 'h' : 'f';
    const inner = fmtOf === 'of' ? 'Page <span data-field="PAGE">1</span> of <span data-field="NUMPAGES">1</span>' : '<span data-field="PAGE">1</span>';
    s[which] = Object.assign({}, s[which] || {}); ['odd', 'even', 'first'].forEach((k) => { if (k === 'first' && !s.diffFirst) return; if (k === 'even' && !s.diffOdd) return; s[which][k] = '<p style="text-align:' + align + '">' + inner + '</p>'; s[which]['_set_' + k] = true; });
    cur[sid] = s; DP.patch({ sections: cur }, 'Page numbers'); if (!isPL()) LY.setView('print'); else LY.run();
  };
  LY.removeHF = () => { DP.patch({ sections: Object.fromEntries(Object.entries(LY.sections()).map(([k, v]) => [k, Object.assign({}, v, { h: {}, f: {} })])) }, 'Remove headers and footers'); const l = layoutOf(DP.doc()); if (l.header || l.footer || l.pageNums) K.db.update('docs', DP.id(), { layout: Object.assign({}, l, { header: undefined, footer: undefined, pageNums: undefined }) }, { silent: true }); LY.run(); };

  /* ---------- page setup (per section) ---------- */
  LY.pageSetup = async (focus) => {
    ensureSids();
    const sid = LY.sectionOf(getSelection().anchorNode);
    const d = DP.doc(); const s = LY.secSettings(sid, order, d);
    const dm = LY.dims(s);
    const toMm = (px) => Math.round(px / MM * 10) / 10;
    const sizes = Object.keys(SIZES).map((k) => ({ value: k, label: k.replace('_', ' ') + ' (' + SIZES[k][0] + ' × ' + SIZES[k][1] + ' mm)' })).concat([{ value: 'custom', label: 'Custom size' }]);
    const r = await DP.form('Page setup' + (order.length > 1 ? ' – section ' + (order.indexOf(sid) + 1) + ' of ' + order.length : ''), [
      { name: 'size', label: 'Paper size', type: 'select', value: s.custom ? 'custom' : s.size, options: sizes },
      { name: 'orient', label: 'Orientation', type: 'select', value: s.orient, options: [{ value: 'portrait', label: 'Portrait' }, { value: 'landscape', label: 'Landscape' }] },
      { name: 'cw', label: 'Custom width (mm)', type: 'number', value: s.custom ? s.custom[0] : '' },
      { name: 'ch', label: 'Custom height (mm)', type: 'number', value: s.custom ? s.custom[1] : '' },
      { name: 'mt', label: 'Top margin (mm)', type: 'number', value: toMm(s.margins[0]) },
      { name: 'mb', label: 'Bottom margin (mm)', type: 'number', value: toMm(s.margins[2]) },
      { name: 'ml', label: 'Left / inside margin (mm)', type: 'number', value: toMm(s.margins[3]) },
      { name: 'mr', label: 'Right / outside margin (mm)', type: 'number', value: toMm(s.margins[1]) },
      { name: 'gut', label: 'Gutter (mm)', type: 'number', value: toMm(s.gutter || 0) },
      { name: 'hdr', label: 'Header from edge (mm)', type: 'number', value: toMm(dm.hdr) },
      { name: 'ftr', label: 'Footer from edge (mm)', type: 'number', value: toMm(dm.ftr) },
      { name: 'apply', label: 'Apply to', type: 'select', value: order.length > 1 ? 'section' : 'whole', options: [{ value: 'whole', label: 'Whole document' }].concat(order.length > 1 ? [{ value: 'section', label: 'This section' }] : []).concat([{ value: 'forward', label: 'This point forward (adds a section break)' }]) },
    ], 'Apply');
    void focus;
    if (!r) return;
    const margins = [r.mt, r.mr, r.mb, r.ml].map((v) => Math.max(0, (+v || 0) * MM));
    const patch = { size: r.size === 'custom' ? s.size : r.size, orient: r.orient, margins, gutter: (+r.gut || 0) * MM, custom: r.size === 'custom' && r.cw && r.ch ? [+r.cw, +r.ch] : null };
    const hf = { hdr: (+r.hdr || 0) * MM, ftr: (+r.ftr || 0) * MM };
    const cur = Object.assign({}, LY.sections());
    if (r.apply === 'whole') {
      const l = Object.assign({}, layoutOf(d), { size: patch.size, orient: patch.orient, margins, gutter: patch.gutter, customSize: patch.custom });
      Object.keys(cur).forEach((k) => { if (k !== 'main') { ['size', 'orient', 'margins', 'gutter', 'custom'].forEach((x) => delete cur[k][x]); } });
      cur.main = Object.assign({}, cur.main || {}, hf);
      K.db.update('docs', d.id, { layout: l, sections: cur }, { silent: true, label: 'Page setup' });
    } else if (r.apply === 'section') {
      if (sid === 'main') { const l = Object.assign({}, layoutOf(d), { size: patch.size, orient: patch.orient, margins, gutter: patch.gutter, customSize: patch.custom }); cur.main = Object.assign({}, cur.main || {}, hf); K.db.update('docs', d.id, { layout: l, sections: cur }, { silent: true, label: 'Page setup' }); }
      else { cur[sid] = Object.assign({}, cur[sid] || {}, patch, hf); DP.patch({ sections: cur }, 'Page setup'); }
    } else {
      const nid = LY.insertSectionBreak(true);
      cur[nid] = Object.assign({}, patch, hf); DP.patch({ sections: cur }, 'Page setup');
    }
    if (W && W.apply) W.apply(); else LY.apply();
  };
  LY.insertSectionBreak = (nextPage = true) => {
    DP.restore();
    const e = ed(); const s = getSelection(); let top = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
    while (top && top.parentElement !== e) top = top.parentElement;
    const sid = 's' + Math.random().toString(36).slice(2, 8);
    const hr = document.createElement('hr'); hr.className = nextPage ? 'docw-sb' : 'docw-sbc'; hr.dataset.sid = sid; hr.dataset.label = nextPage ? 'Section break (next page)' : 'Section break (continuous)';
    hr.setAttribute('style', nextPage ? 'break-after:page;page-break-after:always;border:0;border-top:3px double #7a86a6;margin:2em 0' : 'border:0;border-top:3px double #9aa5c0;margin:1.2em 0');
    if (top) e.insertBefore(hr, top); else { e.appendChild(hr); const p = document.createElement('p'); p.innerHTML = '<br>'; e.appendChild(p); }
    DP.fire(); return sid;
  };

  /* ---------- status bar: page x of y ---------- */
  DP.status(5, () => {
    const v = LY.view();
    const el = U.h('<span class="dp-pgstat"></span>');
    if (v === 'print' && pages.length) {
      const s = getSelection(); let cur = 1;
      if (s.rangeCount && ed() && ed().contains(s.anchorNode)) { const r = s.getRangeAt(0).getBoundingClientRect(); const t = r.top - ed().getBoundingClientRect().top; const p = pages.find((x) => t >= x.top && t < x.top + x.h + GAP); if (p) cur = p.i + 1; }
      el.textContent = 'Page ' + cur + ' of ' + pages.length + (order.length > 1 ? ' · Section ' + (order.indexOf(LY.sectionOf(s.anchorNode)) + 1) : '');
    } else el.textContent = { web: 'Web Layout', draft: 'Draft' }[v] || '';
    const sel = U.h('<select class="dp-viewsel" title="View" style="font:inherit;border:0;background:transparent;color:inherit"><option value="print">Print Layout</option><option value="web">Web Layout</option><option value="draft">Draft</option></select>');
    sel.value = v; sel.onchange = () => LY.setView(sel.value);
    const wrap = U.h('<span style="display:inline-flex;gap:8px;align-items:center"></span>'); wrap.append(el, sel); return wrap;
  });
  document.addEventListener('selectionchange', U.debounce(() => { if (isPL()) { const st = document.querySelector('.view-docs .dp-pgstat'); if (st) DP.drawStatus(); } }, 300));

  /* ---------- printing ---------- */
  const parseRange = (txt, max) => { const out = []; String(txt || '').split(/[,;\s]+/).filter(Boolean).forEach((part) => { const m = part.match(/^(\d+)(?:-(\d*))?$/); if (!m) return; const a = +m[1], b = m[2] === undefined ? a : m[2] === '' ? max : +m[2]; for (let i = Math.max(1, a); i <= Math.min(max, b); i++) out.push(i); }); return out; };
  LY.parseRange = parseRange;
  /* build a printable copy of the given pages (0-based indices) */
  LY.pageNode = (p, opts = {}) => {
    const e = ed();
    const box = document.createElement('div'); box.className = 'pp'; box.style.cssText = 'width:' + p.w + 'px;height:' + p.h + 'px;';
    const host = pageEl().querySelector('.dp-pages'); const pe = host && host.children[p.i];
    if (pe) { const c = pe.cloneNode(true); c.style.left = '0'; c.style.top = '0'; c.style.boxShadow = 'none'; box.appendChild(c); }
    const eRect = e.getBoundingClientRect();
    const layer = document.createElement('div'); layer.className = e.className.replace(/\btc-\w+\b/g, '') + ' ' + (opts.markup === 'final' ? 'tc-none' : opts.markup === 'orig' ? 'tc-orig' : 'tc-all');
    layer.setAttribute('data-wl', '1'); layer.setAttribute('style', e.getAttribute('style') || '');
    layer.style.position = 'absolute'; layer.style.left = (-p.left) + 'px'; layer.style.top = '0'; layer.style.width = e.style.width; layer.style.minHeight = '0'; layer.style.padding = '0';
    /* copy only the blocks that show on this page, placed where they are on screen */
    const pageTop = p.top, pageBot = p.top + p.h;
    const walkUnits = (parent) => Array.from(parent.children);
    walkUnits(e).forEach((u) => {
      if (u.matches('.docw-footnotes,[data-dpt]:not(.dp-gap)')) return;
      const r = u.getBoundingClientRect(); const t = r.top - eRect.top, b = r.bottom - eRect.top;
      const cs = getComputedStyle(u);
      const mt = parseFloat(cs.marginTop) || 0, mb = parseFloat(cs.marginBottom) || 0;
      if (b < pageTop || t > pageBot) return;
      if (cs.display === 'none') return;
      const c = u.cloneNode(true);
      c.style.position = 'absolute'; c.style.left = (r.left - eRect.left) + 'px'; c.style.top = (t - pageTop) + 'px'; c.style.width = r.width + 'px'; c.style.margin = '0'; c.style.boxSizing = 'border-box';
      void mt; void mb;
      layer.appendChild(c);
    });
    box.appendChild(layer);
    return box;
  };
  LY.print = async (opts = {}) => {
    if (!isPL()) { LY.setView('print'); await new Promise((r) => setTimeout(r, 120)); } else LY.run();
    const all = pages.slice();
    let list = opts.range ? parseRange(opts.range, all.length).map((n) => all[n - 1]) : all.slice();
    if (opts.which === 'current') { const s = getSelection(); const t = s.rangeCount ? s.getRangeAt(0).getBoundingClientRect().top - ed().getBoundingClientRect().top : 0; list = [all.find((x) => t >= x.top && t < x.top + x.h + GAP) || all[0]]; }
    if (opts.parity === 'odd') list = list.filter((p) => (p.i + 1) % 2 === 1); else if (opts.parity === 'even') list = list.filter((p) => (p.i + 1) % 2 === 0);
    if (opts.reverse) list = list.reverse();
    if (!list.length) return UI.toast('No pages to print');
    const root = document.getElementById('dp-print-root') || (() => { const r = document.createElement('div'); r.id = 'dp-print-root'; document.body.appendChild(r); return r; })();
    root.innerHTML = '';
    const pagesCss = [];
    const sheet = (w, h, name) => { const s = document.createElement('div'); s.className = 'ps'; s.style.width = w + 'px'; s.style.height = h + 'px'; s.style.page = name; return s; };
    const per = opts.booklet ? 2 : +(opts.perSheet || 1);
    if (per === 1) {
      list.forEach((p) => { const nm = 'dp' + Math.round(p.w) + 'x' + Math.round(p.h); if (!pagesCss.some((x) => x.n === nm)) pagesCss.push({ n: nm, w: p.w, h: p.h }); const s = sheet(p.w, p.h, nm); s.appendChild(LY.pageNode(p, opts)); root.appendChild(s); });
    } else {
      const ref = list[0];
      /* booklet: page order for folding, sheet is the page size turned sideways */
      let seq = list.slice();
      if (opts.booklet) { const n = Math.ceil(seq.length / 4) * 4; while (seq.length < n) seq.push(null); const o = []; for (let i = 0; i < n / 2; i += 2) { o.push(seq[n - 1 - i], seq[i]); o.push(seq[i + 1], seq[n - 2 - i]); } seq = o; }
      const cols = per === 2 ? 2 : 2, rows = per === 2 ? 1 : 2;
      const sw = per === 2 ? ref.h : ref.w, sh = per === 2 ? ref.w : ref.h;
      const scale = Math.min(sw / cols / ref.w, sh / rows / ref.h);
      const nm = 'dpn' + Math.round(sw) + 'x' + Math.round(sh); pagesCss.push({ n: nm, w: sw, h: sh });
      let sides = [];
      for (let i = 0; i < seq.length; i += cols * rows) sides.push(seq.slice(i, i + cols * rows));
      if (opts.booklet && opts.booklet === 'fronts') sides = sides.filter((_, i) => i % 2 === 0); else if (opts.booklet === 'backs') sides = sides.filter((_, i) => i % 2 === 1);
      sides.forEach((grp) => { const s = sheet(sw, sh, nm); grp.forEach((p, k) => { if (!p) return; const n = LY.pageNode(p, opts); const cx = k % cols, cy = Math.floor(k / cols); const cellW = sw / cols, cellH = sh / rows; n.style.transformOrigin = '0 0'; n.style.transform = 'scale(' + scale + ')'; n.style.left = (cx * cellW + (cellW - ref.w * scale) / 2) + 'px'; n.style.top = (cy * cellH + (cellH - ref.h * scale) / 2) + 'px'; if (opts.lines && opts.booklet) n.style.outline = '1px dashed #ccc'; s.appendChild(n); }); root.appendChild(s); });
    }
    const css = pagesCss.map((x) => '@page ' + x.n + ' { size: ' + (x.w / MM).toFixed(1) + 'mm ' + (x.h / MM).toFixed(1) + 'mm; margin: 0; }').join('\n') + '\n@media print { #dp-print-root .ps { box-shadow: none; } }';
    DP.css('dp-print-pages', css);
    if (opts.preview) return root;
    document.body.classList.add('dp-printing');
    const done = () => { document.body.classList.remove('dp-printing'); root.innerHTML = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    try { window.print(); } finally { setTimeout(done, 500); }
    return root;
  };
  LY.printDialog = async () => {
    if (!isPL()) { LY.setView('print'); await new Promise((r) => setTimeout(r, 150)); }
    const n = pages.length;
    const r = await DP.form('Print (' + n + ' page' + (n === 1 ? '' : 's') + ')', [
      { name: 'which', label: 'Pages', type: 'select', value: 'all', options: [{ value: 'all', label: 'All pages' }, { value: 'current', label: 'Current page' }, { value: 'range', label: 'Custom range (below)' }] },
      { name: 'range', label: 'Pages to print, e.g. 1-3, 5, 8-', type: 'text', value: '' },
      { name: 'parity', label: 'Only', type: 'select', value: 'all', options: [{ value: 'all', label: 'All pages in range' }, { value: 'odd', label: 'Odd pages' }, { value: 'even', label: 'Even pages' }] },
      { name: 'sides', label: 'Sides', type: 'select', value: 'one', options: [{ value: 'one', label: 'Print one sided' }, { value: 'manual', label: 'Manually print on both sides (turn the stack over when asked)' }, { value: 'printer', label: 'Both sides (if the printer can, set it in the next dialog)' }] },
      { name: 'layout', label: 'Layout', type: 'select', value: '1', options: [{ value: '1', label: '1 page per sheet' }, { value: '2', label: '2 pages per sheet' }, { value: '4', label: '4 pages per sheet' }, { value: 'booklet', label: 'Booklet (fold in half, staple in the middle)' }] },
      { name: 'markup', label: 'Tracked changes', type: 'select', value: 'final', options: [{ value: 'final', label: 'Print the document without markup' }, { value: 'all', label: 'Print with markup' }, { value: 'orig', label: 'Print the original' }] },
      { name: 'reverse', label: 'Print pages in reverse order', type: 'checkbox', value: false },
    ], 'Print');
    if (!r) return;
    const base = { range: r.which === 'range' ? r.range : null, which: r.which, parity: r.parity, markup: r.markup, reverse: r.reverse, perSheet: r.layout === 'booklet' ? 2 : +r.layout };
    if (r.layout === 'booklet') {
      if (r.sides === 'manual') { await LY.print(Object.assign({}, base, { booklet: 'fronts' })); if (await UI.confirm('Take the printed sheets, turn the stack over (flip on the short edge) and put it back in the printer. Then press Print to print the other sides.', { title: 'Print the other side', ok: 'Print' })) await LY.print(Object.assign({}, base, { booklet: 'backs' })); }
      else await LY.print(Object.assign({}, base, { booklet: 'all' }));
      return;
    }
    if (r.sides === 'manual') { await LY.print(Object.assign({}, base, { parity: 'odd' })); if (await UI.confirm('Turn the printed pages over and put them back in the printer. Then press Print to print the even pages.', { title: 'Print the other side', ok: 'Print' })) await LY.print(Object.assign({}, base, { parity: 'even', reverse: !base.reverse })); return; }
    await LY.print(base);
  };

  /* ---------- Split window and Side by side ---------- */
  LY.split = () => {
    const body = document.querySelector('.view-docs .doc-body'); if (!body) return;
    const wrap = body.querySelector('.doc-wrap');
    let sp = body.parentElement.querySelector('.dp-split');
    if (sp) { sp.remove(); wrap.style.flex = ''; body.style.flexDirection = ''; return UI.toast('Split removed'); }
    sp = U.h('<div class="dp-split"><div class="dp-mirror doc-editor rich" data-wl="1"></div></div>');
    const mir = sp.firstChild;
    const sync = () => { const c = ed().cloneNode(true); c.querySelectorAll('[data-dpt]').forEach((x) => x.remove()); mir.innerHTML = c.innerHTML; mir.setAttribute('style', (ed().getAttribute('style') || '').replace(/width:[^;]+;?|padding[^;]+;?|min-height[^;]+;?/g, '')); };
    sync();
    body.style.flexDirection = 'column'; wrap.style.flex = '1 1 55%'; sp.style.flex = '1 1 45%';
    body.appendChild(sp);
    const upd = U.debounce(sync, 300); ed().addEventListener('input', upd);
    mir.addEventListener('dblclick', (ev) => { const blocks = Array.from(mir.querySelectorAll(DP.BLOCK)); const t = ev.target.closest(DP.BLOCK); const i = blocks.indexOf(t); const real = Array.from(ed().querySelectorAll(DP.BLOCK))[i]; if (real) { real.scrollIntoView({ block: 'center' }); const r = document.createRange(); r.selectNodeContents(real); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); ed().focus(); } });
    UI.toast('Split: the lower pane shows another part of the document. Double-click there to jump to it.');
  };
  LY.sideBySide = async () => {
    const body = document.querySelector('.view-docs .doc-body'); if (!body) return;
    const old = body.querySelector('.dp-sbs'); if (old) { old.remove(); return; }
    const others = K.db.all('docs').filter((x) => x.id !== DP.id() && !x.trashed);
    if (!others.length) return UI.toast('There is no other document to view');
    const r = await DP.form('View side by side', [{ name: 'id', label: 'Compare with', type: 'select', value: others[0].id, options: others.slice(0, 300).map((x) => ({ value: x.id, label: x.title || 'Untitled' })) }, { name: 'sync', label: 'Synchronous scrolling', type: 'checkbox', value: true }], 'View');
    if (!r) return;
    const other = K.db.get('docs', r.id);
    const html = DP.htmlOf ? DP.htmlOf(other) : other.html;
    const pane = U.h('<div class="dp-sbs"><div class="dp-sbs-head"><b>' + esc(other.title || 'Untitled') + '</b><label><input type="checkbox"' + (r.sync ? ' checked' : '') + '> Synchronous scrolling</label><span style="flex:1"></span><button class="btn sm">Open</button><button class="btn sm">Close</button></div><div class="dp-mirror doc-editor rich"></div></div>');
    pane.querySelector('.dp-mirror').innerHTML = U.sanitizeHtml(html || '');
    const [chk] = pane.querySelectorAll('input'); const [openB, closeB] = pane.querySelectorAll('.dp-sbs-head button');
    openB.onclick = () => { location.hash = '#/docs/' + other.id; }; closeB.onclick = () => pane.remove();
    body.appendChild(pane);
    const wrap = body.querySelector('.doc-wrap'); let lock = false;
    const link = (a, b) => a.addEventListener('scroll', () => { if (!chk.checked || lock) return; lock = true; const f = a.scrollTop / Math.max(1, a.scrollHeight - a.clientHeight); b.scrollTop = f * (b.scrollHeight - b.clientHeight); requestAnimationFrame(() => { lock = false; }); });
    link(wrap, pane); link(pane, wrap);
  };

  /* ---------- registrations ---------- */
  DP.cat('layout2', 'Pages, sections and printing', 'expand');
  DP.feature('layout2', 'Print Layout (real pages)', 'docs', () => LY.setView('print'));
  DP.feature('layout2', 'Web Layout', 'globe', () => LY.setView('web'));
  DP.feature('layout2', 'Draft view', 'list', () => LY.setView('draft'));
  DP.feature('layout2', 'Split window', 'columns', () => LY.split());
  DP.feature('layout2', 'View side by side…', 'columns', () => LY.sideBySide());
  DP.feature('layout2', 'Page setup (this section)…', 'settings', () => LY.pageSetup());
  DP.feature('layout2', 'Insert section break (next page)', 'down', () => { LY.insertSectionBreak(true); LY.run(); });
  DP.feature('layout2', 'Insert section break (continuous)', 'minus', () => { LY.insertSectionBreak(false); LY.run(); });
  DP.feature('layout2', 'Edit header', 'edit', () => LY.editHeader('h'));
  DP.feature('layout2', 'Edit footer', 'edit', () => LY.editHeader('f'));
  DP.feature('layout2', 'Page numbers: bottom centre', 'hash', () => LY.pageNumbers('bottom', 'center'));
  DP.feature('layout2', 'Page numbers: bottom right', 'hash', () => LY.pageNumbers('bottom', 'right'));
  DP.feature('layout2', 'Page numbers: top right', 'hash', () => LY.pageNumbers('top', 'right'));
  DP.feature('layout2', 'Page numbers: “Page X of Y” at the bottom', 'hash', () => LY.pageNumbers('bottom', 'center', 'of'));
  DP.feature('layout2', 'Page number format…', 'hash', () => LY.numberFormat());
  DP.feature('layout2', 'Remove headers and footers', 'eraser', () => LY.removeHF());
  DP.feature('layout2', 'Print…', 'print', () => LY.printDialog());
  DP.feature('layout2', 'Print as a booklet', 'print', () => LY.print({ perSheet: 2, booklet: 'all', markup: 'final' }));
  DP.key('ctrl+p', () => LY.printDialog());
})();

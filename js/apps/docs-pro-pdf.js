/* GSD Docs Pro: PDF, XPS and OpenDocument export.
   PDF is made from the laid-out pages exactly as they show on screen: every piece of text is placed where the browser put
   it, in its own font. Fonts embedded in the document, and installed fonts where the browser lets us read them, go into
   the PDF as real fonts (selectable, searchable, sharp at any zoom). Any other font, and scripts that need shaping
   (Arabic, Hebrew, Indic and others), are drawn as high-resolution glyph images that still carry the text for search and
   copy. Links, bookmarks from headings and document properties are kept.
   XPS pages are high-resolution page images. ODT is a full OpenDocument text file with styles, lists, tables, pictures,
   notes, comments, equations (MathML), page size and headers and footers. */
(function () {
  'use strict';
  const DP = K.dp, U = K.util, UI = K.ui, esc = U.esc;
  const PX = (DP.pdfx = {});
  const DX = () => DP.docx;
  const PT = 0.75; /* pt per CSS px */

  /* ======================================================================
     CAPTURE: the laid-out pages as a list of things to draw
     ====================================================================== */
  const rgba = (c) => { const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/.exec(c || ''); if (!m) return null; const a = m[4] === undefined ? 1 : +m[4]; if (a <= 0.01) return null; return [+m[1] / 255, +m[2] / 255, +m[3] / 255, a]; };
  const COMPLEX = /[֐-ࣿऀ-෿฀-໿ༀ-࿿က-႟ក-៿᠀-᢯יִ-﷿ﹰ-﻿]/;
  const EMOJI = /\p{Extended_Pictographic}/u;
  const fontKeyOf = (cs) => cs.fontStyle + '|' + cs.fontWeight + '|' + cs.fontFamily;
  PX.pagesRoot = async (opts = {}) => {
    const LY = DP.layout; if (!LY) throw new Error('Page layout is not available');
    const before = LY.view(); if (before !== 'print') { LY.setView('print'); await new Promise((r) => setTimeout(r, 200)); }
    const root = await LY.print({ preview: true, markup: opts.markup || 'final', range: opts.range });
    root.style.cssText = 'display:block;position:fixed;left:-30000px;top:0;z-index:-1;pointer-events:none';
    await (document.fonts && document.fonts.ready);
    await Promise.all(Array.from(root.querySelectorAll('img')).map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))));
    return { root, restore: () => { root.style.cssText = ''; root.innerHTML = ''; if (before !== 'print') LY.setView(before); } };
  };
  PX.capture = (root) => {
    const pages = [];
    root.querySelectorAll(':scope > .ps').forEach((sheet) => {
      const sr = sheet.getBoundingClientRect(); const items = []; const anchors = [];
      const rel = (r) => ({ x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height });
      const inside = (r) => r.right > sr.left && r.left < sr.right && r.bottom > sr.top && r.top < sr.bottom && r.width >= 0;
      const walk = (el) => {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return;
        if (el.classList.contains('wm')) { const c = rgba(cs.color); const m = /matrix\(([-\d.e]+),\s*([-\d.e]+)/.exec(cs.transform || ''); const r = rel(el.getBoundingClientRect()); items.push({ k: 'wm', text: el.textContent, cx: r.x + r.w / 2, cy: r.y + r.h / 2, angle: m ? Math.atan2(+m[2], +m[1]) : 0, size: parseFloat(cs.fontSize), cs: { fontStyle: cs.fontStyle, fontWeight: cs.fontWeight, fontFamily: cs.fontFamily }, color: c || [0.75, 0.75, 0.75, 0.3] }); return; }
        const rects = Array.from(el.getClientRects()).filter(inside);
        const bg = rgba(cs.backgroundColor);
        if (bg && rects.length && el !== sheet) rects.forEach((r) => items.push({ k: 'rect', ...rel(r), color: bg }));
        const sides = [['Top', 0], ['Right', 1], ['Bottom', 2], ['Left', 3]];
        if (rects.length && cs.display !== 'inline') {
          const r = rel(el.getBoundingClientRect());
          sides.forEach(([s]) => { const w = parseFloat(cs['border' + s + 'Width']); const st = cs['border' + s + 'Style']; const c = rgba(cs['border' + s + 'Color']); if (!w || !c || st === 'none' || st === 'hidden') return; const dash = st === 'dashed' ? [w * 3, w * 2] : st === 'dotted' ? [w, w] : null; const L = s === 'Top' ? { x1: r.x, y1: r.y + w / 2, x2: r.x + r.w, y2: r.y + w / 2 } : s === 'Bottom' ? { x1: r.x, y1: r.y + r.h - w / 2, x2: r.x + r.w, y2: r.y + r.h - w / 2 } : s === 'Left' ? { x1: r.x + w / 2, y1: r.y, x2: r.x + w / 2, y2: r.y + r.h } : { x1: r.x + r.w - w / 2, y1: r.y, x2: r.x + r.w - w / 2, y2: r.y + r.h }; items.push(Object.assign({ k: 'line', w: st === 'double' ? Math.max(1, w / 3) : w, color: c, dash }, L)); if (st === 'double') { const o = (w * 2) / 3; const L2 = Object.assign({}, L); if (s === 'Top' || s === 'Bottom') { L2.y1 += s === 'Top' ? o : -o; L2.y2 = L2.y1; } else { L2.x1 += s === 'Left' ? o : -o; L2.x2 = L2.x1; } items.push(Object.assign({ k: 'line', w: Math.max(1, w / 3), color: c }, L2)); } });
          if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth)) { const ow = parseFloat(cs.outlineWidth), off = parseFloat(cs.outlineOffset) || 0, c = rgba(cs.outlineColor); if (c) { const x = r.x - off - ow / 2, y = r.y - off - ow / 2, w = r.w + 2 * off + ow, h = r.h + 2 * off + ow; items.push({ k: 'line', x1: x, y1: y, x2: x + w, y2: y, w: ow, color: c }, { k: 'line', x1: x + w, y1: y, x2: x + w, y2: y + h, w: ow, color: c }, { k: 'line', x1: x, y1: y + h, x2: x + w, y2: y + h, w: ow, color: c }, { k: 'line', x1: x, y1: y, x2: x, y2: y + h, w: ow, color: c }); } }
        }
        if (el.tagName === 'IMG' || el.tagName === 'CANVAS' || el.tagName === 'VIDEO') { const r = el.getBoundingClientRect(); if (inside(r) && r.width > 0) items.push({ k: 'img', ...rel(r), el, op: +cs.opacity }); return; }
        if (el.tagName === 'HR' && !rects.length) return;
        if (el.tagName === 'A' && el.getAttribute('href')) rects.forEach((r) => anchors.push({ ...rel(r), href: el.getAttribute('href') }));
        if (el.id) { const r = el.getBoundingClientRect(); if (inside(r)) anchors.push({ ...rel(r), id: el.id, target: true }); }
        if (/^H[1-6]$/.test(el.tagName) && rects.length) { const r = rel(el.getBoundingClientRect()); anchors.push({ ...r, heading: +el.tagName[1], text: el.textContent.trim() }); }
        for (const c of Array.from(el.childNodes)) { if (c.nodeType === 1) walk(c); else if (c.nodeType === 3 && c.data.trim()) text(c, cs); }
      };
      const text = (tn, cs) => {
        const color = rgba(cs.color); if (!color) return;
        const size = parseFloat(cs.fontSize); const ls = parseFloat(cs.letterSpacing) || 0;
        const tt = cs.textTransform; const font = { fontStyle: cs.fontStyle, fontWeight: cs.fontWeight, fontFamily: cs.fontFamily, key: fontKeyOf(cs) };
        const deco = cs.textDecorationLine || ''; const dcol = rgba(cs.textDecorationColor) || color;
        const s = tn.data; const re = /\S+/g; let m; const rg = document.createRange();
        const tx = (w) => (tt === 'uppercase' ? w.toUpperCase() : tt === 'lowercase' ? w.toLowerCase() : tt === 'capitalize' ? w.replace(/^\p{L}/u, (c) => c.toUpperCase()) : w);
        const pushRun = (str, r) => { if (!inside(r)) return; const rr = rel(r); items.push({ k: 'text', text: tx(str), x: rr.x, top: rr.y, h: rr.h, w: rr.w, size, font, color, ls }); if (/underline|line-through|overline/.test(deco)) { const th = Math.max(0.6, size / 16); if (/underline/.test(deco)) items.push({ k: 'line', x1: rr.x, y1: rr.y + rr.h * 0.86, x2: rr.x + rr.w, y2: rr.y + rr.h * 0.86, w: th, color: dcol }); if (/line-through/.test(deco)) items.push({ k: 'line', x1: rr.x, y1: rr.y + rr.h * 0.55, x2: rr.x + rr.w, y2: rr.y + rr.h * 0.55, w: th, color: dcol }); if (/overline/.test(deco)) items.push({ k: 'line', x1: rr.x, y1: rr.y + 1, x2: rr.x + rr.w, y2: rr.y + 1, w: th, color: dcol }); } };
        while ((m = re.exec(s))) {
          const a = m.index, b = a + m[0].length;
          rg.setStart(tn, a); rg.setEnd(tn, b); const rs = Array.from(rg.getClientRects()).filter((r) => r.width > 0 || r.height > 0);
          if (!rs.length) continue;
          if (rs.length === 1 && !ls) { pushRun(m[0], rs[0]); continue; }
          if (COMPLEX.test(m[0])) { rs.forEach((r) => pushRun(m[0], r)); continue; }
          /* a word split over lines, or spaced letters: place each character */
          let i = a; for (const ch of Array.from(m[0])) { const n = ch.length; rg.setStart(tn, i); rg.setEnd(tn, i + n); const r = rg.getClientRects()[0]; if (r) pushRun(ch, r); i += n; }
        }
      };
      walk(sheet);
      pages.push({ w: sr.width, h: sr.height, items, anchors });
    });
    return pages;
  };

  /* ======================================================================
     FONTS: OpenType parsing, WOFF unpacking
     ====================================================================== */
  const OT = (PX.ot = {});
  OT.woff = async (u8) => {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    if (dv.getUint32(0) !== 0x774f4646) return u8; /* not WOFF 1 */
    const flavor = dv.getUint32(4), n = dv.getUint16(12);
    const tabs = []; for (let i = 0; i < n; i++) { const o = 44 + i * 20; tabs.push({ tag: dv.getUint32(o), off: dv.getUint32(o + 4), comp: dv.getUint32(o + 8), len: dv.getUint32(o + 12), sum: dv.getUint32(o + 16) }); }
    const datas = []; for (const t of tabs) { const raw = u8.subarray(t.off, t.off + t.comp); datas.push(t.comp < t.len ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()) : raw); }
    let size = 12 + 16 * n; const offs = datas.map((d) => { const o = size; size += (d.length + 3) & ~3; return o; });
    const out = new Uint8Array(size); const ov = new DataView(out.buffer);
    ov.setUint32(0, flavor); ov.setUint16(4, n); let es = 0; while ((1 << (es + 1)) <= n) es++; ov.setUint16(6, (1 << es) * 16); ov.setUint16(8, es); ov.setUint16(10, n * 16 - (1 << es) * 16);
    tabs.forEach((t, i) => { const o = 12 + i * 16; ov.setUint32(o, t.tag); ov.setUint32(o + 4, t.sum); ov.setUint32(o + 8, offs[i]); ov.setUint32(o + 12, datas[i].length); out.set(datas[i], offs[i]); });
    return out;
  };
  OT.parse = (u8) => {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    const ver = dv.getUint32(0); if (ver === 0x74746366) return null; /* collections are not embedded */
    const n = dv.getUint16(4); const T = {};
    for (let i = 0; i < n; i++) { const o = 12 + i * 16; const tag = String.fromCharCode(u8[o], u8[o + 1], u8[o + 2], u8[o + 3]); T[tag] = { off: dv.getUint32(o + 8), len: dv.getUint32(o + 12) }; }
    if (!T.cmap || !T.head || !T.hhea || !T.hmtx || !T.maxp) return null;
    const head = T.head.off; const upem = dv.getUint16(head + 18); const bbox = [dv.getInt16(head + 36), dv.getInt16(head + 38), dv.getInt16(head + 40), dv.getInt16(head + 42)];
    const hh = T.hhea.off; const asc = dv.getInt16(hh + 4), desc = dv.getInt16(hh + 6), nhm = dv.getUint16(hh + 34);
    const numGlyphs = dv.getUint16(T.maxp.off + 4);
    const adv = (g) => dv.getUint16(T.hmtx.off + 4 * Math.min(g, nhm - 1));
    let cap = asc * 0.7; if (T['OS/2'] && T['OS/2'].len >= 90) cap = dv.getInt16(T['OS/2'].off + 88) || cap;
    let italic = 0; if (T.post) italic = dv.getInt32(T.post.off + 4) / 65536;
    /* cmap: prefer format 12 (full Unicode), then 4 */
    const cm = T.cmap.off; const nt = dv.getUint16(cm + 2); let f12 = null, f4 = null;
    for (let i = 0; i < nt; i++) { const pid = dv.getUint16(cm + 4 + i * 8), eid = dv.getUint16(cm + 6 + i * 8), off = cm + dv.getUint32(cm + 8 + i * 8); const fmt = dv.getUint16(off); if (fmt === 12 && (pid === 3 && eid === 10 || pid === 0)) f12 = off; else if (fmt === 4 && (pid === 3 && (eid === 1 || eid === 0) || pid === 0)) f4 = f4 || off; }
    const map = new Map();
    if (f12) { const ng = dv.getUint32(f12 + 12); for (let i = 0; i < ng; i++) { const o = f12 + 16 + i * 12; const s = dv.getUint32(o), e = dv.getUint32(o + 4), g = dv.getUint32(o + 8); if (e - s > 70000) continue; for (let c = s; c <= e; c++) map.set(c, g + c - s); } }
    else if (f4) { const segX2 = dv.getUint16(f4 + 6); const ends = f4 + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2; for (let i = 0; i < segX2 / 2; i++) { const e = dv.getUint16(ends + i * 2), s = dv.getUint16(starts + i * 2), d = dv.getInt16(deltas + i * 2), ro = dv.getUint16(ranges + i * 2); if (s === 0xffff) break; for (let c = s; c <= e; c++) { let g; if (!ro) g = (c + d) & 0xffff; else { const gi = ranges + i * 2 + ro + (c - s) * 2; g = dv.getUint16(gi); if (g) g = (g + d) & 0xffff; } if (g) map.set(c, g); } } }
    let psName = 'Font'; if (T.name) { const nb = T.name.off; const count = dv.getUint16(nb + 2), so = nb + dv.getUint16(nb + 4); for (let k = 0; k < count; k++) { const r = nb + 6 + k * 12; const pid = dv.getUint16(r), nid = dv.getUint16(r + 6), len = dv.getUint16(r + 8), ro = dv.getUint16(r + 10); if (nid !== 6) continue; let s = ''; if (pid === 3 || pid === 0) for (let j = 0; j < len; j += 2) s += String.fromCharCode(dv.getUint16(so + ro + j)); else for (let j = 0; j < len; j++) s += String.fromCharCode(u8[so + ro + j]); if (s) { psName = s; break; } } }
    return { cff: ver === 0x4f54544f, upem, bbox, asc, desc, cap, italic, numGlyphs, adv, map, psName: psName.replace(/[^\x21-\x7e]|[[\](){}<>/%#]/g, '') || 'Font', bytes: u8 };
  };

  /* fonts we can embed for real: the document's embedded fonts, then installed fonts the browser lets us read */
  PX.fontSources = async (d, wantLocal) => {
    const out = [];
    for (const f of (d.fonts || [])) { const b = DX().bytesOfDataUrl(f.data); if (!b) continue; try { const u = await OT.woff(b.bytes); const p = OT.parse(u); if (p) out.push({ family: f.family, weight: +f.weight || 400, style: f.style || 'normal', font: p }); } catch (e) { /* skip */ } }
    let local = null;
    if (wantLocal && window.queryLocalFonts) { try { local = await window.queryLocalFonts(); } catch (e) { local = null; } }
    return { list: out, local };
  };
  const firstFamily = (ff) => String(ff || '').split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
  PX.resolveFont = async (src, cs, cache) => {
    const key = fontKeyOf(cs); if (cache.has(key)) return cache.get(key);
    const fams = firstFamily(cs.fontFamily); const w = +cs.fontWeight || 400, it = /italic|oblique/.test(cs.fontStyle);
    let found = null;
    for (const fam of fams) {
      const cands = src.list.filter((x) => x.family.toLowerCase() === fam.toLowerCase());
      if (cands.length) { cands.sort((a, b) => (Math.abs(a.weight - w) + ((a.style === 'italic') !== it ? 500 : 0)) - (Math.abs(b.weight - w) + ((b.style === 'italic') !== it ? 500 : 0))); found = cands[0].font; break; }
      if (src.local) {
        const faces = src.local.filter((f) => f.family.toLowerCase() === fam.toLowerCase());
        if (faces.length) {
          const score = (f) => { const st = (f.style || '').toLowerCase(); const fw = /black|heavy/.test(st) ? 900 : /extrabold|ultrabold/.test(st) ? 800 : /semibold|demibold/.test(st) ? 600 : /bold/.test(st) ? 700 : /medium/.test(st) ? 500 : /light/.test(st) ? 300 : /thin/.test(st) ? 100 : 400; return Math.abs(fw - w) + (/italic|oblique/.test(st) !== it ? 500 : 0); };
          faces.sort((a, b) => score(a) - score(b));
          try { const blob = await faces[0].blob(); if (blob.size < 25 * 1048576) { const p = OT.parse(await OT.woff(new Uint8Array(await blob.arrayBuffer()))); if (p) { found = p; break; } } } catch (e) { /* fall back */ }
        }
      }
      if (/^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-\w+|-apple-system|BlinkMacSystemFont)$/i.test(fam)) break;
    }
    cache.set(key, found); return found;
  };

  /* ======================================================================
     PDF WRITER
     ====================================================================== */
  const latin = (s) => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
  const binStr = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return s; };
  const deflate = async (u8) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const pdfText = (s) => { let h = 'FEFF'; for (const ch of String(s)) { const c = ch.codePointAt(0); if (c > 0xffff) { const v = c - 0x10000; h += (0xd800 + (v >> 10)).toString(16).padStart(4, '0') + (0xdc00 + (v & 0x3ff)).toString(16).padStart(4, '0'); } else h += c.toString(16).padStart(4, '0'); } return '<' + h.toUpperCase() + '>'; };
  const n2 = (v) => (Math.round(v * 1000) / 1000).toString();
  const toUnicodeCMap = (entries) => { let s = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<' + (entries.w === 1 ? '00> <FF' : '0000> <FFFF') + '>\nendcodespacerange\n'; const list = entries.list; for (let i = 0; i < list.length; i += 100) { const part = list.slice(i, i + 100); s += part.length + ' beginbfchar\n' + part.map(([code, str]) => '<' + code.toString(16).padStart(entries.w * 2, '0') + '> ' + pdfText(str).replace(/^<FEFF/, '<') ).join('\n') + '\nendbfchar\n'; } return s + 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend'; };

  PX.pdf = async (d, opts = {}) => {
    d = d || DP.doc();
    const { root, restore } = await PX.pagesRoot(opts);
    let pages;
    try { pages = PX.capture(root); } catch (e) { restore(); throw e; }
    const objs = []; const add = (s) => { objs.push(s); return objs.length; }; const set = (i, s) => { objs[i - 1] = s; };
    const reserve = () => add(null);
    const src = await PX.fontSources(d, opts.localFonts);
    const fontCache = new Map();
    /* ---------- real fonts (Type0 / Identity-H) ---------- */
    const realFonts = new Map(); /* OT object -> {name, used: Map gid->unicode string} */
    const realOf = (f) => { let r = realFonts.get(f); if (!r) { r = { name: 'F' + (realFonts.size + 1), used: new Map(), obj: reserve(), f }; realFonts.set(f, r); } return r; };
    /* ---------- glyph-image fonts (Type3) ---------- */
    const bmFonts = new Map(); /* font key -> {css, sets: [{name, obj, glyphs: Map(str->code)}]} */
    const S = 160; /* bitmap em size in pixels */
    const gcv = document.createElement('canvas'); const g = gcv.getContext('2d', { willReadFrequently: true });
    const bmOf = (font) => { let b = bmFonts.get(font.key); if (!b) { b = { css: font.fontStyle + ' ' + font.fontWeight + ' ' + S + 'px ' + font.fontFamily, sets: [], all: new Map() }; bmFonts.set(font.key, b); } return b; };
    const bmCode = (b, str) => { let hit = b.all.get(str); if (hit) return hit; let set = b.sets[b.sets.length - 1]; if (!set || set.glyphs.size >= 255) { set = { name: 'T' + (bmFonts.size * 100 + b.sets.length + 1) + 'x' + Math.random().toString(36).slice(2, 5), obj: reserve(), glyphs: new Map(), css: b.css }; b.sets.push(set); } const code = set.glyphs.size + 1; set.glyphs.set(str, code); g.font = b.css; hit = { set, code, wx: g.measureText(str).width * 1000 / S }; b.all.set(str, hit); return hit; };
    /* ---------- images ---------- */
    const images = new Map(); let imgN = 0;
    const imageObj = async (el) => {
      const key = el.tagName === 'IMG' ? el.currentSrc || el.src : el;
      if (images.has(key)) return images.get(key);
      let w = el.naturalWidth || el.videoWidth || el.width, h = el.naturalHeight || el.videoHeight || el.height; if (!w || !h) { images.set(key, null); return null; }
      const r = el.getBoundingClientRect(); const target = Math.max(r.width, r.height) * 3; const sc = Math.min(1, Math.max(target, 600) / Math.max(w, h)); w = Math.max(1, Math.round(w * sc)); h = Math.max(1, Math.round(h * sc));
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); try { x.drawImage(el, 0, 0, w, h); } catch (e) { images.set(key, null); return null; }
      let px; try { px = x.getImageData(0, 0, w, h).data; } catch (e) { images.set(key, null); return null; }
      let alpha = false; for (let i = 3; i < px.length; i += 4) if (px[i] < 250) { alpha = true; break; }
      const name = 'Im' + ++imgN; let obj;
      const isPhoto = el.tagName === 'IMG' && /^data:image\/jpe?g/i.test(el.src);
      if (!alpha && isPhoto) { const j = DX().bytesOfDataUrl(c.toDataURL('image/jpeg', 0.9)).bytes; obj = add('<< /Type /XObject /Subtype /Image /Width ' + w + ' /Height ' + h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + j.length + ' >>\nstream\n' + binStr(j) + '\nendstream'); }
      else {
        const rgb = new Uint8Array(w * h * 3), a = alpha ? new Uint8Array(w * h) : null;
        for (let i = 0, j = 0, k = 0; i < px.length; i += 4, j += 3, k++) { rgb[j] = px[i]; rgb[j + 1] = px[i + 1]; rgb[j + 2] = px[i + 2]; if (a) a[k] = px[i + 3]; }
        let smask = ''; if (a) { const za = await deflate(a); const so = add('<< /Type /XObject /Subtype /Image /Width ' + w + ' /Height ' + h + ' /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ' + za.length + ' >>\nstream\n' + binStr(za) + '\nendstream'); smask = ' /SMask ' + so + ' 0 R'; }
        const z = await deflate(rgb); obj = add('<< /Type /XObject /Subtype /Image /Width ' + w + ' /Height ' + h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode' + smask + ' /Length ' + z.length + ' >>\nstream\n' + binStr(z) + '\nendstream');
      }
      const v = { name, obj }; images.set(key, v); return v;
    };
    /* emoji and other colour glyphs as small images */
    const emojiImg = new Map();
    const emojiObj = async (str, size, font) => { const key = str; if (emojiImg.has(key)) return emojiImg.get(key); const c = document.createElement('canvas'); const s = 96; c.width = Math.ceil(s * 1.4 * Math.max(1, Array.from(str).length)); c.height = Math.ceil(s * 1.3); const x = c.getContext('2d'); x.font = font.fontStyle + ' ' + font.fontWeight + ' ' + s + 'px ' + font.fontFamily; x.textBaseline = 'alphabetic'; const m = x.measureText(str); c.width = Math.max(1, Math.ceil(m.width)); x.font = font.fontStyle + ' ' + font.fontWeight + ' ' + s + 'px ' + font.fontFamily; x.fillText(str, 0, s * 1.0); const img = new Image(); img.src = c.toDataURL('image/png'); await new Promise((r) => { img.onload = r; img.onerror = r; }); const v = await imageObj(img); const out = v && { v, ratio: c.width / s, asc: 1.0, h: c.height / s }; emojiImg.set(key, out); return out; };

    /* ---------- transparency ---------- */
    const gs = new Map(); const gsOf = (a) => { const k = Math.round(a * 100) / 100; if (k >= 1) return null; if (!gs.has(k)) gs.set(k, { name: 'GS' + (gs.size + 1), obj: add('<< /Type /ExtGState /ca ' + k + ' /CA ' + k + ' >>') }); return gs.get(k).name; };

    /* ---------- metrics for baselines ---------- */
    const mcv = document.createElement('canvas').getContext('2d'); const metrics = new Map();
    const ascRatio = (font) => { let m = metrics.get(font.key); if (m == null) { mcv.font = font.fontStyle + ' ' + font.fontWeight + ' 100px ' + font.fontFamily; const t = mcv.measureText('Hg'); const a = t.fontBoundingBoxAscent || 80, de = t.fontBoundingBoxDescent || 20; m = a / (a + de); metrics.set(font.key, m); } return m; };

    /* ---------- pages ---------- */
    const pagesObj = reserve(); const pageObjs = []; const linkLater = [];
    const targets = {}; const outlines = [];
    pages.forEach((pg, i) => { pg.anchors.forEach((a) => { if (a.target && !targets[a.id]) targets[a.id] = { page: i, y: a.y }; if (a.heading && a.heading <= 3 && a.text) outlines.push({ page: i, y: a.y, level: a.heading, text: a.text }); }); });
    for (let pi = 0; pi < pages.length; pi++) {
      const pg = pages[pi]; const H = pg.h * PT; const W = pg.w * PT;
      const res = { font: new Set(), xobj: new Set(), gs: new Set() };
      let c = '';
      const col = (a, stroke) => n2(a[0]) + ' ' + n2(a[1]) + ' ' + n2(a[2]) + (stroke ? ' RG' : ' rg');
      const withAlpha = (a, body) => { const g2 = gsOf(a[3]); if (!g2) return body; res.gs.add(g2); return 'q /' + g2 + ' gs ' + body + ' Q\n'; };
      /* group adjacent text into one BT block per item for simplicity */
      for (const it of pg.items) {
        if (it.k === 'rect') { c += withAlpha(it.color, col(it.color) + ' ' + n2(it.x * PT) + ' ' + n2(H - (it.y + it.h) * PT) + ' ' + n2(it.w * PT) + ' ' + n2(it.h * PT) + ' re f\n'); continue; }
        if (it.k === 'line') { c += withAlpha(it.color, col(it.color, true) + ' ' + n2(it.w * PT) + ' w ' + (it.dash ? '[' + it.dash.map((x) => n2(x * PT)).join(' ') + '] 0 d ' : '[] 0 d ') + n2(it.x1 * PT) + ' ' + n2(H - it.y1 * PT) + ' m ' + n2(it.x2 * PT) + ' ' + n2(H - it.y2 * PT) + ' l S\n'); continue; }
        if (it.k === 'img') { const v = await imageObj(it.el); if (!v) continue; res.xobj.add(v); c += 'q ' + n2(it.w * PT) + ' 0 0 ' + n2(it.h * PT) + ' ' + n2(it.x * PT) + ' ' + n2(H - (it.y + it.h) * PT) + ' cm /' + v.name + ' Do Q\n'; continue; }
        if (it.k === 'wm') { const font = Object.assign({}, it.cs, { key: fontKeyOf(it.cs) }); const b = bmOf(font); const runs = Array.from(it.text).map((ch) => bmCode(b, ch)); mcv.font = font.fontStyle + ' ' + font.fontWeight + ' ' + it.size + 'px ' + font.fontFamily; const tw = mcv.measureText(it.text).width; const cos = Math.cos(it.angle), sin = Math.sin(it.angle); const sz = it.size * PT; const ox = -tw / 2 * PT, oy = -sz * 0.35; let body = 'BT ' + col(it.color) + ' ' + n2(cos) + ' ' + n2(-sin) + ' ' + n2(sin) + ' ' + n2(cos) + ' ' + n2(it.cx * PT) + ' ' + n2(H - it.cy * PT) + ' Tm ' + n2(ox) + ' ' + n2(oy) + ' Td '; let cur = null; for (const r of runs) { if (cur !== r.set) { cur = r.set; res.font.add(r.set); body += '/' + r.set.name + ' ' + n2(sz) + ' Tf '; } body += '<' + r.code.toString(16).padStart(2, '0') + '> Tj '; } c += withAlpha(it.color, body + 'ET\n'); continue; }
        if (it.k !== 'text') continue;
        const font = it.font; const sz = it.size * PT; const base = H - (it.top + it.h * ascRatio(font)) * PT; const x0 = it.x * PT;
        if (EMOJI.test(it.text) && !/^[\p{L}\p{N}\p{P}\s]+$/u.test(it.text)) { const e = await emojiObj(it.text, it.size, font); if (e) { res.xobj.add(e.v); const h = it.h * PT; const w = it.w * PT; c += 'q ' + n2(w) + ' 0 0 ' + n2(h * 0.95) + ' ' + n2(x0) + ' ' + n2(H - (it.top + it.h) * PT + h * 0.05) + ' cm /' + e.v.name + ' Do Q\n'; } continue; }
        let body = 'BT ' + col(it.color) + ' ' + n2(x0) + ' ' + n2(base) + ' Td ';
        const real = !COMPLEX.test(it.text) ? await PX.resolveFont(src, font, fontCache) : null;
        let cur = null; let pending = ''; let advSum = 0, nGlyph = 0;
        const flushHex = () => { if (pending) { body += '<' + pending + '> Tj '; pending = ''; } };
        const use = (setName, size) => { if (cur !== setName) { flushHex(); cur = setName; body += '/' + setName + ' ' + n2(size) + ' Tf '; } };
        if (COMPLEX.test(it.text)) { const b = bmOf(font); const r = bmCode(b, it.text); res.font.add(r.set); use(r.set.name, sz); pending += r.code.toString(16).padStart(2, '0'); flushHex(); }
        else for (const ch of Array.from(it.text)) {
          const gid = real ? real.map.get(ch.codePointAt(0)) : 0;
          if (gid) { const rf = realOf(real); rf.used.set(gid, ch); res.font.add(rf); use(rf.name, sz); pending += gid.toString(16).padStart(4, '0'); advSum += real.adv(gid) * 1000 / real.upem; nGlyph++; }
          else { const b = bmOf(font); const r = bmCode(b, ch); res.font.add(r.set); use(r.set.name, sz); pending += r.code.toString(16).padStart(2, '0'); advSum += r.wx; nGlyph++; }
        }
        flushHex();
        /* stretch the run by character spacing so it ends exactly where the browser ended it */
        if (nGlyph > 1 && it.w > 0) { const tc = (it.w * PT - advSum * sz / 1000) / nGlyph; if (Math.abs(tc) > 0.005 && Math.abs(tc) < sz * 0.5) body = body.replace(' Td ', ' Td ' + n2(tc) + ' Tc '); }
        c += withAlpha(it.color, body + 'ET\n');
      }
      /* links */
      const annots = [];
      pg.anchors.filter((a) => a.href).forEach((a) => { const rect = '[' + n2(a.x * PT) + ' ' + n2(H - (a.y + a.h) * PT) + ' ' + n2((a.x + a.w) * PT) + ' ' + n2(H - a.y * PT) + ']'; if (/^#/.test(a.href)) { const t = targets[a.href.slice(1)] || targets[decodeURIComponent(a.href.slice(1))]; if (t) linkLater.push({ annots, rect, t }); } else if (/^(https?:|mailto:|tel:|ftp:)/i.test(a.href)) annots.push(add('<< /Type /Annot /Subtype /Link /Rect ' + rect + ' /Border [0 0 0] /A << /S /URI /URI (' + a.href.replace(/[()\\]/g, '\\$&') + ') >> >>')); });
      const z = await deflate(latin(c));
      const contents = add('<< /Length ' + z.length + ' /Filter /FlateDecode >>\nstream\n' + binStr(z) + '\nendstream');
      const pobj = reserve(); pageObjs.push({ obj: pobj, W, H, res, contents, annots });
    }
    /* internal links now that page objects exist */
    linkLater.forEach((l) => { const tp = pageObjs[l.t.page]; l.annots.push(add('<< /Type /Annot /Subtype /Link /Rect ' + l.rect + ' /Border [0 0 0] /Dest [' + tp.obj + ' 0 R /XYZ 0 ' + n2(tp.H - l.t.y * PT) + ' 0] >>')); });

    /* ---------- write fonts ---------- */
    for (const [f, rf] of realFonts) {
      const tag = Array.from({ length: 6 }, () => String.fromCharCode(65 + Math.floor(Math.random() * 26))).join('') + '+' + f.psName;
      const k = 1000 / f.upem;
      const ff = await deflate(f.bytes);
      const file = add('<< /Length ' + ff.length + ' /Filter /FlateDecode' + (f.cff ? ' /Subtype /OpenType' : ' /Length1 ' + f.bytes.length) + ' >>\nstream\n' + binStr(ff) + '\nendstream');
      const fd = add('<< /Type /FontDescriptor /FontName /' + tag + ' /Flags ' + (f.italic ? 96 : 32) + ' /FontBBox [' + f.bbox.map((v) => Math.round(v * k)).join(' ') + '] /ItalicAngle ' + n2(f.italic) + ' /Ascent ' + Math.round(f.asc * k) + ' /Descent ' + Math.round(f.desc * k) + ' /CapHeight ' + Math.round(f.cap * k) + ' /StemV 80 /' + (f.cff ? 'FontFile3' : 'FontFile2') + ' ' + file + ' 0 R >>');
      const gids = Array.from(rf.used.keys()).sort((a, b) => a - b);
      const W = '[' + gids.map((gid) => gid + ' [' + Math.round(f.adv(gid) * k) + ']').join(' ') + ']';
      const cid = add('<< /Type /Font /Subtype /' + (f.cff ? 'CIDFontType0' : 'CIDFontType2') + ' /BaseFont /' + tag + ' /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ' + fd + ' 0 R /DW 1000 /W ' + W + (f.cff ? '' : ' /CIDToGIDMap /Identity') + ' >>');
      const cm = latin(toUnicodeCMap({ w: 2, list: gids.map((gid) => [gid, rf.used.get(gid)]) }));
      const tu = add('<< /Length ' + cm.length + ' >>\nstream\n' + binStr(cm) + '\nendstream');
      set(rf.obj, '<< /Type /Font /Subtype /Type0 /BaseFont /' + tag + ' /Encoding /Identity-H /DescendantFonts [' + cid + ' 0 R] /ToUnicode ' + tu + ' 0 R >>');
    }
    for (const [, b] of bmFonts) {
      for (const set2 of b.sets) {
        g.font = set2.css; const k = 1000 / S; const procs = []; const widths = []; let bb = [0, 0, 0, 0];
        for (const [str, code] of set2.glyphs) {
          g.font = set2.css; const m = g.measureText(str); const left = Math.ceil(m.actualBoundingBoxLeft || 0) + 2, right = Math.ceil(m.actualBoundingBoxRight || m.width) + 2, asc = Math.ceil(m.actualBoundingBoxAscent || S * 0.8) + 2, desc = Math.ceil(m.actualBoundingBoxDescent || S * 0.2) + 2;
          const bw = Math.max(1, left + right), bh = Math.max(1, asc + desc);
          gcv.width = bw; gcv.height = bh; g.font = set2.css; g.textBaseline = 'alphabetic'; g.fillStyle = '#000'; g.clearRect(0, 0, bw, bh); g.fillText(str, left, asc);
          const data = g.getImageData(0, 0, bw, bh).data; const rowBytes = Math.ceil(bw / 8); const bits = new Uint8Array(rowBytes * bh);
          for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (data[(y * bw + x) * 4 + 3] >= 110) bits[y * rowBytes + (x >> 3)] |= 0x80 >> (x & 7);
          const wx = Math.round(m.width * k); const llx = Math.round(-left * k), lly = Math.round(-desc * k), urx = Math.round(right * k), ury = Math.round(asc * k);
          bb = [Math.min(bb[0], llx), Math.min(bb[1], lly), Math.max(bb[2], urx), Math.max(bb[3], ury)];
          const proc = wx + ' 0 ' + llx + ' ' + lly + ' ' + urx + ' ' + ury + ' d1\nq ' + n2(bw * k) + ' 0 0 ' + n2(bh * k) + ' ' + llx + ' ' + lly + ' cm\nBI /W ' + bw + ' /H ' + bh + ' /IM true /BPC 1 /D [1 0] ID ' + binStr(bits) + '\nEI Q';
          const z = await deflate(latin(proc));
          procs.push([code, add('<< /Length ' + z.length + ' /Filter /FlateDecode >>\nstream\n' + binStr(z) + '\nendstream'), str]); widths[code] = wx;
        }
        const first = 1, last = set2.glyphs.size;
        const cm = latin(toUnicodeCMap({ w: 1, list: procs.map((p) => [p[0], p[2]]) }));
        const tu = add('<< /Length ' + cm.length + ' >>\nstream\n' + binStr(cm) + '\nendstream');
        set(set2.obj, '<< /Type /Font /Subtype /Type3 /FontBBox [' + bb.join(' ') + '] /FontMatrix [0.001 0 0 0.001 0 0] /CharProcs << ' + procs.map((p) => '/g' + p[0] + ' ' + p[1] + ' 0 R').join(' ') + ' >> /Encoding << /Type /Encoding /Differences [' + first + ' ' + procs.map((p) => '/g' + p[0]).join(' ') + '] >> /FirstChar ' + first + ' /LastChar ' + last + ' /Widths [' + Array.from({ length: last - first + 1 }, (_, i) => widths[first + i] || 0).join(' ') + '] /Resources << >> /ToUnicode ' + tu + ' 0 R >>');
      }
    }
    /* ---------- page objects ---------- */
    pageObjs.forEach((p) => {
      const fonts = Array.from(p.res.font).map((f) => '/' + f.name + ' ' + f.obj + ' 0 R').join(' ');
      const xo = Array.from(p.res.xobj).map((v) => '/' + v.name + ' ' + v.obj + ' 0 R').join(' ');
      const gsx = Array.from(p.res.gs).map((nm) => { const e = Array.from(gs.values()).find((x) => x.name === nm); return '/' + nm + ' ' + e.obj + ' 0 R'; }).join(' ');
      set(p.obj, '<< /Type /Page /Parent ' + pagesObj + ' 0 R /MediaBox [0 0 ' + n2(p.W) + ' ' + n2(p.H) + '] /Resources << /ProcSet [/PDF /Text /ImageB /ImageC]' + (fonts ? ' /Font << ' + fonts + ' >>' : '') + (xo ? ' /XObject << ' + xo + ' >>' : '') + (gsx ? ' /ExtGState << ' + gsx + ' >>' : '') + ' >> /Contents ' + p.contents + ' 0 R' + (p.annots.length ? ' /Annots [' + p.annots.map((a) => a + ' 0 R').join(' ') + ']' : '') + ' >>');
    });
    set(pagesObj, '<< /Type /Pages /Kids [' + pageObjs.map((p) => p.obj + ' 0 R').join(' ') + '] /Count ' + pageObjs.length + ' >>');
    /* ---------- outline from headings ---------- */
    let outlineRef = '';
    if (outlines.length && opts.bookmarks !== false) {
      const root2 = reserve(); const nodes = outlines.map((o) => ({ o, obj: reserve(), kids: [], parent: null }));
      const stack = [];
      nodes.forEach((n) => { while (stack.length && stack[stack.length - 1].o.level >= n.o.level) stack.pop(); n.parent = stack.length ? stack[stack.length - 1] : null; if (n.parent) n.parent.kids.push(n); stack.push(n); });
      const tops = nodes.filter((n) => !n.parent);
      const write = (list, parentObj) => list.forEach((n, i) => { const tp = pageObjs[n.o.page]; set(n.obj, '<< /Title ' + pdfText(n.o.text.slice(0, 200)) + ' /Parent ' + parentObj + ' 0 R' + (i ? ' /Prev ' + list[i - 1].obj + ' 0 R' : '') + (i < list.length - 1 ? ' /Next ' + list[i + 1].obj + ' 0 R' : '') + (n.kids.length ? ' /First ' + n.kids[0].obj + ' 0 R /Last ' + n.kids[n.kids.length - 1].obj + ' 0 R /Count ' + n.kids.length : '') + ' /Dest [' + tp.obj + ' 0 R /XYZ 0 ' + n2(tp.H - n.o.y * PT + 6) + ' 0] >>'); write(n.kids, n.obj); });
      write(tops, root2);
      set(root2, '<< /Type /Outlines /First ' + tops[0].obj + ' 0 R /Last ' + tops[tops.length - 1].obj + ' 0 R /Count ' + tops.length + ' >>');
      outlineRef = ' /Outlines ' + root2 + ' 0 R /PageMode /UseOutlines';
    }
    const catalog = add('<< /Type /Catalog /Pages ' + pagesObj + ' 0 R' + outlineRef + ' /Lang (en) /ViewerPreferences << /DisplayDocTitle true >> >>');
    const now = new Date(); const pd = 'D:' + now.toISOString().replace(/[-:T]/g, '').slice(0, 14) + 'Z';
    const info = add('<< /Title ' + pdfText(d.title || 'Document') + ' /Author ' + pdfText(d.author || (DP.user ? DP.user().name : '')) + ' /Creator (GSD Docs) /Producer (GSD Docs) /CreationDate (' + pd + ') /ModDate (' + pd + ') >>');
    restore();
    /* ---------- assemble ---------- */
    const parts = ['%PDF-1.7\n%\xe2\xe3\xcf\xd3\n']; const offsets = []; let pos = parts[0].length;
    objs.forEach((o, i) => { const s = (i + 1) + ' 0 obj\n' + (o == null ? 'null' : o) + '\nendobj\n'; offsets.push(pos); parts.push(s); pos += s.length; });
    const xref = 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    parts.push(xref + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root ' + catalog + ' 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + pos + '\n%%EOF\n');
    return new Blob(parts.map(latin), { type: 'application/pdf' });
  };

  /* ======================================================================
     XPS (page images)
     ====================================================================== */
  PX.renderPage = async (pg, scale) => {
    const c = document.createElement('canvas'); c.width = Math.round(pg.w * scale); c.height = Math.round(pg.h * scale); const x = c.getContext('2d'); x.scale(scale, scale);
    x.fillStyle = '#fff'; x.fillRect(0, 0, pg.w, pg.h);
    const css = (a) => 'rgba(' + Math.round(a[0] * 255) + ',' + Math.round(a[1] * 255) + ',' + Math.round(a[2] * 255) + ',' + a[3] + ')';
    for (const it of pg.items) {
      if (it.k === 'rect') { x.fillStyle = css(it.color); x.fillRect(it.x, it.y, it.w, it.h); }
      else if (it.k === 'line') { x.strokeStyle = css(it.color); x.lineWidth = it.w; x.setLineDash(it.dash || []); x.beginPath(); x.moveTo(it.x1, it.y1); x.lineTo(it.x2, it.y2); x.stroke(); }
      else if (it.k === 'img') { try { x.drawImage(it.el, it.x, it.y, it.w, it.h); } catch (e) { /* skip */ } }
      else if (it.k === 'text') { x.fillStyle = css(it.color); x.font = it.font.fontStyle + ' ' + it.font.fontWeight + ' ' + it.size + 'px ' + it.font.fontFamily; x.textBaseline = 'alphabetic'; const m = x.measureText('Hg'); const a = m.fontBoundingBoxAscent || it.size * 0.8, de = m.fontBoundingBoxDescent || it.size * 0.2; x.fillText(it.text, it.x, it.top + it.h * a / (a + de)); }
      else if (it.k === 'wm') { x.save(); x.translate(it.cx, it.cy); x.rotate(it.angle); x.fillStyle = css(it.color); x.font = it.cs.fontStyle + ' ' + it.cs.fontWeight + ' ' + it.size + 'px ' + it.cs.fontFamily; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(it.text, 0, 0); x.restore(); }
    }
    return c;
  };
  PX.xps = async (d, opts = {}) => {
    d = d || DP.doc();
    const { root, restore } = await PX.pagesRoot(opts); let pages;
    try { pages = PX.capture(root); } catch (e) { restore(); throw e; }
    const files = []; const scale = (opts.dpi || 200) / 96;
    for (let i = 0; i < pages.length; i++) {
      const pg = pages[i]; const c = await PX.renderPage(pg, scale); const png = DX().bytesOfDataUrl(c.toDataURL('image/png')).bytes;
      files.push({ name: 'Documents/1/Resources/Images/' + (i + 1) + '.png', data: png });
      const W = Math.round(pg.w * 100) / 100, H = Math.round(pg.h * 100) / 100;
      const text = pg.items.filter((t) => t.k === 'text').map((t) => t.text).join(' ').slice(0, 20000);
      files.push({ name: 'Documents/1/Pages/' + (i + 1) + '.fpage', data: '<FixedPage Width="' + W + '" Height="' + H + '" xmlns="http://schemas.microsoft.com/xps/2005/06" xml:lang="en-GB"><Path Data="M 0,0 L ' + W + ',0 ' + W + ',' + H + ' 0,' + H + ' Z" AutomationProperties.Name="' + esc(text) + '"><Path.Fill><ImageBrush ImageSource="/Documents/1/Resources/Images/' + (i + 1) + '.png" Viewbox="0,0,' + c.width + ',' + c.height + '" ViewboxUnits="Absolute" Viewport="0,0,' + W + ',' + H + '" ViewportUnits="Absolute" TileMode="None"/></Path.Fill></Path></FixedPage>' });
      files.push({ name: 'Documents/1/Pages/_rels/' + (i + 1) + '.fpage.rels', data: '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="R1" Type="http://schemas.microsoft.com/xps/2005/06/required-resource" Target="/Documents/1/Resources/Images/' + (i + 1) + '.png"/></Relationships>' });
    }
    restore();
    const head = [
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="fdseq" ContentType="application/vnd.ms-package.xps-fixeddocumentsequence+xml"/><Default Extension="fdoc" ContentType="application/vnd.ms-package.xps-fixeddocument+xml"/><Default Extension="fpage" ContentType="application/vnd.ms-package.xps-fixedpage+xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="R0" Type="http://schemas.microsoft.com/xps/2005/06/fixedrepresentation" Target="/FixedDocSeq.fdseq"/><Relationship Id="R1" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="/docProps/core.xml"/></Relationships>' },
      { name: 'docProps/core.xml', data: '<?xml version="1.0" encoding="UTF-8"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>' + esc(d.title || '') + '</dc:title><dc:creator>' + esc(DP.user ? DP.user().name : '') + '</dc:creator></cp:coreProperties>' },
      { name: 'FixedDocSeq.fdseq', data: '<FixedDocumentSequence xmlns="http://schemas.microsoft.com/xps/2005/06"><DocumentReference Source="/Documents/1/FixedDoc.fdoc"/></FixedDocumentSequence>' },
      { name: 'Documents/1/FixedDoc.fdoc', data: '<FixedDocument xmlns="http://schemas.microsoft.com/xps/2005/06">' + pages.map((_, i) => '<PageContent Source="/Documents/1/Pages/' + (i + 1) + '.fpage"/>').join('') + '</FixedDocument>' },
    ];
    return K.exp.zip(head.concat(files), 'application/vnd.ms-xpsdocument');
  };

  /* ======================================================================
     ODT
     ====================================================================== */
  const xe = (s) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  PX.odt = async (d) => {
    d = d || DP.doc(); const D = DX();
    const box = document.createElement('div'); box.innerHTML = D.htmlFor(d); box.querySelectorAll('[data-dpt]').forEach((n) => n.remove());
    const l = d.layout || {}; const LY = DP.layout;
    const s0 = LY && LY.secSettings ? LY.secSettings('main', ['main'], d) : { margins: [96, 96, 96, 96] }; const dm = LY && LY.dims ? LY.dims(s0) : { w: 794, h: 1123, mt: 96, mr: 96, mb: 96, ml: 96 };
    const cm = (pxv) => (pxv / 37.795).toFixed(3) + 'cm';
    const auto = new Map(); const autoXml = [];
    const textStyle = (props) => { const k = JSON.stringify(props); if (auto.has(k)) return auto.get(k); const n = 'T' + (auto.size + 1); auto.set(k, n); autoXml.push('<style:style style:name="' + n + '" style:family="text"><style:text-properties ' + Object.entries(props).map(([a, v]) => a + '="' + xe(v) + '"').join(' ') + '/></style:style>'); return n; };
    const paraStyle = (props, parent) => { const k = 'P' + JSON.stringify(props) + parent; if (auto.has(k)) return auto.get(k); const n = 'P' + (auto.size + 1); auto.set(k, n); autoXml.push('<style:style style:name="' + n + '" style:family="paragraph"' + (parent ? ' style:parent-style-name="' + parent + '"' : '') + '><style:paragraph-properties ' + Object.entries(props).map(([a, v]) => a + '="' + xe(v) + '"').join(' ') + '/></style:style>'); return n; };
    const pics = []; const objects = []; let nPic = 0, nObj = 0, nNote = 0, nList = 0;
    const picCache = new Map();
    for (const im of Array.from(box.querySelectorAll('img'))) picCache.set(im, await D.picture(im.getAttribute('src')));
    const fnBox = box.querySelector('.docw-footnotes'), enBox = box.querySelector('.docw-endnotes');
    const cms = d.comments || [];
    const inline = (node, F) => {
      let out = '';
      for (const n of Array.from(node.childNodes)) {
        if (n.nodeType === 3) { out += wrap(xe(n.data.replace(/\s+/g, ' ')).replace(/\t/g, '<text:tab/>').replace(/ {2,}/g, (m) => ' <text:s text:c="' + (m.length - 1) + '"/>'), F); continue; }
        if (n.nodeType !== 1) continue; const t = n.tagName, cl = n.classList, st = n.style;
        if (t === 'BR') { out += '<text:line-break/>'; continue; }
        if (t === 'DEL' && cl.contains('tc-del')) continue;
        if (t === 'IMG') { const p = picCache.get(n); if (!p) continue; const nm = 'Pictures/p' + ++nPic + '.' + (p.ext === 'jpeg' ? 'jpg' : p.ext); pics.push({ name: nm, data: p.bytes, mime: 'image/' + p.ext }); const w = parseFloat(st.width) || +n.getAttribute('width') || p.w, h = parseFloat(st.height) || +n.getAttribute('height') || (w * p.h) / p.w; out += '<draw:frame draw:name="Image' + nPic + '" text:anchor-type="as-char" svg:width="' + cm(w) + '" svg:height="' + cm(h) + '"><draw:image xlink:href="' + nm + '" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/>' + (n.alt ? '<svg:desc>' + xe(n.alt) + '</svg:desc>' : '') + '</draw:frame>'; continue; }
        if (cl.contains('eq') && n.dataset.tex != null && DP.math && DP.math.mathml) { const nm = 'Object ' + ++nObj; let mm = ''; try { mm = DP.math.mathml(n.dataset.tex); } catch (e) { mm = '<math xmlns="http://www.w3.org/1998/Math/MathML"><mtext>' + xe(n.dataset.tex) + '</mtext></math>'; } if (!/xmlns=/.test(mm)) mm = mm.replace('<math', '<math xmlns="http://www.w3.org/1998/Math/MathML"'); objects.push({ name: nm, xml: '<?xml version="1.0" encoding="UTF-8"?>' + mm }); const r = n.getBoundingClientRect ? null : null; void r; out += '<draw:frame draw:name="Formula' + nObj + '" text:anchor-type="as-char" svg:width="' + cm(Math.max(20, n.textContent.length * 7)) + '" svg:height="0.6cm"><draw:object xlink:href="./' + nm + '" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/></draw:frame>'; continue; }
        if (t === 'SUP' && cl.contains('docw-ref')) { const m = /^(footnote|endnote)(\d+)$/.exec(n.dataset.note || ''); const nb = m && (m[1] === 'footnote' ? fnBox : enBox); const np = nb && nb.querySelectorAll('p.docw-note')[+m[2] - 1]; if (np) { const c2 = np.cloneNode(true); const s0b = c2.querySelector(':scope > sup:first-child'); if (s0b) s0b.remove(); nNote++; out += '<text:note text:id="ftn' + nNote + '" text:note-class="' + m[1] + '"><text:note-citation>' + xe(n.textContent) + '</text:note-citation><text:note-body><text:p text:style-name="' + (m[1] === 'footnote' ? 'Footnote' : 'Endnote') + '">' + inline(c2, {}) + '</text:p></text:note-body></text:note>'; } continue; }
        if (cl.contains('cm') && n.dataset.cm) { const c = cms.find((x) => x.id === n.dataset.cm); if (c && !n.dataset.odtDone) { n.dataset.odtDone = 1; const nm = 'c' + c.id; out += '<office:annotation office:name="' + nm + '"><dc:creator>' + xe(c.a) + '</dc:creator><dc:date>' + new Date(c.t || Date.now()).toISOString().replace(/Z$/, '') + '</dc:date><text:p>' + xe(c.text) + '</text:p>' + (c.replies || []).map((r) => '<text:p>' + xe((r.a ? r.a + ': ' : '') + r.text) + '</text:p>').join('') + '</office:annotation>' + inline(n, F) + '<office:annotation-end office:name="' + nm + '"/>'; continue; } out += inline(n, F); continue; }
        if (n.dataset.field != null) { const code = String(n.dataset.field).trim().split(/\s+/)[0].toUpperCase(); const v = xe(n.textContent); out += code === 'PAGE' ? '<text:page-number text:select-page="current">' + (v || '1') + '</text:page-number>' : code === 'NUMPAGES' ? '<text:page-count>' + (v || '1') + '</text:page-count>' : code === 'DATE' ? '<text:date>' + v + '</text:date>' : code === 'TITLE' ? '<text:title>' + v + '</text:title>' : code === 'AUTHOR' ? '<text:initial-creator>' + v + '</text:initial-creator>' : wrap(v, F); continue; }
        if (t === 'A' && cl.contains('docw-bm')) { out += '<text:bookmark text:name="' + xe(n.dataset.bm || n.id) + '"/>'; continue; }
        if (t === 'A' && n.getAttribute('href')) { out += '<text:a xlink:type="simple" xlink:href="' + xe(n.getAttribute('href')) + '">' + inline(n, F) + '</text:a>'; continue; }
        const G = Object.assign({}, F);
        if (/^(B|STRONG)$/.test(t)) G['fo:font-weight'] = 'bold'; if (/^(I|EM|CITE)$/.test(t)) G['fo:font-style'] = 'italic'; if (t === 'U') { G['style:text-underline-style'] = 'solid'; G['style:text-underline-width'] = 'auto'; G['style:text-underline-color'] = 'font-color'; }
        if (/^(S|STRIKE)$/.test(t) || (t === 'DEL')) G['style:text-line-through-style'] = 'solid';
        if (t === 'SUP') G['style:text-position'] = 'super 58%'; if (t === 'SUB') G['style:text-position'] = 'sub 58%';
        if (/^(CODE|KBD|SAMP)$/.test(t)) G['style:font-name'] = 'Consolas'; if (t === 'MARK') G['fo:background-color'] = '#ffff00';
        if (st.fontWeight) G['fo:font-weight'] = /bold|[6-9]00/.test(st.fontWeight) ? 'bold' : 'normal'; if (st.fontStyle) G['fo:font-style'] = st.fontStyle;
        if (st.color) { const h = D.hex(st.color); if (h) G['fo:color'] = '#' + h; } if (st.backgroundColor) { const h = D.hex(st.backgroundColor); if (h) G['fo:background-color'] = '#' + h; }
        if (st.fontSize) { const v = parseFloat(st.fontSize); if (v) G['fo:font-size'] = (/pt$/.test(st.fontSize) ? v : v * 0.75) + 'pt'; }
        if (st.fontFamily) { G['style:font-name'] = st.fontFamily.split(',')[0].replace(/["']/g, '').trim(); }
        if (st.letterSpacing) { const v = parseFloat(st.letterSpacing); if (v) G['fo:letter-spacing'] = (/pt$/.test(st.letterSpacing) ? v : v * 0.75) + 'pt'; }
        if (st.textTransform === 'uppercase') G['fo:text-transform'] = 'uppercase'; if (/small-caps/.test(st.fontVariant || st.fontVariantCaps || '')) G['fo:font-variant'] = 'small-caps';
        if (/underline/.test(st.textDecoration || st.textDecorationLine || '')) { G['style:text-underline-style'] = 'solid'; G['style:text-underline-width'] = 'auto'; G['style:text-underline-color'] = 'font-color'; }
        out += inline(n, G);
      }
      return out;
    };
    const fontNames = new Set(['Liberation Sans', 'Consolas']);
    const wrap = (txt, F) => { if (!txt) return ''; const keys = Object.keys(F); if (!keys.length) return txt; if (F['style:font-name']) fontNames.add(F['style:font-name']); return '<text:span text:style-name="' + textStyle(F) + '">' + txt + '</text:span>'; };
    const pProps = (el) => { const st = el.style, P = {}; const al = { left: 'start', center: 'center', right: 'end', justify: 'justify' }[st.textAlign]; if (al) P['fo:text-align'] = al; const ml = parseFloat(st.marginLeft); if (ml) P['fo:margin-left'] = cm(ml); const ti = parseFloat(st.textIndent); if (ti) P['fo:text-indent'] = cm(ti); const bg = D.hex(st.backgroundColor); if (bg) P['fo:background-color'] = '#' + bg; if (st.lineHeight && /^[\d.]+$/.test(st.lineHeight)) P['fo:line-height'] = Math.round(+st.lineHeight * 100) + '%'; if (st.breakBefore === 'page') P['fo:break-before'] = 'page'; return P; };
    const para = (el, parent, content) => { const P = el ? pProps(el) : {}; const sn = Object.keys(P).length ? paraStyle(P, parent || 'Standard') : parent || 'Standard'; return '<text:p text:style-name="' + sn + '">' + (content != null ? content : inline(el, {})) + '</text:p>'; };
    const isBlock = (n) => n.nodeType === 1 && /^(P|H[1-6]|DIV|UL|OL|LI|TABLE|BLOCKQUOTE|PRE|HR|FIGURE|FIGCAPTION|SECTION|ARTICLE|DL|DT|DD)$/.test(n.tagName);
    const list = (el, lvl) => { const ord = el.tagName === 'OL'; let out = '<text:list text:style-name="' + (ord ? 'LNum' : 'LBul') + '"' + (ord && el.getAttribute('start') && lvl === 0 ? ' text:continue-numbering="false"' : '') + '>'; Array.from(el.children).forEach((li) => { const inl = document.createElement('span'); const rest = []; Array.from(li.childNodes).forEach((c) => (c.nodeType === 1 && isBlock(c) ? rest.push(c) : inl.appendChild(c.cloneNode(true)))); out += '<text:list-item' + (ord && lvl === 0 && li === el.firstElementChild && el.getAttribute('start') ? ' text:start-value="' + el.getAttribute('start') + '"' : '') + '>' + para(null, 'List_20_Paragraph', inline(inl, {})); rest.forEach((c) => { out += /^(UL|OL)$/.test(c.tagName) ? list(c, lvl + 1) : blocks(wrapOne(c)); }); out += '</text:list-item>'; }); nList++; return out + '</text:list>'; };
    const wrapOne = (n) => { const d2 = document.createElement('div'); d2.appendChild(n.cloneNode(true)); return d2; };
    const table = (tb) => { const rows = Array.from(tb.rows); if (!rows.length) return ''; const grid = []; rows.forEach((tr, r) => { grid[r] = grid[r] || []; let c = 0; Array.from(tr.cells).forEach((td) => { while (grid[r][c]) c++; const cs = +td.colSpan || 1, rs = +td.rowSpan || 1; for (let i = 0; i < rs; i++) { grid[r + i] = grid[r + i] || []; for (let j = 0; j < cs; j++) grid[r + i][c + j] = i || j ? 'cov' : { td, cs, rs }; } c += cs; }); }); const nc = Math.max(...grid.map((g) => g.length)); let out = '<table:table table:name="Table' + (++nObj) + '" table:style-name="Tbl"><table:table-column table:number-columns-repeated="' + nc + '"/>'; grid.forEach((g) => { out += '<table:table-row>'; for (let c = 0; c < nc; c++) { const x = g[c]; if (!x) { out += '<table:table-cell office:value-type="string"><text:p/></table:table-cell>'; continue; } if (x === 'cov') { out += '<table:covered-table-cell/>'; continue; } out += '<table:table-cell table:style-name="Cell" office:value-type="string"' + (x.cs > 1 ? ' table:number-columns-spanned="' + x.cs + '"' : '') + (x.rs > 1 ? ' table:number-rows-spanned="' + x.rs + '"' : '') + '>' + (blocks(x.td, x.td.tagName === 'TH' ? 'Table_20_Heading' : 'Table_20_Contents') || '<text:p/>') + '</table:table-cell>'; } out += '</table:table-row>'; }); return out + '</table:table>'; };
    const blocks = (container, parent) => {
      let out = '', group = [];
      const flush = () => { if (!group.length) return; const s = document.createElement('span'); group.forEach((g2) => s.appendChild(g2.cloneNode(true))); group = []; if (s.textContent.trim() || s.querySelector('img,.eq,[data-field]')) out += para(null, parent, inline(s, {})); };
      for (const n of Array.from(container.childNodes)) {
        if (n.nodeType === 3) { if (n.data.trim()) group.push(n); continue; } if (n.nodeType !== 1) continue;
        if (!isBlock(n)) { group.push(n); continue; } flush();
        const t = n.tagName, cl = n.classList;
        if (cl.contains('docw-footnotes') || cl.contains('docw-endnotes')) continue;
        if (/^H[1-6]$/.test(t)) { out += '<text:h text:style-name="Heading_20_' + t[1] + '" text:outline-level="' + t[1] + '">' + inline(n, {}) + '</text:h>'; continue; }
        if (t === 'UL' || t === 'OL') { out += list(n, 0); continue; }
        if (t === 'TABLE') { out += table(n); continue; }
        if (t === 'HR') { out += cl.contains('docw-pb') || cl.contains('docw-sb') ? '<text:p text:style-name="PageBreak"/>' : '<text:p text:style-name="Horizontal_20_Line"/>'; continue; }
        if (t === 'PRE') { out += n.textContent.split('\n').map((ln) => '<text:p text:style-name="Preformatted_20_Text">' + xe(ln).replace(/ {2,}/g, (m) => ' <text:s text:c="' + (m.length - 1) + '"/>') + '</text:p>').join(''); continue; }
        if (t === 'BLOCKQUOTE') { out += blocks(n, 'Quotations'); continue; }
        if (cl.contains('eq-d')) { const s2 = document.createElement('span'); const e2 = document.createElement('span'); e2.className = 'eq'; e2.dataset.tex = n.dataset.tex; s2.appendChild(e2); out += para(null, 'Formula', inline(s2, {}) + (n.querySelector('.eq-no') ? '<text:tab/>' + xe(n.querySelector('.eq-no').textContent) : '')); continue; }
        if (t === 'FIGCAPTION') { out += para(n, 'Caption'); continue; }
        if (Array.from(n.children).some(isBlock)) { out += blocks(n, parent); continue; }
        out += para(n, parent);
      }
      flush(); return out;
    };
    const body = blocks(box, null);
    const hf = (which) => { const sm = (d.sections || {}).main || {}; let h = sm[which] && sm[which].odd; if (!h && which === 'h' && l.header) h = '<p>' + esc(l.header) + '</p>'; if (!h && which === 'f' && (l.footer || l.pageNums)) h = '<p style="text-align:center">' + esc(l.footer || '') + (l.pageNums ? ' <span data-field="PAGE">1</span>' : '') + '</p>'; if (!h) return ''; const b = document.createElement('div'); b.innerHTML = U.sanitizeHtml(h); return '<style:' + (which === 'h' ? 'header' : 'footer') + '>' + blocks(b, which === 'h' ? 'Header' : 'Footer') + '</style:' + (which === 'h' ? 'header' : 'footer') + '>'; };
    const NSX = 'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0" xmlns:number="urn:oasis:names:tc:opendocument:xmlns:datastyle:1.0" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" xmlns:math="http://www.w3.org/1998/Math/MathML" xmlns:loext="urn:org:documentfoundation:names:experimental:office:xmlns:loext:1.0" office:version="1.3"';
    const fontDecls = '<office:font-face-decls>' + Array.from(fontNames).map((f) => '<style:font-face style:name="' + xe(f) + '" svg:font-family="&apos;' + xe(f) + '&apos;"/>').join('') + '</office:font-face-decls>';
    const listStyles = '<text:list-style style:name="LBul">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => '<text:list-level-style-bullet text:level="' + (i + 1) + '" text:bullet-char="' + ['•', '◦', '▪'][i % 3] + '"><style:list-level-properties text:list-level-position-and-space-mode="label-alignment"><style:list-level-label-alignment text:label-followed-by="listtab" text:list-tab-stop-position="' + (0.635 * (i + 1)).toFixed(3) + 'cm" fo:text-indent="-0.635cm" fo:margin-left="' + (0.635 * (i + 1)).toFixed(3) + 'cm"/></style:list-level-properties></text:list-level-style-bullet>').join('') + '</text:list-style><text:list-style style:name="LNum">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => '<text:list-level-style-number text:level="' + (i + 1) + '" style:num-suffix="." style:num-format="' + ['1', 'a', 'i'][i % 3] + '"><style:list-level-properties text:list-level-position-and-space-mode="label-alignment"><style:list-level-label-alignment text:label-followed-by="listtab" text:list-tab-stop-position="' + (0.635 * (i + 1)).toFixed(3) + 'cm" fo:text-indent="-0.635cm" fo:margin-left="' + (0.635 * (i + 1)).toFixed(3) + 'cm"/></style:list-level-properties></text:list-level-style-number>').join('') + '</text:list-style>';
    const content = '<?xml version="1.0" encoding="UTF-8"?><office:document-content ' + NSX + '>' + fontDecls + '<office:automatic-styles><style:style style:name="Tbl" style:family="table"><style:table-properties style:width="' + cm(dm.w - dm.ml - dm.mr) + '" table:align="margins"/></style:style><style:style style:name="Cell" style:family="table-cell"><style:table-cell-properties fo:padding="0.1cm" fo:border="0.5pt solid #a6a6a6"/></style:style><style:style style:name="PageBreak" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:break-after="page"/></style:style>' + autoXml.join('') + listStyles + '</office:automatic-styles><office:body><office:text>' + body + '</office:text></office:body></office:document-content>';
    const land = s0.orient === 'landscape';
    const ps = (name, family, props, tprops, parent) => '<style:style style:name="' + name + '" style:family="' + family + '"' + (parent ? ' style:parent-style-name="' + parent + '"' : '') + '>' + (props ? '<style:paragraph-properties ' + props + '/>' : '') + (tprops ? '<style:text-properties ' + tprops + '/>' : '') + '</style:style>';
    const styles = '<?xml version="1.0" encoding="UTF-8"?><office:document-styles ' + NSX + '>' + fontDecls + '<office:styles><style:default-style style:family="paragraph"><style:paragraph-properties fo:margin-bottom="0.212cm"/><style:text-properties style:font-name="Liberation Sans" fo:font-size="11pt" fo:language="en" fo:country="GB"/></style:default-style>' +
      ps('Standard', 'paragraph', '', '') + [1, 2, 3, 4, 5, 6].map((i) => ps('Heading_20_' + i, 'paragraph', 'fo:margin-top="' + (0.5 - i * 0.05).toFixed(2) + 'cm" fo:keep-with-next="always"', 'fo:font-size="' + [18, 15, 13, 12, 11, 11][i - 1] + 'pt" fo:font-weight="bold"', 'Standard').replace('style:name="Heading_20_' + i + '"', 'style:name="Heading_20_' + i + '" style:display-name="Heading ' + i + '" style:default-outline-level="' + i + '"')).join('') +
      ps('Quotations', 'paragraph', 'fo:margin-left="1cm" fo:border-left="1.5pt solid #2f5bea" fo:padding-left="0.2cm"', 'fo:font-style="italic"', 'Standard') + ps('Preformatted_20_Text', 'paragraph', 'fo:margin-bottom="0cm" fo:background-color="#f1f2f4"', 'style:font-name="Consolas" fo:font-size="9.5pt"', 'Standard') + ps('List_20_Paragraph', 'paragraph', 'fo:margin-bottom="0.1cm"', '', 'Standard') + ps('Table_20_Contents', 'paragraph', 'fo:margin-bottom="0cm"', '', 'Standard') + ps('Table_20_Heading', 'paragraph', 'fo:margin-bottom="0cm"', 'fo:font-weight="bold"', 'Table_20_Contents') + ps('Caption', 'paragraph', '', 'fo:font-style="italic" fo:font-size="9pt"', 'Standard') + ps('Footnote', 'paragraph', 'fo:margin-bottom="0cm"', 'fo:font-size="9pt"', 'Standard') + ps('Endnote', 'paragraph', 'fo:margin-bottom="0cm"', 'fo:font-size="9pt"', 'Standard') + ps('Header', 'paragraph', 'fo:margin-bottom="0cm"', '', 'Standard') + ps('Footer', 'paragraph', 'fo:margin-bottom="0cm"', '', 'Standard') + ps('Formula', 'paragraph', 'fo:text-align="center"', '', 'Standard') + ps('Horizontal_20_Line', 'paragraph', 'fo:border-bottom="0.5pt solid #a0a0a0" fo:margin-bottom="0.3cm"', 'fo:font-size="6pt"', 'Standard') +
      '</office:styles><office:automatic-styles><style:page-layout style:name="PL"><style:page-layout-properties fo:page-width="' + cm(dm.w) + '" fo:page-height="' + cm(dm.h) + '" style:print-orientation="' + (land ? 'landscape' : 'portrait') + '" fo:margin-top="' + cm(Math.max(10, dm.mt - 40)) + '" fo:margin-bottom="' + cm(Math.max(10, dm.mb - 40)) + '" fo:margin-left="' + cm(dm.ml) + '" fo:margin-right="' + cm(dm.mr) + '"' + (l.pageColor ? ' fo:background-color="' + xe(l.pageColor) + '"' : '') + (l.cols > 1 ? '' : '') + '>' + (l.cols > 1 ? '<style:columns fo:column-count="' + l.cols + '" fo:column-gap="' + cm(l.colGap || 36) + '"/>' : '') + '</style:page-layout-properties><style:header-style><style:header-footer-properties fo:min-height="0cm" fo:margin-bottom="0.5cm"/></style:header-style><style:footer-style><style:header-footer-properties fo:min-height="0cm" fo:margin-top="0.5cm"/></style:footer-style></style:page-layout></office:automatic-styles><office:master-styles><style:master-page style:name="Standard" style:page-layout-name="PL">' + hf('h') + hf('f') + '</style:master-page></office:master-styles></office:document-styles>';
    const meta = '<?xml version="1.0" encoding="UTF-8"?><office:document-meta ' + NSX + '><office:meta><dc:title>' + xe(d.title || '') + '</dc:title><meta:initial-creator>' + xe(DP.user ? DP.user().name : '') + '</meta:initial-creator><meta:creation-date>' + new Date(d.created || Date.now()).toISOString().replace(/Z$/, '') + '</meta:creation-date><dc:date>' + new Date().toISOString().replace(/Z$/, '') + '</dc:date><meta:generator>GSD Docs</meta:generator></office:meta></office:document-meta>';
    const manifest = '<?xml version="1.0" encoding="UTF-8"?><manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.3"><manifest:file-entry manifest:full-path="/" manifest:version="1.3" manifest:media-type="application/vnd.oasis.opendocument.text"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/><manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/><manifest:file-entry manifest:full-path="meta.xml" manifest:media-type="text/xml"/>' + pics.map((p) => '<manifest:file-entry manifest:full-path="' + p.name + '" manifest:media-type="' + p.mime + '"/>').join('') + objects.map((o) => '<manifest:file-entry manifest:full-path="' + o.name + '/" manifest:version="1.3" manifest:media-type="application/vnd.oasis.opendocument.formula"/><manifest:file-entry manifest:full-path="' + o.name + '/content.xml" manifest:media-type="text/xml"/>').join('') + '</manifest:manifest>';
    const files = [{ name: 'mimetype', data: 'application/vnd.oasis.opendocument.text' }, { name: 'content.xml', data: content }, { name: 'styles.xml', data: styles }, { name: 'meta.xml', data: meta }, { name: 'META-INF/manifest.xml', data: manifest }];
    pics.forEach((p) => files.push({ name: p.name, data: p.data })); objects.forEach((o) => files.push({ name: o.name + '/content.xml', data: o.xml }));
    return K.exp.zip(files, 'application/vnd.oasis.opendocument.text');
  };

  /* ======================================================================
     MENUS
     ====================================================================== */
  const run = async (label, make, ext) => { const d = DP.doc(); if (!d) return; const t = UI.toast(label + '…'); void t; try { const blob = await make(d); DP.download(DP.safeName(d.title || 'Document') + '.' + ext, blob); } catch (e) { console.error(e); UI.toast('Could not export: ' + (e && e.message || e), { error: true }); } };
  PX.pdfDialog = async () => {
    const r = await DP.form('Export as PDF', [
      { name: 'markup', label: 'Tracked changes', type: 'select', value: 'final', options: [{ value: 'final', label: 'Without markup (final)' }, { value: 'all', label: 'With markup' }, { value: 'orig', label: 'Original' }] },
      { name: 'range', label: 'Pages (blank for all, e.g. 1-3, 5)', type: 'text', value: '' },
      { name: 'bookmarks', label: 'Create bookmarks from headings', type: 'checkbox', value: true },
      { name: 'localFonts', label: 'Embed installed fonts (the browser may ask for permission)', type: 'checkbox', value: !!window.queryLocalFonts && DP.get('pdfLocalFonts', false) },
    ], 'Export');
    if (!r) return; DP.set('pdfLocalFonts', r.localFonts);
    run('Making PDF', (d) => PX.pdf(d, { markup: r.markup, range: r.range.trim() || undefined, bookmarks: r.bookmarks, localFonts: r.localFonts }), 'pdf');
  };
  DP.files = DP.files || {};
  DP.files.pdfBlob = (d) => PX.pdf(d, {});
  DP.files.odtBlob = (d) => PX.odt(d);
  DP.files.xpsBlob = (d) => PX.xps(d, {});
  if (K.exp) { const old = K.exp.docPdf; K.exp.docPdf = (d) => (d && DP.doc() && d.id === DP.doc().id ? run('Making PDF', (x) => PX.pdf(x, {}), 'pdf') : old(d)); }
  DP.cat('files', 'Files and formats', 'download');
  DP.feature('files', 'Export as PDF (any font)…', 'download', () => PX.pdfDialog());
  DP.feature('files', 'Export as OpenDocument text (.odt)', 'download', () => run('Making ODT', PX.odt, 'odt'));
  DP.feature('files', 'Export as XPS', 'download', () => run('Making XPS', (d) => PX.xps(d, {}), 'xps'));
})();

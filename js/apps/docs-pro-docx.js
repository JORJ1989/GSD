/* GSD Docs Pro: Word files.
   A full .docx writer: styles, lists with numbering, tables with merged cells and header rows, pictures (inline and
   floating), text boxes, sections with page size, margins, columns, borders, headers and footers (first, odd and even
   pages), watermarks, page colour, footnotes and endnotes, comments with replies and resolved state, tracked insertions
   and deletions, fields, equations (OMML), content controls, bookmarks, hyperlinks, editing restrictions and embedded fonts.
   A matching .docx reader that brings all of that back, and a reader for old binary .doc files (text, paragraphs and
   tables). */
(function () {
  'use strict';
  const DP = K.dp, U = K.util, UI = K.ui, esc = U.esc;
  const DX = (DP.docx = {});
  const xe = (s) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TW = 15; /* twips per CSS pixel */
  const EMU = 9525; /* EMU per CSS pixel */
  const NS = 'xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:wp14="http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:w10="urn:schemas-microsoft-com:office:word" xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml" xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" mc:Ignorable="w14 w15 wp14"';
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';

  /* ---------- colours and lengths ---------- */
  const cv = document.createElement('canvas').getContext('2d');
  const hex = (c) => { if (!c || /^(transparent|inherit|initial|currentcolor)$/i.test(c)) return ''; cv.fillStyle = '#000'; cv.fillStyle = c; const v = cv.fillStyle; if (/^#[0-9a-f]{6}$/i.test(v)) return v.slice(1).toUpperCase(); const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(v); if (!m || (m[4] !== undefined && +m[4] < 0.1)) return ''; return [m[1], m[2], m[3]].map((x) => (+x).toString(16).padStart(2, '0')).join('').toUpperCase(); };
  DX.hex = hex;
  /* a CSS length in px, with em relative to base */
  const px = (v, base = 16) => { if (v == null || v === '') return null; const m = /^(-?[\d.]+)(px|pt|em|rem|%|cm|mm|in)?$/.exec(String(v).trim()); if (!m) return null; const n = +m[1]; return { px: n, pt: n / 0.75, em: n * base, rem: n * 16, '%': (n / 100) * base, cm: n * 37.795, mm: n * 3.7795, in: n * 96 }[m[2] || 'px']; };
  const FONT_SIZES = { 1: 10, 2: 13, 3: 16, 4: 18, 5: 24, 6: 32, 7: 48 };
  const HL = { yellow: 'FFFF00', green: '00FF00', cyan: '00FFFF', magenta: 'FF00FF', blue: '0000FF', red: 'FF0000', darkBlue: '000080', darkCyan: '008080', darkGreen: '008000', darkMagenta: '800080', darkRed: '800000', darkYellow: '808000', darkGray: '808080', lightGray: 'C0C0C0', black: '000000' };
  const hlName = (h) => Object.keys(HL).find((k) => HL[k] === h);
  const b64 = (s) => { const bin = atob(s); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; };
  const bytesOfDataUrl = (u) => { const m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(u || ''); if (!m) return null; return { mime: m[1] || '', bytes: m[2] ? b64(m[3]) : new TextEncoder().encode(decodeURIComponent(m[3])) }; };
  DX.bytesOfDataUrl = bytesOfDataUrl;
  const toB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  DX.toB64 = toB64;

  /* the html a document exports: live editor content, subdocuments expanded, fields current */
  DX.htmlFor = (d) => { let h = DP.htmlOf ? DP.htmlOf(d) : d.html || ''; if (DP.refs && DP.refs.masterDoc) h = DP.refs.masterDoc.expandHtml(h); return h; };

  /* pictures: bytes, type and natural size, rasterising SVG and anything Word cannot show */
  const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  DX.picture = async (src, scale = 2) => {
    if (!src) return null;
    const img = await loadImg(src); if (!img) return null;
    const nw = img.naturalWidth || 300, nh = img.naturalHeight || 150;
    const m = /^data:image\/(png|jpe?g|gif|bmp);base64,/i.exec(src);
    if (m) { const b = bytesOfDataUrl(src); return { bytes: b.bytes, ext: m[1].toLowerCase().replace('jpg', 'jpeg'), w: nw, h: nh }; }
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(nw * scale)); c.height = Math.max(1, Math.round(nh * scale));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    try { const u = c.toDataURL('image/png'); return { bytes: bytesOfDataUrl(u).bytes, ext: 'png', w: nw, h: nh }; } catch (e) { return null; }
  };
  const sizeOf = (el, pic) => { const st = el.style; let w = px(st.width) || +el.getAttribute('width') || 0, h = px(st.height) || +el.getAttribute('height') || 0; if (!pic) return { w: w || 100, h: h || 100 }; if (w && !h) h = (w * pic.h) / pic.w; if (h && !w) w = (h * pic.w) / pic.h; if (!w) { w = pic.w; h = pic.h; } return { w, h }; };

  /* ======================================================================
     WRITER
     ====================================================================== */
  DX.write = async (d, opts = {}) => {
    const html = opts.html != null ? opts.html : DX.htmlFor(d);
    const box = document.createElement('div'); box.innerHTML = html;
    box.querySelectorAll('[data-dpt]').forEach((n) => n.remove());
    const LY = DP.layout; const l = d.layout || {}; const secs = d.sections || {};
    /* ---------- parts and relationships ---------- */
    const files = [], media = [], ctypes = new Set();
    let nRel = 100, nDoc = 1, nId = 1, nNum = 0;
    const mkPart = (name) => ({ name, rels: [] });
    const addRel = (part, type, target, ext) => { const id = 'rId' + nRel++; part.rels.push('<Relationship Id="' + id + '" Type="' + REL + type + '" Target="' + xe(target) + '"' + (ext ? ' TargetMode="External"' : '') + '/>'); return id; };
    const relsXml = (part) => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + part.rels.join('') + '</Relationships>';
    const main = mkPart('document.xml');

    /* pictures are read first because reading is asynchronous */
    const pics = new Map();
    for (const im of Array.from(box.querySelectorAll('img'))) pics.set(im, await DX.picture(im.getAttribute('src')));
    const hfBoxes = {};
    const hfHtml = (h) => { const b = document.createElement('div'); b.innerHTML = U.sanitizeHtml ? U.sanitizeHtml(h) : h; return b; };
    const order = ['main'].concat(Array.from(box.querySelectorAll(':scope > hr.docw-sb, :scope > hr.docw-sbc')).map((b) => { if (!b.dataset.sid) b.dataset.sid = 's' + nId++; return b.dataset.sid; }));
    for (const sid of order) { const s = secs[sid] || {}; for (const w of ['h', 'f']) for (const k of ['odd', 'first', 'even']) { const v = s[w] && s[w][k]; if (v) { const b = hfHtml(v); hfBoxes[sid + w + k] = b; for (const im of Array.from(b.querySelectorAll('img'))) pics.set(im, await DX.picture(im.getAttribute('src'))); } } }
    const picPart = new Map();
    const picRel = (part, pic) => { let m = picPart.get(pic); if (!m) { m = { file: 'media/image' + (media.length + 1) + '.' + pic.ext }; media.push({ name: 'word/' + m.file, data: pic.bytes }); ctypes.add(pic.ext); picPart.set(pic, m); } const key = part.name + '|' + m.file; m.ids = m.ids || {}; if (!m.ids[key]) m.ids[key] = addRel(part, 'image', m.file); return m.ids[key]; };

    /* ---------- notes, comments ---------- */
    const notes = { footnote: [], endnote: [] };
    const noteBoxes = { footnote: box.querySelector('.docw-footnotes'), endnote: box.querySelector('.docw-endnotes') };
    const cmList = (d.comments || []).filter((c) => c && c.id);
    const cmIds = new Map(); let nCm = 0;
    const cmOut = [], cmEx = [];
    const paraId = () => (Math.floor(Math.random() * 0x7ffffffe) + 1).toString(16).toUpperCase().padStart(8, '0');
    const tcDate = (t) => { const x = new Date(t || Date.now()); return isNaN(x) ? new Date().toISOString().replace(/\.\d+Z$/, 'Z') : x.toISOString().replace(/\.\d+Z$/, 'Z'); };
    const initials = (n) => String(n || '?').split(/\s+/).map((x) => x[0] || '').join('').slice(0, 3).toUpperCase();
    const commentId = (id) => { if (cmIds.has(id)) return cmIds.get(id); const c = cmList.find((x) => x.id === id); if (!c) return null; const n = nCm++; cmIds.set(id, n); const pid = paraId(); cmOut.push('<w:comment w:id="' + n + '" w:author="' + xe(c.a || 'Author') + '" w:date="' + tcDate(c.t) + '" w:initials="' + xe(initials(c.a)) + '"><w:p w14:paraId="' + pid + '" w14:textId="77777777"><w:pPr><w:pStyle w:val="CommentText"/></w:pPr><w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:annotationRef/></w:r><w:r><w:t xml:space="preserve">' + xe(c.text) + '</w:t></w:r></w:p></w:comment>'); cmEx.push('<w15:commentEx w15:paraId="' + pid + '" w15:done="' + (c.done ? 1 : 0) + '"/>'); const replies = []; (c.replies || []).forEach((r) => { const rn = nCm++; const rp = paraId(); cmOut.push('<w:comment w:id="' + rn + '" w:author="' + xe(r.a || 'Author') + '" w:date="' + tcDate(r.t) + '" w:initials="' + xe(initials(r.a)) + '"><w:p w14:paraId="' + rp + '" w14:textId="77777777"><w:pPr><w:pStyle w:val="CommentText"/></w:pPr><w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:annotationRef/></w:r><w:r><w:t xml:space="preserve">' + xe(r.text) + '</w:t></w:r></w:p></w:comment>'); cmEx.push('<w15:commentEx w15:paraId="' + rp + '" w15:paraIdParent="' + pid + '" w15:done="' + (c.done ? 1 : 0) + '"/>'); replies.push(rn); }); cmIds.set(id + '#r', replies); return n; };

    /* ---------- runs ---------- */
    const rPr = (F) => {
      let p = '';
      if (F.rStyle) p += '<w:rStyle w:val="' + F.rStyle + '"/>';
      if (F.font) { const f = xe(F.font); p += '<w:rFonts w:ascii="' + f + '" w:hAnsi="' + f + '" w:eastAsia="' + f + '" w:cs="' + f + '"/>'; }
      if (F.b) p += '<w:b/><w:bCs/>'; if (F.i) p += '<w:i/><w:iCs/>';
      if (F.caps) p += '<w:caps/>'; if (F.smallCaps) p += '<w:smallCaps/>';
      if (F.s) p += '<w:strike/>'; if (F.ds) p += '<w:dstrike/>';
      if (F.color) p += '<w:color w:val="' + F.color + '"/>';
      if (F.spacing) p += '<w:spacing w:val="' + Math.round(F.spacing * TW) + '"/>';
      if (F.scale) p += '<w:w w:val="' + F.scale + '"/>';
      if (F.pos) p += '<w:position w:val="' + Math.round(F.pos * 1.5) + '"/>';
      if (F.size) p += '<w:sz w:val="' + Math.round(F.size * 1.5) + '"/><w:szCs w:val="' + Math.round(F.size * 1.5) + '"/>';
      if (F.hl) p += '<w:highlight w:val="' + F.hl + '"/>';
      if (F.u) p += '<w:u w:val="' + (F.u === true ? 'single' : F.u) + '"/>';
      if (F.bg) p += '<w:shd w:val="clear" w:color="auto" w:fill="' + F.bg + '"/>';
      if (F.sup) p += '<w:vertAlign w:val="superscript"/>'; else if (F.sub) p += '<w:vertAlign w:val="subscript"/>';
      if (F.rtl) p += '<w:rtl/>';
      return p ? '<w:rPr>' + p + '</w:rPr>' : '';
    };
    const fmtOf = (el, F) => {
      const G = Object.assign({}, F); const t = el.tagName, st = el.style;
      if (/^(B|STRONG)$/.test(t)) G.b = true; if (/^(I|EM|CITE|VAR|DFN)$/.test(t)) G.i = true; if (t === 'U') G.u = true; if (/^(S|STRIKE)$/.test(t) || (t === 'DEL' && !el.classList.contains('tc-del'))) G.s = true;
      if (t === 'SUP' && !el.classList.contains('docw-ref')) { G.sup = true; G.sub = false; } if (t === 'SUB') { G.sub = true; G.sup = false; }
      if (/^(CODE|KBD|SAMP|TT)$/.test(t)) G.font = 'Consolas'; if (t === 'MARK') G.hl = 'yellow'; if (t === 'SMALL') G.size = (G.size || 16) * 0.83;
      if (t === 'FONT') { if (el.getAttribute('color')) G.color = hex(el.getAttribute('color')) || G.color; if (el.getAttribute('face')) G.font = el.getAttribute('face').split(',')[0].replace(/["']/g, '').trim(); if (el.getAttribute('size')) G.size = FONT_SIZES[el.getAttribute('size')] || G.size; }
      if (t === 'A' && el.getAttribute('href')) { G.rStyle = 'Hyperlink'; }
      if (st.fontWeight) { const w = st.fontWeight; G.b = w === 'bold' || w === 'bolder' || +w >= 600; }
      if (st.fontStyle) G.i = st.fontStyle !== 'normal';
      const td = st.textDecorationLine || st.textDecoration || ''; if (td) { if (/underline/.test(td)) G.u = /double/.test(st.textDecorationStyle || td) ? 'double' : /dotted/.test(st.textDecorationStyle || td) ? 'dotted' : /wavy/.test(st.textDecorationStyle || td) ? 'wave' : true; if (/line-through/.test(td)) G.s = true; if (/none/.test(td)) { G.u = false; G.s = false; } }
      if (st.color) G.color = hex(st.color) || G.color;
      if (st.backgroundColor) { const h = hex(st.backgroundColor); if (h) { const n = hlName(h); if (n && t === 'MARK') G.hl = n; else { G.bg = h; if (t === 'MARK') G.hl = null; } } }
      if (st.fontFamily) G.font = st.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      if (st.fontSize) { const v = px(st.fontSize, G.size || 16); if (v) G.size = v; }
      if (st.letterSpacing) { const v = px(st.letterSpacing, G.size || 16); if (v != null) G.spacing = v; }
      if (st.fontStretch && /%$/.test(st.fontStretch)) G.scale = Math.round(parseFloat(st.fontStretch));
      if (st.position === 'relative' && st.top) { const v = px(st.top, G.size || 16); if (v) G.pos = -v * 0.75 / 0.75; }
      if (st.verticalAlign === 'super') { G.sup = true; } else if (st.verticalAlign === 'sub') G.sub = true;
      if (st.textTransform === 'uppercase') G.caps = true; if (st.fontVariantCaps === 'small-caps' || st.fontVariant === 'small-caps' || st.fontVariantCaps === 'all-small-caps') G.smallCaps = true;
      if (el.getAttribute('dir') === 'rtl') G.rtl = true;
      return G;
    };
    let pendingAnchors = [];
    const inline = (node, F, X) => {
      /* X: { part, tc: {k:'ins'|'del', a, t} } */
      let out = '';
      const wrapTc = (run) => { if (!X.tc) return run; const id = nId++; return X.tc.k === 'ins' ? '<w:ins w:id="' + id + '" w:author="' + xe(X.tc.a) + '" w:date="' + tcDate(X.tc.t) + '">' + run + '</w:ins>' : '<w:del w:id="' + id + '" w:author="' + xe(X.tc.a) + '" w:date="' + tcDate(X.tc.t) + '">' + run.replace(/<w:t( |>)/g, '<w:delText$1').replace(/<\/w:t>/g, '</w:delText>').replace(/<w:instrText/g, '<w:delInstrText').replace(/<\/w:instrText>/g, '</w:delInstrText>') + '</w:del>'; };
      const text = (s, G) => { if (!s) return ''; let body = ''; const parts = s.split(/(\t|\n)/); parts.forEach((p) => { if (p === '\t') body += '<w:tab/>'; else if (p === '\n') body += '<w:br/>'; else if (p) body += '<w:t xml:space="preserve">' + xe(p) + '</w:t>'; }); return wrapTc('<w:r>' + rPr(G) + body + '</w:r>'); };
      const field = (code, result, G) => wrapTc('<w:r>' + rPr(G) + '<w:fldChar w:fldCharType="begin"/></w:r><w:r>' + rPr(G) + '<w:instrText xml:space="preserve"> ' + xe(code) + ' </w:instrText></w:r><w:r>' + rPr(G) + '<w:fldChar w:fldCharType="separate"/></w:r>') + text(result, G) + wrapTc('<w:r>' + rPr(G) + '<w:fldChar w:fldCharType="end"/></w:r>');
      for (const n of Array.from(node.childNodes)) {
        if (n.nodeType === 3) { const s = n.data.replace(/[\r\n]+/g, X.pre ? '\n' : ' ').replace(/ /g, ' '); out += text(X.pre ? s : s.replace(/ {2,}/g, ' '), F); continue; }
        if (n.nodeType !== 1) continue;
        const t = n.tagName, cl = n.classList;
        if (t === 'BR') { out += wrapTc('<w:r>' + rPr(F) + '<w:br/></w:r>'); continue; }
        if (t === 'WBR' || t === 'SCRIPT' || t === 'STYLE') continue;
        if (t === 'IMG') { out += drawing(n, X.part, F); continue; }
        if (t === 'INPUT' && n.type === 'checkbox') { out += text(n.checked ? '☒ ' : '☐ ', F); continue; }
        if (cl.contains('tbx')) { out += textBox(n, X.part); continue; }
        if (t === 'INS' && cl.contains('tc-ins')) { out += inline(n, F, Object.assign({}, X, { tc: { k: 'ins', a: n.dataset.a || 'Author', t: n.dataset.t } })); continue; }
        if (t === 'DEL' && cl.contains('tc-del')) { out += inline(n, F, Object.assign({}, X, { tc: { k: 'del', a: n.dataset.a || 'Author', t: n.dataset.t } })); continue; }
        if (cl.contains('cm') && n.dataset.cm) { const id = commentId(n.dataset.cm); if (id == null) { out += inline(n, F, X); continue; } const rep = cmIds.get(n.dataset.cm + '#r') || []; if (n.dataset.cmDone) { out += inline(n, F, X); continue; } n.dataset.cmDone = 1; out += [id].concat(rep).map((k) => '<w:commentRangeStart w:id="' + k + '"/>').join('') + inline(n, F, X) + [id].concat(rep).map((k) => '<w:commentRangeEnd w:id="' + k + '"/><w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:commentReference w:id="' + k + '"/></w:r>').join(''); continue; }
        if (t === 'SUP' && cl.contains('docw-ref')) { const m = /^(footnote|endnote)(\d+)$/.exec(n.dataset.note || ''); const nb = m && noteBoxes[m[1]]; const np = nb && nb.querySelectorAll('p.docw-note')[+m[2] - 1]; if (np) { const k = m[1], id = notes[k].length + 1; notes[k].push({ id, el: np }); out += wrapTc('<w:r><w:rPr><w:rStyle w:val="' + (k === 'footnote' ? 'FootnoteReference' : 'EndnoteReference') + '"/></w:rPr><w:' + k + 'Reference w:id="' + id + '"/></w:r>'); } else out += inline(n, Object.assign({}, F, { sup: true }), X); continue; }
        if (n.dataset.field != null && (cl.contains('dp-fld') || n.dataset.field)) { out += field(n.dataset.field, n.textContent, F); continue; }
        if (cl.contains('eq') && n.dataset.tex != null && DP.math) { try { out += DP.math.omml(n.dataset.tex); } catch (e) { out += text(n.textContent, F); } continue; }
        if (cl.contains('dp-cite')) { const cd = DP.jsonAttr(n, 'data-cite', {}); out += field('CITATION ' + (cd.ids || []).join(' ') + (cd.page ? ' \\p "' + cd.page + '"' : ''), n.textContent, F); continue; }
        if (cl.contains('cc') && n.dataset.cc) { out += sdt(n, F, X, false); continue; }
        if (t === 'A' && cl.contains('docw-bm')) { const nm = (n.dataset.bm || n.id || 'bm' + nId).replace(/[^\w]/g, '_').slice(0, 40); const id = nId++; out += '<w:bookmarkStart w:id="' + id + '" w:name="' + xe(nm) + '"/>' + inline(n, F, X) + '<w:bookmarkEnd w:id="' + id + '"/>'; continue; }
        if (t === 'A' && n.getAttribute('href')) { const href = n.getAttribute('href'); const inner = inline(n, fmtOf(n, F), X); if (/^#/.test(href)) out += '<w:hyperlink w:anchor="' + xe(href.slice(1).replace(/[^\w]/g, '_')) + '" w:history="1">' + inner + '</w:hyperlink>'; else if (/^(https?:|mailto:|tel:|ftp:)/i.test(href)) out += '<w:hyperlink r:id="' + addRel(X.part, 'hyperlink', href, true) + '" w:history="1">' + inner + '</w:hyperlink>'; else out += inner; continue; }
        if (n.id && /^(SPAN|A)$/.test(t) && !cl.length) { const id = nId++; out += '<w:bookmarkStart w:id="' + id + '" w:name="' + xe(n.id.replace(/[^\w]/g, '_').slice(0, 40)) + '"/><w:bookmarkEnd w:id="' + id + '"/>'; }
        if (isBlock(n)) { out += inline(n, F, X); continue; }
        out += inline(n, fmtOf(n, F), X);
      }
      return out;
    };

    /* ---------- drawings ---------- */
    const docPr = (name, descr) => '<wp:docPr id="' + nDoc++ + '" name="' + xe(name) + '"' + (descr ? ' descr="' + xe(descr) + '"' : '') + '/>';
    const picGraphic = (rid, cx, cy, name) => '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="' + xe(name) + '"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>';
    const anchor = (el, cx, cy, graphic, name) => {
      const mode = el.dataset.wrap || (el.style.float ? 'square' : el.style.position === 'absolute' ? 'front' : 'square');
      const right = el.style.float === 'right'; const behind = mode === 'behind';
      const wrap = mode === 'topbottom' ? '<wp:wrapTopAndBottom/>' : mode === 'behind' || mode === 'front' ? '<wp:wrapNone/>' : mode === 'tight' || mode === 'through' ? '<wp:wrapTight wrapText="bothSides"><wp:wrapPolygon edited="0"><wp:start x="0" y="0"/><wp:lineTo x="0" y="21600"/><wp:lineTo x="21600" y="21600"/><wp:lineTo x="21600" y="0"/><wp:lineTo x="0" y="0"/></wp:wrapPolygon></wp:wrapTight>' : '<wp:wrapSquare wrapText="bothSides"/>';
      const abs = el.style.position === 'absolute';
      const posH = abs ? '<wp:positionH relativeFrom="column"><wp:posOffset>' + Math.round((px(el.style.left) || 0) * EMU) + '</wp:posOffset></wp:positionH>' : right ? '<wp:positionH relativeFrom="margin"><wp:align>right</wp:align></wp:positionH>' : '<wp:positionH relativeFrom="column"><wp:posOffset>0</wp:posOffset></wp:positionH>';
      const posV = '<wp:positionV relativeFrom="paragraph"><wp:posOffset>' + Math.round((abs ? px(el.style.top) || 0 : 0) * EMU) + '</wp:posOffset></wp:positionV>';
      return '<w:drawing><wp:anchor distT="57150" distB="57150" distL="114300" distR="114300" simplePos="0" relativeHeight="' + (2 + nDoc) + '" behindDoc="' + (behind ? 1 : 0) + '" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/>' + posH + posV + '<wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:effectExtent l="0" t="0" r="0" b="0"/>' + wrap + docPr(name, el.getAttribute('alt')) + '<wp:cNvGraphicFramePr/>' + graphic + '</wp:anchor></w:drawing>';
    };
    const drawing = (im, part, F) => {
      const pic = pics.get(im); if (!pic) return im.alt ? '<w:r>' + rPr(F) + '<w:t xml:space="preserve">[' + xe(im.alt) + ']</w:t></w:r>' : '';
      const sz = sizeOf(im, pic); const cx = Math.round(sz.w * EMU), cy = Math.round(sz.h * EMU); const rid = picRel(part, pic); const name = 'Picture ' + nDoc;
      const rot = /rotate\((-?[\d.]+)deg\)/.exec(im.style.transform || ''); const g = picGraphic(rid, cx, cy, name).replace('<a:xfrm>', rot ? '<a:xfrm rot="' + Math.round(+rot[1] * 60000) + '">' : '<a:xfrm>');
      const floating = (im.dataset.wrap && im.dataset.wrap !== 'inline') || im.style.float === 'left' || im.style.float === 'right' || im.style.position === 'absolute';
      if (floating) return '<w:r>' + anchor(im, cx, cy, g, name) + '</w:r>';
      return '<w:r>' + rPr(F) + '<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:effectExtent l="0" t="0" r="0" b="0"/>' + docPr(name, im.getAttribute('alt')) + '<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>' + g + '</wp:inline></w:drawing></w:r>';
    };
    const textBox = (el, part) => {
      const w = px(el.style.width) || 220, h = px(el.style.height) || 110; const cx = Math.round(w * EMU), cy = Math.round(h * EMU);
      const fill = hex(el.style.backgroundColor) || (/transparent/.test(el.style.background || '') ? '' : 'FFFFFF'); const bm = /(\d+(?:\.\d+)?)px\s+\w+\s+(#[0-9a-f]{3,6}|rgb[^)]*\))/i.exec(el.style.border || ''); const line = bm ? '<a:ln w="' + Math.round(parseFloat(bm[1]) * EMU) + '"><a:solidFill><a:srgbClr val="' + (hex(bm[2]) || '000000') + '"/></a:solidFill></a:ln>' : /none|0px/.test(el.style.border || '') ? '<a:ln><a:noFill/></a:ln>' : '<a:ln w="9525"><a:solidFill><a:srgbClr val="555555"/></a:solidFill></a:ln>';
      const inner = blocks(el, {}, { part, width: w - 16, inBox: true, sectionIdx: () => 0, sectPr: () => '' }) || '<w:p/>';
      const g = '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><wps:wsp><wps:cNvSpPr txBox="1"/><wps:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="' + (/50%|999px/.test(el.style.borderRadius || '') ? 'ellipse' : el.style.borderRadius ? 'roundRect' : 'rect') + '"><a:avLst/></a:prstGeom>' + (fill ? '<a:solidFill><a:srgbClr val="' + fill + '"/></a:solidFill>' : '<a:noFill/>') + line + '</wps:spPr><wps:txbx><w:txbxContent>' + inner + '</w:txbxContent></wps:txbx><wps:bodyPr rot="0" vert="horz" wrap="square" lIns="91440" tIns="45720" rIns="91440" bIns="45720" anchor="t" anchorCtr="0"><a:noAutofit/></wps:bodyPr></wps:wsp></a:graphicData></a:graphic>';
      return '<w:r>' + anchor(el, cx, cy, g, 'Text Box ' + nDoc) + '</w:r>';
    };

    /* ---------- content controls ---------- */
    const sdt = (el, F, X, block) => {
      const c = DP.jsonAttr(el, 'data-cc', {}); let pr = '';
      if (c.title) pr += '<w:alias w:val="' + xe(c.title) + '"/>'; if (c.tag) pr += '<w:tag w:val="' + xe(c.tag) + '"/>';
      pr += '<w:id w:val="' + (100000 + nId++) + '"/>';
      if (c.lock) pr += '<w:lock w:val="' + ({ control: 'sdtLocked', content: 'contentLocked', both: 'sdtContentLocked' }[c.lock] || 'sdtLocked') + '"/>';
      const empty = el.hasAttribute('data-empty'); if (empty) pr += '<w:showingPlcHdr/>';
      const items = (c.items || c.options || []).map((it) => (typeof it === 'string' ? { t: it, v: it } : { t: it.text || it.label || it.value, v: it.value || it.text }));
      const list = items.map((it) => '<w:listItem w:displayText="' + xe(it.t) + '" w:value="' + xe(it.v) + '"/>').join('');
      switch (c.type) {
        case 'check': pr += '<w14:checkbox><w14:checked w14:val="' + (c.checked ? 1 : 0) + '"/><w14:checkedState w14:val="2612" w14:font="MS Gothic"/><w14:uncheckedState w14:val="2610" w14:font="MS Gothic"/></w14:checkbox>'; break;
        case 'drop': pr += '<w:dropDownList>' + list + '</w:dropDownList>'; break;
        case 'combo': pr += '<w:comboBox>' + list + '</w:comboBox>'; break;
        case 'date': pr += '<w:date' + (c.value ? ' w:fullDate="' + xe(c.value) + 'T00:00:00Z"' : '') + '><w:dateFormat w:val="' + xe(c.fmt || 'd MMMM yyyy') + '"/><w:lid w:val="en-GB"/><w:storeMappedDataAs w:val="dateTime"/><w:calendar w:val="gregorian"/></w:date>'; break;
        case 'pic': pr += '<w:picture/>'; break;
        case 'rep': pr += '<w15:repeatingSection/>'; break;
        case 'rich': break;
        default: pr += '<w:text/>';
      }
      if (block) {
        let content;
        if (c.type === 'rep') content = Array.from(el.querySelectorAll(':scope > .cc-item')).map((it) => '<w:sdt><w:sdtPr><w:id w:val="' + (100000 + nId++) + '"/><w15:repeatingSectionItem/></w:sdtPr><w:sdtContent>' + (blocks(it, {}, X) || '<w:p/>') + '</w:sdtContent></w:sdt>').join('');
        else content = blocks(el, {}, X);
        return '<w:sdt><w:sdtPr>' + pr + '</w:sdtPr><w:sdtContent>' + (content || '<w:p/>') + '</w:sdtContent></w:sdt>';
      }
      const inner = c.type === 'pic' && !el.querySelector('img') ? '<w:r><w:t>[Picture]</w:t></w:r>' : inline(el, F, X);
      return '<w:sdt><w:sdtPr>' + pr + '</w:sdtPr><w:sdtContent>' + (inner || '<w:r><w:t xml:space="preserve"> </w:t></w:r>') + '</w:sdtContent></w:sdt>';
    };

    /* ---------- paragraphs ---------- */
    const isBlock = (n) => n.nodeType === 1 && (/^(P|H[1-6]|DIV|UL|OL|LI|TABLE|BLOCKQUOTE|PRE|HR|FIGURE|FIGCAPTION|SECTION|ARTICLE|HEADER|FOOTER|ASIDE|NAV|DL|DT|DD|ADDRESS|DETAILS|SUMMARY|MAIN)$/.test(n.tagName)) && !n.classList.contains('tbx') && !(n.classList.contains('cc') && n.tagName === 'SPAN');
    const pPr = (el, P) => {
      const st = el ? el.style : {}; let p = '';
      const style = P.style; if (style) p += '<w:pStyle w:val="' + style + '"/>';
      if (P.keepNext || (st.breakAfter === 'avoid')) p += '<w:keepNext/>';
      if (st.breakBefore === 'page' || st.pageBreakBefore === 'always') p += '<w:pageBreakBefore/>';
      if (P.num) p += '<w:numPr><w:ilvl w:val="' + P.num.lvl + '"/><w:numId w:val="' + P.num.id + '"/></w:numPr>';
      if (P.quote) p += '<w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="2F5BEA"/></w:pBdr>';
      else if (el && st.borderLeft && !/none|0px/.test(st.borderLeft)) { const m = /(\d+)px/.exec(st.borderLeft); p += '<w:pBdr><w:left w:val="single" w:sz="' + Math.min(96, (m ? +m[1] : 1) * 6) + '" w:space="8" w:color="' + (hex(st.borderLeftColor) || '888888') + '"/></w:pBdr>'; }
      const bg = el && hex(st.backgroundColor); if (bg || P.shade) p += '<w:shd w:val="clear" w:color="auto" w:fill="' + (bg || P.shade) + '"/>';
      if (el && (el.dir === 'rtl' || st.direction === 'rtl')) p += '<w:bidi/>';
      let sp = ''; const mt = el && px(st.marginTop), mb = el && px(st.marginBottom);
      if (mt != null) sp += ' w:before="' + Math.round(mt * TW) + '"'; if (mb != null) sp += ' w:after="' + Math.round(mb * TW) + '"'; else if (P.after != null) sp += ' w:after="' + P.after + '"';
      if (el && st.lineHeight) { const lh = st.lineHeight; if (/^[\d.]+$/.test(lh)) sp += ' w:line="' + Math.round(+lh * 240) + '" w:lineRule="auto"'; else { const v = px(lh); if (v) sp += ' w:line="' + Math.round(v * TW) + '" w:lineRule="atLeast"'; } }
      if (sp) p += '<w:spacing' + sp + '/>';
      let ind = ''; const left = (el ? (px(st.marginLeft) || 0) + (px(st.paddingLeft) || 0) : 0) + (P.indent || 0); const right = el ? px(st.marginRight) || 0 : 0; const ti = el ? px(st.textIndent) : null;
      if (left) ind += ' w:left="' + Math.round(left * TW) + '"'; if (right) ind += ' w:right="' + Math.round(right * TW) + '"';
      if (ti) ind += ti > 0 ? ' w:firstLine="' + Math.round(ti * TW) + '"' : ' w:hanging="' + Math.round(-ti * TW) + '"';
      if (ind) p += '<w:ind' + ind + '/>';
      const al = (el && (st.textAlign || el.getAttribute('align'))) || P.align; const jc = { left: 'left', start: 'left', center: 'center', right: 'right', end: 'right', justify: 'both' }[al]; if (jc) p += '<w:jc w:val="' + jc + '"/>';
      if (P.sect) p += P.sect;
      return p ? '<w:pPr>' + p + '</w:pPr>' : '';
    };
    const para = (el, P, X, content) => { let runs = content != null ? content : inline(el, P.F || {}, X); if (pendingAnchors.length) { runs = pendingAnchors.join('') + runs; pendingAnchors = []; } return '<w:p>' + pPr(el, P) + runs + '</w:p>'; };

    /* ---------- lists ---------- */
    const numbering = { abs: [], nums: [] };
    const FMT = { decimal: ['decimal', '%1.'], 'lower-alpha': ['lowerLetter', '%1.'], 'lower-latin': ['lowerLetter', '%1.'], 'upper-alpha': ['upperLetter', '%1.'], 'upper-latin': ['upperLetter', '%1.'], 'lower-roman': ['lowerRoman', '%1.'], 'upper-roman': ['upperRoman', '%1.'], 'decimal-leading-zero': ['decimalZero', '%1.'] };
    const absFor = (ordered, type) => {
      const key = ordered ? 'o:' + (type || 'decimal') : 'u:' + (type || 'disc');
      let i = numbering.abs.findIndex((a) => a.key === key); if (i >= 0) return i;
      const cycleO = ['decimal', 'lowerLetter', 'lowerRoman']; const bullets = ['•', 'o', '▪'];
      let lv = '';
      for (let k = 0; k < 9; k++) {
        const ind = 720 * (k + 1);
        if (ordered) { const f = k === 0 && FMT[type] ? FMT[type][0] : cycleO[k % 3]; lv += '<w:lvl w:ilvl="' + k + '"><w:start w:val="1"/><w:numFmt w:val="' + f + '"/><w:lvlText w:val="%' + (k + 1) + '."/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="' + ind + '" w:hanging="360"/></w:pPr></w:lvl>'; }
        else { const b = type === 'square' ? '▪' : type === 'circle' ? 'o' : type === 'none' ? '' : bullets[k % 3]; const font = b === 'o' ? 'Courier New' : b === '▪' ? 'Wingdings' : 'Symbol'; const ch = b === '•' ? '\uF0B7' : b === '▪' ? '\uF0A7' : b; lv += '<w:lvl w:ilvl="' + k + '"><w:start w:val="1"/><w:numFmt w:val="' + (type === 'none' ? 'none' : 'bullet') + '"/><w:lvlText w:val="' + xe(ch) + '"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="' + ind + '" w:hanging="360"/></w:pPr><w:rPr><w:rFonts w:ascii="' + font + '" w:hAnsi="' + font + '" w:hint="default"/></w:rPr></w:lvl>'; }
      }
      numbering.abs.push({ key, xml: '<w:abstractNum w:abstractNumId="' + numbering.abs.length + '"><w:multiLevelType w:val="hybridMultilevel"/>' + lv + '</w:abstractNum>' });
      return numbering.abs.length - 1;
    };
    const newNum = (ordered, type, start) => { const a = absFor(ordered, type); const id = ++nNum; numbering.nums.push('<w:num w:numId="' + id + '"><w:abstractNumId w:val="' + a + '"/>' + (ordered ? '<w:lvlOverride w:ilvl="0"><w:startOverride w:val="' + (start || 1) + '"/></w:lvlOverride>' : '') + '</w:num>'); return id; };
    const list = (el, P, X, lvl) => {
      const ordered = el.tagName === 'OL'; const type = el.style.listStyleType || ({ a: 'lower-alpha', A: 'upper-alpha', i: 'lower-roman', I: 'upper-roman', 1: 'decimal' })[el.getAttribute('type')] || (el.classList.contains('checklist') ? 'none' : '');
      const id = lvl === 0 || ordered ? newNum(ordered, type, +el.getAttribute('start') || 1) : P.listId || newNum(ordered, type);
      let out = '';
      Array.from(el.children).forEach((li) => {
        if (li.tagName !== 'LI') { out += blocks(li, Object.assign({}, P, { indent: 36 * (lvl + 1) }), X, lvl); return; }
        const inl = [], rest = []; let afterBlock = false;
        Array.from(li.childNodes).forEach((c) => { if (!afterBlock && !(c.nodeType === 1 && isBlock(c))) inl.push(c); else { afterBlock = true; rest.push(c); } });
        const tmp = document.createElement('span'); inl.forEach((c) => tmp.appendChild(c.cloneNode(true)));
        if (el.classList.contains('checklist')) tmp.insertBefore(document.createTextNode(li.dataset.checked === 'true' ? '☒ ' : '☐ '), tmp.firstChild);
        let firstDone = false;
        if (tmp.childNodes.length && tmp.textContent.trim() !== '' || tmp.querySelector('img')) { out += para(li, Object.assign({}, P, { style: 'ListParagraph', num: { id, lvl: Math.min(8, lvl) } }), X, inline(tmp, fmtOf(li, P.F || {}), X)); firstDone = true; }
        rest.forEach((c) => {
          if (c.tagName === 'UL' || c.tagName === 'OL') { out += list(c, Object.assign({}, P, { listId: c.tagName === el.tagName ? id : null }), X, lvl + 1); return; }
          if (!firstDone && /^(P|DIV|H[1-6])$/.test(c.tagName)) { out += para(c, Object.assign({}, P, { style: 'ListParagraph', num: { id, lvl: Math.min(8, lvl) } }), X); firstDone = true; return; }
          out += blocks(wrapOne(c), Object.assign({}, P, { indent: 36 * (lvl + 1) }), X, lvl);
        });
        if (!firstDone) out += para(li, Object.assign({}, P, { style: 'ListParagraph', num: { id, lvl: Math.min(8, lvl) } }), X, '');
      });
      return out;
    };
    const wrapOne = (n) => { const d2 = document.createElement('div'); d2.appendChild(n.cloneNode(true)); return d2; };

    /* ---------- tables ---------- */
    const table = (tb, P, X) => {
      const rows = Array.from(tb.rows || []); if (!rows.length) return '';
      /* grid occupancy for rowspans and colspans */
      const grid = []; const cells = [];
      rows.forEach((tr, r) => { grid[r] = grid[r] || []; let c = 0; Array.from(tr.cells).forEach((td) => { while (grid[r][c]) c++; const cs = Math.max(1, +td.colSpan || 1), rs = Math.max(1, +td.rowSpan || 1); for (let i = 0; i < rs; i++) { grid[r + i] = grid[r + i] || []; for (let j = 0; j < cs; j++) grid[r + i][c + j] = i === 0 && j === 0 ? { td, cs, rs } : { cont: true, owner: td, first: j === 0, cs }; } cells.push(td); c += cs; }); });
      const ncols = Math.max(...grid.map((g) => g.length));
      const tw = px(tb.style.width); const total = (tw && !/%/.test(tb.style.width) ? tw : X.width || 600) * TW;
      const colW = []; const r0 = grid[0] || [];
      for (let c = 0; c < ncols; c++) { const g = r0[c]; const w = g && g.td && g.cs === 1 ? px(g.td.style.width) : null; colW.push(w ? Math.round(w * TW) : null); }
      const known = colW.filter(Boolean).reduce((a, b) => a + b, 0), unk = colW.filter((x) => !x).length; for (let c = 0; c < ncols; c++) if (!colW[c]) colW[c] = Math.max(300, Math.round((total - known) / Math.max(1, unk)));
      const noBorder = /(^|;)\s*border:\s*(0|none)/.test(tb.getAttribute('style') || '') || tb.classList.contains('dp-label-sheet') || tb.getAttribute('border') === '0';
      const bd = (v) => '<w:top w:val="' + v + '" w:sz="4" w:space="0" w:color="A6A6A6"/><w:left w:val="' + v + '" w:sz="4" w:space="0" w:color="A6A6A6"/><w:bottom w:val="' + v + '" w:sz="4" w:space="0" w:color="A6A6A6"/><w:right w:val="' + v + '" w:sz="4" w:space="0" w:color="A6A6A6"/><w:insideH w:val="' + v + '" w:sz="4" w:space="0" w:color="A6A6A6"/><w:insideV w:val="' + v + '" w:sz="4" w:space="0" w:color="A6A6A6"/>';
      const fixed = tb.style.tableLayout === 'fixed' || tb.classList.contains('dp-label-sheet');
      const jc = tb.style.marginLeft === 'auto' && tb.style.marginRight === 'auto' ? '<w:jc w:val="center"/>' : '';
      let out = '<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="' + (tw && /%/.test(tb.style.width) ? Math.round(parseFloat(tb.style.width) * 50) + '" w:type="pct' : colW.reduce((a, b) => a + b, 0) + '" w:type="dxa') + '"/>' + jc + '<w:tblBorders>' + bd(noBorder ? 'nil' : 'single') + '</w:tblBorders>' + (fixed ? '<w:tblLayout w:type="fixed"/>' : '') + '<w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr><w:tblGrid>' + colW.map((w) => '<w:gridCol w:w="' + w + '"/>').join('') + '</w:tblGrid>';
      grid.forEach((g, r) => {
        const tr = rows[r]; if (!tr) return; const head = tr.parentElement && tr.parentElement.tagName === 'THEAD' || (Array.from(tr.cells).length && Array.from(tr.cells).every((c) => c.tagName === 'TH'));
        const h = px(tr.style.height);
        out += '<w:tr>' + (head || h ? '<w:trPr>' + (h ? '<w:trHeight w:val="' + Math.round(h * TW) + '" w:hRule="' + (fixed ? 'exact' : 'atLeast') + '"/>' : '') + (head ? '<w:tblHeader/>' : '') + '</w:trPr>' : '');
        for (let c = 0; c < ncols; c++) {
          const x = g[c]; if (!x) { out += '<w:tc><w:tcPr><w:tcW w:w="' + colW[c] + '" w:type="dxa"/></w:tcPr><w:p/></w:tc>'; continue; }
          if (x.cont && !x.first) continue;
          const td = x.td || x.owner; const cs = x.cs || 1; let w = 0; for (let j = 0; j < cs; j++) w += colW[c + j] || 0;
          let pr = '<w:tcW w:w="' + w + '" w:type="dxa"/>' + (cs > 1 ? '<w:gridSpan w:val="' + cs + '"/>' : '');
          if (x.td && x.rs > 1) pr += '<w:vMerge w:val="restart"/>'; else if (x.cont) pr += '<w:vMerge/>';
          const sh = hex(td.style.backgroundColor) || (td.tagName === 'TH' && !noBorder ? 'F2F4F8' : ''); if (sh) pr += '<w:shd w:val="clear" w:color="auto" w:fill="' + sh + '"/>';
          const va = { middle: 'center', bottom: 'bottom' }[td.style.verticalAlign || td.getAttribute('valign')]; if (va) pr += '<w:vAlign w:val="' + va + '"/>';
          const content = x.cont ? '<w:p/>' : blocks(td, { F: td.tagName === 'TH' ? { b: true } : {}, align: td.style.textAlign || (td.tagName === 'TH' ? '' : ''), after: 0 }, Object.assign({}, X, { width: w / TW })) || '<w:p/>';
          out += '<w:tc><w:tcPr>' + pr + '</w:tcPr>' + (/(<\/w:p>|<w:p\/>)$/.test(content) ? content : content + '<w:p/>') + '</w:tc>';
          if (cs > 1) c += cs - 1;
        }
        out += '</w:tr>';
      });
      return out + '</w:tbl><w:p><w:pPr><w:spacing w:after="0"/></w:pPr></w:p>';
    };

    /* ---------- blocks ---------- */
    const HSTYLE = { H1: 'Heading1', H2: 'Heading2', H3: 'Heading3', H4: 'Heading4', H5: 'Heading5', H6: 'Heading6' };
    const blocks = (container, P, X, lvl = 0) => {
      let out = '', group = [];
      const flush = () => { if (!group.length) return; const tmp = document.createElement('span'); group.forEach((c) => tmp.appendChild(c.cloneNode(true))); group = []; if (!tmp.textContent.trim() && !tmp.querySelector('img,.eq,.cc,.dp-fld,[data-field],br,.tbx')) return; out += para(null, P, X, inline(tmp, P.F || {}, X)); };
      for (const n of Array.from(container.childNodes)) {
        if (n.nodeType === 3) { if (n.data.trim()) group.push(n); else if (group.length) group.push(n); continue; }
        if (n.nodeType !== 1) continue;
        if (n.classList.contains('tbx') && !X.inBox) { flush(); pendingAnchors.push(textBox(n, X.part)); continue; }
        if (!isBlock(n)) { group.push(n); continue; }
        flush();
        out += block(n, P, X, lvl);
      }
      flush();
      return out;
    };
    const block = (n, P, X, lvl) => {
      const t = n.tagName, cl = n.classList;
      if (cl.contains('docw-footnotes') || cl.contains('docw-endnotes')) return '';
      if (n.style.display === 'none') return '';
      if (t === 'HR') {
        if (cl.contains('docw-pb')) return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
        if (cl.contains('docw-sb') || cl.contains('docw-sbc')) { const idx = X.sectionIdx(n); return '<w:p><w:pPr>' + X.sectPr(idx) + '</w:pPr></w:p>'; }
        return '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="A0A0A0"/></w:pBdr></w:pPr></w:p>';
      }
      if (HSTYLE[t]) return para(n, Object.assign({}, P, { style: HSTYLE[t], keepNext: true, F: Object.assign({}, P.F || {}) }), X, inline(n, fmtOf(n, P.F || {}), X));
      if (t === 'UL' || t === 'OL') return list(n, P, X, lvl);
      if (t === 'TABLE') return table(n, P, X);
      if (t === 'PRE') return para(n, Object.assign({}, P, { style: 'Code' }), Object.assign({}, X, { pre: true }));
      if (t === 'BLOCKQUOTE') return blocks(n, Object.assign({}, P, { style: 'Quote', quote: true }), X, lvl);
      if (cl.contains('eq-d') && n.dataset.tex != null && DP.math) { let m = ''; try { m = DP.math.omml(n.dataset.tex); } catch (e) { m = '<w:r><w:t>' + xe(n.dataset.tex) + '</w:t></w:r>'; } const no = n.querySelector('.eq-no'); return '<w:p>' + pPr(null, { align: 'center' }) + '<m:oMathPara>' + m + '</m:oMathPara>' + (no ? '<w:r><w:tab/><w:t>' + xe(no.textContent) + '</w:t></w:r>' : '') + '</w:p>'; }
      if (cl.contains('cc') && n.dataset.cc) return sdt(n, P.F || {}, X, true);
      if (t === 'FIGURE' || t === 'DIV' || t === 'SECTION' || t === 'ARTICLE' || t === 'HEADER' || t === 'FOOTER' || t === 'ASIDE' || t === 'NAV' || t === 'MAIN' || t === 'DETAILS' || t === 'DL' || t === 'ADDRESS') {
        const hasBlock = Array.from(n.children).some((c) => isBlock(c));
        const P2 = Object.assign({}, P); if (n.style.textAlign) P2.align = n.style.textAlign; const bg = hex(n.style.backgroundColor); if (bg) P2.shade = bg;
        if (!hasBlock) return para(n, P2, X, inline(n, fmtOf(n, P.F || {}), X));
        return blocks(n, P2, X, lvl);
      }
      if (t === 'LI') return para(n, Object.assign({}, P, { style: 'ListParagraph' }), X);
      if (t === 'FIGCAPTION') return para(n, Object.assign({}, P, { style: 'Caption' }), X);
      if (t === 'DT') return para(n, Object.assign({}, P, { F: Object.assign({}, P.F, { b: true }) }), X, inline(n, Object.assign({}, P.F, { b: true }), X));
      if (t === 'DD') return para(n, Object.assign({}, P, { indent: (P.indent || 0) + 36 }), X);
      /* P and anything else with blocks inside */
      if (Array.from(n.children).some((c) => isBlock(c))) return blocks(n, P, X, lvl);
      const P2 = Object.assign({}, P); if (cl.contains('dp-bib-e')) P2.F = P.F;
      return para(n, P2, X, inline(n, fmtOf(n, P.F || {}), X));
    };

    /* ---------- sections, headers and footers ---------- */
    const sectSettings = order.map((sid) => (LY && LY.secSettings ? LY.secSettings(sid, order, d) : { size: l.size || 'A4', orient: l.orient || 'portrait', margins: l.margins || [96, 96, 96, 96], custom: l.customSize }));
    const dims = sectSettings.map((s) => (LY && LY.dims ? LY.dims(s) : { w: 794, h: 1123, mt: 96, mr: 96, mb: 96, ml: 96, hdr: 48, ftr: 48 }));
    const hfParts = [];
    const watermarkXml = l.watermark ? '<w:p><w:pPr><w:pStyle w:val="Header"/></w:pPr><w:r><w:pict><v:shapetype id="_x0000_t136" coordsize="21600,21600" o:spt="136" adj="10800" path="m@7,l@8,m@5,21600l@6,21600e"><v:formulas><v:f eqn="sum #0 0 10800"/><v:f eqn="prod #0 2 1"/><v:f eqn="sum 21600 0 @1"/><v:f eqn="sum 0 0 @2"/><v:f eqn="sum 21600 0 @3"/><v:f eqn="if @0 @3 0"/><v:f eqn="if @0 21600 @1"/><v:f eqn="if @0 0 @2"/><v:f eqn="if @0 @4 21600"/><v:f eqn="mid @5 @6"/><v:f eqn="mid @8 @5"/><v:f eqn="mid @7 @8"/><v:f eqn="mid @6 @7"/><v:f eqn="sum @6 0 @5"/></v:formulas><v:path textpathok="t" o:connecttype="custom" o:connectlocs="@9,0;@10,10800;@11,21600;@12,10800" o:connectangles="270,180,90,0"/><v:textpath on="t" fitshape="t"/><o:lock v:ext="edit" text="t" shapetype="t"/></v:shapetype><v:shape id="PowerPlusWaterMarkObject" o:spid="_x0000_s2049" type="#_x0000_t136" style="position:absolute;margin-left:0;margin-top:0;width:468pt;height:117pt;rotation:315;z-index:-251657216;mso-position-horizontal:center;mso-position-horizontal-relative:margin;mso-position-vertical:center;mso-position-vertical-relative:margin" o:allowincell="f" fillcolor="silver" stroked="f"><v:fill opacity=".5"/><v:textpath style="font-family:&quot;Calibri&quot;;font-size:1pt" string="' + xe(l.watermark) + '"/><w10:wrap anchorx="margin" anchory="margin"/></v:shape></w:pict></w:r></w:p>' : '';
    const legacyHF = (which) => { if (which === 'h' && l.header) return '<p style="text-align:center">' + esc(l.header) + '</p>'; if (which === 'f' && (l.footer || l.pageNums)) return '<p style="text-align:' + (l.footer ? 'left' : 'center') + '">' + esc(l.footer || '') + (l.footer && l.pageNums ? '\t' : '') + (l.pageNums ? (l.pageNumFormat === 'of' ? 'Page <span data-field="PAGE">1</span> of <span data-field="NUMPAGES">1</span>' : '<span data-field="PAGE">1</span>') : '') + '</p>'; return ''; };
    let anyOdd = false;
    const hfRefs = (idx) => {
      const sid = order[idx]; const s = secs[sid] || {}; let refs = ''; const kinds = [];
      if (s.diffOdd || (idx === 0 && (secs.main || {}).diffOdd)) anyOdd = true;
      for (const w of ['h', 'f']) for (const k of ['odd', 'first', 'even']) {
        let b = hfBoxes[sid + w + k];
        if (!b && idx === 0 && k === 'odd') { const lh = legacyHF(w); if (lh) b = hfHtml(lh); }
        const set = s[w] && s[w]['_set_' + k];
        const needWm = w === 'h' && (k === 'odd' || (k === 'even' && (s.diffOdd || (secs.main || {}).diffOdd))) && watermarkXml && (idx === 0 || b || set || s.link === false);
        if (!b && !set && !needWm) continue;
        const name = (w === 'h' ? 'header' : 'footer') + (hfParts.length + 1) + '.xml'; const part = mkPart(name);
        const width = dims[idx].w - dims[idx].ml - dims[idx].mr;
        const body = (w === 'h' ? watermarkXml : '') + (b ? blocks(b, { style: w === 'h' ? 'Header' : 'Footer' }, { part, width, sectionIdx: () => 0, sectPr: () => '' }) : '') ;
        hfParts.push({ name, part, xml: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:' + (w === 'h' ? 'hdr' : 'ftr') + ' ' + NS + '>' + (body || '<w:p><w:pPr><w:pStyle w:val="' + (w === 'h' ? 'Header' : 'Footer') + '"/></w:pPr></w:p>') + '</w:' + (w === 'h' ? 'hdr' : 'ftr') + '>' });
        const rid = addRel(main, w === 'h' ? 'header' : 'footer', name);
        refs += '<w:' + (w === 'h' ? 'header' : 'footer') + 'Reference w:type="' + ({ odd: 'default', first: 'first', even: 'even' }[k]) + '" r:id="' + rid + '"/>';
        kinds.push(k);
      }
      return refs;
    };
    /* headerReference elements must come before footerReference ones */
    const sortRefs = (r) => (r.match(/<w:headerReference[^>]*\/>/g) || []).join('') + (r.match(/<w:footerReference[^>]*\/>/g) || []).join('');
    const sectPr = (idx) => {
      const s = sectSettings[idx], dm = dims[idx], sec = secs[order[idx]] || {}, sm = secs.main || {};
      const brk = idx > 0 ? box.querySelector('hr[data-sid="' + CSS.escape(order[idx]) + '"]') : null;
      const type = brk && brk.classList.contains('docw-sbc') ? '<w:type w:val="continuous"/>' : '';
      const land = s.orient === 'landscape';
      const cols = sec.cols || (idx === 0 ? l.cols : 0) || 0; const gap = sec.colGap || l.colGap || 36;
      const pb = l.pageBorder ? '<w:pgBorders w:offsetFrom="page"><w:top w:val="single" w:sz="8" w:space="24" w:color="auto"/><w:left w:val="single" w:sz="8" w:space="24" w:color="auto"/><w:bottom w:val="single" w:sz="8" w:space="24" w:color="auto"/><w:right w:val="single" w:sz="8" w:space="24" w:color="auto"/></w:pgBorders>' : '';
      const pn = sec.numStart || sec.numFmt ? '<w:pgNumType' + ({ i: ' w:fmt="lowerRoman"', I: ' w:fmt="upperRoman"', a: ' w:fmt="lowerLetter"', A: ' w:fmt="upperLetter"', '-1-': ' w:fmt="numberInDash"' }[sec.numFmt] || '') + (sec.numStart ? ' w:start="' + sec.numStart + '"' : '') + '/>' : '';
      const title = (sec.diffFirst || (idx === 0 && sm.diffFirst)) ? '<w:titlePg/>' : '';
      return '<w:sectPr>' + sortRefs(hfRefs(idx)) + type + '<w:pgSz w:w="' + Math.round(dm.w * TW) + '" w:h="' + Math.round(dm.h * TW) + '"' + (land ? ' w:orient="landscape"' : '') + '/><w:pgMar w:top="' + Math.round(dm.mt * TW) + '" w:right="' + Math.round(dm.mr * TW) + '" w:bottom="' + Math.round(dm.mb * TW) + '" w:left="' + Math.round((dm.ml - (s.gutter || 0)) * TW) + '" w:header="' + Math.round((dm.hdr || 48) * TW) + '" w:footer="' + Math.round((dm.ftr || 48) * TW) + '" w:gutter="' + Math.round((s.gutter || 0) * TW) + '"/>' + pb + pn + '<w:cols w:space="' + Math.round(gap * TW) + '"' + (cols > 1 ? ' w:num="' + cols + '"' + (l.colRule ? ' w:sep="1"' : '') : '') + '/>' + title + '<w:docGrid w:linePitch="360"/></w:sectPr>';
    };
    let secCounter = 0;
    const X0 = { part: main, width: dims[0].w - dims[0].ml - dims[0].mr, sectionIdx: () => secCounter++, sectPr: (i) => sectPr(i) };
    let body = blocks(box, {}, X0);
    if (pendingAnchors.length) body += '<w:p>' + pendingAnchors.join('') + '</w:p>';
    body += sectPr(order.length - 1);

    /* notes */
    const noteXml = (k) => { const tag = k === 'footnote' ? 'footnote' : 'endnote'; let x = '<w:' + tag + ' w:type="separator" w:id="-1"><w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:separator/></w:r></w:p></w:' + tag + '><w:' + tag + ' w:type="continuationSeparator" w:id="0"><w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:continuationSeparator/></w:r></w:p></w:' + tag + '>'; const part = mkPart(tag + 's.xml'); notes[k].forEach((nt) => { const c = nt.el.cloneNode(true); const s0 = c.querySelector(':scope > sup:first-child'); if (s0) s0.remove(); if (c.firstChild && c.firstChild.nodeType === 3) c.firstChild.data = c.firstChild.data.replace(/^\s+/, ''); x += '<w:' + tag + ' w:id="' + nt.id + '"><w:p><w:pPr><w:pStyle w:val="' + (k === 'footnote' ? 'FootnoteText' : 'EndnoteText') + '"/></w:pPr><w:r><w:rPr><w:rStyle w:val="' + (k === 'footnote' ? 'FootnoteReference' : 'EndnoteReference') + '"/></w:rPr><w:' + tag + 'Ref/></w:r><w:r><w:t xml:space="preserve"> </w:t></w:r>' + inline(c, {}, { part }) + '</w:p></w:' + tag + '>'; }); return { part, xml: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:' + tag + 's ' + NS + '>' + x + '</w:' + tag + 's>' }; };
    const fn = noteXml('footnote'), en = noteXml('endnote');
    addRel(main, 'footnotes', 'footnotes.xml'); addRel(main, 'endnotes', 'endnotes.xml');

    /* comments that were not anchored in the text still travel, attached to the start */
    cmList.forEach((c) => { if (!cmIds.has(c.id)) { const id = commentId(c.id); if (id != null) body = '<w:p><w:commentRangeStart w:id="' + id + '"/><w:commentRangeEnd w:id="' + id + '"/><w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:commentReference w:id="' + id + '"/></w:r></w:p>' + body; } });
    if (cmOut.length) { addRel(main, 'comments', 'comments.xml'); main.rels.push('<Relationship Id="rId' + nRel++ + '" Type="http://schemas.microsoft.com/office/2011/relationships/commentsExtended" Target="commentsExtended.xml"/>'); }

    /* ---------- fonts ---------- */
    const fontsXml = []; const fontPart = mkPart('fontTable.xml'); const fontFiles = []; const embedded = (d.fonts || []).filter((f) => /^data:/.test(f.data || ''));
    const byFam = {}; embedded.forEach((f) => { (byFam[f.family] = byFam[f.family] || []).push(f); });
    Object.keys(byFam).forEach((fam) => {
      let ex = '';
      byFam[fam].forEach((f) => {
        const b = bytesOfDataUrl(f.data); if (!b) return; const sig = String.fromCharCode(b.bytes[0], b.bytes[1], b.bytes[2], b.bytes[3]); if (sig === 'wOFF' || sig === 'wOF2') return;
        const g = DX.guid(); const ob = DX.obfuscate(b.bytes, g); const fname = 'fonts/font' + (fontFiles.length + 1) + '.odttf'; fontFiles.push({ name: 'word/' + fname, data: ob });
        const rid = addRel(fontPart, 'font', fname); const bold = +f.weight >= 600, ital = f.style === 'italic';
        ex += '<w:embed' + (bold && ital ? 'BoldItalic' : bold ? 'Bold' : ital ? 'Italic' : 'Regular') + ' r:id="' + rid + '" w:fontKey="' + g + '"/>';
      });
      if (ex) fontsXml.push('<w:font w:name="' + xe(fam) + '"><w:charset w:val="00"/><w:family w:val="auto"/><w:pitch w:val="variable"/>' + ex + '</w:font>');
    });

    /* ---------- assemble ---------- */
    const baseFont = (d.defaultFont || DP.get('defaultFont') || 'Calibri');
    const styles = DX.stylesXml(baseFont);
    const prot = DP.rx && d.restrict && d.restrict.mode ? '<w:documentProtection w:edit="' + ({ readonly: 'readOnly', tracked: 'trackedChanges', comments: 'comments', forms: 'forms' }[d.restrict.mode] || 'readOnly') + '" w:enforcement="1"/>' : '';
    const settings = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings ' + NS + '>' + (l.pageColor ? '<w:displayBackgroundShape/>' : '') + (fontFiles.length ? '<w:embedTrueTypeFonts/><w:saveSubsetFonts/>' : '') + prot + (d.trackChanges || d.tracking ? '<w:trackRevisions/>' : '') + '<w:defaultTabStop w:val="720"/>' + (anyOdd ? '<w:evenAndOddHeaders/>' : '') + '<w:characterSpacingControl w:val="doNotCompress"/><w:footnotePr><w:footnote w:id="-1"/><w:footnote w:id="0"/></w:footnotePr><w:endnotePr><w:endnote w:id="-1"/><w:endnote w:id="0"/></w:endnotePr><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat><m:mathPr><m:mathFont m:val="Cambria Math"/><m:dispDef/></m:mathPr><w:themeFontLang w:val="en-GB"/></w:settings>';
    const docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NS + '>' + (l.pageColor && hex(l.pageColor) ? '<w:background w:color="' + hex(l.pageColor) + '"/>' : '') + '<w:body>' + body + '</w:body></w:document>';
    addRel(main, 'styles', 'styles.xml'); addRel(main, 'settings', 'settings.xml'); addRel(main, 'fontTable', 'fontTable.xml');
    if (numbering.nums.length) addRel(main, 'numbering', 'numbering.xml');
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' + Array.from(ctypes).map((e) => '<Default Extension="' + e + '" ContentType="image/' + e + '"/>').join('') + (fontFiles.length ? '<Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/>' : '') +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/><Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/><Override PartName="/word/endnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.endnotes+xml"/>' +
      (numbering.nums.length ? '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>' : '') + (cmOut.length ? '<Override PartName="/word/comments.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml"/><Override PartName="/word/commentsExtended.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.commentsExtended+xml"/>' : '') +
      hfParts.map((h) => '<Override PartName="/word/' + h.name + '" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.' + (/^header/.test(h.name) ? 'header' : 'footer') + '+xml"/>').join('') +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>';
    const out = [
      { name: '[Content_Types].xml', data: ct },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + REL + 'officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="' + REL + 'extended-properties" Target="docProps/app.xml"/></Relationships>' },
      { name: 'docProps/core.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + xe(d.title || '') + '</dc:title>' + (d.subject ? '<dc:subject>' + xe(d.subject) + '</dc:subject>' : '') + '<dc:creator>' + xe(d.author || (DP.user ? DP.user().name : '')) + '</dc:creator>' + (d.tags && d.tags.length ? '<cp:keywords>' + xe(d.tags.join(', ')) + '</cp:keywords>' : '') + '<cp:lastModifiedBy>' + xe(DP.user ? DP.user().name : '') + '</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">' + (d.created ? new Date(d.created).toISOString().replace(/\.\d+Z$/, 'Z') : now) + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified>' + (d.final ? '<cp:contentStatus>Final</cp:contentStatus>' : '') + '</cp:coreProperties>' },
      { name: 'docProps/app.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>GSD Docs</Application></Properties>' },
      { name: 'word/document.xml', data: docXml },
      { name: 'word/_rels/document.xml.rels', data: relsXml(main) },
      { name: 'word/styles.xml', data: styles },
      { name: 'word/settings.xml', data: settings },
      { name: 'word/fontTable.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:fonts ' + NS + '><w:font w:name="' + xe(baseFont) + '"/><w:font w:name="Cambria Math"/>' + fontsXml.join('') + '</w:fonts>' },
      { name: 'word/footnotes.xml', data: fn.xml }, { name: 'word/endnotes.xml', data: en.xml },
    ];
    if (fontPart.rels.length) out.push({ name: 'word/_rels/fontTable.xml.rels', data: relsXml(fontPart) });
    [fn, en].forEach((x) => { if (x.part.rels.length) out.push({ name: 'word/_rels/' + x.part.name + '.rels', data: relsXml(x.part) }); });
    if (numbering.nums.length) out.push({ name: 'word/numbering.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering ' + NS + '>' + numbering.abs.map((a) => a.xml).join('') + numbering.nums.join('') + '</w:numbering>' });
    if (cmOut.length) { out.push({ name: 'word/comments.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:comments ' + NS + '>' + cmOut.join('') + '</w:comments>' }); out.push({ name: 'word/commentsExtended.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w15:commentsEx ' + NS + '>' + cmEx.join('') + '</w15:commentsEx>' }); }
    hfParts.forEach((h) => { out.push({ name: 'word/' + h.name, data: h.xml }); if (h.part.rels.length) out.push({ name: 'word/_rels/' + h.name + '.rels', data: relsXml(h.part) }); });
    media.forEach((m) => out.push(m)); fontFiles.forEach((f) => out.push(f));
    return K.exp.zip(out, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  };

  DX.guid = () => { const h = () => Math.floor(Math.random() * 16).toString(16).toUpperCase(); const s = (n) => Array.from({ length: n }, h).join(''); return '{' + s(8) + '-' + s(4) + '-' + s(4) + '-' + s(4) + '-' + s(12) + '}'; };
  /* ECMA-376 part 1, 17.8.1: XOR the first 32 bytes with the key from the GUID, read backwards */
  DX.fontKey = (g) => { const hx = g.replace(/[{}-]/g, ''); const k = new Uint8Array(16); for (let i = 0; i < 16; i++) k[i] = parseInt(hx.substr(30 - i * 2, 2), 16); return k; };
  DX.obfuscate = (bytes, g) => { const k = DX.fontKey(g); const o = new Uint8Array(bytes); for (let i = 0; i < 32 && i < o.length; i++) o[i] ^= k[i % 16]; return o; };

  DX.stylesXml = (font) => {
    const f = xe(font);
    const ps = (id, name, extra, based = 'Normal', next = 'Normal') => '<w:style w:type="paragraph" w:styleId="' + id + '"><w:name w:val="' + name + '"/><w:basedOn w:val="' + based + '"/><w:next w:val="' + next + '"/><w:qFormat/>' + extra + '</w:style>';
    const head = (n, sz, color, before) => ps('Heading' + n, 'heading ' + n, '<w:uiPriority w:val="9"/><w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="' + before + '" w:after="80"/><w:outlineLvl w:val="' + (n - 1) + '"/></w:pPr><w:rPr><w:b/><w:color w:val="' + color + '"/><w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/></w:rPr>');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ' + NS + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="' + f + '" w:hAnsi="' + f + '" w:eastAsia="' + f + '" w:cs="' + f + '"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-GB" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
      head(1, 36, '1F2937', 360) + head(2, 30, '1F2937', 280) + head(3, 26, '1F2937', 240) + head(4, 24, '374151', 200) + head(5, 22, '374151', 200) + head(6, 22, '4B5563', 200) +
      ps('Title', 'Title', '<w:pPr><w:spacing w:after="120"/></w:pPr><w:rPr><w:sz w:val="56"/></w:rPr>') +
      ps('Quote', 'Quote', '<w:pPr><w:ind w:left="567"/></w:pPr><w:rPr><w:i/><w:color w:val="4A505C"/></w:rPr>') +
      ps('Code', 'Code', '<w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F1F2F4"/><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/><w:sz w:val="19"/></w:rPr>') +
      ps('ListParagraph', 'List Paragraph', '<w:pPr><w:spacing w:after="60"/><w:ind w:left="720"/><w:contextualSpacing/></w:pPr>') +
      ps('Caption', 'caption', '<w:rPr><w:i/><w:color w:val="44546A"/><w:sz w:val="18"/></w:rPr>') +
      ps('Header', 'header', '<w:pPr><w:tabs><w:tab w:val="center" w:pos="4513"/><w:tab w:val="right" w:pos="9026"/></w:tabs><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>') +
      ps('Footer', 'footer', '<w:pPr><w:tabs><w:tab w:val="center" w:pos="4513"/><w:tab w:val="right" w:pos="9026"/></w:tabs><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>') +
      ps('FootnoteText', 'footnote text', '<w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:rPr><w:sz w:val="20"/></w:rPr>') +
      ps('EndnoteText', 'endnote text', '<w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:rPr><w:sz w:val="20"/></w:rPr>') +
      ps('CommentText', 'annotation text', '<w:rPr><w:sz w:val="20"/></w:rPr>') +
      '<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/></w:style>' +
      '<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="1F5BD8"/><w:u w:val="single"/></w:rPr></w:style>' +
      '<w:style w:type="character" w:styleId="FootnoteReference"><w:name w:val="footnote reference"/><w:rPr><w:vertAlign w:val="superscript"/></w:rPr></w:style>' +
      '<w:style w:type="character" w:styleId="EndnoteReference"><w:name w:val="endnote reference"/><w:rPr><w:vertAlign w:val="superscript"/></w:rPr></w:style>' +
      '<w:style w:type="character" w:styleId="CommentReference"><w:name w:val="annotation reference"/><w:rPr><w:sz w:val="16"/></w:rPr></w:style>' +
      '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>' +
      '<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:basedOn w:val="TableNormal"/><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:style></w:styles>';
  };

  /* ======================================================================
     READER
     ====================================================================== */
  const kids = (el, name) => (el ? Array.from(el.children).filter((c) => c.localName === name) : []);
  const kid = (el, name) => (el ? Array.from(el.children).find((c) => c.localName === name) || null : null);
  const at = (el, name) => { if (!el) return null; for (const a of Array.from(el.attributes)) if (a.localName === name) return a.value; return null; };
  const all = (el, name) => (el ? Array.from(el.getElementsByTagNameNS('*', name)) : []);
  const onOff = (pr, name) => { const e = kid(pr, name); if (!e) return null; const v = at(e, 'val'); return !(v === '0' || v === 'false' || v === 'off' || v === 'none'); };
  const twPx = (v) => (v == null ? null : Math.round(+v / TW * 100) / 100);

  DX.read = async (buf, name) => {
    const z = await K.imp.unzip(buf);
    const xml = async (p) => { try { return await z.xml(p); } catch (e) { return null; } };
    const doc = await xml('word/document.xml'); if (!doc) throw new Error('This does not look like a Word document (word/document.xml is missing).');
    const relsOf = async (part) => { const p = part.replace(/([^/]+)$/, '_rels/$1.rels'); const r = await xml(p); const out = {}; all(r, 'Relationship').forEach((x) => { out[at(x, 'Id')] = { target: at(x, 'Target'), type: at(x, 'Type') || '', ext: at(x, 'TargetMode') === 'External' }; }); return out; };
    const resolve = (base, t) => { if (/^\//.test(t)) return t.slice(1); const parts = base.split('/'); parts.pop(); t.split('/').forEach((s) => { if (s === '..') parts.pop(); else if (s !== '.') parts.push(s); }); return parts.join('/'); };
    const stats = { images: 0, skipped: 0, comments: 0, changes: 0, notes: 0, equations: 0, fields: 0, controls: 0 };
    const mime = { png: 'image/png', jpeg: 'image/jpeg', jpg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml', tif: 'image/tiff', tiff: 'image/tiff', webp: 'image/webp', emf: '', wmf: '' };
    const imgCache = {};
    const imageUrl = async (path) => { if (imgCache[path] !== undefined) return imgCache[path]; const ext = (path.split('.').pop() || '').toLowerCase(); const m = mime[ext]; const b = m ? await z.bytes(path) : null; if (!b || b.length > 12 * 1048576) { stats.skipped++; imgCache[path] = null; return null; } stats.images++; imgCache[path] = 'data:' + m + ';base64,' + toB64(b); return imgCache[path]; };

    /* styles */
    const sd = await xml('word/styles.xml'); const styles = {};
    all(sd, 'style').forEach((s) => { const id = at(s, 'styleId'); const nm = (at(kid(s, 'name'), 'val') || id || '').toLowerCase(); const ppr = kid(s, 'pPr'); const ol = kid(ppr, 'outlineLvl'); const np = kid(ppr, 'numPr'); styles[id] = { name: nm, type: at(s, 'type'), based: at(kid(s, 'basedOn'), 'val'), outline: ol ? +at(ol, 'val') : null, num: np ? { id: at(kid(np, 'numId'), 'val'), lvl: +(at(kid(np, 'ilvl'), 'val') || 0) } : null, rPr: kid(s, 'rPr'), pPr: ppr }; });
    const headingOf = (sid) => { let s = styles[sid], g = 0; while (s && g++ < 8) { const m = /^heading (\d)$/.exec(s.name); if (m) return +m[1]; if (s.outline != null && s.outline < 6) return s.outline + 1; if (s.name === 'title') return 'title'; s = styles[s.based]; } if (!styles[sid] && sid) { const m = /^heading\s*(\d)$/i.exec(sid); if (m && +m[1] >= 1 && +m[1] <= 6) return +m[1]; if (/^title$/i.test(sid)) return 'title'; } return null; };
    const styleIs = (sid, re) => { let s = styles[sid], g = 0; while (s && g++ < 8) { if (re.test(s.name)) return true; s = styles[s.based]; } return false; };
    /* numbering */
    const nd = await xml('word/numbering.xml'); const nums = {};
    if (nd) { const abs = {}; all(nd, 'abstractNum').forEach((a) => { const lv = {}; kids(a, 'lvl').forEach((v) => { lv[at(v, 'ilvl')] = { fmt: at(kid(v, 'numFmt'), 'val') || 'bullet', start: +(at(kid(v, 'start'), 'val') || 1), text: at(kid(v, 'lvlText'), 'val') || '' }; }); abs[at(a, 'abstractNumId')] = lv; }); all(nd, 'num').forEach((n) => { const base = abs[at(kid(n, 'abstractNumId'), 'val')] || {}; const lv = JSON.parse(JSON.stringify(base)); kids(n, 'lvlOverride').forEach((o) => { const so = kid(o, 'startOverride'); if (so && lv[at(o, 'ilvl')]) lv[at(o, 'ilvl')].start = +at(so, 'val'); }); nums[at(n, 'numId')] = lv; }); }
    /* comments */
    const cmDoc = await xml('word/comments.xml'); const cmEx = await xml('word/commentsExtended.xml');
    const comments = {}; const paraOf = {};
    all(cmDoc, 'comment').forEach((c) => { const id = at(c, 'id'); const ps = all(c, 'p'); const pid = ps.length ? at(ps[ps.length - 1], 'paraId') : null; comments[id] = { id: 'cm' + id + Math.random().toString(36).slice(2, 6), a: at(c, 'author') || 'Author', t: at(c, 'date') ? Date.parse(at(c, 'date')) || Date.now() : Date.now(), text: ps.map((p) => all(p, 't').map((t) => t.textContent).join('')).join('\n'), replies: [], done: false, mentions: [], pid }; if (pid) paraOf[pid] = id; });
    all(cmEx, 'commentEx').forEach((e) => { const pid = at(e, 'paraId'), parent = at(e, 'paraIdParent'), done = at(e, 'done') === '1'; const id = paraOf[pid]; if (id == null) return; comments[id].done = done; if (parent && paraOf[parent] != null) comments[id].parent = paraOf[parent]; });
    Object.keys(comments).forEach((id) => { const c = comments[id]; if (c.parent != null && comments[c.parent]) { comments[c.parent].replies.push({ a: c.a, t: c.t, text: c.text }); c.isReply = true; } });

    /* ---------- runs ---------- */
    const runStyle = (pr, rstyle) => {
      const css = []; let open = '', close = '';
      const wrap = (t) => { open += '<' + t + '>'; close = '</' + t + '>' + close; };
      const prs = [rstyle && rstyle !== 'Hyperlink' && styles[rstyle] ? styles[rstyle].rPr : null, pr].filter(Boolean);
      const get = (n) => { for (let i = prs.length - 1; i >= 0; i--) { const v = onOff(prs[i], n); if (v !== null) return v; } return null; };
      const val = (n, a = 'val') => { for (let i = prs.length - 1; i >= 0; i--) { const e = kid(prs[i], n); if (e) return at(e, a); } return null; };
      if (get('b')) wrap('b'); if (get('i')) wrap('i');
      const u = val('u'); if (u && u !== 'none') { if (u === 'single') wrap('u'); else css.push('text-decoration:underline ' + (u === 'double' ? 'double' : /dot/.test(u) ? 'dotted' : /wave/.test(u) ? 'wavy' : /dash/.test(u) ? 'dashed' : 'solid')); }
      if (get('strike') || get('dstrike')) wrap('s');
      const va = val('vertAlign'); if (va === 'superscript') wrap('sup'); else if (va === 'subscript') wrap('sub');
      const color = val('color'); if (color && color !== 'auto' && color !== '000000' && !(rstyle === 'Hyperlink')) css.push('color:#' + color);
      const hl = val('highlight'); if (hl && HL[hl]) { open = '<mark' + (hl === 'yellow' ? '' : ' style="background-color:#' + HL[hl] + '"') + '>' + open; close += '</mark>'; }
      const shd = val('shd', 'fill'); if (shd && shd !== 'auto' && shd !== 'FFFFFF') css.push('background-color:#' + shd);
      const sz = val('sz'); if (sz && +sz !== 22) css.push('font-size:' + (+sz / 2) + 'pt');
      const font = val('rFonts', 'ascii') || val('rFonts', 'hAnsi'); if (font && !/^(Calibri|Times New Roman|Arial|Cambria)$/.test(font) || (font && /Consolas|Courier/.test(font))) css.push('font-family:"' + font.replace(/"/g, '') + '"');
      if (get('caps')) css.push('text-transform:uppercase'); if (get('smallCaps')) css.push('font-variant:small-caps');
      const spc = val('spacing'); if (spc && +spc) css.push('letter-spacing:' + (+spc / 20) + 'pt');
      const sc = val('w'); if (sc && +sc !== 100) css.push('font-stretch:' + sc + '%');
      const pos = val('position'); if (pos && +pos) css.push('position:relative;top:' + (-pos / 2) + 'pt');
      if (get('vanish')) css.push('display:none');
      if (css.length) { open = '<span style="' + css.join(';') + '">' + open; close += '</span>'; }
      return { open, close };
    };
    /* OMML to LaTeX for the equation editor */
    const om = (el) => {
      if (!el) return '';
      const ch = (n) => om(kid(el, n));
      const seq = () => Array.from(el.children).map(om).join('');
      const brace = (s) => (s.length === 1 ? s : '{' + s + '}');
      const SYM = { '∑': '\\sum', '∏': '\\prod', '∫': '\\int', '∬': '\\iint', '∭': '\\iiint', '∮': '\\oint', '⋃': '\\bigcup', '⋂': '\\bigcap', 'α': '\\alpha ', 'β': '\\beta ', 'γ': '\\gamma ', 'δ': '\\delta ', 'ε': '\\epsilon ', 'θ': '\\theta ', 'λ': '\\lambda ', 'μ': '\\mu ', 'π': '\\pi ', 'σ': '\\sigma ', 'φ': '\\phi ', 'ω': '\\omega ', 'Δ': '\\Delta ', 'Σ': '\\Sigma ', 'Ω': '\\Omega ', '∞': '\\infty ', '≤': '\\le ', '≥': '\\ge ', '≠': '\\ne ', '±': '\\pm ', '×': '\\times ', '÷': '\\div ', '→': '\\to ', '∈': '\\in ', '⋅': '\\cdot ', '·': '\\cdot ', '∂': '\\partial ', '∇': '\\nabla ', '≈': '\\approx ', '…': '\\ldots ' };
      switch (el.localName) {
        case 'oMath': case 'oMathPara': case 'e': case 'num': case 'den': case 'sub': case 'sup': case 'deg': case 'lim': case 'fName': return seq();
        case 'r': return all(el, 't').map((t) => Array.from(t.textContent).map((c) => SYM[c] || (/[{}#%&_$]/.test(c) ? '\\' + c : c)).join('')).join('');
        case 'f': return '\\frac{' + ch('num') + '}{' + ch('den') + '}';
        case 'sSup': return brace(ch('e')) + '^' + brace(ch('sup'));
        case 'sSub': return brace(ch('e')) + '_' + brace(ch('sub'));
        case 'sSubSup': return brace(ch('e')) + '_' + brace(ch('sub')) + '^' + brace(ch('sup'));
        case 'sPre': return '{}_' + brace(ch('sub')) + '^' + brace(ch('sup')) + brace(ch('e'));
        case 'rad': { const dg = ch('deg'); const hide = onOff(kid(el, 'radPr'), 'degHide'); return '\\sqrt' + (dg && !hide ? '[' + dg + ']' : '') + '{' + ch('e') + '}'; }
        case 'nary': { const pr = kid(el, 'naryPr'); const c = at(kid(pr, 'chr'), 'val') || '∫'; const s = ch('sub'), p = ch('sup'); return (SYM[c] || c) + (s ? '_' + brace(s) : '') + (p ? '^' + brace(p) : '') + ' ' + ch('e'); }
        case 'd': { const pr = kid(el, 'dPr'); const b = at(kid(pr, 'begChr'), 'val'), e = at(kid(pr, 'endChr'), 'val'); const L = b == null ? '(' : b || '.', R = e == null ? ')' : e || '.'; const m = { '{': '\\{', '}': '\\}', '|': '|', '‖': '\\|', '⟨': '\\langle', '⟩': '\\rangle', '⌊': '\\lfloor', '⌋': '\\rfloor', '⌈': '\\lceil', '⌉': '\\rceil' }; return '\\left' + (m[L] || L) + kids(el, 'e').map(om).join(',') + '\\right' + (m[R] || R); }
        case 'm': { const rows = kids(el, 'mr').map((r) => kids(r, 'e').map(om).join(' & ')); return '\\begin{matrix}' + rows.join(' \\\\ ') + '\\end{matrix}'; }
        case 'eqArr': return '\\begin{aligned}' + kids(el, 'e').map(om).join(' \\\\ ') + '\\end{aligned}';
        case 'acc': { const c = at(kid(kid(el, 'accPr'), 'chr'), 'val') || '̂'; const m = { '̂': '\\hat', '̃': '\\tilde', '̄': '\\bar', '⃗': '\\vec', '̇': '\\dot', '̈': '\\ddot', '̌': '\\check', '́': '\\acute', '̀': '\\grave', '̆': '\\breve' }; return (m[c] || '\\hat') + '{' + ch('e') + '}'; }
        case 'bar': return (at(kid(kid(el, 'barPr'), 'pos'), 'val') === 'bot' ? '\\underline{' : '\\overline{') + ch('e') + '}';
        case 'func': { const f = ch('fName').replace(/^\\?(sin|cos|tan|log|ln|exp|lim|max|min|sec|csc|cot|sinh|cosh|tanh|det)/, '\\$1'); return f + ' ' + ch('e'); }
        case 'limLow': return ch('e') + '_' + brace(ch('lim')); case 'limUpp': return ch('e') + '^' + brace(ch('lim'));
        case 'groupChr': { const c = at(kid(kid(el, 'groupChrPr'), 'chr'), 'val') || '⏟'; return (c === '⏞' ? '\\overbrace{' : '\\underbrace{') + ch('e') + '}'; }
        case 'box': case 'borderBox': case 'phant': return ch('e');
        default: return Array.from(el.children).filter((c) => !/Pr$/.test(c.localName)).map(om).join('');
      }
    };
    DX.ommlToTex = om;
    const mathHtml = (el, display) => { stats.equations++; const tex = om(el).replace(/\s+/g, ' ').trim(); if (DP.math && DP.math.markup) { try { return DP.math.markup(tex, display); } catch (e) { /* fall through */ } } return '<span class="eq" data-tex="' + esc(tex) + '">' + esc(tex) + '</span>'; };

    /* ---------- parts with their own relationships ---------- */
    const makeReader = async (partName) => {
      const rels = await relsOf(partName);
      let fieldStack = []; const openComments = new Set(); const pendingNotes = [];
      const sdtType = (pr) => { if (!pr) return 'rich'; if (kid(pr, 'checkbox')) return 'check'; if (kid(pr, 'dropDownList')) return 'drop'; if (kid(pr, 'comboBox')) return 'combo'; if (kid(pr, 'date')) return 'date'; if (kid(pr, 'picture')) return 'pic'; if (kid(pr, 'repeatingSection')) return 'rep'; if (kid(pr, 'text')) return 'text'; return 'rich'; };
      const sdtData = (pr) => { const t = sdtType(pr); const d = { type: t, title: at(kid(pr, 'alias'), 'val') || '', tag: at(kid(pr, 'tag'), 'val') || '' }; const lk = at(kid(pr, 'lock'), 'val'); if (lk) d.lock = { sdtLocked: 'control', contentLocked: 'content', sdtContentLocked: 'both' }[lk] || 'control'; const lst = kid(pr, 'dropDownList') || kid(pr, 'comboBox'); if (lst) d.items = kids(lst, 'listItem').map((i) => at(i, 'displayText') || at(i, 'value')); if (t === 'check') { const c = all(pr, 'checked')[0]; d.checked = c ? at(c, 'val') === '1' || at(c, 'val') === 'true' : false; } const dt = kid(pr, 'date'); if (dt) { const fd = at(dt, 'fullDate'); if (fd) d.value = fd.slice(0, 10); d.fmt = at(kid(dt, 'dateFormat'), 'val') || 'd MMMM yyyy'; } return d; };
      const ccOpen = (d, empty, block) => { stats.controls++; const tag = block ? 'div' : 'span'; return '<' + tag + ' class="cc cc-' + d.type + '" data-cc="' + esc(JSON.stringify(d)) + '"' + (d.title ? ' data-title="' + esc(d.title) + '"' : '') + (empty ? ' data-empty="1"' : '') + (/^(check|drop|date|pic)$/.test(d.type) ? ' contenteditable="false"' : '') + '>'; };
      /* run contents */
      const runHtml = async (r, ctx) => {
        let out = '';
        const pr = kid(r, 'rPr'); const rs = at(kid(pr, 'rStyle'), 'val');
        for (const c of Array.from(r.children)) {
          const l = c.localName;
          if (l === 'fldChar') { const t = at(c, 'fldCharType'); if (t === 'begin') fieldStack.push({ code: '', res: '', phase: 'code', depth: fieldStack.length }); else if (t === 'separate' && fieldStack.length) fieldStack[fieldStack.length - 1].phase = 'res'; else if (t === 'end' && fieldStack.length) { const f = fieldStack.pop(); const html = fieldHtml(f.code.trim(), f.res); if (fieldStack.length) { const p = fieldStack[fieldStack.length - 1]; if (p.phase === 'code') p.code += '{ ' + f.code.trim() + ' }'; else p.res += html; } else out += html; } continue; }
          if (l === 'instrText' || l === 'delInstrText') { if (fieldStack.length) fieldStack[fieldStack.length - 1].code += c.textContent; continue; }
          let piece = '';
          if (l === 't' || l === 'delText') piece = esc(c.textContent);
          else if (l === 'tab' || l === 'ptab') piece = '\t';
          else if (l === 'br' || l === 'cr') piece = at(c, 'type') === 'page' ? '<!--PB-->' : at(c, 'type') === 'column' ? '<br>' : '<br>';
          else if (l === 'noBreakHyphen') piece = '‑'; else if (l === 'softHyphen') piece = '­';
          else if (l === 'sym') { const code = parseInt(at(c, 'char') || '0', 16); piece = esc(String.fromCharCode(code >= 0xf000 ? code - 0xf000 : code)); }
          else if (l === 'footnoteReference' || l === 'endnoteReference') { const k = l === 'footnoteReference' ? 'footnote' : 'endnote'; const id = at(c, 'id'); pendingNotes.push({ k, id }); stats.notes++; piece = '<!--NOTE:' + k + ':' + id + '-->'; }
          else if (l === 'commentReference' || l === 'annotationRef' || l === 'footnoteRef' || l === 'endnoteRef' || l === 'separator' || l === 'continuationSeparator' || l === 'lastRenderedPageBreak') continue;
          else if (l === 'drawing' || l === 'pict' || l === 'object' || l === 'AlternateContent') piece = await drawingHtml(l === 'AlternateContent' ? (kid(c, 'Choice') || kid(c, 'Fallback')) : c, ctx);
          else continue;
          if (!piece) continue;
          if (fieldStack.length) { const f = fieldStack[fieldStack.length - 1]; if (f.phase === 'res') { const s = runStyle(pr, rs); f.res += s.open + piece + s.close; } continue; }
          out += piece;
        }
        if (!out) return '';
        if (/^<!--NOTE/.test(out) || /^<img|^<div class="tbx/.test(out)) return out;
        const s = runStyle(pr, rs);
        return s.open + out + s.close;
      };
      const fieldHtml = (code, res) => {
        stats.fields++;
        const name = (code.split(/\s+/)[0] || '').toUpperCase();
        if (name === 'HYPERLINK') { const m = /HYPERLINK\s+(?:\\l\s+)?"([^"]+)"/i.exec(code); const anchor = /\\l/.test(code); if (m) return '<a href="' + esc(anchor ? '#' + m[1] : m[1]) + '">' + res + '</a>'; return res; }
        if (/^(TOC|INDEX|BIBLIOGRAPHY|CITATION|ADDIN|EQ|SHAPE|INCLUDEPICTURE|FORMTEXT|FORMCHECKBOX|FORMDROPDOWN|PRIVATE|GOTOBUTTON|MACROBUTTON)$/.test(name) || !name) return res;
        return '<span class="dp-fld" contenteditable="false" data-field="' + esc(code) + '">' + (res.replace(/<[^>]+>/g, '') || '') + '</span>';
      };
      const drawingHtml = async (c, ctx) => {
        const blip = all(c, 'blip')[0] || all(c, 'imagedata')[0];
        const tb = all(c, 'txbxContent')[0];
        const ext = all(c, 'extent')[0]; const vshape = all(c, 'shape')[0];
        let w = ext ? Math.round(+at(ext, 'cx') / EMU) : null, h = ext ? Math.round(+at(ext, 'cy') / EMU) : null;
        if (!w && vshape) { const st = at(vshape, 'style') || ''; const mw = /width:([\d.]+)(pt|px)/.exec(st), mh = /height:([\d.]+)(pt|px)/.exec(st); if (mw) w = Math.round(+mw[1] * (mw[2] === 'pt' ? 4 / 3 : 1)); if (mh) h = Math.round(+mh[1] * (mh[2] === 'pt' ? 4 / 3 : 1)); }
        const anchorEl = all(c, 'anchor')[0];
        let wrapMode = 'inline', side = '';
        if (anchorEl) { wrapMode = kid(anchorEl, 'wrapSquare') ? 'square' : kid(anchorEl, 'wrapTight') ? 'tight' : kid(anchorEl, 'wrapThrough') ? 'through' : kid(anchorEl, 'wrapTopAndBottom') ? 'topbottom' : at(anchorEl, 'behindDoc') === '1' ? 'behind' : 'front'; const al = all(kid(anchorEl, 'positionH'), 'align')[0]; side = al && al.textContent === 'right' ? 'right' : 'left'; }
        const fl = wrapMode === 'inline' ? '' : wrapMode === 'topbottom' ? 'display:block;margin:6px auto;' : wrapMode === 'behind' || wrapMode === 'front' ? 'float:' + side + ';margin:0 12px 6px 0;' : 'float:' + side + ';margin:4px ' + (side === 'right' ? '0 6px 14px' : '14px 6px 0') + ';';
        if (tb && !blip) {
          const inner = await blocksHtml(tb, ctx);
          const sp = all(c, 'spPr')[0]; const fill = sp && all(kid(sp, 'solidFill'), 'srgbClr')[0]; const ln = sp && kid(sp, 'ln'); const lc = ln && all(ln, 'srgbClr')[0];
          const st = 'border:' + (ln && kid(ln, 'noFill') ? '0' : '1px solid #' + (lc ? at(lc, 'val') : '555')) + ';background:' + (fill ? '#' + at(fill, 'val') : sp && kid(sp, 'noFill') ? 'transparent' : '#fff') + ';width:' + (w || 220) + 'px;height:' + (h || 110) + 'px;padding:4px 8px;box-sizing:border-box;' + (fl || 'float:left;margin:4px 14px 8px 0;');
          return '<div class="tbx fl-obj" data-tb="t' + Math.random().toString(36).slice(2, 7) + '" data-wrap="' + (wrapMode === 'inline' ? 'square' : wrapMode) + '" style="' + st + '">' + (inner || '<p><br></p>') + '</div>';
        }
        const id = blip && (at(blip, 'embed') || at(blip, 'id') || at(blip, 'link'));
        if (!id || !rels[id] || rels[id].ext) return '';
        const url = await imageUrl(resolve(partName, rels[id].target)); if (!url) return '';
        const alt = at(all(c, 'docPr')[0], 'descr') || at(all(c, 'docPr')[0], 'title') || '';
        const src = all(c, 'srcRect')[0]; let crop = '';
        if (src && ['l', 't', 'r', 'b'].some((k) => +at(src, k))) crop = ' data-crop="' + esc(JSON.stringify({ l: +(at(src, 'l') || 0) / 1000, t: +(at(src, 't') || 0) / 1000, r: +(at(src, 'r') || 0) / 1000, b: +(at(src, 'b') || 0) / 1000 })) + '"';
        return '<img src="' + url + '" alt="' + esc(alt) + '"' + (w ? ' width="' + w + '"' : '') + (h ? ' height="' + h + '"' : '') + (wrapMode !== 'inline' ? ' data-wrap="' + wrapMode + '" class="fl-obj"' : '') + crop + ' style="' + (w ? 'width:' + w + 'px;' : '') + (h ? 'height:' + h + 'px;' : '') + fl + '">';
      };
      /* paragraph contents */
      const inlineHtml = async (el, ctx) => {
        let out = '';
        for (const c of Array.from(el.children)) {
          const l = c.localName;
          const wrapC = (h) => { if (!h || !openComments.size) return h; let x = h; openComments.forEach((cid) => { if (comments[cid] && !comments[cid].isReply) x = '<span class="cm" data-cm="' + esc(comments[cid].id) + '">' + x + '</span>'; }); return x; };
          if (l === 'r') out += wrapC(await runHtml(c, ctx));
          else if (l === 'ins' || l === 'moveTo' || l === 'del' || l === 'moveFrom') { const inner = await inlineHtml(c, ctx); if (!inner) continue; stats.changes++; const tag = l === 'ins' || l === 'moveTo' ? 'ins' : 'del'; out += '<' + tag + ' class="tc-' + tag + '" data-a="' + esc(at(c, 'author') || 'Author') + '" data-t="' + (Date.parse(at(c, 'date') || '') || Date.now()) + '" data-tc="tc' + Math.random().toString(36).slice(2, 9) + '">' + inner + '</' + tag + '>'; }
          else if (l === 'hyperlink') { const inner = await inlineHtml(c, ctx); const id = at(c, 'id'), an = at(c, 'anchor'); const href = id && rels[id] ? rels[id].target : an ? '#' + an : ''; out += href && /^(https?:|mailto:|tel:|ftp:|#)/i.test(href) ? '<a href="' + esc(href) + '">' + inner + '</a>' : inner; }
          else if (l === 'fldSimple') { const inner = await inlineHtml(c, ctx); out += fieldHtml((at(c, 'instr') || '').trim(), inner); }
          else if (l === 'bookmarkStart') { const n = at(c, 'name'); if (n && !/^_(Toc|GoBack|Ref|Hlk)/.test(n)) out += '<a class="docw-bm" id="' + esc(n) + '" data-bm="' + esc(n) + '"></a>'; }
          else if (l === 'commentRangeStart') { const id = at(c, 'id'); if (comments[id]) { openComments.add(id); stats.comments++; } }
          else if (l === 'commentRangeEnd') openComments.delete(at(c, 'id'));
          else if (l === 'oMath') out += mathHtml(c, false);
          else if (l === 'oMathPara') out += kids(c, 'oMath').map((m) => mathHtml(m, true)).join('');
          else if (l === 'sdt') { const pr = kid(c, 'sdtPr'); const d = sdtData(pr); const inner = await inlineHtml(kid(c, 'sdtContent') || c, ctx); out += ccOpen(d, !!kid(pr, 'showingPlcHdr'), false) + (d.type === 'check' ? (d.checked ? '☒' : '☐') : inner) + '</span>'; }
          else if (l === 'smartTag' || l === 'customXml' || l === 'dir' || l === 'bdo') out += await inlineHtml(kid(c, 'sdtContent') || c, ctx);
          else if (l === 'AlternateContent') out += await inlineHtml(kid(c, 'Choice') || kid(c, 'Fallback') || c, ctx);
        }
        return out;
      };
      const paraHtml = async (p, ctx) => {
        const ppr = kid(p, 'pPr'); const sid = at(kid(ppr, 'pStyle'), 'val') || '';
        let inner = await inlineHtml(p, ctx);
        /* footnote markers */
        inner = inner.replace(/<!--NOTE:(\w+):(-?\d+)-->/g, (m, k, id) => { const n = ctx.noteNo(k, id); return '<sup class="docw-ref" data-note="' + k + n + '"><a href="#' + k + '-' + n + '">' + (k === 'footnote' ? n : String.fromCharCode(96 + ((n - 1) % 26) + 1)) + '</a></sup>'; });
        const css = [];
        const jc = at(kid(ppr, 'jc'), 'val') || (styles[sid] && at(kid(styles[sid].pPr, 'jc'), 'val')); const al = { center: 'center', right: 'right', end: 'right', both: 'justify', distribute: 'justify' }[jc]; if (al) css.push('text-align:' + al);
        const ind = kid(ppr, 'ind'); const numPr = kid(ppr, 'numPr') || (styles[sid] && styles[sid].num ? 1 : null);
        if (ind && !numPr) { const lft = +(at(ind, 'left') || at(ind, 'start') || 0), fl = +(at(ind, 'firstLine') || 0), hg = +(at(ind, 'hanging') || 0), rt = +(at(ind, 'right') || at(ind, 'end') || 0); if (lft) css.push('margin-left:' + twPx(lft) + 'px'); if (rt) css.push('margin-right:' + twPx(rt) + 'px'); if (fl) css.push('text-indent:' + twPx(fl) + 'px'); else if (hg) css.push('text-indent:-' + twPx(hg) + 'px'); }
        const sp = kid(ppr, 'spacing'); if (sp) { const b = at(sp, 'before'), a = at(sp, 'after'), ln = at(sp, 'line'), rule = at(sp, 'lineRule'); if (b != null && +b) css.push('margin-top:' + twPx(b) + 'px'); if (a != null && +a !== 160) css.push('margin-bottom:' + twPx(a) + 'px'); if (ln && (!rule || rule === 'auto') && +ln !== 240 && +ln !== 276 && +ln !== 259) css.push('line-height:' + Math.round((+ln / 240) * 100) / 100); else if (ln && rule && rule !== 'auto') css.push('line-height:' + twPx(ln) + 'px'); }
        const shd = at(kid(ppr, 'shd'), 'fill'); if (shd && shd !== 'auto' && shd !== 'FFFFFF') css.push('background-color:#' + shd);
        const bdr = kid(ppr, 'pBdr'); const bl = kid(bdr, 'left'); if (bl && at(bl, 'val') !== 'nil' && at(bl, 'val') !== 'none') css.push('border-left:' + Math.max(1, Math.round(+(at(bl, 'sz') || 4) / 6)) + 'px solid #' + ((at(bl, 'color') || '888888').replace('auto', '888888')) + ';padding-left:8px');
        const bb = kid(bdr, 'bottom'); if (bb && at(bb, 'val') !== 'nil' && !inner.replace(/<[^>]+>/g, '').trim()) return { hr: true };
        if (onOff(ppr, 'pageBreakBefore')) css.push('break-before:page');
        if (onOff(ppr, 'bidi')) css.push('direction:rtl');
        const style = css.length ? ' style="' + css.join(';') + '"' : '';
        const h = headingOf(sid);
        const quote = styleIs(sid, /quote/); const code = styleIs(sid, /code|source|html preformatted|plain text|macro/); const caption = styleIs(sid, /caption/);
        let num = null; const np = kid(ppr, 'numPr');
        if (np && kid(np, 'numId')) num = { id: at(kid(np, 'numId'), 'val'), lvl: +(at(kid(np, 'ilvl'), 'val') || 0) }; else if (styles[sid] && styles[sid].num) num = styles[sid].num;
        if (num && num.id === '0') num = null;
        const sect = kid(ppr, 'sectPr');
        return { h, quote, code, caption, num, inner, style, sect, empty: !inner.replace(/<(?!img|span class="eq|div class="eq|div class="tbx|span class="cc)[^>]+>/g, '').replace(/&nbsp;|\s/g, '') && !/<img|class="eq|class="tbx|class="cc/.test(inner), title: h === 'title' };
      };
      /* tables */
      const tableHtml = async (t, ctx) => {
        const rows = kids(t, 'tr'); const grid = kids(kid(t, 'tblGrid'), 'gridCol').map((g) => twPx(at(g, 'w')));
        const cells = rows.map((tr) => { let col = 0; return kids(tr, 'tc').concat(kids(tr, 'sdt').flatMap((s) => kids(kid(s, 'sdtContent'), 'tc'))).map((tc) => { const pr = kid(tc, 'tcPr'); const span = +(at(kid(pr, 'gridSpan'), 'val') || 1); const vm = kid(pr, 'vMerge'); const c = { tc, col, span, vm: vm ? (at(vm, 'val') === 'restart' ? 'restart' : 'cont') : null, pr }; col += span; return c; }); });
        /* rowspans */
        cells.forEach((row, r) => row.forEach((c) => { if (c.vm === 'restart') { let n = 1; for (let k = r + 1; k < cells.length; k++) { const below = cells[k].find((x) => x.col === c.col); if (below && below.vm === 'cont') n++; else break; } c.rows = n; } }));
        const tpr = kid(t, 'tblPr'); const bd = kid(tpr, 'tblBorders'); const noB = bd && kids(bd, 'top').concat(kids(bd, 'insideH')).every((b) => /nil|none/.test(at(b, 'val') || '')) && !at(kid(tpr, 'tblStyle'), 'val');
        const fixed = at(kid(tpr, 'tblLayout'), 'type') === 'fixed';
        let h = '<table' + (noB || fixed ? ' style="' + (noB ? 'border:0;' : '') + (fixed ? 'table-layout:fixed;' : '') + '"' : '') + '>';
        if (grid.length && grid.every(Boolean)) h += '<colgroup>' + grid.map((w) => '<col style="width:' + Math.round(w) + 'px">').join('') + '</colgroup>';
        for (let r = 0; r < rows.length; r++) {
          const head = !!kid(kid(rows[r], 'trPr'), 'tblHeader'); const trh = kid(kid(rows[r], 'trPr'), 'trHeight');
          h += '<tr' + (trh ? ' style="height:' + twPx(at(trh, 'val')) + 'px"' : '') + '>';
          for (const c of cells[r]) {
            if (c.vm === 'cont') continue;
            const tag = head ? 'th' : 'td'; const st = []; const sh = at(kid(c.pr, 'shd'), 'fill'); if (sh && sh !== 'auto' && sh !== 'FFFFFF') st.push('background-color:#' + sh); const va = at(kid(c.pr, 'vAlign'), 'val'); if (va === 'center') st.push('vertical-align:middle'); else if (va === 'bottom') st.push('vertical-align:bottom');
            if (noB) st.push('border:0');
            let inner = await blocksHtml(c.tc, ctx, true);
            const one = /^<p(?: style="margin-bottom:0px")?>([\s\S]*)<\/p>$/.exec(inner); if (one && !/<p[ >]/.test(one[1])) inner = one[1];
            if (head) { const bb = /^<b>([\s\S]*)<\/b>$/.exec(inner); if (bb && !/<b>/.test(bb[1])) inner = bb[1]; }
            h += '<' + tag + (c.span > 1 ? ' colspan="' + c.span + '"' : '') + (c.rows > 1 ? ' rowspan="' + c.rows + '"' : '') + (st.length ? ' style="' + st.join(';') + '"' : '') + '>' + (inner || '<br>') + '</' + tag + '>';
          }
          h += '</tr>';
        }
        return h + '</table>';
      };
      /* lists from numbered paragraphs */
      const listTag = (num) => { const lv = (nums[num.id] || {})[num.lvl] || { fmt: 'bullet' }; if (lv.fmt === 'bullet' || lv.fmt === 'none') return { tag: 'ul', type: lv.fmt === 'none' ? 'none' : lv.text === 'o' ? 'circle' : lv.text === '§' || lv.text === '\uF0A7' || lv.text === '▪' || lv.text === '■' ? 'square' : '' }; return { tag: 'ol', type: { lowerLetter: 'lower-alpha', upperLetter: 'upper-alpha', lowerRoman: 'lower-roman', upperRoman: 'upper-roman', decimalZero: 'decimal-leading-zero' }[lv.fmt] || '', start: lv.start }; };
      const renderList = (items) => {
        let i = 0; const counters = {};
        const level = (lv) => {
          let h = '';
          while (i < items.length && items[i].num.lvl >= lv) {
            const first = items[i]; const t = listTag(first.num);
            const key = first.num.id + ':' + lv; const start = counters[key] != null ? counters[key] + 1 : t.start || 1;
            const dflt = t.tag === 'ul' ? ['', 'circle', 'square'][lv % 3] : ''; h += '<' + t.tag + (t.type && t.type !== dflt && !(t.tag === 'ul' && lv % 3 === 0 && t.type === 'disc') ? ' style="list-style-type:' + t.type + '"' : '') + (t.tag === 'ol' && start !== 1 ? ' start="' + start + '"' : '') + '>';
            while (i < items.length && items[i].num.lvl >= lv && (items[i].num.lvl > lv || listTag(items[i].num).tag === t.tag)) {
              if (items[i].num.lvl > lv) { h += '<li style="list-style:none">' + level(lv + 1) + '</li>'; continue; }
              const it = items[i++]; counters[it.num.id + ':' + lv] = (counters[it.num.id + ':' + lv] != null ? counters[it.num.id + ':' + lv] : (t.start || 1) - 1) + 1;
              h += '<li' + it.style + '>' + (it.inner || '<br>');
              if (i < items.length && items[i].num.lvl > lv) h += level(lv + 1);
              h += '</li>';
            }
            h += '</' + t.tag + '>';
          }
          return h;
        };
        return level(items.length ? Math.min(...items.map((x) => x.num.lvl)) : 0);
      };
      const blocksHtml = async (parent, ctx, inCell) => {
        let html = '', list = [], code = [];
        const flush = () => { if (list.length) { html += renderList(list); list = []; } if (code.length) { html += '<pre>' + code.join('\n') + '</pre>'; code = []; } };
        for (const el of Array.from(parent.children)) {
          const l = el.localName;
          if (l === 'tbl') { flush(); html += await tableHtml(el, ctx); continue; }
          if (l === 'sdt') { const pr = kid(el, 'sdtPr'); const content = kid(el, 'sdtContent') || el; const docPart = kid(pr, 'docPartObj'); if (docPart || !pr) { flush(); html += await blocksHtml(content, ctx); continue; } const d = sdtData(pr); flush(); if (d.type === 'rep') { const items = kids(content, 'sdt'); let inner = ''; for (const it of items) inner += '<div class="cc-item">' + (await blocksHtml(kid(it, 'sdtContent') || it, ctx)) + '</div>'; html += ccOpen(d, false, true) + inner + '</div>'; } else if (d.type === 'rich' || kids(content, 'p').length > 1 || kids(content, 'tbl').length) { html += ccOpen(Object.assign(d, { type: 'rich' }), !!kid(pr, 'showingPlcHdr'), true) + (await blocksHtml(content, ctx)) + '</div>'; } else { const inner = await blocksHtml(content, ctx); html += inner.replace(/^<p([^>]*)>/, (m) => m + ccOpen(d, !!kid(pr, 'showingPlcHdr'), false)).replace(/<\/p>$/, '</span></p>'); } continue; }
          if (l === 'customXml' || l === 'AlternateContent') { flush(); html += await blocksHtml(l === 'AlternateContent' ? kid(el, 'Choice') || el : el, ctx); continue; }
          if (l === 'bookmarkStart') { const n = at(el, 'name'); if (n && !/^_/.test(n)) html += '<a class="docw-bm" id="' + esc(n) + '" data-bm="' + esc(n) + '"></a>'; continue; }
          if (l === 'oMathPara') { flush(); html += kids(el, 'oMath').map((m) => mathHtml(m, true)).join(''); continue; }
          if (l !== 'p') continue;
          const p = await paraHtml(el, ctx);
          if (p.hr) { flush(); html += '<hr>'; continue; }
          /* page breaks inside the paragraph */
          const pbParts = p.inner.split('<!--PB-->');
          if (pbParts.length > 1) { flush(); pbParts.forEach((part, k) => { if (k) html += '<hr class="docw-pb" style="break-after:page;page-break-after:always;border:0;border-top:2px dashed #b0b8cc;margin:2em 0" data-label="Page break">'; if (part.replace(/<[^>]+>/g, '').trim() || /<img/.test(part)) html += '<p' + p.style + '>' + part + '</p>'; }); if (p.sect) html += ctx.sectionBreak(p.sect); continue; }
          if (p.num && !inCell) { if (code.length) flush(); list.push(p); if (p.sect) { flush(); html += ctx.sectionBreak(p.sect); } continue; }
          if (p.code && !p.num) { if (list.length) flush(); code.push(p.inner.replace(/<br>/g, '\n')); if (p.sect) { flush(); html += ctx.sectionBreak(p.sect); } continue; }
          flush();
          if (p.empty && p.sect) { html += ctx.sectionBreak(p.sect); continue; }
          if (p.title && !ctx.titleSeen && ctx.titleSeen !== undefined) ctx.titleSeen = p.inner.replace(/<[^>]+>/g, '').trim();
          const tag = p.title ? 'h1' : p.h ? 'h' + Math.min(6, p.h) : p.quote ? 'blockquote' : p.caption ? 'figcaption' : 'p';
          let blockHtml = '';
          /* a paragraph holding only a display equation becomes the equation block */
          if (/^<div class="eq-d/.test(p.inner.trim())) blockHtml = p.inner;
          else blockHtml = '<' + tag + p.style + '>' + (p.inner || '<br>') + '</' + tag + '>';
          /* floating text boxes are lifted out in front of their paragraph */
          blockHtml = blockHtml.replace(/^(<\w+[^>]*>)((?:<div class="tbx[\s\S]*?<\/div>)+)/, (m, open, boxes) => boxes + open);
          html += blockHtml;
          if (p.sect) html += ctx.sectionBreak(p.sect);
        }
        flush();
        return html;
      };
      return { blocksHtml, inlineHtml, pendingNotes };
    };

    /* ---------- sections and their headers and footers ---------- */
    const sections = {}; const layout = {}; let order = ['main']; let sIdx = 0;
    const SIZES = (DP.layout && DP.layout.SIZES) || {};
    const settings = await xml('word/settings.xml');
    const evenOdd = !!all(settings, 'evenAndOddHeaders').length;
    const mainRels = await relsOf('word/document.xml');
    const hfCache = {};
    const readHF = async (rid) => {
      if (hfCache[rid] !== undefined) return hfCache[rid];
      const r = mainRels[rid]; if (!r) return (hfCache[rid] = '');
      const path = resolve('word/document.xml', r.target); const x = await xml(path); if (!x) return (hfCache[rid] = '');
      /* a classic watermark is a WordArt shape in the header */
      const tp = all(x, 'textpath').find((t) => at(t, 'string')); if (tp) { layout.watermark = at(tp, 'string'); const sh = tp.closest ? tp.parentNode : null; if (sh && sh.parentNode) sh.parentNode.removeChild(sh); }
      const rd = await makeReader(path); const html = await rd.blocksHtml(x.documentElement, { noteNo: () => 0, sectionBreak: () => '' });
      /* page fields as the layout engine draws them */
      return (hfCache[rid] = html.replace(/^(<p[^>]*><br><\/p>)+/, '').replace(/<span class="dp-fld" contenteditable="false" data-field="(PAGE|NUMPAGES|SECTIONPAGES|SECTION|DATE|TITLE|FILENAME|AUTHOR)(?:\s[^"]*)?">[^<]*<\/span>/g, '<span data-field="$1"></span>').replace(/^<p><br><\/p>$/, ''));
    };
    const readSect = async (sp, sid) => {
      const pg = kid(sp, 'pgSz'), mar = kid(sp, 'pgMar'), cols = kid(sp, 'cols'), pn = kid(sp, 'pgNumType');
      const o = {};
      if (pg) { const w = twPx(at(pg, 'w')), h = twPx(at(pg, 'h')); const land = at(pg, 'orient') === 'landscape' || w > h; const mm = [Math.min(w, h) / 3.7795, Math.max(w, h) / 3.7795]; const match = Object.keys(SIZES).find((k) => Math.abs(SIZES[k][0] - mm[0]) < 2 && Math.abs(SIZES[k][1] - mm[1]) < 2); o.orient = land ? 'landscape' : 'portrait'; if (match) o.size = match; else o.customSize = [Math.round(mm[0]), Math.round(mm[1])]; }
      if (mar) { o.margins = ['top', 'right', 'bottom', 'left'].map((k) => Math.round(twPx(at(mar, k) || 1440))); if (+at(mar, 'gutter')) o.gutter = Math.round(twPx(at(mar, 'gutter'))); o.hdr = Math.round(twPx(at(mar, 'header') || 720)); o.ftr = Math.round(twPx(at(mar, 'footer') || 720)); }
      if (cols && +at(cols, 'num') > 1) { o.cols = +at(cols, 'num'); o.colGap = Math.round(twPx(at(cols, 'space') || 720)); if (at(cols, 'sep') === '1' || at(cols, 'sep') === 'true') o.colRule = true; }
      if (pn) { if (at(pn, 'start')) o.numStart = +at(pn, 'start'); const f = { lowerRoman: 'i', upperRoman: 'I', lowerLetter: 'a', upperLetter: 'A', numberInDash: '-1-' }[at(pn, 'fmt')]; if (f) o.numFmt = f; }
      if (kid(sp, 'pgBorders')) layout.pageBorder = '1px solid #000';
      const sec = {}; if (kid(sp, 'titlePg') && onOff(sp, 'titlePg') !== false) sec.diffFirst = true; if (evenOdd) sec.diffOdd = true;
      for (const ref of kids(sp, 'headerReference').concat(kids(sp, 'footerReference'))) { const w = ref.localName === 'headerReference' ? 'h' : 'f'; const k = { default: 'odd', first: 'first', even: 'even' }[at(ref, 'type')] || 'odd'; const h = await readHF(at(ref, 'id')); sec[w] = sec[w] || {}; sec[w][k] = h; if (!h) sec[w]['_set_' + k] = true; }
      if (sid === 'main') { Object.assign(layout, { size: o.size || layout.size, orient: o.orient, margins: o.margins, customSize: o.customSize, gutter: o.gutter }); if (o.cols) { layout.cols = o.cols; layout.colGap = o.colGap; layout.colRule = o.colRule; } Object.assign(sec, { hdr: o.hdr, ftr: o.ftr, numStart: o.numStart, numFmt: o.numFmt }); }
      else Object.assign(sec, o);
      if (sid !== 'main' && !sec.h && !sec.f) sec.link = true;
      Object.keys(sec).forEach((k) => sec[k] === undefined && delete sec[k]);
      sections[sid] = sec;
    };
    /* Word stores a section's settings at its end; collect them first so breaks get the right kind */
    const body = kid(doc.documentElement, 'body');
    const sectPrs = all(body, 'sectPr').filter((s) => s.parentNode && (s.parentNode.localName === 'pPr' || s.parentNode.localName === 'body'));
    const sids = sectPrs.map((_, i) => (i === 0 ? 'main' : 's' + Math.random().toString(36).slice(2, 8)));
    for (let i = 0; i < sectPrs.length; i++) await readSect(sectPrs[i], sids[i]);
    order = sids.length ? sids : ['main'];

    /* ---------- notes ---------- */
    const noteMap = { footnote: {}, endnote: {} }; const noteList = { footnote: [], endnote: [] };
    const noteNo = (k, id) => { if (!noteMap[k][id]) { noteList[k].push(id); noteMap[k][id] = noteList[k].length; } return noteMap[k][id]; };
    const ctx = { noteNo, titleSeen: null, sectionBreak: (sp) => { sIdx++; const sid = sids[sIdx] || 's' + Math.random().toString(36).slice(2, 8); const nextType = sectPrs[sIdx] ? at(kid(sectPrs[sIdx], 'type'), 'val') : 'nextPage'; const cont = nextType === 'continuous'; void sp; return cont ? '<hr class="docw-sbc" data-sid="' + sid + '" style="border:0;border-top:3px double #9aa5c0;margin:1.2em 0" data-label="Continuous section break">' : '<hr class="docw-sb" data-sid="' + sid + '" style="break-after:page;page-break-after:always;border:0;border-top:3px double #7a86a6;margin:2em 0" data-label="Section break (next page)">'; } };
    const rd = await makeReader('word/document.xml');
    let html = await rd.blocksHtml(body, ctx);
    for (const k of ['footnote', 'endnote']) {
      if (!noteList[k].length) continue;
      const nx = await xml('word/' + k + 's.xml'); if (!nx) continue;
      const nr = await makeReader('word/' + k + 's.xml');
      let box = '<div class="docw-' + k + 's" style="border-top:1px solid #999;margin-top:2em;padding-top:6px;font-size:.85em"><p style="font-weight:700;margin:0 0 4px">' + (k === 'footnote' ? 'Footnotes' : 'Endnotes') + '</p>';
      for (let i = 0; i < noteList[k].length; i++) { const id = noteList[k][i]; const el = all(nx, k).find((n) => at(n, 'id') === id); let inner = ''; if (el) for (const p of kids(el, 'p')) inner += (inner ? '<br>' : '') + (await nr.inlineHtml(p, ctx)); const mark = k === 'footnote' ? String(i + 1) : String.fromCharCode(96 + (i % 26) + 1); box += '<p class="docw-note" id="' + k + '-' + (i + 1) + '" style="margin:0 0 3px"><sup>' + mark + '</sup> ' + inner.trim() + '</p>'; }
      html += box + '</div>';
    }
    /* ---------- page colour, embedded fonts, title ---------- */
    const bgc = at(kid(doc.documentElement, 'background'), 'color'); if (bgc && bgc !== 'FFFFFF' && bgc !== 'auto') layout.pageColor = '#' + bgc;
    const fonts = [];
    const ft = await xml('word/fontTable.xml');
    if (ft) { const frels = await relsOf('word/fontTable.xml'); for (const f of all(ft, 'font')) { for (const e of Array.from(f.children).filter((c) => /^embed(Regular|Bold|Italic|BoldItalic)$/.test(c.localName))) { const r = frels[at(e, 'id')]; if (!r) continue; const b = await z.bytes(resolve('word/fontTable.xml', r.target)); if (!b) continue; const key = at(e, 'fontKey'); const raw = key ? DX.obfuscate(b, key) : b; const kind = e.localName.slice(5); fonts.push({ family: at(f, 'name'), weight: /Bold/.test(kind) ? '700' : '400', style: /Italic/.test(kind) ? 'italic' : 'normal', name: at(f, 'name') + ' ' + kind, data: 'data:font/ttf;base64,' + toB64(raw), size: raw.length }); } } }
    const core = await xml('docProps/core.xml'); const coreTitle = core ? (all(core, 'title')[0] || {}).textContent : '';
    const prot = all(settings, 'documentProtection')[0]; const restrict = prot && at(prot, 'enforcement') === '1' ? { mode: { readOnly: 'readonly', trackedChanges: 'tracked', comments: 'comments', forms: 'forms' }[at(prot, 'edit')] || 'readonly' } : null;
    const cms = Object.values(comments).filter((c) => !c.isReply).map((c) => ({ id: c.id, a: c.a, t: c.t, text: c.text, replies: c.replies, done: c.done, mentions: [] }));
    Object.values(sections).forEach((s) => { if (s.h) Object.keys(s.h).forEach((k) => { if (s.h[k] === '' && !s.h['_set_' + k]) delete s.h[k]; }); });
    if (layout.watermark) Object.values(sections).forEach((s) => { if (s.h) Object.keys(s.h).forEach((k) => { if (typeof s.h[k] === 'string' && !s.h[k].replace(/<[^>]+>/g, '').trim() && !/<img/.test(s.h[k])) { delete s.h[k]; } }); });
    Object.keys(layout).forEach((k) => layout[k] === undefined && delete layout[k]);
    const title = (coreTitle || '').trim() || ctx.titleSeen || name;
    return { title, html, layout, sections, comments: cms, fonts, restrict, stats, order };
  };

  /* ======================================================================
     OLD BINARY WORD (.doc)
     ====================================================================== */
  DX.cfb = (buf) => {
    const u8 = new Uint8Array(buf), dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0xe011cfd0 || dv.getUint32(4, true) !== 0xe11ab1a1) throw new Error('This is not an old-style Office file.');
    const ss = 1 << dv.getUint16(30, true), mss = 1 << dv.getUint16(32, true);
    const nFat = dv.getUint32(44, true), dirStart = dv.getUint32(48, true), cutoff = dv.getUint32(56, true), miniStart = dv.getUint32(60, true), difStart = dv.getUint32(68, true);
    const sec = (n) => 512 + n * ss; /* header is 512 bytes for v3; v4 pads to 4096 = one sector */
    const off = (n) => (ss === 4096 ? (n + 1) * 4096 : sec(n));
    const difat = []; for (let i = 0; i < 109 && difat.length < nFat; i++) difat.push(dv.getUint32(76 + i * 4, true));
    let d = difStart; let guard = 0; while (d < 0xfffffffa && difat.length < nFat && guard++ < 10000) { const o = off(d); for (let i = 0; i < ss / 4 - 1 && difat.length < nFat; i++) difat.push(dv.getUint32(o + i * 4, true)); d = dv.getUint32(o + ss - 4, true); }
    const fat = []; difat.forEach((s) => { const o = off(s); for (let i = 0; i < ss / 4; i++) fat.push(dv.getUint32(o + i * 4, true)); });
    const chain = (start, table) => { const out = []; let s = start, g = 0; while (s < 0xfffffffa && g++ < 1e6) { out.push(s); s = table[s]; } return out; };
    const readChain = (start, size) => { const c = chain(start, fat); const out = new Uint8Array(c.length * ss); c.forEach((s, i) => out.set(u8.subarray(off(s), off(s) + ss), i * ss)); return size != null ? out.subarray(0, size) : out; };
    const dir = readChain(dirStart); const ddv = new DataView(dir.buffer, dir.byteOffset, dir.byteLength);
    const entries = []; for (let o = 0; o + 128 <= dir.length; o += 128) { const nl = ddv.getUint16(o + 64, true); let nm = ''; for (let i = 0; i < nl / 2 - 1; i++) nm += String.fromCharCode(ddv.getUint16(o + i * 2, true)); entries.push({ name: nm, type: dir[o + 66], start: ddv.getUint32(o + 116, true), size: ddv.getUint32(o + 120, true) }); }
    const root = entries[0]; const ministream = root ? readChain(root.start, root.size) : new Uint8Array(0);
    const minifat = []; if (miniStart < 0xfffffffa) { const m = readChain(miniStart); const mdv = new DataView(m.buffer, m.byteOffset, m.byteLength); for (let i = 0; i < m.length / 4; i++) minifat.push(mdv.getUint32(i * 4, true)); }
    return { entries, stream(name) { const e = entries.find((x) => x.name === name && x.type === 2); if (!e) return null; if (e.size < cutoff) { const c = chain(e.start, minifat); const out = new Uint8Array(c.length * mss); c.forEach((s, i) => out.set(ministream.subarray(s * mss, s * mss + mss), i * mss)); return out.subarray(0, e.size); } return readChain(e.start, e.size); } };
  };
  DX.readDoc = async (buf, name) => {
    const cf = DX.cfb(buf);
    const wd = cf.stream('WordDocument'); if (!wd) throw new Error('This .doc file has no Word text in it.');
    const w = new DataView(wd.buffer, wd.byteOffset, wd.byteLength);
    if (w.getUint16(0, true) !== 0xa5ec) throw new Error('This .doc file is from a very old Word version (before Word 97) and cannot be read. Open it in Word and save it as .docx.');
    const flags = w.getUint16(10, true); if (flags & 0x0100) throw new Error('This .doc file is password protected. Remove the password and try again.');
    const table = cf.stream(flags & 0x0200 ? '1Table' : '0Table'); if (!table) throw new Error('This .doc file is damaged (its table stream is missing).');
    const t = new DataView(table.buffer, table.byteOffset, table.byteLength);
    const ccpText = w.getUint32(76, true);
    const fcClx = w.getUint32(418, true), lcbClx = w.getUint32(422, true);
    let p = fcClx; const end = fcClx + lcbClx;
    while (p < end && table[p] === 0x01) { p += 3 + t.getUint16(p + 1, true); }
    if (table[p] !== 0x02) throw new Error('This .doc file’s text table could not be read.');
    const lcb = t.getUint32(p + 1, true); p += 5; const n = (lcb - 4) / 12;
    const cps = []; for (let i = 0; i <= n; i++) cps.push(t.getUint32(p + i * 4, true));
    const cp1252 = new TextDecoder('windows-1252'), u16 = new TextDecoder('utf-16le');
    let text = '';
    for (let i = 0; i < n && cps[i] < ccpText; i++) {
      const pcd = p + (n + 1) * 4 + i * 8; const fcRaw = t.getUint32(pcd + 2, true); const comp = (fcRaw & 0x40000000) !== 0; const fc = fcRaw & 0x3fffffff;
      const len = Math.min(cps[i + 1], ccpText) - cps[i];
      text += comp ? cp1252.decode(wd.subarray(fc / 2, fc / 2 + len)) : u16.decode(wd.subarray(fc, fc + len * 2));
    }
    /* fields: keep the shown result; drop the code between 0x13 and 0x14 */
    let out = '', depth = 0; const codeDepth = [];
    for (const ch of text) { if (ch === '\x13') { depth++; codeDepth.push(true); continue; } if (ch === '\x14') { codeDepth[codeDepth.length - 1] = false; continue; } if (ch === '\x15') { depth--; codeDepth.pop(); continue; } if (codeDepth.length && codeDepth[codeDepth.length - 1]) continue; out += ch; }
    const clean = (s) => esc(s.replace(/[\x01\x02\x05\x08]/g, '').replace(/\x1e/g, '‑').replace(/\x1f/g, '­').replace(/\t/g, '\t')).replace(/\x0b/g, '<br>');
    /* paragraphs end with \r; the last paragraph of a table cell ends with \x07, and a row ends with one more \x07 */
    const segs = []; let cur = '';
    for (const ch of out) { if (ch === '\r' || ch === '\x07' || ch === '\x0c') { segs.push({ t: cur, end: ch }); cur = ''; } else cur += ch; }
    if (cur) segs.push({ t: cur, end: '' });
    let html = '', rows = [], row = [], cellBuf = [], prevCell = false;
    const flushTable = () => { if (row.length) { rows.push(row); row = []; } if (rows.length) { const wmax = Math.max(...rows.map((r) => r.length)); rows.forEach((r) => { while (r.length < wmax) r.push(''); }); } if (rows.length) { html += '<table>' + rows.map((r) => '<tr>' + r.map((c) => '<td>' + (c || '<br>') + '</td>').join('') + '</tr>').join('') + '</table>'; rows = []; } };
    for (let si = 0; si < segs.length; si++) {
      const sg = segs[si]; const nx = segs[si + 1];
      if (sg.end === '\x07') { if (!sg.t && prevCell && !cellBuf.length && !(nx && !nx.t && nx.end === '\x07')) { rows.push(row); row = []; prevCell = false; continue; } cellBuf.push(clean(sg.t)); row.push(cellBuf.join('<br>')); cellBuf = []; prevCell = true; continue; }
      prevCell = false;
      if (row.length) { cellBuf.push(clean(sg.t)); continue; }
      flushTable();
      if (sg.t) html += '<p>' + clean(sg.t) + '</p>'; else if (sg.end === '\r') html += '<p><br></p>';
      if (sg.end === '\x0c') html += '<hr class="docw-pb" style="break-after:page;page-break-after:always;border:0;border-top:2px dashed #b0b8cc;margin:2em 0" data-label="Page break">';
    }
    if (cellBuf.length) row.push(cellBuf.join('<br>')); flushTable();
    const first = (html.match(/<p>([^<]{3,120})<\/p>/) || [])[1];
    return { title: name || (first || 'Document'), html, stats: { images: 0, skipped: 0 }, note: 'Text, paragraphs and tables were read; formatting and pictures in old .doc files are not.' };
  };

  /* ======================================================================
     HOOKS: export menus, share copy, import
     ====================================================================== */
  DX.exportDocx = async (d) => { d = d || DP.doc(); if (!d) return; try { const blob = await DX.write(d); DP.download(DP.safeName(d.title || 'Document') + '.docx', blob); } catch (e) { console.error(e); UI.toast('Could not make the Word file: ' + e.message, { error: true }); } };
  DP.files = DP.files || {};
  DP.files.docxBlob = (d) => DX.write(d);
  /* the app's own Export as Word uses the full writer for documents */
  if (K.exp) { const old = K.exp.docDocx; K.exp.docDocx = (d) => (d && d.id ? DX.exportDocx(K.db.get('docs', d.id) || d) : old(d)); }
  if (K.imp) {
    const IMP = K.imp; const read = IMP.read; const create = IMP.create;
    IMP.read = async (file, kind, opts) => {
      const e = ((/\.([^.]+)$/.exec(file.name) || [])[1] || '').toLowerCase(); const name = file.name.replace(/\.[^.]+$/, '');
      if ((kind === 'docs' || kind === 'notes') && (e === 'docx' || e === 'docm' || e === 'dotx' || e === 'doc' || e === 'dot')) {
        const buf = await file.arrayBuffer(); const u = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
        const cfb = u[0] === 0xd0 && u[1] === 0xcf, zip = u[0] === 0x50 && u[1] === 0x4b;
        if (!cfb && !zip) throw new Error('This is not a Word document GSD can read. Open it in Word or LibreOffice and save it as .docx, then import that file.');
        let r; try { r = cfb ? await DX.readDoc(buf, name) : await DX.read(buf, name); } catch (err) { throw new Error((err && err.message ? err.message.replace(/\.?$/, '. ') : '') + 'If the problem stays, save the file as .docx in Word or LibreOffice and import that.'); }
        if (kind === 'notes') r.body = K.md.fromHtml(r.html);
        return r;
      }
      return read(file, kind, opts);
    };
    IMP.create = (kind, r) => {
      if (kind !== 'docs' || !(r.layout || r.sections || r.comments || r.fonts)) return create(kind, r);
      const html = U.sanitizeHtml(r.html);
      const extra = {}; if (r.layout && Object.keys(r.layout).length) extra.layout = r.layout; if (r.sections && Object.keys(r.sections).length) extra.sections = r.sections; if (r.comments && r.comments.length) extra.comments = r.comments; if (r.fonts && r.fonts.length) extra.fonts = r.fonts; if (r.restrict) extra.restrict = r.restrict;
      return [K.db.create('docs', Object.assign({ title: r.title, html, text: U.stripHtml(html) }, extra), { label: 'Import ' + (r.file || r.title) })];
    };
    if (IMP.accept) { IMP.accept.docs = String(IMP.accept.docs || '').replace('.docx', '.docx,.docm,.dotx,.dot'); }
    if (IMP.formats && IMP.formats.docs) IMP.formats.docs = IMP.formats.docs.replace('Word (.docx)', 'Word (.docx, and text from old .doc files)');
    const sum = IMP.summary; if (sum) IMP.summary = (r, kind) => { const s = sum(r, kind) || ''; const st = r.stats || {}; const bits = [s].filter(Boolean); ['comments', 'changes', 'notes', 'equations', 'fields', 'controls'].forEach((k) => { if (st[k]) bits.push(st[k] + ' ' + ({ changes: 'tracked changes', notes: 'notes', comments: 'comments', equations: 'equations', fields: 'fields', controls: 'content controls' }[k])); }); if (r.note) bits.push(r.note); return bits.join(', '); };
  }
  DP.cat('files', 'Files and formats', 'download');
  DP.feature('files', 'Export as Word (.docx), full fidelity', 'download', () => DX.exportDocx());
})();

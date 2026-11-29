/* Office and PDF export, hand-built with no libraries:
   - ZIP container writer (stored entries + CRC32)
   - DOCX (WordprocessingML), XLSX (SpreadsheetML), PPTX (PresentationML)
   - PDF 1.4 writer with standard Type1 fonts, text layout, tables and JPEG images
   All exporters share one intermediate "block" model converted from HTML. */
(function () {
  'use strict';
  const U = K.util;
  const X = (K.exp = {});
  const enc = new TextEncoder();

  /* ---------------- ZIP ---------------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  X.crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  X.zip = (files, mime = 'application/zip') => {
    const parts = [], central = [];
    let offset = 0;
    const d = new Date();
    const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    files.forEach((f) => {
      const name = enc.encode(f.name);
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      const crc = X.crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, dosTime, true); h.setUint16(12, dosDate, true); h.setUint32(14, crc, true);
      h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, dosTime, true); c.setUint16(14, dosDate, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint16(30, 0, true); c.setUint16(32, 0, true); c.setUint16(34, 0, true); c.setUint16(36, 0, true); c.setUint32(38, 0, true); c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), name);
      offset += 30 + name.length + data.length;
    });
    const cdSize = central.reduce((s, p) => s + p.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cdSize, true); e.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [new Uint8Array(e.buffer)]), { type: mime });
  };

  const xml = (s) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  X.xml = xml;
  const hex6 = (c, d = '000000') => { const m = /^#?([0-9a-f]{6})$/i.exec(String(c || '').trim()) || /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(String(c || '').trim()); if (!m) { const r = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || ''); return r ? [r[1], r[2], r[3]].map((v) => (+v).toString(16).padStart(2, '0')).join('').toUpperCase() : d; } return (m.length === 2 ? m[1] : m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toUpperCase(); };

  const fileName = (title, ext) => U.safeName(title) + (K.pref && K.pref('exportFileNameDate') ? '-' + U.today() : '') + '.' + ext;
  X.fileName = fileName;
  const pageDims = () => (K.pref && K.pref('exportPageSize') === 'letter' ? { w: 612, h: 792 } : { w: 595.28, h: 841.89 });
  const margin = () => (K.pref ? K.pref('exportMargins') * 72 / 25.4 : 56);

  /* ---------------- HTML -> block model ---------------- */
  const BLOCK = /^(P|DIV|H[1-6]|BLOCKQUOTE|PRE|UL|OL|TABLE|HR|SECTION|ARTICLE|HEADER|FOOTER|FIGURE)$/;
  const alignOf = (n) => { const a = (n.style && n.style.textAlign) || n.getAttribute('align') || ''; return /center|right|justify/.test(a) ? a.replace('justify', 'both') : ''; };
  function inl(node, fmt, runs, imgs) {
    node.childNodes.forEach((n) => {
      if (n.nodeType === 3) { const t = fmt.pre ? n.data : n.data.replace(/\s+/g, ' '); if (t) runs.push(Object.assign({}, fmt, { text: t })); return; }
      if (n.nodeType !== 1) return;
      const t = n.tagName;
      if (t === 'BR') { runs.push({ br: true }); return; }
      if (t === 'IMG') { if (n.getAttribute('src')) imgs.push({ type: 'img', src: n.getAttribute('src'), alt: n.getAttribute('alt') || '' }); return; }
      if (t === 'INPUT') { if (n.type === 'checkbox') runs.push(Object.assign({}, fmt, { text: n.checked || n.hasAttribute('checked') ? '☑ ' : '☐ ' })); return; }
      if (t === 'SCRIPT' || t === 'STYLE') return;
      const f = Object.assign({}, fmt);
      if (t === 'B' || t === 'STRONG' || t === 'TH') f.b = true;
      if (t === 'I' || t === 'EM') f.i = true;
      if (t === 'U') f.u = true;
      if (t === 'S' || t === 'DEL' || t === 'STRIKE') f.s = true;
      if (t === 'CODE') f.code = true;
      if (t === 'MARK') f.mark = true;
      if (t === 'A' && n.getAttribute('href')) f.href = n.getAttribute('href');
      const st = n.style;
      if (st) {
        if (/bold|[6-9]00/.test(st.fontWeight)) f.b = true;
        if (st.fontStyle === 'italic') f.i = true;
        if (/underline/.test(st.textDecoration || st.textDecorationLine)) f.u = true;
        if (/line-through/.test(st.textDecoration || st.textDecorationLine)) f.s = true;
        if (st.backgroundColor && !/transparent|rgba\(0, 0, 0, 0\)/.test(st.backgroundColor)) f.mark = true;
        if (st.color) f.color = hex6(st.color);
      }
      if (t === 'FONT' && n.getAttribute('color')) f.color = hex6(n.getAttribute('color'));
      if (BLOCK.test(t) || t === 'LI') { if (runs.length && !runs[runs.length - 1].br) runs.push({ br: true }); }
      inl(n, f, runs, imgs);
    });
  }
  const trimRuns = (runs) => {
    while (runs.length && runs[0].br) runs.shift();
    while (runs.length && runs[runs.length - 1].br) runs.pop();
    if (runs[0] && runs[0].text && !runs[0].pre) runs[0].text = runs[0].text.replace(/^\s+/, '');
    const l = runs[runs.length - 1];
    if (l && l.text && !l.pre) l.text = l.text.replace(/\s+$/, '');
    return runs.filter((r) => r.br || r.text);
  };
  let listSeq = 0;
  function blocks(container, ctx, out) {
    let runs = [], imgs = [];
    const flush = () => {
      runs = trimRuns(runs);
      if (runs.length) out.push({ type: 'p', runs, align: ctx.align, quote: ctx.quote });
      imgs.forEach((i) => out.push(i));
      runs = []; imgs = [];
    };
    container.childNodes.forEach((n) => {
      if (n.nodeType === 1 && BLOCK.test(n.tagName)) { flush(); block(n, ctx, out); }
      else if (n.nodeType === 1 && n.tagName === 'IMG') { flush(); out.push({ type: 'img', src: n.getAttribute('src'), alt: n.getAttribute('alt') || '' }); }
      else if (n.nodeType === 1 && n.tagName === 'LI') { flush(); block(Object.assign(document.createElement('ul'), {}).appendChild(n.cloneNode(true)).parentNode, ctx, out); }
      else inl({ childNodes: [n] }, ctx.fmt || {}, runs, imgs);
    });
    flush();
  }
  function block(n, ctx, out) {
    const t = n.tagName;
    const align = alignOf(n) || ctx.align;
    if (/^H[1-6]$/.test(t)) {
      const runs = [], imgs = [];
      inl(n, {}, runs, imgs);
      const r = trimRuns(runs);
      if (r.length) out.push({ type: 'h', level: Math.min(+t[1], 3), runs: r, align });
      imgs.forEach((i) => out.push(i));
    } else if (t === 'BLOCKQUOTE') blocks(n, Object.assign({}, ctx, { quote: true, align }), out);
    else if (t === 'PRE') {
      const runs = [], imgs = [];
      inl(n, { code: true, pre: true }, runs, imgs);
      const lines = [];
      runs.forEach((r) => { if (r.br) lines.push({ br: true }); else r.text.split('\n').forEach((s, i) => { if (i) lines.push({ br: true }); if (s) lines.push(Object.assign({}, r, { text: s })); }); });
      while (lines.length && lines[lines.length - 1].br) lines.pop();
      out.push({ type: 'code', runs: lines });
    } else if (t === 'UL' || t === 'OL') {
      const level = (ctx.level == null ? -1 : ctx.level) + 1;
      const list = t === 'OL' ? 'num' : 'bullet';
      const checklist = n.classList.contains('checklist');
      const id = ++listSeq;
      let idx = 0;
      Array.from(n.children).forEach((li) => {
        if (li.tagName !== 'LI') return;
        idx++;
        const runs = [], imgs = [];
        const clone = li.cloneNode(true);
        const nested = Array.from(clone.children).filter((c) => c.tagName === 'UL' || c.tagName === 'OL');
        nested.forEach((c) => c.remove());
        if (checklist || li.classList.contains('check')) {
          const checked = li.dataset.checked === 'true' || li.classList.contains('done') || !!li.querySelector('input[checked]');
          if (!clone.querySelector('input')) runs.push({ text: checked ? '☑ ' : '☐ ' });
        }
        inl(clone, {}, runs, imgs);
        out.push({ type: 'li', list: checklist ? 'none' : list, level, idx, listId: id, runs: trimRuns(runs), quote: ctx.quote, align });
        imgs.forEach((i) => out.push(i));
        Array.from(li.children).filter((c) => c.tagName === 'UL' || c.tagName === 'OL').forEach((c) => block(c, Object.assign({}, ctx, { level }), out));
      });
    } else if (t === 'TABLE') {
      const rows = Array.from(n.querySelectorAll('tr')).map((tr) => Array.from(tr.children).map((td) => { const runs = [], imgs = []; inl(td, td.tagName === 'TH' ? { b: true } : {}, runs, imgs); return { runs: trimRuns(runs), head: td.tagName === 'TH' }; }));
      if (rows.length) out.push({ type: 'table', rows });
    } else if (t === 'HR') out.push({ type: 'hr' });
    else blocks(n, Object.assign({}, ctx, { align }), out);
  }
  X.htmlToBlocks = (html) => {
    const doc = new DOMParser().parseFromString('<body>' + (html || '') + '</body>', 'text/html');
    const out = [];
    blocks(doc.body, {}, out);
    return out;
  };
  X.mdToBlocks = (md) => X.htmlToBlocks(K.md.toHtml(md || '', { wiki: (t) => U.esc(t) }));

  /* ---------------- images ---------------- */
  const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  const b64bytes = (b64) => { const bin = atob(b64); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; };
  /* Returns {bytes, ext, w, h} for docx/pptx (png/jpeg/gif) */
  X.imageForOffice = async (src) => {
    const img = await loadImg(src);
    if (!img || !img.naturalWidth) return null;
    const m = /^data:image\/(png|jpe?g|gif);base64,(.*)$/i.exec(src || '');
    if (m) return { bytes: b64bytes(m[2]), ext: m[1].toLowerCase().replace('jpg', 'jpeg'), w: img.naturalWidth, h: img.naturalHeight };
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    try { return { bytes: b64bytes(c.toDataURL('image/png').split(',')[1]), ext: 'png', w: c.width, h: c.height }; } catch (e) { return null; }
  };
  /* JPEG for PDF (DCTDecode), flattened on white */
  X.imageForPdf = async (src) => {
    const img = await loadImg(src);
    if (!img || !img.naturalWidth) return null;
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * scale)); c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    try { return { bytes: b64bytes(c.toDataURL('image/jpeg', 0.88).split(',')[1]), w: c.width, h: c.height, nw: img.naturalWidth, nh: img.naturalHeight }; } catch (e) { return null; }
  };

  /* ---------------- DOCX ---------------- */
  const W_NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  X.docx = async (title, blocks) => {
    const rels = [], media = [], nums = [];
    let rid = 10, picId = 1;
    const addRel = (type, target, ext) => { const id = 'rId' + rid++; rels.push('<Relationship Id="' + id + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/' + type + '" Target="' + xml(target) + '"' + (ext ? ' TargetMode="External"' : '') + '/>'); return id; };
    const listNum = {};
    const pg = pageDims();
    const mg = margin();
    const contentEmu = Math.round((pg.w - 2 * mg) * 12700);
    const rPr = (r) => {
      let p = '';
      if (r.code) p += '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/>';
      if (r.b) p += '<w:b/>';
      if (r.i) p += '<w:i/>';
      if (r.s) p += '<w:strike/>';
      if (r.href) p += '<w:color w:val="1F5BD8"/>';
      else if (r.color && r.color !== '000000') p += '<w:color w:val="' + r.color + '"/>';
      if (r.code) p += '<w:sz w:val="19"/>';
      if (r.mark) p += '<w:highlight w:val="yellow"/>';
      if (r.u || r.href) p += '<w:u w:val="single"/>';
      return p ? '<w:rPr>' + p + '</w:rPr>' : '';
    };
    const runsXml = (runs) => {
      let out = '', i = 0;
      while (i < runs.length) {
        const r = runs[i];
        if (r.href && /^(https?:|mailto:|tel:)/i.test(r.href)) {
          const href = r.href; let inner = '';
          while (i < runs.length && runs[i].href === href) { inner += runXml(runs[i]); i++; }
          out += '<w:hyperlink r:id="' + addRel('hyperlink', href, true) + '">' + inner + '</w:hyperlink>';
        } else { out += runXml(r); i++; }
      }
      return out;
    };
    const runXml = (r) => (r.br ? '<w:r><w:br/></w:r>' : '<w:r>' + rPr(r) + '<w:t xml:space="preserve">' + xml(r.text) + '</w:t></w:r>');
    const para = (style, runs, o = {}) => {
      let pPr = '';
      if (style) pPr += '<w:pStyle w:val="' + style + '"/>';
      if (o.num) pPr += '<w:numPr><w:ilvl w:val="' + o.level + '"/><w:numId w:val="' + o.num + '"/></w:numPr>';
      if (o.hr) pPr += '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="BBBBBB"/></w:pBdr>';
      if (o.ind) pPr += '<w:ind w:left="' + o.ind + '"/>';
      if (o.align) pPr += '<w:jc w:val="' + o.align + '"/>';
      return '<w:p>' + (pPr ? '<w:pPr>' + pPr + '</w:pPr>' : '') + runsXml(runs || []) + '</w:p>';
    };
    let body = para('Title', [{ text: title || 'Untitled' }]);
    for (const b of blocks) {
      if (b.type === 'h') body += para('Heading' + b.level, b.runs, { align: b.align });
      else if (b.type === 'p') body += para(b.quote ? 'Quote' : null, b.runs, { align: b.align });
      else if (b.type === 'code') body += para('Code', b.runs);
      else if (b.type === 'hr') body += para(null, [], { hr: true });
      else if (b.type === 'li') {
        if (b.list === 'none') body += para('ListParagraph', b.runs, { ind: 360 + b.level * 360 });
        else {
          let num = 1;
          if (b.list === 'num') { if (!listNum[b.listId]) { listNum[b.listId] = 3 + nums.length; nums.push(listNum[b.listId]); } num = listNum[b.listId]; }
          body += para('ListParagraph', b.runs, { num, level: Math.min(b.level, 8) });
        }
      } else if (b.type === 'table') {
        const n = Math.max(...b.rows.map((r) => r.length));
        const tw = Math.round((pg.w - 2 * mg) * 20), cw = Math.floor(tw / n);
        body += '<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="' + tw + '" w:type="dxa"/><w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((s) => '<w:' + s + ' w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/>').join('') + '</w:tblBorders><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr><w:tblGrid>' + Array(n).fill('<w:gridCol w:w="' + cw + '"/>').join('') + '</w:tblGrid>';
        b.rows.forEach((row) => {
          body += '<w:tr>';
          for (let c = 0; c < n; c++) { const cell = row[c] || { runs: [] }; body += '<w:tc><w:tcPr><w:tcW w:w="' + cw + '" w:type="dxa"/>' + (cell.head ? '<w:shd w:val="clear" w:color="auto" w:fill="F2F2F2"/>' : '') + '</w:tcPr>' + para(null, cell.runs.map((r) => Object.assign({}, r, { b: r.b || cell.head }))) + '</w:tc>'; }
          body += '</w:tr>';
        });
        body += '</w:tbl>' + para(null, []);
      } else if (b.type === 'img') {
        const im = await X.imageForOffice(b.src);
        if (!im) continue;
        const name = 'image' + (media.length + 1) + '.' + (im.ext === 'jpeg' ? 'jpeg' : im.ext);
        media.push({ name, bytes: im.bytes });
        const id = addRel('image', 'media/' + name);
        let cx = Math.round(im.w * 9525), cy = Math.round(im.h * 9525);
        if (cx > contentEmu) { cy = Math.round(cy * contentEmu / cx); cx = contentEmu; }
        const pid = picId++;
        body += '<w:p><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + pid + '" name="Picture ' + pid + '" descr="' + xml(b.alt) + '"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="' + pid + '" name="' + name + '"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="' + id + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
      }
    }
    const tw = (v) => Math.round(v * 20);
    body += '<w:sectPr><w:pgSz w:w="' + tw(pg.w) + '" w:h="' + tw(pg.h) + '"/><w:pgMar w:top="' + tw(mg) + '" w:right="' + tw(mg) + '" w:bottom="' + tw(mg) + '" w:left="' + tw(mg) + '" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>';
    const docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + W_NS + '><w:body>' + body + '</w:body></w:document>';
    const base = K.pref ? K.pref('exportFontSize') : 11;
    const sz = (pt) => Math.round(pt * 2);
    const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:sz w:val="' + sz(base) + '"/><w:szCs w:val="' + sz(base) + '"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="240"/></w:pPr><w:rPr><w:b/><w:sz w:val="' + sz(base * 2.4) + '"/></w:rPr></w:style>' +
      [1, 2, 3].map((l) => '<w:style w:type="paragraph" w:styleId="Heading' + l + '"><w:name w:val="heading ' + l + '"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="' + (360 - l * 60) + '" w:after="120"/><w:outlineLvl w:val="' + (l - 1) + '"/></w:pPr><w:rPr><w:b/><w:sz w:val="' + sz(base * [0, 1.8, 1.45, 1.2][l]) + '"/></w:rPr></w:style>').join('') +
      '<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="2F5BEA"/></w:pBdr><w:ind w:left="360"/></w:pPr><w:rPr><w:i/><w:color w:val="4A505C"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F1F2F4"/><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/><w:sz w:val="' + sz(base * 0.85) + '"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="40"/><w:ind w:left="720"/><w:contextualSpacing/></w:pPr></w:style>' +
      '<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblCellMar><w:left w:w="108" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>';
    const lvls = (fmt) => Array.from({ length: 9 }, (_, l) => '<w:lvl w:ilvl="' + l + '"><w:start w:val="1"/><w:numFmt w:val="' + (fmt === 'bullet' ? 'bullet' : ['decimal', 'lowerLetter', 'lowerRoman'][l % 3]) + '"/><w:lvlText w:val="' + (fmt === 'bullet' ? ['•', '◦', '▪'][l % 3] : '%' + (l + 1) + '.') + '"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="' + (720 + l * 360) + '" w:hanging="360"/></w:pPr>' + (fmt === 'bullet' ? '<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/></w:rPr>' : '') + '</w:lvl>').join('');
    const numbering = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>' + lvls('bullet') + '</w:abstractNum><w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="hybridMultilevel"/>' + lvls('num') + '</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>' + nums.map((n) => '<w:num w:numId="' + n + '"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>').join('') + '</w:numbering>';
    const docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>' + rels.join('') + '</Relationships>';
    const ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>';
    const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>';
    return X.zip([
      { name: '[Content_Types].xml', data: ct }, { name: '_rels/.rels', data: rootRels }, { name: 'docProps/core.xml', data: coreProps(title) },
      { name: 'word/document.xml', data: docXml }, { name: 'word/styles.xml', data: styles }, { name: 'word/numbering.xml', data: numbering }, { name: 'word/_rels/document.xml.rels', data: docRels }
    ].concat(media.map((m) => ({ name: 'word/media/' + m.name, data: m.bytes }))), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  };
  function coreProps(title) {
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + xml(title) + '</dc:title><dc:creator>GSD</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>';
  }

  /* ---------------- XLSX ---------------- */
  /* sheets: [{name, rows: [[cell]], colW: [chars], freeze: bool}] ; cell = value | {v, f, b, i, nf, al} */
  X.xlsx = (sheets, docTitle) => {
    const fmtIds = { num0: 3, num2: 4, pct: 10, date: 14 };
    const dec = K.pref ? K.pref('sheetsDecimals') : 2;
    const cur = K.pref ? K.pref('sheetsCurrency') : '$';
    const custom = [{ id: 164, code: '"' + cur.replace(/"/g, '') + '"#,##0' + (dec ? '.' + '0'.repeat(dec) : '') }, { id: 165, code: '#,##0' + (dec ? '.' + '0'.repeat(dec) : '') }];
    fmtIds.cur = 164; fmtIds.num2 = 165;
    const xfs = ['0|0|'], xfIndex = { '0|0|': 0 };
    const styleOf = (c) => {
      if (!c || typeof c !== 'object') return 0;
      const font = (c.b ? 1 : 0) + (c.i ? 2 : 0);
      const nf = fmtIds[c.nf] || 0;
      const al = { al: 'left', ac: 'center', ar: 'right' }[c.al] || '';
      const k = font + '|' + nf + '|' + al;
      if (xfIndex[k] === undefined) { xfIndex[k] = xfs.length; xfs.push(k); }
      return xfIndex[k];
    };
    const colL = (c) => K.formula.colName(c);
    const sheetXml = (sh) => {
      const rows = sh.rows;
      let maxC = 0; rows.forEach((r) => (maxC = Math.max(maxC, r.length)));
      let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">';
      x += '<dimension ref="A1:' + colL(Math.max(0, maxC - 1)) + Math.max(1, rows.length) + '"/>';
      x += '<sheetViews><sheetView workbookViewId="0"' + (sh.freeze ? '><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView>' : '/>') + '</sheetViews><sheetFormatPr defaultRowHeight="15"/>';
      if (sh.colW && sh.colW.length) x += '<cols>' + sh.colW.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + Math.max(4, Math.min(80, w || 12)).toFixed(1) + '" customWidth="1"/>').join('') + '</cols>';
      x += '<sheetData>';
      rows.forEach((row, ri) => {
        let cells = '';
        row.forEach((cell, ci) => {
          if (cell == null || cell === '') return;
          const o = typeof cell === 'object' && !(cell instanceof Date) ? cell : { v: cell };
          const ref = colL(ci) + (ri + 1);
          const s = styleOf(o);
          const sa = s ? ' s="' + s + '"' : '';
          let v = o.v;
          const f = o.f ? '<f>' + xml(o.f) + '</f>' : '';
          if (v instanceof K.formula.Err) { cells += '<c r="' + ref + '"' + sa + ' t="e">' + f + '<v>' + xml(/^#(DIV\/0!|N\/A|NAME\?|NULL!|NUM!|REF!|VALUE!)$/.test(v.code) ? v.code : '#VALUE!') + '</v></c>'; return; }
          if (typeof v === 'number' && isFinite(v)) cells += '<c r="' + ref + '"' + sa + '>' + f + '<v>' + v + '</v></c>';
          else if (typeof v === 'boolean') cells += '<c r="' + ref + '"' + sa + ' t="b">' + f + '<v>' + (v ? 1 : 0) + '</v></c>';
          else if (f) cells += '<c r="' + ref + '"' + sa + ' t="str">' + f + '<v>' + xml(v == null ? '' : v) + '</v></c>';
          else if (v != null && v !== '') cells += '<c r="' + ref + '"' + sa + ' t="inlineStr"><is><t xml:space="preserve">' + xml(v) + '</t></is></c>';
        });
        if (cells) x += '<row r="' + (ri + 1) + '">' + cells + '</row>';
      });
      return x + '</sheetData><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>';
    };
    const sheetFiles = sheets.map((sh, i) => ({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: sheetXml(sh) }));
    const names = [];
    const safeSheet = (n) => { let s = String(n || 'Sheet').replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Sheet'; let k = 2; const b = s; while (names.includes(s.toLowerCase())) s = b.slice(0, 28) + ' ' + k++; names.push(s.toLowerCase()); return s; };
    const wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>' + sheets.map((sh, i) => '<sheet name="' + xml(safeSheet(sh.name)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>';
    const wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
    const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2">' + custom.map((c) => '<numFmt numFmtId="' + c.id + '" formatCode="' + xml(c.code) + '"/>').join('') + '</numFmts><fonts count="4"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><i/><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><i/><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' + xfs.length + '">' + xfs.map((k) => { const [font, nf, al] = k.split('|'); return '<xf numFmtId="' + nf + '" fontId="' + font + '" fillId="0" borderId="0" xfId="0"' + (+nf ? ' applyNumberFormat="1"' : '') + (+font ? ' applyFont="1"' : '') + (al ? ' applyAlignment="1"><alignment horizontal="' + al + '"/></xf>' : '/>'); }).join('') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    const ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>';
    const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>';
    return X.zip([{ name: '[Content_Types].xml', data: ct }, { name: '_rels/.rels', data: rootRels }, { name: 'docProps/core.xml', data: coreProps(docTitle || (sheets[0] && sheets[0].name)) }, { name: 'xl/workbook.xml', data: wb }, { name: 'xl/_rels/workbook.xml.rels', data: wbRels }, { name: 'xl/styles.xml', data: styles }].concat(sheetFiles), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  };
  /* GSD sheet -> xlsx sheet definition (values + formulas + formats) */
  X.sheetModel = (s) => {
    const F = K.formula;
    const ev = F.evaluator(s.cells);
    let maxR = -1, maxC = -1;
    Object.keys(s.cells).forEach((a) => { const p = F.parseAddr(a); if (p) { maxR = Math.max(maxR, p.r); maxC = Math.max(maxC, p.c); } });
    const rows = [];
    for (let r = 0; r <= maxR; r++) {
      const row = [];
      for (let c = 0; c <= maxC; c++) {
        const a = F.addr(r, c), raw = s.cells[a];
        if (raw === undefined) { row.push(null); continue; }
        const fm = (s.fmt && s.fmt[a]) || {};
        const v = ev.get(a);
        const o = { v, b: fm.b, i: fm.it, nf: fm.nf, al: fm.al };
        if (typeof raw === 'string' && raw[0] === '=') o.f = raw.slice(1).replace(/\bAVG\(/gi, 'AVERAGE(').replace(/\*\*/g, '^');
        row.push(o);
      }
      rows.push(row);
    }
    const colW = Array.from({ length: maxC + 1 }, (_, c) => ((s.colW && s.colW[c]) || (K.pref ? K.pref('sheetsColWidth') : 100)) / 7);
    return { name: s.title || 'Sheet1', rows, colW, ev, maxR, maxC, freeze: !!s.freeze };
  };

  /* ---------------- PPTX ---------------- */
  const P_NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  const EMU = 12700; // 1 slide px (960x540 canvas) = 1pt
  const THEME = {
    light: { bg: 'FFFFFF', fg: '16181D' }, dark: { bg: '14171C', fg: 'F2F4F7' }, paper: { bg: 'F6F1E7', fg: '2A2620', font: 'Georgia' }, accent: { bg: null, fg: 'FFFFFF' }
  };
  X.pptx = async (deck) => {
    const acc = hex6(deck.accent || '#2f5bea');
    const media = [];
    const slideFiles = [], slideRels = [];
    let idSeq = 2;
    const sp = (name, x, y, w, h, paras, opts = {}) => '<p:sp><p:nvSpPr><p:cNvPr id="' + idSeq++ + '" name="' + xml(name) + '"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="' + Math.round(x * EMU) + '" y="' + Math.round(y * EMU) + '"/><a:ext cx="' + Math.round(w * EMU) + '" cy="' + Math.round(h * EMU) + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="' + (opts.anchor || 't') + '"><a:normAutofit/></a:bodyPr><a:lstStyle/>' + (paras || '<a:p><a:endParaRPr lang="en-US"/></a:p>') + '</p:txBody></p:sp>';
    const rect = (x, y, w, h, color) => '<p:sp><p:nvSpPr><p:cNvPr id="' + idSeq++ + '" name="Bar"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="' + Math.round(x * EMU) + '" y="' + Math.round(y * EMU) + '"/><a:ext cx="' + Math.round(w * EMU) + '" cy="' + Math.round(h * EMU) + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="' + color + '"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>';
    const rXml = (r, size, color, font, bold) => {
      if (r.br) return '<a:br><a:rPr lang="en-US" sz="' + size + '"/></a:br>';
      return '<a:r><a:rPr lang="en-US" sz="' + size + '"' + (r.b || bold ? ' b="1"' : '') + (r.i ? ' i="1"' : '') + (r.u || r.href ? ' u="sng"' : '') + (r.s ? ' strike="sngStrike"' : '') + ' dirty="0"><a:solidFill><a:srgbClr val="' + (r.href ? (color === 'FFFFFF' || color === 'F2F4F7' ? 'BFD3FF' : '1F5BD8') : color) + '"/></a:solidFill>' + (r.mark ? '<a:highlight><a:srgbClr val="FFF59D"/></a:highlight>' : '') + '<a:latin typeface="' + (r.code ? 'Consolas' : font) + '"/></a:rPr><a:t>' + xml(r.text) + '</a:t></a:r>';
    };
    const parasXml = (blocks, base, color, font, align) => {
      let out = '';
      blocks.forEach((b) => {
        if (b.type === 'img' || b.type === 'hr') return;
        if (b.type === 'table') { b.rows.forEach((row) => { out += '<a:p>' + row.map((c, i) => (i ? rXml({ text: '  |  ' }, base * 80, color, font) : '') + c.runs.map((r) => rXml(r, base * 80, color, font, c.head)).join('')).join('') + '</a:p>'; }); return; }
        let size = base * 100, bold = false, pPr = '<a:pPr' + (align ? ' algn="' + align + '"' : '') + '><a:spcAft><a:spcPts val="' + Math.round(base * 40) + '"/></a:spcAft><a:buNone/></a:pPr>';
        if (b.type === 'h') { size = Math.round(base * [0, 1.5, 1.3, 1.15][b.level] * 100); bold = true; }
        if (b.type === 'code') size = Math.round(base * 75);
        if (b.type === 'li') {
          const ind = Math.round((b.level + 1) * base * 1.3 * EMU), hang = Math.round(base * 1.1 * EMU);
          pPr = '<a:pPr marL="' + ind + '" indent="-' + hang + '"><a:spcAft><a:spcPts val="' + Math.round(base * 30) + '"/></a:spcAft>' + (b.list === 'num' ? '<a:buFont typeface="+mj-lt"/><a:buAutoNum type="arabicPeriod"' + (b.idx > 1 ? '' : '') + '/>' : b.list === 'none' ? '<a:buNone/>' : '<a:buFont typeface="Arial"/><a:buChar char="•"/>') + '</a:pPr>';
        }
        out += '<a:p>' + pPr + b.runs.map((r) => rXml(Object.assign({}, r, b.type === 'code' ? { code: true } : {}), size, color, font, bold)).join('') + '<a:endParaRPr lang="en-US" sz="' + size + '"/></a:p>';
      });
      return out || '<a:p><a:endParaRPr lang="en-US"/></a:p>';
    };
    for (let i = 0; i < deck.slides.length; i++) {
      const sl = deck.slides[i];
      const th = THEME[deck.theme] || THEME.light;
      let bg = th.bg || acc, fg = th.fg;
      if (sl.layout === 'section') { bg = acc; fg = 'FFFFFF'; }
      const font = th.font || 'Calibri';
      const rels = ['<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>'];
      idSeq = 2;
      let tree = '';
      const imgs = [];
      const bodyBlocks = (md) => { const bl = X.mdToBlocks(md); bl.forEach((b) => { if (b.type === 'img') imgs.push(b); }); return bl; };
      const title = [{ type: 'p', runs: [{ text: sl.title || '' }] }];
      const underline = deck.theme === 'light' || deck.theme === 'paper';
      if (sl.layout === 'title' || sl.layout === 'section') {
        const big = sl.layout === 'title' ? 64 : 60;
        tree += sp('Title', 72, 150, 816, 150, parasXml(title, big, fg, font).replace(/<a:r><a:rPr lang="en-US" sz="(\d+)"/g, '<a:r><a:rPr lang="en-US" sz="$1" b="1"'), { anchor: 'b' });
        if (underline) tree += rect(72, 312, 64, 5, sl.layout === 'section' ? 'FFFFFF' : acc);
        tree += sp('Subtitle', 72, 336, 816, 150, parasXml(bodyBlocks(sl.body), 26, fg, font));
      } else {
        const hasTitle = sl.layout !== 'blank' || sl.title;
        if (hasTitle) tree += sp('Title', 72, 56, 816, 70, parasXml(title, 38, fg, font).replace(/<a:r><a:rPr lang="en-US" sz="(\d+)"/g, '<a:r><a:rPr lang="en-US" sz="$1" b="1"'), { anchor: 'b' });
        const top = hasTitle ? 150 : 56;
        if (sl.layout === 'two') {
          tree += sp('Left', 72, top, 388, 470 - top, parasXml(bodyBlocks(sl.body), 24, fg, font));
          tree += sp('Right', 500, top, 388, 470 - top, parasXml(bodyBlocks(sl.body2), 24, fg, font));
        } else {
          const bl = bodyBlocks(sl.body);
          const h = imgs.length ? 160 : 484 - top;
          tree += sp('Body', 72, top, 816, h, parasXml(bl, 24, fg, font, sl.layout === 'blank' ? 'ctr' : ''), { anchor: sl.layout === 'blank' && !imgs.length ? 'ctr' : 't' });
        }
      }
      // images: laid out in the lower area
      let imgY = sl.layout === 'two' ? 330 : (sl.layout === 'title' || sl.layout === 'section') ? 400 : 320;
      const ims = [];
      for (const b of imgs) { const im = await X.imageForOffice(b.src); if (im) ims.push(im); }
      if (ims.length) {
        const areaW = 816, areaH = 500 - imgY, gap = 16, each = (areaW - gap * (ims.length - 1)) / ims.length;
        let x = 72;
        ims.forEach((im) => {
          const sc = Math.min(each / im.w, areaH / im.h);
          const w = im.w * sc, h = im.h * sc;
          const name = 'image' + (media.length + 1) + '.' + im.ext;
          media.push({ name, bytes: im.bytes });
          const rid = 'rId' + (rels.length + 1);
          rels.push('<Relationship Id="' + rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/' + name + '"/>');
          const id = idSeq++;
          tree += '<p:pic><p:nvPicPr><p:cNvPr id="' + id + '" name="' + name + '"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="' + Math.round((x + (each - w) / 2) * EMU) + '" y="' + Math.round(imgY * EMU) + '"/><a:ext cx="' + Math.round(w * EMU) + '" cy="' + Math.round(h * EMU) + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>';
          x += each + gap;
        });
      }
      if (i > 0 && (!K.pref || K.pref('slidesShowNumbers'))) tree += sp('Number', 820, 506, 112, 20, '<a:p><a:pPr algn="r"/>' + rXml({ text: (i + 1) + ' / ' + deck.slides.length }, 1200, fg, font) + '</a:p>');
      const sld = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld ' + P_NS + '><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="' + bg + '"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' + tree + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>';
      slideFiles.push({ name: 'ppt/slides/slide' + (i + 1) + '.xml', data: sld });
      slideRels.push({ name: 'ppt/slides/_rels/slide' + (i + 1) + '.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels.join('') + '</Relationships>' });
    }
    const n = deck.slides.length;
    const pres = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation ' + P_NS + ' saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>' + deck.slides.map((_, i) => '<p:sldId id="' + (256 + i) + '" r:id="rId' + (i + 3) + '"/>').join('') + '</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle><a:defPPr><a:defRPr lang="en-US"/></a:defPPr></p:defaultTextStyle></p:presentation>';
    const presRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>' + deck.slides.map((_, i) => '<Relationship Id="rId' + (i + 3) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide' + (i + 1) + '.xml"/>').join('') + '</Relationships>';
    const emptyTree = '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree>';
    const master = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldMaster ' + P_NS + '><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg>' + emptyTree + '</p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr><a:defRPr sz="4400"/></a:lvl1pPr></p:titleStyle><p:bodyStyle><a:lvl1pPr><a:defRPr sz="2400"/></a:lvl1pPr></p:bodyStyle><p:otherStyle><a:lvl1pPr><a:defRPr sz="1800"/></a:lvl1pPr></p:otherStyle></p:txStyles></p:sldMaster>';
    const masterRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>';
    const layout = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldLayout ' + P_NS + ' type="blank" preserve="1"><p:cSld name="Blank">' + emptyTree + '</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>';
    const layoutRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>';
    const clr = (n2, v) => '<a:' + n2 + '><a:srgbClr val="' + v + '"/></a:' + n2 + '>';
    const theme = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="GSD"><a:themeElements><a:clrScheme name="GSD"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>' + clr('dk2', '16181D') + clr('lt2', 'EEF0F3') + clr('accent1', acc) + clr('accent2', '0F9D76') + clr('accent3', 'D97706') + clr('accent4', 'DC2626') + clr('accent5', '7C3AED') + clr('accent6', '0891B2') + clr('hlink', '1F5BD8') + clr('folHlink', '7C3AED') + '</a:clrScheme><a:fontScheme name="GSD"><a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="GSD"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>';
    const ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>' + deck.slides.map((_, i) => '<Override PartName="/ppt/slides/slide' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>').join('') + '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>';
    const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>';
    return X.zip([{ name: '[Content_Types].xml', data: ct }, { name: '_rels/.rels', data: rootRels }, { name: 'docProps/core.xml', data: coreProps(deck.title) }, { name: 'ppt/presentation.xml', data: pres }, { name: 'ppt/_rels/presentation.xml.rels', data: presRels }, { name: 'ppt/slideMasters/slideMaster1.xml', data: master }, { name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels', data: masterRels }, { name: 'ppt/slideLayouts/slideLayout1.xml', data: layout }, { name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels', data: layoutRels }, { name: 'ppt/theme/theme1.xml', data: theme }].concat(slideFiles, slideRels, media.map((m) => ({ name: 'ppt/media/' + m.name, data: m.bytes }))), 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
  };

  /* ---------------- PDF ---------------- */
  const HV = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  const HVB = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
  const WIN = { '€': 128, '‚': 130, 'ƒ': 131, '„': 132, '…': 133, '†': 134, '‡': 135, 'ˆ': 136, '‰': 137, 'Š': 138, '‹': 139, 'Œ': 140, 'Ž': 142, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '˜': 152, '™': 153, 'š': 154, '›': 155, 'œ': 156, 'ž': 158, 'Ÿ': 159 };
  const SUBST = { '☐': '[ ]', '☑': '[x]', '✓': 'v', '✔': 'v', '→': '->', '←': '<-', '≥': '>=', '≤': '<=', '≠': '!=', '−': '-', '×': 'x', '÷': '/', ' ': ' ', '\t': '    ', '◦': '-', '▪': '-', '★': '*', '·': '·' };
  const pdfText = (s) => { let o = ''; for (const ch of String(s)) { if (SUBST[ch] !== undefined && SUBST[ch] !== ch) { o += SUBST[ch]; continue; } const c = ch.codePointAt(0); if (c < 128 || (c >= 160 && c < 256) || WIN[ch]) o += ch; else o += '?'; } return o; };
  const codeOf = (ch) => { const c = ch.charCodeAt(0); return c < 256 && !(c >= 128 && c < 160) ? c : WIN[ch] || 63; };
  const fontKey = (r) => (r.code ? 'F5' : r.b && r.i ? 'F4' : r.b ? 'F2' : r.i ? 'F3' : 'F1');
  const charW = (ch, f) => { if (f === 'F5') return 600; const c = ch.charCodeAt(0); const t = f === 'F2' || f === 'F4' ? HVB : HV; return c >= 32 && c <= 126 ? t[c - 32] : 556; };
  X.measure = (s, f, size) => { let w = 0; for (const ch of s) w += charW(ch, f); return (w * size) / 1000; };
  const rgb = (h) => { h = hex6(h); return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255].map((v) => v.toFixed(3)).join(' '); };

  class Pdf {
    constructor(w, h) { this.w = w; this.h = h; this.pages = []; this.images = []; this.page = null; }
    addPage(bg) { this.page = { ops: [] }; this.pages.push(this.page); if (bg) this.rect(0, 0, this.w, this.h, bg); return this.page; }
    rect(x, y, w, h, fill, stroke, lw = 0.6) {
      const o = this.page.ops;
      if (fill) o.push(rgb(fill) + ' rg ' + x.toFixed(2) + ' ' + (this.h - y - h).toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re f');
      if (stroke) o.push(rgb(stroke) + ' RG ' + lw + ' w ' + x.toFixed(2) + ' ' + (this.h - y - h).toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re S');
    }
    line(x1, y1, x2, y2, color, lw = 0.6) { this.page.ops.push(rgb(color) + ' RG ' + lw + ' w ' + x1.toFixed(2) + ' ' + (this.h - y1).toFixed(2) + ' m ' + x2.toFixed(2) + ' ' + (this.h - y2).toFixed(2) + ' l S'); }
    text(x, y, s, f, size, color) {
      s = pdfText(s);
      if (!s) return;
      let hexs = ''; for (const ch of s) hexs += codeOf(ch).toString(16).padStart(2, '0');
      this.page.ops.push('BT ' + rgb(color || '000000') + ' rg /' + f + ' ' + size.toFixed(2) + ' Tf ' + x.toFixed(2) + ' ' + (this.h - y).toFixed(2) + ' Td <' + hexs + '> Tj ET');
    }
    image(im, x, y, w, h) {
      let idx = this.images.indexOf(im);
      if (idx < 0) { this.images.push(im); idx = this.images.length - 1; }
      this.page.ops.push('q ' + w.toFixed(2) + ' 0 0 ' + h.toFixed(2) + ' ' + x.toFixed(2) + ' ' + (this.h - y - h).toFixed(2) + ' cm /Im' + idx + ' Do Q');
    }
    output(title) {
      const chunks = []; let len = 0; const offs = [];
      const put = (d) => { const b = typeof d === 'string' ? latin1(d) : d; chunks.push(b); len += b.length; };
      const latin1 = (s) => { const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; };
      const fonts = ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique', 'Courier'];
      const nFont = fonts.length, nImg = this.images.length, nPage = this.pages.length;
      // ids: 1 catalog, 2 pages, 3 info, fonts 4.., images, then page/content pairs
      const fontId = (i) => 4 + i, imgId = (i) => 4 + nFont + i, pageId = (i) => 4 + nFont + nImg + i * 2, contId = (i) => pageId(i) + 1;
      const total = 3 + nFont + nImg + nPage * 2;
      const obj = (id, body) => { offs[id] = len; put(id + ' 0 obj\n'); put(body); put('\nendobj\n'); };
      put('%PDF-1.4\n%âãÏÓ\n');
      obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
      obj(2, '<< /Type /Pages /Count ' + nPage + ' /Kids [' + this.pages.map((_, i) => pageId(i) + ' 0 R').join(' ') + '] >>');
      const t = pdfText(title || 'GSD').replace(/[()\\]/g, (c) => '\\' + c);
      obj(3, '<< /Title (' + t + ') /Producer (GSD) /CreationDate (D:' + new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14) + ') >>');
      fonts.forEach((f, i) => obj(fontId(i), '<< /Type /Font /Subtype /Type1 /BaseFont /' + f + ' /Encoding /WinAnsiEncoding >>'));
      this.images.forEach((im, i) => { offs[imgId(i)] = len; put(imgId(i) + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.bytes.length + ' >>\nstream\n'); put(im.bytes); put('\nendstream\nendobj\n'); });
      const res = '<< /Font << ' + fonts.map((_, i) => '/F' + (i + 1) + ' ' + fontId(i) + ' 0 R').join(' ') + ' >>' + (nImg ? ' /XObject << ' + this.images.map((_, i) => '/Im' + i + ' ' + imgId(i) + ' 0 R').join(' ') + ' >>' : '') + ' >>';
      this.pages.forEach((p, i) => {
        obj(pageId(i), '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + this.w.toFixed(2) + ' ' + this.h.toFixed(2) + '] /Resources ' + res + ' /Contents ' + contId(i) + ' 0 R >>');
        const s = p.ops.join('\n');
        const b = latin1(s);
        offs[contId(i)] = len; put(contId(i) + ' 0 obj\n<< /Length ' + b.length + ' >>\nstream\n'); put(b); put('\nendstream\nendobj\n');
      });
      const xref = len;
      let x = 'xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n';
      for (let i = 1; i <= total; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
      put(x + 'trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
      return new Blob(chunks, { type: 'application/pdf' });
    }
  }
  X.Pdf = Pdf;

  /* wrap runs into lines of segments */
  const wrapRuns = (runs, width, size) => {
    const lines = []; let line = [], lw = 0;
    const push = () => { lines.push({ segs: line, w: lw }); line = []; lw = 0; };
    runs.forEach((r) => {
      if (r.br) { push(); return; }
      const f = fontKey(r);
      const parts = String(r.text).split(/(\s+)/);
      parts.forEach((p) => {
        if (!p) return;
        if (/^\s+$/.test(p)) { if (!line.length) return; p = ' '; }
        let w = X.measure(pdfText(p), f, size);
        if (lw + w > width && line.length && p !== ' ') push();
        if (p === ' ' && !line.length) return;
        // break very long words
        while (w > width && p.length > 1) {
          let k = p.length;
          while (k > 1 && X.measure(pdfText(p.slice(0, k)), f, size) > width - lw) k--;
          line.push(Object.assign({}, r, { text: p.slice(0, k), f })); lw += X.measure(pdfText(p.slice(0, k)), f, size); push();
          p = p.slice(k); w = X.measure(pdfText(p), f, size);
        }
        const last = line[line.length - 1];
        if (last && last.f === f && fontKey(last) === f && last.href === r.href && !!last.u === !!r.u && !!last.s === !!r.s && !!last.mark === !!r.mark && last.color === r.color) last.text += p;
        else line.push(Object.assign({}, r, { text: p, f }));
        lw += w;
      });
    });
    if (line.length || !lines.length) push();
    lines.forEach((l) => { const t = l.segs[l.segs.length - 1]; if (t && /\s$/.test(t.text)) { l.w -= X.measure(' ', t.f, size); t.text = t.text.replace(/\s+$/, ''); } });
    return lines;
  };
  const drawLine = (pdf, l, x, y, size, color, align, width) => {
    let cx = x + (align === 'center' ? (width - l.w) / 2 : align === 'right' ? width - l.w : 0);
    l.segs.forEach((s) => {
      const w = X.measure(pdfText(s.text), s.f, size);
      if (s.mark) pdf.rect(cx, y - size * 0.85, w, size * 1.1, 'FFF2A8');
      if (s.code && !s.inPre) pdf.rect(cx - 1, y - size * 0.82, w + 2, size * 1.05, 'EEF0F3');
      const col = s.href ? '1F5BD8' : s.color || color;
      pdf.text(cx, y, s.text, s.f, size, col);
      if (s.u || s.href) pdf.line(cx, y + size * 0.15, cx + w, y + size * 0.15, col, size / 18);
      if (s.s) pdf.line(cx, y - size * 0.3, cx + w, y - size * 0.3, col, size / 18);
      cx += w;
    });
  };

  /* Flow blocks into a PDF. area: {x, y, w, h}; paginate: add pages when full */
  X.flow = async (pdf, blocks, o) => {
    const base = o.size || 11, color = o.color || '16181D';
    const area = o.area;
    let y = o.startY != null ? o.startY : area.y;
    const bottom = area.y + area.h;
    const newPage = () => { if (!o.paginate) return false; pdf.addPage(o.bg); if (o.onPage) o.onPage(); y = area.y; return true; };
    const need = (h) => { if (y + h > bottom) { if (!newPage()) return false; } return true; };
    const numbers = {};
    for (const b of blocks) {
      if (b.type === 'hr') { if (!need(base)) break; y += base * 0.6; pdf.line(area.x, y, area.x + area.w, y, 'BBBBBB', 0.8); y += base * 0.8; continue; }
      if (b.type === 'img') {
        const im = await X.imageForPdf(b.src);
        if (!im) continue;
        let w = Math.min(area.w, im.nw * 0.75), h = (im.h / im.w) * w;
        const maxH = Math.min(area.h * 0.7, o.paginate ? area.h * 0.7 : bottom - y);
        if (h > maxH) { w *= maxH / h; h = maxH; }
        if (h < 4) continue;
        if (!need(h + base * 0.5)) break;
        pdf.image(im, area.x + (o.center ? (area.w - w) / 2 : 0), y, w, h);
        y += h + base * 0.6;
        continue;
      }
      if (b.type === 'table') {
        const n = Math.max(...b.rows.map((r) => r.length));
        const cw = area.w / n, pad = 4, fs = base * 0.9, lh = fs * 1.3;
        for (const row of b.rows) {
          const wrapped = Array.from({ length: n }, (_, c) => wrapRuns(((row[c] || { runs: [] }).runs).map((r) => Object.assign({}, r, { b: r.b || (row[c] && row[c].head) })), cw - pad * 2, fs));
          const rh = Math.max(...wrapped.map((w) => w.length)) * lh + pad * 2;
          if (!need(rh)) break;
          wrapped.forEach((lines, c) => {
            const cx = area.x + c * cw;
            if (row[c] && row[c].head) pdf.rect(cx, y, cw, rh, 'F2F2F2');
            pdf.rect(cx, y, cw, rh, null, 'BFBFBF', 0.5);
            lines.forEach((l, i) => drawLine(pdf, l, cx + pad, y + pad + fs + i * lh - fs * 0.15, fs, color, '', cw - pad * 2));
          });
          y += rh;
        }
        y += base * 0.8;
        continue;
      }
      let size = base, lhm = 1.45, indent = 0, before = 0, after = base * 0.55, prefix = null;
      let runs = b.runs || [];
      if (b.type === 'h') { size = base * [0, 1.8, 1.45, 1.2][b.level]; runs = runs.map((r) => Object.assign({}, r, { b: true })); lhm = 1.25; before = base * 0.6; after = base * 0.4; }
      if (b.type === 'code') { size = base * 0.85; runs = runs.map((r) => Object.assign({}, r, { code: true, inPre: true })); after = base * 0.6; }
      if (b.quote) indent = 14;
      if (b.type === 'li') {
        indent += 16 * (b.level + 1);
        after = base * 0.25;
        if (b.list === 'num') { numbers[b.listId] = b.idx; prefix = b.idx + '.'; }
        else if (b.list === 'bullet') prefix = ['•', '-', '•'][b.level % 3];
      }
      const lh = size * lhm;
      const width = area.w - indent;
      const lines = wrapRuns(runs.length ? runs : [{ text: '' }], width, size);
      y += before;
      const blockTop = y;
      if (b.type === 'code') { const hTot = lines.length * lh + 8; if (!need(Math.min(hTot, area.h))) break; pdf.rect(area.x, y, area.w, Math.min(hTot, bottom - y), 'F1F2F4'); y += 4; }
      let first = true, stop = false;
      for (const l of lines) {
        if (!need(lh)) { stop = true; break; }
        const baseline = y + size;
        if (first && prefix) pdf.text(area.x + indent - 12, baseline, prefix, 'F1', size, color);
        drawLine(pdf, l, area.x + indent + (b.type === 'code' ? 6 : 0), baseline, size, color, b.align === 'both' ? '' : b.align, width);
        y += lh; first = false;
      }
      if (b.quote && pdf.page) pdf.rect(area.x + 2, Math.max(area.y, blockTop), 3, Math.max(0, y - Math.max(area.y, blockTop)), o.accent || '2F5BEA');
      if (stop) break;
      y += after + (b.type === 'code' ? 4 : 0);
    }
    return y;
  };

  X.blocksToPdf = async (title, blocks, opts = {}) => {
    const pg = pageDims(), mg = margin();
    const pdf = new Pdf(pg.w, pg.h);
    const base = opts.size || (K.pref ? K.pref('exportFontSize') : 11);
    let pageNo = 0;
    const footer = () => { pageNo++; const s = String(pageNo); pdf.text(pg.w - mg - X.measure(s, 'F1', 8), pg.h - mg / 2, s, 'F1', 8, '888888'); };
    pdf.addPage(); footer();
    const area = { x: mg, y: mg, w: pg.w - mg * 2, h: pg.h - mg * 2 };
    const titleBlocks = title ? [{ type: 'h', level: 1, runs: [{ text: title }] }] : [];
    await X.flow(pdf, titleBlocks.concat(blocks), { area, size: base, paginate: true, onPage: footer });
    return pdf.output(title);
  };

  /* Table (rows of strings) to PDF, landscape; used for sheets, tasks, contacts */
  X.tableToPdf = (title, rows, opts = {}) => {
    const pg = pageDims();
    const W = pg.h, H = pg.w, mg = Math.min(margin(), 40);
    const pdf = new Pdf(W, H);
    const fs = opts.size || 9, lh = fs * 1.35, pad = 3;
    const n = Math.max(1, ...rows.map((r) => r.length));
    const weights = opts.colW && opts.colW.length ? opts.colW.slice(0, n) : Array(n).fill(1);
    while (weights.length < n) weights.push(1);
    const sum = weights.reduce((a, b) => a + b, 0);
    const widths = weights.map((w) => (w / sum) * (W - mg * 2));
    const fit = (s, f, w) => { s = pdfText(s); if (X.measure(s, f, fs) <= w) return s; while (s.length > 1 && X.measure(s + '…', f, fs) > w) s = s.slice(0, -1); return s + '…'; };
    let y, page = 0;
    const head = opts.header !== false && rows.length > 1 ? rows[0] : null;
    const drawRow = (row, isHead, style) => {
      let x = mg;
      for (let c = 0; c < n; c++) {
        const cell = row[c] == null ? '' : row[c];
        const st = (style && style[c]) || {};
        const f = isHead || st.b ? (st.i ? 'F4' : 'F2') : st.i ? 'F3' : 'F1';
        if (isHead) pdf.rect(x, y, widths[c], lh + pad, 'EEF0F3');
        pdf.rect(x, y, widths[c], lh + pad, null, 'D0D4DA', 0.4);
        const s = fit(String(cell), f, widths[c] - pad * 2);
        const tw = X.measure(s, f, fs);
        const al = st.al || (st.num ? 'ar' : '');
        const tx = al === 'ar' ? x + widths[c] - pad - tw : al === 'ac' ? x + (widths[c] - tw) / 2 : x + pad;
        pdf.text(tx, y + fs + pad / 2, s, f, fs, st.err ? 'C62828' : '16181D');
        x += widths[c];
      }
      y += lh + pad;
    };
    const start = () => { pdf.addPage(); page++; y = mg; pdf.text(mg, y + 12, title || '', 'F2', 13, '16181D'); pdf.text(W - mg - 40, H - mg / 2, 'Page ' + page, 'F1', 8, '888888'); y += 24; if (head) drawRow(head, true); };
    start();
    rows.slice(head ? 1 : 0).forEach((r, i) => { if (y + lh + pad > H - mg) start(); drawRow(r, false, opts.styles && opts.styles[i + (head ? 1 : 0)]); });
    return pdf.output(title);
  };

  X.slidesToPdf = async (deck) => {
    const pdf = new Pdf(960, 540);
    const acc = hex6(deck.accent || '#2f5bea');
    for (let i = 0; i < deck.slides.length; i++) {
      const sl = deck.slides[i];
      const th = THEME[deck.theme] || THEME.light;
      let bg = th.bg || acc, fg = th.fg;
      if (sl.layout === 'section') { bg = acc; fg = 'FFFFFF'; }
      pdf.addPage(bg);
      const titleB = [{ type: 'h', level: 1, runs: [{ text: sl.title || '' }] }];
      const underline = deck.theme === 'light' || deck.theme === 'paper';
      if (sl.layout === 'title' || sl.layout === 'section') {
        const y = await X.flow(pdf, titleB, { area: { x: 72, y: 170, w: 816, h: 150 }, size: (sl.layout === 'title' ? 64 : 60) / 1.8, color: fg });
        if (underline) pdf.rect(72, y + 4, 64, 5, sl.layout === 'section' ? 'FFFFFF' : acc);
        await X.flow(pdf, X.mdToBlocks(sl.body), { area: { x: 72, y: y + 28, w: 816, h: 480 - y }, size: 26, color: fg, accent: acc });
      } else {
        let top = 56;
        if (sl.layout !== 'blank' || sl.title) { const y = await X.flow(pdf, [{ type: 'h', level: 1, runs: [{ text: sl.title || '' }] }], { area: { x: 72, y: 56, w: 816, h: 90 }, size: 38 / 1.8, color: fg }); top = Math.max(150, y + 20); }
        if (sl.layout === 'two') {
          await X.flow(pdf, X.mdToBlocks(sl.body), { area: { x: 72, y: top, w: 388, h: 500 - top }, size: 24, color: fg, accent: acc });
          await X.flow(pdf, X.mdToBlocks(sl.body2), { area: { x: 500, y: top, w: 388, h: 500 - top }, size: 24, color: fg, accent: acc });
        } else await X.flow(pdf, X.mdToBlocks(sl.body).map((b) => (sl.layout === 'blank' ? Object.assign({}, b, { align: 'center' }) : b)), { area: { x: 72, y: top, w: 816, h: 500 - top }, size: 24, color: fg, accent: acc, center: sl.layout === 'blank' });
      }
      if (i > 0 && (!K.pref || K.pref('slidesShowNumbers'))) { const s = (i + 1) + ' / ' + deck.slides.length; pdf.text(932 - X.measure(s, 'F1', 13), 522, s, 'F1', 13, fg); }
    }
    return pdf.output(deck.title);
  };

  /* ---------------- high-level per-item exports ---------------- */
  const save = (blob, name) => { U.download(name, blob); K.ui.toast('Exported ' + name, { ms: 2000 }); };
  const guard = async (fn) => { try { await fn(); } catch (e) { console.error(e); K.ui.toast('Export failed: ' + e.message, { error: true, ms: 5000 }); } };
  X.docDocx = (d) => guard(async () => save(await X.docx(d.title, X.htmlToBlocks(d.html)), fileName(d.title, 'docx')));
  X.docPdf = (d) => guard(async () => save(await X.blocksToPdf(d.title, X.htmlToBlocks(d.html)), fileName(d.title, 'pdf')));
  X.noteDocx = (n) => guard(async () => save(await X.docx(n.title, X.mdToBlocks(n.body)), fileName(n.title, 'docx')));
  X.notePdf = (n) => guard(async () => save(await X.blocksToPdf(n.title, X.mdToBlocks(n.body)), fileName(n.title, 'pdf')));
  /* the whole spreadsheet, one worksheet per tab */
  X.sheetBook = (s) => {
    const B = K.book, root = B.root(s) || s, tabs = B.tabs(root);
    /* a plain one-tab spreadsheet keeps its title as the worksheet name */
    const plain = tabs.length <= 1 && !root.tabName && !Object.values(root.cells || {}).some((v) => typeof v === 'string' && v[0] === '=' && v.includes('!'));
    const models = plain ? [X.sheetModel(root)] : tabs.map((t) => Object.assign(X.sheetModel(t), { name: B.name(t) }));
    return { title: root.title, models };
  };
  X.sheetXlsx = (s) => guard(async () => { const b = X.sheetBook(s); save(X.xlsx(b.models, b.title), fileName(b.title, 'xlsx')); });
  X.sheetPdf = (s) => guard(async () => {
    const m = X.sheetModel(s);
    const rows = m.rows.map((r) => r.map((c) => (c ? K.formula.format(c.v, c.nf) : '')));
    const styles = m.rows.map((r) => r.map((c) => (c ? { b: c.b, i: c.i, al: c.al, num: typeof c.v === 'number', err: c.v instanceof K.formula.Err } : {})));
    save(X.tableToPdf(s.title, rows.length ? rows : [['(empty)']], { colW: m.colW, header: false, styles }), fileName(s.title, 'pdf'));
  });
  X.deckPptx = (d) => guard(async () => save(await X.pptx(d), fileName(d.title, 'pptx')));
  X.deckPdf = (d) => guard(async () => save(await X.slidesToPdf(d), fileName(d.title, 'pdf')));
  X.tableExport = (title, rows, fmt, colW) => guard(async () => {
    if (fmt === 'xlsx') save(X.xlsx([{ name: title, rows: rows.map((r, i) => r.map((v) => (i === 0 ? { v, b: true } : v))), colW: colW || rows[0].map((h, c) => Math.min(50, Math.max(8, ...rows.slice(0, 200).map((r) => String(r[c] == null ? '' : r[c]).length + 2)))), freeze: true }]), fileName(title, 'xlsx'));
    else save(X.tableToPdf(title, rows.map((r) => r.map((v) => (v == null ? '' : String(v)))), { colW: colW || rows[0].map((h, c) => Math.min(40, Math.max(6, ...rows.slice(0, 200).map((r) => String(r[c] == null ? '' : r[c]).length)))) }), fileName(title, 'pdf'));
  });
  X.mdExport = (title, md, fmt) => guard(async () => save(fmt === 'docx' ? await X.docx(title, X.mdToBlocks(md)) : await X.blocksToPdf(title, X.mdToBlocks(md)), fileName(title, fmt)));
})();

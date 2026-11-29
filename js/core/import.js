/* File import: reads Word (.docx), Excel (.xlsx), PowerPoint (.pptx), OpenDocument (.odt .ods .odp), RTF, HTML, Markdown, CSV and text files.
   Everything runs in the browser. Zip files are opened with the browser's built-in DecompressionStream, so no library is needed.
   K.imp.read(file, 'docs' | 'sheets' | 'slides' | 'notes') returns data in the shape that editor stores. */
(function () {
  'use strict';
  const U = K.util, esc = U.esc;
  const IMP = (K.imp = {});
  const dec = new TextDecoder('utf-8');
  const MAXIMG = 3 * 1048576;
  const OLD = /\.(doc|xls|ppt|pages|numbers|key|wps|wpd)$/i;
  IMP.accept = {
    docs: '.docx,.odt,.rtf,.html,.htm,.md,.markdown,.txt,.csv,.tsv,.doc,.pages',
    sheets: '.xlsx,.xlsm,.ods,.csv,.tsv,.json,.html,.htm,.txt,.xls,.numbers',
    slides: '.pptx,.odp,.md,.markdown,.txt,.docx,.ppt,.key',
    notes: '.md,.markdown,.txt,.docx,.odt,.rtf,.html,.htm,.csv,.tsv,.doc'
  };
  IMP.formats = {
    docs: 'Word (.docx), OpenDocument text (.odt), RTF, HTML, Markdown, text, CSV and TSV',
    sheets: 'Excel (.xlsx, .xlsm), OpenDocument spreadsheet (.ods), CSV, TSV, JSON, HTML tables and pasted text',
    slides: 'PowerPoint (.pptx), OpenDocument presentation (.odp), Word headings (.docx), Markdown outlines and text',
    notes: 'Markdown, text, Word (.docx), OpenDocument text (.odt), RTF, HTML and CSV'
  };

  /* ---------- zip ---------- */
  const inflate = async (u8) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  IMP.unzip = async (buf) => {
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot open zip-based files (no DecompressionStream). Use a current Chrome, Edge, Firefox or Safari.');
    const u8 = new Uint8Array(buf), dv = new DataView(buf);
    let e = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65558); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('This file is not a valid Office or OpenDocument file (it is not a zip archive).');
    const n = dv.getUint16(e + 10, true);
    let p = dv.getUint32(e + 16, true);
    const files = {};
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const flags = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + el + cl;
      if (!name.endsWith('/')) files[name] = { flags, method, csz, off };
    }
    const z = {
      names: Object.keys(files),
      has: (name) => !!files[name],
      async bytes(name) {
        const f = files[name];
        if (!f) return null;
        if (f.flags & 1) throw new Error('This file is password protected. Remove the password and try again.');
        const nl = dv.getUint16(f.off + 26, true), el = dv.getUint16(f.off + 28, true), s = f.off + 30 + nl + el;
        const raw = u8.subarray(s, s + f.csz);
        if (f.method === 0) return raw;
        if (f.method === 8) return inflate(raw);
        throw new Error('Unsupported compression in this file.');
      },
      async text(name) { const b = await this.bytes(name); return b ? dec.decode(b) : null; },
      async xml(name) {
        const t = await this.text(name);
        if (t == null) return null;
        const d = new DOMParser().parseFromString(t, 'application/xml');
        if (d.querySelector('parsererror')) throw new Error('Could not read ' + name + ' inside the file.');
        return d;
      }
    };
    return z;
  };

  /* ---------- xml helpers (namespace-blind) ---------- */
  const kids = (el, local) => (el ? Array.from(el.children).filter((c) => !local || c.localName === local) : []);
  const kid = (el, local) => kids(el, local)[0] || null;
  const all = (el, local) => (el ? Array.from(el.getElementsByTagNameNS('*', local)) : []);
  const at = (el, name) => { if (!el) return null; for (const a of Array.from(el.attributes)) if (a.localName === name) return a.value; return null; };
  const rid = (el) => (el ? el.getAttribute('r:id') || at(el, 'id') : null);
  const on = (el, local) => { const k = kid(el, local); if (!k) return false; const v = at(k, 'val'); return v === null || !/^(0|false|none|off)$/i.test(v); };
  const rel = async (z, path) => {
    const parts = path.split('/'), file = parts.pop(), d = await z.xml(parts.join('/') + (parts.length ? '/' : '') + '_rels/' + file + '.rels');
    const m = {};
    all(d, 'Relationship').forEach((r) => { m[r.getAttribute('Id')] = { target: r.getAttribute('Target'), type: (r.getAttribute('Type') || '').split('/').pop(), ext: r.getAttribute('TargetMode') === 'External' }; });
    return m;
  };
  const resolve = (base, target) => {
    if (target[0] === '/') return target.slice(1);
    const out = base.split('/').slice(0, -1);
    target.split('/').forEach((s) => { if (s === '..') out.pop(); else if (s !== '.') out.push(s); });
    return out.join('/');
  };
  const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml' };
  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const image = async (z, path, stats) => {
    const ext = (path.split('.').pop() || '').toLowerCase();
    if (!MIME[ext]) { stats.skipped++; return null; }
    const b = await z.bytes(path);
    if (!b) return null;
    if (b.length > MAXIMG) { stats.skipped++; return null; }
    stats.images++;
    return 'data:' + MIME[ext] + ';base64,' + b64(b);
  };
  const coreTitle = async (z) => { try { const d = await z.xml('docProps/core.xml'); const t = d && all(d, 'title')[0]; return t ? t.textContent.trim() : ''; } catch (e) { return ''; } };
  const plainHtml = (t) => String(t || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join('');
  const baseName = (f) => f.name.replace(/\.[^.]+$/, '');

  /* ---------- Word (.docx) ---------- */
  IMP.docx = async (buf, name) => {
    const z = await IMP.unzip(buf);
    const doc = await z.xml('word/document.xml');
    if (!doc) throw new Error('This does not look like a Word document (word/document.xml is missing).');
    const rels = await rel(z, 'word/document.xml').catch(() => ({}));
    const stats = { images: 0, skipped: 0 };
    const styles = {};
    const sd = await z.xml('word/styles.xml').catch(() => null);
    const styleNum = {};
    all(sd, 'style').forEach((s) => { const n = kid(s, 'name'); styles[at(s, 'styleId')] = (n ? at(n, 'val') : '') || ''; const np = kid(kid(s, 'pPr'), 'numPr'); if (np && kid(np, 'numId')) styleNum[at(s, 'styleId')] = { nid: at(kid(np, 'numId'), 'val'), lv: +(at(kid(np, 'ilvl'), 'val') || 0) }; });
    const numFmt = {};
    const nd = await z.xml('word/numbering.xml').catch(() => null);
    if (nd) {
      const abs = {};
      all(nd, 'abstractNum').forEach((a) => { const l = {}; kids(a, 'lvl').forEach((v) => { const f = kid(v, 'numFmt'); l[at(v, 'ilvl')] = f ? at(f, 'val') : 'bullet'; }); abs[at(a, 'abstractNumId')] = l; });
      all(nd, 'num').forEach((n) => { const a = kid(n, 'abstractNumId'); numFmt[at(n, 'numId')] = abs[a ? at(a, 'val') : ''] || {}; });
    }
    let title = '';
    const runHtml = async (r) => {
      const pr = kid(r, 'rPr');
      let out = '';
      for (const c of Array.from(r.children)) {
        const l = c.localName;
        if (l === 't') out += esc(c.textContent);
        else if (l === 'tab') out += ' ';
        else if (l === 'br' || l === 'cr') out += at(c, 'type') === 'page' ? '' : '<br>';
        else if (l === 'drawing' || l === 'pict') {
          const blip = all(c, 'blip')[0] || all(c, 'imagedata')[0];
          const id = blip && (at(blip, 'embed') || at(blip, 'id'));
          if (id && rels[id]) { const url = await image(z, resolve('word/document.xml', rels[id].target), stats); if (url) out += '<img src="' + url + '" alt="' + esc(at(all(c, 'docPr')[0], 'descr') || '') + '">'; }
        }
      }
      if (!out) return '';
      if (pr) {
        if (on(pr, 'b')) out = '<b>' + out + '</b>';
        if (on(pr, 'i')) out = '<i>' + out + '</i>';
        if (on(pr, 'u')) out = '<u>' + out + '</u>';
        if (on(pr, 'strike')) out = '<s>' + out + '</s>';
        const va = kid(pr, 'vertAlign');
        if (va && at(va, 'val') === 'superscript') out = '<sup>' + out + '</sup>';
        if (va && at(va, 'val') === 'subscript') out = '<sub>' + out + '</sub>';
      }
      return out;
    };
    const inline = async (el) => {
      let out = '';
      for (const c of Array.from(el.children)) {
        const l = c.localName;
        if (l === 'r') out += await runHtml(c);
        else if (l === 'hyperlink') { const inner = await inline(c); const id = at(c, 'id'); const href = id && rels[id] && rels[id].ext ? rels[id].target : ''; out += href && /^(https?:|mailto:)/i.test(href) ? '<a href="' + esc(href) + '">' + inner + '</a>' : inner; }
        else if (l === 'ins' || l === 'smartTag' || l === 'fldSimple' || l === 'sdtContent' || l === 'sdt') out += await inline(l === 'sdt' ? (kid(c, 'sdtContent') || c) : c);
      }
      return out;
    };
    const cellHtml = async (tc) => {
      const parts = [];
      for (const p of kids(tc, 'p')) { const h = await inline(p); if (h) parts.push(h); }
      return parts.join('<br>');
    };
    const table = async (t) => {
      let h = '<table>';
      for (const tr of kids(t, 'tr')) {
        const head = !!kid(kid(tr, 'trPr'), 'tblHeader');
        h += '<tr>';
        for (const tc of kids(tr, 'tc')) h += '<' + (head ? 'th' : 'td') + '>' + (await cellHtml(tc) || '<br>') + '</' + (head ? 'th' : 'td') + '>';
        h += '</tr>';
      }
      return h + '</table>';
    };
    const renderList = (items) => {
      let i = 0;
      const level = (lv) => {
        let h = '';
        while (i < items.length && items[i].lv >= lv) {
          const first = items[i], tag = first.ordered ? 'ol' : 'ul';
          h += '<' + tag + '>';
          while (i < items.length && items[i].lv >= lv && items[i].ordered === first.ordered) {
            if (items[i].lv > lv) { h += '<li>' + level(lv + 1) + '</li>'; continue; }
            const it = items[i++];
            h += '<li>' + it.html;
            if (i < items.length && items[i].lv > lv) h += level(lv + 1);
            h += '</li>';
          }
          h += '</' + tag + '>';
          if (i < items.length && items[i].lv < lv) break;
        }
        return h;
      };
      return level(0);
    };
    const body = kid(doc.documentElement, 'body');
    let html = '', list = [];
    const flush = () => { if (list.length) { html += renderList(list); list = []; } };
    const walk = async (parent) => {
      for (const el of Array.from(parent.children)) {
        if (el.localName === 'tbl') { flush(); html += await table(el); continue; }
        if (el.localName === 'sdt') { await walk(kid(el, 'sdtContent') || el); continue; }
        if (el.localName !== 'p') continue;
        const ppr = kid(el, 'pPr'), ps = kid(ppr, 'pStyle'), sid = ps ? at(ps, 'val') : '', sname = (styles[sid] || sid || '').toLowerCase();
        const h = await inline(el);
        const num = kid(ppr, 'numPr'), sn2 = styleNum[sid];
        const nid = num ? at(kid(num, 'numId'), 'val') : sn2 ? sn2.nid : null;
        const byName = /^list (bullet|number)/.exec(sname);
        if ((nid && nid !== '0') || (!num && byName && nid === null)) {
          const lv = num ? +(at(kid(num, 'ilvl'), 'val') || 0) : sn2 ? sn2.lv : (/\s(\d)$/.exec(sname) ? +/\s(\d)$/.exec(sname)[1] - 1 : 0);
          const fm = nid && numFmt[nid] ? (numFmt[nid][String(lv)] || 'bullet') : byName && byName[1] === 'number' ? 'decimal' : 'bullet';
          list.push({ lv, ordered: fm !== 'bullet' && fm !== 'none', html: h || '<br>' });
          continue;
        }
        flush();
        const hm = /^heading\s*(\d)/.exec(sname) || /^heading(\d)/.exec(sid.toLowerCase());
        if (sname === 'title' || hm) {
          const tag = sname === 'title' ? 'h1' : 'h' + Math.min(3, +hm[1]);
          if (!title && sname === 'title') { title = el.textContent.trim(); }
          if (h) html += '<' + tag + '>' + h.replace(/<\/?(b|i)>/g, '') + '</' + tag + '>';
        } else if (sname === 'subtitle') { if (h) html += '<p><i>' + h + '</i></p>'; }
        else if (/quote/.test(sname)) { if (h) html += '<blockquote>' + h + '</blockquote>'; }
        else html += h ? '<p>' + h + '</p>' : '<p><br></p>';
      }
    };
    await walk(body);
    flush();
    html = html.replace(/(<p><br><\/p>){2,}/g, '<p><br></p>');
    const ct = await coreTitle(z);
    if (!title) title = ct || (/^<h1>(.*?)<\/h1>/.exec(html) || [])[1] || '';
    return { title: String(title).replace(/<[^>]+>/g, '').trim() || name || 'Imported document', html, stats };
  };

  /* ---------- Excel (.xlsx) ---------- */
  const DATEIDS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);
  const serialDate = (v) => { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v * 86400000)); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); };
  const cleanNum = (s) => { const n = Number(s); return isFinite(n) ? String(parseFloat(n.toPrecision(15))) : s; };
  const argb = (c) => { const v = at(c, 'rgb'); return v && /^[0-9a-f]{8}$/i.test(v) ? '#' + v.slice(2).toLowerCase() : null; };
  IMP.xlsx = async (buf, name, opts = {}) => {
    const F = K.formula, z = await IMP.unzip(buf);
    const wb = await z.xml('xl/workbook.xml');
    if (!wb) throw new Error('This does not look like an Excel workbook (xl/workbook.xml is missing).');
    const rels = await rel(z, 'xl/workbook.xml');
    const ss = [];
    const sst = await z.xml('xl/sharedStrings.xml').catch(() => null);
    all(sst, 'si').forEach((si) => ss.push(all(si, 't').filter((t) => !(t.parentElement && t.parentElement.localName === 'rPh')).map((t) => t.textContent).join('')));
    const st = await z.xml('xl/styles.xml').catch(() => null);
    const nf = {}; all(st, 'numFmt').forEach((n) => { nf[at(n, 'numFmtId')] = at(n, 'formatCode') || ''; });
    const fonts = kids(kid(st, 'fonts') || (st && all(st, 'fonts')[0]), 'font').map((f) => !!kid(f, 'b') && on(f, 'b'));
    const fills = kids(st && all(st, 'fills')[0], 'fill').map((f) => { const p = kid(f, 'patternFill'); return p && at(p, 'patternType') === 'solid' ? argb(kid(p, 'fgColor')) : null; });
    const xfs = kids(st && all(st, 'cellXfs')[0], 'xf').map((x) => {
      const id = +at(x, 'numFmtId') || 0, code = (nf[id] || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '');
      const date = DATEIDS.has(id) || (id >= 164 && /[ymd]/i.test(code) && !/^general$/i.test(code));
      const al = kid(x, 'alignment'), h = al && at(al, 'horizontal');
      return { date, nf: date ? 'date' : id === 9 || id === 10 || (id >= 164 && /%/.test(code)) ? 'pct' : id === 3 ? 'num0' : id === 4 ? 'num2' : id >= 164 && /[$€£]/.test(nf[id] || '') ? 'cur' : '', b: !!fonts[+at(x, 'fontId') || 0], bg: fills[+at(x, 'fillId') || 0] || '', al: h === 'center' ? 'ac' : h === 'right' ? 'ar' : h === 'left' ? 'al' : '' };
    });
    const out = [];
    for (const sh of all(wb, 'sheet')) {
      const r = rels[rid(sh)];
      if (!r) continue;
      const path = resolve('xl/workbook.xml', r.target);
      const d = await z.xml(path);
      if (!d) continue;
      const cells = {}, fmt = {}, colW = {}, shared = {};
      let maxR = 0, maxC = 0, cut = 0, formulas = 0;
      all(d, 'c').forEach((c) => {
        const p = F.parseAddr(c.getAttribute('r') || '');
        if (!p) return;
        if (p.r >= 5000 || p.c >= 702) { cut++; return; }
        const t = c.getAttribute('t'), s = xfs[+c.getAttribute('s') || 0] || {};
        const v = kid(c, 'v'), f = kid(c, 'f');
        let val = '';
        if (t === 's') val = ss[+(v && v.textContent)] || '';
        else if (t === 'inlineStr') val = all(c, 't').map((x) => x.textContent).join('');
        else if (t === 'b') val = v && v.textContent === '1' ? 'TRUE' : 'FALSE';
        else if (v) val = t === 'str' || t === 'e' || t === 'd' ? v.textContent : s.date && isFinite(+v.textContent) ? serialDate(+v.textContent) : cleanNum(v.textContent);
        let raw = val;
        if (f && opts.formulas !== false) {
          let ft = f.textContent;
          if (at(f, 't') === 'shared') {
            const si = at(f, 'si');
            if (ft) shared[si] = { r: p.r, c: p.c, ft };
            else if (shared[si]) ft = F.shift('=' + shared[si].ft, p.r - shared[si].r, p.c - shared[si].c).slice(1);
          }
          if (ft) { raw = '=' + ft; formulas++; }
        }
        if (raw === '' || raw == null) { if (!s.b && !s.bg) return; }
        else cells[F.addr(p.r, p.c)] = String(raw);
        maxR = Math.max(maxR, p.r); maxC = Math.max(maxC, p.c);
        const fm = {}; if (s.b) fm.b = true; if (s.bg && s.bg !== '#ffffff') fm.bg = s.bg; if (s.nf && !(s.nf === 'date' && !/^\d{4}-\d\d-\d\d$/.test(String(val)))) fm.nf = s.nf; if (s.al) fm.al = s.al;
        if (Object.keys(fm).length) fmt[F.addr(p.r, p.c)] = fm;
      });
      all(d, 'col').forEach((c) => { const w = parseFloat(c.getAttribute('width')); if (!isFinite(w)) return; for (let k = +c.getAttribute('min') - 1; k <= Math.min(+c.getAttribute('max') - 1, 60); k++) colW[k] = Math.max(40, Math.min(600, Math.round(w * 7))); });
      const pane = all(d, 'pane')[0];
      out.push({ name: at(sh, 'name') || 'Sheet', cells, fmt, colW, rows: Math.min(5000, Math.max(100, maxR + 21)), cols: Math.min(702, Math.max(26, maxC + 3)), freeze: !!(pane && at(pane, 'state') === 'frozen' && +at(pane, 'ySplit') === 1), cut, formulas, merged: all(d, 'mergeCell').length });
    }
    if (!out.length) throw new Error('No worksheets were found in this workbook.');
    return { title: (await coreTitle(z)) || name || 'Imported workbook', sheets: out };
  };

  /* ---------- PowerPoint (.pptx) ---------- */
  IMP.pptx = async (buf, name) => {
    const z = await IMP.unzip(buf);
    const pres = await z.xml('ppt/presentation.xml');
    if (!pres) throw new Error('This does not look like a PowerPoint file (ppt/presentation.xml is missing).');
    const prel = await rel(z, 'ppt/presentation.xml');
    const stats = { images: 0, skipped: 0 };
    const paras = (sp, bulleted) => {
      const out = [];
      all(sp, 'p').forEach((p) => {
        if (p.parentElement && p.parentElement.localName !== 'txBody' && p.parentElement.localName !== 'tc') return;
        let t = '';
        Array.from(p.children).forEach((c) => {
          if (c.localName === 'r' || c.localName === 'fld') { const tx = kid(c, 't'); if (!tx) return; const rp = kid(c, 'rPr'); const s = tx.textContent; t += rp && at(rp, 'b') === '1' && s.trim() && !bulleted ? '**' + s.trim() + '** ' : s; }
          else if (c.localName === 'br') t += ' ';
        });
        t = t.replace(/\s+$/, '');
        if (!t) return;
        const ppr = kid(p, 'pPr'), lvl = +(ppr && at(ppr, 'lvl')) || 0, none = ppr && kid(ppr, 'buNone');
        out.push(bulleted && !none ? '  '.repeat(lvl) + '- ' + t : '  '.repeat(lvl) + t);
      });
      return out;
    };
    const slides = [];
    for (const id of all(pres, 'sldId')) {
      const r = prel[rid(id)];
      if (!r) continue;
      const path = resolve('ppt/presentation.xml', r.target), d = await z.xml(path);
      if (!d) continue;
      const srel = await rel(z, path).catch(() => ({}));
      let title = '', sub = '', bodies = [], extra = [], pics = [];
      const shapes = [];
      const collect = (el) => Array.from(el.children).forEach((c) => { if (c.localName === 'sp' || c.localName === 'pic' || c.localName === 'graphicFrame') shapes.push(c); else if (c.localName === 'grpSp') collect(c); });
      const tree = all(d, 'spTree')[0];
      if (tree) collect(tree);
      for (const sp of shapes) {
        if (sp.localName === 'sp') {
          const ph = all(sp, 'ph')[0], ty = ph ? at(ph, 'type') || 'body' : '';
          if (/^(dt|ftr|sldNum|hdr)$/.test(ty)) continue;
          if (ty === 'title' || ty === 'ctrTitle') title = (title ? title + ' ' : '') + paras(sp, false).join(' ');
          else if (ty === 'subTitle') sub += (sub ? '\n' : '') + paras(sp, false).join('\n');
          else if (ph) { const l = paras(sp, true); if (l.length) bodies.push(l.join('\n')); }
          else { const l = paras(sp, false); if (l.length) extra.push(l.join('\n')); }
        } else if (sp.localName === 'pic') {
          const blip = all(sp, 'blip')[0], rid = blip && at(blip, 'embed');
          if (rid && srel[rid]) { const url = await image(z, resolve(path, srel[rid].target), stats); if (url) pics.push('![' + (at(all(sp, 'cNvPr')[0], 'descr') || 'image').replace(/[[\]]/g, '') + '](' + url + ')'); }
        } else {
          all(sp, 'tr').forEach((tr) => { const cells = all(tr, 'tc').map((tc) => paras(tc, false).join(' ')); if (cells.some(Boolean)) bodies.push('- ' + cells.join(' | ')); });
        }
      }
      let notes = '';
      const nrel = Object.values(srel).find((x) => x.type === 'notesSlide');
      if (nrel) {
        const nd = await z.xml(resolve(path, nrel.target)).catch(() => null);
        if (nd) all(nd, 'sp').forEach((sp) => { const ph = all(sp, 'ph')[0]; if (ph && at(ph, 'type') === 'body') notes += (notes ? '\n' : '') + paras(sp, false).join('\n'); });
      }
      const sl = { id: U.uid(), layout: 'content', title: title.trim(), body: '', body2: '', notes: notes.trim() };
      const main = bodies.concat(extra);
      if (bodies.length >= 2) { sl.layout = 'two'; sl.body = bodies[0]; sl.body2 = bodies.slice(1).join('\n'); if (extra.length) sl.body2 += '\n' + extra.join('\n'); }
      else if (sub && !main.length) { sl.layout = slides.length === 0 ? 'title' : 'section'; sl.body = sub; }
      else if (!main.length && !pics.length) { sl.layout = slides.length === 0 && !title ? 'title' : 'section'; sl.body = sub; }
      else { sl.layout = title ? 'content' : 'blank'; sl.body = (sub ? sub + '\n' : '') + main.join('\n'); }
      if (pics.length) sl.body = (sl.body ? sl.body + '\n\n' : '') + pics.join('\n\n');
      if (at(d.documentElement, 'show') === '0') sl.hidden = true;
      slides.push(sl);
    }
    if (!slides.length) throw new Error('No slides were found in this presentation.');
    if (slides[0].layout !== 'title' && slides[0].title && !slides[0].body && slides.length > 1) slides[0].layout = 'title';
    const title = (await coreTitle(z)) || slides[0].title || name || 'Imported presentation';
    return { title, slides, stats };
  };

  /* ---------- OpenDocument ---------- */
  const odfStyles = (d) => {
    const b = new Set(), it = new Set();
    all(d, 'style').forEach((s) => { const tp = all(s, 'text-properties')[0]; if (!tp) return; const n = s.getAttribute('style:name') || at(s, 'name'); if (at(tp, 'font-weight') === 'bold') b.add(n); if (at(tp, 'font-style') === 'italic') it.add(n); });
    return { b, it };
  };
  IMP.odt = async (buf, name) => {
    const z = await IMP.unzip(buf), d = await z.xml('content.xml');
    if (!d) throw new Error('This does not look like an OpenDocument file (content.xml is missing).');
    const sty = odfStyles(d), stats = { images: 0, skipped: 0 };
    const inline = async (el) => {
      let h = '';
      for (const n of Array.from(el.childNodes)) {
        if (n.nodeType === 3) { h += esc(n.data); continue; }
        if (n.nodeType !== 1) continue;
        const l = n.localName;
        if (l === 's') h += ' '.repeat(+at(n, 'c') || 1);
        else if (l === 'tab') h += ' ';
        else if (l === 'line-break') h += '<br>';
        else if (l === 'span') { let x = await inline(n); const sn = at(n, 'style-name'); if (sty.b.has(sn)) x = '<b>' + x + '</b>'; if (sty.it.has(sn)) x = '<i>' + x + '</i>'; h += x; }
        else if (l === 'a') { const href = at(n, 'href'); const x = await inline(n); h += /^(https?:|mailto:)/i.test(href || '') ? '<a href="' + esc(href) + '">' + x + '</a>' : x; }
        else if (l === 'frame') { const im = all(n, 'image')[0], href = im && at(im, 'href'); if (href && z.has(href)) { const url = await image(z, href, stats); if (url) h += '<img src="' + url + '" alt="">'; } }
      }
      return h;
    };
    const block = async (el) => {
      let h = '';
      for (const c of Array.from(el.children)) {
        const l = c.localName;
        if (l === 'h') h += '<h' + Math.min(3, +at(c, 'outline-level') || 1) + '>' + (await inline(c)) + '</h' + Math.min(3, +at(c, 'outline-level') || 1) + '>';
        else if (l === 'p') { const x = await inline(c), sn = (at(c, 'style-name') || '').toLowerCase(); h += !x ? '<p><br></p>' : sn === 'title' ? '<h1>' + x + '</h1>' : sn === 'subtitle' ? '<p><i>' + x + '</i></p>' : '<p>' + x + '</p>'; }
        else if (l === 'list') h += await list(c);
        else if (l === 'table') { h += '<table>'; for (const tr of all(c, 'table-row')) { h += '<tr>'; for (const tc of kids(tr, 'table-cell')) h += '<td>' + (await Promise.all(kids(tc, 'p').map(inline))).join('<br>') + '</td>'; h += '</tr>'; } h += '</table>'; }
        else if (l === 'section' || l === 'text') h += await block(c);
      }
      return h;
    };
    const list = async (el) => {
      let h = '<ul>';
      for (const li of kids(el, 'list-item')) { let x = ''; for (const c of Array.from(li.children)) x += c.localName === 'list' ? await list(c) : c.localName === 'p' || c.localName === 'h' ? await inline(c) : ''; h += '<li>' + x + '</li>'; }
      return h + '</ul>';
    };
    const text = all(d, 'text').find((t) => t.parentElement && t.parentElement.localName === 'body');
    const html = await block(text || d.documentElement);
    return { title: (await coreTitle(z)) || (/^<h1>(.*?)<\/h1>/.exec(html) || [])[1] || name || 'Imported document', html, stats };
  };
  IMP.ods = async (buf, name) => {
    const F = K.formula, z = await IMP.unzip(buf), d = await z.xml('content.xml');
    if (!d) throw new Error('This does not look like an OpenDocument spreadsheet (content.xml is missing).');
    const sheets = [];
    all(d, 'table').forEach((t) => {
      if (!t.parentElement || t.parentElement.localName !== 'spreadsheet') return;
      const cells = {};
      let r = 0, maxR = 0, maxC = 0;
      all(t, 'table-row').forEach((tr) => {
        const rr = Math.min(+at(tr, 'number-rows-repeated') || 1, 50);
        let hasData = false;
        const rowCells = {};
        let c = 0;
        kids(tr).forEach((tc) => {
          if (tc.localName !== 'table-cell' && tc.localName !== 'covered-table-cell') return;
          const rep = +at(tc, 'number-columns-repeated') || 1, ty = at(tc, 'value-type');
          let v = '';
          if (ty === 'float' || ty === 'percentage' || ty === 'currency') v = cleanNum(at(tc, 'value') || '');
          else if (ty === 'date') v = (at(tc, 'date-value') || '').slice(0, 10);
          else if (ty === 'boolean') v = at(tc, 'boolean-value') === 'true' ? 'TRUE' : 'FALSE';
          else v = kids(tc, 'p').map((p) => p.textContent).join('\n');
          const f = at(tc, 'formula');
          if (f && /^(of:)?=/.test(f)) v = f.replace(/^of:/, '').replace(/\[\.?([A-Z]+\d+)(?::\.?([A-Z]+\d+))?\]/g, (m, a, b) => a + (b ? ':' + b : '')).replace(/;/g, ',');
          if (v !== '' && v != null) { for (let k = 0; k < Math.min(rep, 50); k++) rowCells[c + k] = v; hasData = true; }
          c += rep;
        });
        if (hasData) for (let k = 0; k < rr; k++) { Object.entries(rowCells).forEach(([cc, v]) => { if (r + k < 5000 && +cc < 702) { cells[F.addr(r + k, +cc)] = v; maxR = Math.max(maxR, r + k); maxC = Math.max(maxC, +cc); } }); }
        r += rr;
      });
      sheets.push({ name: at(t, 'name') || 'Sheet', cells, fmt: {}, colW: {}, rows: Math.min(5000, Math.max(100, maxR + 21)), cols: Math.min(702, Math.max(26, maxC + 3)), freeze: false, cut: 0, formulas: 0, merged: 0 });
    });
    if (!sheets.length) throw new Error('No sheets were found in this file.');
    return { title: (await coreTitle(z)) || name || 'Imported spreadsheet', sheets };
  };
  IMP.odp = async (buf, name) => {
    const z = await IMP.unzip(buf), d = await z.xml('content.xml');
    if (!d) throw new Error('This does not look like an OpenDocument presentation (content.xml is missing).');
    const pl = (el, bullets) => { const out = []; const walk = (e, depth) => Array.from(e.children).forEach((c) => { if (c.localName === 'p' || c.localName === 'h') { const t = c.textContent.trim(); if (t) out.push((bullets ? '  '.repeat(depth) + '- ' : '') + t); } else if (c.localName === 'list' || c.localName === 'list-item') walk(c, c.localName === 'list-item' ? depth + 1 : depth); }); walk(el, 0); return out.map((l) => l.replace(/^ {2}/, '')); };
    const slides = [], ostats = { images: 0, skipped: 0 };
    for (const pg of all(d, 'page')) {
      if (!pg.parentElement || pg.parentElement.localName !== 'presentation') continue;
      let title = '', sub = '', bodies = [], notes = '';
      const imgs = [];
      all(pg, 'frame').forEach((fr) => {
        const cls = at(fr, 'class');
        if (fr.parentElement && fr.parentElement.localName === 'notes') return;
        const tb = all(fr, 'text-box')[0];
        if (!tb) { const im = all(fr, 'image')[0], href = im && at(im, 'href'); if (href && z.has(href)) imgs.push([fr, href]); return; }
        if (cls === 'title') title += (title ? ' ' : '') + tb.textContent.trim();
        else if (cls === 'subtitle') sub += (sub ? '\n' : '') + pl(tb, false).join('\n');
        else if (cls === 'outline') bodies.push(pl(tb, true).join('\n'));
        else if (cls !== 'page-number' && cls !== 'footer' && cls !== 'date-time') { const l = pl(tb, false); if (l.length) bodies.push(l.join('\n')); }
      });
      all(pg, 'notes').forEach((n) => all(n, 'frame').forEach((fr) => { if (at(fr, 'class') === 'notes') notes += all(fr, 'p').map((p) => p.textContent).join('\n'); }));
      for (const [fr, href] of imgs) { const url = await image(z, href, ostats); if (url) bodies.push('![' + (at(all(fr, 'title')[0] || fr, 'name') || 'image').replace(/[[\]]/g, '') + '](' + url + ')'); }
      const sl = { id: U.uid(), layout: 'content', title, body: '', body2: '', notes: notes.trim() };
      if (bodies.length >= 2) { sl.layout = 'two'; sl.body = bodies[0]; sl.body2 = bodies.slice(1).join('\n'); }
      else if (!bodies.length) { sl.layout = slides.length === 0 ? 'title' : 'section'; sl.body = sub; }
      else { sl.layout = title ? 'content' : 'blank'; sl.body = (sub ? sub + '\n' : '') + bodies.join('\n'); }
      slides.push(sl);
    }
    if (!slides.length) throw new Error('No slides were found in this presentation.');
    return { title: (await coreTitle(z)) || slides[0].title || name || 'Imported presentation', slides, stats: ostats };
  };

  /* ---------- plain formats ---------- */
  IMP.rtf = (src) => {
    let out = '', i = 0, depth = 0, skip = -1;
    const SKIP = /^(fonttbl|colortbl|stylesheet|info|pict|header|footer|\*)$/;
    while (i < src.length) {
      const c = src[i];
      if (c === '{') { depth++; i++; if (skip < 0) { const m = /^\\\*?\\?([a-z]+)/.exec(src.slice(i, i + 24)); if (m && SKIP.test(m[1]) || src[i] === '\\' && src[i + 1] === '*') skip = depth; } continue; }
      if (c === '}') { if (depth === skip) skip = -1; depth--; i++; continue; }
      if (c === '\\') {
        const m = /^\\([a-z]+)(-?\d+)? ?/.exec(src.slice(i, i + 40));
        if (m) { i += m[0].length; if (skip < 0) { if (m[1] === 'par' || m[1] === 'line') out += '\n'; else if (m[1] === 'tab') out += ' '; else if (m[1] === 'u') { out += String.fromCharCode(+m[2] < 0 ? +m[2] + 65536 : +m[2]); if (src[i] === '?') i++; } else if (m[1] === 'emdash') out += '—'; else if (m[1] === 'endash') out += '–'; } continue; }
        const h = /^\\'([0-9a-f]{2})/i.exec(src.slice(i, i + 4));
        if (h) { if (skip < 0) out += String.fromCharCode(parseInt(h[1], 16)); i += 4; continue; }
        if (skip < 0 && /[\\{}]/.test(src[i + 1] || '')) out += src[i + 1];
        i += 2; continue;
      }
      if (skip < 0 && c !== '\r' && c !== '\n') out += c;
      i++;
    }
    return out.replace(/\n{3,}/g, '\n\n').trim();
  };
  IMP.table = (rows) => '<table>' + rows.map((r, i) => '<tr>' + r.map((c) => '<' + (i ? 'td' : 'th') + '>' + (esc(c) || '<br>') + '</' + (i ? 'td' : 'th') + '>').join('') + '</tr>').join('') + '</table>';
  IMP.csv = (text) => {
    const t = String(text).replace(/^﻿/, '');
    const first = t.split(/\r?\n/)[0] || '';
    if (first.includes('\t') && !first.includes(',')) return t.split(/\r?\n/).filter((l, i, a) => l !== '' || i < a.length - 1).map((l) => l.split('\t'));
    return U.csvParse(t);
  };
  IMP.rowsToSheet = (rows) => {
    const cells = {}, F = K.formula;
    let maxC = 0;
    rows.slice(0, 5000).forEach((r, ri) => r.slice(0, 702).forEach((v, ci) => { if (v !== '' && v != null) { cells[F.addr(ri, ci)] = String(v); maxC = Math.max(maxC, ci); } }));
    return { cells, fmt: {}, colW: {}, rows: Math.min(5000, Math.max(100, rows.length + 20)), cols: Math.min(702, Math.max(26, maxC + 3)), freeze: false, cut: 0, formulas: 0, merged: 0 };
  };
  IMP.htmlBody = (src) => {
    const d = new DOMParser().parseFromString(src, 'text/html');
    d.querySelectorAll('script,style,iframe,object,embed,link,meta,noscript').forEach((e) => e.remove());
    return { title: (d.title || '').trim(), html: U.sanitizeHtml(d.body ? d.body.innerHTML : src), doc: d };
  };
  /* turn headings in html into slides: h1/h2/h3 start a slide */
  IMP.htmlToDeck = (html, name) => {
    const d = document.createElement('div');
    d.innerHTML = html;
    const slides = [];
    let cur = null;
    const title = (d.querySelector('h1') || {}).textContent || name || 'Imported presentation';
    slides.push({ id: U.uid(), layout: 'title', title: title.trim(), body: '', body2: '', notes: '' });
    const add = (line) => { if (!cur) { cur = { id: U.uid(), layout: 'content', title: 'Introduction', body: '', body2: '', notes: '' }; slides.push(cur); } cur.body += (cur.body ? '\n' : '') + line; };
    let seenFirstH1 = false;
    Array.from(d.children).forEach((el) => {
      const tag = el.tagName;
      if (/^H[1-3]$/.test(tag)) { if (tag === 'H1' && !seenFirstH1) { seenFirstH1 = true; return; } cur = { id: U.uid(), layout: 'content', title: el.textContent.trim(), body: '', body2: '', notes: '' }; slides.push(cur); }
      else if (tag === 'UL' || tag === 'OL') Array.from(el.querySelectorAll('li')).forEach((li) => add('- ' + (li.firstChild && li.firstChild.nodeType === 3 ? li.childNodes[0].data : li.textContent).trim()));
      else if (tag === 'TABLE') Array.from(el.rows).forEach((r) => add('- ' + Array.from(r.cells).map((c) => c.textContent.trim()).join(' | ')));
      else if (tag === 'IMG') { if (cur && /^data:image/.test(el.src)) add('![' + (el.alt || 'image') + '](' + el.src + ')'); }
      else { const t = el.textContent.trim(); if (t) add(t); }
    });
    slides.forEach((s) => { if (s.layout === 'content' && !s.body.trim()) s.layout = 'section'; });
    return { title: title.trim(), slides };
  };

  /* ---------- read(): one entry point per editor ---------- */
  const ext = (f) => ((/\.([^.]+)$/.exec(f.name) || [])[1] || '').toLowerCase();
  const textOf = (f) => f.text();
  IMP.read = async (file, kind, opts = {}) => {
    const e = ext(file), name = baseName(file);
    if (OLD.test(file.name)) throw new Error('.' + e + ' is an old or closed format that cannot be read here. Open it in its own app and save it as ' + (kind === 'sheets' ? '.xlsx or .csv' : kind === 'slides' ? '.pptx' : '.docx') + ', then import that file.');
    if (file.size > 60 * 1048576) throw new Error('That file is larger than 60 MB.');
    const buf = () => file.arrayBuffer();
    if (kind === 'docs' || kind === 'notes') {
      let r;
      if (e === 'docx') r = await IMP.docx(await buf(), name);
      else if (e === 'odt') r = await IMP.odt(await buf(), name);
      else if (e === 'rtf') { const t = IMP.rtf(await textOf(file)); r = { title: name, html: plainHtml(t) }; }
      else if (e === 'html' || e === 'htm') { const h = IMP.htmlBody(await textOf(file)); r = { title: h.title || name, html: h.html }; }
      else if (e === 'md' || e === 'markdown') { const t = await textOf(file), m = /^#\s+(.+)$/m.exec(t); r = { title: m ? m[1].trim() : name, html: K.md.toHtml(t), md: t }; }
      else if (e === 'csv' || e === 'tsv') r = { title: name, html: IMP.table(IMP.csv(await textOf(file))) };
      else if (e === 'xlsx' || e === 'xlsm' || e === 'ods') { const w = e === 'ods' ? await IMP.ods(await buf(), name) : await IMP.xlsx(await buf(), name, { formulas: false }); r = { title: w.title, html: w.sheets.map((s) => '<h2>' + esc(s.name) + '</h2>' + IMP.table(sheetRows(s))).join('') }; }
      else if (e === 'pptx' || e === 'odp') { const p = e === 'pptx' ? await IMP.pptx(await buf(), name) : await IMP.odp(await buf(), name); r = { title: p.title, html: p.slides.map((s) => '<h2>' + esc(s.title || '') + '</h2>' + (s.body ? K.md.toHtml(s.body) : '') + (s.notes ? '<blockquote>' + esc(s.notes) + '</blockquote>' : '')).join('') }; }
      else { const t = await textOf(file); r = { title: name, html: plainHtml(t), md: t }; }
      if (kind === 'notes') { r.body = r.md != null ? r.md : K.md.fromHtml(r.html); }
      return r;
    }
    if (kind === 'sheets') {
      if (e === 'xlsx' || e === 'xlsm') return IMP.xlsx(await buf(), name, opts);
      if (e === 'ods') return IMP.ods(await buf(), name);
      if (e === 'json') { const j = JSON.parse(await textOf(file)); const arr = Array.isArray(j) ? j : Array.isArray(j && j.data) ? j.data : null; if (!arr || !arr.length) throw new Error('The JSON file must contain a list of records.'); const keys = Array.from(new Set(arr.flatMap((o) => (o && typeof o === 'object' ? Object.keys(o) : [])))); const rows = keys.length ? [keys].concat(arr.map((o) => keys.map((k) => { const v = o && o[k]; return v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : v; }))) : arr.map((v) => [v]); return { title: name, sheets: [Object.assign({ name }, IMP.rowsToSheet(rows))] }; }
      if (e === 'html' || e === 'htm') { const h = IMP.htmlBody(await textOf(file)); const tabs = Array.from(h.doc.querySelectorAll('table')); if (!tabs.length) throw new Error('No table was found in that web page.'); return { title: h.title || name, sheets: tabs.slice(0, 20).map((t, i) => Object.assign({ name: 'Table ' + (i + 1) }, IMP.rowsToSheet(Array.from(t.rows).map((r) => Array.from(r.cells).map((c) => c.textContent.trim()))))) }; }
      return { title: name, sheets: [Object.assign({ name }, IMP.rowsToSheet(IMP.csv(await textOf(file))))] };
    }
    if (kind === 'slides') {
      if (e === 'pptx') return IMP.pptx(await buf(), name);
      if (e === 'odp') return IMP.odp(await buf(), name);
      if (e === 'docx') { const d = await IMP.docx(await buf(), name); return IMP.htmlToDeck(d.html, d.title); }
      const t = await textOf(file);
      if (/^##\s/m.test(t)) { const sl = []; let deck = name, cur = null; t.replace(/\r/g, '').split('\n').forEach((l) => { const h1 = /^#\s+(.+)/.exec(l), h2 = /^##\s+(?:\d+\.\s*)?(.+)/.exec(l); if (h1 && !h2) { deck = h1[1].trim(); return; } if (h2) { cur = { id: U.uid(), layout: 'content', title: h2[1].trim(), body: '', body2: '', notes: '' }; sl.push(cur); return; } if (!cur || /^---+\s*$/.test(l)) return; const nt = /^>\s?(?:Notes:\s*)?(.*)/.exec(l); if (nt) cur.notes += (cur.notes ? '\n' : '') + nt[1]; else cur.body += (cur.body ? '\n' : '') + l; }); sl.forEach((x) => { x.body = x.body.trim(); if (!x.body) x.layout = 'section'; }); return { title: deck, slides: [{ id: U.uid(), layout: 'title', title: deck, body: '', body2: '', notes: '' }].concat(sl) }; }
      const blocks = t.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
      return { title: name, slides: [{ id: U.uid(), layout: 'title', title: name, body: '', body2: '', notes: '' }].concat(blocks.map((b) => { const L = b.split('\n'); return { id: U.uid(), layout: 'content', title: L[0].replace(/^[-*#\s]+/, '').slice(0, 80), body: L.slice(1).map((l) => (/^\s*[-*+]\s/.test(l) ? l : '- ' + l)).join('\n'), body2: '', notes: '' }; })) };
    }
    throw new Error('Unknown editor.');
  };
  function sheetRows(s) {
    const F = K.formula, ev = F.evaluator(s.cells);
    let r1 = 0, c1 = 0;
    Object.keys(s.cells).forEach((a) => { const p = F.parseAddr(a); if (p) { r1 = Math.max(r1, p.r); c1 = Math.max(c1, p.c); } });
    const rows = [];
    for (let r = 0; r <= Math.min(r1, 1999); r++) { const row = []; for (let c = 0; c <= c1; c++) { const a = F.addr(r, c); row.push(s.cells[a] === undefined ? '' : String(F.format(ev.get(a), (s.fmt[a] || {}).nf))); } rows.push(row); }
    return rows;
  }
  IMP.sheetRows = sheetRows;
  IMP.summary = (r, kind) => {
    const bits = [];
    if (kind === 'sheets') { const n = r.sheets.length; bits.push(n + (n === 1 ? ' sheet' : ' sheets')); const f = r.sheets.reduce((a, s) => a + (s.formulas || 0), 0); if (f) bits.push(f + ' formulas'); const m = r.sheets.reduce((a, s) => a + (s.merged || 0), 0); if (m) bits.push(m + ' merged ranges unmerged'); const c = r.sheets.reduce((a, s) => a + (s.cut || 0), 0); if (c) bits.push(c + ' cells beyond the sheet limit skipped'); }
    if (kind === 'slides') bits.push(r.slides.length + ' slides');
    if (r.stats && r.stats.images) bits.push(r.stats.images + ' images');
    if (r.stats && r.stats.skipped) bits.push(r.stats.skipped + ' images skipped (too big or not supported)');
    return bits.join(', ');
  };

  /* ---------- helpers used by the editors ---------- */
  const UI = () => K.ui;
  IMP.pick = async (kind, multiple) => { const f = await U.pickFiles(IMP.accept[kind], !!multiple); return (f || []).filter(Boolean); };
  /* read one file and report problems as toasts; returns null on failure */
  IMP.load = async (file, kind, opts) => { try { const r = await IMP.read(file, kind, opts); r.file = file.name; return r; } catch (e) { console.error(e); UI().toast(file.name + ': ' + (e && e.message || 'could not be read'), { error: true }); return null; } };
  /* create stored items from a read result; returns the created items */
  IMP.create = (kind, r) => {
    const label = 'Import ' + (r.file || r.title);
    if (kind === 'docs') { const html = U.sanitizeHtml(r.html); return [K.db.create('docs', { title: r.title, html, text: U.stripHtml(html) }, { label })]; }
    if (kind === 'notes') return [K.db.create('notes', { title: r.title, body: r.body, tags: [] }, { label })];
    if (kind === 'slides') return [K.db.create('decks', { title: r.title, theme: K.pref('slidesTheme'), accent: K.pref('slidesAccent') || '#2f5bea', slides: r.slides }, { label })];
    /* one spreadsheet, with a tab for each worksheet */
    const title = r.title || r.sheets[0].name;
    const list = r.sheets.map((s) => ({ name: s.name, cells: s.cells, fmt: s.fmt, colW: s.colW, rows: s.rows, cols: s.cols, freeze: s.freeze }));
    const plain = list.length === 1 && (!list[0].name || list[0].name === title) && !Object.values(list[0].cells).some((v) => String(v)[0] === '=' && String(v).includes('!'));
    if (plain) { const only = Object.assign({ title }, list[0]); delete only.name; return [K.db.create('sheets', only, { label })]; }
    return [K.book.create(title, list, label)];
  };
  const COL = { docs: 'docs', sheets: 'sheets', slides: 'decks', notes: 'notes' };
  IMP.importNew = async (kind, opts) => {
    const files = await IMP.pick(kind, true);
    if (!files.length) return;
    let last = null, made = 0;
    const notes = [];
    for (const f of files) {
      const r = await IMP.load(f, kind, opts);
      if (!r) continue;
      const items = IMP.create(kind, r);
      made += items.length;
      last = items[0];
      const s = IMP.summary(r, kind);
      if (s) notes.push(s);
    }
    if (!last) return;
    location.hash = '#/' + kind + '/' + last.id;
    UI().toast('Imported ' + made + (made === 1 ? ' item' : ' items') + (notes.length ? ' (' + notes.join('; ') + ')' : ''));
  };
  IMP.col = COL;
})();

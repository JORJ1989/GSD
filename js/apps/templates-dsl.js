/* Shared helpers for the extra Docs and Sheets templates (templates-docs-2a..d.js, templates-sheets-2a..d.js).
   Each template is written as a short spec string, so the file stays readable. Load after templates-sheets.js.
   Docs:   D.doc(cat, name, desc, title, spec)   spec = sections separated by |, each  Heading::body
             body: plain text = paragraph; a;b;c = bullets; #a;b;c = numbered; []a;b;c = checklist; kv:A;B;C = blank form table;
                   @Col1,Col2~r1c1,r1c2/r2c1,r2c2 = table; sig:A;B = signature lines; quote:text = call-out
           D.letter(cat, name, desc, subject, p1, p2, p3, ...)
   Sheets: D.sheet(cat, name, desc, heads, rows, opts)
             heads = 'Name[tags]=calc|Name2[tags]'; tags: $ money, % percent, # whole number, . two decimals; ^ sum, ~ average, > max, < min, ! count of the column
             calc uses column letters, e.g. B*C (each letter becomes B{r}); rows = 'a|b|c;a|b|c' (numbers are detected). opts: blank, note, side, w, hc, title, fmts = { 'B4:B6': 'curd:2' } (formats for single cells or ranges, for calculator-style sheets). */
(function () {
  'use strict';
  if (!K.tpl || !K.tpl.dh || !K.tpl.sheetBuild) { console.warn('templates-dsl: load it after templates-sheets.js'); return; }
  const dh = K.tpl.dh, build = K.tpl.sheetBuild, D = (K.tpl.dsl = {});
  const items = (s) => s.split(';').map((x) => x.trim()).filter(Boolean);

  /* ---------- docs ---------- */
  const body = (b) => {
    b = b.trim();
    if (b.startsWith('kv:')) return dh.kv(items(b.slice(3)).map((f) => [f, '']));
    if (b.startsWith('sig:')) return dh.sig(items(b.slice(4)));
    if (b.startsWith('quote:')) return dh.note(b.slice(6).trim());
    if (b.startsWith('[]')) return dh.cb(items(b.slice(2)));
    if (b.startsWith('#')) return dh.ol(items(b.slice(1)));
    if (b.startsWith('@')) { const [h, r] = b.slice(1).split('~'); return dh.tbl(h.split(','), (r || '').split('/').map((row) => row.split(','))); }
    if (b.includes(';')) return dh.ul(items(b));
    return dh.p(b);
  };
  D.doc = (cat, name, desc, title, spec, law) => K.tpl.add('docs', { cat, name, desc, html: () => dh.h1(title) + spec.split('|').map((g) => { const i = g.indexOf('::'); return (i > 0 ? dh.h2(g.slice(0, i).trim()) : '') + body(i > 0 ? g.slice(i + 2) : g); }).join('') + (law ? dh.LAW : '') });
  /* short specs get a closing notes block so every doc is a usable page */
  const _doc = D.doc; D.doc = (cat, name, desc, title, spec, law) => _doc(cat, name, desc, title, spec + (spec.length < 420 ? '|Notes::Add dates, names and any extra detail here.' : ''), law);
  D.letter = (cat, name, desc, subj, ...paras) => K.tpl.add('docs', { cat, name, desc, html: () => dh.addr + dh.to + '<p><b>Re: ' + subj + '</b></p><p>Dear [Name],</p>' + paras.map(dh.p).join('') + dh.p('Sincerely,') + dh.sig(['[Your name]']) });

  /* ---------- sheets ---------- */
  const TYPE = { $: 'curd:2', '%': 'pctd:1', '#': 'num0', '.': 'dec:2' }, TOT = { '^': 'sum', '~': 'avg', '>': 'max', '<': 'min', '!': 'count' };
  const cell = (x) => { x = x.trim(); return /^-?\d+(\.\d+)?$/.test(x) ? Number(x) : x; };
  D.sheet = (cat, name, desc, heads, rows, o) => {
    o = Object.assign({}, o);
    const hs = [], nf = [], al = [], tot = {}, calc = {}, w = [];
    heads.split('|').forEach((h, c) => {
      const m = /^([^[=]*?)(?:\[([^\]]*)\])?(?:=(.*))?$/.exec(h.trim()); if (!m) throw new Error('bad header ' + h + ' in ' + name);
      hs.push(m[1].trim()); const tag = m[2] || '';
      for (const ch of tag) { if (TYPE[ch]) { nf[c] = TYPE[ch]; al[c] = 'r'; } if (TOT[ch]) tot[c] = TOT[ch]; }
      if (m[3]) calc[c] = m[3].includes('{') ? (m[3][0] === '=' ? m[3] : '=' + m[3]) : '=' + m[3].replace(/\b([A-Z])\b(?!\()/g, '$1{r}');
      if (/note|descr|comment|detail|address|remark|reason/i.test(m[1])) w[c] = 230;
    });
    const rs = (rows || '').split(';').filter((x) => x.trim() !== '').map((r) => r.split('|').map(cell));
    const opt = { nf, al, w: o.w || w, blank: o.blank == null ? 8 : o.blank };
    if (Object.keys(tot).length) opt.tot = tot;
    if (Object.keys(calc).length) opt.calc = calc;
    ['note', 'side', 'hc', 'title', 'totLabel', 'after'].forEach((k) => { if (o[k] != null) opt[k] = o[k]; });
    if (o.fmts) opt.after = (b) => { const Fm = K.formula; Object.keys(o.fmts).forEach((k) => { const [a, z] = k.split(':'), p = Fm.parseAddr(a), q = Fm.parseAddr(z || a); if (!p || !q) return; for (let r = p.r; r <= q.r; r++) for (let c = p.c; c <= q.c; c++) b.fm(r, c, { nf: o.fmts[k], al: 'ar' }); }); };
    K.tpl.add('sheets', { cat, name, desc, build: () => build(name, hs, rs, opt) });
  };
})();

/* GSD Docs Pro: Mailings.
   Mail merge for letters, e-mail, envelopes, labels and directories. Recipients come from a Sheet in GSD,
   an Excel, OpenDocument or CSV file, the Contacts app, an Outlook contacts export (CSV), vCards (.vcf),
   or a list typed here. The recipient list can be filtered, sorted, de-duplicated and edited.
   Merge fields are { MERGEFIELD } fields; rules are fields too: IF…THEN…ELSE, ASK, FILL-IN, MERGEREC,
   MERGESEQ, NEXT, NEXTIF, SKIPIF and SET. Results can be previewed record by record and merged into a new
   document, printed, or written as e-mail messages (.eml files, because GSD never connects to a mail server). */
(function () {
  'use strict';
  const DP = K.dp, U = K.util, UI = K.ui, esc = U.esc, FD = DP.fields;
  const ML = (DP.mail = {});
  const ed = () => DP.ed();

  DP.css('dp-mail-css', `
.doc-editor .dp-fld[data-field^="MERGEFIELD"], .doc-editor .dp-fld[data-field^="NEXT"], .doc-editor .dp-fld[data-field^="SKIPIF"], .doc-editor .dp-fld[data-field^="MERGE"] { background: color-mix(in srgb, #2f5bea 12%, transparent); }
.doc-editor.dp-mm-hl .dp-fld[data-field] { background: #fff59d !important; }
.dp-mm-tbl { border-collapse: collapse; font-size: 12px; width: 100%; } .dp-mm-tbl th, .dp-mm-tbl td { border: 1px solid var(--line,#ddd); padding: 2px 6px; white-space: nowrap; max-width: 220px; overflow: hidden; text-overflow: ellipsis; }
.dp-mm-tbl th { background: var(--surface-2,#f3f4f7); cursor: pointer; position: sticky; top: 0; }
.dp-mm-tbl tr.off td { color: #999; text-decoration: line-through; }
.dp-mm-nav { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; } .dp-mm-nav input { width: 52px; text-align: center; }
.dp-lbl-sheet td { overflow: hidden; vertical-align: middle; border: 0; padding: 0; }
.doc-editor.dp-lbl-guides .dp-lbl-sheet td { outline: 1px dashed #c3cbe0; outline-offset: -1px; }
`);

  /* ======================================================================
     RECIPIENTS
     ====================================================================== */
  ML.state = () => DP.meta('merge', null);
  ML.save = (st, label) => DP.patch({ merge: st }, label || 'Recipients');
  ML.fields = () => (ML.state() || {}).fields || [];
  ML.rows = (all) => { const st = ML.state(); if (!st) return []; let rows = st.rows.map((r, i) => Object.assign({ _i: i }, r)).filter((r) => all || st.include[r._i] !== false); if (!all && st.filters && st.filters.length) rows = rows.filter((r) => ML.passes(r, st.filters)); if (st.sort && st.sort.f) { const k = st.sort.f, dir = st.sort.desc ? -1 : 1; rows.sort((a, b) => { const x = a[k] || '', y = b[k] || ''; const nx = parseFloat(x), ny = parseFloat(y); return (!isNaN(nx) && !isNaN(ny) ? nx - ny : String(x).localeCompare(String(y))) * dir; }); } return rows; };
  ML.passes = (r, filters) => {
    let res = null;
    filters.forEach((f, i) => {
      const v = String(r[f.f] == null ? '' : r[f.f]), w = String(f.v || ''); const nv = parseFloat(v), nw = parseFloat(w); const num = !isNaN(nv) && !isNaN(nw);
      const ok = { eq: () => v.toLowerCase() === w.toLowerCase(), ne: () => v.toLowerCase() !== w.toLowerCase(), lt: () => (num ? nv < nw : v < w), gt: () => (num ? nv > nw : v > w), le: () => (num ? nv <= nw : v <= w), ge: () => (num ? nv >= nw : v >= w), empty: () => !v.trim(), notempty: () => !!v.trim(), contains: () => v.toLowerCase().includes(w.toLowerCase()), notcontains: () => !v.toLowerCase().includes(w.toLowerCase()) }[f.op || 'eq']();
      res = i === 0 ? ok : f.join === 'or' ? res || ok : res && ok;
    });
    return res !== false;
  };
  const tidyKeys = (rows) => { const head = (rows[0] || []).map((h, i) => String(h || '').trim() || 'Column' + (i + 1)); const seen = {}; const keys = head.map((h) => { let k = h; while (seen[k]) k += '_'; seen[k] = 1; return k; }); return { fields: keys, rows: rows.slice(1).filter((r) => r.some((c) => String(c || '').trim())).map((r) => { const o = {}; keys.forEach((k, i) => { o[k] = r[i] == null ? '' : String(r[i]); }); return o; }) }; };
  ML.setList = (fields, rows, source) => { ML.save({ source, fields, rows, include: rows.map(() => true), filters: [], sort: null, rec: 0 }, 'Select recipients'); UI.toast(rows.length + ' recipient' + (rows.length === 1 ? '' : 's') + ' from ' + source); ML.pane(); };
  /* sources */
  ML.fromSheet = async () => {
    const sheets = K.db.all('sheets').filter((s) => !s.trashed); if (!sheets.length) return UI.toast('There are no spreadsheets in Sheets');
    const r = await DP.form('Use a Sheet', [{ name: 'id', label: 'Spreadsheet', type: 'select', value: sheets[0].id, options: sheets.map((s) => ({ value: s.id, label: s.title || 'Untitled' })) }, { name: 'head', label: 'First row has column headers', type: 'checkbox', value: true }], 'Use'); if (!r) return;
    const s = K.db.get('sheets', r.id); const ev = K.formula.evaluator(s.cells || {}); let maxR = 0, maxC = 0;
    Object.keys(s.cells || {}).forEach((a) => { const p = K.formula.parseAddr(a); if (p && String(s.cells[a]).trim() !== '') { maxR = Math.max(maxR, p.r); maxC = Math.max(maxC, p.c); } });
    const rows = []; for (let i = 0; i <= maxR; i++) { const row = []; for (let c = 0; c <= maxC; c++) { const v = ev.get(K.formula.addr(i, c)); const fm = s.fmt && s.fmt[K.formula.addr(i, c)] && s.fmt[K.formula.addr(i, c)].num; row.push(v == null ? '' : typeof v === 'number' && fm ? K.formula.format(v, fm) : String(K.formula.format(v))); } rows.push(row); }
    if (!r.head) rows.unshift(rows[0].map((_, i) => 'Column' + (i + 1)));
    const t = tidyKeys(rows); ML.setList(t.fields, t.rows, '“' + (s.title || 'Sheet') + '”');
  };
  ML.parseVcf = (text) => {
    const out = []; const un = String(text).replace(/\r?\n[ \t]/g, '');
    un.split(/BEGIN:VCARD/i).slice(1).forEach((card) => {
      const o = { Name: '', FirstName: '', LastName: '', Company: '', JobTitle: '', Email: '', Phone: '', Address: '', City: '', State: '', PostalCode: '', Country: '' };
      card.split(/\r?\n/).forEach((l) => { const m = /^([^:;]+)((?:;[^:]*)?):(.*)$/.exec(l); if (!m) return; const k = m[1].toUpperCase().replace(/^ITEM\d+\./, ''); const v = m[3].replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';');
        if (k === 'FN') o.Name = v; else if (k === 'N') { const p = v.split(';'); o.LastName = p[0] || ''; o.FirstName = p[1] || ''; } else if (k === 'ORG') o.Company = v.split(';')[0]; else if (k === 'TITLE') o.JobTitle = v; else if (k === 'EMAIL' && !o.Email) o.Email = v; else if (k === 'TEL' && !o.Phone) o.Phone = v; else if (k === 'ADR' && !o.Address) { const p = v.split(';'); o.Address = [p[1], p[2]].filter(Boolean).join('\n'); o.City = p[3] || ''; o.State = p[4] || ''; o.PostalCode = p[5] || ''; o.Country = p[6] || ''; } });
      if (!o.Name) o.Name = [o.FirstName, o.LastName].filter(Boolean).join(' ');
      out.push(o);
    });
    return out;
  };
  ML.fromFile = async () => {
    const f = await DP.pickFile('.xlsx,.xlsm,.ods,.csv,.tsv,.txt,.vcf'); if (!f) return;
    const ext = (f.name.split('.').pop() || '').toLowerCase(); let rows;
    try {
      if (ext === 'vcf') { const recs = ML.parseVcf(await f.text()); if (!recs.length) return UI.toast('No contacts found in that file'); return ML.setList(Object.keys(recs[0]), recs, f.name); }
      if (/^(xlsx|xlsm|ods)$/.test(ext)) { const IMP = K.imp; const w = ext === 'ods' ? await IMP.ods(await f.arrayBuffer(), f.name) : await IMP.xlsx(await f.arrayBuffer(), f.name, { formulas: false }); let sh = w.sheets[0]; if (w.sheets.length > 1) { const r = await DP.form('Choose a worksheet', [{ name: 's', label: 'Worksheet', type: 'select', value: '0', options: w.sheets.map((s, i) => ({ value: String(i), label: s.title || s.name || 'Sheet ' + (i + 1) })) }], 'Use'); if (!r) return; sh = w.sheets[+r.s]; } rows = IMP.sheetRows(sh); }
      else rows = K.imp ? K.imp.csv(await f.text()) : U.csvParse(await f.text());
    } catch (e) { return UI.toast('Could not read that file: ' + e.message, { error: true }); }
    if (!rows || rows.length < 2) return UI.toast('That file has no rows of data');
    /* Outlook exports use "First Name", "E-mail Address" and so on; they are kept as they are */
    const t = tidyKeys(rows); ML.setList(t.fields, t.rows, f.name);
  };
  ML.fromContacts = async () => {
    const all = K.db.all('contacts').filter((c) => !c.trashed); if (!all.length) return UI.toast('No contacts in the Contacts app');
    const tags = Array.from(new Set(all.flatMap((c) => c.tags || []))).sort();
    const r = await DP.form('Use contacts', [{ name: 'tag', label: 'Only contacts tagged', type: 'select', value: '', options: [{ value: '', label: 'All contacts' }].concat(tags.map((t) => ({ value: t, label: t }))) }, { name: 'fav', label: 'Only favourites', type: 'checkbox', value: false }], 'Use'); if (!r) return;
    const list = all.filter((c) => (!r.tag || (c.tags || []).includes(r.tag)) && (!r.fav || c.favorite));
    const rows = list.map((c) => { const parts = String(c.title || '').trim().split(/\s+/); const lines = String(c.address || '').split(/\n/); return { Name: c.title || '', FirstName: parts[0] || '', LastName: parts.length > 1 ? parts[parts.length - 1] : '', Company: c.company || '', JobTitle: c.role || '', Email: (c.emails || [])[0] || '', Phone: (c.phones || [])[0] || '', Address: c.address || '', AddressLine1: lines[0] || '', AddressLine2: lines.slice(1).join(', '), Website: c.website || '', Birthday: c.birthday || '' }; });
    ML.setList(Object.keys(rows[0] || { Name: '' }), rows, 'Contacts' + (r.tag ? ' (' + r.tag + ')' : ''));
  };
  ML.newList = async () => {
    const st = ML.state(); const fields = st ? st.fields.slice() : ['Title', 'FirstName', 'LastName', 'Company', 'Address', 'City', 'PostalCode', 'Country', 'Email'];
    const rows = st ? st.rows.map((r) => fields.map((f) => r[f] || '')) : [fields.map(() => '')];
    const body = U.h('<div style="width:780px"><div style="overflow:auto;max-height:380px"><table class="dp-grid-ed"></table></div><div class="dp-sugg"><button class="btn sm" data-a="row">+ Entry</button><button class="btn sm" data-a="col">+ Column</button><button class="btn sm" data-a="del">− Last entry</button><button class="btn sm" data-a="ren">Rename column…</button></div></div>');
    const tbl = body.querySelector('table');
    const draw = () => { tbl.innerHTML = '<tr>' + fields.map((f) => '<td><input value="' + esc(f) + '" disabled></td>').join('') + '</tr>'; rows.forEach((r, i) => { const tr = document.createElement('tr'); r.forEach((v, j) => { const td = document.createElement('td'); const inp = document.createElement('input'); inp.value = v; inp.oninput = () => { rows[i][j] = inp.value; }; td.appendChild(inp); tr.appendChild(td); }); tbl.appendChild(tr); }); };
    body.querySelector('[data-a=row]').onclick = () => { rows.push(fields.map(() => '')); draw(); };
    body.querySelector('[data-a=col]').onclick = async () => { const n = await UI.prompt('Column name', 'Field' + (fields.length + 1)); if (!n) return; fields.push(n.trim()); rows.forEach((r) => r.push('')); draw(); };
    body.querySelector('[data-a=del]').onclick = () => { if (rows.length > 1) rows.pop(); draw(); };
    body.querySelector('[data-a=ren]').onclick = async () => { const r = await DP.form('Rename column', [{ name: 'c', label: 'Column', type: 'select', value: '0', options: fields.map((f, i) => ({ value: String(i), label: f })) }, { name: 'n', label: 'New name', type: 'text', value: '' }], 'Rename'); if (r && r.n.trim()) { fields[+r.c] = r.n.trim(); draw(); } };
    draw();
    const ok = await DP.dlg(st ? 'Edit recipient list' : 'New recipient list', body, [{ label: 'Cancel', value: false }, { label: 'OK', primary: true, value: true }]); if (!ok) return;
    const recs = rows.filter((r) => r.some((v) => String(v).trim())).map((r) => { const o = {}; fields.forEach((f, i) => { o[f] = r[i]; }); return o; });
    ML.setList(fields, recs, 'a list typed in GSD');
  };
  ML.choose = () => UI.menu(document.querySelector('.view-docs .doc-editor') || document.body, [{ label: 'Type a new list…', run: ML.newList }, { label: 'Use a Sheet in GSD…', run: ML.fromSheet }, { label: 'Use a file (Excel, CSV, vCard, Outlook export)…', run: ML.fromFile }, { label: 'Use the Contacts app…', run: ML.fromContacts }]);
  ML.dedupe = () => { const st = ML.state(); if (!st) return; const seen = new Map(); let n = 0; st.rows.forEach((r, i) => { const key = (r.Email || r['E-mail Address'] || r.email || '').toLowerCase() || Object.values(r).join('|').toLowerCase(); if (seen.has(key) && st.include[i] !== false) { st.include[i] = false; n++; } else seen.set(key, i); }); ML.save(st, 'Remove duplicates'); UI.toast(n ? n + ' duplicate' + (n > 1 ? 's' : '') + ' left out' : 'No duplicates found'); DP.refreshPane('mail'); };
  ML.filterDialog = async () => {
    const st = ML.state(); if (!st) return; const fs = (st.filters || []).slice(); while (fs.length < 3) fs.push({ f: '', op: 'eq', v: '', join: 'and' });
    const OPS = [['eq', 'Equal to'], ['ne', 'Not equal to'], ['lt', 'Less than'], ['gt', 'Greater than'], ['le', 'Less than or equal'], ['ge', 'Greater than or equal'], ['empty', 'Is blank'], ['notempty', 'Is not blank'], ['contains', 'Contains'], ['notcontains', 'Does not contain']];
    const fields = []; fs.forEach((f, i) => { if (i) fields.push({ name: 'j' + i, label: 'Then', type: 'select', value: f.join || 'and', options: [{ value: 'and', label: 'And' }, { value: 'or', label: 'Or' }] }); fields.push({ name: 'f' + i, label: 'Field', type: 'select', value: f.f, options: [{ value: '', label: '(none)' }].concat(st.fields.map((x) => ({ value: x, label: x }))) }, { name: 'o' + i, label: 'Comparison', type: 'select', value: f.op, options: OPS.map((o) => ({ value: o[0], label: o[1] })) }, { name: 'v' + i, label: 'Compare to', type: 'text', value: f.v }); });
    fields.push({ name: 'sort', label: 'Sort by', type: 'select', value: (st.sort && st.sort.f) || '', options: [{ value: '', label: '(as listed)' }].concat(st.fields.map((x) => ({ value: x, label: x }))) }, { name: 'desc', label: 'Descending', type: 'checkbox', value: !!(st.sort && st.sort.desc) });
    const r = await DP.form('Filter and sort', fields, 'OK'); if (!r) return;
    st.filters = fs.map((f, i) => ({ f: r['f' + i], op: r['o' + i], v: r['v' + i], join: i ? r['j' + i] : 'and' })).filter((f) => f.f);
    st.sort = r.sort ? { f: r.sort, desc: r.desc } : null; ML.save(st, 'Filter recipients'); DP.refreshPane('mail');
  };

  /* ======================================================================
     MERGE FIELDS, ADDRESS BLOCK, GREETING LINE, RULES
     ====================================================================== */
  const pick = (r, names) => { for (const n of names) { const k = Object.keys(r).find((x) => x.toLowerCase().replace(/[^a-z0-9]/g, '') === n); if (k && String(r[k]).trim()) return String(r[k]).trim(); } return ''; };
  ML.address = (r) => {
    const name = pick(r, ['name', 'fullname', 'displayname']) || [pick(r, ['title', 'courtesytitle']), pick(r, ['firstname', 'first', 'givenname']), pick(r, ['lastname', 'last', 'surname', 'familyname'])].filter(Boolean).join(' ');
    const lines = [name, pick(r, ['company', 'companyname', 'organisation', 'organization']), pick(r, ['address', 'addressline1', 'address1', 'street', 'businessstreet', 'homestreet']), pick(r, ['addressline2', 'address2', 'businessstreet2', 'homestreet2']), [pick(r, ['city', 'town', 'businesscity', 'homecity']), pick(r, ['state', 'county', 'region', 'province', 'businessstate', 'homestate']), pick(r, ['postalcode', 'postcode', 'zip', 'zipcode', 'businesspostalcode', 'homepostalcode'])].filter(Boolean).join(' '), pick(r, ['country', 'countryregion', 'businesscountryregion'])];
    return lines.join('\n').split('\n').map((l) => l.trim()).filter(Boolean);
  };
  ML.greeting = (r, opts = {}) => { const first = pick(r, ['firstname', 'first', 'givenname']); const last = pick(r, ['lastname', 'last', 'surname']); const title = pick(r, ['title', 'courtesytitle']); const form = opts.form || 'first'; const who = form === 'first' ? first : form === 'full' ? [first, last].filter(Boolean).join(' ') : [title, last].filter(Boolean).join(' '); return (opts.salute || 'Dear') + ' ' + (who || opts.fallback || 'Sir or Madam') + (opts.punct == null ? ',' : opts.punct); };
  ML.insertField = (name) => { DP.restore(); FD.insertCode('MERGEFIELD ' + (/\s/.test(name) ? '"' + name + '"' : name)); };
  ML.insertBlock = (kind) => { const code = kind === 'address' ? 'ADDRESSBLOCK' : 'GREETINGLINE'; DP.restore(); FD.insertCode(code); };
  ML.rule = async (kind) => {
    const fs = ML.fields(); const fieldOpt = { name: 'f', label: 'Field', type: 'select', value: fs[0] || '', options: fs.length ? fs : [''] };
    const OPS = [['=', 'Equal to'], ['<>', 'Not equal to'], ['<', 'Less than'], ['>', 'Greater than'], ['<=', 'Less than or equal'], ['>=', 'Greater than or equal']];
    const q = (s) => '"' + String(s).replace(/"/g, '\\"') + '"';
    const mf = (n) => '{ MERGEFIELD ' + (/\s/.test(n) ? q(n) : n) + ' }';
    let code = null;
    if (kind === 'if') { const r = await DP.form('IF…THEN…ELSE', [fieldOpt, { name: 'op', label: 'Comparison', type: 'select', value: '=', options: OPS.map((o) => ({ value: o[0], label: o[1] })) }, { name: 'v', label: 'Compare to', type: 'text', value: '' }, { name: 't', label: 'Insert this text', type: 'textarea', rows: 2, value: '' }, { name: 'e', label: 'Otherwise insert this text', type: 'textarea', rows: 2, value: '' }], 'Insert'); if (r) code = 'IF ' + mf(r.f) + ' ' + r.op + ' ' + q(r.v) + ' ' + q(r.t) + ' ' + q(r.e); }
    else if (kind === 'skipif' || kind === 'nextif') { const r = await DP.form(kind === 'skipif' ? 'Skip Record If' : 'Next Record If', [fieldOpt, { name: 'op', label: 'Comparison', type: 'select', value: '=', options: OPS.map((o) => ({ value: o[0], label: o[1] })) }, { name: 'v', label: 'Compare to', type: 'text', value: '' }], 'Insert'); if (r) code = (kind === 'skipif' ? 'SKIPIF ' : 'NEXTIF ') + mf(r.f) + ' ' + r.op + ' ' + q(r.v); }
    else if (kind === 'ask') { const r = await DP.form('Ask', [{ name: 'b', label: 'Bookmark name', type: 'text', value: 'Answer' }, { name: 'p', label: 'Prompt', type: 'text', value: '' }, { name: 'd', label: 'Default answer', type: 'text', value: '' }, { name: 'o', label: 'Ask once (not for every record)', type: 'checkbox', value: false }], 'Insert'); if (r) code = 'ASK ' + r.b.replace(/\W+/g, '_') + ' ' + q(r.p) + (r.d ? ' \\d ' + q(r.d) : '') + (r.o ? ' \\o' : ''); }
    else if (kind === 'fillin') { const r = await DP.form('Fill-in', [{ name: 'p', label: 'Prompt', type: 'text', value: '' }, { name: 'd', label: 'Default text', type: 'text', value: '' }, { name: 'o', label: 'Ask once', type: 'checkbox', value: false }], 'Insert'); if (r) code = 'FILLIN ' + q(r.p) + (r.d ? ' \\d ' + q(r.d) : '') + (r.o ? ' \\o' : ''); }
    else if (kind === 'set') { const r = await DP.form('Set Bookmark', [{ name: 'b', label: 'Bookmark', type: 'text', value: 'Value' }, { name: 'v', label: 'Value', type: 'text', value: '' }], 'Insert'); if (r) code = 'SET ' + r.b.replace(/\W+/g, '_') + ' ' + q(r.v); }
    else if (kind === 'rec') code = 'MERGEREC'; else if (kind === 'seq') code = 'MERGESEQ'; else if (kind === 'next') code = 'NEXT';
    if (code) { DP.restore(); await FD.insertCode(code); }
  };
  /* the field engine learns the merge-only codes */
  const baseEval = FD.evaluate;
  FD.evaluate = async (code, node, ctx = {}) => {
    const m = /^\s*([A-Za-z]+)/.exec(String(code)); const name = m ? m[1].toUpperCase() : '';
    const rec = ctx.record !== undefined ? ctx.record : ML.previewRecord();
    if (name === 'MERGEFIELD') { const { rest, sw } = (() => { const t = FD.tokens(String(code).slice(m[0].length)); return { rest: t.filter((x) => !x.sw), sw: t.filter((x) => x.sw) }; })(); const k = rest[0] ? rest[0].s : ''; if (!rec) return '«' + k + '»'; const key = Object.keys(rec).find((x) => x === k) || Object.keys(rec).find((x) => x.toLowerCase() === k.toLowerCase()); let v = key ? String(rec[key]) : ''; for (let i = 0; i < sw.length; i++) { const s = sw[i].s; const arg = rest[1 + i] ? rest[1 + i].s : ''; if (s === '\\b' && v) v = arg + v; if (s === '\\f' && v) v = v + arg; } if (/\\\*\s*(\w+)/.test(code)) v = FD.fmtGeneral(v, /\\\*\s*(\w+)/.exec(code)[1]); if (/\\#\s*"([^"]+)"/.test(code)) v = FD.fmtNumber(v, /\\#\s*"([^"]+)"/.exec(code)[1]); if (/\\@\s*"([^"]+)"/.test(code) && !isNaN(Date.parse(v))) v = FD.fmtDate(new Date(v), /\\@\s*"([^"]+)"/.exec(code)[1]); return v; }
    if (name === 'ADDRESSBLOCK') return rec ? ML.address(rec).join('\n') : '«AddressBlock»';
    if (name === 'GREETINGLINE') { const st = ML.state() || {}; return rec ? ML.greeting(rec, st.greet || {}) : '«GreetingLine»'; }
    if (name === 'MERGEREC') return rec ? String(ctx.recNo || (rec._i != null ? rec._i + 1 : 1)) : '«MergeRec»';
    if (name === 'MERGESEQ') return rec ? String(ctx.seqNo || 1) : '«MergeSeq»';
    if (name === 'NEXT') { if (ctx.next) ctx.next(); return rec ? '' : '«Next Record»'; }
    if (name === 'NEXTIF' || name === 'SKIPIF') { if (!rec) return '«' + (name === 'NEXTIF' ? 'Next Record If' : 'Skip Record If') + '»'; const cond = await baseEval('IF ' + String(code).slice(m[0].length) + ' "1" "0"', node, ctx); if (cond === '1') { if (name === 'NEXTIF' && ctx.next) ctx.next(); if (name === 'SKIPIF') ctx.skip = true; } return ''; }
    if ((name === 'ASK' || name === 'FILLIN') && /\\o\b/.test(code) && ctx.asked && ctx.asked[code] !== undefined) { if (name === 'ASK') { const b = FD.tokens(String(code).slice(m[0].length))[0]; ctx.vars[b.s] = ctx.asked[code]; return ''; } return ctx.asked[code]; }
    const v = await baseEval(code, node, ctx);
    if ((name === 'ASK' || name === 'FILLIN') && /\\o\b/.test(code) && ctx.asked) { if (name === 'ASK') { const b = FD.tokens(String(code).slice(m[0].length))[0]; ctx.asked[code] = ctx.vars[b.s]; } else ctx.asked[code] = v; }
    return v;
  };

  /* ======================================================================
     PREVIEW AND MERGE
     ====================================================================== */
  let previewing = false;
  ML.previewRecord = () => { if (!previewing) return null; const rows = ML.rows(); const st = ML.state(); return rows[Math.max(0, Math.min(rows.length - 1, (st && st.rec) || 0))] || null; };
  const fieldText = (v) => v;
  ML.renderFields = async () => { const e = ed(); if (!e) return; const ctx = { vars: {}, seq: {}, noPrompt: true, record: ML.previewRecord(), recNo: ML.previewRecord() ? ML.previewRecord()._i + 1 : 1, seqNo: ((ML.state() || {}).rec || 0) + 1 }; for (const f of Array.from(e.querySelectorAll('[data-field]'))) { if (!/^\s*(MERGE|ADDRESSBLOCK|GREETINGLINE|NEXT|SKIPIF|IF|ASK|FILLIN)/i.test(f.dataset.field)) continue; const v = await FD.evaluate(f.dataset.field, f, ctx); const html = esc(fieldText(v)).replace(/\n/g, '<br>'); if (f.innerHTML !== html) f.innerHTML = html; } };
  ML.preview = async (on) => { previewing = on == null ? !previewing : !!on; await ML.renderFields(); DP.refreshPane('mail'); };
  ML.go = async (where) => { const st = ML.state(); if (!st) return; const n = ML.rows().length; let r = st.rec || 0; r = where === 'first' ? 0 : where === 'last' ? n - 1 : where === 'prev' ? r - 1 : where === 'next' ? r + 1 : +where; st.rec = Math.max(0, Math.min(n - 1, r)); ML.save(st, 'Preview record'); if (!previewing) previewing = true; await ML.renderFields(); DP.refreshPane('mail'); };
  ML.findRecipient = async () => { const t = await UI.prompt('Find a recipient', ''); if (!t) return; const i = ML.rows().findIndex((r) => Object.values(r).some((v) => String(v).toLowerCase().includes(t.toLowerCase()))); if (i < 0) return UI.toast('No recipient matches'); ML.go(i); };
  /* build one output per record; NEXT fields consume extra records (labels, directories) */
  ML.build = async (opts = {}) => {
    const rows = ML.rows(); if (!rows.length) throw new Error('There are no recipients. Select recipients first.');
    const src = DP.clean(ed().innerHTML);
    const outs = []; const vars = {}; const asked = {};
    let i = opts.from != null ? opts.from : 0; const to = opts.to != null ? Math.min(opts.to, rows.length - 1) : rows.length - 1; let seqNo = 0;
    while (i <= to) {
      const box = document.createElement('div'); box.innerHTML = src;
      let idx = i; const ctx = { vars: Object.assign({}, vars), seq: {}, asked, noPrompt: !!opts.noPrompt, record: rows[idx], recNo: rows[idx]._i + 1, seqNo: seqNo + 1, next: () => { idx++; ctx.record = rows[idx] || {}; ctx.recNo = rows[idx] ? rows[idx]._i + 1 : ''; } };
      for (const f of Array.from(box.querySelectorAll('[data-field]'))) { const v = await FD.evaluate(f.dataset.field, f, ctx); if (opts.keepFields) f.innerHTML = esc(v).replace(/\n/g, '<br>'); else f.replaceWith(...(v ? v.split('\n').flatMap((l, k) => (k ? [document.createElement('br'), document.createTextNode(l)] : [document.createTextNode(l)])) : [])); if (ctx.skip) break; }
      /* {{placeholder}} style fields from older GSD documents */
      if (!ctx.skip) DP.textNodes(box).forEach((t) => { if (/\{\{[^}]+\}\}/.test(t.data)) t.data = t.data.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (m0, k) => { const rr = ctx.record || {}; const key = Object.keys(rr).find((x) => x.toLowerCase().replace(/[^a-z0-9]/g, '') === k.toLowerCase().replace(/[^a-z0-9]/g, '')); return key ? String(rr[key]) : m0; }); });
      if (!ctx.skip) { seqNo++; outs.push({ html: box.innerHTML, record: rows[i] }); }
      i = idx + 1;
    }
    return outs;
  };
  ML.toDoc = async (opts = {}) => {
    const outs = await ML.build(opts); if (!outs.length) return UI.toast('Every record was skipped');
    const d = DP.doc(); const sep = opts.sep === 'section' ? '<hr class="docw-sb">' : opts.sep === 'none' ? '' : '<hr class="docw-pb">';
    const html = outs.map((o) => o.html).join(sep);
    const nd = K.db.create('docs', { title: (opts.title || 'Merged') + ' – ' + (d.title || 'Untitled'), html, text: '', layout: d.layout, sections: d.sections, folder: d.folder });
    location.hash = '#/docs/' + nd.id; UI.toast(outs.length + ' record' + (outs.length > 1 ? 's' : '') + ' merged into a new document');
    return nd;
  };
  ML.finish = async () => {
    const n = ML.rows().length; if (!n) return UI.toast('Select recipients first');
    const r = await DP.form('Finish and merge', [{ name: 'to', label: 'Merge to', type: 'select', value: 'doc', options: [{ value: 'doc', label: 'A new document (edit individual letters)' }, { value: 'print', label: 'Print' }, { value: 'eml', label: 'E-mail messages (.eml files)' }, { value: 'docs', label: 'Separate GSD documents, one per record' }] }, { name: 'range', label: 'Records', type: 'select', value: 'all', options: [{ value: 'all', label: 'All (' + n + ')' }, { value: 'cur', label: 'Current record' }, { value: 'range', label: 'From–to (below)' }] }, { name: 'from', label: 'From', type: 'number', value: 1 }, { name: 'tov', label: 'To', type: 'number', value: n }, { name: 'sep', label: 'Between records', type: 'select', value: 'page', options: [{ value: 'page', label: 'Page break' }, { value: 'section', label: 'Section break (keeps headers per letter)' }, { value: 'none', label: 'Nothing (directory)' }] }], 'Merge');
    if (!r) return;
    const st = ML.state(); const opts = { sep: r.sep }; if (r.range === 'cur') { opts.from = st.rec || 0; opts.to = st.rec || 0; } else if (r.range === 'range') { opts.from = Math.max(0, (+r.from || 1) - 1); opts.to = Math.max(opts.from, (+r.tov || n) - 1); }
    try {
      if (r.to === 'doc') return ML.toDoc(opts);
      if (r.to === 'print') { await ML.toDoc(Object.assign({ title: 'Print merge' }, opts)); setTimeout(() => DP.layout && DP.layout.printDialog ? DP.layout.printDialog() : window.print(), 900); return; }
      if (r.to === 'docs') { const outs = await ML.build(opts); const d = DP.doc(); const key = ML.fields()[0]; outs.forEach((o, k) => K.db.create('docs', { title: (d.title || 'Letter') + ' – ' + ((o.record && (pick(o.record, ['name', 'fullname']) || o.record[key])) || k + 1), html: o.html, text: '', layout: d.layout, sections: d.sections, folder: d.folder })); return UI.toast(outs.length + ' documents created'); }
      if (r.to === 'eml') return ML.emailDialog(opts);
    } catch (e) { UI.toast(e.message, { error: true }); }
  };
  /* e-mail: one .eml per recipient, in a .zip; open them in any mail program to send */
  const b64 = (s) => { const u8 = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(bin).replace(/.{76}/g, '$&\r\n'); };
  const encWord = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + btoa(String.fromCharCode(...new TextEncoder().encode(s))) + '?=');
  ML.eml = (o) => { const bnd = 'gsd' + Math.random().toString(36).slice(2); const text = (() => { const d = document.createElement('div'); d.innerHTML = o.html; return d.innerText || d.textContent; })(); return ['MIME-Version: 1.0', 'Date: ' + new Date().toUTCString(), o.from ? 'From: ' + o.from : null, 'To: ' + o.to, 'Subject: ' + encWord(o.subject), 'X-Unsent: 1', 'Content-Type: multipart/alternative; boundary="' + bnd + '"', '', '--' + bnd, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64(text), '--' + bnd, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64('<!DOCTYPE html><html><body>' + o.html + '</body></html>'), '--' + bnd + '--', ''].filter((x) => x !== null).join('\r\n'); };
  ML.emailDialog = async (opts) => {
    const fs = ML.fields(); const guess = fs.find((f) => /e-?mail/i.test(f)) || fs[0];
    const r = await DP.form('Merge to e-mail', [{ name: 'to', label: 'To (field)', type: 'select', value: guess, options: fs }, { name: 'subject', label: 'Subject line (use {Field} for merge fields)', type: 'text', value: (DP.doc() || {}).title || '' }, { name: 'from', label: 'From (optional)', type: 'text', value: '' }], 'Create messages');
    if (!r) return;
    const outs = await ML.build(Object.assign({ noPrompt: true }, opts)); const files = []; let skipped = 0;
    outs.forEach((o, k) => { const to = String(o.record[r.to] || '').trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) { skipped++; return; } const subject = r.subject.replace(/\{([^}]+)\}/g, (m0, f) => (o.record[f] != null ? o.record[f] : m0)); files.push({ name: String(k + 1).padStart(3, '0') + '-' + to.replace(/[^\w.@-]+/g, '_') + '.eml', data: ML.eml({ to, from: r.from, subject, html: o.html }) }); });
    if (!files.length) return UI.toast('No record has a valid e-mail address in “' + r.to + '”', { error: true });
    const blob = K.exp.zip(files); DP.download(DP.safeName((DP.doc() || {}).title || 'mail') + '-messages.zip', blob);
    UI.toast(files.length + ' message' + (files.length > 1 ? 's' : '') + ' created' + (skipped ? ', ' + skipped + ' without a valid address left out' : '') + '. Open them in your mail program to send.');
  };

  /* ======================================================================
     ENVELOPES AND LABELS
     ====================================================================== */
  const ENV = { Envelope_DL: [220, 110, 'DL (220 × 110 mm)'], Envelope_C5: [229, 162, 'C5 (229 × 162 mm)'], C6: [162, 114, 'C6 (162 × 114 mm)'], C4: [324, 229, 'C4 (324 × 229 mm)'], Envelope_10: [241.3, 104.8, 'US #10 (9½ × 4⅛ in)'], Monarch: [190.5, 98.4, 'Monarch (7½ × 3⅞ in)'], A2: [146, 111, 'A2 invitation (5¾ × 4⅜ in)'], B5env: [250, 176, 'B5 (250 × 176 mm)'] };
  ML.ENV = ENV;
  ML.envelopeHtml = (to, from, o = {}) => {
    const nl = (s) => esc(s).replace(/\n/g, '<br>');
    return (from ? '<p style="margin:0;font-size:' + (o.fromSize || 10) + 'pt;line-height:1.25">' + nl(from) + '</p>' : '') + '<div style="margin:' + (o.toTop || 30) + 'mm 0 0 ' + (o.toLeft || 90) + 'mm;font-size:' + (o.toSize || 12) + 'pt;line-height:1.3">' + (o.merge ? '<p>' + FD.markup('ADDRESSBLOCK', '«AddressBlock»') + '</p>' : '<p>' + nl(to) + '</p>') + '</div>';
  };
  ML.envelope = async () => {
    const sel = DP.selText(); const st = ML.state();
    const r = await DP.form('Envelope', [{ name: 'to', label: 'Delivery address', type: 'textarea', rows: 4, value: sel || '' }, { name: 'merge', label: 'Use the merge recipients instead (one envelope each)', type: 'checkbox', value: !!st && !sel }, { name: 'from', label: 'Return address', type: 'textarea', rows: 3, value: DP.get('returnAddress', DP.user().name) }, { name: 'omit', label: 'Omit the return address', type: 'checkbox', value: false }, { name: 'size', label: 'Envelope size', type: 'select', value: 'Envelope_DL', options: Object.keys(ENV).map((k) => ({ value: k, label: ENV[k][2] })) }, { name: 'left', label: 'Delivery address from the left (mm)', type: 'number', value: 90 }, { name: 'top', label: 'Delivery address from the top (mm)', type: 'number', value: 30 }, { name: 'fs', label: 'Delivery address size (pt)', type: 'number', value: 12 }, { name: 'where', label: 'Create', type: 'select', value: 'new', options: [{ value: 'new', label: 'A new envelope document' }, { value: 'add', label: 'Add to the start of this document' }] }], 'Create');
    if (!r) return; DP.set('returnAddress', r.from);
    const [w, h] = ENV[r.size]; const from = r.omit ? '' : r.from;
    const html = ML.envelopeHtml(r.to, from, { toLeft: +r.left || 90, toTop: +r.top || 30, toSize: +r.fs || 12, merge: r.merge });
    const m = 15 * 96 / 25.4; const layout = { size: 'custom', customSize: [w, h], orient: 'portrait', margins: [m, m, m, m] };
    if (r.where === 'add') {
      /* the envelope becomes the first section; the document's own page setup moves to the section after it */
      const d = DP.doc(); const sid = 'env' + Date.now().toString(36); const base = d.layout || {};
      const secs = Object.assign({}, d.sections || {});
      secs[sid] = Object.assign({}, secs.main || {}, { size: base.size || 'A4', orient: base.orient || 'portrait', margins: base.margins || [96, 96, 96, 96], custom: base.customSize || null });
      ed().insertAdjacentHTML('afterbegin', html + '<hr class="docw-sb" data-sid="' + sid + '">');
      DP.patch({ sections: secs, layout: Object.assign({}, base, layout) }, 'Add envelope');
      DP.fire(); if (DP.layout) DP.layout.apply(); UI.toast('Envelope added as the first section'); return;
    }
    const d = DP.doc();
    const nd = K.db.create('docs', { title: 'Envelope – ' + (r.merge ? (d.title || 'merge') : (r.to.split('\n')[0] || 'address')), html, text: '', layout, merge: r.merge ? d.merge : undefined, folder: d.folder });
    location.hash = '#/docs/' + nd.id;
    UI.toast(r.merge ? 'Envelope created with an address block. Use Finish and merge to make one per recipient.' : 'Envelope created');
  };
  /* label products: page, columns × rows, label width × height, pitch, top and side margins (mm) */
  ML.LABELS = {
    'Avery L7160 (21 per sheet, A4)': { page: [210, 297], cols: 3, rows: 7, w: 63.5, h: 38.1, hp: 66, vp: 38.1, top: 15.15, left: 7.25 },
    'Avery L7161 (18 per sheet, A4)': { page: [210, 297], cols: 3, rows: 6, w: 63.5, h: 46.6, hp: 66, vp: 46.6, top: 8.8, left: 7.25 },
    'Avery L7162 (16 per sheet, A4)': { page: [210, 297], cols: 2, rows: 8, w: 99.1, h: 33.9, hp: 101.6, vp: 33.9, top: 12.9, left: 4.65 },
    'Avery L7163 (14 per sheet, A4)': { page: [210, 297], cols: 2, rows: 7, w: 99.1, h: 38.1, hp: 101.6, vp: 38.1, top: 15.15, left: 4.65 },
    'Avery L7165 (8 per sheet, A4)': { page: [210, 297], cols: 2, rows: 4, w: 99.1, h: 67.7, hp: 101.6, vp: 67.7, top: 13.1, left: 4.65 },
    'Avery L7651 (65 per sheet, A4)': { page: [210, 297], cols: 5, rows: 13, w: 38.1, h: 21.2, hp: 40.6, vp: 21.2, top: 10.7, left: 4.75 },
    'Avery 5160 / 8160 (30 per sheet, Letter)': { page: [215.9, 279.4], cols: 3, rows: 10, w: 66.7, h: 25.4, hp: 69.85, vp: 25.4, top: 12.7, left: 4.8 },
    'Avery 5161 (20 per sheet, Letter)': { page: [215.9, 279.4], cols: 2, rows: 10, w: 101.6, h: 25.4, hp: 104.8, vp: 25.4, top: 12.7, left: 3.95 },
    'Avery 5162 (14 per sheet, Letter)': { page: [215.9, 279.4], cols: 2, rows: 7, w: 101.6, h: 33.9, hp: 104.8, vp: 33.9, top: 21.2, left: 3.95 },
    'Avery 5163 (10 per sheet, Letter)': { page: [215.9, 279.4], cols: 2, rows: 5, w: 101.6, h: 50.8, hp: 104.8, vp: 50.8, top: 12.7, left: 3.95 },
    'Avery 5167 return address (80 per sheet, Letter)': { page: [215.9, 279.4], cols: 4, rows: 20, w: 44.45, h: 12.7, hp: 52.1, vp: 12.7, top: 12.7, left: 7.55 },
    'Avery 5164 (6 per sheet, Letter)': { page: [215.9, 279.4], cols: 2, rows: 3, w: 101.6, h: 84.7, hp: 104.8, vp: 84.7, top: 12.7, left: 3.95 },
  };
  ML.labelHtml = (L, cells) => {
    const mm = (v) => v + 'mm';
    const pages = []; const per = L.cols * L.rows;
    for (let p = 0; p * per < cells.length || p === 0; p++) {
      const slice = cells.slice(p * per, (p + 1) * per);
      let t = '<table class="dp-lbl-sheet" style="border-collapse:collapse;table-layout:fixed;width:' + mm(L.hp * (L.cols - 1) + L.w) + '"><colgroup>' + Array.from({ length: L.cols }, (_, c) => '<col style="width:' + mm(L.w) + '">' + (c < L.cols - 1 && L.hp > L.w ? '<col style="width:' + mm(+(L.hp - L.w).toFixed(2)) + '">' : '')).join('') + '</colgroup><tbody>';
      for (let r = 0; r < L.rows; r++) { t += '<tr style="height:' + mm(L.vp) + '">'; for (let c = 0; c < L.cols; c++) { const v = slice[r * L.cols + c]; t += '<td style="height:' + mm(L.h) + ';padding:0 3mm">' + (v == null ? '<p><br></p>' : v) + '</td>'; if (c < L.cols - 1 && L.hp > L.w) t += '<td></td>'; } t += '</tr>'; }
      pages.push(t + '</tbody></table>');
    }
    return pages.join('<hr class="docw-pb">');
  };
  ML.labels = async () => {
    const st = ML.state(); const names = Object.keys(ML.LABELS).concat(['Custom…']);
    const r = await DP.form('Labels', [{ name: 'prod', label: 'Label product', type: 'select', value: names[0], options: names }, { name: 'mode', label: 'Print', type: 'select', value: st ? 'merge' : 'full', options: [{ value: 'full', label: 'A full page of the same label' }, { value: 'single', label: 'A single label (row and column below)' }, { value: 'merge', label: 'One label per merge recipient' }] }, { name: 'text', label: 'Label text (for full page or single)', type: 'textarea', rows: 4, value: DP.selText() || DP.get('returnAddress', '') }, { name: 'row', label: 'Row', type: 'number', value: 1 }, { name: 'col', label: 'Column', type: 'number', value: 1 }, { name: 'fs', label: 'Text size (pt)', type: 'number', value: 10 }], 'Create');
    if (!r) return;
    let L = ML.LABELS[r.prod];
    if (!L) { const c = await DP.form('Custom label (mm)', [{ name: 'pw', label: 'Page width', type: 'number', value: 210 }, { name: 'ph', label: 'Page height', type: 'number', value: 297 }, { name: 'cols', label: 'Labels across', type: 'number', value: 3 }, { name: 'rows', label: 'Labels down', type: 'number', value: 8 }, { name: 'w', label: 'Label width', type: 'number', value: 63.5 }, { name: 'h', label: 'Label height', type: 'number', value: 33.9 }, { name: 'hp', label: 'Horizontal pitch', type: 'number', value: 66 }, { name: 'vp', label: 'Vertical pitch', type: 'number', value: 33.9 }, { name: 'top', label: 'Top margin', type: 'number', value: 12.9 }, { name: 'left', label: 'Side margin', type: 'number', value: 7.2 }], 'OK'); if (!c) return; L = { page: [+c.pw, +c.ph], cols: +c.cols, rows: +c.rows, w: +c.w, h: +c.h, hp: +c.hp, vp: +c.vp, top: +c.top, left: +c.left }; }
    const wrap = (html) => '<p style="font-size:' + (+r.fs || 10) + 'pt;margin:0;line-height:1.2">' + html + '</p>';
    const per = L.cols * L.rows; let cells;
    if (r.mode === 'merge') { if (!st) return UI.toast('Select recipients first'); const n = ML.rows().length; cells = Array.from({ length: n }, (_, i) => wrap((i ? FD.markup('NEXT', '«Next Record»') : '') + FD.markup('ADDRESSBLOCK', '«AddressBlock»'))); cells = cells.slice(0, per); }
    else if (r.mode === 'single') { cells = Array(per).fill(null); const i = (Math.max(1, +r.row || 1) - 1) * L.cols + Math.max(1, +r.col || 1) - 1; cells[Math.min(per - 1, i)] = wrap(esc(r.text).replace(/\n/g, '<br>')); }
    else cells = Array(per).fill(wrap(esc(r.text).replace(/\n/g, '<br>')));
    const px = (v) => v * 96 / 25.4; const layout = { size: 'custom', customSize: L.page, orient: 'portrait', margins: [px(L.top), px(Math.max(1, L.page[0] - L.left - (L.hp * (L.cols - 1) + L.w))), 0, px(L.left)] };
    const d = DP.doc();
    const nd = K.db.create('docs', { title: 'Labels – ' + r.prod.split(' (')[0], html: ML.labelHtml(L, cells), text: '', layout, merge: r.mode === 'merge' ? d.merge : undefined, folder: d.folder });
    location.hash = '#/docs/' + nd.id;
    UI.toast(r.mode === 'merge' ? 'One sheet of labels made. Finish and merge fills it, continuing onto more sheets.' : 'Labels created');
  };
  /* labels merge: when the document is a label sheet, each output page takes as many records as it has NEXT fields, so the result is one sheet after another */

  /* ======================================================================
     MAILINGS PANE
     ====================================================================== */
  ML.pane = () => DP.pane('mail', 'Mailings', (b) => {
    const st = ML.state(); const btn = (l, f, p) => { const x = U.h('<button class="btn sm' + (p ? ' primary' : '') + '">' + esc(l) + '</button>'); x.onclick = f; return x; };
    const sec = (t) => b.appendChild(U.h('<div style="font-weight:600;margin:10px 0 4px">' + esc(t) + '</div>'));
    sec('1. Recipients');
    const g1 = U.h('<div class="dp-sugg"></div>'); g1.append(btn(st ? 'Change recipients…' : 'Select recipients…', ML.choose, !st)); if (st) g1.append(btn('Edit list…', ML.newList), btn('Filter and sort…', ML.filterDialog), btn('Remove duplicates', ML.dedupe)); b.appendChild(g1);
    if (st) {
      const rows = ML.rows(true), on = ML.rows().length;
      b.appendChild(U.h('<div class="dp-muted">' + on + ' of ' + rows.length + ' included, from ' + esc(st.source || 'a list') + (st.filters && st.filters.length ? ' · filtered' : '') + (st.sort ? ' · sorted by ' + esc(st.sort.f) : '') + '</div>'));
      const box = U.h('<div style="max-height:200px;overflow:auto;margin-top:4px"><table class="dp-mm-tbl"><thead><tr><th></th>' + st.fields.slice(0, 6).map((f) => '<th data-f="' + esc(f) + '">' + esc(f) + '</th>').join('') + '</tr></thead><tbody></tbody></table></div>');
      const tb = box.querySelector('tbody');
      rows.slice(0, 300).forEach((r) => { const tr = U.h('<tr' + (st.include[r._i] === false ? ' class="off"' : '') + '><td><input type="checkbox"' + (st.include[r._i] !== false ? ' checked' : '') + '></td>' + st.fields.slice(0, 6).map((f) => '<td title="' + esc(r[f] || '') + '">' + esc(r[f] || '') + '</td>').join('') + '</tr>'); tr.querySelector('input').onchange = (ev) => { const s2 = ML.state(); s2.include[r._i] = ev.target.checked; ML.save(s2, 'Include recipient'); tr.classList.toggle('off', !ev.target.checked); }; tb.appendChild(tr); });
      box.querySelectorAll('th[data-f]').forEach((th) => { th.onclick = () => { const s2 = ML.state(); s2.sort = { f: th.dataset.f, desc: s2.sort && s2.sort.f === th.dataset.f ? !s2.sort.desc : false }; ML.save(s2, 'Sort recipients'); DP.refreshPane('mail'); }; });
      b.appendChild(box);
    }
    sec('2. Write and insert fields');
    const g2 = U.h('<div class="dp-sugg"></div>');
    g2.append(btn('Address block', () => ML.insertBlock('address')), btn('Greeting line…', async () => { const s2 = ML.state() || {}; const g = s2.greet || {}; const r = await DP.form('Greeting line', [{ name: 'salute', label: 'Salutation', type: 'select', value: g.salute || 'Dear', options: ['Dear', 'To', 'Hello', 'Hi', 'Good morning', ''] }, { name: 'form', label: 'Name format', type: 'select', value: g.form || 'first', options: [{ value: 'first', label: 'First name (Josh)' }, { value: 'full', label: 'Full name (Josh Randall)' }, { value: 'title', label: 'Title and last name (Mr. Randall)' }] }, { name: 'punct', label: 'Punctuation', type: 'select', value: g.punct == null ? ',' : g.punct, options: [',', ':', '', '!'] }, { name: 'fallback', label: 'For invalid names', type: 'text', value: g.fallback || 'Sir or Madam' }], 'Insert'); if (!r) return; if (ML.state()) { const s3 = ML.state(); s3.greet = r; ML.save(s3, 'Greeting line'); } ML.insertBlock('greeting'); }), btn('Rules ▾', (ev) => UI.menu(ev.currentTarget, [['if', 'If…Then…Else…'], ['ask', 'Ask…'], ['fillin', 'Fill-in…'], ['rec', 'Merge Record #'], ['seq', 'Merge Sequence #'], ['next', 'Next Record'], ['nextif', 'Next Record If…'], ['skipif', 'Skip Record If…'], ['set', 'Set Bookmark…']].map(([k, l]) => ({ label: l, run: () => ML.rule(k) })))), btn('Highlight fields', () => ed().classList.toggle('dp-mm-hl')));
    b.appendChild(g2);
    if (st) { const g3 = U.h('<div class="dp-sugg"></div>'); st.fields.forEach((f) => g3.appendChild(btn('«' + f + '»', () => ML.insertField(f)))); b.appendChild(g3); }
    sec('3. Preview results');
    const nav = U.h('<div class="dp-mm-nav"></div>');
    const n = st ? ML.rows().length : 0;
    nav.append(btn(previewing ? '◉ Preview on' : '○ Preview results', () => ML.preview()), btn('⏮', () => ML.go('first')), btn('◀', () => ML.go('prev')));
    const inp = U.h('<input class="inp" type="number" min="1" value="' + (((st && st.rec) || 0) + 1) + '">'); inp.onchange = () => ML.go(+inp.value - 1); nav.append(inp, U.h('<span class="dp-muted">of ' + n + '</span>'), btn('▶', () => ML.go('next')), btn('⏭', () => ML.go('last')), btn('Find…', ML.findRecipient));
    b.appendChild(nav);
    sec('4. Finish');
    const g4 = U.h('<div class="dp-sugg"></div>'); g4.append(btn('Finish and merge…', ML.finish, true), btn('Envelopes…', ML.envelope), btn('Labels…', ML.labels)); b.appendChild(g4);
    b.appendChild(U.h('<p class="dp-muted" style="margin-top:8px">E-mail merge writes .eml files that your mail program opens ready to send, because GSD never connects to a mail server.</p>'));
  });
  DP.onEditor(() => { previewing = false; });

  DP.cat('mail', 'Mailings', 'mail');
  DP.feature('mail', 'Mailings pane (mail merge)', 'mail', () => ML.pane());
  DP.feature('mail', 'Select recipients…', 'users', () => ML.choose());
  DP.feature('mail', 'Edit recipient list…', 'users', () => (ML.state() ? ML.pane() : UI.toast('Select recipients first')));
  DP.feature('mail', 'Insert address block', 'mail', () => ML.insertBlock('address'));
  DP.feature('mail', 'Insert greeting line', 'mail', () => ML.insertBlock('greeting'));
  DP.feature('mail', 'Insert merge field…', 'plus', async () => { const fs = ML.fields(); if (!fs.length) return UI.toast('Select recipients first'); const r = await DP.form('Insert merge field', [{ name: 'f', label: 'Field', type: 'select', value: fs[0], options: fs }], 'Insert'); if (r) ML.insertField(r.f); });
  DP.feature('mail', 'Preview results (on/off)', 'eye', () => ML.preview());
  DP.feature('mail', 'Finish and merge…', 'mail', () => ML.finish());
  DP.feature('mail', 'Envelopes…', 'mail', () => ML.envelope());
  DP.feature('mail', 'Labels…', 'grid', () => ML.labels());
})();

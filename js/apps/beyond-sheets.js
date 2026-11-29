/* Beyond Excel: 15 Sheets features Microsoft Excel does not have, as a "Beyond" ribbon tab and palette commands.
   1 Data profile  2 One-click clean  3 Highlight duplicates  4 Find outliers  5 Explain this formula  6 Formula audit
   7 Snapshot and compare  8 Fill blanks down  9 Explode cells to rows  10 Random sample  11 Rank column
   12 Text sparkline  13 Mask sensitive data  14 Copy as Markdown / JSON / SQL  15 Normalise dates
   Works on the cells of the open sheet through K.db, so it needs no change to sheets.js. Load after ribbon-all.js. */
(function () {
  'use strict';
  const RB = K.ribbon, F = K.formula, gx = K.gx;
  if (!RB || !RB.defs.sheets || !F) { console.warn('beyond-sheets: ribbon or formula missing'); return; }
  const { grp, L, m } = RB.api, U = K.util, esc = U.esc;
  const q = RB.api.q, qa = RB.api.qa;
  const toast = (t, o) => (gx ? gx.toast(t, o) : K.ui.toast(t, o));
  const dlg = (title, html, buttons) => (gx ? gx.dlg(title, html, buttons || [{ label: 'Close', primary: true }], { wide: true }) : toast(title));
  const id = () => K.shell.route && K.shell.route.id;
  const sheet = () => K.db.get('sheets', id());
  const raw = (s, r, c) => { const v = s.cells[F.addr(r, c)]; return v == null ? '' : String(v); };
  const num = (v) => { const t = String(v).replace(/[,$€£%\s]/g, ''); return t !== '' && isFinite(t) ? parseFloat(t) : NaN; };
  const used = (s) => { let r1 = -1, c1 = -1; Object.keys(s.cells).forEach((a) => { if (s.cells[a] === '' || s.cells[a] == null) return; const p = F.parseAddr(a); if (p) { r1 = Math.max(r1, p.r); c1 = Math.max(c1, p.c); } }); return { r0: 0, c0: 0, r1, c1 }; };
  /* the selected block, or the used range when one cell (or none) is selected */
  const region = (s) => {
    const t = qa('.view-sheets td.sel');
    if (t.length > 1) { const rs = t.map((x) => +x.dataset.r), cs = t.map((x) => +x.dataset.c); return { r0: Math.min(...rs), r1: Math.max(...rs), c0: Math.min(...cs), c1: Math.max(...cs) }; }
    return used(s);
  };
  const save = (patch, label) => { K.db.update('sheets', id(), patch, { silent: true, label }); K.shell.render(); };
  const guard = (fn) => () => { const s = sheet(); if (!s) return toast('Open a sheet first'); const g = region(s); if (g.r1 < 0) return toast('This sheet has no data yet'); try { fn(s, g); } catch (e) { console.warn('beyond-sheets', e); toast('That did not work: ' + e.message, { error: true }); } };
  const each = (g, fn) => { for (let r = g.r0; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) fn(r, c); };
  const colTitle = (s, g, c) => (g.r1 > g.r0 && raw(s, g.r0, c) && isNaN(num(raw(s, g.r0, c))) ? raw(s, g.r0, c) : F.colName(c));
  const colFree = (s, g, c) => { for (let r = g.r0; r <= g.r1; r++) if (raw(s, r, c) !== '') return false; return true; };
  const paint = (s, g, test, bg, label) => {
    const fmt = Object.assign({}, s.fmt); let n = 0;
    each(g, (r, c) => { if (test(r, c)) { const a = F.addr(r, c); fmt[a] = Object.assign({}, fmt[a], { bg }); n++; } });
    if (n) save({ fmt }, label);
    toast(n ? n + ' cell' + (n === 1 ? '' : 's') + ' highlighted' : 'Nothing to highlight');
  };
  const clip = (t) => { if (gx) gx.copy(t); else try { navigator.clipboard.writeText(t); } catch (e) { /* ignore */ } };

  /* 1 profile */
  const profile = guard((s, g) => {
    const rows = [];
    for (let c = g.c0; c <= g.c1; c++) {
      const vals = []; for (let r = g.r0; r <= g.r1; r++) vals.push(raw(s, r, c));
      const hasHead = g.r1 > g.r0 && vals[0] && isNaN(num(vals[0])), body = hasHead ? vals.slice(1) : vals;
      const filled = body.filter((v) => v !== ''), nums = filled.map(num).filter((n) => !isNaN(n)), uniq = new Set(filled);
      const dup = filled.length - uniq.size, sum = nums.reduce((a, b) => a + b, 0);
      rows.push([esc(hasHead ? vals[0] : F.colName(c)), filled.length, body.length - filled.length, uniq.size, dup, nums.length === filled.length && nums.length ? 'number' : nums.length ? 'mixed (' + nums.length + ' numbers)' : 'text',
        nums.length ? esc(String(Math.min(...nums))) + ' – ' + esc(String(Math.max(...nums))) : esc(filled.slice().sort()[0] || '') , nums.length ? (Math.round((sum / nums.length) * 1000) / 1000) : '']);
    }
    dlg('Data profile', '<p class="gx-muted">' + (g.r1 - g.r0 + 1) + ' rows × ' + (g.c1 - g.c0 + 1) + ' columns</p>' + (gx ? gx.table(['Column', 'Filled', 'Blank', 'Distinct', 'Repeats', 'Type', 'Range', 'Mean'], rows) : ''));
  });

  /* 2 clean */
  const clean = guard((s, g) => {
    const cells = Object.assign({}, s.cells); let n = 0;
    each(g, (r, c) => {
      const a = F.addr(r, c), v = cells[a]; if (typeof v !== 'string' || v[0] === '=') return;
      let x = v.replace(/[ ​ ]/g, ' ').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').replace(/\s+/g, ' ').trim();
      if (/^[$€£]?\s?-?[\d,]+(\.\d+)?%?$/.test(x) && x !== '' && /\d/.test(x) && /[,$€£]/.test(x)) x = String(num(x));
      if (x !== v) { cells[a] = x; n++; }
    });
    if (n) save({ cells }, 'Clean data');
    toast(n ? 'Cleaned ' + n + ' cell' + (n === 1 ? '' : 's') + ': spaces, hidden characters and numbers stored as text' : 'Nothing needed cleaning');
  });

  /* 3 duplicates */
  const dupes = guard((s, g) => {
    const key = (r) => { let k = []; for (let c = g.c0; c <= g.c1; c++) k.push(raw(s, r, c).trim().toLowerCase()); return k.join('\u0001'); };
    const seen = {}; for (let r = g.r0; r <= g.r1; r++) { const k = key(r); seen[k] = (seen[k] || 0) + 1; }
    const hasHead = g.r1 > g.r0 && isNaN(num(raw(s, g.r0, g.c0)));
    paint(s, g, (r) => !(hasHead && r === g.r0) && key(r).replace(/\u0001/g, '') !== '' && seen[key(r)] > 1, '#fde68a', 'Highlight duplicate rows');
  });

  /* 4 outliers */
  const outliers = guard((s, g) => {
    const bad = {};
    for (let c = g.c0; c <= g.c1; c++) {
      const pts = []; for (let r = g.r0; r <= g.r1; r++) { const n = num(raw(s, r, c)); if (!isNaN(n)) pts.push([r, n]); }
      if (pts.length < 6) continue;
      const v = pts.map((p) => p[1]).sort((a, b) => a - b), at = (p) => v[Math.min(v.length - 1, Math.floor(p * (v.length - 1)))];
      const q1 = at(0.25), q3 = at(0.75), iqr = q3 - q1; if (!iqr) continue;
      pts.forEach(([r, n]) => { if (n < q1 - 1.5 * iqr || n > q3 + 1.5 * iqr) bad[F.addr(r, c)] = 1; });
    }
    paint(s, g, (r, c) => bad[F.addr(r, c)], '#fecaca', 'Highlight outliers');
  });

  /* 5 explain formula */
  const FN = { SUM: 'adds up', AVERAGE: 'averages', COUNT: 'counts the numbers in', COUNTA: 'counts the filled cells in', MAX: 'finds the largest value in', MIN: 'finds the smallest value in', IF: 'chooses between two results depending on a test on', VLOOKUP: 'looks a value up in the first column of', XLOOKUP: 'looks a value up in', INDEX: 'picks a cell from', MATCH: 'finds the position of a value in', ROUND: 'rounds', SUMIF: 'adds only the matching cells of', COUNTIF: 'counts only the matching cells of', IFERROR: 'replaces errors from', TODAY: 'gives today’s date', NOW: 'gives the current date and time', CONCAT: 'joins text from', LEN: 'counts the characters in', MEDIAN: 'finds the middle value of', FILTER: 'keeps only the matching rows of', SORT: 'sorts', UNIQUE: 'removes repeats from' };
  const explain = () => {
    const s = sheet(); if (!s) return;
    const cur = q('.view-sheets td.cur'); if (!cur) return toast('Click a cell with a formula first');
    const a = F.addr(+cur.dataset.r, +cur.dataset.c), f = s.cells[a];
    if (typeof f !== 'string' || f[0] !== '=') return toast(a + ' does not hold a formula');
    const steps = [], refs = f.match(/(?:(?:'(?:[^']|'')+'|[\p{L}_][\p{L}\p{N}_.]*)!)?\$?[A-Z]{1,3}\$?\d+(:\$?[A-Z]{1,3}\$?\d+)?/gu) || [], fns = [...new Set((f.match(/[A-Z][A-Z0-9.]*(?=\()/g) || []))];
    const ev = F.evaluator(s.cells);
    fns.forEach((fn) => steps.push('<b>' + esc(fn) + '</b> ' + esc(FN[fn] || 'is a function used here')));
    const refRows = [...new Set(refs)].slice(0, 12).map((rf) => { const v = rf.includes(':') ? 'a range' : String(rf.includes('!') ? F.evaluator(Object.assign({}, s.cells, { ZZZ4999: '=' + rf }), s.id).get('ZZZ4999') : ev.get(rf.replace(/\$/g, ''))); return '<li><code>' + esc(rf) + '</code> → ' + esc(v) + '</li>'; });
    dlg('Explain ' + a, '<p><code>' + esc(f) + '</code></p><p>Result: <b>' + esc(String(ev.get(a))) + '</b></p>' + (steps.length ? '<p>In plain words: ' + steps.join(', then ') + (refs.length ? ' using ' + esc([...new Set(refs)].slice(0, 6).join(', ')) : '') + '.</p>' : '<p>This is arithmetic on ' + (refs.length ? esc(refs.join(', ')) : 'fixed numbers') + '.</p>') + (refRows.length ? '<p>Inputs right now:</p><ul>' + refRows.join('') + '</ul>' : ''));
  };

  /* 6 audit */
  const audit = guard((s) => {
    const ev = F.evaluator(s.cells), found = [];
    Object.keys(s.cells).forEach((a) => {
      const f = s.cells[a]; if (typeof f !== 'string' || f[0] !== '=') return;
      const v = ev.get(a); if (v && typeof v === 'object' && v.code) found.push([a, 'Shows ' + v.code, f]);
      const body = f.replace(/"[^"]*"/g, '').replace(/\$?[A-Z]{1,3}\$?\d+/g, ''); const k = (body.match(/(?<![A-Za-z.])\d+(\.\d+)?(?![A-Za-z(])/g) || []).filter((x) => !['0', '1', '2', '100'].includes(x));
      if (k.length) found.push([a, 'Hard-coded number ' + k[0] + ' inside a formula', f]);
      if (/\bVLOOKUP\(/.test(f) && !/,\s*(FALSE|0)\s*\)\s*$/.test(f)) found.push([a, 'VLOOKUP without an exact-match flag', f]);
    });
    dlg('Formula audit', found.length ? '<p>' + found.length + ' thing' + (found.length === 1 ? '' : 's') + ' worth a look.</p>' + (gx ? gx.table(['Cell', 'Issue', 'Formula'], found.slice(0, 100).map((x) => [esc(x[0]), esc(x[1]), '<code>' + esc(x[2]) + '</code>'])) : '') : '<p>No errors, hard-coded constants or loose lookups found in this sheet.</p>');
  });

  /* 7 snapshot and compare */
  const SNAP = (k) => 'gsd.beyond.snap.' + id() + k;
  const snap = guard((s) => { try { localStorage.setItem(SNAP(''), JSON.stringify({ t: Date.now(), cells: s.cells })); toast('Snapshot saved. Change the sheet, then choose Compare to snapshot.'); } catch (e) { toast('Could not save the snapshot: storage is full', { error: true }); } });
  const compare = guard((s) => {
    let o; try { o = JSON.parse(localStorage.getItem(SNAP(''))); } catch (e) { /* ignore */ }
    if (!o) return toast('Take a snapshot first');
    const keys = [...new Set(Object.keys(o.cells).concat(Object.keys(s.cells)))].filter((a) => String(o.cells[a] == null ? '' : o.cells[a]) !== String(s.cells[a] == null ? '' : s.cells[a]));
    dlg('Changes since ' + new Date(o.t).toLocaleString(), keys.length ? (gx ? gx.table(['Cell', 'Before', 'Now'], keys.slice(0, 200).map((a) => [esc(a), esc(o.cells[a] == null ? '(empty)' : o.cells[a]), esc(s.cells[a] == null ? '(empty)' : s.cells[a])])) : '') + (keys.length > 200 ? '<p class="gx-muted">First 200 of ' + keys.length + ' shown.</p>' : '') : '<p>No differences.</p>', [{ label: 'Restore snapshot', run: () => { save({ cells: o.cells }, 'Restore snapshot'); } }, { label: 'Close', primary: true }]);
  });

  /* 8 fill blanks */
  const fillDown = guard((s, g) => {
    const cells = Object.assign({}, s.cells); let n = 0;
    for (let c = g.c0; c <= g.c1; c++) { let last = ''; for (let r = g.r0; r <= g.r1; r++) { const a = F.addr(r, c), v = raw(s, r, c); if (v === '') { if (last !== '' && r > g.r0) { cells[a] = last; n++; } } else last = v; } }
    if (n) save({ cells }, 'Fill blanks'); toast(n ? 'Filled ' + n + ' blank cell' + (n === 1 ? '' : 's') : 'No blanks below filled cells');
  });

  /* 9 explode */
  const explode = guard((s, g) => {
    const col = g.c0, sep = /[;,\n|]/, maxC = Math.max(g.c1, used(s).c1), keep = {}, tail = [];
    Object.keys(s.cells).forEach((a) => { const p = F.parseAddr(a); if (!p) return; if (p.r < g.r0) keep[a] = s.cells[a]; else if (p.r > g.r1) tail.push([a, p]); });
    let w = g.r0, out = 0;
    for (let r = g.r0; r <= g.r1; r++) {
      const parts = raw(s, r, col).split(sep).map((x) => x.trim()).filter(Boolean);
      (parts.length ? parts : ['']).forEach((part) => { for (let c = 0; c <= maxC; c++) { const v = c === col ? part : raw(s, r, c); if (v !== '') keep[F.addr(w, c)] = v; } w++; out++; });
    }
    if (out === g.r1 - g.r0 + 1) return toast('Nothing to split in column ' + F.colName(col) + ' (separators: , ; | or new line)');
    const delta = w - 1 - g.r1;
    tail.forEach(([a, p]) => { keep[F.addr(p.r + delta, p.c)] = s.cells[a]; });
    if (w + tail.length > s.rows && w > s.rows) return toast('There is no room for the extra rows. Add rows first.', { error: true });
    save({ cells: keep }, 'Explode cells to rows'); toast('Column ' + F.colName(col) + ' split into ' + out + ' rows');
  });

  /* 10 sample */
  const sample = guard((s, g) => {
    const hasHead = g.r1 > g.r0 && isNaN(num(raw(s, g.r0, g.c0))), first = hasHead ? g.r0 + 1 : g.r0, n = Math.max(1, Math.round((g.r1 - first + 1) * 0.1));
    const rows = []; for (let r = first; r <= g.r1; r++) rows.push(r);
    for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
    const pick = new Set(rows.slice(0, n)); paint(s, g, (r) => pick.has(r), '#bbf7d0', 'Random sample');
    toast(n + ' random row' + (n === 1 ? '' : 's') + ' highlighted (10% of the rows)');
  });

  /* 11 rank */
  const rank = guard((s, g) => {
    const c = g.c0, out = g.c1 + 1, cells = Object.assign({}, s.cells), hasHead = g.r1 > g.r0 && isNaN(num(raw(s, g.r0, c))), a = F.addr(hasHead ? g.r0 + 1 : g.r0, c), b = F.addr(g.r1, c);
    if (out >= s.cols || !colFree(s, g, out)) return toast('The column to the right must be empty. Insert a column first.', { error: true });
    if (hasHead) cells[F.addr(g.r0, out)] = 'Rank of ' + raw(s, g.r0, c);
    for (let r = hasHead ? g.r0 + 1 : g.r0; r <= g.r1; r++) if (!isNaN(num(raw(s, r, c)))) cells[F.addr(r, out)] = '=RANK(' + F.addr(r, c) + ',$' + a.replace(/(\d+)/, '$$$1') + ':$' + b.replace(/(\d+)/, '$$$1') + ')';
    save({ cells }, 'Rank column'); toast('Rank formulas added in column ' + F.colName(out));
  });

  /* 12 sparkline */
  const spark = guard((s, g) => {
    const bars = '▁▂▃▄▅▆▇█', cells = Object.assign({}, s.cells), out = g.c1 + 1; let n = 0;
    if (out >= s.cols || !colFree(s, g, out)) return toast('The column to the right must be empty. Insert a column first.', { error: true });
    for (let r = g.r0; r <= g.r1; r++) { const v = []; for (let c = g.c0; c <= g.c1; c++) { const x = num(raw(s, r, c)); if (!isNaN(x)) v.push(x); } if (v.length < 2) continue; const lo = Math.min(...v), hi = Math.max(...v); cells[F.addr(r, out)] = v.map((x) => bars[hi === lo ? 3 : Math.round(((x - lo) / (hi - lo)) * 7)]).join(''); n++; }
    if (n) save({ cells }, 'Text sparklines'); toast(n ? n + ' sparkline' + (n === 1 ? '' : 's') + ' written to column ' + F.colName(out) + ' (static text; rerun after the numbers change)' : 'Select rows of numbers first');
  });

  /* 13 mask */
  const mask = guard((s, g) => {
    const cells = Object.assign({}, s.cells); let n = 0;
    each(g, (r, c) => {
      const a = F.addr(r, c), v = cells[a]; if (typeof v !== 'string' || v[0] === '=') return; let x = v;
      x = x.replace(/([\w.+-])[\w.+-]*@([\w-]+\.[\w.-]+)/g, '$1•••@$2').replace(/\b(?:\d[ -]?){12,15}(\d{4})\b/g, '•••• •••• •••• $1').replace(/\b\d{3}-\d{2}-(\d{4})\b/g, '•••-••-$1').replace(/(\+?\d[\d ()-]{6,}\d)(\d{2})\b/g, (mm, a1, b1) => a1.replace(/\d/g, '•') + b1);
      if (x !== v) { cells[a] = x; n++; }
    });
    if (n) save({ cells }, 'Mask sensitive data'); toast(n ? 'Masked ' + n + ' cell' + (n === 1 ? '' : 's') + ' (emails, card, ID and phone numbers). Use Undo to restore.' : 'No emails, card, ID or phone numbers found');
  });

  /* 14 copy as */
  const copyAs = (kind) => guard((s, g) => {
    const rows = []; for (let r = g.r0; r <= g.r1; r++) { const row = []; for (let c = g.c0; c <= g.c1; c++) row.push(raw(s, r, c)); rows.push(row); }
    const head = rows[0].map((h, i) => h || F.colName(g.c0 + i)), body = rows.slice(1);
    let t;
    if (kind === 'md') t = '| ' + head.join(' | ') + ' |\n|' + head.map(() => ' --- ').join('|') + '|\n' + body.map((r) => '| ' + r.map((x) => x.replace(/\|/g, '\\|')).join(' | ') + ' |').join('\n');
    else if (kind === 'json') t = JSON.stringify(body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] !== '' && !isNaN(num(r[i])) && !/[,$%]/.test(r[i]) ? num(r[i]) : r[i]]))), null, 2);
    else { const id2 = (x) => '"' + x.replace(/"/g, '""') + '"', lit = (x) => (x === '' ? 'NULL' : !isNaN(num(x)) && !/[,$%]/.test(x) ? x : "'" + x.replace(/'/g, "''") + "'"); t = body.map((r) => 'INSERT INTO "sheet" (' + head.map(id2).join(', ') + ') VALUES (' + r.map(lit).join(', ') + ');').join('\n'); }
    clip(t); toast('Copied ' + body.length + ' rows as ' + (kind === 'md' ? 'a Markdown table' : kind === 'json' ? 'JSON' : 'SQL INSERT statements'));
  });

  /* 15 dates */
  const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const iso = (v) => {
    let m1, d;
    if ((m1 = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(v))) { let [, a, b, y] = m1; y = +y < 100 ? 2000 + +y : +y; d = +a > 12 ? [y, +b, +a] : [y, +a, +b]; }
    else if ((m1 = /^(\d{1,2})[ -]([A-Za-z]{3})[a-z]*[ ,-]+(\d{4})$/.exec(v))) d = [+m1[3], MON.indexOf(m1[2].toLowerCase()) + 1, +m1[1]];
    else if ((m1 = /^([A-Za-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})$/.exec(v))) d = [+m1[3], MON.indexOf(m1[1].toLowerCase()) + 1, +m1[2]];
    else return null;
    if (!d[1] || d[1] > 12 || d[2] < 1 || d[2] > 31) return null;
    return d[0] + '-' + String(d[1]).padStart(2, '0') + '-' + String(d[2]).padStart(2, '0');
  };
  const dates = guard((s, g) => {
    const cells = Object.assign({}, s.cells); let n = 0;
    each(g, (r, c) => { const a = F.addr(r, c), v = cells[a]; if (typeof v !== 'string' || v[0] === '=') return; const x = iso(v.trim()); if (x && x !== v) { cells[a] = x; n++; } });
    if (n) save({ cells }, 'Normalise dates'); toast(n ? n + ' date' + (n === 1 ? '' : 's') + ' changed to YYYY-MM-DD (US order assumed for 03/04/2026)' : 'No dates in other formats found');
  });

  const ITEMS = [
    ['Data profile', profile], ['Explain formula', explain], ['Formula audit', audit], ['Clean data', clean], ['Normalise dates', dates], ['Fill blanks down', fillDown],
    ['Highlight duplicates', dupes], ['Find outliers', outliers], ['Random sample 10%', sample], ['Explode cells to rows', explode], ['Rank column', rank], ['Text sparklines', spark],
    ['Mask sensitive data', mask], ['Copy as Markdown', copyAs('md')], ['Copy as JSON', copyAs('json')], ['Copy as SQL', copyAs('sql')], ['Take snapshot', snap], ['Compare to snapshot', compare]
  ];
  RB.defs.sheets.tabs.push({
    id: 'beyond', label: 'Beyond Excel', groups: () => [
      grp('Understand', L('Data profile', '▤', profile, { title: 'Counts, blanks, distinct values, types and range for each column' }), L('Explain formula', '?', explain, { title: 'Plain-English description of the formula in the current cell' }), L('Formula audit', '✓', audit, { title: 'Errors, hard-coded numbers and loose lookups' })),
      grp('Tidy', L('Clean data', '✦', clean, { title: 'Trim spaces, remove hidden characters, turn text into numbers' }), L('Normalise dates', '▦', dates, { title: 'Turn mixed date formats into YYYY-MM-DD' }), L('Fill blanks', '↓', fillDown, { title: 'Fill empty cells with the value above' })),
      grp('Find', L('Duplicates', '≡', dupes, { title: 'Highlight repeated rows' }), L('Outliers', '◍', outliers, { title: 'Highlight values far outside the normal range' }), L('Random sample', '⚄', sample, { title: 'Highlight 10% of rows at random' })),
      grp('Reshape', L('Explode to rows', '⇊', explode, { title: 'Split a list in a cell into one row per item' }), L('Rank column', '#', rank, { title: 'Add RANK formulas next to the first selected column' }), L('Sparklines', '▁▃▇', spark, { title: 'Write a tiny text chart for each row of numbers' })),
      grp('Share', L('Mask data', '•••', mask, { title: 'Hide emails, card, ID and phone numbers' }), m('Copy as', '⧉', () => [{ label: 'Markdown table', run: copyAs('md') }, { label: 'JSON', run: copyAs('json') }, { label: 'SQL INSERT', run: copyAs('sql') }], { lg: true, ico: '⧉' })),
      grp('Track changes', L('Take snapshot', '◉', snap, { title: 'Remember the sheet as it is now' }), L('Compare', '⇄', compare, { title: 'List what changed since the snapshot' }))
    ]
  });
  ITEMS.forEach(([title, run]) => { try { if (gx) gx.cmd({ title: 'Sheets: ' + title, icon: 'table', group: 'Sheets', run }); } catch (e) { /* ignore */ } });
  K.beyondSheets = { profile, clean, dupes, outliers, explain, audit, snap, compare, fillDown, explode, sample, rank, spark, mask, copyAs, dates, iso };
})();

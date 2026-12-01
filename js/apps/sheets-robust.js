/* Sheets robust pass: six more data commands in the command palette (Ctrl K).
   They work on the open worksheet tab, through the same editing helpers as Sheets Plus, so each one is a single undo step. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, F = K.formula, EP = K.edPlus;
  if (!EP || !EP.apps || !EP.apps.sheets || !F) return;
  const ad = (r, c) => F.addr(r, c);
  const ctx = () => EP.apps.sheets.ctx();
  const onSheet = () => K.shell.route && K.shell.route.app === 'sheets' && K.db.get('sheets', K.shell.route.id);
  const isNum = (v) => typeof v === 'number' && isFinite(v);
  const colOf = (t) => { const c = F.colIndex(String(t || '').trim().toUpperCase()); return Number.isInteger(c) && c >= 0 ? c : -1; };
  const R = (K.sheetsRobust = {});

  /* first data row of a block: skip a text header row */
  const dataStart = (x, g, c) => { const v = x.ev().get(ad(g.r0, c)); return g.r1 > g.r0 && typeof v === 'string' && v !== '' ? g.r0 + 1 : g.r0; };

  R.removeBlankRows = (x, c) => {
    const g = x.used(), s = x.s(), ev = x.ev(); const keep = [];
    const r0 = dataStart(x, g, c);
    for (let r = r0; r <= g.r1; r++) { const v = ev.get(ad(r, c)); keep.push({ r, blank: v == null || v === '' }); }
    const dead = keep.filter((k) => k.blank).map((k) => k.r);
    if (!dead.length) return 0;
    const deadSet = new Set(dead), cells = {}, fmt = {};
    const map = (r) => r - dead.filter((d) => d < r).length;
    Object.keys(s.cells).forEach((a) => { const p = F.parseAddr(a); if (!p || deadSet.has(p.r)) return; cells[ad(map(p.r), p.c)] = s.cells[a]; });
    Object.keys(s.fmt || {}).forEach((a) => { const p = F.parseAddr(a); if (!p || deadSet.has(p.r)) return; fmt[ad(map(p.r), p.c)] = s.fmt[a]; });
    K.db.update('sheets', s.id, { cells, fmt }, { label: 'Remove blank rows' });
    return dead.length;
  };
  R.totalsRow = (x, g) => {
    const ev = x.ev(), ch = {}, fc = {}; let n = 0; const row = g.r1 + 1;
    for (let c = g.c0; c <= g.c1; c++) {
      const r0 = dataStart(x, g, c); let any = false;
      for (let r = r0; r <= g.r1; r++) if (isNum(ev.get(ad(r, c)))) { any = true; break; }
      if (!any) continue;
      ch[ad(row, c)] = '=SUM(' + ad(r0, c) + ':' + ad(g.r1, c) + ')'; fc[ad(row, c)] = Object.assign({}, x.s().fmt[ad(r0, c)] || {}, { b: true }); n++;
    }
    if (!n) return 0;
    if (g.c0 > 0 || g.c1 >= 0) { const lab = ad(row, Math.max(0, g.c0 - 1)); if (g.c0 > 0 && x.s().cells[lab] === undefined) { ch[lab] = 'Total'; fc[lab] = { b: true }; } }
    x.apply('Add totals row', ch, fc);
    return n;
  };
  R.roundValues = (x, g, dec) => {
    const ch = {}; let n = 0, f = Math.pow(10, dec);
    x.each(g, (r, c, a, raw, v) => { if (typeof raw === 'string' && raw[0] === '=') return; const t = String(raw).trim(); if (t === '' || !isFinite(t)) return; const o = Math.round(parseFloat(t) * f) / f; if (String(o) !== t) { ch[a] = String(o); n++; } });
    if (n) x.apply('Round values', ch);
    return n;
  };
  R.joinColumns = (x, cols, sep) => {
    const g = x.used(), ev = x.ev(), out = g.c1 + 1, ch = {}; const r0 = dataStart(x, g, cols[0]);
    const hdr = r0 > g.r0;
    if (hdr) ch[ad(g.r0, out)] = cols.map((c) => String(ev.get(ad(g.r0, c)) ?? '')).join(sep || ' ');
    let n = 0;
    for (let r = r0; r <= g.r1; r++) { const parts = cols.map((c) => { const v = ev.get(ad(r, c)); return v == null ? '' : String(F.format(v)); }).filter(Boolean); if (parts.length) { ch[ad(r, out)] = parts.join(sep); n++; } }
    if (n) x.apply('Join columns', ch);
    return n;
  };
  R.percentOfTotal = (x, c) => {
    const g = x.used(), ev = x.ev(), r0 = dataStart(x, g, c), out = g.c1 + 1, ch = {}, fc = {}; let any = false;
    const rng = '$' + F.colName(c) + '$' + (r0 + 1) + ':$' + F.colName(c) + '$' + (g.r1 + 1);
    if (r0 > g.r0) ch[ad(g.r0, out)] = 'Share of ' + String(ev.get(ad(g.r0, c)));
    for (let r = r0; r <= g.r1; r++) if (isNum(ev.get(ad(r, c)))) { any = true; ch[ad(r, out)] = '=' + ad(r, c) + '/SUM(' + rng + ')'; fc[ad(r, out)] = { nf: 'pct' }; }
    if (!any) return 0;
    x.apply('Percent of total', ch, fc);
    return Object.keys(ch).length;
  };
  R.runningTotal = (x, c) => {
    const g = x.used(), ev = x.ev(), r0 = dataStart(x, g, c), out = g.c1 + 1, ch = {}, fc = {}; let n = 0;
    if (r0 > g.r0) ch[ad(g.r0, out)] = 'Running total of ' + String(ev.get(ad(g.r0, c)));
    for (let r = r0; r <= g.r1; r++) if (isNum(ev.get(ad(r, c)))) { ch[ad(r, out)] = '=SUM(' + '$' + F.colName(c) + '$' + (r0 + 1) + ':' + ad(r, c) + ')'; n++; }
    if (n) x.apply('Running total', ch, fc);
    return n;
  };

  const need = () => { if (!onSheet()) { UI.toast('Open a sheet first'); return null; } const x = ctx(); if (!Object.keys(x.s().cells).length) { UI.toast('This sheet has no data yet'); return null; } return x; };
  const askCol = async (title, label) => { const v = await UI.form({ title, ok: 'Apply', fields: [{ name: 'c', label, value: 'A' }] }); if (!v) return -1; const c = colOf(v.c); if (c < 0) { UI.toast('Use a column letter such as B', { error: true }); return -1; } return c; };
  const cmd = (title, run) => K.cmd({ title, group: 'Sheets', icon: 'table', when: onSheet, run });
  cmd('Sheets: remove rows where a column is blank…', async () => { const x = need(); if (!x) return; const c = await askCol('Remove blank rows', 'Column that must not be blank'); if (c < 0) return; const n = R.removeBlankRows(x, c); UI.toast(n ? 'Removed ' + n + ' row' + (n === 1 ? '' : 's') : 'No blank rows in that column', n ? { action: { label: 'Undo', run: K.shell.undo } } : undefined); });
  cmd('Sheets: add a totals row for the numeric columns', () => { const x = need(); if (!x) return; const n = R.totalsRow(x, x.target()); UI.toast(n ? 'Totals added for ' + n + ' column' + (n === 1 ? '' : 's') : 'No numeric columns found'); });
  cmd('Sheets: round numbers to a number of decimals…', async () => { const x = need(); if (!x) return; const v = await UI.form({ title: 'Round numbers', ok: 'Round', fields: [{ name: 'd', label: 'Decimal places', type: 'number', value: 2 }] }); if (!v) return; const n = R.roundValues(x, x.target(), U.clamp(Math.round(+v.d || 0), 0, 10)); UI.toast(n ? 'Rounded ' + n + ' cell' + (n === 1 ? '' : 's') : 'Nothing to round (formulas are left alone)'); });
  cmd('Sheets: join columns into a new column…', async () => { const x = need(); if (!x) return; const v = await UI.form({ title: 'Join columns', ok: 'Join', fields: [{ name: 'c', label: 'Columns, e.g. A,B,C', value: 'A,B' }, { name: 's', label: 'Separator', value: ' ' }] }); if (!v) return; const cols = String(v.c).split(/[,\s]+/).map(colOf).filter((c) => c >= 0); if (cols.length < 2) return UI.toast('Name at least two columns', { error: true }); const n = R.joinColumns(x, cols, v.s); UI.toast(n ? 'Joined ' + n + ' rows into column ' + F.colName(x.used().c1) : 'Nothing to join'); });
  cmd('Sheets: add a percent-of-total column…', async () => { const x = need(); if (!x) return; const c = await askCol('Percent of total', 'Column of numbers'); if (c < 0) return; const n = R.percentOfTotal(x, c); UI.toast(n ? 'Added a share column' : 'That column has no numbers', { error: !n }); });
  cmd('Sheets: add a running-total column…', async () => { const x = need(); if (!x) return; const c = await askCol('Running total', 'Column of numbers'); if (c < 0) return; const n = R.runningTotal(x, c); UI.toast(n ? 'Added a running total' : 'That column has no numbers', { error: !n }); });
})();

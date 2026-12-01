// QA pass 13: pivot tables in the Sheets editor (engine, builder dialog, writing to a sheet, refresh, drill-down)
const path = require('path');
const APP_URL = process.env.APP_URL || 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const { chromium } = require('playwright');
const ok = (n, c, extra = '') => console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''));
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('dialog', (d) => { errs.push('dialog: ' + d.message()); d.dismiss(); });
  await page.goto(APP_URL); await page.waitForTimeout(1500);

  ok('pivot: the engine is loaded', await page.evaluate(() => !!(K.pivot && K.pivot.compute && K.pivot.open && K.pivot.refresh)));

  /* ----- engine ----- */
  const E = (def, tblOverride) => page.evaluate(([def, t]) => {
    const tbl = t || { headers: ['Region', 'Product', 'Qty', 'Price', 'Date'], rows: [
      ['East', 'A', 10, 2, '2026-01-05'], ['East', 'B', 5, 4, '2026-02-10'], ['West', 'A', 7, 2, '2026-01-20'], ['West', 'A', 3, 2, '2026-04-01'],
      ['West', 'B', 8, 4, '2026-05-09'], ['North', 'B', '', 4, '2026-05-10'], ['East', 'A', 2, 2, '2027-01-01']] };
    const r = K.pivot.compute(tbl, def);
    return { m: r.matrix.map((row) => row.map((c) => c.v)), warn: r.warn, records: r.records };
  }, [def, tblOverride || null]);
  let r = await E({ rows: [{ f: 'Region' }], vals: [{ f: 'Qty', agg: 'sum' }] });
  ok('pivot: sum by one row field with a grand total', JSON.stringify(r.m) === JSON.stringify([['Region', 'Sum of Qty'], ['East', 17], ['North', 0], ['West', 18], ['Grand Total', 35]]), JSON.stringify(r.m));
  r = await E({ rows: [{ f: 'Region' }], cols: [{ f: 'Product' }], vals: [{ f: 'Qty', agg: 'sum' }] });
  ok('pivot: cross-tab with row and column totals', JSON.stringify(r.m[1]) === JSON.stringify(['East', 12, 5, 17]) && JSON.stringify(r.m[4]) === JSON.stringify(['Grand Total', 22, 13, 35]), JSON.stringify(r.m));
  r = await E({ rows: [{ f: 'Region' }, { f: 'Product' }], vals: [{ f: 'Qty', agg: 'sum' }, { f: 'Qty', agg: 'count', label: 'n' }] });
  ok('pivot: two row fields give subtotals and two values give two columns', r.m[0].length === 4 && r.m.some((x) => x[0] === 'East Total' && x[2] === 17 && x[3] === 3) && r.m[r.m.length - 1][2] === 35, JSON.stringify(r.m));
  r = await E({ rows: [{ f: 'Region' }, { f: 'Product' }], vals: [{ f: 'Qty', agg: 'sum' }], totals: { rows: true, cols: true, sub: false } });
  ok('pivot: subtotals can be turned off', !r.m.some((x) => /Total$/.test(String(x[0])) && x[0] !== 'Grand Total'), JSON.stringify(r.m));
  r = await E({ rows: [{ f: 'Date', group: 'year' }], vals: [{ f: 'Qty', agg: 'sum', show: 'pctGrand' }] });
  ok('pivot: date grouping by year and % of grand total', r.m[1][0] === '2026' && Math.abs(r.m[1][1] - 33 / 35) < 1e-9 && r.m[3][1] === 1, JSON.stringify(r.m));
  r = await E({ rows: [{ f: 'Region' }], cols: [{ f: 'Date', group: 'quarter' }], vals: [{ f: 'Qty', agg: 'sum' }] });
  ok('pivot: quarter columns come out in time order', JSON.stringify(r.m[0]) === JSON.stringify(['Sum of Qty by Date (quarter)', '2026 Q1', '2026 Q2', '2027 Q1', 'Total']), JSON.stringify(r.m[0]));
  r = await E({ rows: [{ f: 'Region', sort: 'val', sv: 0, sdir: 'desc' }], vals: [{ f: 'Qty', agg: 'sum' }] });
  ok('pivot: sort rows by value, largest first', r.m[1][0] === 'West' && r.m[2][0] === 'East', JSON.stringify(r.m));
  r = await E({ rows: [{ f: 'Region' }], vals: [{ f: 'Rev', agg: 'sum' }], calc: [{ name: 'Rev', expr: '[Qty]*[Price]' }], filters: [{ f: 'Product', hide: ['B'] }] });
  ok('pivot: a calculated field and a filter work together', JSON.stringify(r.m) === JSON.stringify([['Region', 'Sum of Rev'], ['East', 24], ['West', 20], ['Grand Total', 44]]), JSON.stringify(r.m));
  r = await E({ rows: [{ f: 'Region' }], vals: [{ f: 'Qty', agg: 'sum' }], topN: { n: 1, v: 0, dir: 'top' } });
  ok('pivot: top 1 keeps one row and the total follows it', JSON.stringify(r.m) === JSON.stringify([['Region', 'Sum of Qty'], ['West', 18], ['Grand Total', 18]]), JSON.stringify(r.m));
  r = await E({ rows: [{ f: 'Qty', group: 'bin:5' }], vals: [{ f: '(count of records)', rec: true, agg: 'count' }] });
  ok('pivot: numbers can be grouped into bins', r.m[1][0] === '0–5' && r.m[1][1] === 2 && r.m[4][0] === '(blank)', JSON.stringify(r.m));
  r = await E({ vals: [{ f: 'Qty', agg: 'avg' }, { f: 'Qty', agg: 'median' }, { f: 'Qty', agg: 'distinct' }] });
  ok('pivot: average, median and distinct count with no row or column fields', r.m[1][1] === 5.8333333333 && r.m[1][2] === 6 && r.m[1][3] === 6, JSON.stringify(r.m));
  r = await E({ rows: [{ f: 'Region' }, { f: 'Product' }], vals: [{ f: 'Qty', agg: 'sum' }], layout: { compact: true } });
  ok('pivot: compact layout uses one label column', r.m[0].length === 2 && r.m[1][0] === 'East' && /B$/.test(r.m[3][0]), JSON.stringify(r.m));
  r = await E({ rows: [{ f: 'Nope' }], vals: [{ f: 'Qty' }] });
  ok('pivot: a missing field is reported, not thrown', r.warn.length === 1, JSON.stringify(r.warn));
  const bad = await page.evaluate(() => { try { K.pivot.parseExpr('1+'); return 'no error'; } catch (e) { return e.message; } });
  ok('pivot: a broken calculated-field formula gives a clear message', /too early/.test(bad), bad);
  const inj = await E({ rows: [{ f: 'Name' }], vals: [{ f: 'N', agg: 'sum' }] }, { headers: ['Name', 'N'], rows: [['=1+1', 1]] });
  ok('pivot: text that looks like a formula stays a text label in the pivot', inj.m[1][0] === '=1+1', JSON.stringify(inj.m));

  /* ----- sheet integration ----- */
  const setup = await page.evaluate(() => {
    const rows = [['Region', 'Product', 'Qty', 'Price', 'Date'], ['East', 'A', 10, 2, '2026-01-05'], ['East', 'B', 5, 4, '2026-02-10'], ['West', 'A', 7, 2, '2026-01-20'], ['West', 'A', 3, 2, '2026-04-01'], ['West', 'B', 8, 4, '2026-05-09'], ['North', 'B', '', 4, '2026-05-10']];
    const cells = {}; rows.forEach((r, i) => r.forEach((v, j) => { if (v !== '') cells[K.formula.addr(i, j)] = String(v); }));
    const s = K.db.create('sheets', { title: 'Pivot source', cells, fmt: {}, colW: {}, rows: 100, cols: 12 });
    return s.id;
  });
  await page.evaluate((id) => { location.hash = '#/sheets/' + id; }, setup);
  await page.waitForTimeout(900);
  ok('pivot: the Sheets toolbar has a pivot button', await page.evaluate(() => !!document.querySelector('[data-pivot]')));
  await page.click('[data-pivot]'); await page.waitForTimeout(200);
  const items = await page.evaluate(() => Array.from(document.querySelectorAll('#overlay-root button, #overlay-root [role=menuitem], #overlay-root .menu-item, .menu button, .menu [role=menuitem], .menu .menu-item, .menu > *')).map((x) => x.textContent.trim()));
  ok('pivot: the menu offers a new pivot and a quick pivot', items.some((t) => /New pivot table/.test(t)) && items.some((t) => /Quick pivot/.test(t)), items.join(' | '));
  await page.evaluate(() => { const b = Array.from(document.querySelectorAll('#overlay-root button, #overlay-root [role=menuitem], #overlay-root .menu-item, .menu button, .menu [role=menuitem], .menu .menu-item, .menu > *')).find((x) => /New pivot table/.test(x.textContent)); b.click(); });
  await page.waitForSelector('.pv-b', { timeout: 3000 });
  const dlg = await page.evaluate(() => ({ rows: document.querySelectorAll('.pv-prev tr').length, zones: Array.from(document.querySelectorAll('.pv-zone .nm')).map((x) => x.textContent) }));
  ok('pivot: the builder opens with a suggested pivot and a live preview', dlg.rows >= 3 && dlg.zones.length >= 2, JSON.stringify(dlg));
  await page.evaluate(() => { const s = document.querySelectorAll('.pv-b select[data-add]')[1]; s.value = 'Product'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  const hdr = await page.evaluate(() => Array.from(document.querySelectorAll('.pv-prev tr:first-child th')).map((x) => x.textContent));
  ok('pivot: adding a column field updates the preview', hdr.length === 4 && hdr[1] === 'A', JSON.stringify(hdr));
  await page.evaluate(() => { Array.from(document.querySelectorAll('.modal-foot button')).find((b) => /Create pivot/.test(b.textContent)).click(); });
  await page.waitForTimeout(600);
  const made = await page.evaluate((src) => {
    const all = K.db.all('sheets'), n = all.find((s) => s.id !== src && (s.pivots || []).length);
    return n ? { id: n.id, a1: n.cells.A1, b2: n.cells.B2, last: n.cells.A5, p: n.pivots[0], hash: location.hash, bold: n.fmt.A1 && n.fmt.A1.b } : null;
  }, setup);
  ok('pivot: Create writes a new sheet with the pivot and its definition', !!made && made.a1 && made.p.src.sheet === setup && made.p.rect.r1 >= 3 && made.last === 'Grand Total' && made.bold === true, JSON.stringify(made));
  ok('pivot: the app moves to the new sheet', !!made && made.hash === '#/sheets/' + made.id, made && made.hash);

  const ref = await page.evaluate(([src, id]) => {
    const s = K.db.get('sheets', src); const cells = Object.assign({}, s.cells); cells.C2 = '100'; K.db.update('sheets', src, { cells });
    const stale = K.pivot.refreshAll(id, true);
    const n = K.db.get('sheets', id);
    const again = K.pivot.refreshAll(id, true);
    return { stale, again, b2: n.cells.B2, sig: n.pivots[0].sig };
  }, [setup, made.id]);
  ok('pivot: changed source data is detected and the pivot refreshes', ref.stale === 1 && ref.again === 0 && Number(ref.b2) === 100, JSON.stringify(ref));
  const dr = await page.evaluate(([id]) => { const n = K.db.get('sheets', id), p = n.pivots[0]; const d = K.pivot.drill(id, p, p.rect.r0 + 1, p.rect.c0 + 1); return d && { n: d.rows.length, h: d.headers.length }; }, [made.id]);
  ok('pivot: drill-down returns the source records behind a cell', !!dr && dr.n === 1 && dr.h === 5, JSON.stringify(dr));
  const inplace = await page.evaluate(async ([src]) => {
    const s = K.db.get('sheets', src);
    const def = K.pivot.suggest(K.pivot.readSource(s, '', true)); def.id = 'pv-inplace'; def.name = 'Here';
    const b = K.pivot.build(Object.assign(def, { src: { sheet: src, range: 'A1:E7', grow: true }, dest: { sheet: src, addr: 'G1' } }));
    const w = K.pivot.write(src, b.def, b.res, { r: 0, c: 6 }, 'test');
    const after = K.db.get('sheets', src);
    let over = null; try { K.pivot.refresh(src, 'pv-inplace', true); } catch (e) { over = e.message; }
    const moved = Object.assign({}, after.pivots[0], { dest: { sheet: src, addr: 'B3' } });
    K.db.update('sheets', src, { pivots: [moved] });
    let overlap = null; try { K.pivot.refresh(src, 'pv-inplace', true); } catch (e) { overlap = e.message; }
    return { g1: after.cells.G1, rect: w.rect, noerr: over === null, overlap };
  }, [setup]);
  ok('pivot: a pivot can sit on the same sheet beside its data', inplace.g1 === 'Region' && inplace.rect.c0 === 6 && inplace.noerr, JSON.stringify(inplace));
  ok('pivot: refusing to cover its own source data', /overlap/.test(inplace.overlap || ''), inplace.overlap);
  const gone = await page.evaluate(([src]) => { K.pivot.remove(src, 'pv-inplace', true); const s = K.db.get('sheets', src); return { g1: s.cells.G1 === undefined, p: (s.pivots || []).length, a1: s.cells.A1 }; }, [setup]);
  ok('pivot: deleting a pivot clears only its own cells', gone.g1 && gone.p === 0 && gone.a1 === 'Region', JSON.stringify(gone));
  const quick = await page.evaluate((src) => { const s = K.db.get('sheets', src), t = K.pivot.readSource(s, '', true), d = K.pivot.suggest(t); return { rows: d.rows.map((x) => x.f), vals: d.vals.map((x) => x.f) }; }, setup);
  ok('pivot: the automatic pivot picks a category and a number', quick.rows[0] === 'Region' && quick.vals[0] === 'Qty', JSON.stringify(quick));

  ok('pivot: no page errors', errs.length === 0, errs.join(' | '));
  await browser.close();
})();

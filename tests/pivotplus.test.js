// QA pass 15: Pivot Plus (engine extensions and the tool catalogue)
const path = require('path');
const APP_URL = process.env.APP_URL || 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const { chromium } = require('playwright');
const ok = (n, c, extra = '') => console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''));
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(APP_URL); await page.waitForTimeout(1500);
  const info = await page.evaluate(() => ({ t: K.pivot.TOOLS && K.pivot.TOOLS.length, c: K.pivot.counts && K.pivot.counts() }));
  ok('pivot plus: catalogue loaded with 1,000+ entries', info.t >= 1000, JSON.stringify(info.c));
  const run = await page.evaluate(async () => {
    const P = K.pivot, tbl = { headers: ['Region', 'Product', 'Qty', 'Price', 'Date'], rows: [['East', 'A', 10, 2, '2026-01-05'], ['East', 'B', 5, 4, '2026-02-10'], ['West', 'A', 7, 2, '2026-01-20'], ['West', 'B', 8, 4, '2026-05-09'], ['North', 'B', 3, 4, '2026-05-10']] };
    const base = () => P.normalize({ name: 'T', rows: [{ f: 'Region', sort: 'asc' }], cols: [{ f: 'Product', sort: 'asc' }], vals: [{ f: 'Qty', agg: 'sum', show: 'none' }], src: { sheet: 'x', range: '' }, dest: { sheet: 'x', addr: 'A1' } });
    const fake = (f) => (f.type === 'select' ? (typeof f.options[0] === 'object' ? f.options[0].value : f.options[0]) : f.type === 'checkbox' ? f.value : f.type === 'number' ? (f.value === '' ? 1 : f.value) : f.value || (f.name === 'f' || f.name === 'src' ? 'Qty' : '1'));
    let bad = 0; const fails = [];
    for (const t of P.TOOLS) {
      const d = base(); const a = { sheetId: 'x', tbl: () => tbl, fields: (k) => (k === 'number' ? ['Qty', 'Price'] : k === 'date' ? ['Date'] : ['Region', 'Product', 'Qty', 'Price', 'Date']), sourceFields: () => tbl.headers, kindOf: (f) => ({ Qty: 'number', Price: 'number', Date: 'date' }[f] || 'text'), labelsOf: () => ['East', 'West'], ask: async (_, fl) => Object.fromEntries(fl.map((f) => [f.name, fake(f)])), compute: () => ({ res: P.compute(tbl, d), tbl }), sourceSheet: () => 'x', sourceRange: () => '' };
      if (t.noTarget || t.view) continue;
      try { await t.run(d, a); P.compute(tbl, P.normalize(JSON.parse(JSON.stringify(d)))); } catch (e) { bad++; fails.push(t.label + ': ' + e.message); }
    }
    return { bad, fails: fails.slice(0, 5) };
  });
  ok('pivot plus: every editing tool changes a definition that still computes', run.bad === 0, JSON.stringify(run.fails));
  ok('pivot plus: no page errors', errs.length === 0, errs.join('; '));
  await browser.close();
})();

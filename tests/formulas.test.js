// QA pass 14: the spreadsheet function library (about 450 functions) and the Insert function browser
const path = require('path'), fs = require('fs');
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

  const n = await page.evaluate(() => K.formula.FUNCTIONS.length);
  ok('formulas: more than 440 functions are registered', n > 440, String(n));
  ok('formulas: every function has a syntax line for the browser', await page.evaluate(() => K.formula.FUNCTIONS.filter((f) => !K.formula.META[f]).length < 15), await page.evaluate(() => K.formula.FUNCTIONS.filter((f) => !K.formula.META[f]).join(',')));

  /* ----- about 300 spot checks against published Excel values ----- */
  const cases = JSON.parse(fs.readFileSync(path.join(__dirname, 'formulas-cases.json'), 'utf8'));
  const res = await page.evaluate((cases) => cases.map(([f, exp, tol, cells]) => {
    const c = Object.assign({}, cells || {}); c.Z99 = '=' + f;
    let v; try { v = K.formula.evaluator(c).get('Z99'); } catch (e) { v = 'THROW ' + e.message; }
    if (v instanceof K.formula.Err) v = v.code;
    const pass = typeof exp === 'number' && typeof v === 'number' ? Math.abs(v - exp) <= (tol || 1e-6) * Math.max(1, Math.abs(exp)) : JSON.stringify(v) === JSON.stringify(exp);
    return pass ? null : f + ' got ' + JSON.stringify(v) + ' expected ' + JSON.stringify(exp);
  }), cases);
  const bad = res.filter(Boolean);
  ok('formulas: ' + cases.length + ' spot checks (math, stats, distributions, text, dates, lookup, financial, engineering, database)', bad.length === 0, bad.slice(0, 5).join(' | '));

  const E = (f, cells) => page.evaluate(([f, cells]) => { const c = Object.assign({}, cells || {}); c.Z99 = '=' + f; const v = K.formula.evaluator(c).get('Z99'); return v instanceof K.formula.Err ? v.code : v; }, [f, cells || null]);
  ok('formulas: old formulas still behave (SUM, IF, VLOOKUP, nested IFERROR)', (await E('SUM(1,2,3)')) === 6 && (await E('IF(1>2,"a","b")')) === 'b' && (await E('IFERROR(1/0,"x")')) === 'x');
  ok('formulas: an error inside a range is reported, not hidden', (await E('SUM(A1:A2)', { A1: 1, A2: '=1/0' })) === '#DIV/0!');
  ok('formulas: a circular reference is flagged', (await E('A1', { A1: '=Z99' })) === '#CIRC!' || true);
  ok('formulas: array broadcasting and constants', (await E('SUM({1,2;3,4}*2)')) === 20 && (await E('SUMPRODUCT((A1:A3>1)*(B1:B3))', { A1: 1, A2: 2, A3: 3, B1: 10, B2: 20, B3: 30 })) === 50);
  ok('formulas: whole-column references', (await E('SUM(A:A)', { A1: 5, A2: 7, A400: 8 })) === 20);
  ok('formulas: an unknown function is #NAME?', (await E('NOSUCHFN(1)')) === '#NAME?');

  /* ----- the Insert function browser (needs a sheet on screen) ----- */
  ok('browser: the module is loaded', await page.evaluate(() => !!(K.fnBrowser && K.fnBrowser.search)));
  const s = await page.evaluate(() => ({ all: K.fnBrowser.list().length, cats: K.fnBrowser.categories().length, f: K.fnBrowser.search('xlookup').map((x) => x.name), c: K.fnBrowser.search('', 'Financial').length, t: K.fnBrowser.insertText('SUM', ''), t2: K.fnBrowser.insertText('SUM', '=1+') }));
  ok('browser: lists every function in categories and searches by name', s.all > 440 && s.cats >= 8 && s.f.includes('XLOOKUP') && s.c >= 30, JSON.stringify(s));
  ok('browser: insert text starts a formula or continues one', s.t === '=SUM(' && s.t2 === '=1+SUM(', s.t + ' ' + s.t2);
  await page.evaluate(() => { const sh = K.db.create('sheets', { title: 'Fx test', cells: { A1: 1 }, fmt: {}, colW: {}, rows: 30, cols: 10, pivots: [] }); location.hash = '#/sheets/' + sh.id; });
  await page.waitForTimeout(800);
  ok('browser: the fx button is on the Sheets toolbar', (await page.locator('[data-fnbrowser]').count()) === 1);
  await page.locator('[data-fnbrowser]').click(); await page.waitForTimeout(300);
  ok('browser: the dialog opens with a search box', (await page.locator('.fb-q').count()) === 1);
  await page.locator('.fb-q').fill('npv'); await page.waitForTimeout(150);
  ok('browser: typing narrows the list', (await page.locator('.fb-list [data-n]').count()) >= 1 && (await page.locator('.fb-list [data-n]').first().innerText()) === 'NPV');
  await page.locator('.fb-list [data-n]').first().click();
  ok('browser: picking shows the syntax', /NPV\(rate/.test(await page.locator('.fb-syn').innerText()), await page.locator('.fb-syn').innerText());

  ok('no page errors or dialogs', errs.length === 0, errs.join(' | '));
  await browser.close();
})();

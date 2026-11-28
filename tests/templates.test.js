// QA pass 21: 100 Docs and 100 Sheets templates (templates-core/docs/sheets). Written for the real app. NOT run there.
const path = require('path');
const APP_URL = process.env.APP_URL || 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const { chromium } = require('playwright');
const ok = (n, c, extra = '') => console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''));
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto(APP_URL); await page.waitForTimeout(1500);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  ok('templates: 100 docs, 100 sheets and 100 slides registered', await ev(() => K.tpl.docs.length === 100 && K.tpl.sheets.length === 100 && K.tpl.slides.length === 100));
  ok('templates: every slides template builds a valid deck', await ev(() => K.tpl.slides.every((t) => { const d = t.deck(); return d.slides.length >= 4 && ['light', 'dark', 'accent', 'paper'].includes(d.theme) && d.slides.every((s) => s.id && ['title', 'content', 'two', 'section', 'blank', 'quote'].includes(s.layout)); })));
  const bad = await ev(() => { const out = []; K.tpl.sheets.forEach((t) => { const b = t.build(), e = K.formula.evaluator(b.cells); Object.keys(b.cells).forEach((a) => { if (String(b.cells[a])[0] === '=') { const v = e.get(a); if (v && typeof v === 'object' && v.code) out.push(t.name + ' ' + a + ' ' + v.code); } }); }); return out; });
  ok('templates: no formula errors in any sheet template', bad.length === 0, bad.slice(0, 3).join(' | '));
  // create one of each for real, check it opens, then delete it
  for (const [kind, col] of [['docs', 'docs'], ['sheets', 'sheets'], ['slides', 'decks']]) {
    const before = await ev((c) => K.db.all(c).length, col);
    const id = await ev((k) => K.tpl.create(k, K.tpl[k][0]), kind); await page.waitForTimeout(500);
    ok('templates: ' + kind + ' template creates a real item', (await ev((c) => K.db.all(c).length, col)) === before + 1);
    ok('templates: ' + kind + ' template opens', await ev(([k, i]) => location.hash === '#/' + k + '/' + i, [kind, id]));
    ok('templates: ' + kind + ' view shows content', await ev((k) => document.querySelector('#view').innerText.length > 40 || !!document.querySelector('.view-' + k + ' .doc-editor, .view-' + k + ' td'), kind));
    await ev(([c, i]) => K.db.remove(c, i), [col, id]);
  }
  ok('no page or console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await browser.close();
})().catch((e) => { console.log('FAIL crash :: ' + e.message); process.exit(1); });

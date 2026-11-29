// QA pass 14: Word-style tools for Docs (docs-word-a.js and docs-word-b.js)
const path = require('path');
const APP_URL = process.env.APP_URL || 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const { chromium } = require('playwright');
const ok = (n, c, extra = '') => console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''));
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message)); page.on('dialog', (d) => d.dismiss());
  await page.goto(APP_URL); await page.waitForTimeout(1500);
  const n = await page.evaluate(() => ({ total: K.edPlus.apps.docs.F.filter((f) => !['proof', 'layout2', 'objects', 'math', 'fields', 'mail', 'refs', 'files'].includes(f.cat)).length, pro: K.edPlus.apps.docs.F.length, word: !!K.docWord, ids: K.edPlus.apps.docs.F.every((f, i) => f.id === i + 1) }));
  ok('docs word: 917 Word-style Plus tools (plus the Docs Pro tools) registered with sequential ids', n.total === 917 && n.ids && n.word, JSON.stringify(n));
  ok('docs word: no page errors on load', errs.length === 0, errs.join('; '));
  await browser.close();
})();

// QA pass 12: importing Word, Excel, PowerPoint, OpenDocument-style, CSV and Markdown files into the four editors
const path = require('path');
const APP_URL = 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const { chromium } = require('playwright');
const FX = require('./import-fixtures.js');
const ok = (n, c, extra = '') => console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''));
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('dialog', (d) => { errs.push('dialog: ' + d.message()); d.dismiss(); });
  await page.goto(APP_URL); await page.waitForTimeout(1500);
  const b64 = (b) => Buffer.from(b).toString('base64');
  const read = (name, buf, kind) => page.evaluate(async ([name, b64, kind]) => { try { const u8 = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); return await K.imp.read(new File([u8], name), kind); } catch (e) { return { error: e.message }; } }, [name, b64(buf), kind]);

  ok('import: the importer is loaded', await page.evaluate(() => !!(K.imp && K.imp.read && K.imp.accept && K.imp.formats)));
  const d = await read('a.docx', FX.docx(), 'docs');
  ok('import: Word (.docx) keeps headings, bold and tables', !d.error && /<h1>Import heading<\/h1>/.test(d.html) && /<b>bold words<\/b>|<strong>bold words<\/strong>/.test(d.html) && /<table>/.test(d.html), d.error || '');
  const x = await read('a.xlsx', FX.xlsx(), 'sheets');
  ok('import: Excel (.xlsx) keeps text, numbers and formulas', !x.error && x.sheets[0].name === 'Data' && x.sheets[0].cells.A2 === 'Ann' && x.sheets[0].cells.B2 === '40' && x.sheets[0].cells.B3 === '=SUM(B2:B2)', x.error || '');
  const p = await read('a.pptx', FX.pptx(), 'slides');
  ok('import: PowerPoint (.pptx) keeps titles and bullets', !p.error && p.slides[0].title === 'Slide heading' && /- First point\n- Second point/.test(p.slides[0].body), p.error || '');
  const c = await read('a.csv', FX.csv(), 'sheets');
  ok('import: CSV becomes a sheet', !c.error && c.sheets[0].cells.A3 === 'Bob', c.error || '');
  const m = await read('a.md', FX.md(), 'slides');
  ok('import: Markdown headings become slides', !m.error && m.slides.length === 3 && m.slides[1].title === 'First part', m.error || '');
  const n1 = await read('a.docx', FX.docx(), 'notes');
  ok('import: Word into Notes gives Markdown text', !n1.error && /Import heading/.test(n1.body || ''), n1.error || '');
  const n2 = await read('a.docx', FX.docx(), 'slides');
  ok('import: Word into Slides makes slides from headings', !n2.error && n2.slides.length >= 1, n2.error || '');
  const old = await read('a.doc', Buffer.from('xx'), 'docs');
  ok('import: old binary formats give a clear message', !!old.error && /docx|convert|save/i.test(old.error), old.error || '');

  const made = await page.evaluate(async ([files]) => {
    const orig = K.util.pickFiles; const out = {};
    const mk = (n, b64) => new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], n);
    for (const [kind, name, b] of files) {
      K.util.pickFiles = async () => [mk(name, b)];
      const col = K.imp.col[kind], before = K.db.all(col).length;
      await K.imp.importNew(kind); await new Promise((r) => setTimeout(r, 300));
      out[kind] = K.db.all(col).length - before;
    }
    K.util.pickFiles = orig; return out;
  }, [[['docs', 'a.docx', b64(FX.docx())], ['sheets', 'a.xlsx', b64(FX.xlsx())], ['slides', 'a.pptx', b64(FX.pptx())], ['notes', 'a.md', b64(Buffer.from(FX.md()))]]]);
  ok('import: importNew creates one item in each editor', made.docs === 1 && made.sheets === 1 && made.slides === 1 && made.notes === 1, JSON.stringify(made));

  const btn = [];
  for (const k of ['docs', 'sheets', 'slides', 'notes']) {
    const id = await page.evaluate((k) => ({ docs: () => K.db.all('docs')[0], sheets: () => K.db.all('sheets')[0], slides: () => K.db.all('decks')[0], notes: () => K.db.all('notes')[0] }[k]().id), k);
    await page.evaluate(([k, id]) => { location.hash = '#/' + k + '/' + id; }, [k, id]); await page.waitForTimeout(500);
    if (!(await page.evaluate(() => !!document.querySelector('[data-pimp]')))) btn.push(k);
  }
  ok('import: the Import button shows in all four editors', btn.length === 0, btn.join(', '));
  ok('import: no page errors or browser dialogs', errs.length === 0, errs.slice(0, 3).join(' | '));
  await browser.close();
})();

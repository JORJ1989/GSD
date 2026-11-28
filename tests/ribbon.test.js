// QA pass 17: the Office-style ribbon in Docs, Sheets and Slides (js/apps/ribbon.js).
// Written for the real app. NOT run there: the ribbon code was tested only against a stand-in for the three editors.
const path = require('path');
const APP_URL = process.env.APP_URL || 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const { chromium } = require('playwright');
const ok = (n, c, extra = '') => console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''));
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(APP_URL); await page.waitForTimeout(1500);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const tab = (app, name) => page.locator('.view-' + app + ' .rb-tab').getByText(name, { exact: true }).click();
  const rb = (app, title) => page.locator('.view-' + app + ' .rb [title="' + title + '"]');

  ok('ribbon: module loaded', await ev(() => !!K.ribbon && Object.keys(K.ribbon.defs).join() === 'docs,sheets,slides'));

  /* ---- Docs ---- */
  const d = await ev(() => K.db.create('docs', { title: 'Ribbon doc', html: '<p>Hello world</p>', text: 'Hello world' }).id);
  await ev((id) => { location.hash = '#/docs/' + id; }, d); await page.waitForTimeout(500);
  ok('docs: ribbon shown, old formatting row hidden', await ev(() => !!document.querySelector('.view-docs .rb') && getComputedStyle(document.querySelector('.view-docs .toolbar.fmt')).display === 'none'));
  for (const t of ['Insert', 'Layout', 'Review', 'View', 'Home']) await tab('docs', t);
  await ev(() => { const e = document.querySelector('.doc-editor'); const t = e.firstChild.firstChild; const r = document.createRange(); r.setStart(t, 0); r.setEnd(t, 5); const s = getSelection(); s.removeAllRanges(); s.addRange(r); e.focus(); document.dispatchEvent(new Event('selectionchange')); });
  await page.waitForTimeout(100);
  await rb('docs', 'Bold (Ctrl+B)').click();
  ok('docs: bold applies', await ev(() => /<(b|strong)/.test(document.querySelector('.doc-editor').innerHTML)));
  await rb('docs', 'Size').selectOption('24'); await page.waitForTimeout(150);
  ok('docs: font size 24', await ev(() => /font-size:\s*24px/.test(document.querySelector('.doc-editor').innerHTML)));
  await page.waitForTimeout(600);
  ok('docs: edit is saved to the document', await ev((id) => /24px/.test(K.db.get('docs', id).html), d));

  /* ---- Sheets ---- */
  const s = await ev(() => K.db.create('sheets', { title: 'Ribbon sheet', cells: { A1: '1', A2: '2', A3: '3' }, fmt: {}, colW: {}, rows: 20, cols: 8 }).id);
  await ev((id) => { location.hash = '#/sheets/' + id; }, s); await page.waitForTimeout(600);
  ok('sheets: ribbon shown', await ev(() => !!document.querySelector('.view-sheets .rb')));
  await page.locator('.view-sheets td[data-r="0"][data-c="0"]').click();
  await page.locator('.view-sheets td[data-r="2"][data-c="0"]').click({ modifiers: ['Shift'] });
  await rb('sheets', 'Fill colour options').click(); await page.locator('.rb-pal i').nth(13).click(); await page.waitForTimeout(400);
  ok('sheets: fill written to the selected cells', await ev((id) => { const f = K.db.get('sheets', id).fmt; return !!(f.A1 && f.A1.bg && f.A3 && f.A3.bg); }, s));
  await rb('sheets', 'Number format').selectOption('curd:2'); await page.waitForTimeout(400);
  ok('sheets: currency format is shown', await ev(() => document.querySelector('.view-sheets td[data-r="1"][data-c="0"]').textContent === '$2.00'));
  await rb('sheets', 'Size').selectOption('20'); await page.waitForTimeout(400);
  ok('sheets: font size is applied to the cell', await ev(() => document.querySelector('.view-sheets td[data-r="0"][data-c="0"]').style.fontSize === '20px'));
  await page.locator('.view-sheets td[data-r="3"][data-c="0"]').click();
  await page.locator('.view-sheets .rb .rb-split.lg .rb-b.lg').first().click(); await page.waitForTimeout(400);
  ok('sheets: AutoSum writes =SUM above the cell', await ev((id) => K.db.get('sheets', id).cells.A4 === '=SUM(A1:A3)', s));
  for (const t of ['Insert', 'Formulas', 'Data', 'View', 'Home']) await tab('sheets', t);

  /* ---- Slides ---- */
  const k = await ev(() => K.db.create('decks', { title: 'Ribbon deck', theme: 'light', accent: '#2f5bea', slides: [{ id: 'a', layout: 'title', title: 'T', body: 'sub', body2: '', notes: '' }, { id: 'b', layout: 'content', title: 'Two', body: 'one\ntwo', body2: '', notes: '' }] }).id);
  await ev((id) => { location.hash = '#/slides/' + id; }, k); await page.waitForTimeout(600);
  ok('slides: ribbon shown', await ev(() => !!document.querySelector('.view-slides .rb')));
  await page.locator('.view-slides .deck-thumbs .thumb').nth(1).click(); await page.waitForTimeout(200);
  await tab('slides', 'Design'); await page.locator('.view-slides .rb-gt').getByText('Dark', { exact: true }).click(); await page.waitForTimeout(300);
  ok('slides: theme changes', await ev((id) => K.db.get('decks', id).theme === 'dark', k));
  await tab('slides', 'Home'); await rb('slides', 'Center').click(); await page.waitForTimeout(400);
  ok('slides: alignment stored on the slide and rendered', await ev((id) => K.db.get('decks', id).slides[1].al === 'center' && /rb-a-center/.test(K.renderSlide(K.db.get('decks', id).slides[1], K.db.get('decks', id), 1, 2)), k));
  await page.locator('.view-slides .deck-insp textarea[name="body"]').click();
  await page.evaluate(() => { const t = document.querySelector('.view-slides textarea[name="body"]'); t.setSelectionRange(0, 3); });
  await rb('slides', 'Bold (Ctrl+B)').click(); await page.waitForTimeout(300);
  ok('slides: bold wraps the selection and saves', await ev((id) => K.db.get('decks', id).slides[1].body.startsWith('**one**'), k));
  for (const t of ['Insert', 'Transitions', 'Slide Show', 'Review', 'View', 'Home']) await tab('slides', t);

  ok('page errors: none', errs.length === 0, errs.join('; '));
  await browser.close();
})();

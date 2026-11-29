// Sheets: several tabs per spreadsheet, Sheet2!A1 references, and tabs kept through Excel export and import
const path = require('path');
const fs = require('fs');
const APP_URL = 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const { chromium } = require('playwright');
let failed = 0;
const ok = (n, c, extra = '') => { if (!c) failed++; console.log((c ? 'PASS ' : 'FAIL ') + n + (!c && extra ? ' :: ' + extra : '')); };
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto(APP_URL); await page.waitForTimeout(1500);
  /* the first-run tour would cover the page */
  await page.evaluate(() => { K.gx.set('tourDone', true); K.gx.set('tourSeen', true); });
  await page.reload(); await page.waitForTimeout(1500);
  const wait = (ms) => page.waitForTimeout(ms || 250);

  const eng = await page.evaluate(() => {
    const F = K.formula, B = K.book, db = K.db;
    const a = db.create('sheets', { title: 'Budget', cells: { A1: '10', A2: '20' }, fmt: {}, colW: {}, rows: 100, cols: 26 });
    const b = B.add(a.id);
    db.update('sheets', b.id, { cells: { A1: '5', A2: '6', A3: '7', B1: '=Sheet1!A1+Sheet1!A2', C1: '=D1', E1: '=A1*2' } });
    const t = (f) => { const cells = Object.assign({}, db.get('sheets', a.id).cells, { Z99: f }); const v = F.evaluator(cells, a.id).get('Z99'); return v instanceof F.Err ? v.code : v; };
    const out = {
      title: db.get('sheets', b.id).title,
      ref: t('=Sheet2!A1+1'), lower: t('=sheet2!a1'), sum: t('=SUM(Sheet2!A1:A3)'), abs: t('=Sheet2!$A$2'), col: t('=SUM(Sheet2!A:A)'),
      chain: t('=Sheet2!B1'), local: t('=Sheet2!E1'), self: t('=Sheet1!A2'), missing: t('=Nope!A1'), caught: t('=IFERROR(Nope!A1,"x")'),
      offset: t('=OFFSET(Sheet2!A1,1,0)'), indirect: t('=INDIRECT("Sheet2!A3")'), formula: t('=FORMULATEXT(Sheet2!B1)'), sheets: t('=SHEETS()'), sheetNo: t('=SHEET(Sheet2!A1)'),
      vlookup: t('=VLOOKUP(5,Sheet2!A1:B3,2,FALSE)'), fact: t('=4!'), notEq: t('=1!=2')
    };
    db.update('sheets', a.id, { cells: { A1: '10', A2: '20', B1: '=Sheet2!B2' } });
    db.update('sheets', b.id, { cells: Object.assign({}, db.get('sheets', b.id).cells, { B2: '=Sheet1!B1' }) });
    const c = F.evaluator(db.get('sheets', a.id).cells).get('B1'); out.circ = c && c.code;
    out.shift = F.shift("=Sheet2!A1+'Q1 2024'!B2+AB1!C3+\"A1!B1\"", 1, 1);
    out.quote = [F.quoteSheet('Data'), F.quoteSheet('AB1'), F.quoteSheet("Bob's list"), F.quoteSheet('Q1 2024')];
    out.remap = F.remap('=A1+Other!A1+Me!A1', (p) => ({ r: p.r + 1, c: p.c }), (s) => s === null || s.toLowerCase() === 'me');
    B.rename(b.id, 'My data');
    out.renamed = db.get('sheets', a.id).cells.B1;
    out.renamedValue = F.evaluator(db.get('sheets', a.id).cells).get('A1');
    out.dupName = B.rename(a.id, 'my DATA');
    out.badName = B.rename(a.id, 'a/b');
    K.db.update('sheets', a.id, { title: 'Plan' });
    out.retitled = db.get('sheets', b.id).title;
    K.db.update('sheets', b.id, { title: 'Forecast' }); // a tool renaming the spreadsheet while on a tab
    out.viaTab = [db.get('sheets', a.id).title, db.get('sheets', b.id).title];
    const copy = db.duplicate('sheets', a.id);
    out.copyTabs = B.tabs(copy.id).map((x) => x.title);
    db.remove('sheets', copy.id);
    out.afterRemove = db.all('sheets').filter((x) => x.title.startsWith('Forecast (copy)')).length;
    db.undo();
    out.afterUndo = db.all('sheets').filter((x) => x.title.startsWith('Forecast (copy)')).length;
    db.remove('sheets', copy.id);
    db.remove('sheets', b.id);
    out.deletedRef = db.get('sheets', a.id).cells.B1;
    db.undo();
    out.restoredRef = db.get('sheets', a.id).cells.B1;
    db.remove('sheets', a.id);
    out.allGone = !db.get('sheets', a.id) && !db.get('sheets', b.id);
    return out;
  });
  ok('tabs: a new tab is named after the spreadsheet', eng.title === 'Budget › Sheet2', eng.title);
  ok('refs: Sheet2!A1 reads the other tab', eng.ref === 6 && eng.lower === 5, JSON.stringify([eng.ref, eng.lower]));
  ok('refs: ranges, $ and whole columns', eng.sum === 18 && eng.abs === 6 && eng.col === 18, JSON.stringify([eng.sum, eng.abs, eng.col]));
  ok('refs: a tab\'s own formulas read its own cells', eng.chain === 30 && eng.local === 10 && eng.self === 20, JSON.stringify([eng.chain, eng.local, eng.self]));
  ok('refs: unknown tab is #REF! and IFERROR catches it', eng.missing === '#REF!' && eng.caught === 'x', eng.missing);
  ok('refs: OFFSET, INDIRECT, FORMULATEXT, SHEETS, SHEET, VLOOKUP', eng.offset === 6 && eng.indirect === 7 && eng.formula === '=Sheet1!A1+Sheet1!A2' && eng.sheets === 2 && eng.sheetNo === 2 && eng.vlookup === 30, JSON.stringify([eng.offset, eng.indirect, eng.formula, eng.sheets, eng.sheetNo, eng.vlookup]));
  ok('refs: factorial and != still work', eng.fact === 24 && eng.notEq === true, JSON.stringify([eng.fact, eng.notEq]));
  ok('refs: a loop across tabs is reported', eng.circ === '#CIRC!', String(eng.circ));
  ok('refs: filling shifts the cell, never the tab name', eng.shift === "=Sheet2!B2+'Q1 2024'!C3+AB1!D4+\"A1!B1\"", eng.shift);
  ok('refs: names are quoted only when needed', JSON.stringify(eng.quote) === JSON.stringify(['Data', "'AB1'", "'Bob''s list'", "'Q1 2024'"]), JSON.stringify(eng.quote));
  ok('refs: inserting rows moves only references into that tab', eng.remap === '=A2+Other!A1+Me!A2', eng.remap);
  ok('tabs: renaming a tab rewrites formulas', eng.renamed === "='My data'!B2", eng.renamed);
  ok('tabs: duplicate and illegal names are refused', /already/.test(eng.dupName) && /cannot contain/.test(eng.badName), eng.dupName + ' / ' + eng.badName);
  ok('tabs: renaming the spreadsheet renames its tabs', eng.retitled === 'Plan › My data' && eng.viaTab[0] === 'Forecast' && eng.viaTab[1] === 'Forecast › My data', JSON.stringify([eng.retitled, eng.viaTab]));
  ok('tabs: duplicating a spreadsheet copies every tab', eng.copyTabs.length === 2 && eng.copyTabs[1] === 'Forecast (copy) › My data', JSON.stringify(eng.copyTabs));
  ok('tabs: deleting and undoing a spreadsheet covers every tab', eng.afterRemove === 0 && eng.afterUndo === 2 && eng.allGone, JSON.stringify([eng.afterRemove, eng.afterUndo, eng.allGone]));
  ok('tabs: deleting a tab turns references into #REF!, undo restores', eng.deletedRef === '=#REF!' && eng.restoredRef === "='My data'!B2", eng.deletedRef + ' / ' + eng.restoredRef);

  /* ---------- through the interface ---------- */
  const rootId = await page.evaluate(() => { const s = K.db.create('sheets', { title: 'Shop', cells: { A1: '100', A2: '=Sheet2!A2*2' }, fmt: {}, colW: {}, rows: 100, cols: 26 }); location.hash = '#/sheets/' + s.id; return s.id; });
  await wait(600);
  const tabNames = () => page.$$eval('.view-sheets .st-name', (x) => x.map((e) => e.textContent));
  const cellText = (r, c) => page.textContent('.view-sheets td[data-r="' + r + '"][data-c="' + c + '"]');
  const type = async (addr, value) => { await page.fill('.view-sheets [data-name]', addr); await page.press('.view-sheets [data-name]', 'Enter'); await page.fill('.view-sheets [data-fx]', value); await page.press('.view-sheets [data-fx]', 'Enter'); await wait(150); };
  ok('ui: a spreadsheet starts with one tab', JSON.stringify(await tabNames()) === '["Sheet1"]');
  await page.click('.view-sheets [data-tab-add]'); await wait(600);
  ok('ui: + adds a tab and opens it', JSON.stringify(await tabNames()) === '["Sheet1","Sheet2"]' && (await page.textContent('.view-sheets .st-tab.on .st-name')) === 'Sheet2');
  await type('A2', '21');
  await type('B1', '=Sheet1!A1+1');
  ok('ui: a formula on the new tab reads the first', (await cellText(0, 1)) === '101', await cellText(0, 1));
  await page.click('.view-sheets [data-tab="' + rootId + '"]'); await wait(600);
  ok('ui: the first tab reads the second', (await cellText(1, 0)) === '42', await cellText(1, 0));
  ok('ui: the list shows one entry for the spreadsheet', (await page.$$eval('.view-sheets .list-row .lr-t', (x) => x.filter((e) => e.textContent.includes('Shop')).length)) === 1);
  /* insert a row on Sheet2: the reference on Sheet1 must follow */
  const second = await page.evaluate((id) => K.book.tabs(id)[1].id, rootId);
  await page.click('.view-sheets [data-tab="' + second + '"]'); await wait(600);
  ok('ui: on another tab the spreadsheet stays selected in the list', (await page.textContent('.view-sheets .list-row.on .lr-t')).includes('Shop'));
  ok('ui: the title box shows the spreadsheet title', (await page.inputValue('.view-sheets .title-inp')) === 'Shop');
  await page.fill('.view-sheets [data-name]', 'A1'); await page.press('.view-sheets [data-name]', 'Enter');
  await page.evaluate(() => document.querySelector('.view-sheets [data-rows]').click()); await wait(150);
  await page.click('text=Insert row above'); await wait(300);
  let f = await page.evaluate((id) => K.db.get('sheets', id).cells.A2, rootId);
  ok('ui: inserting a row updates references from other tabs', f === '=Sheet2!A3*2', f);
  await page.evaluate(() => K.shell.undo()); await wait(500);
  f = await page.evaluate((id) => K.db.get('sheets', id).cells.A2, rootId);
  ok('ui: one undo reverses the insert and the reference', f === '=Sheet2!A2*2' && (await page.evaluate((id) => K.db.get('sheets', id).cells.A2, second)) === '21', f);
  /* rename by double-click */
  await page.dblclick('.view-sheets .st-tab.on .st-name'); await wait(300);
  await page.fill('.modal input', 'Stock list'); await page.press('.modal input', 'Enter'); await wait(500);
  f = await page.evaluate((id) => K.db.get('sheets', id).cells.A2, rootId);
  ok('ui: renaming a tab by double-click rewrites formulas', f === "='Stock list'!A2*2" && (await tabNames())[1] === 'Stock list', f);
  /* tab menu: duplicate, move, delete */
  await page.click('.view-sheets [data-tab-menu]'); await wait(150);
  await page.click('text=Duplicate tab'); await wait(600);
  ok('ui: duplicate tab', JSON.stringify(await tabNames()) === '["Sheet1","Stock list","Stock list (2)"]', JSON.stringify(await tabNames()));
  await page.click('.view-sheets [data-tab-menu]'); await wait(150);
  await page.click('text=Move left'); await wait(300);
  ok('ui: move a tab left', JSON.stringify(await tabNames()) === '["Sheet1","Stock list (2)","Stock list"]', JSON.stringify(await tabNames()));
  await page.click('.view-sheets [data-tab="' + rootId + '"]'); await wait(500);
  await page.click('.view-sheets [data-tab-menu]'); await wait(150);
  await page.click('.menu >> text=Delete tab'); await wait(200);
  await page.click('.modal button:has-text("Delete")'); await wait(700);
  const heir = await page.evaluate(() => { const id = K.shell.route.id, s = K.db.get('sheets', id), r = K.book.root(s); return { title: r.title, tabs: K.book.tabs(r).map((t) => K.book.name(t)), roots: K.db.all('sheets').filter((x) => !K.book.isTab(x) && x.title === 'Shop').length }; });
  ok('ui: deleting the first tab keeps the spreadsheet and its title', heir.title === 'Shop' && heir.roots === 1 && JSON.stringify(heir.tabs) === '["Stock list (2)","Stock list"]', JSON.stringify(heir));
  await page.evaluate(() => K.shell.undo()); await wait(600);
  const back = await page.evaluate((id) => (K.db.get('sheets', id) ? K.book.tabs(id).map((t) => K.book.name(t)) : null), rootId);
  ok('ui: undo brings the first tab back', JSON.stringify(back) === '["Sheet1","Stock list (2)","Stock list"]', JSON.stringify(back));
  await page.evaluate((id) => { location.hash = '#/sheets/' + id; }, rootId); await wait(500);
  await page.click('.view-sheets [data-tab-add]'); await wait(600);
  await page.evaluate(() => K.shell.undo()); await wait(700);
  ok('ui: undoing "add tab" returns to the spreadsheet', (await page.evaluate(() => !!K.db.get('sheets', K.shell.route.id))) && (await tabNames()).length === 3);

  /* ---------- Excel ---------- */
  const xl = await page.evaluate(async (id) => {
    const tabs = K.book.tabs(id);
    K.db.update('sheets', tabs[2].id, { cells: { A1: '3', A2: '21', B1: '=SUM(Sheet1!A1,A1)' } });
    const b = K.exp.sheetBook(K.db.get('sheets', tabs[2].id));
    const blob = K.exp.xlsx(b.models, b.title);
    const u8 = new Uint8Array(await new Blob([blob]).arrayBuffer());
    let bin = ''; u8.forEach((x) => (bin += String.fromCharCode(x)));
    const r = await K.imp.read(new File([u8], 'Shop.xlsx'), 'sheets');
    const made = K.imp.create('sheets', r);
    const got = K.book.tabs(made[0].id);
    const v = (t, a) => K.formula.evaluator(t.cells).get(a);
    return { b64: btoa(bin), title: made[0].title, made: made.length, names: got.map((t) => K.book.name(t)), a2: got[0].cells.A2, v1: v(got[0], 'A2'), v3: v(got[2], 'B1') };
  }, rootId);
  if (process.env.XLSX_OUT) fs.writeFileSync(process.env.XLSX_OUT, Buffer.from(xl.b64, 'base64'));
  ok('excel: export and import give one spreadsheet with the same tabs', xl.made === 1 && xl.title === 'Shop' && JSON.stringify(xl.names) === '["Sheet1","Stock list (2)","Stock list"]', JSON.stringify([xl.made, xl.title, xl.names]));
  ok('excel: formulas between tabs survive the round trip', xl.a2 === "='Stock list'!A2*2" && xl.v1 === 42 && xl.v3 === 103, JSON.stringify([xl.a2, xl.v1, xl.v3]));
  const single = await page.evaluate(() => { const s = K.db.create('sheets', { title: 'Lonely', cells: { A1: '1' }, fmt: {}, colW: {}, rows: 100, cols: 26 }); return K.exp.sheetBook(s).models.map((m) => m.name); });
  ok('excel: a one-tab spreadsheet exports as before', JSON.stringify(single) === '["Lonely"]', JSON.stringify(single));

  if (process.env.SHOT) { await page.evaluate((id) => { location.hash = '#/sheets/' + id; }, rootId); await wait(800); await page.screenshot({ path: process.env.SHOT }); }
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await browser.close();
  process.exit(failed ? 1 : 0);
})();

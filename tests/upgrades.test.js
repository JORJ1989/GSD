// QA pass 6: GSD 4.1 upgrades (shared record-app upgrades and the 10 improvements to each core app)
const path = require('path');
const APP_URL = 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(Object.assign({ args: ['--allow-file-access-from-files'] }, process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}));
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
  await page.goto(APP_URL);
  await page.waitForTimeout(1800);
  const res = [];
  const ok = (name, cond, extra) => { res.push((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' ' + extra : '')); };
  const go = async (h, w = 250) => { await page.evaluate((h) => { location.hash = h; }, h); await page.waitForTimeout(w); };
  // stub dialogs helper
  await page.evaluate(() => { window.__menu = []; const om = K.ui.menu; K.ui.menu = (a, items) => { window.__menu = items; return om(a, items); }; });
  const runMenu = (label) => page.evaluate(async (label) => { const it = (window.__menu || []).find((x) => x && x.label && x.label.startsWith(label)); if (!it) return 'missing'; await it.run(); return 'ok'; }, label);
  const closeMenus = () => page.evaluate(() => { K.ui.closeMenu && K.ui.closeMenu(); });


  /* Shared record-app upgrades (Deals) */
  await go('#/deals?v=table', 400);
  await page.evaluate(() => { K.rec.defs.deals.api.st.view = 'table'; K.shell.render(); });
  await page.waitForTimeout(300);
  ok('insights line', await page.evaluate(() => document.querySelectorAll('#view .ra-insights .ra-ii').length >= 2));
  const gopt = await page.evaluate(() => { const s = document.querySelector('[data-group]'); return s ? [...s.options].map((o) => o.value).filter(Boolean)[0] : null; });
  if (gopt) { await page.selectOption('[data-group]', gopt); await page.waitForTimeout(300); }
  ok('group-by headers', !!gopt && await page.evaluate(() => document.querySelectorAll('#view tr.ra-grow').length >= 1), gopt);
  if (gopt) { await page.selectOption('[data-group]', ''); await page.waitForTimeout(300); }
  await page.evaluate(() => { K.ui.prompt = async () => 'My pipeline'; });
  await page.click('[data-sviews]'); await page.waitForTimeout(100);
  await runMenu('Save current view'); await closeMenus(); await page.waitForTimeout(150);
  ok('saved view', await page.evaluate(() => ((K.db.settings.recViews || {}).deals || []).some((v) => v.name === 'My pipeline')));
  const ids = await page.evaluate(() => [...document.querySelectorAll('#view [data-ck]')].slice(0, 2).map((x) => x.dataset.ck));
  for (const id of ids) { await page.click('[data-ck="' + id + '"]'); await page.waitForTimeout(150); }
  ok('bulk bar', await page.evaluate(() => /2 selected/.test((document.querySelector('.ra-bulk') || {}).textContent || '')));
  await page.evaluate(() => { K.ui.prompt = async () => 'bulk-qa'; });
  await page.click('[data-btag]'); await page.waitForTimeout(250);
  ok('bulk add tag', await page.evaluate((ids) => ids.every((id) => (K.db.get('deals', id).tags || []).includes('bulk-qa')), ids));
  const ed = await page.evaluate(() => { const td = [...document.querySelectorAll('#view td.ra-ed')].find((t) => t.dataset.k === 'company'); return td ? td.closest('tr').dataset.id : null; });
  if (ed) { await page.dblclick('tr[data-id="' + ed + '"] td.ra-ed[data-k="company"]'); await page.waitForTimeout(100); await page.keyboard.press('Control+A'); await page.keyboard.type('Inline Co'); await page.keyboard.press('Enter'); await page.waitForTimeout(250); }
  ok('inline edit', !!ed && await page.evaluate((id) => K.db.get('deals', id).company === 'Inline Co', ed));
  const tn = await page.evaluate(() => K.rec.defs.deals.api.templates().length);
  const before = await page.evaluate(() => K.db.count('deals'));
  await page.evaluate(() => K.rec.defs.deals.api.fromTemplate(K.rec.defs.deals.api.templates()[0].name));
  await page.waitForTimeout(200);
  ok('templates', tn >= 2 && await page.evaluate((b) => K.db.count('deals') === b + 1, before), 'templates ' + tn);
  await page.evaluate(() => { history.back(); });
  await page.waitForTimeout(200);

  /* Dashboard */
  await page.evaluate(() => { const ws = K.shell.ws(); K.db.update('workspaces', ws.id, { widgets: K.defaultWidgets().concat(['focusline', 'inbox', 'done', 'deadlines', 'quicklinks', 'resurface'].map((t) => ({ type: t, size: 1 }))) }); });
  await go('#/dashboard', 500);
  const dw = await page.evaluate(() => ({ n: document.querySelectorAll('.widget').length, fail: [...document.querySelectorAll('.widget .card-body')].filter((b) => /failed/.test(b.textContent)).length, titles: [...document.querySelectorAll('.widget h3')].map((h) => h.textContent).slice(-6) }));
  ok('dashboard new widgets render', dw.fail === 0 && dw.titles.includes('Countdown') && dw.titles.includes('Resurface'), JSON.stringify(dw));
  await page.fill('[data-fl1]', 'Ship GSD 4.1'); await page.dispatchEvent('[data-fl1]', 'change');
  await page.waitForTimeout(200);
  ok('focus line saved', await page.evaluate(() => (K.db.settings.dashFocus || {}).text === 'Ship GSD 4.1'));
  await page.click('[data-wc="0"]'); await page.waitForTimeout(200);
  ok('collapse widget', await page.evaluate(() => K.shell.ws().widgets[0].collapsed === true && document.querySelector('.widget.collapsed') !== null));
  await page.click('[data-wc="0"]'); await page.waitForTimeout(200);
  await page.click('[data-layouts]'); await page.waitForTimeout(100);
  await page.evaluate(() => { K.ui.prompt = async () => 'Focus layout'; });
  await runMenu('Save current layout'); await closeMenus();
  ok('save layout', await page.evaluate(() => (K.db.settings.dashLayouts || []).some((l) => l.name === 'Focus layout')));
  await page.evaluate(() => { window.__copied = null; K.copyText = (t) => { window.__copied = t; }; });
  await page.click('[data-brief]'); await page.waitForTimeout(100);
  ok('daily brief', await page.evaluate(() => /# Daily brief/.test(window.__copied || '') && /Due today/.test(window.__copied)));

  /* Calendar */
  await go('#/calendar');
  await page.evaluate(() => { const d = K.util.today(); K.db.create('events', { title: 'A', date: d, endDate: d, start: '10:00', end: '11:00', allDay: false, repeat: 'none', tags: ['work'] }); K.db.create('events', { title: 'B', date: d, endDate: d, start: '10:30', end: '11:30', allDay: false, repeat: 'none', tags: [] , remind: '5'}); });
  const slots = await page.evaluate(() => K.apps.calendar.freeSlots(K.util.today(), 30, 9 * 60, 12 * 60));
  ok('free slots', slots.some((x) => x[1] === 600) && JSON.stringify(slots).includes('[690,720]'), JSON.stringify(slots));
  await page.keyboard.press('y'); await page.waitForTimeout(300);
  ok('year view', await page.evaluate(() => document.querySelectorAll('.cal-year .cy-m').length === 12 && document.querySelectorAll('.cy-d.busy').length > 0));
  await page.keyboard.press('a'); await page.waitForTimeout(300);
  ok('agenda overlap marker', await page.evaluate(() => /overlap/.test(document.querySelector('.agenda').textContent)));
  await page.selectOption('[data-tagf]', 'work'); await page.waitForTimeout(300);
  ok('tag filter', await page.evaluate(() => { const t = document.querySelector('.agenda').textContent; return t.includes('A') && !/\bB\b/.test([...document.querySelectorAll('.ag-ev .t')].map((x) => x.textContent).join('|')); }));
  await page.selectOption('[data-tagf]', ''); await page.waitForTimeout(200);
  await page.keyboard.press('w'); await page.waitForTimeout(300);
  ok('booked hours label', await page.evaluate(() => /h booked/.test(document.querySelector('.cal .toolbar h3').textContent)));

  /* Docs */
  await page.evaluate(() => { const d = K.db.create('docs', { title: 'QA doc', html: '<h1>Intro</h1><p>Hello world. This is a test.</p><h2>Part</h2><p>More words here.</p>', text: '' }); window.__doc = d.id; });
  await go('#/docs/' + await page.evaluate(() => window.__doc), 400);
  ok('docs new toolbar buttons', await page.evaluate(() => ['color', 'case', 'callout', 'toc'].every((c) => document.querySelector('[data-cmd="' + c + '"]'))));
  await page.click('.doc-editor'); await page.keyboard.press('End');
  await page.click('[data-cmd="toc"]'); await page.waitForTimeout(300);
  ok('docs toc', await page.evaluate(() => !!document.querySelector('.doc-editor .doc-toc') && document.querySelectorAll('.doc-toc li').length === 2));
  await page.click('[data-more]'); await page.waitForTimeout(100);
  await page.evaluate(() => { K.ui.prompt = async () => '50'; });
  await runMenu('Set word goal'); await closeMenus(); await page.waitForTimeout(150);
  ok('docs word goal', await page.evaluate(() => /\/ 50 words/.test(document.querySelector('[data-count]').textContent)));
  await page.click('[data-more]'); await page.waitForTimeout(100);
  await runMenu('Save version'); await closeMenus();
  ok('docs version saved', await page.evaluate(() => (K.db.get('docs', window.__doc).versions || []).some((v) => v.label === 'Saved by you')), await page.evaluate(() => JSON.stringify((K.db.get('docs', window.__doc).versions || []).map((v) => v.label)) + ' menu:' + (window.__menu || []).map((x) => x && x.label).join('|')));
  ok('docs stats fn', await page.evaluate(() => { const x = K.docStats('One two three. Four five six seven.'); return x.words === 7 && x.sentences === 2; }));

  /* Sheets */
  await page.evaluate(() => { const s = K.db.create('sheets', { title: 'QA sheet', cells: { A1: 'x', A2: '1', A3: '2', A4: '3', B1: 'a,b,c', A5: '2', B5: '' }, fmt: {}, colW: {}, rows: 30, cols: 8 }); window.__sh = s.id; });
  await go('#/sheets/' + await page.evaluate(() => window.__sh), 400);
  await page.evaluate(() => { const td = document.querySelector('td[data-r="5"][data-c="0"]'); td.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); document.dispatchEvent(new MouseEvent('mouseup')); });
  await page.keyboard.press('Alt+Equal'); await page.waitForTimeout(200);
  ok('sheets autosum', await page.evaluate(() => K.db.get('sheets', window.__sh).cells.A6 === '=SUM(A2:A5)'), await page.evaluate(() => K.db.get('sheets', window.__sh).cells.A6));
  await page.evaluate(() => { K.db.update('sheets', window.__sh, { cond: [{ range: 'A2:A6', op: 'gt', val: '2', bg: '#fde2e1' }] }); });
  await go('#/sheets', 100); await go('#/sheets/' + await page.evaluate(() => window.__sh), 400);
  ok('sheets conditional format', await page.evaluate(() => { const td = document.querySelector('td[data-r="3"][data-c="0"]'); const td2 = document.querySelector('td[data-r="1"][data-c="0"]'); return td.style.background !== '' && td2.style.background === ''; }));
  await page.evaluate(() => { const td = document.querySelector('td[data-r="0"][data-c="1"]'); td.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); document.dispatchEvent(new MouseEvent('mouseup')); });
  await page.click('[data-data]'); await page.waitForTimeout(100);
  await page.evaluate(() => { K.ui.form = async () => ({ d: ',' }); });
  await runMenu('Split text into columns'); await closeMenus(); await page.waitForTimeout(150);
  ok('sheets text to columns', await page.evaluate(() => { const c = K.db.get('sheets', window.__sh).cells; return c.B1 === 'a' && c.C1 === 'b' && c.D1 === 'c'; }));
  await page.evaluate(() => { const td = document.querySelector('td[data-r="0"][data-c="0"]'); td.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); document.dispatchEvent(new MouseEvent('mouseup')); });
  await page.click('[data-data]'); await page.waitForTimeout(100);
  await runMenu('Remove duplicate rows'); await closeMenus(); await page.waitForTimeout(150);
  ok('sheets dedupe', await page.evaluate(() => { const c = K.db.get('sheets', window.__sh).cells; return c.A5 !== '2' || c.A5 === undefined; }), await page.evaluate(() => JSON.stringify(K.db.get('sheets', window.__sh).cells)));
  await page.click('[data-data]'); await page.waitForTimeout(100);
  await page.evaluate(() => { K.ui.form = async () => ({ n: 'Check this' }); });
  await runMenu('Note on this cell'); await closeMenus(); await page.waitForTimeout(150);
  ok('sheets note', await page.evaluate(() => (K.db.get('sheets', window.__sh).notes || {}).A1 === 'Check this' && !!document.querySelector('td.has-note')));

  /* Slides */
  await page.evaluate(() => { const d = K.db.create('decks', { title: 'QA deck', theme: 'light', accent: '#2f5bea', slides: [{ id: 's1', layout: 'title', title: 'T', body: '', body2: '', notes: '' }, { id: 's2', layout: 'quote', title: 'Ana', body: 'Quote', body2: '', notes: 'n' }, { id: 's3', layout: 'content', title: 'Hidden', body: '- x', body2: '', notes: '', hidden: true }, { id: 's4', layout: 'content', title: 'End', body: '- y', body2: '', notes: '' }] }); window.__deck = d.id; });
  await go('#/slides/' + await page.evaluate(() => window.__deck), 500);
  ok('slides quote + hidden thumbs', await page.evaluate(() => document.querySelectorAll('.thumb.hid').length === 1 && !!document.querySelector('.slide.l-quote')));
  await page.evaluate(() => K.apps.slides.present(K.db.get('decks', window.__deck), 0));
  await page.waitForTimeout(300);
  ok('present skips hidden', await page.evaluate(() => document.querySelector('.present [data-n]').textContent === '1 / 3'));
  await page.keyboard.press('g'); await page.waitForTimeout(150);
  ok('present overview grid', await page.evaluate(() => document.querySelectorAll('.pgrid .pg-t').length === 3));
  await page.keyboard.press('Escape'); await page.keyboard.press('l'); await page.waitForTimeout(100);
  ok('laser toggle', await page.evaluate(() => document.querySelector('.present').classList.contains('laser-on')));
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  ok('present closed', await page.evaluate(() => !document.querySelector('.present')));

  /* Tools */
  await go('#/tools/case', 400);
  ok('tools more button', await page.evaluate(() => !!document.querySelector('[data-tmore]')));
  await page.click('[data-tmore]'); await page.waitForTimeout(100);
  await page.evaluate(() => { K.ui.prompt = async () => 'Mine'; });
  await runMenu('Save inputs as preset'); await closeMenus();
  ok('tools preset', await page.evaluate(() => ((K.db.settings.toolPresets || {}).case || []).length === 1));
  await page.click('[data-tmore]'); await page.waitForTimeout(100);
  await runMenu('Copy link with these inputs'); await closeMenus();
  const link = await page.evaluate(() => window.__copied || '');
  ok('tools link', /#\/tools\/case\?v=/.test(link), link.slice(-60));
  await page.fill('textarea[name="t"]', 'something new'); await page.waitForTimeout(2600);
  ok('tools history', await page.evaluate(() => ((K.db.settings.toolHist || {}).case || []).length >= 1));
  await page.goto(link); await page.waitForTimeout(1500);
  ok('tools link restores inputs', await page.evaluate(() => document.querySelector('textarea[name="t"]').value === 'Hello wonderful world'));
  await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.keyboard.press('j'); await page.waitForTimeout(300);
  ok('tools J next', await page.evaluate(() => location.hash !== '' && !/case\?/.test(location.hash)), await page.evaluate(() => location.hash));

  /* Calculator everyday tab */
  await go('#/calculator', 400);
  const ev = await page.evaluate(() => { const b = document.querySelector('[data-t="every"]'); if (!b) return 'no tab'; b.click(); return 'ok'; });
  await page.waitForTimeout(200);
  ok('calculator everyday tab', ev === 'ok' && await page.evaluate(() => document.querySelectorAll('#view .card').length >= 6), ev);

  console.log(res.join('\n'));
  console.log('PASS', res.filter((x) => x.startsWith('PASS')).length, '/', res.length);
  console.log('ERRORS', errs.length); errs.slice(0, 15).forEach((e) => console.log(e));
  await browser.close();
  process.exit(res.some((x) => x.startsWith('FAIL')) || errs.length ? 1 : 0);
})();

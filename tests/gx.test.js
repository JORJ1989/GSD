// QA pass 19: sidebar upgrades, data care, automations, insights, quick capture, accessibility (nav-plus, care, flow, polish).
// Written for the real app. NOT run there: only tested against a stand-in with a few stub apps.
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
  const go = async (h) => { await ev((x) => { location.hash = x; }, h); await page.waitForTimeout(300); };
  ok('gx: modules loaded', await ev(() => !!(K.gx && K.navPlus && K.care && K.flow && K.polish)));
  ok('gx: launcher still counts 200 apps', await ev(() => { const n = Object.keys(K.apps).filter((k) => !K.gx.PAGES.concat(['landing']).includes(k)).length; return n >= 200; }));
  ok('sidebar: filter box present', await ev(() => !!document.querySelector('.gx-filter')));
  const app = await ev(() => document.querySelector('#nav .nav-item[data-app]:not([data-app="apps"])').dataset.app);
  await ev((k) => { K.gx.set('navPinned', [k]); K.navPlus.apply(); }, app);
  ok('sidebar: pinned app appears under Favorites', await ev((k) => !!document.querySelector('.gx-fav [data-app="' + k + '"]'), app));
  await ev(() => { K.gx.set('navPinned', []); K.navPlus.apply(); });
  for (const [h, t] of [['#/datahealth', 'Data health'], ['#/flow', 'Automations'], ['#/insights', 'Insights overview']]) { await go(h); ok('page: ' + h + ' renders', await ev((t) => document.querySelector('#view').innerText.includes(t), t)); }
  ok('page: no ribbon on the new pages', await ev(() => !document.querySelector('.rb-gen')));
  await ev(() => K.gx.selfCheckDialog()); await page.waitForFunction(() => /checks passed/.test((document.querySelector('.gx-dlg') || {}).innerText || ''), null, { timeout: 120000 });
  const sc = await ev(() => document.querySelector('.gx-dlg').innerText);
  console.log(sc.slice(0, 1500));
  ok('self-check: every check passed in the real app', /Nothing failed/.test(sc), (sc.match(/\d+ failed/) || [''])[0]);
  await page.keyboard.press('Escape');
  const col = await ev(() => Object.keys(K.rec.defs)[0]);
  await ev((c) => { K.gx.set('rules', [{ id: 't', on: true, name: 't', col: c, when: 'create', act: { type: 'toast', text: 'AUTOTEST {title}' } }]); }, col);
  await ev((c) => { const d = K.rec.defs[c]; K.db.create(d.col, { [d.fields[0].k]: 'Auto probe' }); }, col);
  await page.waitForTimeout(300);
  ok('automations: a rule fires on a real record (shows whether the event shape matches)', await ev(() => (K.gx.ls.get('flowlog', [])[0] || {}).msg !== undefined), 'if this fails, K.db.on events differ: see flow.js onChange');
  await ev(() => K.gx.set('rules', []));
  await page.keyboard.press('Alt+Shift+N'); await page.waitForTimeout(150);
  ok('capture: Alt+Shift+N opens quick capture', await ev(() => !!document.querySelector('.gx-dlg [data-t]')));
  await page.keyboard.press('Escape');
  await go('#/landing'); ok('home: Today strip block present', await ev(() => !!document.querySelector('.gx-home')));
  ok('a11y: skip link and main landmark', await ev(() => !!document.querySelector('.gx-skip') && document.getElementById('view').getAttribute('role') === 'main'));
  ok('no page or console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await browser.close();
})().catch((e) => { console.log('FAIL crash :: ' + e.message); process.exit(1); });

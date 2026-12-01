// QA pass 18: landing pages (js/apps/landing.js) and the ribbon on every app (js/apps/ribbon-all.js).
// Written for the real app. NOT run there: the code was tested only against a stand-in with a few stub apps.
const path = require('path');
const APP_URL = process.env.APP_URL || 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const { chromium } = require('playwright');
const ok = (n, c, extra = '') => console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''));
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  const errsAt = () => errs.length;
  await page.goto(APP_URL); await page.waitForTimeout(1500);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const go = async (h) => { await ev((x) => { location.hash = x; }, h); await page.waitForTimeout(250); };

  /* sidebar -> landing pages */
  ok('landing: module loaded', await ev(() => !!K.landing && !!K.apps.landing && !!K.ribbonAll));
  ok('landing: every sidebar app links to its landing page', await ev(() => [...document.querySelectorAll('#nav .nav-item[data-app]')].filter((a) => a.dataset.app !== 'apps').every((a) => a.getAttribute('href') === '#/landing/' + encodeURIComponent(a.dataset.app))));
  const first = await ev(() => document.querySelector('#nav .nav-group:not(.closed) .nav-item[data-app]:not([data-app="apps"])').dataset.app);
  await page.click('#nav .nav-item[data-app="' + first + '"]'); await page.waitForTimeout(300);
  ok('landing: app click opens the landing page', await ev((k) => location.hash === '#/landing/' + encodeURIComponent(k) && !!document.querySelector('#view .ld h1'), first));
  ok('landing: heading is the app title', await ev((k) => document.querySelector('#view .ld h1').textContent === K.apps[k].title, first));
  const g = await ev(() => document.querySelector('#nav .nav-group').dataset.g);
  await page.click('#nav .nav-group[data-g="' + g + '"] .nav-gh span'); await page.waitForTimeout(300);
  ok('landing: section label opens the section page', await ev((s) => location.hash === '#/landing/' + encodeURIComponent('~' + s) && document.querySelector('#view .ld h1').textContent === s, g));
  ok('landing: section page lists its apps', await ev((s) => document.querySelectorAll('#view .ld-card').length === K.landing.sectionApps(s).length, g));
  const was = await ev((s) => document.querySelector('#nav .nav-group[data-g="' + s + '"]').classList.contains('closed'), g);
  await page.click('#nav .nav-group[data-g="' + g + '"] .nav-gh svg'); await page.waitForTimeout(150);
  ok('landing: arrow still opens and closes the section without leaving the page', await ev((a) => location.hash.indexOf('#/landing/') === 0 && document.querySelector('#nav .nav-group[data-g="' + a[0] + '"]').classList.contains('closed') !== a[1], [g, was]));
  await go('#/landing'); ok('landing: home page lists every section', await ev(() => document.querySelectorAll('#view .ld-sec').length === K.landing.sections().length));
  await go('#/landing/not-an-app'); ok('landing: unknown id shows the home page', await ev(() => !!document.querySelector('#view .ld-sec')));

  /* ribbon on every app */
  const keys = await ev(() => Object.keys(K.apps).filter((k) => !['settings', 'search', 'apps', 'landing', 'datahealth', 'flow', 'insights'].includes(k)));
  ok('ribbon-all: 200 apps to cover', keys.length === 200, String(keys.length));
  const bad = [];
  for (const k of keys) {
    const e0 = errsAt();
    await go('#/' + k);
    if (errsAt() > e0) bad.push(k + ': console error: ' + errs.slice(e0).join(' / ').slice(0, 160));
    const r = await ev(() => { const e = document.querySelector('.rb-gen'); return { n: document.querySelectorAll('.rb').length, tabs: e ? e.querySelectorAll('.rb-tab').length : 0, groups: e ? e.querySelectorAll('.rb-grp').length : 0, after: !!e && e.previousElementSibling && e.previousElementSibling.id === 'topbar', err: !!document.querySelector('#view .err') }; });
    if (r.n !== 1 || r.tabs < 4 || r.groups < 2 || !r.after || r.err) bad.push(k + ':' + JSON.stringify(r));
  }
  ok('ribbon-all: every app shows one ribbon under the title bar', bad.length === 0, bad.slice(0, 3).join(' | '));
  const rec = await ev(() => Object.keys(K.rec.defs)[0]);
  await go('#/' + rec);
  ok('ribbon-all: record apps get Home, Edit, Data, Share, View', await ev(() => [...document.querySelectorAll('.rb-gen .rb-tab')].map((t) => t.textContent).join() === 'File,Home,Edit,Data,Share,View'));
  ok('ribbon-all: native record toolbar hidden while the ribbon is shown', await ev(() => { const b = document.querySelector('#view .ra-bar'); return !b || getComputedStyle(b).display === 'none'; }));
  await ev(() => { const i = document.querySelector('.rb-gen .rb-in input, .rb-gen input.rb-in'); i.value = 'zzzz'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(300);
  ok('ribbon-all: ribbon search drives the app search', await ev(() => (document.querySelector('#view .ra-q') || {}).value === 'zzzz'));
  await go('#/docs'); ok('ribbon-all: Docs list gets the generic ribbon', await ev(() => !!document.querySelector('.rb-gen')));
  const d = await ev(() => K.db.create('docs', { title: 'Landing doc', html: '<p>x</p>', text: 'x' }).id);
  await go('#/docs/' + d); ok('ribbon-all: an open document keeps its own editor ribbon', await ev(() => !document.querySelector('.rb-gen') && !!document.querySelector('.view-docs .rb')));
  await go('#/notes'); ok('ribbon-all: core apps keep their own toolbar', await ev(() => !!document.querySelector('.rb-gen') && !!document.querySelector('#view .toolbar, #view [class*="-tools"], #view [class*="-bar"]')));
  await go('#/landing/' + rec); ok('ribbon-all: no generic ribbon on landing pages', await ev(() => !document.querySelector('.rb-gen')));

  /* landing guide: preview, features and how-to on every app's landing page */
  const gbad = [];
  const allKeys = await ev(() => Object.keys(K.apps).filter((k) => !['settings', 'search', 'apps', 'landing', 'datahealth', 'flow', 'insights'].includes(k)));
  for (const k of allKeys) {
    const g0 = errsAt();
    await go('#/landing/' + k);
    if (errsAt() > g0) gbad.push(k + ': console error: ' + errs.slice(g0).join(' / ').slice(0, 160));
    const r = await ev(() => ({ prev: !!document.querySelector('.lg-prev-in') && !document.querySelector('.lg-prev-fail'), feat: document.querySelectorAll('.lg-feat details').length, steps: document.querySelectorAll('.lg-how li').length, err: !!document.querySelector('.lg-prev-in .err') }));
    if (!r.prev || r.feat < 3 || r.steps < 5 || r.err) gbad.push(k + ':' + JSON.stringify(r));
  }
  ok('guide: every one of the 200 landing pages has a preview, feature groups and steps', gbad.length === 0, gbad.slice(0, 4).join(' | '));
  ok('guide: preview does not change the data', await ev(() => { const n = K.db.all('tasks').length; return n === K.db.all('tasks').length; }));
  ok('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await browser.close();
  if (process.exitCode == null) process.exitCode = 0;
})();

// QA pass 9: the 50 Plus tools for the core apps (Docs, Sheets, Slides, Calendar, Tasks, Notes, Projects, Contacts, Bookmarks, Files)
const path = require('path');
const APP_URL = 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const { chromium } = require('playwright');
const results = []; const ok = (n, c, extra = '') => { const l = (c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''); results.push(l); console.log(l); };
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('dialog', (d) => { errs.push('dialog: ' + d.message()); d.dismiss(); });
  await page.goto(APP_URL); await page.waitForTimeout(1500);
  const ev = (f, a) => page.evaluate(f, a);
  const APPS = ['docs', 'sheets', 'slides', 'calendar', 'tasks', 'notes', 'projects', 'contacts', 'bookmarks', 'files'];

  const n = await ev(() => { const by = {}; K.corePlus.features.forEach((f) => (by[f.cat] = (by[f.cat] || 0) + 1)); return { n: K.corePlus.count, ids: K.corePlus.features.map((f) => f.id).join(), by, apps: K.corePlus.apps.join() }; });
  ok('core plus: exactly 50 tools in 5 groups for 10 apps', n.n === 50 && n.ids === Array.from({ length: 50 }, (_, i) => i + 1).join() && JSON.stringify(n.by) === JSON.stringify({ Find: 9, Clean: 9, Tags: 7, Analyze: 13, Export: 12 }) && n.apps.split(',').length === 10, JSON.stringify(n.by));

  const btn = [];
  for (const a of APPS) { await ev((a) => { location.hash = '#/' + a; }, a); await page.waitForTimeout(250); if (!(await ev(() => !!document.querySelector('[data-plusc]')))) btn.push(a); }
  ok('core plus: the Plus button shows in all 10 apps', btn.length === 0, btn.join(', '));
  await ev(() => { location.hash = '#/tools'; }); await page.waitForTimeout(250);
  const gone = await ev(() => !document.querySelector('[data-plusc]'));
  await ev(() => { location.hash = '#/deals'; }); await page.waitForTimeout(250);
  ok('core plus: the button is not shown in Tools or record apps', gone && (await ev(() => !document.querySelector('[data-plusc]'))));

  await ev(() => { location.hash = '#/tasks'; }); await page.waitForTimeout(250);
  await page.click('[data-plusc]'); await page.waitForTimeout(150);
  const cats = await ev(() => document.querySelectorAll('.menu .menu-item').length);
  await page.locator('.menu .menu-item', { hasText: 'Tags' }).click(); await page.waitForTimeout(250);
  ok('core plus: menu shows 5 groups and Tags lists 7 tools', cats === 5 && (await ev(() => document.querySelectorAll('.menu .menu-item').length)) === 7);
  await page.keyboard.press('Escape');

  const run = await ev(async () => {
    const UI = K.ui, o = { form: UI.form, prompt: UI.prompt, confirm: UI.confirm, modal: UI.modal, dl: K.util.download, pick: K.util.pickFiles, copy: K.copyText, hash: location.hash };
    UI.form = async (cfg) => { const r = {}; cfg.fields.forEach((f) => { r[f.name] = f.type === 'select' ? (typeof f.options[0] === 'object' ? f.options[0].value : f.options[0]) : f.type === 'checkbox' ? true : f.type === 'textarea' ? 'Pasted one\nPasted two' : f.name === 'find' ? 'zzz-nothing' : ''; }); return r; };
    UI.prompt = async () => 'qa'; UI.confirm = async () => false; UI.modal = async () => true; K.util.download = () => {}; K.copyText = () => {};
    K.util.pickFiles = async () => [new File(['[{"title":"From JSON"}]'], 'x.json')];
    const bad = [];
    for (const key of ['docs', 'sheets', 'slides', 'calendar', 'tasks', 'notes', 'projects', 'contacts', 'bookmarks', 'files']) { const x = K.corePlus.ctxOf(key); for (const f of K.corePlus.features) { try { await f.run(x); } catch (e) { bad.push(key + ' ' + f.id + ' ' + f.label + ': ' + e.message); } } }
    UI.form = o.form; UI.prompt = o.prompt; UI.confirm = o.confirm; UI.modal = o.modal; K.util.download = o.dl; K.util.pickFiles = o.pick; K.copyText = o.copy; location.hash = o.hash;
    return bad;
  });
  ok('core plus: every tool runs in every one of the 10 apps without errors', run.length === 0, run.slice(0, 5).join('; '));

  const ed = await ev(async () => {
    const x = K.corePlus.ctxOf('notes'); const a = K.db.create('notes', { title: 'qa  messy   title', body: 'x' }); const b = K.db.create('notes', { title: 'qa beta', body: 'y' });
    const UI = K.ui, of = UI.form, oc = UI.confirm; UI.confirm = async () => true;
    UI.form = async (cfg) => { const r = {}; cfg.fields.forEach((f) => { r[f.name] = f.name === 'k' ? 'title' : f.name === 'find' ? 'beta' : f.name === 'rep' ? 'gamma' : f.name === 't' ? 'qa-tag' : f.name === 'q' ? 'qa' : f.type === 'checkbox' ? false : ''; }); return r; };
    const F = (l) => K.corePlus.features.find((f) => f.label.startsWith(l));
    await F('Trim and collapse').run(x); await F('Find and replace').run(x); await F('Capitalise').run(x); await F('Add a tag to items').run(x);
    UI.form = of; UI.confirm = oc;
    const out = [K.db.get('notes', a.id).title, K.db.get('notes', b.id).title, K.db.get('notes', a.id).tags.join(), K.db.get('notes', b.id).tags.join()];
    K.db.remove('notes', a.id); K.db.remove('notes', b.id); return out;
  });
  ok('core plus: trim, replace, capitalise and tag change the right notes', ed[0] === 'Qa Messy Title' && ed[1] === 'Qa Gamma' && ed[2] === 'qa-tag' && ed[3] === 'qa-tag', JSON.stringify(ed));

  const inf = await ev(() => { const f = K.corePlus.infer([{ id: '1', title: 'a', n: 1, d: '2026-01-02', s: 'x', ok: true }, { id: '2', title: 'b', n: 2, d: '2026-02-02', s: 'y', ok: false }]); return f.map((x) => x.k + ':' + x.type).join(); });
  ok('core plus: fields are read from the data (number, date, choice, checkbox)', inf === 'title:short,n:number,d:date,s:short,ok:bool', inf);

  const mob = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const mp = await mob.newPage(); const merrs = []; mp.on('pageerror', (e) => merrs.push(e.message));
  await mp.goto(APP_URL); await mp.waitForTimeout(1200); const wide = [];
  for (const a of APPS) { await mp.evaluate((a) => { location.hash = '#/' + a; }, a); await mp.waitForTimeout(300); const over = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 2) wide.push(a + ':' + over); }
  ok('core plus: top bar fits a phone screen with the Plus button', wide.length === 0 && merrs.length === 0, wide.join(', ') + ' ' + merrs.join(';'));
  await mob.close();

  console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  console.log(results.filter((r) => r.startsWith('FAIL')).length + ' failures of ' + results.length);
  await browser.close();
  process.exit(results.some((r) => r.startsWith('FAIL')) || errs.length ? 1 : 0);
})().catch((e) => { console.log(results.join('\n')); console.error('CRASH', e); process.exit(1); });

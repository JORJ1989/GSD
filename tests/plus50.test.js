// QA pass 8: the 100 shared "Plus" tools available in every record app
const path = require('path');
const APP_URL = 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const { chromium } = require('playwright');
const results = []; const ok = (n, c, extra = '') => { const l = (c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''); results.push(l); console.log(l); };
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('dialog', (d) => { errs.push('dialog: ' + d.message()); d.dismiss(); });
  await page.goto(APP_URL); await page.waitForTimeout(1500);
  const ev = (f, a) => page.evaluate(f, a);

  /* 1. The feature list */
  const c = await ev(() => { const by = {}; K.rec.plus.features.forEach((f) => (by[f.cat] = (by[f.cat] || 0) + 1)); return { n: K.rec.plus.count, ids: K.rec.plus.features.map((f) => f.id).join(), by }; });
  ok('plus: 100 tools (50 + 50) in 10 groups', c.n === 100 && c.ids === Array.from({ length: 100 }, (_, i) => i + 1).join() && JSON.stringify(c.by) === JSON.stringify({ Select: 7, Edit: 16, Analyze: 12, Export: 10, View: 5, Dates: 9, Numbers: 9, Fields: 10, Reports: 12, Tidy: 10 }), JSON.stringify(c.by));

  /* 2. Every record app shows the Plus button, in list and table view */
  const btns = await ev(() => { const bad = []; Object.values(K.rec.defs).forEach((d) => { ['list', 'table'].forEach((v) => { d.api.st.view = v; location.hash = '#/' + d.key; K.shell.render(); if (!document.querySelector('#view .ra-bar [data-plus]')) bad.push(d.key + ':' + v); if (document.querySelector('#view .err')) bad.push(d.key + ':err'); }); }); return bad; });
  ok('plus: all 187 record apps show the Plus button without errors', btns.length === 0, btns.slice(0, 8).join(', '));

  /* 3. The Plus menu opens with five categories and each opens its features */
  await ev(() => { K.rec.defs.expenses.api.st.view = 'table'; location.hash = '#/expenses'; K.shell.render(); });
  await page.waitForTimeout(200);
  await page.click('.ra-bar [data-plus]'); await page.waitForTimeout(150);
  const cats = await ev(() => document.querySelectorAll('.menu .menu-item').length);
  await page.locator('.menu .menu-item', { hasText: 'Analyze' }).click(); await page.waitForTimeout(250);
  const items = await ev(() => document.querySelectorAll('.menu .menu-item').length);
  ok('plus: menu shows 10 categories, and Analyze lists its 12 tools', cats === 10 && items === 12, cats + ' / ' + items);
  await page.keyboard.press('Escape');

  /* 4. Every feature runs without throwing, with the dialogs answered automatically */
  const run = await ev(async () => {
    const UI = K.ui, o = { form: UI.form, prompt: UI.prompt, confirm: UI.confirm, modal: UI.modal, dl: K.util.download, pick: K.util.pickFiles, copy: K.copyText };
    const snap = JSON.stringify(K.db.data.expenses);
    UI.form = async (cfg) => { const r = {}; cfg.fields.forEach((f) => { r[f.name] = f.type === 'select' ? (typeof f.options[0] === 'object' ? f.options[0].value : f.options[0]) : f.type === 'checkbox' ? true : f.type === 'textarea' ? 'Pasted one\nPasted two' : f.name === 'find' ? 'a' : ''; }); return r; };
    UI.prompt = async () => 'qa'; UI.confirm = async () => false; UI.modal = async () => true;
    K.util.download = () => {}; K.copyText = () => {}; K.util.pickFiles = async () => [new File(['[{"title":"From JSON","amount":3}]'], 'x.json')];
    const d = K.rec.defs.expenses; const x = K.rec.plus.ctxOf(d, d.api); const bad = [];
    for (const f of K.rec.plus.features) { try { await f.run(x); } catch (e) { bad.push(f.id + ' ' + f.label + ': ' + e.message); } }
    UI.form = o.form; UI.prompt = o.prompt; UI.confirm = o.confirm; UI.modal = o.modal; K.util.download = o.dl; K.util.pickFiles = o.pick; K.copyText = o.copy;
    return { bad, same: snap === JSON.stringify(K.db.data.expenses) };
  });
  ok('plus: all 100 tools run without errors', run.bad.length === 0, run.bad.join('; '));

  /* 5. Archive hides items and the toggle shows them again */
  const arch = await ev(() => {
    const d = K.rec.defs.invoices; d.api.st.q = ''; d.api.st.f = {}; d.api.st.tag = '';
    const a = d.api.items().length; const it = d.api.items()[0];
    K.db.update('invoices', it.id, { archived: true });
    const b = d.api.items().length;
    K.rec.plus.settings('invoices').showArchived = true; const c2 = d.api.items().length;
    K.rec.plus.settings('invoices').showArchived = false; K.db.update('invoices', it.id, { archived: false });
    return [a, b, c2, d.api.items().length].join();
  });
  const [a0, a1, a2, a3] = arch.split(',').map(Number);
  ok('plus: archived items are hidden, shown on demand and restored', a1 === a0 - 1 && a2 === a0 && a3 === a0, arch);

  /* 6. Find and replace, title case and prefix act on the selection */
  const ed = await ev(async () => {
    const d = K.rec.defs.expenses; const x = K.rec.plus.ctxOf(d, d.api);
    const a = K.db.create('expenses', { title: 'qa  alpha   item' }); const b = K.db.create('expenses', { title: 'qa beta' });
    d.api.st.sel.clear(); d.api.st.sel.add(a.id); d.api.st.sel.add(b.id); d.api.st.q = ''; d.api.st.f = {}; d.api.st.tag = '';
    const UI = K.ui, of = UI.form; UI.form = async (cfg) => { const r = {}; cfg.fields.forEach((f) => { r[f.name] = f.name === 'k' ? (cfg.title === 'Find and replace' ? 'title' : f.options[0].value) : f.name === 'find' ? 'beta' : f.name === 'rep' ? 'gamma' : f.type === 'checkbox' ? false : ''; }); return r; };
    const F = (n) => K.rec.plus.features.find((f) => f.label.startsWith(n));
    await F('Find and replace').run(x); await F('Capitalise').run(x); await F('Clean up titles').run(x);
    UI.form = of;
    const out = [K.db.get('expenses', a.id).title, K.db.get('expenses', b.id).title];
    K.db.remove('expenses', a.id); K.db.remove('expenses', b.id); d.api.st.sel.clear();
    return out;
  });
  ok('plus: find and replace, title case and clean-up change titles', ed[0] === 'Qa Alpha Item' && ed[1] === 'Qa Gamma', JSON.stringify(ed));

  /* 7. View options change the page */
  const vo = await ev(async () => {
    const d = K.rec.defs.expenses; const x = K.rec.plus.ctxOf(d, d.api); d.api.st.view = 'table'; location.hash = '#/expenses'; K.shell.render();
    const F = (n) => K.rec.plus.features.find((f) => f.label.startsWith(n));
    await F('Compact density').run(x); await F('Striped').run(x);
    const classes = document.querySelector('#view .ra').className;
    const UI = K.ui, of = UI.form; UI.form = async (cfg) => { const r = {}; cfg.fields.forEach((f, i) => { r[f.name] = i !== 0; }); return r; };
    await F('Choose table columns').run(x); UI.form = of;
    const ths = Array.from(document.querySelectorAll('#view .ra-table thead th')); const hidden = ths.filter((t) => t.style.display === 'none').length;
    await F('Reset these view').run(x);
    return { classes, hidden, after: document.querySelector('#view .ra').className };
  });
  ok('plus: density, stripes and column choice apply, and reset clears them', /plus-compact/.test(vo.classes) && /plus-zebra/.test(vo.classes) && vo.hidden === 1 && !/plus-compact|plus-zebra/.test(vo.after), JSON.stringify(vo));

  /* 8. Analysis reports open with content */
  const rep = await ev(async () => {
    const UI = K.ui, om = UI.modal, of = UI.form; const seen = [];
    UI.modal = async (cfg) => { seen.push([cfg.title, String(cfg.body).length]); return true; };
    UI.form = async (cfg) => { const r = {}; cfg.fields.forEach((f) => { r[f.name] = f.type === 'select' ? (typeof f.options[0] === 'object' ? f.options[0].value : f.options[0]) : ''; }); return r; };
    const d = K.rec.defs.expenses; d.api.st.q = ''; d.api.st.f = {}; d.api.st.tag = ''; const x = K.rec.plus.ctxOf(d, d.api);
    for (const f of K.rec.plus.features.filter((y) => y.cat === 'Analyze')) await f.run(x);
    UI.modal = om; UI.form = of; return seen;
  });
  ok('plus: analysis tools open reports with content', rep.length >= 8 && rep.every(([, n]) => n > 80), rep.map((r) => r[0]).join(' | '));

  /* 9. Phone layout still fits with the extra button */
  const mob = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const mp = await mob.newPage(); const merrs = []; mp.on('pageerror', (e) => merrs.push(e.message));
  await mp.goto(APP_URL); await mp.waitForTimeout(1200);
  const wide = [];
  for (const r of ['expenses', 'invoices', 'deals', 'leads', 'orders', 'sleep', 'wardrobe', 'pantry']) { await mp.evaluate((r) => { K.rec.defs[r].api.st.view = 'table'; location.hash = '#/' + r; }, r); await mp.waitForTimeout(300); const over = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 2) wide.push(r + ':' + over); }
  ok('plus: record apps fit a phone screen with the Plus button', wide.length === 0 && merrs.length === 0, wide.join(', ') + ' ' + merrs.join(';'));
  await mob.close();

  console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  console.log(results.filter((r) => r.startsWith('FAIL')).length + ' failures of ' + results.length);
  await browser.close();
  process.exit(results.some((r) => r.startsWith('FAIL')) || errs.length ? 1 : 0);
})().catch((e) => { console.log(results.join('\n')); console.error('CRASH', e); process.exit(1); });

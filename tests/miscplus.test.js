// QA pass 10: the 150 Plus tools for the Calculator, Tools and Dashboard (50 each)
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
  const APPS = ['calculator', 'tools', 'dashboard'];

  const n = await ev(() => { const o = {}; Object.entries(K.miscPlus.apps).forEach(([k, a]) => (o[k] = a.F.length)); return { total: K.miscPlus.count, o, ids: Object.values(K.miscPlus.apps).every((a) => a.F.map((f) => f.id).join() === Array.from({ length: a.F.length }, (_, i) => i + 1).join()) }; });
  ok('misc plus: 50 tools each for Calculator, Tools and Dashboard (150)', n.total === 150 && n.o.calculator === 50 && n.o.tools === 50 && n.o.dashboard === 50 && n.ids, JSON.stringify(n));

  const btn = [];
  for (const a of APPS) { await ev((a) => { location.hash = '#/' + a; }, a); await page.waitForTimeout(300); if (!(await ev(() => !!document.querySelector('[data-plusm]')))) btn.push(a); }
  ok('misc plus: the Plus button shows in all 3 apps', btn.length === 0, btn.join(', '));
  await ev(() => { location.hash = '#/tasks'; }); await page.waitForTimeout(250);
  ok('misc plus: the button is gone in other apps and the core button does not show here', await ev(() => !document.querySelector('[data-plusm]')));
  await ev(() => { location.hash = '#/calculator'; }); await page.waitForTimeout(250);
  ok('misc plus: the core Plus button is not shown in the Calculator', await ev(() => !document.querySelector('[data-plusc]')));

  for (const [a, first] of [['calculator', 'History'], ['tools', 'Find tools'], ['dashboard', 'Widgets']]) {
    await ev((a) => { location.hash = '#/' + a; }, a); await page.waitForTimeout(300);
    await page.click('[data-plusm]'); await page.waitForTimeout(150);
    const c = await ev(() => document.querySelectorAll('.menu .menu-item').length);
    await page.locator('.menu .menu-item', { hasText: first }).first().click(); await page.waitForTimeout(250);
    const sub = await ev(() => document.querySelectorAll('.menu .menu-item').length);
    ok('misc plus: ' + a + ' menu has 5 groups and a group lists its tools', c === 5 && sub >= 8, c + ' groups, ' + sub + ' tools');
    await page.keyboard.press('Escape');
  }

  const run = await ev(async () => {
    const UI = K.ui, o = { form: UI.form, prompt: UI.prompt, confirm: UI.confirm, modal: UI.modal, dl: K.util.download, pick: K.util.pickFiles, copy: K.copyText, hash: location.hash, print: window.print };
    const val = (f) => (f.type === 'select' ? (Array.isArray(f.options[0]) ? f.options[0][0] : typeof f.options[0] === 'object' ? f.options[0].value : f.options[0]) : f.type === 'checkbox' ? !!f.value : f.value !== undefined && f.value !== '' ? f.value : f.type === 'number' ? 2 : 'abc');
    UI.form = async (cfg) => { const r = {}; cfg.fields.forEach((f) => { r[f.name] = val(f); }); return r; };
    UI.prompt = async (a, b) => b || 'qa'; UI.confirm = async () => false; K.util.download = () => {}; K.copyText = () => {}; window.print = () => {};
    const out = []; UI.modal = async (cfg) => { out.push(cfg.body); return true; };
    K.util.pickFiles = async () => [new File(['[]'], 'x.json')];
    const bad = [];
    for (const key of ['calculator', 'tools', 'dashboard']) { const x = K.miscPlus.ctx[key](); for (const f of K.miscPlus.apps[key].F) { try { await f.run(x); } catch (e) { bad.push(key + ':' + f.id + ' ' + f.label + ': ' + e.message); } } }
    const junk = out.filter((h) => /undefined|NaN|\[object/.test(h)).length;
    UI.form = o.form; UI.prompt = o.prompt; UI.confirm = o.confirm; UI.modal = o.modal; K.util.download = o.dl; K.util.pickFiles = o.pick; K.copyText = o.copy; window.print = o.print; location.hash = o.hash;
    return { bad, junk, reports: out.length };
  });
  ok('misc plus: every one of the 150 tools runs without errors', run.bad.length === 0, run.bad.slice(0, 5).join('; '));
  ok('misc plus: results never show undefined, NaN or [object]', run.junk === 0, run.junk + ' of ' + run.reports);

  const calc = await ev(async () => {
    const UI = K.ui, of = UI.form, om = UI.modal; let html = '';
    UI.modal = async (c) => { html = c.body; return true; };
    const F = (id) => K.miscPlus.apps.calculator.F.find((f) => f.label === id);
    const x = K.miscPlus.ctx.calculator();
    UI.form = async () => ({ n: 360, b: 2 }); await F('Prime check and factors…').run(x); const p = html;
    UI.form = async () => ({ p: 15000, r1: 5.5, y1: 5, r2: 4.9, y2: 7 }); await F('Compare two loans…').run(x); const l = html;
    UI.form = async () => ({ t: 'MCMXCIV' }); await F('Roman numerals…').run(x); const r = html;
    UI.form = async () => ({ a: 30, u: 'degrees' }); await F('Trig values of an angle…').run(x); const t = html;
    UI.form = of; UI.modal = om;
    return { p: /2\^3/.test(p) && /3\^2/.test(p), l: /286\.52/.test(l), r: /1994/.test(r), t: /0\.5/.test(t) };
  });
  ok('misc plus: calculator maths is right (factors, loan payment, Roman numeral, sine)', calc.p && calc.l && calc.r && calc.t, JSON.stringify(calc));

  const hist = await ev(async () => {
    const x = K.miscPlus.ctx.calculator(), UI = K.ui, of = UI.form, om = UI.modal; UI.modal = async () => true;
    K.db.setSetting('calcHistory', [{ e: '1+1', r: 2 }, { e: '2+2', r: 4 }, { e: '1+1', r: 2 }]);
    const F = (l) => K.miscPlus.apps.calculator.F.find((f) => f.label === l);
    await F('Remove duplicate history entries').run(x); const a = K.db.settings.calcHistory.length;
    UI.form = async () => ({ t: '3*3\n10/4\nnonsense(' }); await F('Import expressions from text…').run(x); const b = K.db.settings.calcHistory.length;
    UI.form = async () => ({ n: 1 }); await F('Keep only the latest entries…').run(x); const c = K.db.settings.calcHistory.length;
    UI.form = of; UI.modal = om; K.db.setSetting('calcHistory', []);
    return [a, b, c];
  });
  ok('misc plus: history tools de-duplicate, import and trim', hist.join() === '2,4,1', hist.join());

  const tl = await ev(async () => {
    const x = K.miscPlus.ctx.tools(), UI = K.ui, of = UI.form, om = UI.modal, oc = UI.confirm; UI.modal = async () => true; UI.confirm = async () => true;
    const F = (l) => K.miscPlus.apps.tools.F.find((f) => f.label === l);
    const before = (K.db.settings.toolFavs || []).slice();
    const cat = K.TOOLS[0].cat; UI.form = async () => ({ c: cat }); await F('Favorite a whole category…').run(x);
    const added = K.db.settings.toolFavs.length;
    await F('Remove all favorites').run(x); const removed = (K.db.settings.toolFavs || []).length;
    await F('Self-test: run every tool').run(x);
    UI.form = of; UI.modal = om; UI.confirm = oc; K.db.setSetting('toolFavs', before);
    return { added: added >= 1, removed };
  });
  ok('misc plus: tools favorites can be added by category and cleared', tl.added && tl.removed === 0, JSON.stringify(tl));

  const db = await ev(async () => {
    const x = K.miscPlus.ctx.dashboard(), UI = K.ui, of = UI.form, oc = UI.confirm, om = UI.modal; UI.confirm = async () => true; UI.modal = async () => true;
    const F = (l) => K.miscPlus.apps.dashboard.F.find((f) => f.label === l);
    const ws = K.shell.ws(), orig = JSON.parse(JSON.stringify(ws.widgets || K.defaultWidgets()));
    await F('Add every missing widget').run(x); const all = K.shell.ws().widgets.length;
    await F('Remove repeated widgets').run(x);
    await F('Collapse all widgets').run(x); const col = K.shell.ws().widgets.every((w) => w.collapsed);
    await F('Expand all widgets').run(x); const exp = K.shell.ws().widgets.every((w) => !w.collapsed);
    await F('Use the Minimal layout').run(x); const min = K.shell.ws().widgets.length;
    K.db.update('workspaces', ws.id, { widgets: orig });
    UI.form = of; UI.confirm = oc; UI.modal = om;
    return { all: all >= Object.keys(K.WIDGETS).length, col, exp, min: min >= 1 && min <= 3 };
  });
  ok('misc plus: dashboard add all, collapse, expand and layout presets change the widgets', db.all && db.col && db.exp && db.min, JSON.stringify(db));

  const focus = await ev(async () => {
    const x = K.miscPlus.ctx.dashboard(), UI = K.ui, op = UI.prompt; UI.prompt = async () => 'Ship it';
    const F = (l) => K.miscPlus.apps.dashboard.F.find((f) => f.label === l);
    await F('Set today’s focus…').run(x); const a = K.db.settings.dashFocus && K.db.settings.dashFocus.text;
    await F('Mark today’s focus as done').run(x); const b = K.db.settings.dashFocus.done;
    await F('Clear today’s focus').run(x); const c = K.db.settings.dashFocus;
    UI.prompt = op; return [a, b, c];
  });
  ok('misc plus: focus set, done and clear', focus[0] === 'Ship it' && focus[1] === true && !focus[2], JSON.stringify(focus));

  const mob = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const mp = await mob.newPage(); const merrs = []; mp.on('pageerror', (e) => merrs.push(e.message));
  await mp.goto(APP_URL); await mp.waitForTimeout(1200); const wide = [];
  for (const a of APPS) { await mp.evaluate((a) => { location.hash = '#/' + a; }, a); await mp.waitForTimeout(300); const over = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 2) wide.push(a + ':' + over); }
  ok('misc plus: top bar fits a phone screen with the Plus button', wide.length === 0 && merrs.length === 0, wide.join(', ') + ' ' + merrs.join(';'));
  await mob.close();

  console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  console.log(results.filter((r) => r.startsWith('FAIL')).length + ' failures of ' + results.length);
  await browser.close();
  process.exit(results.some((r) => r.startsWith('FAIL')) || errs.length ? 1 : 0);
})().catch((e) => { console.log(results.join('\n')); console.error('CRASH', e); process.exit(1); });

// QA pass 11: the 800 Plus tools for the Docs, Sheets, Slides and Notes editors (200 each, two batches)
const path = require('path');
const APP_URL = 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const { chromium } = require('playwright');
const ok = (n, c, extra = '') => console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''));
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('dialog', (d) => { errs.push('dialog: ' + d.message()); d.dismiss(); });
  await page.goto(APP_URL); await page.waitForTimeout(1500);
  const ev = (f, a) => page.evaluate(f, a);
  const KEYS = ['docs', 'sheets', 'slides', 'notes'];

  const n = await ev(() => { const o = {}; Object.entries(K.edPlus.apps).forEach(([k, a]) => (o[k] = a.F.length)); return { total: K.edPlus.count(), o, ids: Object.values(K.edPlus.apps).every((a) => a.F.map((f) => f.id).join() === a.F.map((f, i) => i + 1).join()), cats: Object.values(K.edPlus.apps).every((a) => a.F.every((f) => a.cats.some((c) => c[0] === f.cat))) }; });
  ok('editor plus: 200 tools each for Docs, Sheets, Slides and Notes (800)', n.total >= 800 && KEYS.every((k) => n.o[k] >= 200) && n.ids && n.cats, JSON.stringify(n));

  const make = (k) => ev((k) => {
    const U = K.util, F = K.formula;
    if (k === 'docs') return K.db.create('docs', { title: 'QA doc', html: '<h1>Title</h1><p>The quick brown fox jumps over the lazy dog. It was a good day.</p><h2>Part</h2><ul><li>one</li><li>two</li></ul><table><tr><td>a</td><td>1</td></tr><tr><td>b</td><td>2</td></tr></table>', text: 'Title The quick brown fox' }).id;
    if (k === 'sheets') { const cells = {}; ['Name', 'Region', 'Sales'].forEach((v, i) => (cells[F.addr(0, i)] = v)); for (let r = 1; r <= 10; r++) { cells['A' + (r + 1)] = ['Ann', 'Bob', 'Cy'][r % 3]; cells['B' + (r + 1)] = r % 2 ? 'North' : 'South'; cells['C' + (r + 1)] = String(r * 13 % 50); } return K.db.create('sheets', { title: 'QA sheet', cells, fmt: {}, colW: {}, rows: 60, cols: 12 }).id; }
    if (k === 'slides') return K.db.create('decks', { title: 'QA deck', theme: 'light', accent: '#2f5bea', slides: [{ id: U.uid(), layout: 'title', title: 'Deck', body: 'By me', body2: '', notes: '' }, { id: U.uid(), layout: 'content', title: 'Growth', body: '- Revenue: up\n- Users: more', body2: '', notes: 'Say hi' }, { id: U.uid(), layout: 'two', title: 'Compare', body: '- a', body2: '- b', notes: '' }] }).id;
    return K.db.create('notes', { title: 'QA note', body: '# Title\n\nThe quick brown fox.\n\n- [ ] task one\n- [x] task two\n\nSee https://example.com #tag', tags: [] }).id;
  }, k);
  const ids = {}; for (const k of KEYS) ids[k] = await make(k);

  const btn = [];
  for (const k of KEYS) { await ev(([k, id]) => { location.hash = '#/' + k + '/' + id; }, [k, ids[k]]); await page.waitForTimeout(500); if (!(await ev(() => !!document.querySelector('[data-pluse]')))) btn.push(k); }
  ok('editor plus: the Plus button shows in all four editors', btn.length === 0, btn.join(', '));
  await ev(() => { location.hash = '#/tasks'; }); await page.waitForTimeout(300);
  ok('editor plus: the button is not shown outside the editors', await ev(() => !document.querySelector('[data-pluse]')));

  for (const [k, first] of [['docs', 'Import a file'], ['sheets', 'Import a file'], ['slides', 'Import a file'], ['notes', 'Import a file']]) {
    await ev(([k, id]) => { location.hash = '#/' + k + '/' + id; }, [k, ids[k]]); await page.waitForTimeout(500);
    await page.click('[data-pluse]'); await page.waitForTimeout(150);
    const c = await ev(() => document.querySelectorAll('.menu .menu-item').length);
    await page.locator('.menu .menu-item', { hasText: first }).first().click(); await page.waitForTimeout(250);
    const sub = await ev(() => document.querySelectorAll('.menu .menu-item').length);
    const expect = await ev((k) => K.edPlus.apps[k].cats.length, k === 'slides' ? 'slides' : k); /* later modules add groups, so compare with the live list */
    ok('editor plus: ' + k + ' menu lists all ' + expect + ' groups and a group lists its tools', c === expect && c >= (k === 'notes' ? 19 : 18) && sub >= 8, c + ' groups (expected ' + expect + '), ' + sub + ' tools');
    await page.keyboard.press('Escape');
  }

  for (const k of KEYS) {
    await ev(([k, id]) => { location.hash = '#/' + k + '/' + id; }, [k, ids[k]]); await page.waitForTimeout(600);
    const run = await ev(async (k) => {
      const UI = K.ui, o = { form: UI.form, prompt: UI.prompt, confirm: UI.confirm, modal: UI.modal, dl: K.util.download, pick: K.util.pickFiles, copy: K.copyText };
      const val = (f) => (f.type === 'select' ? (Array.isArray(f.options[0]) ? f.options[0][0] : typeof f.options[0] === 'object' ? f.options[0].value : f.options[0]) : f.type === 'checkbox' ? !!f.value : f.type === 'number' ? (f.value === '' || f.value == null ? 2 : f.value) : f.value !== undefined && f.value !== '' ? f.value : 'qa');
      UI.form = async (cfg) => { const r = {}; cfg.fields.forEach((f) => { r[f.name] = val(f); }); return r; };
      UI.prompt = async (a, b) => b || 'qa'; UI.confirm = async () => false; K.util.download = () => {}; K.copyText = () => {}; K.util.pickFiles = async () => [];
      const out = []; let curLabel = ''; const junkBy = []; UI.modal = async (cfg) => { out.push(cfg.body); if (/undefined|NaN|\[object/.test(String(cfg.body && cfg.body.outerHTML || cfg.body))) junkBy.push(curLabel); return true; };
      const bad = []; const id = K.shell.route.id;
      /* some tools double or multiply content, so after about 1000 tools the document would be huge: put it back whenever it has grown a lot */
      const col = { docs: 'docs', sheets: 'sheets', slides: 'decks', notes: 'notes' }[k]; const base = JSON.parse(JSON.stringify(K.db.get(col, id))); const baseLen = JSON.stringify(base).length;
      for (const f of K.edPlus.apps[k].F) { if (/^(Dictate|Read aloud|Screenshot…|Write an email with this text)$/.test(f.label)) continue; /* need a microphone, the screen-capture prompt or the mail app */ const cur = K.db.get(col, id); if (cur && cur.layout && Object.keys(cur.layout).length > 0) { K.db.update(col, id, { layout: {} }, { silent: true }); await new Promise((r) => setTimeout(r, 30)); } if (cur && JSON.stringify(cur).length > baseLen * 3 + 20000) { K.db.update(col, id, JSON.parse(JSON.stringify(base)), { silent: true }); await new Promise((r) => setTimeout(r, 50)); } if (K.shell.route.id !== id) { location.hash = '#/' + k + '/' + id; await new Promise((r) => setTimeout(r, 200)); } curLabel = f.label; try { await Promise.race([f.run(K.edPlus.apps[k].ctx()), new Promise((_, rej) => setTimeout(() => rej(new Error('did not finish in 4 s')), 4000))]); } catch (e) { bad.push(f.id + ' ' + f.label + ': ' + e.message); } }
      const junk = junkBy.length;
      UI.form = o.form; UI.prompt = o.prompt; UI.confirm = o.confirm; UI.modal = o.modal; K.util.download = o.dl; K.util.pickFiles = o.pick; K.copyText = o.copy;
      return { bad, junk, reports: out.length, junkBy };
    }, k);
    ok('editor plus: every one of the 200 ' + k + ' tools runs without errors', run.bad.length === 0, run.bad.slice(0, 5).join('; '));
    ok('editor plus: ' + k + ' results never show undefined, NaN or [object]', run.junk === 0, run.junk + ' of ' + run.reports + ' :: ' + run.junkBy.slice(0, 6).join(' | '));
  }

  ok('editor plus: no page errors or browser dialogs', errs.length === 0, errs.slice(0, 3).join(' | '));
  await browser.close();
})();

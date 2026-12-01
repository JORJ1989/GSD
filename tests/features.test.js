// QA pass 4: GSD 2.0 features (rebrand migration, data buttons, tools, preferences, exports)
const path = require('path');
const os = require('os');
const fs = require('fs');
const APP_URL = 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const OTHER_URL = 'file://' + path.resolve(__dirname, '..', 'README.md').replace(/\\/g, '/');
const { chromium } = require('playwright');
const results = []; const ok = (n, c, extra = '') => { const l = (c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''); results.push(l); console.log(l); };
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const errs = [];
  const open = async (ctx) => { const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); }); return p; };

  /* 1. Rebrand migration: data saved by Keystone is copied into GSD storage */
  {
    const ctx = await browser.newContext();
    const p = await open(ctx);
    await p.goto(OTHER_URL);
    await p.evaluate(() => new Promise((res, rej) => {
      const r = indexedDB.open('keystone', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('blobs'); };
      r.onsuccess = () => {
        const db = r.result; const t = db.transaction(['kv', 'blobs'], 'readwrite'); const kv = t.objectStore('kv');
        const now = Date.now();
        kv.put({ app: 'keystone-workspace', schema: 1, savedAt: now }, 'meta');
        kv.put({ n1: { id: 'n1', title: 'Old Keystone note', body: 'kept', created: now, updated: now } }, 'col:notes');
        kv.put({ w1: { id: 'w1', title: 'Old space', apps: ['dashboard', 'notes', 'calculator', 'files'], widgets: [], accent: '#2f5bea', created: now, updated: now } }, 'col:workspaces');
        kv.put({ theme: 'light', activeWorkspace: 'w1' }, 'settings');
        t.objectStore('blobs').put(new Blob(['hello']), 'b1');
        t.oncomplete = () => { db.close(); res(); }; t.onerror = () => rej(t.error);
      };
      r.onerror = () => rej(r.error);
    }));
    await p.goto(APP_URL); await p.waitForTimeout(1500);
    const m = await p.evaluate(() => ({ from: K.db.migratedFrom, note: (K.db.all('notes').find((n) => n.id === 'n1') || {}).title, notes: K.db.count('notes'), ws: K.db.get('workspaces', 'w1') && K.db.get('workspaces', 'w1').apps.join(','), title: document.title, adapter: K.db.adapter.name }));
    ok('migration: Keystone IndexedDB data copied', m.from === 'IndexedDB' && m.note === 'Old Keystone note', JSON.stringify(m));
    ok('migration: no sample seeded over migrated data', m.notes === 1, String(m.notes));
    ok('migration: Tools and all 100 record apps added to an existing workspace', /^dashboard,notes,calculator,tools,files,deals,/.test(m.ws) && m.ws.split(',').length >= 105, m.ws.slice(0, 60) + '… (' + m.ws.split(',').length + ' apps)');
    ok('rebrand: title says GSD', /GSD/.test(m.title) && !/Keystone/i.test(m.title), m.title);
    await p.reload(); await p.waitForTimeout(1200);
    ok('migration: runs only once', (await p.evaluate(() => [K.db.migratedFrom, K.db.count('notes')])).join() === ',1');
    await ctx.close();
  }

  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  const page = await open(ctx);
  page.on('dialog', (d) => { errs.push('dialog: ' + d.message()); d.dismiss(); });
  await page.goto(APP_URL); await page.waitForTimeout(1500);
  const ev = (f, a) => page.evaluate(f, a);
  const clickModal = async (label) => { await page.locator('.modal-foot .btn', { hasText: label }).first().click(); await page.waitForTimeout(300); };

  /* 2. Brand everywhere in the UI */
  const brand = await ev(() => ({ text: document.querySelector('.sb-head').textContent, storage: K.db.adapter.name, html: document.body.innerText.match(/keystone/gi) }));
  ok('rebrand: sidebar shows GSD, no Keystone text', /GSD/.test(brand.text) && !brand.html, JSON.stringify(brand));

  /* 3. Save all data (sidebar button) downloads a full backup */
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="save-all"]')]);
  const bpath = os.tmpdir() + '/gsd-saveall.json'; await dl.saveAs(bpath);
  const bk = JSON.parse(fs.readFileSync(bpath, 'utf8'));
  ok('save all: backup file is a GSD backup', bk.app === 'gsd-workspace' && /^gsd-backup/.test(dl.suggestedFilename()), dl.suggestedFilename());
  const before = await ev(() => K.db.COLS.map((c) => K.db.count(c)).join(','));

  /* 4. Clear sample data removes seeded items only, and is undoable */
  await ev(() => K.db.create('notes', { title: 'My own note', body: 'mine' }));
  await page.click('[data-act="clear-sample"]'); await page.waitForTimeout(300);
  await clickModal('Clear');
  const afterClear = await ev(() => ({ total: K.db.COLS.filter((c) => c !== 'workspaces').reduce((s, c) => s + K.db.count(c), 0), mine: K.db.all('notes').map((n) => n.title), ws: K.db.count('workspaces') }));
  ok('clear sample: only my item remains', afterClear.total === 1 && afterClear.mine[0] === 'My own note' && afterClear.ws >= 1, JSON.stringify(afterClear));
  await ev(() => K.shell.undo()); await page.waitForTimeout(200);
  ok('clear sample: undo restores everything', (await ev(() => K.db.count('docs') > 0 && K.db.count('tasks') > 0)));

  /* 5. Load saved data restores from the file (replace) */
  await ev(() => K.db.create('tasks', { title: 'Temp task after backup', status: 'todo' }));
  const [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 3000 }).catch(() => null), page.click('[data-act="load-saved"]')]);
  if (fc) { await fc.setFiles(bpath); await page.waitForTimeout(500); await clickModal('Replace all'); await page.waitForTimeout(800); }
  const restored = await ev(() => ({ counts: K.db.COLS.map((c) => K.db.count(c)).join(','), temp: K.db.all('tasks').some((t) => t.title === 'Temp task after backup') }));
  ok('load saved: restore replaces data with the saved file', !!fc && restored.counts === before && !restored.temp, JSON.stringify(restored) + ' vs ' + before);

  /* 6. Tools */
  const tools = await ev(() => {
    const T = K.TOOLS; const bad = [];
    T.filter((t) => t.run).forEach((t) => { try { const r = K.runTool(t.id); if (!r) bad.push(t.id + ':empty'); } catch (e) { bad.push(t.id + ':' + e.message); } });
    return { n: T.length, cats: new Set(T.map((t) => t.cat)).size, bad, sha: K.runTool('sha256', { t: 'abc' }), b64: K.runTool('base64', { t: 'GSD ✓' }), bmi: K.runTool('bmi', {}) };
  });
  ok('tools: at least 100 tools in categories', tools.n >= 100 && tools.cats >= 8, tools.n + ' tools, ' + tools.cats + ' cats');
  ok('tools: every tool runs with its defaults', tools.bad.length === 0, tools.bad.join('; '));
  ok('tools: SHA-256 is correct', /ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad/.test(tools.sha), tools.sha.slice(0, 80));
  await ev(() => { location.hash = '#/tools/case'; }); await page.waitForTimeout(300);
  ok('tools: tool page renders output', await ev(() => !!document.querySelector('.tool-out') && document.querySelector('.tool-out').textContent.length > 0));
  await page.click('.tool-head [data-fav]'); await page.waitForTimeout(150);
  ok('tools: favorite saved', await ev(() => (K.db.settings.toolFavs || []).includes('case')));

  /* 7. Preferences */
  const pr = await ev(() => ({ n: K.PREFS.length, groups: new Set(K.PREFS.map((p) => p.group)).size }));
  ok('prefs: 100+ settings', pr.n >= 100, pr.n + ' settings in ' + pr.groups + ' groups');
  await ev(() => { location.hash = '#/settings?tab=prefs'; }); await page.waitForTimeout(300);
  const prefUi = await ev(() => document.querySelectorAll('.pref-row').length);
  ok('prefs: Preferences tab lists the settings', prefUi >= 100, String(prefUi));
  const applied = await ev(() => {
    const out = {};
    K.setPref('density', 'compact'); out.compact = document.documentElement.classList.contains('p-compact');
    K.setPref('reduceMotion', true); out.motion = document.documentElement.classList.contains('p-nomotion');
    K.setPref('dateFormat', 'iso'); out.iso = /^\d{4}-\d{2}-\d{2}$/.test(K.util.fmtDay('2026-03-04'));
    K.setPref('calcPrecision', 3); out.calc = K.pref('calcPrecision') === 3;
    K.resetPrefs(); out.reset = !document.documentElement.classList.contains('p-compact') && K.pref('dateFormat') !== 'iso';
    return out;
  });
  ok('prefs: settings apply live and reset', Object.values(applied).every(Boolean), JSON.stringify(applied));

  /* 8. Exports produce real files for each format */
  const fmts = await ev(async () => {
    const got = []; const orig = K.util.download; K.util.download = (name, b) => got.push([name, b instanceof Blob ? b.size : String(b).length]);
    /* the Word exporter saves through a blob link, so catch those clicks too */
    const blobs = new Map(); const cu = URL.createObjectURL; URL.createObjectURL = (b) => { const u = cu.call(URL, b); blobs.set(u, b); return u; };
    const ac = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download && blobs.has(this.href)) { got.push([this.download, blobs.get(this.href).size]); return; } return ac.call(this); };
    const doc = K.db.all('docs')[0], sheet = K.db.all('sheets')[0], deck = K.db.all('decks')[0];
    await K.exp.docDocx(doc); await K.exp.docPdf(doc); await K.exp.sheetXlsx(sheet); await K.exp.deckPptx(deck);
    K.util.download = orig; URL.createObjectURL = cu; HTMLAnchorElement.prototype.click = ac; return got;
  });
  ok('export: DOCX, PDF, XLSX and PPTX produced', ['docx', 'pdf', 'xlsx', 'pptx'].every((x) => fmts.some(([n, s]) => n.endsWith('.' + x) && s > 500)), JSON.stringify(fmts));

  /* 9. The 50 additional apps */
  const r4 = await ev(() => ({ n: Object.keys(K.rec.defs).length, groups: Array.from(new Set(Object.values(K.rec.defs).map((d) => d.group))).join(','), inWs: K.shell.ws().apps.length, navGroups: document.querySelectorAll('#nav .nav-group').length, cols: K.db.COLS.length }));
  ok('apps: 100 full record apps registered in 11 groups', r4.n >= 100 && r4.groups.split(',').length >= 11, JSON.stringify(r4));
  ok('apps: all 113 apps in the workspace sidebar, grouped', r4.inWs >= 113 && r4.navGroups >= 12, r4.inWs + ' apps, ' + r4.navGroups + ' groups');
  await page.click('#nav .nav-group[data-g="Money"] .nav-gh'); await page.waitForTimeout(100);
  ok('apps: sidebar group expands on click', await ev(() => !document.querySelector('#nav .nav-group[data-g="Money"]').classList.contains('closed')));
  await ev(() => { location.hash = '#/apps'; }); await page.waitForTimeout(300);
  ok('apps: All apps launcher lists every app', (await ev(() => document.querySelectorAll('.ra-lcard').length)) >= 113);
  // views render without errors for every app
  const vr = await ev(() => { const bad = []; Object.values(K.rec.defs).forEach((d) => (d.views || []).forEach((v) => { d.api.st.view = v; location.hash = '#/' + d.key; K.shell.render(); if (document.querySelector('#view .err')) bad.push(d.key + ':' + v); })); return bad; });
  ok('apps: every view of every app renders', vr.length === 0, vr.join(', '));
  // create, edit with typed fields, calc, undo
  await ev(() => { K.rec.defs.invoices.api.st.view = 'list'; location.hash = '#/invoices'; });
  await page.waitForTimeout(200);
  await page.click('.ra-bar [data-new]'); await page.waitForTimeout(300);
  await page.keyboard.type('QA invoice');
  await page.fill('[data-k="client"]', 'Acme Ltd');
  await page.selectOption('[data-k="status"]', 'sent');
  await page.fill('[data-k="tax"]', '10');
  await page.fill('.ra-lines tbody tr:first-child [data-c="desc"]', 'Consulting');
  await page.fill('.ra-lines tbody tr:first-child [data-c="qty"]', '3');
  await page.fill('.ra-lines tbody tr:first-child [data-c="price"]', '100');
  await page.waitForTimeout(700);
  const inv = await ev(() => { const x = K.db.all('invoices').find((i) => i.title === 'QA invoice'); return x && { n: x.number, client: x.client, status: x.status, items: x.items, total: document.querySelector('[data-calc="total"]').textContent }; });
  ok('apps: invoice saved with typed fields, auto number and live total', inv && inv.client === 'Acme Ltd' && inv.status === 'sent' && /^INV-\d{4}$/.test(inv.n) && /330\.00/.test(inv.total), JSON.stringify(inv));
  const searched = await ev(() => K.ui.searchAll('Acme Ltd', 10).some((r) => r.col === 'invoices'));
  ok('apps: new app items appear in global search', searched);
  // board drag between columns
  await ev(() => { K.rec.defs.deals.api.st.view = 'board'; location.hash = '#/deals'; K.shell.render(); }); await page.waitForTimeout(200);
  const dealId = await ev(() => K.db.all('deals').find((x) => x.stage === 'qualified').id);
  await page.dragAndDrop('.ra-card[data-id="' + dealId + '"]', '.ra-bcol[data-v="negotiation"] .ra-bbody'); await page.waitForTimeout(200);
  const dl2 = await ev((id) => { const x = K.db.get('deals', id); return [x.stage, x.prob]; }, dealId);
  ok('apps: board drag changes stage and probability', dl2[0] === 'negotiation' && dl2[1] === 75, dl2.join());
  await ev(() => K.shell.undo()); await page.waitForTimeout(100);
  ok('apps: board move is undoable', (await ev((id) => K.db.get('deals', id).stage, dealId)) === 'qualified');
  // ref fields create two-way relations
  const rel = await ev(() => { const p = K.db.all('projects')[0]; const e = K.db.create('expenses', { title: 'QA rel', amount: 5, project: p.id }); const a = K.relations('expenses', e.id), b = K.relations('projects', p.id); return a.includes('projects:' + p.id) && b.includes('expenses:' + e.id); });
  ok('apps: reference fields link both ways', rel);
  // exports from a record app
  const rx = await ev(async () => { const got = []; const o = K.util.download; K.util.download = (n, b) => got.push([n, b instanceof Blob ? b.size : String(b).length]); const d = K.rec.defs.expenses; d.api.exportAll('xlsx'); d.api.exportAll('pdf'); d.api.exportAll('csv'); await K.exp.mdExport('x', K.rec.itemMd(K.rec.defs.invoices, K.db.all('invoices')[0]), 'docx'); await new Promise((r) => setTimeout(r, 400)); K.util.download = o; return got; });
  ok('apps: table export to XLSX, PDF, CSV and item export to DOCX', rx.length === 4 && rx.every(([, s]) => s > 100), JSON.stringify(rx));
  // CSV import
  const imp = await ev(async () => { const csv = 'Title,Amount,Category,Date\nCoffee beans,12.5,Food,2026-01-03\nTaxi,22,Transport,2026-01-04\n'; const o = K.util.pickFiles; K.util.pickFiles = async () => [new File([csv], 'x.csv', { type: 'text/csv' })]; const before = K.db.count('expenses'); location.hash = '#/expenses'; K.shell.render(); document.querySelector('.ra-bar [data-more]').click(); const it = Array.from(document.querySelectorAll('.menu-item')).find((m) => /Import CSV/.test(m.textContent)); it.click(); await new Promise((r) => setTimeout(r, 300)); K.util.pickFiles = o; const t = K.db.all('expenses').find((x) => x.title === 'Taxi'); return { added: K.db.count('expenses') - before, amount: t && t.amount, cat: t && t.category, date: t && t.date }; });
  ok('apps: CSV import maps columns and types', imp.added === 2 && imp.amount === 22 && imp.cat === 'Transport' && imp.date === '2026-01-04', JSON.stringify(imp));
  // time tracker start / stop
  await ev(() => { K.rec.defs.timetracker.api.st.view = 'timer'; location.hash = '#/timetracker'; K.shell.render(); }); await page.waitForTimeout(150);
  await page.fill('[data-tt-t]', 'QA timing'); await page.click('[data-tt-go]'); await page.waitForTimeout(200);
  const running = await ev(() => !!K.db.settings.ttRunning);
  await page.click('[data-tt-go]'); await page.waitForTimeout(200);
  ok('apps: time tracker timer starts and logs an entry', running && (await ev(() => K.db.all('timetracker').some((x) => x.title === 'QA timing' && x.minutes >= 1) && !K.db.settings.ttRunning)));
  // habits check-in
  const hb = await ev(() => { const h = K.db.all('habits')[0]; K.rec.defs.habits.api.st.view = 'grid'; location.hash = '#/habits'; K.shell.render(); const had = !!(h.log || {})[K.util.today()]; document.querySelector('[data-h="' + h.id + '"][data-ds="' + K.util.today() + '"]').click(); return had !== !!(K.db.get('habits', h.id).log || {})[K.util.today()]; });
  ok('apps: habit check-in toggles today', hb);
  // flashcards SM-2 scheduling
  const deck = await ev(() => K.db.all('flashcards')[0].id);
  await ev((id) => { location.hash = '#/flashcards/' + id; }, deck); await page.waitForTimeout(250);
  await page.click('.ra-quick .btn.primary'); await page.waitForTimeout(250);
  await page.click('.ra-study [data-show]'); await page.click('.ra-study [data-g="2"]'); await page.waitForTimeout(150);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  ok('apps: flashcard study schedules the next review', await ev((id) => K.db.get('flashcards', id).cards.some((c) => c.due && c.due > K.util.today() && c.reps === 1), deck));
  // forms: fill in a response
  const fid = await ev(() => K.db.all('forms')[0].id);
  await ev((id) => { location.hash = '#/forms/' + id; }, fid); await page.waitForTimeout(250);
  const nresp = await ev((id) => K.db.get('forms', id).responses.length, fid);
  await page.click('.ra-quick .btn.primary'); await page.waitForTimeout(200);
  await page.check('.ra-fill [name="q0"][value="4"]'); await page.fill('.ra-fill [name="q3"]', 'QA answer');
  await clickModal('Submit response');
  ok('apps: form response recorded', (await ev((id) => K.db.get('forms', id).responses.length, fid)) === nresp + 1);
  // vault encryption
  const vid = await ev(() => K.db.all('vault')[0].id);
  await ev((id) => { location.hash = '#/vault/' + id; }, vid); await page.waitForTimeout(250);
  await page.fill('[data-pw]', 'correct horse battery'); await page.fill('[data-pw2]', 'correct horse battery'); await page.click('[data-go]'); await page.waitForTimeout(800);
  await page.fill('[data-s="password"]', 'S3cret-QA-pass!'); await page.waitForTimeout(900);
  const vault = await ev((id) => { const x = K.db.get('vault', id); return { enc: !!(x.secret && x.secret.data), leaked: JSON.stringify(K.db.data).includes('S3cret-QA-pass!') || JSON.stringify(K.db.settings).includes('correct horse') }; }, vid);
  ok('apps: vault stores secrets encrypted, never in plain text', vault.enc && !vault.leaked, JSON.stringify(vault));
  await page.click('[data-lock]'); await page.waitForTimeout(200);
  await page.fill('[data-pw]', 'wrong password'); await page.click('[data-go]'); await page.waitForTimeout(800);
  const wrong = await ev(() => !!document.querySelector('[data-pw]'));
  await page.fill('[data-pw]', 'correct horse battery'); await page.click('[data-go]'); await page.waitForTimeout(800);
  ok('apps: vault rejects a wrong password and decrypts with the right one', wrong && (await ev(() => (document.querySelector('[data-s="password"]') || {}).value)) === 'S3cret-QA-pass!');
  // whiteboard drawing
  const wb = await ev(() => K.db.all('whiteboard')[0].id);
  await ev((id) => { location.hash = '#/whiteboard/' + id; }, wb); await page.waitForTimeout(250);
  const n0 = await ev((id) => K.db.get('whiteboard', id).shapes.length, wb);
  await page.click('[data-t="rect"]'); await page.locator('.ra-wbstage').scrollIntoViewIfNeeded(); const bb = await page.locator('.ra-wbstage svg').boundingBox();
  await page.mouse.move(bb.x + 40, bb.y + 40); await page.mouse.down(); await page.mouse.move(bb.x + 160, bb.y + 120, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(200);
  ok('apps: whiteboard draws and saves a shape', (await ev((id) => K.db.get('whiteboard', id).shapes.length, wb)) === n0 + 1);
  // mind map keyboard editing
  const mm = await ev(() => K.db.all('mindmaps')[0].id);
  await ev((id) => { location.hash = '#/mindmaps/' + id; }, mm); await page.waitForTimeout(250);
  await page.click('.ra-mmstage [data-p=""]'); await page.keyboard.press('Tab'); await page.waitForTimeout(150); await page.keyboard.type('QA idea'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  ok('apps: mind map adds a child idea from the keyboard', await ev((id) => K.db.get('mindmaps', id).root.c.some((c) => c.t === 'QA idea'), mm));
  // backup includes new collections
  const bk2 = await ev(async () => { const b = await K.db.exportBackup(false); return ['invoices', 'habits', 'vault', 'whiteboard'].every((c) => b.data[c] && Object.keys(b.data[c]).length); });
  ok('apps: backups include every new collection', bk2);
  const rep = await ev(() => { const d = {}; K.db.COLS.forEach((c) => (d[c] = JSON.parse(JSON.stringify(K.db.data[c])))); d.deals = 'corrupt'; return K.db.repair(d, JSON.parse(JSON.stringify(K.db.settings))).length > 0 && typeof d.deals === 'object' && !Array.isArray(d.deals); });
  ok('apps: integrity repair covers new collections', rep);


  /* 10. GSD 4: the next 50 apps */
  const g4 = await ev(() => { const v = Object.values(K.rec.defs).filter((d) => d.since === 5); return { n: v.length, groups: Array.from(new Set(v.map((d) => d.group))).sort().join(','), clash: v.filter((d) => K.CORE_APPS.includes(d.key)).length }; });
  ok('gsd4: 50 new apps, no clash with core apps', g4.n === 50 && g4.clash === 0, JSON.stringify(g4));
  // upgrade path: a v3 workspace gets the new apps but not an app the user removed
  const up = await ev(() => {
    const v3 = K.defaultApps().filter((k) => !(K.rec.defs[k] && K.rec.defs[k].since) && k !== 'deals');
    const w = K.db.create('workspaces', { title: 'Upgrade QA', apps: v3, widgets: [] }, { silent: true });
    const keep = K.db.settings.recKnown; delete K.db.settings.recKnown;
    K.shell.ensureWorkspace(); const a1 = K.db.get('workspaces', w.id).apps.slice();
    K.shell.ensureWorkspace(); const a2 = K.db.get('workspaces', w.id).apps.slice();
    K.db.remove('workspaces', w.id, { silent: true }); if (!K.db.settings.recKnown) K.db.settings.recKnown = keep;
    return { before: v3.length, after: a1.length, again: a2.length, deals: a1.includes('deals'), has: ['clients', 'splitter', 'meters', 'familytree'].every((k) => a1.includes(k)) };
  });
  ok('gsd4: upgrade adds the 50 new apps once and respects removed apps', up.after === up.before + 50 && up.again === up.after && !up.deals && up.has, JSON.stringify(up));
  const openFirst = async (k) => { await ev((k) => { K.rec.defs[k].api.st.view = 'list'; location.hash = '#/' + k + '/' + K.db.all(K.rec.defs[k].col)[0].id; }, k); await page.waitForTimeout(300); };
  // quote -> invoice
  await openFirst('quotes');
  const inv0 = await ev(() => K.db.count('invoices'));
  await page.click('.ra-quick button:has-text("Convert to invoice")'); await page.waitForTimeout(400);
  const qi = await ev(() => { const q = K.db.all('quotes')[0]; const inv = K.db.all('invoices').sort((a, b) => b.created - a.created)[0]; return { n: K.db.count('invoices'), status: q.status, items: (inv.items || []).length, same: JSON.stringify(inv.items) === JSON.stringify(q.items), linked: K.db.linksOf ? K.db.linksOf('quotes:' + q.id).length : 1, hash: location.hash.startsWith('#/invoices/') }; });
  ok('gsd4: quote converts into a linked invoice with the same lines', qi.n === inv0 + 1 && qi.status === 'accepted' && qi.same && qi.items === 3 && qi.linked >= 1 && qi.hash, JSON.stringify(qi));
  // expense splitter
  await openFirst('splitter');
  const sp = await ev(() => Array.from(document.querySelectorAll('.ra-balrow')).map((r) => r.innerText.replace(/\s+/g, ' ').trim()).join(' | '));
  ok('gsd4: splitter computes balances and the fewest settle-up payments', /Alex gets back \$211\.80/.test(sp) && /Jo → Alex \$118\.20/.test(sp) && /Sam → Alex \$93\.60/.test(sp), sp);
  await page.click('[data-pay="0"]'); await page.waitForTimeout(300);
  const sp2 = await ev(() => { const x = K.db.all('splitter')[0]; return { settled: (x.settled || []).length, rows: document.querySelectorAll('[data-pay]').length }; });
  ok('gsd4: splitter marks a payment as settled', sp2.settled === 1 && sp2.rows === 1, JSON.stringify(sp2));
  // decision matrix scoring
  await openFirst('matrix');
  for (const c of ['Price', 'Battery', 'Weight', 'Screen']) { await page.fill('.ra-mx input[data-o="Model C"][data-c="' + c + '"]', '10'); await page.keyboard.press('Tab'); await page.waitForTimeout(80); }
  const mx = await ev(() => ({ leader: (document.querySelector('.ra-mxrank span') || {}).textContent, score: K.db.all('matrix')[0].scores['Model C\u0001Price'] }));
  ok('gsd4: decision matrix re-ranks options from typed scores', /Model C/.test(mx.leader) && mx.score === 10, JSON.stringify(mx));
  // song transposition
  await openFirst('songs');
  await page.click('.ra-quick button:has-text("Transpose +1")'); await page.waitForTimeout(300);
  const so = await ev(() => { const x = K.db.all('songs')[0]; return { key: x.key, line: x.chart.split('\n')[1].replace(/\s+/g, ' ').trim(), br: /\[C#\]sun/.test(x.chart) }; });
  ok('gsd4: song book transposes key, chord lines and [bracket] chords', so.key === 'G#' && so.line === 'G# D# Fm C#' && so.br, JSON.stringify(so));
  // grade book GPA, org chart, family tree, baby log quick log
  await ev(() => { K.rec.defs.grades.api.st.view = 'terms'; location.hash = '#/grades'; K.shell.render(); }); await page.waitForTimeout(200);
  ok('gsd4: grade book computes credit-weighted GPA', /3\.70/.test(await ev(() => document.querySelector('#view .ra-sum').textContent)));
  await ev(() => { K.rec.defs.team.api.st.view = 'org'; location.hash = '#/team'; K.shell.render(); }); await page.waitForTimeout(200);
  ok('gsd4: team org chart draws every person under their manager', (await ev(() => [document.querySelectorAll('.ra-org').length, document.querySelectorAll('.ra-orgtree > li').length].join())) === '4,1');
  await ev(() => { K.rec.defs.familytree.api.st.view = 'tree'; location.hash = '#/familytree'; K.shell.render(); }); await page.waitForTimeout(200);
  ok('gsd4: family tree arranges 3 generations with couples', (await ev(() => [document.querySelectorAll('.ra-famrow').length, document.querySelectorAll('.ra-couple').length].join())) === '3,2');
  await ev(() => { K.rec.defs.babylog.api.st.view = 'today'; location.hash = '#/babylog'; K.shell.render(); }); await page.waitForTimeout(200);
  const b0 = await ev(() => K.db.count('babylog'));
  await page.click('[data-q="Feed"]'); await page.waitForTimeout(250);
  ok('gsd4: baby log logs a feed in one tap', (await ev(() => K.db.count('babylog'))) === b0 + 1);
  const wy = await ev(() => { const f = K.rec.defs.warranties.fields.find((x) => x.k === 'expires'); return f.calc({ purchased: '2025-01-31', months: 1 }) + ',' + f.calc({ purchased: '2024-06-15', months: 24 }); });
  ok('gsd4: warranty expiry is computed from purchase date and length', wy === '2025-02-28,2026-06-15', wy);
  const bk4 = await ev(async () => { const b = await K.db.exportBackup(false); return ['clients', 'splitter', 'meters', 'familytree', 'babylog'].every((c) => b.data[c] && Object.keys(b.data[c]).length); });
  ok('gsd4: backups include the new collections', bk4);

  console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  console.log(results.filter((r) => r.startsWith('FAIL')).length + ' failures of ' + results.length);
  await browser.close();
})().catch((e) => { console.log(results.join('\n')); console.error('CRASH', e); process.exit(1); });

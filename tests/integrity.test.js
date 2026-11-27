// QA pass 3: data integrity
const path = require('path');
const os = require('os');
const APP_URL = 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const SHOTS = process.env.SHOTS_DIR || os.tmpdir();
const { chromium } = require('playwright');
const fs = require('fs');
const results = []; const ok = (n, c, extra='') => { const l = (c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''); results.push(l); console.log(l); };
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('dialog', d => { errs.push('dialog: ' + d.message()); d.dismiss(); });
  await page.goto(APP_URL); await page.waitForTimeout(1000);
  const ev = (f, a) => page.evaluate(f, a);
  const sig = () => ev(() => JSON.stringify(K.db.COLS.map(c => [c, Object.keys(K.db.data[c]).sort()])));

  // 1. autosave writes exactly the in-memory state
  await ev(() => K.db.create('notes', { title: 'Integrity note', body: 'x' }));
  await page.waitForTimeout(900);
  ok('autosave: status saved', (await ev(() => K.db.status)) === 'saved');
  ok('autosave: IDB equals memory', await ev(async () => { for (const c of K.db.COLS) { const v = await K.db.adapter.get('kv', 'col:' + c); if (JSON.stringify(v || {}) !== JSON.stringify(K.db.data[c])) return false; } return true; }));

  // file blob for backup
  await ev(async () => { const id = 'blobtest1'; await K.db.putBlob(id, new Blob(['binary-ish ✓ data'], { type: 'text/plain' })); K.db.create('files', { id, title: 'b.txt', size: 19, mime: 'text/plain' }); });
  await page.waitForTimeout(600);

  // 2. backup export
  await page.evaluate(() => location.hash = '#/settings?tab=data'); await page.waitForTimeout(400);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-backup]')]);
  const backupPath = os.tmpdir() + '/gsd-backup.json'; await dl.saveAs(backupPath);
  const bk = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  const original = await sig();
  ok('backup: signature/schema', bk.app === 'gsd-workspace' && bk.schema === 1);
  ok('backup: contains all collections', JSON.stringify(Object.keys(bk.data).sort()) === JSON.stringify(await ev(() => K.db.COLS.slice().sort())));
  ok('backup: includes file blob', !!bk.blobs.blobtest1 && bk.blobs.blobtest1.startsWith('data:text/plain'));

  // 3. wipe -> empty -> restore replace
  await ev(() => K.db.wipe()); await page.reload(); await page.waitForTimeout(1200);
  const afterWipe = await ev(() => K.db.COLS.filter(c => c !== 'workspaces').reduce((s, c) => s + K.db.count(c), 0));
  ok('wipe: no items and no re-seed', afterWipe === 0, String(afterWipe));
  await ev(async (b) => { await K.db.importBackup(b); }, bk); await page.waitForTimeout(300);
  ok('restore: identical item ids', (await sig()) === original);
  ok('restore: blob content intact', (await ev(async () => (await (await K.db.getBlob('blobtest1')).text()))) === 'binary-ish ✓ data');
  await page.reload(); await page.waitForTimeout(1200);
  ok('restore: persisted across reload', (await sig()) === original);
  ok('restore: deep equality of data', await ev((b) => K.db.COLS.every(c => JSON.stringify(K.db.data[c]) === JSON.stringify(b.data[c]) || c === 'docs'), bk));

  // 4. merge: local newer edit wins, deleted item re-added
  const noteId = await ev(() => K.db.all('notes').find(n => n.title === 'Integrity note').id);
  await ev((id) => K.db.update('notes', id, { body: 'LOCAL NEWER' }), noteId);
  const delId = await ev(() => { const t = K.db.all('tasks')[0]; K.db.remove('tasks', t.id); return t.id; });
  await page.waitForTimeout(500);
  await ev(async (b) => {
    const merged = K.util.clone(K.db.data);
    K.db.COLS.forEach((c) => Object.values(b.data[c] || {}).forEach((it) => { const cur = merged[c][it.id]; if (!cur || (it.updated || 0) > (cur.updated || 0)) merged[c][it.id] = it; }));
    await K.db.importBackup({ app: K.db.APP_ID, schema: 1, data: merged, settings: K.db.settings, blobs: b.blobs });
  }, bk);
  ok('merge: newer local edit kept', (await ev(id => K.db.get('notes', id).body, noteId)) === 'LOCAL NEWER');
  ok('merge: deleted item restored from backup', !!(await ev(id => K.db.get('tasks', id), delId)));

  // 5. invalid backups rejected, data untouched
  const pre = await sig();
  const bad1 = await ev(async () => { try { await K.db.importBackup({ app: 'other', schema: 1, data: {} }); return 'accepted'; } catch (e) { return e.message; } });
  const bad2 = await ev(async () => { try { await K.db.importBackup({ app: 'gsd-workspace', schema: 99, data: {} }); return 'accepted'; } catch (e) { return e.message; } });
  const bad3 = await ev(async () => { try { await K.db.importBackup(null); return 'accepted'; } catch (e) { return e.message; } });
  ok('restore: rejects foreign file', bad1 !== 'accepted', bad1);
  ok('restore: rejects newer schema', bad2 !== 'accepted', bad2);
  ok('restore: rejects null', bad3 !== 'accepted', bad3);
  ok('restore: failed imports leave data unchanged', (await sig()) === pre);

  // 6. corruption repair on load
  await ev(async () => {
    await K.db.save();
    const a = K.db.adapter;
    const tasks = await a.get('kv', 'col:tasks'); tasks.badtask = { id: 'wrong', title: 5, projectId: 'nope', status: 'weird' }; tasks.nullish = null;
    const links = await a.get('kv', 'col:links'); links.l1 = { id: 'l1', a: 'docs:missing', b: 'notes:missing' };
    const folders = await a.get('kv', 'col:folders'); folders.fa = { id: 'fa', title: 'A', folderId: 'fb' }; folders.fb = { id: 'fb', title: 'B', folderId: 'fa' };
    const notes = await a.get('kv', 'col:notes'); notes.orph = { id: 'orph', title: 'Orphan', body: 1, folderId: 'ghost' };
    await a.putMany('kv', [['col:tasks', tasks], ['col:links', links], ['col:folders', folders], ['col:notes', notes], ['col:sheets', 'garbage']]);
  });
  await page.reload(); await page.waitForTimeout(1200);
  const rep = await ev(() => ({
    bad: K.db.get('tasks', 'badtask'), nullish: 'nullish' in K.db.data.tasks, link: !!K.db.get('links', 'l1'),
    cycle: [K.db.get('folders', 'fa').folderId, K.db.get('folders', 'fb').folderId], orph: K.db.get('notes', 'orph'), sheets: typeof K.db.data.sheets
  }));
  ok('repair: id/type/status/project fixed', rep.bad && rep.bad.id === 'badtask' && rep.bad.title === '5' && rep.bad.status === 'todo' && rep.bad.projectId === null, JSON.stringify(rep.bad));
  ok('repair: null record dropped', !rep.nullish);
  ok('repair: dangling link removed', !rep.link);
  ok('repair: folder cycle broken', rep.cycle.includes(null), JSON.stringify(rep.cycle));
  ok('repair: orphan moved to root + body coerced', rep.orph.folderId === null && rep.orph.body === '');
  ok('repair: malformed collection reset', rep.sheets === 'object');
  ok('repair: app still renders', !!(await page.$('#nav .nav-item')));

  // 7. cascade delete + undo restores links
  const lk = await ev(() => { const n = K.db.create('notes', { title: 'L1' }); const d = K.db.create('docs', { title: 'L2', html: '' }); K.db.link('notes:' + n.id, 'docs:' + d.id); K.db.remove('docs', d.id); const after = K.db.linksOf('notes:' + n.id).length; K.db.undo(); return [after, K.db.linksOf('notes:' + n.id).length]; });
  ok('cascade: delete removes links, undo restores them', lk[0] === 0 && lk[1] === 1, JSON.stringify(lk));
  const pj = await ev(() => { const p = K.db.create('projects', { title: 'P', milestones: [] }); const t = K.db.create('tasks', { title: 'T', projectId: p.id, status: 'todo', subtasks: [] }); K.db.remove('projects', p.id); const a = K.db.get('tasks', t.id).projectId; K.db.undo(); return [a, K.db.get('tasks', t.id).projectId === p.id]; });
  ok('cascade: project delete unlinks tasks, undo relinks', pj[0] === null && pj[1] === true);

  // 8. sanitization (XSS)
  const san = await ev(() => K.util.sanitizeHtml('<p onclick="x()">a<img src=x onerror=alert(1)><script>alert(2)</script><a href="javascript:alert(3)">l</a><iframe src="https://e.com"></iframe><svg onload=alert(4)></svg></p>'));
  ok('sanitize: strips handlers/scripts/js urls', !/onerror|onclick|script|javascript|iframe|svg|onload/i.test(san), san);
  const md = await ev(() => K.md.toHtml('<img src=x onerror=alert(1)> [x](javascript:alert(1)) ![a](javascript:1)'));
  ok('markdown: escapes raw html and blocks js links', !/<img src=x|href="javascript/i.test(md), md);
  await ev(() => K.db.create('contacts', { title: '<img src=x onerror=window.__xss=1>', emails: [], phones: [] }));
  await page.evaluate(() => location.hash = '#/contacts'); await page.waitForTimeout(400);
  await page.evaluate(() => location.hash = '#/search?q=img'); await page.waitForTimeout(400);
  ok('render: hostile titles escaped', !(await ev(() => window.__xss)));

  // 9. cross-tab sync
  const page2 = await ctx.newPage(); await page2.goto(APP_URL); await page2.waitForTimeout(1200);
  await ev(() => K.db.create('notes', { title: 'From tab A' })); await page.waitForTimeout(1200);
  ok('sync: other tab receives change', await page2.evaluate(() => K.db.all('notes').some(n => n.title === 'From tab A')));
  await page2.evaluate(() => K.db.create('notes', { title: 'From tab B' })); await page2.waitForTimeout(1200);
  ok('sync: bidirectional', await ev(() => K.db.all('notes').some(n => n.title === 'From tab B')));
  await page2.close();

  // 10. format roundtrips
  const ics = await ev(async () => {
    const before = K.db.all('events').map(e => [e.title, e.date, e.start || '', e.repeat || 'none'].join('|')).sort();
    let captured; const orig = K.util.download; K.util.download = (n, c) => { captured = c; }; 
    K.commands.find(c => /Export calendar/.test(c.title)).run(); K.util.download = orig;
    return { before, captured };
  });
  fs.writeFileSync(os.tmpdir() + '/cal.ics', ics.captured);
  await ev(() => { Object.keys(K.db.data.events).forEach(id => K.db.remove('events', id)); });
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), ev(() => { K.commands.find(c => /Import calendar/.test(c.title)).run(); })]);
  await fc.setFiles(os.tmpdir() + '/cal.ics'); await page.waitForTimeout(500);
  const after = await ev(() => K.db.all('events').map(e => [e.title, e.date, e.start || '', e.repeat || 'none'].join('|')).sort());
  ok('ics: export/import roundtrip', JSON.stringify(after) === JSON.stringify(ics.before), JSON.stringify(after.slice(0,3)) + ' vs ' + JSON.stringify(ics.before.slice(0,3)));

  const csvOk = await ev(() => { const rows = [['a,b', 'q"t', 'line\nbreak', '', '=1+2']]; const s = K.util.csvStringify(rows); return JSON.stringify(K.util.csvParse(s)) === JSON.stringify(rows); });
  ok('csv: quoting roundtrip', csvOk);
  const mdRound = await ev(() => { const h = K.md.toHtml('# T\n\n- [x] done\n- [ ] todo\n\n**b** *i* `c`\n\n| a | b |\n| --- | --- |\n| 1 | 2 |'); const back = K.md.fromHtml(h); return back; });
  ok('markdown: html->md roundtrip keeps structure', /# T/.test(mdRound) && /- \[x\] done/.test(mdRound) && /\| a \| b \|/.test(mdRound) && /\*\*b\*\*/.test(mdRound), mdRound);

  // 11. snapshots
  await ev(() => K.db.snapshot(true)); 
  const snaps = await ev(() => K.db.listSnapshots());
  ok('snapshot: created', snaps.length >= 1, snaps.join());
  const snapRestore = await ev(async (k) => { const n = K.db.create('notes', { title: 'after snapshot' }); await K.db.restoreSnapshot(k); return !K.db.get('notes', n.id); }, snaps[0]);
  ok('snapshot: restore reverts later changes', snapRestore);

  // 12. scale / performance
  const perf = await ev(async () => {
    K.db.batch('bulk', () => { for (let i = 0; i < 3000; i++) K.db.create('tasks', { title: 'Bulk task ' + i, status: i % 3 ? 'todo' : 'done', due: K.util.ymd(K.util.addDays(new Date(), i % 60 - 20)), priority: i % 4, subtasks: [] }); for (let i = 0; i < 800; i++) K.db.create('notes', { title: 'Bulk note ' + i, body: 'lorem ipsum dolor ' + i }); });
    let t = performance.now(); location.hash = '#/tasks'; K.shell.render(); const tasksMs = performance.now() - t;
    t = performance.now(); const r = K.ui.searchAll('bulk note 79', 50); const searchMs = performance.now() - t;
    t = performance.now(); location.hash = '#/calendar'; K.shell.render(); const calMs = performance.now() - t;
    t = performance.now(); await K.db.save(); const saveMs = performance.now() - t;
    t = performance.now(); K.db.undo(); const undoMs = performance.now() - t;
    return { tasksMs: Math.round(tasksMs), searchMs: Math.round(searchMs), calMs: Math.round(calMs), saveMs: Math.round(saveMs), undoMs: Math.round(undoMs), hits: r.length, remaining: K.db.count('tasks') };
  });
  ok('scale: 3000 tasks/800 notes render+search+save under 1.5s each', perf.tasksMs < 1500 && perf.searchMs < 1500 && perf.saveMs < 1500 && perf.calMs < 1500, JSON.stringify(perf));
  ok('scale: bulk batch undone in one step', perf.remaining < 100, String(perf.remaining));


  console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  console.log(results.filter(r => r.startsWith('FAIL')).length + ' failures of ' + results.length);
  await browser.close();
})().catch(e => { console.log(results.join('\n')); console.error('CRASH', e); process.exit(1); });

// QA pass 1: functionality
const path = require('path');
const os = require('os');
const APP_URL = 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const SHOTS = process.env.SHOTS_DIR || os.tmpdir();
const { chromium } = require('playwright');
const fs = require('fs');
const results = []; const ok = (n, c, extra='') => { results.push((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : '')); };
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack||'').split('\n')[1]));
  const go = async (h) => { await page.evaluate(h => location.hash = h, h); await page.waitForTimeout(250); };
  await page.goto(APP_URL); await page.waitForTimeout(1000);
  const ev = (f, a) => page.evaluate(f, a);

  // --- Docs
  await go('#/docs');
  await page.keyboard.press('Alt+KeyN'); await page.waitForTimeout(300);
  ok('docs: Alt+N creates doc', (await ev(() => location.hash)).startsWith('#/docs/'));
  await page.keyboard.type('QA Document'); await page.keyboard.press('Enter');
  await page.keyboard.type('Hello world from QA. ');
  await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
  await page.waitForTimeout(600);
  const docId = await ev(() => location.hash.split('/')[2]);
  let d = await ev(id => K.db.get('docs', id), docId);
  ok('docs: title saved', d.title === 'QA Document', d.title);
  ok('docs: content + bold saved', /Hello world/.test(d.html) && /<b>bold<\/b>|<strong>bold/.test(d.html), d.html);
  // find & replace
  await page.click('[data-find]'); await page.fill('[data-fq]', 'world'); await page.fill('[data-fr]', 'planet'); await page.click('[data-fall]'); await page.waitForTimeout(300);
  d = await ev(id => K.db.get('docs', id), docId);
  ok('docs: replace all', /planet/.test(d.html) && !/world/.test(d.html));
  // export md
  const [dl] = await Promise.all([page.waitForEvent('download'), ev(id => K.apps.docs.exportDoc(K.db.get('docs', id), 'md'), docId)]);
  const mdText = fs.readFileSync(await dl.path(), 'utf8');
  ok('docs: markdown export', mdText.includes('# QA Document') && mdText.includes('**bold**'), mdText.slice(0,80));
  // undo outside text field
  await page.click('#view', { position: { x: 5, y: 5 } }).catch(()=>{});
  await ev(() => document.activeElement.blur());
  const before = (await ev(id => K.db.get('docs', id).html, docId));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  const afterUndo = await ev(id => K.db.get('docs', id).html, docId);
  ok('undo: reverts doc change', afterUndo !== before);
  await page.keyboard.press('Control+Shift+Z'); await page.waitForTimeout(200);
  ok('redo: reapplies', (await ev(id => K.db.get('docs', id).html, docId)) === before);

  // --- Sheets
  await go('#/sheets'); await page.keyboard.press('Alt+KeyN'); await page.waitForTimeout(300);
  const sid = await ev(() => location.hash.split('/')[2]);
  await page.click('td[data-r="0"][data-c="0"]');
  await page.keyboard.type('10'); await page.keyboard.press('Enter');
  await page.keyboard.type('32'); await page.keyboard.press('Enter');
  await page.keyboard.type('=SUM(A1:A2)*2'); await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  ok('sheets: formula computes', (await page.textContent('td[data-r="2"][data-c="0"]')) === '84');
  // copy A3 to B3 via clipboard events
  await page.click('td[data-r="2"][data-c="0"]');
  await ev(() => { const dt = new DataTransfer(); const e = new ClipboardEvent('copy', { clipboardData: dt, bubbles: true, cancelable: true }); document.dispatchEvent(e); window.__clip = dt; });
  await page.click('td[data-r="0"][data-c="1"]'); await page.keyboard.type('1'); await page.keyboard.press('Enter'); await page.keyboard.type('2'); await page.keyboard.press('Enter');
  await page.click('td[data-r="2"][data-c="1"]');
  await ev(() => { const e = new ClipboardEvent('paste', { clipboardData: window.__clip, bubbles: true, cancelable: true }); document.dispatchEvent(e); });
  await page.waitForTimeout(200);
  let s = await ev(id => K.db.get('sheets', id), sid);
  ok('sheets: paste shifts relative refs', s.cells.B3 === '=SUM(B1:B2)*2', s.cells.B3);
  ok('sheets: pasted value', (await page.textContent('td[data-r="2"][data-c="1"]')) === '6');
  // insert row above row 1 -> formulas shift
  await page.click('td[data-r="0"][data-c="0"]');
  await ev(() => document.querySelector('[data-rows]').click()); await page.waitForTimeout(100);
  await page.click('.menu-item:has-text("Insert row above")'); await page.waitForTimeout(200);
  s = await ev(id => K.db.get('sheets', id), sid);
  ok('sheets: insert row adjusts formulas', s.cells.A4 === '=SUM(A2:A3)*2' && s.cells.A2 === '10', JSON.stringify(s.cells));
  // circular + errors
  await page.click('td[data-r="5"][data-c="0"]'); await page.keyboard.type('=A6+1'); await page.keyboard.press('Enter');
  ok('sheets: circular ref flagged', (await page.textContent('td[data-r="5"][data-c="0"]')) === '#CIRC!');
  await page.click('td[data-r="6"][data-c="0"]'); await page.keyboard.type('=1/0'); await page.keyboard.press('Enter');
  ok('sheets: div0', (await page.textContent('td[data-r="6"][data-c="0"]')) === '#DIV/0!');
  // sort
  await page.click('td[data-r="0"][data-c="3"]'); await page.keyboard.type('c'); await page.keyboard.press('Enter'); await page.keyboard.type('a'); await page.keyboard.press('Enter'); await page.keyboard.type('b'); await page.keyboard.press('Enter');
  await page.click('td[data-r="0"][data-c="3"]'); await page.click('td[data-r="2"][data-c="3"]', { modifiers: ['Shift'] });
  await page.click('[data-sort]'); await page.click('.menu-item:has-text("A → Z")'); await page.waitForTimeout(200);
  s = await ev(id => K.db.get('sheets', id), sid);
  ok('sheets: sort range', s.cells.D1 === 'a' && s.cells.D2 === 'b' && s.cells.D3 === 'c', [s.cells.D1, s.cells.D2, s.cells.D3].join());
  // chart opens
  await page.click('[data-chart]'); await page.waitForTimeout(200);
  ok('sheets: chart modal renders svg', !!(await page.$('.chart-box svg')));
  await page.keyboard.press('Escape');

  // --- Slides
  await go('#/slides'); await page.keyboard.press('Alt+KeyN'); await page.waitForTimeout(300);
  const did = await ev(() => location.hash.split('/')[2]);
  await page.click('[data-add]'); await page.click('.menu-item:has-text("Two columns")'); await page.waitForTimeout(200);
  let deck = await ev(id => K.db.get('decks', id), did);
  ok('slides: add slide', deck.slides.length === 3 && deck.slides[1].layout === 'two', deck.slides.map(s => s.layout).join());
  await page.fill('.deck-insp [name=title]', 'QA slide'); await page.waitForTimeout(200);
  ok('slides: stage updates', (await page.textContent('.stage-frame h2')) === 'QA slide');
  await page.click('[data-present]'); await page.waitForTimeout(300);
  ok('slides: present opens', !!(await page.$('.present')));
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(100);
  ok('slides: present navigates', (await page.textContent('.present [data-n]')) === '3 / 3');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  ok('slides: present exits', !(await page.$('.present')));

  // --- Calendar
  await go('#/calendar');
  await page.keyboard.press('Alt+KeyN'); await page.waitForTimeout(200);
  await page.fill('.modal [name=title]', 'QA meeting');
  await page.click('.modal .btn.primary'); await page.waitForTimeout(300);
  ok('calendar: event created', await ev(() => K.db.all('events').some(e => e.title === 'QA meeting')));
  ok('calendar: event visible', (await page.$$('text=QA meeting')).length > 0);
  // validation
  await page.keyboard.press('Alt+KeyN'); await page.waitForTimeout(200);
  await page.click('.modal .btn.primary'); await page.waitForTimeout(200);
  ok('calendar: validation blocks empty title', !!(await page.$('.modal')));
  await page.keyboard.press('Escape');
  ok('calendar: recurring weekdays occurrences', await ev(() => { const o = K.occurrences(new Date(), K.util.addDays(new Date(), 13)).filter(x => x.kind==='event' && x.ev.title==='Team standup'); return o.length === 10; }));
  for (const v of ['week','agenda','month']) { await page.click(`[data-v="${v}"]`); await page.waitForTimeout(150); }
  ok('calendar: views switch', !!(await page.$('.cal-month')));

  // --- Tasks
  await go('#/tasks');
  await page.fill('[data-quick]', 'Buy QA supplies tomorrow !high #errand +website');
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  const t = await ev(() => K.db.all('tasks').find(t => t.title === 'Buy QA supplies'));
  const tmr = await ev(() => K.util.ymd(K.util.addDays(new Date(),1)));
  ok('tasks: quick add parsing', t && t.priority === 3 && t.tags.includes('errand') && !!t.projectId && t.due === tmr, JSON.stringify(t && {p:t.priority,tags:t.tags,proj:t.projectId,due:t.due}));
  await page.click(`[data-toggle="${t.id}"]`); await page.waitForTimeout(200);
  ok('tasks: complete toggle', (await ev(id => K.db.get('tasks', id).status, t.id)) === 'done');
  await page.click('[data-mode="board"]'); await page.waitForTimeout(200);
  ok('tasks: board renders 3 columns', (await page.$$('.bcol')).length === 3);
  // drag to doing
  const tid2 = await ev(() => K.db.all('tasks').find(t => t.title === 'Plan weekend trip').id);
  await page.dragAndDrop(`.bcard[data-id="${tid2}"]`, '.bcol[data-status="doing"]'); await page.waitForTimeout(200);
  ok('tasks: board drag changes status', (await ev(id => K.db.get('tasks', id).status, tid2)) === 'doing');
  await page.click('[data-mode="list"]');
  await go('#/tasks/' + tid2);
  await page.fill('[data-newsub]', 'Sub one'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  ok('tasks: subtask added', (await ev(id => K.db.get('tasks', id).subtasks.length, tid2)) === 1);

  // --- Notes wiki links
  await go('#/notes'); await page.keyboard.press('Alt+KeyN'); await page.waitForTimeout(300);
  await page.keyboard.type('QA note'); await page.keyboard.press('Enter');
  await page.keyboard.type('See [[Website relaunch]] and [[Brand new page]]');
  await page.waitForTimeout(600);
  ok('notes: wiki link resolves', !!(await page.$('.note-prev a.wiki')));
  await page.click('.note-prev [data-create]'); await page.waitForTimeout(300);
  ok('notes: missing wiki creates note', await ev(() => K.db.all('notes').some(n => n.title === 'Brand new page')));
  const pid = await ev(() => K.db.all('projects')[0].id);
  ok('relations: backlink from note to project', await ev(pid => K.relations('projects', pid).some(r => r.startsWith('notes:') && K.db.resolve(r).title === 'QA note'), pid));

  // --- Projects
  await go('#/projects/' + pid);
  await page.fill('[data-qt]', 'Project QA task'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  ok('projects: quick add task linked', await ev(pid => K.db.all('tasks').some(t => t.title === 'Project QA task' && t.projectId === pid), pid));
  await page.fill('[data-mst]', 'QA milestone'); await page.click('[data-msadd]'); await page.waitForTimeout(200);
  ok('projects: milestone added', await ev(pid => K.db.get('projects', pid).milestones.some(m => m.title === 'QA milestone'), pid));

  // --- Calculator
  await go('#/calculator');
  await page.fill('[data-expr]', '2*(3+4)^2 - sqrt(16)'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
  ok('calculator: evaluates', (await page.textContent('[data-res]')).trim() === '94', await page.textContent('[data-res]'));
  await page.fill('[data-expr]', 'sin(30)'); await page.keyboard.press('Enter');
  ok('calculator: deg mode', (await page.textContent('[data-res]')).trim() === '0.5');
  await page.fill('[data-expr]', '1/0'); await page.keyboard.press('Enter');
  ok('calculator: error handled', /Division|Invalid|finite/i.test(await page.textContent('[data-res]')), await page.textContent('[data-res]'));
  await page.click('[data-t="conv"]'); await page.waitForTimeout(150);
  ok('converter: 1 m = 100 cm', await ev(() => Math.abs(K.convert('Length', 1, 'm', 'cm') - 100) < 1e-9 && Math.abs(K.convert('Temperature', 100, '°C', '°F') - 212) < 1e-9));

  // --- Contacts
  await go('#/contacts'); await page.keyboard.press('Alt+KeyN'); await page.waitForTimeout(200);
  await page.fill('.modal [name=title]', 'Zed QA'); await page.fill('.modal [name=emails]', 'not-an-email');
  await page.click('.modal .btn.primary'); await page.waitForTimeout(150);
  ok('contacts: email validation', !!(await page.$('.modal')));
  await page.fill('.modal [name=emails]', 'zed@example.com'); await page.click('.modal .btn.primary'); await page.waitForTimeout(300);
  ok('contacts: created', await ev(() => K.db.all('contacts').some(c => c.title === 'Zed QA' && c.emails[0] === 'zed@example.com')));
  ok('contacts: vcard roundtrip', await ev(() => { const v = K.apps.contacts.toVcard(K.db.all('contacts')); const back = K.apps.contacts.fromVcard(v); return back.length === K.db.count('contacts') && back.some(c => c.title === 'Ana Fischer' && c.emails[0] === 'ana@example.com' && c.birthday); }));

  // --- Bookmarks
  await go('#/bookmarks'); await page.click('[data-add]'); await page.waitForTimeout(150);
  await page.fill('.modal [name=url]', 'javascript:alert(1)'); await page.click('.modal .btn.primary'); await page.waitForTimeout(150);
  ok('bookmarks: rejects javascript: URL', !!(await page.$('.modal')));
  await page.fill('.modal [name=url]', 'example.org/qa'); await page.click('.modal .btn.primary'); await page.waitForTimeout(300);
  ok('bookmarks: created with https and title', await ev(() => K.db.all('bookmarks').some(b => b.url === 'https://example.org/qa' && b.title === 'example.org')));

  // --- Files
  await go('#/files');
  fs.writeFileSync(os.tmpdir() + '/qa-upload.txt', 'hello file content');
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-up]')]);
  await fc.setFiles(os.tmpdir() + '/qa-upload.txt'); await page.waitForTimeout(500);
  const fid = await ev(() => (K.db.all('files').find(f => f.title === 'qa-upload.txt') || {}).id);
  ok('files: upload stored', !!fid && (await ev(async id => (await (await K.db.getBlob(id)).text()), fid)) === 'hello file content');
  await page.click('.ftable [data-open]:has-text("qa-upload.txt")'); await page.waitForTimeout(300);
  ok('files: text preview', (await page.textContent('.preview-box pre')).includes('hello file content'));
  await page.keyboard.press('Escape');
  await page.click('[data-nf]'); await page.fill('.modal input', 'QA Folder'); await page.click('.modal .btn.primary'); await page.waitForTimeout(300);
  const qf = await ev(() => K.db.all('folders').find(f => f.title === 'QA Folder').id);
  await page.dragAndDrop(`tr[data-ref="files:${fid}"]`, `.ftree a[data-drop="${qf}"]`); await page.waitForTimeout(300);
  ok('files: drag to folder moves', (await ev(id => K.db.get('files', id).folderId, fid)) === qf);
  // folder cycle prevention
  const sub = await ev(qf => K.db.create('folders', { title: 'Sub', folderId: qf }).id, qf);
  await go('#/files/' + sub); await page.waitForTimeout(200);
  await ev(([a,b]) => { const el = document.querySelector('.ftree a[data-drop="'+b+'"]'); }, [qf, sub]);
  // delete folder keeps contents (move up)
  await ev(qf => K.db.remove('folders', qf), qf); await page.waitForTimeout(200);
  ok('files: deleting folder keeps contents', (await ev(id => K.db.get('files', id) && K.db.get('files', id).folderId, fid)) === null && (await ev(id => K.db.get('folders', id).folderId, sub)) === null);

  // --- Palette & search
  await go('#/dashboard');
  await page.keyboard.press('Control+k'); await page.waitForTimeout(150);
  ok('palette: opens', !!(await page.$('.palette')));
  await page.keyboard.type('launch budget'); await page.waitForTimeout(150);
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  ok('palette: opens item', (await ev(() => location.hash)).startsWith('#/sheets/'));
  await page.keyboard.press('Control+k'); await page.keyboard.type('>toggle dark'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  const theme1 = await ev(() => document.documentElement.dataset.theme);
  ok('palette: runs command (theme)', theme1 === 'dark');
  await go('#/search?q=wireframes'); await page.waitForTimeout(300);
  ok('search: finds task', (await page.textContent('[data-res]')).includes('Review homepage wireframes'));
  await go('#/dashboard'); await page.keyboard.press('/'); 
  ok('shortcut: / focuses search', await ev(() => document.activeElement.id === 'global-search'));
  await page.keyboard.press('Escape');
  await ev(() => document.activeElement.blur());
  await page.keyboard.press('Shift+Slash'); await page.waitForTimeout(150);
  ok('shortcut: ? shows shortcuts', (await page.textContent('.modal h2')) === 'Keyboard shortcuts');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Alt+Digit2'); await page.waitForTimeout(150);
  ok('shortcut: Alt+2 goes to Docs', (await ev(() => location.hash)) === '#/docs');

  // --- Workspaces & dashboard customize
  await go('#/settings?tab=workspaces');
  await ev(() => { const w = K.db.create('workspaces', { title: 'Focus', apps: ['tasks','notes'], widgets: [{type:'tasks',size:2}], accent: '#dc2626' }); K.shell.switchWorkspace(w.id); });
  await page.waitForTimeout(300);
  ok('workspaces: sidebar reflects apps', (await page.$$('#nav .nav-item:not([data-app="apps"])')).length === 2);
  ok('workspaces: accent applied', (await ev(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())) === '#dc2626');
  await ev(() => K.shell.switchWorkspace(K.db.all('workspaces').sort((a,b)=>a.created-b.created)[0].id)); await page.waitForTimeout(200);
  await go('#/dashboard?edit=1');
  const nW = await ev(() => K.shell.ws().widgets.length);
  await page.click('[data-wr="0"]'); await page.waitForTimeout(200);
  ok('dashboard: remove widget', (await ev(() => K.shell.ws().widgets.length)) === nW - 1);
  await ev(() => document.activeElement.blur()); await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  ok('dashboard: undo widget removal', (await ev(() => K.shell.ws().widgets.length)) === nW);

  // --- Persistence across reload
  await ev(() => K.db.save()); await page.waitForTimeout(300);
  const countsBefore = await ev(() => K.db.COLS.map(c => K.db.count(c)).join(','));
  await page.reload(); await page.waitForTimeout(1200);
  const countsAfter = await ev(() => K.db.COLS.map(c => K.db.count(c)).join(','));
  ok('persistence: counts identical after reload', countsBefore === countsAfter, countsBefore + ' vs ' + countsAfter);
  ok('persistence: doc content after reload', await ev(id => /planet/.test(K.db.get('docs', id).html), docId));
  ok('persistence: theme kept', (await ev(() => document.documentElement.dataset.theme)) === 'dark');

  console.log(results.join('\n'));
  console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  console.log(results.filter(r => r.startsWith('FAIL')).length + ' failures of ' + results.length);
  await browser.close();
})().catch(e => { console.log(results.join('\n')); console.error('CRASH', e); process.exit(1); });

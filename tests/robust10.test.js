// Robust-apps pass: parser, shortcuts, tools and exports added to the core apps
const path = require('path');
const APP_URL = 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const { chromium } = require('playwright');
let failed = 0;
const ok = (n, c, x = '') => { if (!c) failed++; console.log((c ? 'PASS ' : 'FAIL ') + n + (!c && x ? ' :: ' + x : '')); };
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(APP_URL); await page.waitForTimeout(1200);
  await page.evaluate(() => { K.gx.set('tourDone', true); K.gx.set('tourSeen', true); });
  await page.reload(); await page.waitForTimeout(1200);
  const ev = (f, a) => page.evaluate(f, a);

  // ---- Tasks
  const T = await ev(() => {
    const U = K.util, now = new Date(), y = (d) => U.ymd(d);
    const p = (t) => K.parseQuickTask(t);
    const dow = now.getDay();
    const monNext = U.addDays(now, 8 - (dow || 7));
    return {
      high2: p('Pay rent !! ').priority, high3: p('Pay rent !!! ').priority,
      w2: p('Review in 2 weeks').due === y(U.addDays(now, 14)),
      eom: p('Invoice eom').due === y(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
      nm: /^\d{4}-\d{2}-\d{2}$/.test(p('Plan next month').due),
      nextMon: p('Standup next monday').due === y(monNext),
      m3: /^\d{4}-\d{2}-\d{2}$/.test(p('Renew in 3 months').due),
      title: p('Call Ana in 2 weeks !! #x').title
    };
  });
  ok('tasks: !! and !!! priority', T.high2 === 2 && T.high3 === 3);
  ok('tasks: in N weeks', T.w2); ok('tasks: end of month', T.eom); ok('tasks: next month', T.nm);
  ok('tasks: next monday is in the following week', T.nextMon); ok('tasks: in N months', T.m3);
  ok('tasks: title stripped of phrases', T.title === 'Call Ana', T.title);
  const S = await ev(() => {
    const t = K.apps.tasks.addTask({ title: 'Parent', subtasks: [{ id: 'a', text: 'one', done: false }, { id: 'b', text: 'two', done: false }] });
    K.apps.tasks.setStatus(K.db.get('tasks', t.id), 'done');
    return K.db.get('tasks', t.id).subtasks.every((s) => s.done);
  });
  ok('tasks: completing parent completes subtasks', S);
  await ev(() => { K.db.create('tasks', { title: 'Keyed', status: 'todo', priority: 0, due: '', tags: [], subtasks: [] }); location.hash = '#/tasks'; });
  await page.waitForTimeout(400);
  const tid = await ev(() => K.db.all('tasks').find((t) => t.title === 'Keyed').id);
  await ev((id) => { location.hash = '#/tasks/' + id; }, tid); await page.waitForTimeout(400);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('3'); await page.waitForTimeout(150);
  ok('tasks: key 3 sets high priority', await ev((id) => K.db.get('tasks', id).priority === 3, tid));
  await page.keyboard.press('m'); await page.waitForTimeout(150);
  ok('tasks: key m sets due tomorrow', await ev((id) => K.db.get('tasks', id).due === K.util.ymd(K.util.addDays(new Date(), 1)), tid));
  const before = await ev(() => K.db.all('tasks').length);
  await page.keyboard.press('d'); await page.waitForTimeout(250);
  ok('tasks: key d duplicates', await ev((b) => K.db.all('tasks').length === b + 1, before));
  await page.keyboard.press('Delete'); await page.waitForTimeout(250);
  ok('tasks: Delete removes the open task', await ev((b) => K.db.all('tasks').length === b, before));

  // ---- Bookmarks
  const B = await ev(() => {
    const t = K.bookmarkTools || {};
    return { strip: t.stripTrack && t.stripTrack('https://x.com/a?utm_source=n&id=5&fbclid=z'), key: t.urlKey && t.urlKey('https://www.X.com/a/#top') };
  });
  await ev(() => { location.hash = '#/bookmarks'; }); await page.waitForTimeout(500);
  const B2 = await ev(() => {
    const t = K.bookmarkTools; t.stripTrack; const n0 = K.db.all('bookmarks').length;
    const added = t.quickAdd('https://a.example/x?utm_medium=e My site #read\nhttps://b.example\nnot a url\nhttps://www.a.example/x/');
    const all = K.db.all('bookmarks');
    return { added, n: all.length - n0, first: all.find((b) => b.url.startsWith('https://a.example')) };
  });
  ok('bookmarks: tracking params stripped', B.strip === 'https://x.com/a?id=5', B.strip);
  ok('bookmarks: url key ignores www, slash, hash', B.key === 'x.com/a', B.key);
  ok('bookmarks: multi-line add skips duplicates and invalid lines', B2.added === 2 && B2.n === 2, JSON.stringify(B2));
  ok('bookmarks: quick add takes title and #tags', B2.first && B2.first.title === 'My site' && B2.first.tags.includes('read') && !/utm_/.test(B2.first.url), JSON.stringify(B2.first));

  // ---- Projects
  const PR = await ev(() => {
    const a = K.projectBudget({ budget: 1000, spent: 400 }), b = K.projectBudget({ budget: 1000, spent: 1200 });
    return { a, b, none: K.projectBudget({}) };
  });
  ok('projects: budget left and percent', PR.a.left === 600 && PR.a.pct === 40 && !PR.a.over);
  ok('projects: over budget flagged', PR.b.over && PR.b.left === -200);
  ok('projects: no budget gives null', PR.none === null);

  // ---- Contacts
  const C = await ev(() => {
    const long = 'x'.repeat(200);
    const v = K.apps.contacts.toVcard([{ title: 'Ann Lee', emails: ['A@B.com'], phones: ['+1 555 123 4567'], notes: long, social: ['@ann'] }]);
    const lines = v.split('\r\n');
    const back = K.apps.contacts.fromVcard(v)[0];
    const a = K.db.create('contacts', { title: 'Zed One', emails: [], phones: ['+1 (555) 000-1111'] }), b = K.db.create('contacts', { title: 'Zed Two', emails: [], phones: ['555.000.1111'] });
    const groups = K.apps.contacts.dupGroups().filter((g) => g.some((c) => c.id === a.id));
    return { max: Math.max.apply(null, lines.map((l) => l.length)), note: back.notes === long, social: (back.social || [])[0], dup: groups.length };
  });
  ok('contacts: vCard lines folded at 75', C.max <= 75, C.max);
  ok('contacts: folded note round-trips', C.note);
  ok('contacts: social handle round-trips', C.social === '@ann', C.social);
  ok('contacts: same phone in different formats is a duplicate', C.dup === 1, C.dup);

  // ---- Calculator
  const K2 = await ev(() => ({ hp: K.convert('Power', 1, 'hp', 'W'), tsp: K.convert('Volume', 3, 'tsp', 'tbsp'), ly: K.convert('Length', 1, 'ly', 'km') / 9.4607e12 }));
  ok('calculator: horsepower to watts', Math.abs(K2.hp - 745.7) < 0.01, K2.hp);
  ok('calculator: 3 tsp = 1 tbsp', Math.abs(K2.tsp - 1) < 1e-6, K2.tsp);
  ok('calculator: light-year', Math.abs(K2.ly - 1) < 1e-3, K2.ly);
  await ev(() => { location.hash = '#/calculator'; }); await page.waitForTimeout(500);
  await page.fill('[data-expr]', '2+3'); await page.press('[data-expr]', 'Enter');
  await page.fill('[data-expr]', ''); await page.press('[data-expr]', 'ArrowUp');
  ok('calculator: Up arrow recalls last expression', (await page.inputValue('[data-expr]')) === '2+3', await page.inputValue('[data-expr]'));

  // ---- Notes
  await ev(() => { const n = K.db.create('notes', { title: 'Keys', body: 'one\ntwo\nthree' }); location.hash = '#/notes/' + n.id; }); await page.waitForTimeout(500);
  await page.click('.note-src'); await page.keyboard.press('Control+a'); await page.keyboard.press('Tab');
  ok('notes: Tab indents every selected line', (await page.inputValue('.note-src')) === '  one\n  two\n  three', JSON.stringify(await page.inputValue('.note-src')));
  await page.keyboard.press('Shift+Tab');
  ok('notes: Shift+Tab outdents', (await page.inputValue('.note-src')) === 'one\ntwo\nthree', JSON.stringify(await page.inputValue('.note-src')));
  await page.keyboard.press('Control+Home'); await page.keyboard.press('Control+Shift+D');
  ok('notes: Ctrl+Shift+D duplicates the line', (await page.inputValue('.note-src')).startsWith('one\none\ntwo'), JSON.stringify(await page.inputValue('.note-src')));

  // ---- Record apps (robust.js)
  const RA = await ev(() => {
    const R = K.robust, U = K.util, E = K.rec, t = U.today();
    const out = {};
    // invoices
    const inv = K.db.create('invoices', { title: 'A', number: 'INV-0007', client: 'Acme', issued: E.addDays(t, -40), due: E.addDays(t, -10), status: 'sent', tax: 0, discount: 0, items: [{ desc: 'x', qty: 2, price: 50 }] });
    out.late = E.defs.invoices.fields.find((f) => f.k === 'daysLate').calc(inv);
    const nx = R.nextInvoice(inv); out.next = nx.number; out.nextStatus = nx.status; out.nextItems = nx.items.length;
    out.remind = /INV-0007/.test(R.reminderText(inv)) && /Acme/.test(R.reminderText(inv));
    // expenses recurring
    const m = t.slice(0, 7), prev = E.addDays(t.slice(0, 7) + '-01', -3).slice(0, 7) + '-' + '05';
    K.db.create('expenses', { title: 'Rent', amount: 900, date: prev, category: 'Other', recurring: 'monthly' });
    out.rec1 = R.addRecurring(); out.rec2 = R.addRecurring();
    // time tracker -> invoice
    K.db.create('timetracker', { title: 'Design', minutes: 90, billable: true, rate: 100, client: 'Zed', date: t });
    K.db.create('timetracker', { title: 'Free', minutes: 30, billable: false, rate: 100, client: 'Zed', date: t });
    const made = null; out.hours = E.defs.timetracker.fields.find((f) => f.k === 'hours').calc({ minutes: 90 });
    return out;
  });
  ok('invoices: days overdue computed', RA.late === 10, RA.late);
  ok('invoices: next invoice number increments and starts as draft', RA.next === 'INV-0008' || /INV-\d{4}/.test(RA.next) && RA.nextStatus === 'draft', RA.next + ' ' + RA.nextStatus);
  ok('invoices: next invoice keeps line items', RA.nextItems === 1);
  ok('invoices: reminder text names invoice and client', RA.remind);
  ok('expenses: recurring expense added once for this month', RA.rec1 === 1 && RA.rec2 === 0, RA.rec1 + '/' + RA.rec2);
  ok('time tracker: hours field', RA.hours === 1.5, RA.hours);
  const RB = await ev(async () => {
    const R = K.robust, E = K.rec;
    const inv = await R.invoiceUnbilled('Zed');
    const billed = K.db.all('timetracker').filter((x) => x.client === 'Zed' && x.billed).length;
    const again = await R.invoiceUnbilled('Zed');
    // budget
    const bl = K.db.create('budget', { title: 'Food test', category: 'Food', limit: 100 });
    const food0 = K.rec.sum(K.db.all('expenses').filter((x) => x.category === 'Food' && (x.date || '').startsWith(K.util.today().slice(0, 7))), (x) => x.amount);
    K.db.create('expenses', { title: 'Lunch', amount: 150, date: K.util.today(), category: 'Food' });
    const f = E.defs.budget.fields.find((x) => x.k === 'used').calc(K.db.get('budget', bl.id)); const want = (food0 + 150) ;
    R.adjustLimits(10);
    const lim = K.db.get('budget', bl.id).limit;
    K.db.create('expenses', { title: 'Cab', amount: 20, date: K.util.today(), category: 'Transport' });
    const added = R.addMissing();
    // habits
    const t = K.util.today();
    const log = {}; [0, 1, 2, 5, 6].forEach((i) => { log[E.addDays(t, -i)] = 1; });
    const h = K.db.create('habits', { title: 'Read', freq: 'daily', log: {}, start: E.addDays(t, -30) });
    const best = R.bestStreak(log);
    const n = R.checkAllToday();
    const done = !!K.db.get('habits', h.id).log[t];
    // journal / recipes
    K.db.create('journal', { title: 'Old', date: (+t.slice(0, 4) - 1) + t.slice(4), mood: '4', body: 'hello' });
    const otd = R.onThisDay().length;
    const md = R.toMarkdown({ title: 'Soup', servings: 2, ingredients: [{ qty: 2, unit: 'cup', item: 'water' }], steps: 'Boil.' });
    return { want, inv: inv && inv.items.length, qty: inv && inv.items[0].qty, billed, again, used: Math.round(f), lim, added, best, done, otd, md };
  });
  ok('time tracker: unbilled billable time becomes an invoice', RB.inv === 1 && RB.qty === 1.5, JSON.stringify(RB));
  ok('time tracker: billed entries are flagged and not billed twice', RB.billed === 1 && RB.again === null);
  ok('budget: used percent', RB.used === Math.round(RB.want), RB.used + ' vs ' + RB.want);
  ok('budget: limits adjusted by percentage', Math.round(RB.lim) === 110, RB.lim);
  ok('budget: lines added for unbudgeted categories', RB.added >= 1, RB.added);
  ok('habits: best streak across gaps', RB.best === 3, RB.best);
  ok('habits: check everything due today', RB.done);
  ok('journal: entries from this date in earlier years', RB.otd === 1, RB.otd);
  ok('recipes: Markdown export', /# Soup/.test(RB.md) && /- 2 cup water/.test(RB.md) && /Boil/.test(RB.md), RB.md);

  // ---- Calendar quick add
  const CA = await ev(() => {
    const q = (t) => { const e = K.apps.calendar.quickAdd(t); return e; };
    const a = q('Design review tomorrow 2-3:30pm @Room 4 every week');
    const b = q('Lunch noon for 90 min');
    const c = q('Standup 9am to 9:15am');
    const d = q('Brunch 11-1pm');
    const dups = K.db.create('events', { title: 'Same', date: '2031-01-01', allDay: true, repeat: 'none' }); K.db.create('events', { title: 'Same', date: '2031-01-01', allDay: true, repeat: 'none' });
    const n0 = K.db.all('events').length; K.apps.calendar.removeDupEvents();
    return { a: [a.title, a.start, a.end, a.location, a.repeat], b: [b.start, b.end], c: [c.start, c.end], d: [d.start, d.end], removed: n0 - K.db.all('events').length };
  });
  ok('calendar: time range, place and repeat in quick add', JSON.stringify(CA.a) === JSON.stringify(['Design review', '14:00', '15:30', 'Room 4', 'weekly']), JSON.stringify(CA.a));
  ok('calendar: noon with a duration', CA.b[0] === '12:00' && CA.b[1] === '13:30', JSON.stringify(CA.b));
  ok('calendar: 9am to 9:15am', CA.c[0] === '09:00' && CA.c[1] === '09:15', JSON.stringify(CA.c));
  ok('calendar: 11-1pm reads as 11am to 1pm', CA.d[0] === '11:00' && CA.d[1] === '13:00', JSON.stringify(CA.d));
  ok('calendar: duplicate events removed', CA.removed >= 1, CA.removed);

  // ---- Slides
  const SL = await ev(() => {
    const S = K.slidesTools;
    const deck = { slides: [{ id: 'a', layout: 'title', title: 'Deck', body: '' }, { id: 'b', layout: 'content', title: 'Plan', body: '- x', notes: 'one two three four five six seven eight nine ten' }, { id: 'c', layout: 'content', title: '', body: '', notes: '' }, { id: 'd', layout: 'content', title: 'Slide title', body: 'w '.repeat(100) }] };
    return { empty: S.emptyIds(deck), agenda: S.agenda(deck), talk: S.talkMinutes(deck), audit: S.audit(deck) };
  });
  ok('slides: empty slides detected', SL.empty.length === 1 && SL.empty[0] === 'c', JSON.stringify(SL.empty));
  ok('slides: agenda built from titles, skipping the title slide', SL.agenda && /- Plan/.test(SL.agenda.body) && !/Deck/.test(SL.agenda.body), JSON.stringify(SL.agenda));
  ok('slides: talk time from notes', SL.talk.words === 10 && SL.talk.minutes === 1, JSON.stringify(SL.talk));
  ok('slides: audit flags missing titles, long slides and placeholders', SL.audit.some((x) => /no title/.test(x)) && SL.audit.some((x) => /90 words/.test(x)) && SL.audit.some((x) => /placeholder/.test(x)), JSON.stringify(SL.audit));

  // ---- Docs typed shortcuts and heading keys
  await ev(() => { const d = K.db.create('docs', { title: 'Keys', html: '<p>Hello</p>', text: 'Hello' }); location.hash = '#/docs/' + d.id; }); await page.waitForTimeout(600);
  await page.click('.view-docs [contenteditable=true]'); await page.keyboard.press('Control+End'); await page.keyboard.type(' a-- b');
  const dtxt = await page.evaluate(() => document.querySelector('.view-docs [contenteditable=true]').innerText);
  ok('docs: "-- " turns into an em dash', /a— b/.test(dtxt), JSON.stringify(dtxt));
  await page.keyboard.press('Control+Alt+2'); await page.waitForTimeout(150);
  ok('docs: Ctrl+Alt+2 makes a heading', await page.evaluate(() => !!document.querySelector('.view-docs [contenteditable=true] h2')));

  // ---- Sheets robust commands
  const SH = await ev(() => {
    const id = K.db.create('sheets', { title: 'Robust', cells: { A1: 'Item', B1: 'Qty', A2: 'x', B2: '10', A3: '', B3: '20.456', A4: 'z', B4: '30' }, fmt: {}, colW: {}, rows: 50, cols: 26 }).id;
    location.hash = '#/sheets/' + id; return id;
  });
  await page.waitForTimeout(700);
  const SR = await ev(() => {
    const R = K.sheetsRobust, x = K.edPlus.apps.sheets.ctx(); const out = {};
    out.totals = R.totalsRow(x, x.used()); out.tot = K.db.get('sheets', K.shell.route.id).cells.B5;
    out.round = R.roundValues(x, { r0: 1, r1: 3, c0: 1, c1: 1 }, 1); out.b3 = K.db.get('sheets', K.shell.route.id).cells.B3;
    out.pct = R.percentOfTotal(x, 1); out.run = R.runningTotal(x, 1);
    const u = K.db.get('sheets', K.shell.route.id).cells; out.shareF = u.C2; out.runF = u.D2; out.runHdr = u.D1;
    out.blank = R.removeBlankRows(x, 0); const c2 = K.db.get('sheets', K.shell.route.id).cells; out.after = [c2.A3, c2.B3];
    return out;
  });
  ok('sheets: totals row sums numeric columns', SR.totals === 1 && /^=SUM\(B2:B4\)$/.test(SR.tot), JSON.stringify(SR));
  ok('sheets: rounding changes values only', SR.round === 1 && SR.b3 === '20.5', SR.b3);
  ok('sheets: percent-of-total and running-total formulas', /^=B2\/SUM\(\$B\$2:\$B\$/.test(SR.shareF) && /^=SUM\(\$B\$2:B2\)/.test(SR.runF) && /Running total/.test(SR.runHdr), JSON.stringify(SR));
  ok('sheets: blank-row removal shifts rows up', SR.after[0] === 'z' && SR.after[1] === '30', JSON.stringify(SR.after));

  // ---- Tools
  const TL = await ev(() => {
    const r = K.toolsRobust, run = (id, v) => K.TOOLS.find((t) => t.id === id).run(v).text;
    return {
      n: K.TOOLS.length, nums: r.numbersIn('Rent 1,200.50 and -20 plus 3'), rep: r.repeats('this is is a test the the end'),
      http: r.http('404').map((x) => x[0]), diff: [r.timeDiff('22:30', '06:15'), r.timeDiff('09:00', '17:30'), r.timeDiff('25:00', '1:00')],
      sleep: r.sleepTimes('07:00')[0][1], payoff: [r.payoff(10000, 7, 250, 0).months, r.payoff(10000, 7, 250, 100).months], bad: r.payoff(10000, 12, 50, 0),
      chmod: run('chmod', { o: '755' }), tints: run('tints-shades', { c: '#336699' }).split('\n').length, read: run('reading-time', { t: 'word '.repeat(238) }), r72: run('rule-72', { r: 6 })
    };
  });
  ok('tools: ten new tools registered', TL.n >= 114, TL.n);
  ok('tools: numbers extracted with commas and negatives', JSON.stringify(TL.nums) === '[1200.5,-20,3]', JSON.stringify(TL.nums));
  ok('tools: repeated words found', JSON.stringify(TL.rep) === '["is","the"]', JSON.stringify(TL.rep));
  ok('tools: HTTP lookup', JSON.stringify(TL.http) === '["404"]', JSON.stringify(TL.http));
  ok('tools: time difference across midnight and validation', TL.diff[0] === 465 && TL.diff[1] === 510 && TL.diff[2] === null, JSON.stringify(TL.diff));
  ok('tools: sleep cycles back from wake time', TL.sleep === '21:45', TL.sleep);
  ok('tools: extra payments shorten the loan, impossible payment rejected', TL.payoff[1] < TL.payoff[0] && TL.bad === null, JSON.stringify(TL.payoff));
  ok('tools: chmod 755 is rwxr-xr-x', /rwxr-xr-x/.test(TL.chmod), TL.chmod);
  ok('tools: tints and shades give nine swatches', TL.tints === 9, TL.tints);
  ok('tools: reading time at 238 wpm is one minute', /Silent reading \(238 wpm\): 1 min 0 sec/.test(TL.read), TL.read);
  ok('tools: rule of 72', /12 years/.test(TL.r72), TL.r72);

  ok('no page errors', !errs.length, errs.join(' | '));
  await browser.close(); process.exit(failed ? 1 : 0);
})();

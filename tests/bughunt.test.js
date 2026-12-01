// Edge cases and regressions found while hunting bugs in the robust pass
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

  const P = await ev(() => {
    const p = (t) => K.parseQuickTask(t), U = K.util, now = new Date();
    const nextFri = U.ymd(U.addDays(U.addDays(now, 8 - (now.getDay() || 7)), 4));
    let thrown = 0; ['', ' ', '!!', '😀 tomorrow', 'x'.repeat(5000), 'in 99999 weeks', 'in 0 days', '~0m', '#', '+', '!!! !! !'].forEach((t) => { try { p(t); } catch (e) { thrown++; } });
    return {
      monitor: p('Buy monitor').due, monTitle: p('Buy monitor').title, onMon: !!p('Call on mon').due, friday: !!p('Call Friday').due, sat: p('Sat down with Ana').due, sun: p('Sun cream').due,
      nextFri: p('Meet next friday').due === nextFri, nextFriTitle: p('Meet next friday').title, wow: p('Wow!!').priority, bang: p('Fix bug !!! now').priority, bangTitle: p('Fix bug !!! now').title, thrown,
      tues: !!p('Standup next tues').due, thurs: !!p('Review on thu').due
    };
  });
  ok('parser: "monitor" is not Monday', P.monitor === '' && P.monTitle === 'Buy monitor', JSON.stringify(P));
  ok('parser: "on mon" and "Friday" give dates', P.onMon && P.friday);
  ok('parser: ordinary words Sat and Sun are left alone', P.sat === '' && P.sun === '', P.sat + '/' + P.sun);
  ok('parser: next friday and its title', P.nextFri && P.nextFriTitle === 'Meet', P.nextFriTitle);
  ok('parser: !!! mid-sentence, not Wow!!', P.bang === 3 && P.bangTitle === 'Fix bug now' && P.wow === 0, JSON.stringify([P.bang, P.bangTitle, P.wow]));
  ok('parser: never throws on odd input', P.thrown === 0, P.thrown);
  ok('parser: next tues / on thu', P.tues && P.thurs);

  const F = await ev(() => {
    const u = K.apps.files.uniqueName;
    const a = K.db.create('files', { title: 'a.txt', size: 1, mime: 'text/plain', folderId: null });
    K.db.create('files', { title: 'a (2).txt', size: 1, mime: 'text/plain', folderId: null });
    return { two: u('a.txt', null), three: u('a (2).txt', null), upper: u('A.TXT', null), noext: u('README', null), batch: u('a.txt', null, ['a (3).txt', 'a (4).txt']), other: u('a.txt', 'zzz'), dot: u('.env', null) };
  });
  ok('files: next free number is used', F.two === 'a (3).txt' && F.three === 'a (3).txt', JSON.stringify(F));
  ok('files: case-insensitive and names taken in the same batch', F.upper === 'A (3).TXT' && F.batch === 'a (5).txt', JSON.stringify(F));
  ok('files: different folder, no extension, dotfile unchanged', F.other === 'a.txt' && F.noext === 'README' && F.dot === '.env', JSON.stringify(F));

  const C = await ev(() => {
    const note = 'x' + '😀'.repeat(60) + ' ' + 'é'.repeat(90) + ' end';
    const v = K.apps.contacts.toVcard([{ title: 'Zoe Q', emails: [], phones: [], notes: note }]);
    const back = K.apps.contacts.fromVcard(v)[0];
    return { same: back.notes === note, broken: /[\ud800-\udbff]\r\n /.test(v) };
  });
  ok('contacts: vCard folding never splits an emoji', !C.broken && C.same, JSON.stringify(C));

  await ev(() => { location.hash = '#/bookmarks'; }); await page.waitForTimeout(500);
  const B = await ev(() => {
    const t = K.bookmarkTools; const n0 = K.db.all('bookmarks').length;
    const added = t.quickAdd('localhost:3000/app\nexample.com/p?utm_source=x&a=1#frag\nftp://files.example.org/x\njavascript:alert(1)\n   \nhttps://example.com/p?a=1');
    const l = K.db.all('bookmarks').slice(n0).map((b) => b.url);
    return { added, l };
  });
  ok('bookmarks: localhost, bare domain, ftp accepted; javascript rejected; duplicate after cleanup skipped', B.added === 3 && !B.l.some((u) => /^javascript/.test(u)), JSON.stringify(B));

  const E = await ev(() => {
    const R = K.robust, E = K.rec, U = K.util, t = U.today(), y = +t.slice(0, 4);
    const month = t.slice(0, 7), d = (yr, m) => yr + '-' + String(m).padStart(2, '0') + '-15';
    const mm = +t.slice(5, 7);
    K.db.create('expenses', { title: 'Insurance', amount: 400, date: d(y - 1, mm), category: 'Other', recurring: 'yearly' });
    K.db.create('expenses', { title: 'Phone', amount: 30, date: d(y - 2, mm), category: 'Other', recurring: 'monthly' });
    const a = R.addRecurring(), b = R.addRecurring();
    const mine = K.db.all('expenses').filter((x) => x.date && x.date.slice(0, 7) === month && (x.title === 'Insurance' || x.title === 'Phone')).map((x) => x.title).sort();
    // invoice with no client and no items
    const inv = K.db.create('invoices', { title: 'Bare', number: '', client: '', status: 'draft', items: [] });
    const nx = R.nextInvoice(inv);
    K.db.create('timetracker', { title: 'NoClient', minutes: 60, billable: true, rate: 50, date: t });
    return { a, b, mine, nxNum: nx.number };
  });
  ok('expenses: yearly and monthly recurring land once in this month', E.a >= 2 && E.b === 0 && E.mine.join() === 'Insurance,Phone', JSON.stringify(E));
  ok('invoices: next invoice from a blank one still gets a number', /\d/.test(E.nxNum), E.nxNum);
  const TT = await ev(async () => { const m = await K.robust.invoiceUnbilled(''); return m ? { n: m.number, items: m.items.length } : null; });
  ok('time tracker: unbilled entries without a client still invoice', TT && TT.items >= 1, JSON.stringify(TT));

  const S = await ev(() => {
    const T = K.slidesTools; let thrown = 0;
    [{ slides: [] }, { slides: [{}] }, { slides: [{ title: null, body: undefined }] }].forEach((d) => { try { T.audit(d); T.emptyIds(d); T.agenda(d); T.talkMinutes(d); } catch (e) { thrown++; } });
    return thrown;
  });
  ok('slides: tools tolerate empty or malformed decks', S === 0, S);

  const D = await ev(() => { try { const b = document.createElement('div'); K.WIDGETS.upnext.render(b); K.WIDGETS.streak.render(b); return b.textContent.length > 0; } catch (e) { return String(e); } });
  ok('dashboard: Up next and Streak render with no data', D === true, D);

  // Notes: locked note must not change on Tab
  await ev(() => { const n = K.db.create('notes', { title: 'Locked', body: 'abc', locked: true }); location.hash = '#/notes/' + n.id; }); await page.waitForTimeout(600);
  await page.click('.note-src'); await page.keyboard.press('Control+a'); await page.keyboard.press('Tab');
  ok('notes: Tab does not edit a locked note', (await page.inputValue('.note-src')) === 'abc', await page.inputValue('.note-src'));
  // Calculator remembers the converter category
  await ev(() => { location.hash = '#/calculator'; }); await page.waitForTimeout(400);
  await ev(() => K.db.setSetting('calcCat', 'Nonsense')); await page.reload(); await page.waitForTimeout(900);
  await ev(() => { location.hash = '#/calculator'; }); await page.waitForTimeout(400);
  ok('calculator: an unknown saved category falls back safely', !errs.length, errs.join('|'));

  ok('no page errors', !errs.length, errs.join(' | '));
  await browser.close(); process.exit(failed ? 1 : 0);
})();

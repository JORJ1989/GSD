// QA pass 2: responsiveness
const path = require('path');
const os = require('os');
const APP_URL = 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const SHOTS = process.env.SHOTS_DIR || os.tmpdir();
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const sizes = [['mobile', 390, 844, true], ['tablet', 820, 1180, true], ['laptop', 1280, 760, false]];
  const out = [];
  for (const [name, w, h, touch] of sizes) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: name === 'mobile' });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.goto(APP_URL); await page.waitForTimeout(1000);
    const ev = (f, a) => page.evaluate(f, a);
    const ids = await ev(() => ({ docs: K.db.all('docs')[0].id, sheets: K.db.all('sheets')[0].id, slides: K.db.all('decks')[0].id, notes: K.db.all('notes')[0].id, projects: K.db.all('projects')[0].id, contacts: K.db.all('contacts')[0].id, tasks: K.db.all('tasks')[0].id }));
    const routes = ['dashboard', 'docs', 'docs/' + ids.docs, 'sheets/' + ids.sheets, 'slides/' + ids.slides, 'calendar', 'tasks', 'tasks/' + ids.tasks, 'notes/' + ids.notes, 'projects/' + ids.projects, 'calculator', 'contacts/' + ids.contacts, 'bookmarks', 'files', 'search?q=web', 'settings?tab=workspaces', 'settings?tab=data', 'settings?tab=prefs', 'settings?tab=shortcuts', 'tools', 'tools/loan-calc', 'tools/palette', 'tools/pomodoro', 'tools/json', 'calendar?view=day', 'apps', 'deals', 'invoices', 'expenses', 'timetracker', 'habits', 'budget', 'debts', 'mindmaps', 'whiteboard', 'roadmap', 'mood', 'meals', 'risks', 'wiki', 'recipes', 'team', 'familytree', 'babylog', 'games', 'grades', 'splitter', 'matrix', 'palettes', 'sprints', 'quotes', 'meters', 'content'];
    for (const r of routes) {
      await ev(r => location.hash = '#/' + r, r); await page.waitForTimeout(350);
      const m = await ev(() => {
        const de = document.documentElement;
        const bodyOverflow = de.scrollWidth - innerWidth;
        // elements overflowing the viewport horizontally (ignoring intentionally scrollable containers)
        const bad = [];
        document.querySelectorAll('#main *, #view *').forEach(el => {
          const r = el.getBoundingClientRect();
          if (!r.width || el.closest('.grid-wrap,.board,.ra-board,.ra-tablewrap,.ra-lwrap,.ra-week,.ra-hgrid,.ra-tl,.ra-orgwrap,.ra-famwrap,.cal-week,.deck-thumbs,.timeline,.tagbar,.set-tabs,.ftable,.toolbar .seg,.pal-list,.thumb')) return;
          let p = el.parentElement, clipped = false;
          while (p && p !== document.body) { const cs = getComputedStyle(p); if (/(auto|scroll|hidden)/.test(cs.overflowX)) { const pr = p.getBoundingClientRect(); if (r.right > pr.right + 1) clipped = true; break; } p = p.parentElement; }
          if (r.right > innerWidth + 1 && !clipped) bad.push(el.tagName + '.' + (el.className.baseVal ?? el.className).toString().slice(0, 30) + ' ' + Math.round(r.right));
        });
        const sbVisible = getComputedStyle(document.getElementById('sidebar')).transform;
        return { bodyOverflow, bad: bad.slice(0, 5), sb: sbVisible };
      });
      const tag = r.replace(/[\/?=]/g, '_').slice(0, 30);
      await page.screenshot({ path: `${SHOTS}/${name}_${tag}.png` });
      out.push(`${name} ${r.padEnd(28)} bodyOverflow=${m.bodyOverflow} ${m.bad.length ? 'OVERFLOW ' + m.bad.join(', ') : 'ok'}`);
    }
    if (name === 'mobile') {
      // drawer navigation
      await page.click('.tb-menu'); await page.waitForTimeout(300);
      const open = await ev(() => document.getElementById('sidebar').getBoundingClientRect().left >= 0);
      await page.screenshot({ path: SHOTS + '/mobile_drawer.png' });
      await page.click('#nav [data-app="notes"]'); await page.waitForTimeout(400);
      const closed = await ev(() => document.getElementById('sidebar').getBoundingClientRect().right <= 0 && location.hash === '#/notes');
      out.push('mobile drawer opens=' + open + ' closesOnNav=' + closed);
      // list -> detail -> back
      await page.click('.list-row'); await page.waitForTimeout(300);
      const det = await ev(() => getComputedStyle(document.querySelector('.split-list')).display === 'none' && getComputedStyle(document.querySelector('.split-detail')).display !== 'none');
      await page.click('.back-link'); await page.waitForTimeout(300);
      const back = await ev(() => getComputedStyle(document.querySelector('.split-list')).display !== 'none');
      out.push('mobile list/detail toggle detail=' + det + ' back=' + back);
      // palette full screen and modal
      await page.click('.tb-search-btn'); await page.waitForTimeout(200);
      const pal = await ev(() => { const r = document.querySelector('.palette').getBoundingClientRect(); return r.width >= innerWidth - 2; });
      await page.screenshot({ path: SHOTS + '/mobile_palette.png' });
      await page.keyboard.press('Escape');
      await ev(() => location.hash = '#/contacts'); await page.waitForTimeout(200);
      await page.click('.tb-new'); await page.waitForTimeout(300);
      const modal = await ev(() => { const m = document.querySelector('.modal'); return m && m.getBoundingClientRect().width >= innerWidth - 2; });
      await page.screenshot({ path: SHOTS + '/mobile_modal.png' });
      out.push('mobile palette fullwidth=' + pal + ' modal fullwidth=' + modal);
      await page.keyboard.press('Escape');
      // tap targets in topbar >= 32px
      const small = await ev(() => Array.from(document.querySelectorAll('#topbar button, #nav a')).filter(b => b.offsetParent && (b.getBoundingClientRect().height < 32)).map(b => b.className));
      out.push('mobile small tap targets: ' + (small.length ? small.join(',') : 'none'));
    }
    out.push(name + ' errors: ' + (errs.join('; ') || 'none'));
    await ctx.close();
  }
  console.log(out.join('\n'));
  await browser.close();
})();

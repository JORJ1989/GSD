// GSD 4.2: template gallery fixes (click, scroll, keyboard, favorites) and the eight page tools in every app.
// Usage: node tests/v42.test.js   (Playwright; set CHROME_PATH to use an installed Chrome, APP_URL to point elsewhere)
const path = require('path');
const APP_URL = process.env.APP_URL || 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(Object.assign({ args: ['--no-sandbox'] }, process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}));
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().split('\n')[0]); });
  await page.goto(APP_URL); await page.waitForTimeout(2000);
  // close the first-run tour so it does not sit over the page
  for (let i = 0; i < 3; i++) { await page.evaluate(() => document.querySelectorAll('.gx-ov').forEach((o) => { const x = o.querySelector('[data-x]'); if (x) x.click(); else o.remove(); })); await page.waitForTimeout(300); }
  let pass = 0, fail = 0; const ok = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' :: ' + x : '')); };
  for (const k of ['docs', 'sheets', 'slides']) {
    for (const where of ['landing', 'app']) {
      // navigate the way a person does
      if (where === 'landing') { await page.locator('#nav .nav-item[data-app="' + k + '"]').first().click(); }
      else await page.evaluate(k => { location.hash = '#/' + k; }, k);
      await page.waitForTimeout(1300);
      const hash = await page.evaluate(() => location.hash);
      const inPreview = await page.evaluate(() => !!document.querySelector('.lg-prev-in .vw-home'));
      ok(k + '/' + where + ': no gallery inside the inert preview', !inPreview);
      const live = page.locator('#view .vw-home').first();
      ok(k + '/' + where + ': live gallery shown (' + hash + ')', await live.count() > 0);
      // scroll with the wheel
      const body = live.locator('.vw-body'); const bb = await body.boundingBox();
      await page.mouse.move(bb.x + bb.width / 2, bb.y + Math.min(80, bb.height / 2));
      await page.mouse.wheel(0, 700); await page.waitForTimeout(500);
      const st = await body.evaluate(b => b.scrollTop);
      ok(k + '/' + where + ': gallery scrolls with the wheel', st > 100, 'scrollTop=' + st);
      // simulate a background save re-render; scroll and search should survive
      await page.evaluate(() => K.shell.render()); await page.waitForTimeout(400);
      const st2 = await page.locator('#view .vw-home .vw-body').first().evaluate(b => b.scrollTop);
      ok(k + '/' + where + ': scroll kept after a re-render', Math.abs(st2 - st) < 5, st + ' -> ' + st2);
      await page.locator('#view .vw-home .vw-body').first().evaluate(b => { b.scrollTop = 0; b.dispatchEvent(new Event('scroll')); });
      // click near the TOP of a thumbnail (where the old Preview button sat), away from the corner icons
      const tile = page.locator('#view .vw-home .vw-it').nth(4); await tile.scrollIntoViewIfNeeded();
      const tb = await tile.boundingBox();
      await page.mouse.click(tb.x + tb.width / 2, tb.y + 14); await page.waitForTimeout(1000);
      const h2 = await page.evaluate(() => location.hash);
      ok(k + '/' + where + ': clicking a template opens a new item', new RegExp('^#/' + k + '/[a-z0-9]+$').test(h2), h2);
      ok(k + '/' + where + ': no dialog left open', (await page.evaluate(() => document.querySelectorAll('.gx-ov').length)) === 0);
    }
    // keyboard: search, ArrowDown, Enter
    await page.evaluate(k => { location.hash = '#/' + k; }, k); await page.waitForTimeout(1200);
    await page.locator('#view .vw-home [data-q]').fill(''); await page.waitForTimeout(200);
    await page.locator('#view .vw-home [data-q]').focus(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await page.waitForTimeout(1000);
    ok(k + ': keyboard (ArrowDown, ArrowRight, Enter) opens a template', new RegExp('^#/' + k + '/').test(await page.evaluate(() => location.hash)));
    // favorites and recent
    await page.evaluate(k => { location.hash = '#/' + k; }, k); await page.waitForTimeout(1200);
    const t = page.locator('#view .vw-home .vw-it').nth(2); await t.hover(); await t.locator('.vw-fav').click(); await page.waitForTimeout(300);
    const opts = await page.locator('#view .vw-home [data-cat] option').allTextContents();
    ok(k + ': star adds a Favorites category', opts.some(o => /Favorites · 1/.test(o)) && opts.some(o => /Recently used/.test(o)), opts.slice(0, 3).join(' | '));
    await page.evaluate(k => K.tpl.toggleFavorite(k, K.tpl.favorites(k)[0]), k);
  }
  // mobile: touch scrolling area exists and tiles are tappable
  const go = async (h) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(900); };
  ok('page button in top bar', await page.locator('[data-evpage]').count() === 1);
  // every app renders + has the progress bar and back-to-top (sample across many apps)
  const apps = await page.evaluate(() => K.shell.visibleApps().slice(0, 400));
  let bad = [];
  for (const a of apps) { await page.evaluate(h => { location.hash = h; }, '#/' + a); await page.waitForTimeout(120); const r = await page.evaluate(() => ({ p: !!document.getElementById('ev-progress'), t: !!document.getElementById('ev-top'), b: document.querySelectorAll('[data-evpage]').length, err: !!document.querySelector('#view .err') })); if (!r.p || !r.t || r.b !== 1 || r.err) bad.push(a + JSON.stringify(r)); }
  ok('all ' + apps.length + ' apps render with the page tools', bad.length === 0, bad.slice(0, 4).join(' '));
  // 1. scroll memory
  await go('#/landing/docs'); await page.evaluate(() => { const v = document.getElementById('view'); v.scrollTop = 900; v.dispatchEvent(new Event('scroll')); }); await page.waitForTimeout(200);
  const y0 = await page.evaluate(() => document.getElementById('view').scrollTop);
  await go('#/tasks'); await go('#/landing/docs'); await page.waitForTimeout(600);
  const y1 = await page.evaluate(() => document.getElementById('view').scrollTop);
  ok('1. scroll position remembered per page', y0 > 500 && Math.abs(y1 - y0) < 5, y0 + ' -> ' + y1);
  // 2 + 3. back to top + progress
  ok('2. back-to-top button visible when scrolled', await page.evaluate(() => document.getElementById('ev-top').classList.contains('on')));
  ok('3. progress bar shows progress', await page.evaluate(() => parseFloat(document.querySelector('#ev-progress i').style.width) > 5));
  await page.click('#ev-top'); await page.waitForTimeout(800);
  ok('2. back-to-top scrolls up', await page.evaluate(() => document.getElementById('view').scrollTop) < 10);
  // 4. focus mode
  await go('#/tasks'); await page.keyboard.press('Control+Shift+KeyF'); await page.waitForTimeout(300);
  ok('4. focus mode hides sidebar and ribbon', await page.evaluate(() => document.documentElement.classList.contains('ev-focus') && getComputedStyle(document.getElementById('sidebar')).display === 'none' && Array.from(document.querySelectorAll('#main>.rb')).every(r => getComputedStyle(r).display === 'none')));
  await page.click('#ev-focus-exit'); await page.waitForTimeout(300);
  ok('4. leave focus mode', await page.evaluate(() => !document.documentElement.classList.contains('ev-focus') && getComputedStyle(document.getElementById('sidebar')).display !== 'none'));
  // 5. text size per app
  await page.keyboard.press('Alt+Equal'); await page.keyboard.press('Alt+Equal'); await page.waitForTimeout(200);
  const zt = await page.evaluate(() => K.everywhere.sizeOf('tasks'));
  await go('#/notes'); const zn = await page.evaluate(() => getComputedStyle(document.getElementById('view')).zoom);
  await go('#/tasks'); const zt2 = await page.evaluate(() => getComputedStyle(document.getElementById('view')).zoom);
  ok('5. text size is per app', zt === 1.2 && String(zn) === '1' && String(zt2) === '1.2', zt + ' notes=' + zn + ' tasks=' + zt2);
  await page.keyboard.press('Alt+Digit0'); await page.waitForTimeout(200);
  ok('5. Alt 0 resets', await page.evaluate(() => K.everywhere.sizeOf('tasks')) === 1);
  // 6. recent pages
  await page.keyboard.press('Alt+KeyR'); await page.waitForTimeout(400);
  const items = await page.locator('.ev-recent li a').count();
  ok('6. recent pages lists other pages', items >= 3, items + ' items');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(700);
  ok('6. Enter jumps to a recent page', (await page.evaluate(() => location.hash)) !== '#/tasks' && (await page.locator('.ev-recent').count()) === 0, await page.evaluate(() => location.hash));
  // 7. copy link
  await go('#/notes'); await page.evaluate(() => K.everywhere.copyLink()); await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok('7. copy link copies this page', /#\/notes$/.test(clip), clip.slice(-30));
  // page menu opens
  await page.click('[data-evpage]'); await page.waitForTimeout(300);
  const mt = await page.evaluate(() => document.body.innerText.includes('Focus mode') && document.body.innerText.includes('Print this page'));
  ok('menu lists the page tools', mt); await page.keyboard.press('Escape');
  // 8. print css hides chrome
  await page.emulateMedia({ media: 'print' });
  ok('8. print hides sidebar, ribbon and page tools', await page.evaluate(() => ['#sidebar', '#topbar', '#ev-top'].every(s => getComputedStyle(document.querySelector(s)).display === 'none')));
  await page.emulateMedia({ media: 'screen' });
  // shortcuts listed
  ok('shortcuts help lists new keys', await page.evaluate(() => K.shell.shortcuts.some(s => /Focus/.test(s[1]))));
  ok('no page or console errors', errs.length === 0, [...new Set(errs)].slice(0, 3).join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed');
  await browser.close();
})().catch((e) => { console.log('FAIL crash :: ' + e.message); process.exit(1); });

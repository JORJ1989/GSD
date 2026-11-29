// Ribbon: the chevron folds the tools away (worksheet visible), the choice is remembered, and a tab tap unfolds
const path = require('path');
const APP_URL = 'file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const { chromium } = require('playwright');
let failed = 0;
const ok = (n, c, x = '') => { if (!c) failed++; console.log((c ? 'PASS ' : 'FAIL ') + n + (!c && x ? ' :: ' + x : '')); };
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  for (const vp of [{ width: 390, height: 760 }, { width: 1280, height: 800 }]) {
    const page = await browser.newPage({ viewport: vp }); const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(APP_URL); await page.waitForTimeout(1200);
    await page.evaluate(() => { K.gx.set('tourDone', true); K.gx.set('tourSeen', true); localStorage.removeItem('gsd.rb.collapsed'); });
    await page.reload(); await page.waitForTimeout(1200);
    const id = await page.evaluate(() => { const s = K.db.create('sheets', { title: 'Fold test', cells: { A1: '7' }, fmt: {}, colW: {}, rows: 100, cols: 26 }); location.hash = '#/sheets/' + s.id; return s.id; });
    await page.waitForTimeout(700);
    const size = async () => page.evaluate(() => { const g = document.querySelector('.view-sheets .grid-wrap').getBoundingClientRect(); return Math.round(g.height); });
    const tag = vp.width < 500 ? 'phone' : 'desktop';
    const open = await size();
    await page.click('.view-sheets .rb-qa .rb-caret'); await page.waitForTimeout(200);
    const folded = await size();
    ok(tag + ': folding gives the worksheet more room', folded > open + 60, open + ' -> ' + folded);
    ok(tag + ': folded hides the formula bar and tools', await page.evaluate(() => getComputedStyle(document.querySelector('.view-sheets .rb-body')).display === 'none' && getComputedStyle(document.querySelector('.view-sheets .sheet-bar')).display === 'none'));
    ok(tag + ': the tab strip and chevron stay visible', await page.isVisible('.view-sheets .rb-tabs') && await page.isVisible('.view-sheets .rb-qa .rb-caret'));
    await page.reload(); await page.waitForTimeout(900);
    ok(tag + ': the fold is remembered after reload', await page.evaluate(() => document.querySelector('.view-sheets .rb').classList.contains('collapsed')));
    await page.click('.view-sheets .rb-tab >> nth=1'); await page.waitForTimeout(200);
    ok(tag + ': tapping a tab unfolds', await page.evaluate(() => !document.querySelector('.view-sheets .rb').classList.contains('collapsed')));
    ok(tag + ': no page errors', !errs.length, errs.join(' | '));
    if (process.env.SHOT && vp.width < 500) { await page.click('.view-sheets .rb-qa .rb-caret'); await page.waitForTimeout(200); await page.screenshot({ path: process.env.SHOT }); }
    await page.close();
  }
  await browser.close(); process.exit(failed ? 1 : 0);
})();

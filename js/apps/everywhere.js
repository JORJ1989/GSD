/* Everywhere: eight improvements that work in every app, because they hook the shell rather than any one app.
   1. Scroll memory: each page (app, item, landing page) remembers where you were and goes back there.
   2. Back to top: a button appears after you scroll down a long page.
   3. Reading progress: a thin bar under the top bar shows how far down the page you are.
   4. Focus mode: hides the sidebar, the app ribbon, banners and side lists (Ctrl/⌘ Shift F, or the Page menu).
   5. Text size for each app: make one app bigger or smaller without changing the others (Alt =, Alt -, Alt 0).
   6. Recent pages: jump back to any of the last 30 pages you opened, across all apps (Alt R).
   7. Copy link to this page, for bookmarks or notes (the link opens the same app and item).
   8. Print this page with the sidebar, ribbon and buttons left out.
   All of them are in the Page menu (the sliders button in the top bar) and in the command palette.
   Load after views-templates.js and before splash.js and main.js. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, S = K.shell, esc = U.esc;
  const LS = {
    get: (k, d) => { try { const v = localStorage.getItem('gsd.ev.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem('gsd.ev.' + k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } }
  };
  const viewEl = () => document.getElementById('view');
  const routeKey = () => location.hash.replace(/\?.*$/, '') || '#/';
  const appKey = () => ((S.route && S.route.app) || 'dashboard');
  const isMac = /Mac|iP(hone|ad|od)/.test(navigator.platform || '');
  const MOD = isMac ? '⌘' : 'Ctrl';

  /* ---------- styles ---------- */
  const st = document.createElement('style'); st.setAttribute('data-everywhere', '');
  st.textContent = `
#ev-progress{position:absolute;left:0;right:0;top:0;height:2px;z-index:25;pointer-events:none;background:transparent}
#ev-progress>i{display:block;height:100%;width:0;background:var(--accent);transition:width .08s linear;opacity:.85}
#main{position:relative}
#ev-top{position:absolute;right:22px;bottom:22px;z-index:40;width:42px;height:42px;display:grid;place-items:center;border:1px solid var(--line);background:var(--surface);color:var(--text);cursor:pointer;box-shadow:var(--shadow);opacity:0;transform:translateY(10px);pointer-events:none;transition:opacity .18s,transform .18s}
#ev-top.on{opacity:1;transform:none;pointer-events:auto}
#ev-top:hover{color:var(--accent)}
#ev-focus-exit{position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:60;display:none;align-items:center;gap:8px;padding:5px 12px;font-size:12px;border:1px solid var(--line);background:var(--surface);color:var(--text-2);box-shadow:var(--shadow);cursor:pointer;opacity:.35;transition:opacity .15s}
#ev-focus-exit:hover{opacity:1;color:var(--text)}
html.ev-focus #ev-focus-exit{display:inline-flex}
html.ev-focus #sidebar,html.ev-focus #scrim,html.ev-focus #main>.rb,html.ev-focus .gx-remind,html.ev-focus .split-list,html.ev-focus .links-panel{display:none!important}
html.ev-focus #topbar{opacity:.25;transition:opacity .2s}
html.ev-focus #topbar:hover,html.ev-focus #topbar:focus-within{opacity:1}
#view.ev-zoomed{zoom:var(--ev-zoom,1)}
.ev-size{display:flex;align-items:center;gap:6px;padding:4px 12px 8px;font-size:12px;color:var(--text-3)}
.ev-size button{width:28px;height:26px;border:1px solid var(--line-2);background:var(--surface);color:var(--text);cursor:pointer;font-weight:600}
.ev-size button:hover{background:var(--hover)}
.ev-size b{min-width:42px;text-align:center;color:var(--text)}
.ev-recent{display:flex;flex-direction:column;gap:8px;min-width:min(560px,86vw)}
.ev-recent input{height:36px;padding:0 12px;border:1px solid var(--line-2);background:var(--surface);color:var(--text)}
.ev-recent ul{list-style:none;margin:0;padding:0;max-height:52vh;overflow:auto;display:flex;flex-direction:column;gap:2px}
.ev-recent li a{display:flex;align-items:center;gap:10px;padding:8px 10px;color:var(--text);text-decoration:none}
.ev-recent li a:hover,.ev-recent li a.on{background:var(--sel)}
.ev-recent li a span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ev-recent li a em{font-style:normal;color:var(--text-3);font-size:12px;white-space:nowrap}
.ev-recent li a small{color:var(--text-3);font-size:11px;text-transform:uppercase;letter-spacing:.04em;min-width:84px}
@media (max-width:760px){#ev-top{right:14px;bottom:14px}}
@media print{#ev-top,#ev-progress,#ev-focus-exit,.rb,.gx-remind,.vw-home,[data-vwbtn]{display:none!important}#view{zoom:1!important}}
`;
  document.head.appendChild(st);

  /* ---------- 1. scroll memory ---------- */
  const scrolls = LS.get('scroll', {});
  let saveTimer = null, curKey = null;
  const remember = () => {
    const v = viewEl(); if (!v || !curKey) return;
    if (v.scrollTop > 0) scrolls[curKey] = Math.round(v.scrollTop); else delete scrolls[curKey];
    const ks = Object.keys(scrolls); if (ks.length > 120) ks.slice(0, ks.length - 120).forEach((k) => delete scrolls[k]);
    clearTimeout(saveTimer); saveTimer = setTimeout(() => LS.set('scroll', scrolls), 400);
  };
  const restore = (key) => {
    const y = scrolls[key]; if (!y) return;
    const v = viewEl(); let tries = 0;
    const go = () => { if (routeKey() !== key) return; if (v.scrollHeight - v.clientHeight >= y - 2 || tries > 8) { v.scrollTop = y; tick(); return; } tries++; setTimeout(go, 80); };
    requestAnimationFrame(go);
  };

  /* ---------- 2 + 3. back to top and reading progress ---------- */
  let topBtn = null, bar = null;
  const tick = () => {
    const v = viewEl(); if (!v || !bar) return;
    const max = v.scrollHeight - v.clientHeight, y = v.scrollTop;
    bar.firstChild.style.width = max > 40 ? Math.min(100, (y / max) * 100) + '%' : '0';
    topBtn.classList.toggle('on', y > 700);
  };

  /* ---------- 4. focus mode ---------- */
  const setFocus = (on, quiet) => {
    document.documentElement.classList.toggle('ev-focus', !!on); LS.set('focus', !!on);
    if (!quiet) UI.toast(on ? 'Focus mode on. Press ' + MOD + ' Shift F to leave it.' : 'Focus mode off', { ms: 1800 });
  };
  const toggleFocus = () => setFocus(!document.documentElement.classList.contains('ev-focus'));

  /* ---------- 5. text size per app ---------- */
  const SIZES = [0.8, 0.9, 1, 1.1, 1.2, 1.35, 1.5];
  const sizes = LS.get('size', {});
  const sizeOf = (k) => sizes[k] || 1;
  const applySize = () => {
    const v = viewEl(); if (!v) return; const z = sizeOf(appKey());
    v.classList.toggle('ev-zoomed', z !== 1); v.style.setProperty('--ev-zoom', z);
  };
  const stepSize = (dir) => {
    const k = appKey(), cur = sizeOf(k); let i = SIZES.indexOf(cur); if (i < 0) i = 2;
    const next = dir === 0 ? 1 : SIZES[Math.max(0, Math.min(SIZES.length - 1, i + dir))];
    if (next === 1) delete sizes[k]; else sizes[k] = next;
    LS.set('size', sizes); applySize(); tick();
    const t = (K.apps[k] && K.apps[k].title) || k;
    UI.toast(t + ' text size ' + Math.round(next * 100) + '%', { ms: 1200 });
    return next;
  };

  /* ---------- 6. recent pages ---------- */
  const visits = LS.get('recent', []);
  const noteVisit = () => {
    const key = routeKey(), app = appKey(); if (!K.apps[app] || app === 'search') return;
    const title = (document.title || '').replace(/ · GSD$/, '');
    const i = visits.findIndex((x) => x.h === key); if (i >= 0) visits.splice(i, 1);
    visits.unshift({ h: key, t: title, a: app, at: Date.now() }); visits.length = Math.min(visits.length, 30);
    LS.set('recent', visits);
  };
  const recentPages = () => {
    if (UI.hasModal()) return;
    const body = U.h('<div class="ev-recent"><input type="search" placeholder="Filter recent pages" aria-label="Filter recent pages"><ul></ul></div>');
    const inp = body.querySelector('input'), ul = body.querySelector('ul'); let sel = 0, rows = [];
    const draw = () => {
      const q = inp.value.trim().toLowerCase();
      rows = visits.filter((x) => x.h !== routeKey() && (!q || (x.t + ' ' + x.a).toLowerCase().includes(q)));
      sel = Math.min(sel, Math.max(0, rows.length - 1));
      ul.innerHTML = rows.length ? rows.map((x, i) => '<li><a href="' + esc(x.h) + '" class="' + (i === sel ? 'on' : '') + '"><small>' + esc((K.apps[x.a] && K.apps[x.a].title) || x.a) + '</small><span>' + esc(x.t || x.h) + '</span><em>' + esc(U.ago ? U.ago(x.at) : '') + '</em></a></li>').join('') : '<li class="muted" style="padding:10px">No other pages yet. Pages you open appear here.</li>';
      const on = ul.querySelector('a.on'); if (on) on.scrollIntoView({ block: 'nearest' });
    };
    let closeFn = null;
    UI.modal({ title: 'Recent pages', body, onOpen: (b, c) => { closeFn = c; } });
    const close = () => { if (closeFn) closeFn(null); else UI.closeTop(); };
    ul.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
    inp.addEventListener('input', () => { sel = 0; draw(); });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(rows.length - 1, sel + 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
      else if (e.key === 'Enter' && rows[sel]) { e.preventDefault(); const h = rows[sel].h; close(); location.hash = h; }
    });
    draw(); setTimeout(() => inp.focus(), 30);
  };

  /* ---------- 7 + 8. copy link and print ---------- */
  const copyLink = () => {
    const url = location.href, done = () => UI.toast('Link to this page copied', { ms: 1500 });
    const fallback = () => { const t = document.createElement('textarea'); t.value = url; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* ignore */ } t.remove(); ok ? done() : UI.toast('Copy this link: ' + url, { ms: 6000 }); };
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, fallback); else fallback(); } catch (e) { fallback(); }
  };
  const printPage = () => { const v = viewEl(); if (v) v.scrollTop = 0; setTimeout(() => window.print(), 60); };

  /* ---------- the Page menu ---------- */
  const pageMenu = (anchor) => {
    const k = appKey(), z = sizeOf(k), focus = document.documentElement.classList.contains('ev-focus');
    UI.menu(anchor, [
      { label: (focus ? '✓ ' : '') + 'Focus mode  (' + MOD + ' Shift F)', icon: 'expand', run: toggleFocus },
      { label: 'Recent pages…  (Alt R)', icon: 'clock', run: recentPages },
      '-',
      { label: 'Bigger text in this app  (Alt =)', icon: 'plus', run: () => stepSize(1) },
      { label: 'Smaller text in this app  (Alt −)', icon: 'minus', run: () => stepSize(-1) },
      { label: 'Normal text size' + (z !== 1 ? '  (now ' + Math.round(z * 100) + '%)' : '') + '  (Alt 0)', icon: 'refresh', run: () => stepSize(0) },
      '-',
      { label: 'Back to top', icon: 'up', run: () => { const v = viewEl(); if (v) v.scrollTo({ top: 0, behavior: 'smooth' }); } },
      { label: 'Copy link to this page', icon: 'link', run: copyLink },
      { label: 'Print this page', icon: 'print', run: printPage }
    ]);
  };

  /* ---------- wiring ---------- */
  const mount = () => {
    const main = document.getElementById('main'), v = viewEl(); if (!main || !v || document.getElementById('ev-top')) return;
    bar = U.h('<div id="ev-progress" aria-hidden="true"><i></i></div>');
    topBtn = U.h('<button id="ev-top" type="button" title="Back to top" aria-label="Back to top">' + K.icon('up') + '</button>');
    topBtn.onclick = () => v.scrollTo({ top: 0, behavior: 'smooth' });
    const tb = document.getElementById('topbar');
    if (tb && tb.nextSibling) main.insertBefore(bar, tb.nextSibling); else main.appendChild(bar);
    main.appendChild(topBtn);
    const ex = U.h('<button id="ev-focus-exit" type="button" title="Leave focus mode">' + K.icon('expand') + '<span>Leave focus mode</span></button>');
    ex.onclick = () => setFocus(false); document.body.appendChild(ex);
    let raf = 0;
    v.addEventListener('scroll', () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; tick(); remember(); }); }, { passive: true });
    const acts = document.querySelector('.tb-actions');
    if (acts && !acts.querySelector('[data-evpage]')) {
      const b = U.h('<button class="icon-btn" data-evpage title="Page: focus mode, text size, recent pages, copy link, print" aria-label="Page options">' + K.icon('sliders') + '</button>');
      b.onclick = (e) => pageMenu(e.currentTarget);
      const nw = acts.querySelector('.tb-new'); if (nw) acts.insertBefore(b, nw); else acts.appendChild(b);
    }
    if (LS.get('focus', false)) setFocus(true, true);
    window.addEventListener('resize', tick);
  };

  const render0 = S.render;
  S.render = function () {
    remember();
    const prev = curKey, out = render0.apply(this, arguments);
    curKey = routeKey();
    try {
      mount(); applySize();
      if (curKey !== prev) { restore(curKey); setTimeout(noteVisit, 0); }
      tick();
    } catch (e) { console.warn('everywhere', e); }
    return out;
  };

  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.shiftKey && !e.altKey && e.code === 'KeyF') { e.preventDefault(); toggleFocus(); return; }
    if (UI.hasModal()) return;
    if (e.altKey && !mod && !e.shiftKey) {
      if (e.code === 'KeyR') { e.preventDefault(); recentPages(); }
      else if (e.code === 'Equal' || e.code === 'NumpadAdd') { e.preventDefault(); stepSize(1); }
      else if (e.code === 'Minus' || e.code === 'NumpadSubtract') { e.preventDefault(); stepSize(-1); }
      else if (e.code === 'Digit0' || e.code === 'Numpad0') { e.preventDefault(); stepSize(0); }
    }
  });

  if (Array.isArray(S.shortcuts)) S.shortcuts.push([MOD + ' Shift F', 'Focus mode on or off'], ['Alt R', 'Recent pages'], ['Alt =  /  Alt −', 'Bigger or smaller text in this app'], ['Alt 0', 'Normal text size in this app']);
  const cmd = (o) => { try { (K.gx && K.gx.cmd ? K.gx.cmd : K.cmd)(o); } catch (e) { /* ignore */ } };
  cmd({ title: 'Focus mode on or off', icon: 'expand', kbd: MOD + ' Shift F', group: 'Page', run: toggleFocus });
  cmd({ title: 'Recent pages…', icon: 'clock', kbd: 'Alt R', group: 'Page', run: recentPages });
  cmd({ title: 'Bigger text in this app', icon: 'plus', kbd: 'Alt =', group: 'Page', run: () => stepSize(1) });
  cmd({ title: 'Smaller text in this app', icon: 'minus', kbd: 'Alt -', group: 'Page', run: () => stepSize(-1) });
  cmd({ title: 'Normal text size in this app', icon: 'refresh', kbd: 'Alt 0', group: 'Page', run: () => stepSize(0) });
  cmd({ title: 'Copy link to this page', icon: 'link', group: 'Page', run: copyLink });
  cmd({ title: 'Print this page', icon: 'print', group: 'Page', run: printPage });
  cmd({ title: 'Back to top', icon: 'up', group: 'Page', run: () => { const v = viewEl(); if (v) v.scrollTo({ top: 0, behavior: 'smooth' }); } });

  K.everywhere = { toggleFocus, setFocus, stepSize, sizeOf, recentPages, copyLink, printPage, visits: () => visits.slice(), scrolls: () => Object.assign({}, scrolls) };
})();

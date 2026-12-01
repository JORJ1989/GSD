/* Sidebar upgrades and shared helpers (K.gx).
   1 Pin apps to a Favorites group     2 Hide apps from the sidebar      3 Reorder sections
   4 Filter box for apps               5 Recently opened apps strip
   Right-click an app in the sidebar, or use "Customize sidebar" (palette, Home page). Settings are stored with your data
   (so they are in backups) under gx_navPinned, gx_navHidden and gx_navOrder; recent apps are per browser.
   Load after landing-guide.js and before care.js. Nothing in the base files is edited: it wraps renderNav and render. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, S = K.shell, esc = U.esc;

  /* ---------- shared helpers for nav-plus, care, flow and polish ---------- */
  const gx = (K.gx = {});
  gx.get = (k, d) => { const v = K.db.settings && K.db.settings['gx_' + k]; return v === undefined ? d : v; };
  gx.set = (k, v) => K.db.setSetting('gx_' + k, v);
  gx.ls = {
    get: (k, d) => { try { const v = localStorage.getItem('gsd.gx.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem('gsd.gx.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };
  gx.toast = (m, o) => UI.toast(m, o);
  gx.go = (h) => { location.hash = h; };
  /* a small dialog of our own, so a page can be built from real elements */
  gx.dlg = (title, body, buttons, o) => {
    o = o || {};
    const el = U.h('<div class="gx-ov" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="gx-dlg' + (o.wide ? ' wide' : '') + '"><div class="gx-dh"><b>' + esc(title) + '</b><button class="icon-btn" data-x aria-label="Close">×</button></div><div class="gx-db"></div><div class="gx-df"></div></div></div>');
    const db = el.querySelector('.gx-db');
    if (typeof body === 'string') db.innerHTML = body; else db.appendChild(body);
    const close = () => { el.remove(); document.removeEventListener('keydown', onKey, true); if (o.onClose) o.onClose(); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', onKey, true);
    el.querySelector('[data-x]').onclick = close;
    el.addEventListener('mousedown', (e) => { if (e.target === el) close(); });
    (buttons || [{ label: 'Close', primary: true }]).forEach((b) => {
      const n = U.h('<button class="btn' + (b.primary ? ' primary' : '') + (b.danger ? ' danger' : '') + '">' + esc(b.label) + '</button>');
      n.onclick = () => { if (b.run && b.run(api) === false) return; if (!b.keep) close(); };
      el.querySelector('.gx-df').appendChild(n);
    });
    document.body.appendChild(el);
    const api = { el, body: db, close };
    const f = el.querySelector('input,select,textarea,.btn.primary'); if (f) setTimeout(() => f.focus(), 20);
    return api;
  };
  gx.table = (head, rows) => '<table class="gx-tbl"><thead><tr>' + head.map((h) => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + rows.map((r) => '<tr>' + r.map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
  gx.copy = (t) => { try { if (K.copyText) return K.copyText(t); navigator.clipboard.writeText(t); gx.toast('Copied', { ms: 1200 }); } catch (e) { /* ignore */ } };
  gx.pad = (n) => String(n).padStart(2, '0');
  gx.stamp = (d) => { d = d || new Date(); return d.getFullYear() + '-' + gx.pad(d.getMonth() + 1) + '-' + gx.pad(d.getDate()); };
  gx.cmd = (o) => { try { if (K.cmd) K.cmd(o); } catch (e) { /* ignore */ } };
  gx.page = (key, title, icon, render) => { K.register({ key, title, noun: title, icon, group: 'Workspace', render(view, r) { const el = U.h('<div class="gx-page"></div>'); view.appendChild(el); return render(el, r); }, commands: [] }); };
  /* routes that are pages, not apps: no generic ribbon */
  gx.PAGES = ['datahealth', 'flow', 'insights'];

  const st = document.createElement('style');
  st.setAttribute('data-gx', '');
  st.textContent = `
.gx-ov{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:200;display:flex;align-items:center;justify-content:center;padding:16px}
.gx-dlg{background:var(--surface);color:var(--text);border:1px solid var(--line-2);border-radius:10px;width:min(520px,100%);max-height:88vh;display:flex;flex-direction:column;box-shadow:0 18px 60px rgba(0,0,0,.35)}
.gx-dlg.wide{width:min(860px,100%)}
.gx-dh{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid var(--line);font-size:15px}
.gx-db{padding:14px 16px;overflow:auto;font-size:13px;line-height:1.5}
.gx-df{display:flex;gap:8px;justify-content:flex-end;padding:10px 16px;border-top:1px solid var(--line)}
.gx-tbl{width:100%;border-collapse:collapse;font-size:12.5px}
.gx-tbl th,.gx-tbl td{text-align:left;padding:5px 8px;border-bottom:1px solid var(--line);vertical-align:top}
.gx-tbl th{color:var(--text-3);font-weight:600}
.gx-page{max-width:1000px;margin:0 auto;padding:22px 22px 70px;display:flex;flex-direction:column;gap:18px}
.gx-page h1{margin:0;font-size:22px}.gx-page h2{margin:0 0 8px;font-size:15px}
.gx-card{border:1px solid var(--line);background:var(--surface);border-radius:8px;padding:12px 14px}
.gx-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.gx-muted{color:var(--text-3);font-size:12px}
.gx-bar{height:8px;background:var(--surface-2);border-radius:4px;overflow:hidden;border:1px solid var(--line)}.gx-bar i{display:block;height:100%;background:var(--accent)}.gx-bar.warn i{background:#d97706}.gx-bar.bad i{background:#dc2626}
.gx-filter{margin:6px 10px 2px;width:calc(100% - 20px);box-sizing:border-box}
.gx-fav .nav-gh{cursor:default}
.gx-sec{display:flex;align-items:center;gap:6px;padding:6px 0;border-bottom:1px solid var(--line);font-weight:600}
.gx-sec span{flex:1}
.gx-app{display:flex;align-items:center;gap:8px;padding:3px 0 3px 14px}
.gx-app label{display:flex;align-items:center;gap:6px;flex:1;cursor:pointer}
.gx-star{border:0;background:transparent;cursor:pointer;font-size:16px;color:var(--text-3)}.gx-star.on{color:#f5a623}
`;
  document.head.appendChild(st);

  /* ---------- sidebar ---------- */
  const SKIPREC = ['settings', 'search', 'apps', 'landing', 'datahealth', 'flow', 'insights'];
  const hidden = () => gx.get('navHidden', []);
  const pinned = () => gx.get('navPinned', []);
  const order = () => gx.get('navOrder', []);
  const recents = () => gx.ls.get('recentApps', []).filter((k) => K.apps[k]);
  const itemHtml = (a, cls) => a.outerHTML.replace('class="nav-item', 'class="nav-item ' + (cls || '') + ' ');
  let filterEl = null;

  const apply = () => {
    const nav = document.getElementById('nav');
    if (!nav) return;
    nav.querySelectorAll('.gx-fav,.gx-recent').forEach((x) => x.remove());
    const route = S.route || {};
    const cur = route.app === 'landing' ? route.id : route.app;
    /* 3 reorder sections */
    const o = order();
    if (o.length) {
      const gs = Array.from(nav.querySelectorAll('.nav-group'));
      gs.slice().sort((a, b) => { const ia = o.indexOf(a.dataset.g), ib = o.indexOf(b.dataset.g); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || gs.indexOf(a) - gs.indexOf(b); }).forEach((g) => nav.appendChild(g));
    }
    /* 2 hide apps */
    const hid = new Set(hidden());
    const q = filterEl ? filterEl.value.trim().toLowerCase() : '';
    nav.querySelectorAll('.nav-item[data-app]').forEach((a) => {
      const k = a.dataset.app;
      const off = (hid.has(k) && k !== cur) || (q && !(a.textContent || '').toLowerCase().includes(q));
      a.hidden = !!off;
    });
    nav.querySelectorAll('.nav-group').forEach((g) => {
      const any = Array.from(g.querySelectorAll('.nav-item[data-app]')).some((a) => !a.hidden);
      g.hidden = !any;
      if (q && any) g.classList.remove('closed');
    });
    /* 1 favorites and 5 recents */
    const first = nav.querySelector('.nav-group');
    const mk = (cls, label, keys) => {
      if (!keys.length || q) return;
      const g = U.h('<div class="nav-group gx-' + cls + '"><div class="nav-gh" style="cursor:default"><span>' + esc(label) + '</span><em>' + keys.length + '</em></div><div class="nav-gb"></div></div>');
      keys.forEach((k) => { const src = nav.querySelector('.nav-group:not(.gx-fav):not(.gx-recent) .nav-item[data-app="' + CSS.escape(k) + '"]'); if (src) { const c = src.cloneNode(true); c.hidden = false; g.querySelector('.nav-gb').appendChild(c); } });
      if (g.querySelector('.nav-item')) nav.insertBefore(g, first);
    };
    const pins = pinned().filter((k) => K.apps[k] && S.visibleApps().includes(k));
    mk('fav', 'Favorites', pins);
    mk('recent', 'Recent', recents().filter((k) => !pins.includes(k) && S.visibleApps().includes(k)).slice(0, 4));
    nav.querySelectorAll('.nav-item[data-app]').forEach((a) => a.classList.toggle('on', a.dataset.app === cur));
    nav.querySelectorAll('.gx-fav .nav-item,.gx-recent .nav-item').forEach((a) => a.setAttribute('href', K.landing ? K.landing.href(a.dataset.app) : '#/' + a.dataset.app));
  };

  const ensureFilter = () => {
    if (filterEl && document.body.contains(filterEl)) return;
    const nav = document.getElementById('nav');
    if (!nav) return;
    filterEl = U.h('<input class="inp sm gx-filter" type="search" placeholder="Filter apps…" aria-label="Filter apps in the sidebar">');
    nav.parentNode.insertBefore(filterEl, nav);
    filterEl.addEventListener('input', apply);
    filterEl.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { filterEl.value = ''; apply(); }
      if (e.key === 'Enter') { const a = nav.querySelector('.nav-group:not(.gx-fav):not(.gx-recent) .nav-item[data-app]:not([hidden])'); if (a) { gx.go(a.getAttribute('href')); filterEl.value = ''; filterEl.blur(); } }
    });
  };

  const track = () => {
    const r = S.route || {};
    const k = r.app === 'landing' ? r.id : r.app;
    if (!k || SKIPREC.includes(k) || !K.apps[k] || (k[0] === '~')) return false;
    const l = gx.ls.get('recentApps', []);
    if (l[0] === k) return false;
    gx.ls.set('recentApps', [k].concat(l.filter((x) => x !== k)).slice(0, 8));
    return true;
  };

  const customize = () => {
    const body = U.h('<div></div>');
    const draw = () => {
      const secs = K.landing ? K.landing.sections() : [];
      const o = secs.map(([g]) => g);
      const ord = order().length ? order().filter((g) => o.includes(g)).concat(o.filter((g) => !order().includes(g))) : o;
      const sorted = ord.map((g) => secs.find((s) => s[0] === g)).filter(Boolean);
      body.innerHTML = '<p class="gx-muted">Star an app to pin it under Favorites. Untick it to hide it from the sidebar (its page and search still work). Use the arrows to move a section.</p>' +
        sorted.map(([g, keys], i) => '<div><div class="gx-sec"><span>' + esc(g) + '</span><button class="icon-btn" data-mv="-1" data-g="' + esc(g) + '" aria-label="Move ' + esc(g) + ' up"' + (i === 0 ? ' disabled' : '') + '>▲</button><button class="icon-btn" data-mv="1" data-g="' + esc(g) + '" aria-label="Move ' + esc(g) + ' down"' + (i === sorted.length - 1 ? ' disabled' : '') + '>▼</button></div>' +
          keys.map((k) => '<div class="gx-app"><label><input type="checkbox" data-show="' + esc(k) + '"' + (hidden().includes(k) ? '' : ' checked') + '> ' + esc(K.apps[k].title) + '</label><button class="gx-star' + (pinned().includes(k) ? ' on' : '') + '" data-pin="' + esc(k) + '" aria-label="Pin ' + esc(K.apps[k].title) + '" aria-pressed="' + pinned().includes(k) + '">' + (pinned().includes(k) ? '★' : '☆') + '</button></div>').join('') + '</div>').join('');
    };
    draw();
    body.addEventListener('click', (e) => {
      const mv = e.target.closest('[data-mv]'), pn = e.target.closest('[data-pin]');
      if (mv) {
        const secs = K.landing.sections().map(([g]) => g);
        const ord = order().length ? order().filter((g) => secs.includes(g)).concat(secs.filter((g) => !order().includes(g))) : secs;
        const i = ord.indexOf(mv.dataset.g), j = i + +mv.dataset.mv;
        if (j >= 0 && j < ord.length) { const t = ord[i]; ord[i] = ord[j]; ord[j] = t; gx.set('navOrder', ord); }
      }
      if (pn) { const p = pinned().slice(), i = p.indexOf(pn.dataset.pin); if (i >= 0) p.splice(i, 1); else p.push(pn.dataset.pin); gx.set('navPinned', p); }
      if (mv || pn) { draw(); S.renderNav(); }
    });
    body.addEventListener('change', (e) => {
      const s = e.target.closest('[data-show]'); if (!s) return;
      const h = hidden().slice(), k = s.dataset.show, i = h.indexOf(k);
      if (!s.checked && i < 0) h.push(k); if (s.checked && i >= 0) h.splice(i, 1);
      gx.set('navHidden', h); S.renderNav();
    });
    gx.dlg('Customize sidebar', body, [{ label: 'Reset', run: () => { gx.set('navHidden', []); gx.set('navPinned', []); gx.set('navOrder', []); S.renderNav(); gx.toast('Sidebar reset', { ms: 1200 }); } }, { label: 'Done', primary: true }], { wide: true });
  };
  gx.customizeNav = customize;

  document.addEventListener('contextmenu', (e) => {
    const a = e.target.closest && e.target.closest('#nav .nav-item[data-app]');
    if (!a || a.dataset.app === 'apps') return;
    e.preventDefault();
    const k = a.dataset.app, isPin = pinned().includes(k);
    UI.menu(a, [
      { label: 'Open ' + K.apps[k].title, icon: 'external', run: () => gx.go('#/' + k) },
      { label: isPin ? 'Unpin from Favorites' : 'Pin to Favorites', icon: 'pin', run: () => { gx.set('navPinned', isPin ? pinned().filter((x) => x !== k) : pinned().concat(k)); S.renderNav(); } },
      { label: 'Hide from sidebar', icon: 'eye', run: () => { gx.set('navHidden', hidden().concat(k)); S.renderNav(); gx.toast(K.apps[k].title + ' hidden. Use Customize sidebar to bring it back.', { ms: 3500 }); } },
      '-',
      { label: 'Customize sidebar…', icon: 'settings', run: customize }
    ]);
  });

  const rn0 = S.renderNav;
  S.renderNav = function () { const out = rn0.apply(this, arguments); try { ensureFilter(); apply(); } catch (e) { console.warn('nav-plus', e); } return out; };
  const r0 = S.render;
  S.render = function () { const out = r0.apply(this, arguments); try { if (track()) apply(); else { const n = document.getElementById('nav'); if (n) n.querySelectorAll('.nav-item[data-app]').forEach((a) => { const r = S.route || {}, cur = r.app === 'landing' ? r.id : r.app; if (a.hidden && a.dataset.app === cur) a.hidden = false; }); } } catch (e) { console.warn('nav-plus', e); } return out; };
  gx.cmd({ title: 'Customize sidebar', icon: 'settings', group: 'General', run: customize });
  gx.cmd({ title: 'Filter apps in the sidebar', icon: 'search', group: 'General', run: () => { if (filterEl) { document.getElementById('app').classList.add('sb-open'); filterEl.focus(); } } });
  K.navPlus = { apply, customize, track };
})();

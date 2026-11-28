/* Polish: comfort and accessibility.
   18 Accessibility pass (skip link, labels on icon buttons, visible focus, landmarks, reduced motion)
   19 Touch and small-screen comfort (bigger targets, ribbon scrolls sideways, safe areas)
   20 First-run tour plus a "What's new in this build" list, both reopenable from the palette.
   Load after flow.js. */
(function () {
  'use strict';
  const gx = K.gx;
  if (!gx) { console.warn('polish: nav-plus.js must load first'); return; }
  const U = K.util, S = K.shell, esc = U.esc;

  /* ---------- 19 + 18 CSS ---------- */
  const st = document.createElement('style'); st.setAttribute('data-gx-polish', '');
  st.textContent = [
    ':focus-visible{outline:2px solid var(--accent,#2563eb);outline-offset:2px}',
    '.gx-skip{position:absolute;left:8px;top:-60px;z-index:100000;background:var(--accent,#2563eb);color:#fff;padding:8px 12px;border-radius:6px;text-decoration:none}.gx-skip:focus{top:8px}',
    '@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}',
    '@media (pointer:coarse){button,.btn,.nav-item,.nav-gh,select,input[type=checkbox]{min-height:40px}.nav-item{padding-top:9px;padding-bottom:9px}.gx-dlg button{min-height:42px}}',
    '@media (max-width:760px){.rb,.rb-tabs,.rb-body{overflow-x:auto;-webkit-overflow-scrolling:touch}.gx-dlg{width:96vw!important;max-width:96vw!important}.gx-grid{grid-template-columns:1fr!important}}',
    '@supports (padding:env(safe-area-inset-bottom)){body{padding-bottom:env(safe-area-inset-bottom)}}',
    '.gx-tour{max-width:420px}.gx-tour li{margin:6px 0}'
  ].join('\n');
  document.head.appendChild(st);

  /* ---------- 18 accessibility ---------- */
  const labelFor = (el) => {
    const t = el.getAttribute('title') || el.getAttribute('data-tip');
    if (t) return t;
    const c = el.getAttribute('data-cmd') || el.getAttribute('data-act') || el.getAttribute('data-do') || el.getAttribute('data-action');
    return c ? String(c).replace(/[-_]/g, ' ') : '';
  };
  const fixLabels = (root) => {
    (root || document).querySelectorAll('button:not([aria-label]),a[role=button]:not([aria-label]),[role=button]:not([aria-label])').forEach((b) => {
      if ((b.textContent || '').trim()) return;
      const l = labelFor(b); if (l) b.setAttribute('aria-label', l);
    });
    (root || document).querySelectorAll('input:not([aria-label]):not([type=hidden]),select:not([aria-label]),textarea:not([aria-label])').forEach((i) => {
      if (i.id && document.querySelector('label[for="' + i.id + '"]')) return;
      if (i.closest('label')) return;
      const l = i.getAttribute('placeholder') || i.getAttribute('title'); if (l) i.setAttribute('aria-label', l);
    });
    (root || document).querySelectorAll('.nav-gh[aria-expanded]').forEach(() => {});
  };
  const landmarks = () => {
    const nav = document.getElementById('nav'), view = document.getElementById('view'), top = document.getElementById('topbar');
    if (nav && !nav.getAttribute('role')) { nav.setAttribute('role', 'navigation'); nav.setAttribute('aria-label', 'Apps'); }
    if (view) { if (!view.getAttribute('role')) view.setAttribute('role', 'main'); if (!view.hasAttribute('tabindex')) view.setAttribute('tabindex', '-1'); if (!view.id) view.id = 'view'; }
    if (top && !top.getAttribute('role')) top.setAttribute('role', 'banner');
    document.querySelectorAll('.nav-gh').forEach((b) => { if (!b.hasAttribute('aria-expanded')) { const g = b.closest('.nav-group'); b.setAttribute('aria-expanded', g && g.classList.contains('collapsed') ? 'false' : 'true'); } });
    if (!document.querySelector('.gx-skip') && view) { const a = U.h('<a class="gx-skip" href="#" data-skip>Skip to content</a>'); a.onclick = (e) => { e.preventDefault(); view.focus(); }; document.body.insertBefore(a, document.body.firstChild); }
    if (!document.querySelector('[aria-live]')) { const l = U.h('<div aria-live="polite" role="status" class="gx-sr" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden"></div>'); document.body.appendChild(l); }
  };
  let lastTitle = '';
  const announce = () => {
    const live = document.querySelector('.gx-sr'), t = document.title;
    if (live && t && t !== lastTitle) { lastTitle = t; live.textContent = t; }
    const view = document.getElementById('view'); if (view && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') && !view.contains(document.activeElement)) { try { view.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  };
  const pass = () => { try { landmarks(); fixLabels(); announce(); } catch (e) { console.warn('polish', e); } };
  const r0 = S.render;
  S.render = function () { const out = r0.apply(this, arguments); setTimeout(pass, 0); return out; };
  let busy = false;
  new MutationObserver(() => { if (busy) return; busy = true; setTimeout(() => { busy = false; try { fixLabels(); } catch (e) { /* ignore */ } }, 150); }).observe(document.body, { childList: true, subtree: true });
  gx.a11y = { pass, fixLabels };

  /* ---------- 20 tour + what's new ---------- */
  const NEW = [
    ['Sidebar', 'Pin favourites, hide apps, reorder sections, filter, and see recent apps. Right-click any app.'],
    ['Data health', 'Storage meter, backup reminders, folder backup, move-to-device wizard, error log and a self-check that tests every app.'],
    ['Automations', 'Rules like “when an invoice is over 1000, tell me” or “new contact → follow-up task”.'],
    ['Insights overview', 'Headline numbers from every app in one place; pin them to Home.'],
    ['Quick capture', 'Press Alt+Shift+N anywhere to save a record to any app.'],
    ['Comfort', 'Skip link, labels on icon buttons, visible focus, larger touch targets and reduced-motion support.']
  ];
  const whatsNew = () => gx.dlg('What’s new in this build', '<ul class="gx-tour">' + NEW.map((n) => '<li><b>' + esc(n[0]) + '</b>: ' + esc(n[1]) + '</li>').join('') + '</ul>', [{ label: 'Close', primary: true }]);
  const TOUR = [
    ['Find your apps', 'The sidebar lists all apps. Star the ones you use, or just type in the filter box. Clicking an app opens its landing page with a preview and guide.'],
    ['Use the ribbon', 'Every app has a ribbon under the title bar with the actions for that app. Tabs switch groups of tools.'],
    ['Search and commands', 'Press Ctrl+K (or ⌘K) to jump anywhere or run a command. Alt+Shift+N captures a quick note into any app.'],
    ['Keep your data safe', 'GSD stores data in this browser. Open Data health to save a backup, pick an automatic backup folder, or move to another device.']
  ];
  const tour = (i) => {
    i = i || 0; const t = TOUR[i];
    gx.dlg('Welcome to GSD (' + (i + 1) + ' of ' + TOUR.length + ')', '<div class="gx-tour"><h3>' + esc(t[0]) + '</h3><p>' + esc(t[1]) + '</p></div>', [
      { label: 'Skip tour', run: () => { gx.set('tourDone', true); } },
      i < TOUR.length - 1 ? { label: 'Next', primary: true, run: () => { setTimeout(() => tour(i + 1), 0); } } : { label: 'Done', primary: true, run: () => { gx.set('tourDone', true); } }
    ]);
  };
  gx.tour = tour;
  const maybeTour = (tries) => { try {
    if (gx.get('tourDone', false) || gx.get('tourSeen', false)) return;
    if (document.querySelector('.gx-ov')) { if (tries < 6) setTimeout(() => maybeTour(tries + 1), 3000); return; }
    gx.set('tourSeen', true); tour(0);
  } catch (e) { /* ignore */ } };
  setTimeout(() => maybeTour(0), 2500);

  [['Take the tour', 'info', () => tour(0)], ['What’s new in this build', 'info', whatsNew], ['Run accessibility pass', 'check', () => { pass(); gx.toast('Labels refreshed', { ms: 1500 }); }]].forEach(([title, icon, run]) => gx.cmd({ title, icon, group: 'General', run }));
  K.polish = { tour, whatsNew, pass };
  setTimeout(pass, 0);
})();

/* Splash screen: a full-screen welcome that shows on every load. It stays until the workspace has opened and a
   short minimum time has passed (never longer than MAX_MS). A click or any key closes it early. It does not read
   or write any data and does not touch the boot sequence in main.js. Load it after the app's stylesheet. */
(function () {
  'use strict';
  const MIN_MS = 1400;
  const MAX_MS = 4000;

  const st = document.createElement('style');
  st.setAttribute('data-splash', '');
  st.textContent = `
#splash { position: fixed; inset: 0; z-index: 10000; display: flex; align-items: center; justify-content: center; background: var(--bg); color: var(--text); cursor: pointer; transition: opacity .45s ease, visibility .45s; }
#splash.out { opacity: 0; visibility: hidden; }
#splash .splash-inner { display: flex; flex-direction: column; align-items: center; gap: 12px; animation: splashIn .6s ease both; }
#splash .splash-mark { width: 72px; height: 72px; display: flex; align-items: center; justify-content: center; background: var(--accent); color: #fff; font: 700 40px/1 var(--font); }
#splash .splash-name { font: 600 22px/1.2 var(--font); letter-spacing: -.01em; }
#splash .splash-tag { font: 600 13px/1 var(--mono); letter-spacing: .32em; padding-left: .32em; text-transform: uppercase; color: var(--text-2); }
#splash .splash-bar { width: 140px; height: 2px; margin-top: 14px; background: var(--line); overflow: hidden; }
#splash .splash-bar span { display: block; height: 100%; width: 0; background: var(--accent); animation: splashBar ${MIN_MS}ms ease forwards; }
@keyframes splashIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@keyframes splashBar { to { width: 100%; } }
@media (prefers-reduced-motion: reduce) {
  #splash .splash-inner { animation: none; }
  #splash .splash-bar span { animation: none; width: 100%; }
}`;

  const el = document.createElement('div');
  el.id = 'splash';
  el.setAttribute('aria-label', 'GSD. Click or press any key to continue.');
  el.innerHTML =
    '<div class="splash-inner">' +
      '<div class="splash-mark" aria-hidden="true">G</div>' +
      '<div class="splash-name">GSD</div>' +
      '<div class="splash-tag">JORJ</div>' +
      '<div class="splash-bar" aria-hidden="true"><span></span></div>' +
    '</div>';

  const startedAt = Date.now();
  let closed = false;

  function close() {
    if (closed) return;
    closed = true;
    clearInterval(tick);
    document.removeEventListener('keydown', close, true);
    el.classList.add('out');
    setTimeout(() => el.remove(), 500);
  }

  function appReady() {
    const app = document.getElementById('app');
    return !app || !app.classList.contains('booting');
  }

  const tick = setInterval(() => {
    const elapsed = Date.now() - startedAt;
    if ((elapsed >= MIN_MS && appReady()) || elapsed >= MAX_MS) close();
  }, 100);

  document.head.appendChild(st);
  document.body.appendChild(el);
  el.addEventListener('click', close);
  document.addEventListener('keydown', close, true);
})();

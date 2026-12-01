/* 5.1 sweep: accessibility and platform details applied to every app at run time.
   It watches the page, so apps added later and re-rendered views get the same treatment. */
(function () {
  'use strict';
  const U = K.util;
  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const words = (s) => clean(String(s || '').replace(/^data-/, '').replace(/[-_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2'));
  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
  const nameOfButton = (b) => {
    const t = clean(b.getAttribute('title')); if (t) return t.replace(/\s*\(.*\)$/, '');
    const svg = b.querySelector('svg[aria-label],svg title'); if (svg) return clean(svg.getAttribute('aria-label') || svg.textContent);
    const d = Array.from(b.attributes).find((a) => /^data-(act|action|op|do|cmd|go)$/.test(a.name)); if (d && d.value) return cap(words(d.value));
    const o = Array.from(b.attributes).find((a) => /^data-/.test(a.name) && !/^data-(icon|id|r|c|i|k|v)$/.test(a.name)); if (o) return cap(words(o.name + (o.value && o.value.length < 14 && !/^\d/.test(o.value) ? ' ' + o.value : '')));
    return '';
  };
  const nameOfField = (f) => {
    const a = clean(f.getAttribute('title') || f.getAttribute('placeholder')); if (a) return a;
    const prev = f.previousElementSibling; if (prev && /^(LABEL|SPAN|B|STRONG|SMALL|EM)$/.test(prev.tagName) && clean(prev.textContent).length < 40) return clean(prev.textContent);
    const row = f.closest('.fld,.field,.form-row,.row,td,li'); const l = row && row.querySelector('label,.lbl,.fl'); if (l && l !== f && clean(l.textContent).length < 40) return clean(l.textContent);
    const d = Array.from(f.attributes).find((x) => /^data-/.test(x.name) && !/^data-(icon|id)$/.test(x.name)); if (d) return cap(words(d.name));
    return f.tagName === 'SELECT' ? 'Choose an option' : f.type === 'search' ? 'Search' : '';
  };
  const fix = (root) => {
    if (!root.querySelectorAll) return;
    const all = root.nodeType === 1 ? [root].concat(Array.from(root.querySelectorAll('*'))) : Array.from(root.querySelectorAll('*'));
    all.forEach((e) => {
      const tag = e.tagName;
      if (tag === 'BUTTON' || (tag === 'A' && e.hasAttribute('href')) || e.getAttribute('role') === 'button') {
        if (!clean(e.textContent) && !e.hasAttribute('aria-label') && !e.hasAttribute('aria-labelledby')) { const n = nameOfButton(e); if (n) e.setAttribute('aria-label', n); }
        if (tag === 'BUTTON' && !e.hasAttribute('type') && !e.closest('form')) e.setAttribute('type', 'button');
        if (tag === 'A' && e.target === '_blank' && !/noopener/.test(e.rel)) e.rel = (e.rel + ' noopener noreferrer').trim();
      } else if ((tag === 'INPUT' && !/^(hidden|checkbox|radio|submit|button)$/.test(e.type)) || tag === 'SELECT' || tag === 'TEXTAREA') {
        if (!e.hasAttribute('aria-label') && !e.hasAttribute('aria-labelledby') && !e.id && !e.closest('label')) { const n = nameOfField(e); if (n) e.setAttribute('aria-label', n); }
        if (tag === 'INPUT' && e.type === 'search' && !e.enterKeyHint) e.enterKeyHint = 'search';
        if (tag === 'INPUT' && e.type === 'number' && !e.inputMode) e.inputMode = 'decimal';
        if (tag === 'INPUT' && /^(url|email)$/.test(e.type)) { e.autocapitalize = 'off'; e.spellcheck = false; }
        if ((tag === 'TEXTAREA' || tag === 'INPUT') && /code|json|regex|url|path/i.test(e.className + ' ' + (e.getAttribute('data-k') || ''))) e.spellcheck = false;
      } else if (tag === 'IMG' && !e.hasAttribute('alt')) e.setAttribute('alt', '');
      else if (tag === 'TH' && !e.hasAttribute('scope') && e.closest('thead')) e.setAttribute('scope', 'col');
      else if (tag === 'TH' && !e.hasAttribute('scope') && e.closest('tbody')) e.setAttribute('scope', 'row');
      else if (tag === 'TABLE' && !e.hasAttribute('role') && e.classList.contains('grid')) e.setAttribute('role', 'grid');
      if ((e.classList.contains('modal') || e.classList.contains('palette')) && !e.getAttribute('role')) { e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); const h = e.querySelector('h1,h2,h3,.modal-title,.m-title'); if (h && !e.hasAttribute('aria-label')) e.setAttribute('aria-label', clean(h.textContent)); }
      if (e.classList.contains('toast') && !e.getAttribute('role')) e.setAttribute('role', e.classList.contains('error') ? 'alert' : 'status');
    });
  };
  const nav = () => {
    const r = K.shell && K.shell.route; if (!r) return;
    document.querySelectorAll('#nav .nav-item, .sb-foot .nav-item').forEach((a) => { if (a.dataset.app === r.app) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  };
  const themeColor = () => {
    let m = document.querySelector('meta[name="theme-color"]');
    if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); }
    const bg = getComputedStyle(document.body).getPropertyValue('--surface').trim(); if (bg) m.content = bg;
  };
  let queued = false; const pending = new Set();
  const run = () => { queued = false; const list = Array.from(pending); pending.clear(); list.forEach((n) => { if (n.isConnected) fix(n); }); nav(); };
  const queue = (n) => { pending.add(n); if (!queued) { queued = true; requestAnimationFrame(run); } };
  const start = () => {
    document.documentElement.lang = document.documentElement.lang || 'en';
    if (!document.querySelector('.skip-link')) { const a = document.createElement('a'); a.className = 'skip-link'; a.href = '#view'; a.textContent = 'Skip to content'; a.addEventListener('click', (e) => { e.preventDefault(); const v = document.getElementById('view'); if (v) v.focus({ preventScroll: false }); }); document.body.prepend(a); }
    const view = document.getElementById('view'); if (view) { view.setAttribute('role', 'main'); view.setAttribute('aria-label', 'Content'); }
    fix(document.body); themeColor(); nav();
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) queue(n); }))).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('hashchange', () => { setTimeout(() => { nav(); themeColor(); const v = document.getElementById('view'); if (v && (document.activeElement === document.body || !document.activeElement)) v.focus({ preventScroll: true }); }, 60); });
    if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTimeout(themeColor, 50));
    document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; const app = document.getElementById('app'); if (app && app.classList.contains('sb-open') && !document.querySelector('.modal-wrap,.palette-wrap')) app.classList.remove('sb-open'); });
    K.db.on((ev) => { if (ev.type === 'history' || ev.type === 'reload') setTimeout(themeColor, 60); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
  K.sweep = { fix, themeColor };
})();

/* "Reset browser settings" button: clears this app's saved browser settings (theme, preferences, ribbon, layout, tool memory,
   sidebar state) and reloads. Your documents, sheets, tasks, files and backups are NOT touched.
   Shown in Settings > General and Data & backup, and in the command palette. Load after settings.js. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, DB = K.db;
  /* Settings keys only. The data fallback keys start with "gsd:" and are never removed here. */
  const isSettingKey = (k) => /^gsd[.-]/.test(k) || /^keystone[.-]/.test(k);
  const DEFAULTS = { theme: 'auto', weekStart: 1, calcMode: 'deg', sidebarCollapsed: false, calcHistory: [], prefs: {} };

  const resetBrowserSettings = async () => {
    const ok = await UI.confirm('Reset all browser settings for this app? Theme, preferences, ribbon and layout choices, calculator history and remembered tool settings return to their defaults. Your documents, sheets, tasks, notes, files and backups are kept.', { title: 'Reset browser settings', ok: 'Reset and reload', danger: true });
    if (!ok) return false;
    try {
      await DB.save();
      Object.keys(DEFAULTS).forEach((k) => DB.setSetting(k, U.clone(DEFAULTS[k])));
      if (K.resetPrefs) K.resetPrefs();
      await DB.save();
      [localStorage, sessionStorage].forEach((s) => { try { Object.keys(s).filter(isSettingKey).forEach((k) => s.removeItem(k)); } catch (e) { /* storage blocked */ } });
    } catch (e) { UI.toast('Could not reset: ' + e.message, { error: true }); return false; }
    UI.toast('Settings reset. Reloading…', { ms: 1200 });
    setTimeout(() => { location.hash = '#/dashboard'; location.reload(); }, 600);
    return true;
  };
  K.resetBrowserSettings = resetBrowserSettings;

  const section = () => {
    const s = U.h('<div class="set-sec"><h3>Reset browser settings</h3><p>Put every setting this app saved in your browser back to its default: theme, preferences, ribbon and layout choices, remembered tool settings. Your data and backups are not touched.</p><div class="btn-row"><button class="btn danger" data-reset-browser>' + K.icon('refresh') + 'Reset all browser settings</button></div></div>');
    s.querySelector('[data-reset-browser]').onclick = resetBrowserSettings;
    return s;
  };

  const app = K.apps && K.apps.settings;
  if (app && app.render) {
    const orig = app.render;
    app.render = function (view, r) {
      const out = orig.apply(this, arguments);
      try {
        const tab = (r && r.q && r.q.get('tab')) || 'general', body = view.querySelector('[data-body]');
        if (body && (tab === 'general' || tab === 'data')) {
          const add = () => { if (!body.querySelector('[data-reset-browser]')) body.appendChild(section()); };
          add();
          if (tab === 'data') new MutationObserver(add).observe(body, { childList: true }); /* the data tab fills in after an async load */
        }
      } catch (e) { console.warn('reset-settings:', e); }
      return out;
    };
  }
  if (K.gx && K.gx.cmd) K.gx.cmd({ title: 'Settings: Reset all browser settings', icon: 'refresh', group: 'General', run: resetBrowserSettings });
})();

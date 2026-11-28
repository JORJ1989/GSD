/* Preferences registry: declarative settings stored in settings.prefs, read with K.pref(key). */
(function () {
  'use strict';
  const U = K.util;
  const P = [];
  const def = (group, key, label, type, dflt, extra) => P.push(Object.assign({ group, key, label, type, def: dflt }, extra || {}));
  const sel = (opts) => ({ options: opts.map((o) => (Array.isArray(o) ? { value: o[0], label: o[1] } : { value: o, label: String(o) })) });
  const num = (min, max, step) => ({ min, max, step: step || 1 });
  const APPS = [['last', 'Last opened'], ['dashboard', 'Dashboard'], ['docs', 'Docs'], ['sheets', 'Sheets'], ['slides', 'Slides'], ['calendar', 'Calendar'], ['tasks', 'Tasks'], ['notes', 'Notes'], ['projects', 'Projects'], ['calculator', 'Calculator'], ['contacts', 'Contacts'], ['bookmarks', 'Bookmarks'], ['files', 'Files'], ['tools', 'Tools']];

  /* Appearance */
  def('Appearance', 'uiScale', 'Interface scale', 'select', '100', sel([['90', '90%'], ['100', '100%'], ['110', '110%'], ['125', '125%']]));
  def('Appearance', 'uiFont', 'Interface font', 'select', 'system', sel([['system', 'System sans'], ['humanist', 'Humanist'], ['serif', 'Serif'], ['mono', 'Monospace']]));
  def('Appearance', 'cornerStyle', 'Corner style', 'select', 'rounded', sel([['rounded', 'Rounded'], ['square', 'Square (classic)']]));
  def('Appearance', 'density', 'Density', 'select', 'normal', sel([['compact', 'Compact'], ['normal', 'Normal'], ['comfortable', 'Comfortable']]));
  def('Appearance', 'lineHeight', 'Line height', 'select', '1.45', sel([['1.3', 'Tight'], ['1.45', 'Normal'], ['1.6', 'Relaxed']]));
  def('Appearance', 'sidebarWidth', 'Sidebar width (px)', 'number', 220, num(170, 340, 10));
  def('Appearance', 'accentOverride', 'Accent color override', 'color', '');
  def('Appearance', 'highContrast', 'High contrast', 'bool', false);
  def('Appearance', 'reduceMotion', 'Reduce motion', 'bool', false);
  def('Appearance', 'thinScrollbars', 'Thin scrollbars', 'bool', false);
  def('Appearance', 'tabularNumbers', 'Tabular numbers everywhere', 'bool', false);
  def('Appearance', 'showAppTitle', 'Show app title in top bar', 'bool', true);
  def('Appearance', 'showSearchBar', 'Show search box', 'bool', true);
  def('Appearance', 'showUndoButtons', 'Show undo and redo buttons', 'bool', true);
  def('Appearance', 'showSaveStatus', 'Show save status', 'bool', true);
  def('Appearance', 'showThemeButton', 'Show theme button', 'bool', true);
  def('Appearance', 'showNewButton', 'Show New button', 'bool', true);
  def('Appearance', 'showWorkspaceSwitcher', 'Show workspace switcher', 'bool', true);
  def('Appearance', 'showPinned', 'Show pinned items', 'bool', true);
  def('Appearance', 'showDataButtons', 'Show data buttons in sidebar', 'bool', true);
  def('Appearance', 'showKbdHints', 'Show keyboard hints', 'bool', true);
  def('Appearance', 'toastPosition', 'Notification position', 'select', 'bottom', sel([['bottom', 'Bottom center'], ['bottom-right', 'Bottom right'], ['top-right', 'Top right'], ['top', 'Top center']]));
  def('Appearance', 'toastDuration', 'Notification duration (s)', 'number', 3, num(1, 12, 0.5));

  /* Behavior */
  def('Appearance', 'navGroups', 'Group apps in the sidebar', 'bool', true);
  def('Behavior', 'startApp', 'Open on launch', 'select', 'last', sel(APPS));
  def('Behavior', 'confirmDelete', 'Confirm before deleting', 'bool', true);
  def('Behavior', 'autosaveDelay', 'Autosave delay (ms)', 'number', 400, num(100, 5000, 100));
  def('Behavior', 'undoDepth', 'Undo history depth', 'number', 300, num(20, 2000, 10));
  def('Behavior', 'snapshotsEnabled', 'Daily automatic snapshots', 'bool', true);
  def('Behavior', 'snapshotsKeep', 'Snapshots to keep', 'number', 7, num(1, 30));
  def('Behavior', 'warnBeforeClose', 'Warn when closing with unsaved changes', 'bool', true);
  def('Behavior', 'crossTabSync', 'Sync between open tabs', 'bool', true);
  def('Behavior', 'saveToast', 'Notify on manual save', 'bool', true);
  def('Behavior', 'undoToast', 'Notify on undo and redo', 'bool', true);
  def('Behavior', 'backupReminderDays', 'Backup reminder after (days, 0 = off)', 'number', 0, num(0, 90));
  def('Behavior', 'backupIncludeFiles', 'Save all data includes files', 'bool', true);
  def('Behavior', 'restoreMode', 'Load saved data mode', 'select', 'ask', sel([['ask', 'Ask each time'], ['merge', 'Merge'], ['replace', 'Replace']]));
  def('Behavior', 'externalLinkConfirm', 'Confirm before opening web links', 'bool', false);
  def('Behavior', 'closeSidebarOnNav', 'Close mobile menu after navigating', 'bool', true);

  /* Date and time */
  def('Date and time', 'dateFormat', 'Date format', 'select', 'friendly', sel([['friendly', 'Mon 3 Mar'], ['iso', '2025-03-03'], ['us', '03/03/2025'], ['eu', '03.03.2025']]));
  def('Date and time', 'timeFormat', 'Time format', 'select', '24', sel([['24', '24-hour'], ['12', '12-hour']]));
  def('Date and time', 'relativeDates', 'Relative dates (Today, Tomorrow)', 'bool', true);

  /* Keyboard */
  def('Keyboard', 'kbPalette', 'Ctrl+K opens command palette', 'bool', true);
  def('Keyboard', 'kbSlash', '/ focuses search', 'bool', true);
  def('Keyboard', 'kbNew', 'Alt+N creates item', 'bool', true);
  def('Keyboard', 'kbDigits', 'Alt+1…9 switches app', 'bool', true);
  def('Keyboard', 'kbHelp', '? shows shortcuts', 'bool', true);
  def('Keyboard', 'kbUndo', 'Global undo and redo keys', 'bool', true);
  def('Keyboard', 'kbSave', 'Ctrl+S saves', 'bool', true);
  def('Keyboard', 'kbApp', 'App shortcuts (calendar, slides…)', 'bool', true);

  /* Search */
  def('Search', 'searchBodies', 'Search inside content', 'bool', true);
  def('Search', 'searchFuzzy', 'Fuzzy matching', 'bool', true);
  def('Search', 'searchLimit', 'Search results limit', 'number', 50, num(10, 500, 10));
  def('Search', 'searchHighlight', 'Highlight matches', 'bool', true);
  def('Search', 'paletteRecent', 'Recent items in palette', 'number', 8, num(0, 30));
  def('Search', 'paletteCommands', 'Show commands with empty query', 'bool', true);

  /* Dashboard */
  def('Dashboard', 'dashGreeting', 'Show greeting', 'bool', true);
  def('Dashboard', 'dashDate', 'Show date in header', 'bool', true);
  def('Dashboard', 'dashClockSeconds', 'Clock shows seconds', 'bool', false);
  def('Dashboard', 'dashColumns', 'Columns', 'select', 'auto', sel([['auto', 'Auto'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']]));
  def('Dashboard', 'dashAgendaDays', 'Agenda days ahead', 'number', 7, num(1, 60));
  def('Dashboard', 'dashTasksDays', 'Tasks due within (days)', 'number', 7, num(0, 60));
  def('Dashboard', 'dashRecentCount', 'Recent items', 'number', 8, num(3, 30));
  def('Dashboard', 'dashProjectsCount', 'Projects shown', 'number', 6, num(1, 30));

  /* Docs */
  def('Docs', 'docsPageWidth', 'Page width', 'select', 'normal', sel([['narrow', 'Narrow'], ['normal', 'Normal'], ['wide', 'Wide'], ['full', 'Full']]));
  def('Docs', 'docsFont', 'Font', 'select', 'sans', sel([['sans', 'Sans'], ['serif', 'Serif'], ['mono', 'Monospace']]));
  def('Docs', 'docsFontSize', 'Font size (px)', 'number', 15, num(11, 24));
  def('Docs', 'docsLineHeight', 'Line height', 'select', '1.65', sel([['1.4', 'Tight'], ['1.65', 'Normal'], ['1.9', 'Relaxed']]));
  def('Docs', 'docsSpellcheck', 'Spellcheck', 'bool', true);
  def('Docs', 'docsShowCount', 'Show word count', 'bool', true);
  def('Docs', 'docsShowToolbar', 'Show formatting toolbar', 'bool', true);
  def('Docs', 'docsSmartQuotes', 'Smart quotes and dashes', 'bool', false);

  /* Sheets */
  def('Sheets', 'sheetsRows', 'Rows in new sheets', 'number', 100, num(20, 2000, 10));
  def('Sheets', 'sheetsCols', 'Columns in new sheets', 'number', 26, num(5, 104));
  def('Sheets', 'sheetsColWidth', 'Default column width (px)', 'number', 100, num(50, 300, 5));
  def('Sheets', 'sheetsFontSize', 'Cell font size (px)', 'number', 13, num(10, 18));
  def('Sheets', 'sheetsGridlines', 'Show gridlines', 'bool', true);
  def('Sheets', 'sheetsEnterDir', 'Enter moves', 'select', 'down', sel([['down', 'Down'], ['right', 'Right'], ['none', 'Stay']]));
  def('Sheets', 'sheetsCurrency', 'Currency symbol', 'text', '$');
  def('Sheets', 'sheetsDecimals', 'Decimals for number format', 'number', 2, num(0, 8));
  def('Sheets', 'sheetsShowStats', 'Show selection statistics', 'bool', true);

  /* Slides */
  def('Slides', 'slidesTheme', 'Theme for new decks', 'select', 'light', sel([['light', 'Light'], ['dark', 'Dark'], ['accent', 'Accent'], ['paper', 'Paper']]));
  def('Slides', 'slidesAccent', 'Accent for new decks', 'color', '#2f5bea');
  def('Slides', 'slidesLayout', 'Layout for new slides', 'select', 'content', sel([['title', 'Title'], ['content', 'Content'], ['two', 'Two columns'], ['section', 'Section'], ['blank', 'Statement']]));
  def('Slides', 'slidesShowNumbers', 'Slide numbers', 'bool', true);
  def('Slides', 'slidesFullscreen', 'Present in full screen', 'bool', true);
  def('Slides', 'slidesStartNotes', 'Show notes when presenting', 'bool', false);

  /* Calendar */
  def('Calendar', 'calView', 'Default view', 'select', 'month', sel([['month', 'Month'], ['week', 'Week'], ['agenda', 'Agenda']]));
  def('Calendar', 'calDayStart', 'Week view scrolls to (hour)', 'number', 7, num(0, 23));
  def('Calendar', 'calEventDuration', 'Default event length (min)', 'number', 60, num(5, 480, 5));
  def('Calendar', 'calDefaultColor', 'Default event color', 'color', '#2f5bea');
  def('Calendar', 'calShowTasks', 'Show tasks with due dates', 'bool', true);
  def('Calendar', 'calShowBirthdays', 'Show contact birthdays', 'bool', true);
  def('Calendar', 'calWeekNumbers', 'Show week numbers', 'bool', false);
  def('Calendar', 'calAgendaDays', 'Agenda range (days)', 'number', 30, num(7, 365));

  /* Tasks */
  def('Tasks', 'tasksView', 'Default view', 'select', 'list', sel([['list', 'List'], ['board', 'Board']]));
  def('Tasks', 'tasksSort', 'Sort by', 'select', 'smart', sel([['smart', 'Smart'], ['due', 'Due date'], ['priority', 'Priority'], ['title', 'Title'], ['created', 'Newest']]));
  def('Tasks', 'tasksDefaultPriority', 'Default priority', 'select', '0', sel([['0', 'None'], ['1', 'Low'], ['2', 'Medium'], ['3', 'High']]));
  def('Tasks', 'tasksDefaultDue', 'Default due date', 'select', 'none', sel([['none', 'None'], ['today', 'Today'], ['tomorrow', 'Tomorrow'], ['week', 'In a week']]));
  def('Tasks', 'tasksShowCompleted', 'Show completed tasks', 'bool', true);
  def('Tasks', 'tasksQuickParse', 'Parse dates and tags in quick add', 'bool', true);
  def('Tasks', 'tasksStrikeDone', 'Strike through completed', 'bool', true);
  def('Tasks', 'tasksShowMeta', 'Show details in rows', 'bool', true);

  /* Notes */
  def('Notes', 'notesMode', 'Default mode', 'select', 'split', sel([['edit', 'Edit'], ['preview', 'Preview'], ['split', 'Split']]));
  def('Notes', 'notesFontSize', 'Editor font size (px)', 'number', 14, num(11, 22));
  def('Notes', 'notesMono', 'Monospace editor', 'bool', true);
  def('Notes', 'notesSpellcheck', 'Spellcheck', 'bool', true);
  def('Notes', 'notesContinueLists', 'Continue lists on Enter', 'bool', true);
  def('Notes', 'notesWikiLinks', 'Render wiki links', 'bool', true);

  /* Other apps */
  def('Projects', 'projDefaultStatus', 'Status for new projects', 'select', 'active', sel([['planning', 'Planning'], ['active', 'Active'], ['hold', 'On hold']]));
  def('Projects', 'projShowDone', 'Show completed tasks', 'bool', true);
  def('Contacts', 'contactsSort', 'Sort by', 'select', 'name', sel([['name', 'Name'], ['last', 'Last name'], ['company', 'Company'], ['recent', 'Recently edited']]));
  def('Contacts', 'contactsAvatars', 'Show avatars', 'bool', true);
  def('Bookmarks', 'bmSort', 'Sort by', 'select', 'recent', sel([['recent', 'Recently added'], ['title', 'Title'], ['visits', 'Most visited']]));
  def('Bookmarks', 'bmDescriptions', 'Show descriptions', 'bool', true);
  def('Files', 'filesSort', 'Sort by', 'select', 'name', sel([['name', 'Name'], ['updated', 'Modified'], ['size', 'Size'], ['type', 'Type']]));
  def('Files', 'filesMaxUploadMB', 'Max upload size (MB)', 'number', 50, num(1, 500));
  def('Calculator', 'calcPrecision', 'Result precision (digits)', 'number', 12, num(2, 15));
  def('Calculator', 'calcHistoryMax', 'History entries kept', 'number', 50, num(5, 500, 5));
  def('Calculator', 'calcThousands', 'Thousands separators', 'bool', false);
  def('Tools', 'toolsDescriptions', 'Show tool descriptions', 'bool', true);
  def('Tools', 'toolsLive', 'Run tools as you type', 'bool', true);

  /* Export */
  def('Export', 'exportPageSize', 'Page size', 'select', 'letter', sel([['letter', 'Letter'], ['a4', 'A4']]));
  def('Export', 'exportMargins', 'Margins (mm)', 'number', 20, num(5, 50));
  def('Export', 'exportFontSize', 'PDF body font size (pt)', 'number', 11, num(8, 16));
  def('Export', 'exportFileNameDate', 'Add date to file names', 'bool', false);

  K.PREFS = P;
  const byKey = {};
  P.forEach((p) => (byKey[p.key] = p));
  K.prefDef = (k) => byKey[k];
  K.pref = (k) => {
    const s = (K.db && K.db.settings && K.db.settings.prefs) || {};
    const d = byKey[k];
    if (!d) return undefined;
    let v = s[k];
    if (v === undefined || v === null || (d.type === 'number' && isNaN(+v))) return d.def;
    if (d.type === 'number') return U.clamp(+v, d.min, d.max);
    if (d.type === 'bool') return !!v;
    if (d.type === 'select' && !d.options.some((o) => String(o.value) === String(v))) return d.def;
    return v;
  };
  K.setPref = (k, v) => {
    const prefs = Object.assign({}, K.db.settings.prefs || {});
    if (v === undefined) delete prefs[k]; else prefs[k] = v;
    K.db.setSetting('prefs', prefs);
    K.applyPrefs();
    if (k === 'navGroups' && K.shell && K.shell.renderNav) K.shell.renderNav();
  };
  K.resetPrefs = (group) => {
    const prefs = Object.assign({}, K.db.settings.prefs || {});
    P.forEach((p) => { if (!group || p.group === group) delete prefs[p.key]; });
    K.db.setSetting('prefs', prefs);
    K.applyPrefs();
  };

  const FONTS = {
    system: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif',
    humanist: 'Seravek, "Gill Sans Nova", Ubuntu, Calibri, "DejaVu Sans", source-sans-pro, sans-serif',
    serif: 'Charter, "Bitstream Charter", "Sitka Text", Cambria, Georgia, serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace'
  };
  K.FONTS = FONTS;
  K.applyPrefs = () => {
    const de = document.documentElement, st = de.style, p = K.pref;
    st.setProperty('--font', FONTS[p('uiFont')] || FONTS.system);
    st.setProperty('--sb-w', p('sidebarWidth') + 'px');
    st.setProperty('--lh', p('lineHeight'));
    const z = (+p('uiScale') || 100) / 100;
    st.setProperty('--zoom', z);
    const cls = { 'p-compact': p('density') === 'compact', 'p-comfortable': p('density') === 'comfortable', 'p-contrast': p('highContrast'), 'p-nomotion': p('reduceMotion'), 'p-thinscroll': p('thinScrollbars'), 'p-tnum': p('tabularNumbers'), 'p-nokbd': !p('showKbdHints'), 'p-zoom': z !== 1, 'p-square': p('cornerStyle') === 'square' };
    Object.keys(cls).forEach((c) => de.classList.toggle(c, !!cls[c]));
    const hide = { '#tb-title': !p('showAppTitle'), '.tb-search': !p('showSearchBar'), '#btn-undo': !p('showUndoButtons'), '#btn-redo': !p('showUndoButtons'), '#save-status': !p('showSaveStatus'), '[data-act="theme"]': !p('showThemeButton'), '.tb-new': !p('showNewButton'), '.sb-ws': !p('showWorkspaceSwitcher'), '#pinned': !p('showPinned'), '.sb-section-title': !p('showPinned'), '.sb-data': !p('showDataButtons') };
    Object.keys(hide).forEach((s) => U.$$(s).forEach((el) => el.classList.toggle('p-hide', !!hide[s])));
    const t = document.getElementById('toasts');
    if (t) t.dataset.pos = p('toastPosition');
    if (K.db && K.db.history) K.db.history.max = p('undoDepth');
    const acc = p('accentOverride');
    if (acc) st.setProperty('--accent', acc);
  };
})();

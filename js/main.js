/* Boot sequence and first-run sample content. */
(function () {
  'use strict';
  const U = K.util;

  K.seed = () => {
    const today = new Date();
    const d = (n) => U.ymd(U.addDays(today, n));
    K.db._sampleTag = true;
    try { K.db.batch('Add sample content', () => {
      const folder = K.db.create('folders', { title: 'Getting started' });
      const work = K.db.create('folders', { title: 'Work' });
      const proj = K.db.create('projects', { title: 'Website relaunch', description: 'Ship the new marketing site. Brief lives in [[Website brief]]; budget in the **Launch budget** sheet.', status: 'active', start: d(-10), due: d(25), color: '#0f9d76', folderId: work.id, milestones: [{ id: U.uid(), title: 'Design sign-off', date: d(3), done: false }, { id: U.uid(), title: 'Content freeze', date: d(14), done: false }, { id: U.uid(), title: 'Kickoff', date: d(-10), done: true }] });
      const mk = (title, extra) => K.db.create('tasks', Object.assign({ title, status: 'todo', priority: 0, due: '', projectId: null, notes: '', subtasks: [], completedAt: null }, extra));
      mk('Review homepage wireframes', { projectId: proj.id, due: d(0), priority: 3, tags: ['design'], subtasks: [{ id: U.uid(), text: 'Desktop', done: true }, { id: U.uid(), text: 'Mobile', done: false }] });
      mk('Write launch announcement', { projectId: proj.id, due: d(5), priority: 2, status: 'doing', tags: ['writing'] });
      mk('Set up analytics dashboard', { projectId: proj.id, due: d(9), priority: 1 });
      mk('Collect testimonials', { projectId: proj.id, status: 'done', completedAt: Date.now() - 86400000 });
      mk('Renew passport', { due: d(-1), priority: 2, tags: ['personal'] });
      mk('Plan weekend trip', { tags: ['personal'] });
      const ana = K.db.create('contacts', { title: 'Ana Fischer', company: 'Northwind Studio', role: 'Design lead', emails: ['ana@example.com'], phones: ['+1 555 0134'], birthday: '1990-' + U.pad(today.getMonth() + 1) + '-' + U.pad(Math.min(28, today.getDate() + 4)), tags: ['design'], favorite: true });
      K.db.create('contacts', { title: 'Marcus Lee', company: 'Lee & Partners', role: 'Accountant', emails: ['marcus@example.com'], phones: ['+1 555 0199'], address: '12 Harbor Street\nPortland, OR' });
      const ev = K.db.create('events', { title: 'Design review', date: d(1), endDate: d(1), allDay: false, start: '10:00', end: '11:00', location: 'Room 4', repeat: 'none', color: '#0f9d76', notes: 'Bring printed wireframes.' });
      K.db.create('events', { title: 'Team standup', date: d(-14), endDate: d(-14), allDay: false, start: '09:15', end: '09:30', repeat: 'weekdays', color: '#2f5bea' });
      K.db.create('events', { title: 'Launch day', date: d(25), endDate: d(25), allDay: true, start: '', end: '', repeat: 'none', color: '#dc2626' });
      K.db.create('events', { title: 'Gym', date: d(-6), endDate: d(-6), allDay: false, start: '18:00', end: '19:00', repeat: 'weekly', color: '#7c3aed' });
      K.db.link('events:' + ev.id, 'contacts:' + ana.id);
      K.db.link('events:' + ev.id, 'projects:' + proj.id);
      const brief = K.db.create('notes', { title: 'Website brief', body: '## Goals\n\n- Explain the product in one sentence\n- Cut page weight by half\n- Collect leads from the pricing page\n\n## Open questions\n\n- [ ] Confirm hosting budget\n- [ ] Pick hero photography\n\nRelated: [[Website relaunch]], contact [[Ana Fischer]].', tags: ['web'], pinned: true, folderId: work.id });
      K.db.create('notes', { title: 'Ideas', body: 'Things to try:\n\n1. Weekly review every Friday\n2. Keep a reading list in [[Bookmarks]]\n\n> Small steps, every day.', tags: ['personal'] });
      const html = '<h1>Welcome to GSD</h1><p>GSD is a complete workspace that runs offline from a single folder. Everything you create is saved automatically in this browser.</p><h2>Find anything</h2><ul><li>Press <b>Ctrl+K</b> (⌘K on Mac) for the command palette and quick search.</li><li>Press <b>/</b> to focus the search box, <b>?</b> for all shortcuts.</li><li><b>Alt+N</b> creates a new item in the current app.</li></ul><h2>Connect your work</h2><p>Every item has a <b>Linked</b> panel. Notes and documents also understand wiki links such as [[Website brief]], which appear as backlinks on the linked item.</p><ul class="checklist"><li data-checked="true">Open this document</li><li data-checked="false">Create a note and link it to a project</li><li data-checked="false">Export a backup from Settings → Data</li></ul><h2>Stay safe</h2><blockquote>Undo any change with Ctrl+Z, and keep a backup file somewhere safe. Daily snapshots are taken automatically.</blockquote>';
      const doc = K.db.create('docs', { title: 'Welcome to GSD', html, text: U.stripHtml(html), folderId: folder.id, pinned: true });
      K.db.create('sheets', { title: 'Launch budget', folderId: work.id, rows: 100, cols: 26, colW: { 0: 180 }, cells: { A1: 'Item', B1: 'Qty', C1: 'Unit cost', D1: 'Total', A2: 'Design', B2: '1', C2: '4800', D2: '=B2*C2', A3: 'Copywriting', B3: '12', C3: '150', D3: '=B3*C3', A4: 'Photography', B4: '1', C4: '2200', D4: '=B4*C4', A5: 'Hosting (months)', B5: '12', C5: '29', D5: '=B5*C5', A7: 'Total', D7: '=SUM(D2:D5)', A8: 'Contingency 10%', D8: '=D7*10%', A9: 'Grand total', D9: '=D7+D8' }, fmt: { A1: { b: true }, B1: { b: true }, C1: { b: true }, D1: { b: true }, C2: { nf: 'cur' }, C3: { nf: 'cur' }, C4: { nf: 'cur' }, C5: { nf: 'cur' }, D2: { nf: 'cur' }, D3: { nf: 'cur' }, D4: { nf: 'cur' }, D5: { nf: 'cur' }, D7: { nf: 'cur', b: true }, D8: { nf: 'cur' }, D9: { nf: 'cur', b: true }, A9: { b: true } } });
      K.db.create('decks', { title: 'Relaunch kickoff', theme: 'light', accent: '#0f9d76', folderId: work.id, slides: [
        { id: U.uid(), layout: 'title', title: 'Website relaunch', body: 'Kickoff · ' + U.MONTHS[today.getMonth()] + ' ' + today.getFullYear(), body2: '', notes: 'Welcome everyone.' },
        { id: U.uid(), layout: 'content', title: 'Why now', body: '- Current site is slow on mobile\n- Messaging is out of date\n- **Goal:** double sign-ups', body2: '', notes: 'Mention the analytics numbers.' },
        { id: U.uid(), layout: 'two', title: 'Plan', body: '**Weeks 1–2**\n\n- Design\n- Copy', body2: '**Weeks 3–4**\n\n- Build\n- Launch', notes: '' },
        { id: U.uid(), layout: 'section', title: 'Questions?', body: '', body2: '', notes: '' }
      ] });
      K.db.create('bookmarks', { title: 'MDN Web Docs', url: 'https://developer.mozilla.org/', description: 'Web platform reference', tags: ['dev'], favorite: true, visits: 0 });
      K.db.create('bookmarks', { title: 'Wikipedia', url: 'https://www.wikipedia.org/', description: 'Free encyclopedia', tags: ['reference'], visits: 0 });
      K.db.link('notes:' + brief.id, 'projects:' + proj.id);
      K.db.link('docs:' + doc.id, 'notes:' + brief.id);
      if (K.rec) K.rec.seedAll();
    }); } finally { K.db._sampleTag = false; }
  };

  async function boot() {
    let info;
    try {
      info = await K.db.load();
    } catch (e) {
      console.error(e);
      document.getElementById('app').classList.remove('booting');
      document.getElementById('view').innerHTML = '<div class="empty big"><p><b>GSD could not open its data.</b></p><p>' + U.esc(e.message) + '</p></div>';
      return;
    }
    K.shell.ensureWorkspace();
    K.shell.applyTheme();
    K.shell.bind();
    K.shell.addAppCommands();
    if (info.first) {
      K.seed();
      K.db.history.undo.length = 0;
      K.db.history.redo.length = 0;
    }
    K.shell.renderNav();
    K.hydrateIcons(document);
    K.shell.render();
    K.shell.setSaveStatus(K.db.dirty.size ? 'pending' : 'saved');
    document.getElementById('app').classList.remove('booting');
    if (K.db.dirty.size) K.db.save();
    if (info.migrated) K.ui.toast('Your Keystone data was copied into GSD', { ms: 5000 });
    const br = K.pref('backupReminderDays');
    if (br && !info.first && (!K.db.settings.lastBackup || Date.now() - K.db.settings.lastBackup > br * 86400000)) K.ui.toast('No backup in ' + br + '+ days', { ms: 8000, action: { label: 'Save all', run: () => K.apps.settings.saveAll() } });
    if (info.issues.length) K.ui.toast('Repaired ' + info.issues.length + ' data inconsistencies on load', { ms: 4000 });
    if (K.db.adapter.name.startsWith('memory')) K.ui.toast('Local storage is unavailable in this browser mode. Export a backup before closing.', { error: true, ms: 8000 });
    else if (K.db.adapter.name === 'localStorage') console.info('GSD: IndexedDB unavailable, using localStorage (about 5 MB limit).');
    K.applyPrefs();
    setTimeout(() => K.db.snapshot().catch((e) => console.warn('Snapshot failed', e)), 3000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

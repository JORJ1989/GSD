/* Dashboard: per-workspace customizable widgets summarizing data across all apps. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc;

  const W = {
    clock: { title: 'Today', render: (b) => { const tick = () => { const d = new Date(); const tm = U.fmtTime(d); const sec = K.pref('dashClockSeconds') ? '<span style="font-size:20px;color:var(--text-3)">:' + U.pad(d.getSeconds()) + '</span>' : ''; b.innerHTML = '<div class="clock-big">' + tm.replace(/ (am|pm)$/, '') + sec + (/ (am|pm)$/.test(tm) ? '<span style="font-size:16px;color:var(--text-3)"> ' + tm.slice(-2) + '</span>' : '') + '</div><div style="margin-top:6px;color:var(--text-2)">' + U.DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + U.MONTHS[d.getMonth()] + ' ' + d.getFullYear() + '</div>' + (K.pref('dashGreeting') ? '<div class="muted sm" style="margin-top:12px">' + greeting() + '</div>' : ''); }; tick(); return setInterval(tick, 1000); } },
    agenda: { title: 'Agenda', link: '#/calendar', render: (b) => {
      const nd = K.pref('dashAgendaDays');
      const occ = K.occurrences(new Date(), U.addDays(new Date(), nd - 1)).filter((o) => o.kind !== 'task');
      b.innerHTML = occ.length ? '<div class="row-list">' + occ.slice(0, 10).map((o) => o.kind === 'bday' ? '<a href="#/contacts/' + o.contact.id + '"><span class="dot" style="background:#db2777"></span><span class="t">🎂 ' + esc(o.contact.title) + '</span><em>' + U.relDay(o.date) + '</em></a>' : '<a href="#/calendar/' + o.ev.id + '"><span class="dot" style="background:' + esc(o.ev.color || 'var(--accent)') + '"></span><span class="t">' + esc(o.ev.title) + '</span><em>' + U.relDay(o.date) + (o.ev.start && !o.ev.allDay ? ' ' + U.fmtTime(o.ev.start) : '') + '</em></a>').join('') + '</div>' : '<div class="muted sm">Nothing in the next ' + nd + ' days. <a href="#/calendar">Open calendar</a></div>';
    } },
    tasks: { title: 'Tasks due', link: '#/tasks', render: (b) => {
      const wk = U.ymd(U.addDays(new Date(), K.pref('dashTasksDays')));
      const list = K.db.all('tasks').filter((t) => t.status !== 'done' && t.due && t.due <= wk).sort((a, c) => a.due.localeCompare(c.due) || (c.priority || 0) - (a.priority || 0));
      const nodate = K.db.all('tasks').filter((t) => t.status !== 'done' && !t.due).length;
      b.innerHTML = (list.length ? list.slice(0, 12).map((t) => K.taskRowHtml(t)).join('') : '<div class="muted sm">No tasks due in the next ' + K.pref('dashTasksDays') + ' days.</div>') + (nodate ? '<div class="muted sm" style="margin-top:8px">' + nodate + ' open without a due date</div>' : '') + '<input class="inp sm" data-wq placeholder="Quick add task (Enter)" style="margin-top:10px">';
      b.querySelector('[data-wq]').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.value.trim()) { K.apps.tasks.addTask(K.parseQuickTask(e.target.value)); setTimeout(() => { const q = U.$('[data-wq]'); if (q) q.focus(); }, 0); } });
      b.addEventListener('click', (e) => { const tg = e.target.closest('[data-toggle]'); if (tg) { const t = K.db.get('tasks', tg.dataset.toggle); K.apps.tasks.setStatus(t, t.status === 'done' ? 'todo' : 'done'); return; } const r = e.target.closest('.task-row'); if (r) location.hash = '#/tasks/' + r.dataset.id; });
    } },
    projects: { title: 'Projects', link: '#/projects', render: (b) => {
      const list = K.db.all('projects').filter((p) => p.status !== 'done').sort((a, c) => (a.due || '9999').localeCompare(c.due || '9999'));
      b.innerHTML = list.length ? list.slice(0, K.pref('dashProjectsCount')).map((p) => { const pr = K.projectProgress(p.id); return '<a href="#/projects/' + p.id + '" style="display:block;color:var(--text);margin-bottom:12px"><div style="display:flex;justify-content:space-between;gap:8px"><b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(p.title) + '</b><span class="muted sm">' + pr.pct + '%' + (p.due ? ' · ' + U.relDay(p.due) : '') + '</span></div><div class="progress" style="margin-top:5px"><i style="width:' + pr.pct + '%;background:' + esc(p.color || 'var(--accent)') + '"></i></div></a>'; }).join('') : '<div class="muted sm">No active projects.</div>';
    } },
    recent: { title: 'Recent', render: (b) => {
      const items = [];
      ['docs', 'sheets', 'decks', 'notes', 'projects', 'contacts', 'files'].forEach((c) => K.db.all(c).forEach((it) => items.push({ c, it })));
      items.sort((a, c) => c.it.updated - a.it.updated);
      b.innerHTML = items.length ? '<div class="row-list">' + items.slice(0, K.pref('dashRecentCount')).map(({ c, it }) => '<a href="' + K.types[c].href(it.id) + '">' + K.icon(K.types[c].icon) + '<span class="t">' + esc(K.types[c].title(it) || 'Untitled') + '</span><em>' + U.ago(it.updated) + '</em></a>').join('') + '</div>' : '<div class="muted sm">Items you edit appear here.</div>';
    } },
    quicknote: { title: 'Scratchpad', render: (b) => {
      b.innerHTML = '<textarea class="inp" rows="6" placeholder="Jot something down…" data-sp style="height:100%;min-height:140px"></textarea><div class="btn-row" style="margin-top:8px"><button class="btn sm" data-save>' + K.icon('notes') + 'Save as note</button><span class="muted sm" style="align-self:center">Autosaved</span></div>';
      const ta = b.querySelector('[data-sp]');
      ta.value = K.db.settings.scratch || '';
      const wc = U.h('<div class="muted sm" data-wc></div>'); ta.after(wc); const cnt = () => { const w = (ta.value.match(/\S+/g) || []).length; wc.textContent = w + ' word' + (w === 1 ? '' : 's'); }; cnt();
      ta.addEventListener('input', U.debounce(() => { K.db.setSetting('scratch', ta.value); cnt(); }, 300));
      b.querySelector('[data-save]').onclick = () => { if (!ta.value.trim()) return; const first = ta.value.trim().split('\n')[0].slice(0, 60); K.db.create('notes', { title: first, body: ta.value }, { label: 'Save scratchpad' }); ta.value = ''; K.db.setSetting('scratch', ''); UI.toast('Saved to Notes'); };
    } },
    pinned: { title: 'Pinned', render: (b) => {
      const items = [];
      Object.keys(K.types).forEach((c) => K.db.all(c).forEach((it) => { if (it.pinned) items.push({ c, it }); }));
      b.innerHTML = items.length ? '<div class="row-list">' + items.map(({ c, it }) => '<a href="' + K.types[c].href(it.id) + '">' + K.icon(K.types[c].icon) + '<span class="t">' + esc(K.types[c].title(it) || 'Untitled') + '</span><em>' + esc(K.types[c].label) + '</em></a>').join('') + '</div>' : '<div class="muted sm">Pin any item from its ⋯ menu.</div>';
    } },
    stats: { title: 'Workspace', render: (b) => {
      const s = [['docs', 'Docs', '#/docs'], ['sheets', 'Sheets', '#/sheets'], ['decks', 'Decks', '#/slides'], ['notes', 'Notes', '#/notes'], ['tasks', 'Open tasks', '#/tasks'], ['projects', 'Projects', '#/projects'], ['events', 'Events', '#/calendar'], ['contacts', 'Contacts', '#/contacts'], ['bookmarks', 'Bookmarks', '#/bookmarks']];
      b.innerHTML = '<div class="stat-grid">' + s.map(([c, l, h]) => '<a href="' + h + '"><b>' + (c === 'tasks' ? K.db.all('tasks').filter((t) => t.status !== 'done').length : c === 'sheets' ? K.db.all(c).filter((x) => !K.book.isTab(x)).length : K.db.count(c)) + '</b><span>' + l + '</span></a>').join('') + '</div>';
    } },
    favorites: { title: 'Favorite links', link: '#/bookmarks', render: (b) => {
      const list = K.db.all('bookmarks').filter((x) => x.favorite).concat(K.db.all('bookmarks').filter((x) => !x.favorite).sort((a, c) => (c.visits || 0) - (a.visits || 0))).slice(0, 8);
      b.innerHTML = list.length ? '<div class="row-list">' + list.map((x) => '<a href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">' + K.icon(x.favorite ? 'star' : 'bookmarks') + '<span class="t">' + esc(x.title) + '</span><em>' + esc((x.url.split('/')[2] || '').replace(/^www\./, '')) + '</em></a>').join('') + '</div>' : '<div class="muted sm">No bookmarks yet.</div>';
    } },
    notes: { title: 'Latest notes', link: '#/notes', render: (b) => {
      const list = K.db.all('notes').sort((a, c) => (c.pinned - a.pinned) || c.updated - a.updated).slice(0, 6);
      b.innerHTML = list.length ? list.map((n) => '<a href="#/notes/' + n.id + '" style="display:block;color:var(--text);padding:6px 0;border-bottom:1px solid var(--line)"><b>' + esc(n.title) + '</b><div class="muted sm" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc((n.body || '').replace(/[#*_>`[\]-]/g, '').slice(0, 100)) + '</div></a>').join('') : '<div class="muted sm">No notes yet.</div>';
    } },
    overdue: { title: 'Overdue', link: '#/tasks', render: (b) => {
      const list = K.db.all('tasks').filter((t) => t.status !== 'done' && t.due && t.due < U.today()).sort((a, c) => a.due.localeCompare(c.due));
      b.innerHTML = list.length ? '<div class="big-num" style="color:var(--danger)">' + list.length + '</div>' + list.slice(0, 8).map((t) => K.taskRowHtml(t)).join('') + '<button class="btn sm" data-today style="margin-top:8px">Move all to today</button>' : '<div class="big-num" style="color:var(--ok)">0</div><div class="muted sm">Nothing overdue.</div>';
      b.addEventListener('click', (e) => {
        if (e.target.closest('[data-today]')) { K.db.batch('Reschedule overdue', () => list.forEach((t) => K.db.update('tasks', t.id, { due: U.today() }))); return; }
        const tg = e.target.closest('[data-toggle]'); if (tg) { const t = K.db.get('tasks', tg.dataset.toggle); K.apps.tasks.setStatus(t, 'done'); return; }
        const r = e.target.closest('.task-row'); if (r) location.hash = '#/tasks/' + r.dataset.id;
      });
    } },
    week: { title: 'Week ahead', link: '#/calendar', render: (b) => {
      const days = Array.from({ length: 7 }, (_, i) => U.addDays(new Date(), i));
      const occ = K.occurrences(days[0], days[6]);
      const per = days.map((d) => { const k = U.ymd(d); return { d, ev: occ.filter((o) => o.date === k && o.kind === 'event').length, tk: occ.filter((o) => o.date === k && o.kind === 'task' && o.task.status !== 'done').length }; });
      const mx = Math.max(1, ...per.map((p) => p.ev + p.tk));
      b.innerHTML = '<div class="wk-bars">' + per.map((p) => '<a href="#/calendar" title="' + esc(U.fmtDay(p.d) + ': ' + p.ev + ' events, ' + p.tk + ' tasks') + '"><span class="bars"><i class="tk" style="height:' + (p.tk / mx * 100) + '%"></i><i class="ev" style="height:' + (p.ev / mx * 100) + '%"></i></span><b>' + (p.ev + p.tk) + '</b><em>' + U.DAYS[p.d.getDay()] + '</em></a>').join('') + '</div><div class="muted sm" style="margin-top:8px"><span class="dot" style="background:var(--accent)"></span> events <span class="dot" style="background:var(--warn);margin-left:10px"></span> tasks</div>';
    } },
    birthdays: { title: 'Birthdays', link: '#/contacts', render: (b) => {
      const seen = new Set();
      const list = K.occurrences(new Date(), U.addDays(new Date(), 60)).filter((o) => o.kind === 'bday' && !seen.has(o.contact.id) && seen.add(o.contact.id));
      b.innerHTML = list.length ? '<div class="row-list">' + list.slice(0, 8).map((o) => '<a href="#/contacts/' + o.contact.id + '">' + K.avatar(o.contact) + '<span class="t">' + esc(o.contact.title) + (o.age ? ' <span class="muted sm">' + o.age + '</span>' : '') + '</span><em>' + esc(U.relDay(o.date)) + '</em></a>').join('') + '</div>' : '<div class="muted sm">No birthdays in the next 60 days.</div>';
    } },
    focus: { title: 'Focus timer', link: '#/tools/pomodoro', render: (b) => {
      const fs = K.focusTimer || (K.focusTimer = (() => { const l = +K.db.settings.focusLen || 25; return { end: 0, len: l, left: l * 60 }; })());
      b.innerHTML = '<div class="clock-big" data-ft>25:00</div><div class="btn-row" style="margin-top:10px"><button class="btn sm primary" data-fs>Start</button><button class="btn sm" data-fr>Reset</button><select class="inp sm" data-fl style="width:auto"><option>5</option><option>15</option><option selected>25</option><option>45</option><option>60</option></select></div>';
      const disp = b.querySelector('[data-ft]'), sb = b.querySelector('[data-fs]');
      b.querySelector('[data-fl]').value = String(fs.len);
      const paint = () => {
        const left = fs.end ? Math.max(0, Math.round((fs.end - Date.now()) / 1000)) : fs.left;
        disp.textContent = Math.floor(left / 60) + ':' + U.pad(left % 60);
        sb.textContent = fs.end ? 'Pause' : 'Start';
        if (fs.end && left === 0) { fs.end = 0; fs.left = fs.len * 60; UI.toast('Focus session complete', { ms: 6000 }); try { const a = new (window.AudioContext || window.webkitAudioContext)(); const o = a.createOscillator(); o.connect(a.destination); o.frequency.value = 880; o.start(); o.stop(a.currentTime + 0.4); } catch (e) { /* no audio */ } }
      };
      sb.onclick = () => { if (fs.end) { fs.left = Math.max(0, Math.round((fs.end - Date.now()) / 1000)); fs.end = 0; } else fs.end = Date.now() + fs.left * 1000; paint(); };
      b.querySelector('[data-fr]').onclick = () => { fs.end = 0; fs.left = fs.len * 60; paint(); };
      b.querySelector('[data-fl]').onchange = (e) => { fs.len = +e.target.value; K.db.setSetting('focusLen', fs.len); fs.end = 0; fs.left = fs.len * 60; paint(); };
      paint();
      return setInterval(paint, 1000);
    } },
    calc: { title: 'Quick calc', link: '#/calculator', render: (b) => {
      b.innerHTML = '<input class="inp" data-cx placeholder="e.g. 1200 * 1.08 ^ 5" aria-label="Expression"><div data-cr style="font:600 24px var(--mono);margin-top:10px;min-height:32px"></div>';
      const i = b.querySelector('[data-cx]'), r = b.querySelector('[data-cr]');
      i.addEventListener('input', () => { try { r.textContent = i.value.trim() ? '= ' + K.formula.format(K.formula.calc(i.value, { deg: K.db.settings.calcMode !== 'rad' })) : ''; r.style.color = ''; } catch (e) { r.textContent = '…'; r.style.color = 'var(--text-3)'; } });
    } },

    focusline: { title: "Today's focus", render: (b) => {
      const f = (K.db.settings.dashFocus || {});
      const cur = f.day === U.today() ? f : { day: U.today(), text: '', done: false };
      b.innerHTML = '<input class="inp" data-fl1 placeholder="The one thing that would make today a win" value="' + esc(cur.text) + '" aria-label="Today\'s focus"><label class="check" style="margin-top:10px;display:flex;gap:8px;align-items:center"><input type="checkbox" data-fl2' + (cur.done ? ' checked' : '') + '> Done</label>' + (cur.done ? '<div class="muted sm" style="margin-top:6px;color:var(--ok)">Nice work. Today counts.</div>' : '');
      const put = (patch) => K.db.setSetting('dashFocus', Object.assign({}, cur, patch));
      b.querySelector('[data-fl1]').addEventListener('change', (e) => put({ text: e.target.value.trim() }));
      b.querySelector('[data-fl2]').addEventListener('change', (e) => put({ done: e.target.checked, text: b.querySelector('[data-fl1]').value.trim() }));
    } },
    inbox: { title: 'Inbox', link: '#/tasks', render: (b) => {
      const list = K.db.all('tasks').filter((t) => t.status !== 'done' && !t.projectId && !t.due).sort((a, c) => c.created - a.created);
      b.innerHTML = '<div class="big-num">' + list.length + '</div><div class="muted sm" style="margin-bottom:8px">open tasks with no project and no due date</div>' + list.slice(0, 8).map((t) => K.taskRowHtml(t)).join('') + (list.length ? '<button class="btn sm" data-ib style="margin-top:8px">Schedule all for today</button>' : '');
      b.addEventListener('click', (e) => {
        if (e.target.closest('[data-ib]')) { K.db.batch('Schedule inbox', () => list.forEach((t) => K.db.update('tasks', t.id, { due: U.today() }))); return; }
        const tg = e.target.closest('[data-toggle]'); if (tg) { const t = K.db.get('tasks', tg.dataset.toggle); K.apps.tasks.setStatus(t, t.status === 'done' ? 'todo' : 'done'); return; }
        const r = e.target.closest('.task-row'); if (r) location.hash = '#/tasks/' + r.dataset.id;
      });
    } },
    done: { title: 'Completed', link: '#/tasks', render: (b) => {
      const done = K.db.all('tasks').filter((t) => t.status === 'done' && t.completedAt);
      const days = Array.from({ length: 14 }, (_, i) => U.ymd(U.addDays(new Date(), i - 13)));
      const per = days.map((d) => done.filter((t) => U.ymd(new Date(t.completedAt)) === d).length);
      const mx = Math.max(1, ...per);
      const tw = per.slice(7).reduce((a, c) => a + c, 0), lw = per.slice(0, 7).reduce((a, c) => a + c, 0);
      const diff = tw - lw;
      b.innerHTML = '<div style="display:flex;gap:16px;align-items:baseline"><div class="big-num">' + tw + '</div><div class="muted sm">this week · ' + lw + ' last week <b style="color:' + (diff >= 0 ? 'var(--ok)' : 'var(--danger)') + '">' + (diff >= 0 ? '+' : '') + diff + '</b></div></div><div class="done-bars">' + per.map((n, i) => '<i title="' + esc(days[i] + ': ' + n) + '" style="height:' + Math.max(3, n / mx * 100) + '%' + (i >= 7 ? '' : ';opacity:.45') + '"></i>').join('') + '</div>';
    } },
    deadlines: { title: 'Countdown', render: (b) => {
      const items = [];
      K.db.all('projects').filter((p) => p.status !== 'done').forEach((p) => { if (p.due) items.push({ t: p.title, d: p.due, h: '#/projects/' + p.id, k: 'Project' }); (p.milestones || []).filter((m) => !m.done && m.date).forEach((m) => items.push({ t: m.title + ' · ' + p.title, d: m.date, h: '#/projects/' + p.id, k: 'Milestone' })); });
      K.db.all('tasks').filter((t) => t.status !== 'done' && t.due && (t.priority || 0) >= 2).forEach((t) => items.push({ t: t.title, d: t.due, h: '#/tasks/' + t.id, k: 'Priority task' }));
      const now = U.today();
      const list = items.filter((x) => x.d >= now).sort((a, c) => a.d.localeCompare(c.d)).slice(0, 6);
      const days = (d) => Math.round((new Date(d + 'T00:00') - new Date(now + 'T00:00')) / 864e5);
      b.innerHTML = list.length ? '<div class="row-list">' + list.map((x) => { const n = days(x.d); return '<a href="' + x.h + '"><b style="min-width:42px;font:600 18px var(--mono);color:' + (n <= 3 ? 'var(--danger)' : n <= 7 ? 'var(--warn)' : 'var(--text)') + '">' + n + 'd</b><span class="t">' + esc(x.t) + '</span><em>' + esc(x.k) + '</em></a>'; }).join('') + '</div>' : '<div class="muted sm">No upcoming deadlines, milestones or high-priority tasks.</div>';
    } },
    quicklinks: { title: 'Quick links', render: (b) => {
      const links = K.db.settings.dashLinks || [];
      b.innerHTML = '<div class="qlinks">' + links.map((l, i) => '<span class="qlink"><a href="' + esc(l.url) + '"' + (/^#/.test(l.url) ? '' : ' target="_blank" rel="noopener noreferrer"') + '>' + esc(l.label) + '</a><button class="icon-btn sm" data-qx="' + i + '" title="Remove link" aria-label="Remove link">' + K.icon('close') + '</button></span>').join('') + '</div>' + (links.length ? '' : '<div class="muted sm">Add links to apps (#/sheets), items or web pages.</div>') + '<button class="btn sm" data-qa style="margin-top:8px">' + K.icon('plus') + 'Add link</button>';
      b.addEventListener('click', async (e) => {
        const x = e.target.closest('[data-qx]'); if (x) { const l = links.slice(); l.splice(+x.dataset.qx, 1); K.db.setSetting('dashLinks', l); K.shell.render(); return; }
        if (e.target.closest('[data-qa]')) {
          const v = await UI.form({ title: 'Add quick link', ok: 'Add', fields: [{ name: 'label', label: 'Label', value: '' }, { name: 'url', label: 'Address (https://… or #/app)', value: location.hash || '#/' }], validate: (o) => (!o.label.trim() || !o.url.trim()) ? 'Label and address are required' : (!/^(https?:\/\/|#\/|mailto:)/.test(o.url.trim()) ? 'Use https://, mailto: or #/' : '') });
          if (!v) return; K.db.setSetting('dashLinks', links.concat({ label: v.label.trim(), url: v.url.trim() })); K.shell.render();
        }
      });
    } },
    upnext: { title: 'Up next', link: '#/calendar', render: (b) => {
      const now = Date.now(); let nx = null;
      K.occurrences(new Date(), U.addDays(new Date(), 14)).filter((o) => o.kind === 'event' && o.ev).forEach((o) => { const st0 = new Date(o.date + 'T' + ((o.ev.start && !o.ev.allDay) ? o.ev.start : '23:59')).getTime(); if (st0 >= now && (!nx || st0 < nx.t)) nx = { t: st0, o }; });
      if (!nx) { b.innerHTML = '<div class="muted sm">Nothing scheduled in the next 14 days.</div>'; return; }
      const mins = Math.round((nx.t - now) / 60000);
      const rel = mins < 60 ? 'in ' + mins + ' min' : mins < 1440 ? 'in ' + Math.round(mins / 60) + ' h' : U.relDay(nx.o.date);
      b.innerHTML = '<a href="#/calendar/' + nx.o.ev.id + '" style="display:block;color:var(--text)"><div class="big-num">' + esc(rel) + '</div><div>' + esc(nx.o.ev.title) + '</div><div class="muted sm">' + esc(U.fmtDay(nx.o.date)) + (nx.o.ev.start && !nx.o.ev.allDay ? ' · ' + esc(nx.o.ev.start) : '') + '</div></a>';
    } },
    streak: { title: 'Streak', link: '#/tasks', render: (b) => {
      const days = new Set(K.db.all('tasks').filter((t) => t.completedAt).map((t) => U.ymd(new Date(t.completedAt))));
      let n = 0, d = new Date(); if (!days.has(U.ymd(d))) d = U.addDays(d, -1);
      while (days.has(U.ymd(d))) { n++; d = U.addDays(d, -1); }
      b.innerHTML = '<div class="big-num">' + n + '</div><div class="muted sm">' + (n === 1 ? 'day' : 'days') + ' in a row with a task completed' + (days.has(U.today()) ? '' : n ? ' — finish one today to keep it' : '') + '</div>';
    } },
    resurface: { title: 'Resurface', link: '#/notes', render: (b) => {
      const pool = K.db.all('notes').filter((n) => !n.archived && (n.body || '').trim());
      if (!pool.length) { b.innerHTML = '<div class="muted sm">Older notes will resurface here.</div>'; return; }
      const seed = +U.today().replace(/-/g, '');
      let idx = seed % pool.length;
      const paint = () => { const n = pool.sort((a, c) => a.created - c.created)[idx % pool.length]; b.innerHTML = '<a href="#/notes/' + n.id + '" style="display:block;color:var(--text)"><b>' + esc(n.title) + '</b><div class="muted sm" style="margin-top:6px">' + esc((n.body || '').replace(/[#*_>`[\]-]/g, '').slice(0, 220)) + '</div></a><div class="muted sm" style="margin-top:8px">Written ' + U.ago(n.created) + '</div><button class="btn sm" data-rs style="margin-top:8px">Another one</button>'; b.querySelector('[data-rs]').onclick = () => { idx++; paint(); }; };
      paint();
    } }
  };
  const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Working late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
  K.WIDGETS = W;

  K.register({
    key: 'dashboard', title: 'Dashboard', icon: 'dashboard',
    onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
      const editing = K.shell.route.q && K.shell.route.q.get('edit') === '1';
      if (e.key === 'e') { e.preventDefault(); location.hash = editing ? '#/dashboard' : '#/dashboard?edit=1'; }
      else if (e.key === 'Escape' && editing) location.hash = '#/dashboard';
    },
    render(view, r) {
      const ws = K.shell.ws();
      const editing = r.q.get('edit') === '1';
      const widgets = (ws && ws.widgets) || K.defaultWidgets();
      const now = new Date();
      const el = U.h('<div class="dash' + (editing ? ' editing' : '') + '"><div class="dash-head"><h1>' + esc(ws ? ws.title : 'Dashboard') + (K.pref('dashDate') ? ' <span class="dash-date">' + esc(U.DAYS[now.getDay()] + ', ' + now.getDate() + ' ' + U.MONTHS[now.getMonth()]) + '</span>' : '') + '</h1>' + (editing ? '<button class="btn" data-addw>' + K.icon('plus') + 'Add widget</button><button class="btn" data-reset>Reset</button><a class="btn primary" href="#/dashboard">Done</a>' : '<button class="btn ghost sm" data-brief title="Copy a Markdown brief of today">' + K.icon('copy') + 'Copy brief</button><button class="btn ghost sm" data-layouts>' + K.icon('bookmarks') + 'Layouts</button><a class="btn ghost sm" href="#/dashboard?edit=1">' + K.icon('edit') + 'Customize</a>') + '</div><div class="dash-grid"></div></div>');
      view.appendChild(el);
      const grid = el.querySelector('.dash-grid');
      const cols = K.pref('dashColumns');
      if (cols !== 'auto' && innerWidth > 900) grid.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 1fr))';
      const timers = [];
      widgets.forEach((w, i) => {
        const def = W[w.type];
        if (!def) return;
        const card = U.h('<section class="card widget' + (w.size === 2 ? ' s2' : '') + (w.collapsed && !editing ? ' collapsed' : '') + '" data-wi="' + i + '"' + (editing ? ' draggable="true"' : '') + '><div class="card-head"><h3>' + esc(w.title || def.title) + '</h3>' + (!editing ? '<button class="icon-btn sm" data-wc="' + i + '" title="' + (w.collapsed ? 'Expand' : 'Collapse') + '" aria-label="' + (w.collapsed ? 'Expand widget' : 'Collapse widget') + '">' + K.icon(w.collapsed ? 'down' : 'up') + '</button>' : '') + (def.link && !editing ? '<a class="icon-btn sm" href="' + def.link + '" title="Open">' + K.icon('right') + '</a>' : '') + '<div class="widget-ctl"><button class="icon-btn sm" data-wt="' + i + '" title="Rename widget">' + K.icon('edit') + '</button><button class="icon-btn sm" data-wm="-1" data-i="' + i + '" title="Move earlier">' + K.icon('left') + '</button><button class="icon-btn sm" data-wm="1" data-i="' + i + '" title="Move later">' + K.icon('right') + '</button><button class="icon-btn sm" data-ws="' + i + '" title="Toggle width">' + K.icon('expand') + '</button><button class="icon-btn sm" data-wr="' + i + '" title="Remove">' + K.icon('close') + '</button></div></div><div class="card-body"></div></section>');
        grid.appendChild(card);
        if (w.collapsed && !editing) return;
        try { const t = def.render(card.querySelector('.card-body'), w); if (t) timers.push(t); } catch (e) { console.error(e); card.querySelector('.card-body').textContent = 'Widget failed to load'; }
      });
      if (!widgets.length) grid.appendChild(U.h('<div class="empty" style="grid-column:1/-1"><p>No widgets.</p><a class="btn" href="#/dashboard?edit=1">Add widgets</a></div>'));
      const save = (list) => K.db.update('workspaces', ws.id, { widgets: list }, { label: 'Customize dashboard' });
      // drag widgets to reorder while customizing
      if (editing) {
        let from = null;
        grid.addEventListener('dragstart', (e) => { const c = e.target.closest('[data-wi]'); if (c) { from = +c.dataset.wi; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(from)); c.classList.add('dragging'); } });
        grid.addEventListener('dragover', (e) => { if (from !== null && e.target.closest('[data-wi]')) e.preventDefault(); });
        grid.addEventListener('drop', (e) => { const c = e.target.closest('[data-wi]'); if (from === null || !c) return; e.preventDefault(); const to = +c.dataset.wi; if (to !== from) { const list = U.clone(widgets); const [m] = list.splice(from, 1); list.splice(to, 0, m); save(list); } from = null; });
        grid.addEventListener('dragend', () => { from = null; U.$$('.dragging', grid).forEach((x) => x.classList.remove('dragging')); });
      }
      const layouts = () => (K.db.settings.dashLayouts || []);
      const brief = () => {
        const t = U.today(), lines = ['# Daily brief: ' + U.fmtDay(new Date()), ''];
        const f = K.db.settings.dashFocus; if (f && f.day === t && f.text) lines.push('**Focus:** ' + f.text + (f.done ? ' (done)' : ''), '');
        const occ = K.occurrences(new Date(), new Date()).filter((o) => o.kind === 'event');
        lines.push('## Agenda'); lines.push(...(occ.length ? occ.map((o) => '- ' + (o.ev.start && !o.ev.allDay ? U.fmtTime(o.ev.start) + ' ' : '') + o.ev.title) : ['- No events'])); lines.push('');
        const open = K.db.all('tasks').filter((x) => x.status !== 'done' && x.due);
        const od = open.filter((x) => x.due < t), td = open.filter((x) => x.due === t);
        lines.push('## Due today'); lines.push(...(td.length ? td.map((x) => '- [ ] ' + x.title) : ['- Nothing due'])); lines.push('');
        const doing = K.db.all('tasks').filter((x) => x.status === 'doing'); if (doing.length) { lines.push('## In progress'); lines.push(...doing.map((x) => '- ' + x.title)); lines.push(''); }
        const hi = open.filter((x) => (x.priority || 0) === 3 && x.due > t); if (hi.length) { lines.push('## High priority coming up'); lines.push(...hi.slice(0, 5).map((x) => '- ' + x.title + ' (' + x.due + ')')); lines.push(''); }
        if (od.length) { lines.push('## Overdue'); lines.push(...od.map((x) => '- [ ] ' + x.title + ' (' + x.due + ')')); lines.push(''); }
        return lines.join('\n');
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b || !ws) return;
        const list = U.clone(widgets);
        if (b.dataset.wc) { const w = list[+b.dataset.wc]; w.collapsed = !w.collapsed; save(list); return; }
        if (b.dataset.wt) { const w = list[+b.dataset.wt]; UI.prompt('Widget title (blank for default)', w.title || W[w.type].title, { title: 'Rename widget', ok: 'Save' }).then((n) => { if (n === null) return; if (n.trim() && n.trim() !== W[w.type].title) w.title = n.trim(); else delete w.title; save(list); }); return; }
        if (b.dataset.brief !== undefined) { K.copyText(brief()); return; }
        if (b.dataset.layouts !== undefined) {
          UI.menu(b, layouts().map((l) => ({ label: l.name + ' (' + l.widgets.length + ' widgets)', icon: 'dashboard', run: () => save(U.clone(l.widgets)) })).concat([
            { label: 'Save current layout…', icon: 'plus', run: async () => { const n = await UI.prompt('Layout name', '', { title: 'Save layout', ok: 'Save' }); if (!n) return; K.db.setSetting('dashLayouts', layouts().filter((l) => l.name !== n).concat({ name: n, widgets: U.clone(widgets) })); UI.toast('Layout “' + n + '” saved'); } },
            { label: 'Delete a layout…', icon: 'trash', run: () => { if (!layouts().length) return UI.toast('No saved layouts'); UI.menu(b, layouts().map((l) => ({ label: l.name, icon: 'trash', run: () => K.db.setSetting('dashLayouts', layouts().filter((x) => x.name !== l.name)) }))); } }
          ]));
          return;
        }
        if (b.dataset.wm) { const i = +b.dataset.i, j = i + +b.dataset.wm; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; save(list); }
        else if (b.dataset.ws) { const w = list[+b.dataset.ws]; w.size = w.size === 2 ? 1 : 2; save(list); }
        else if (b.dataset.wr) { list.splice(+b.dataset.wr, 1); save(list); }
        else if (b.dataset.addw !== undefined) UI.menu(b, Object.keys(W).map((k) => ({ label: W[k].title + (list.some((x) => x.type === k) ? ' (again)' : ''), icon: 'plus', run: () => save(list.concat([{ type: k, size: 1 }])) })));
        else if (b.dataset.reset !== undefined) save(K.defaultWidgets());
      });
      return () => timers.forEach(clearInterval);
    }
  });
})();

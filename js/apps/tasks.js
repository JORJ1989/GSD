/* Tasks: list and kanban board, quick-add syntax, priorities, due dates, subtasks, projects. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc;

  K.type('tasks', { label: 'Task', icon: 'tasks', app: 'tasks', title: (t) => t.title, text: (t) => (t.notes || '') + ' ' + (t.subtasks || []).map((s) => s.text).join(' ') });

  const st = { mode: null, project: '', tag: '', showDone: false, q: '', prio: '', focus: false };
  const fmtEst = (m) => (m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '') : m + 'm');
  const wip = () => +K.db.settings.tasksWip || 5;
  const REPEAT = [{ value: 'none', label: 'Does not repeat' }, { value: 'daily', label: 'Daily' }, { value: 'weekdays', label: 'Weekdays' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }, { value: 'yearly', label: 'Yearly' }];
  const nextDue = (due, rep) => {
    const d = U.parseYmd(due) || new Date();
    if (rep === 'daily') return U.ymd(U.addDays(d, 1));
    if (rep === 'weekdays') { let x = U.addDays(d, 1); while (x.getDay() === 0 || x.getDay() === 6) x = U.addDays(x, 1); return U.ymd(x); }
    if (rep === 'weekly') return U.ymd(U.addDays(d, 7));
    if (rep === 'monthly') { const x = new Date(d.getFullYear(), d.getMonth() + 1, 1); x.setDate(Math.min(d.getDate(), new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return U.ymd(x); }
    if (rep === 'yearly') return U.ymd(new Date(d.getFullYear() + 1, d.getMonth(), d.getDate()));
    return '';
  };
  const defaultDue = () => ({ none: '', today: U.today(), tomorrow: U.ymd(U.addDays(new Date(), 1)), week: U.ymd(U.addDays(new Date(), 7)) }[K.pref('tasksDefaultDue')] || '');
  const STATUS = [{ value: 'todo', label: 'To do' }, { value: 'doing', label: 'In progress' }, { value: 'done', label: 'Done' }];
  const PRIO = [{ value: 0, label: 'None' }, { value: 1, label: 'Low' }, { value: 2, label: 'Medium' }, { value: 3, label: 'High' }];

  /* "Call Ana tomorrow !high #work +Website" -> fields */
  K.parseQuickTask = (text) => {
    let t = ' ' + text + ' ';
    const out = { tags: [], priority: 0, due: '', projectId: null };
    t = t.replace(/\s(!{2,3})(?=\s)/, (_, b) => { out.priority = b.length === 3 ? 3 : 2; return ' '; });
    t = t.replace(/\s!(high|hi|3|med|medium|2|low|1)\b/i, (_, p) => { out.priority = /^(high|hi|3)$/i.test(p) ? 3 : /^(med|medium|2)$/i.test(p) ? 2 : 1; return ' '; });
    t = t.replace(/\s#([\w-]+)/g, (_, g) => { out.tags.push(g.toLowerCase()); return ' '; });
    t = t.replace(/\s\+([\w-]+)/g, (m, name) => {
      const p = K.db.all('projects').find((x) => x.title.toLowerCase().replace(/\s+/g, '-') === name.toLowerCase() || x.title.toLowerCase().startsWith(name.toLowerCase()));
      if (p) { out.projectId = p.id; return ' '; }
      return m;
    });
    const today = new Date();
    t = t.replace(/\s(today|tod)\b/i, () => { out.due = U.ymd(today); return ' '; });
    t = t.replace(/\s(tomorrow|tmr|tom)\b/i, () => { out.due = U.ymd(U.addDays(today, 1)); return ' '; });
    t = t.replace(/\snext (mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/i, (m, d) => {
      const idx = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(d.slice(0, 3).toLowerCase());
      const monday = U.addDays(today, 8 - (today.getDay() || 7));
      out.due = U.ymd(U.addDays(monday, (idx || 7) - 1));
      return ' ';
    });
    t = t.replace(/\sin (\d+) weeks?\b/i, (_, n) => { out.due = U.ymd(U.addDays(today, 7 * +n)); return ' '; });
    t = t.replace(/\sin (\d+) months?\b/i, (_, n) => { const x = new Date(today.getFullYear(), today.getMonth() + +n, 1); x.setDate(Math.min(today.getDate(), new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); out.due = U.ymd(x); return ' '; });
    t = t.replace(/\s(eom|end of (?:the )?month)\b/i, () => { out.due = U.ymd(new Date(today.getFullYear(), today.getMonth() + 1, 0)); return ' '; });
    t = t.replace(/\snext month\b/i, () => { const x = new Date(today.getFullYear(), today.getMonth() + 1, 1); x.setDate(Math.min(today.getDate(), new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); out.due = U.ymd(x); return ' '; });
    t = t.replace(/\s(next week)\b/i, () => { out.due = U.ymd(U.addDays(today, 7)); return ' '; });
    t = t.replace(/\s(?:on\s(mon|tue|wed|thu|fri|sat|sun)|(monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i, (m, d1, d2) => {
      const d = (d1 || d2).slice(0, 3);
      const idx = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(d.toLowerCase());
      let diff = (idx - today.getDay() + 7) % 7 || 7;
      out.due = U.ymd(U.addDays(today, diff));
      return ' ';
    });
    t = t.replace(/\s(\d{4}-\d{2}-\d{2})\b/, (_, d) => { out.due = d; return ' '; });
    t = t.replace(/\sin (\d+) days?\b/i, (_, n) => { out.due = U.ymd(U.addDays(today, +n)); return ' '; });
    t = t.replace(/\s~(\d+(?:\.\d+)?)\s?(m|min|h|hr)\b/i, (_, v, u) => { out.estimate = Math.round(/^h/i.test(u) ? +v * 60 : +v); return ' '; });
    t = t.replace(/\s\*(daily|weekdays|weekly|monthly|yearly)\b/i, (_, r) => { out.repeat = r.toLowerCase(); return ' '; });
    out.title = t.replace(/\s+/g, ' ').trim();
    return out;
  };

  const addTask = (fields) => K.db.create('tasks', Object.assign({ title: 'New task', status: 'todo', priority: +K.pref('tasksDefaultPriority') || 0, due: defaultDue(), projectId: null, notes: '', subtasks: [], completedAt: null, repeat: 'none' }, fields), { label: 'New task' });
  /* Completing a repeating task schedules the next one (same undo step) */
  const setStatus = (t, status) => K.db.batch(status === 'done' ? 'Complete task' : 'Change status', () => {
    const patch = { status, completedAt: status === 'done' ? Date.now() : null };
    if (status === 'done' && (t.subtasks || []).some((x) => !x.done)) patch.subtasks = t.subtasks.map((x) => Object.assign({}, x, { done: true }));
    const r = K.db.update('tasks', t.id, patch, { label: status === 'done' ? 'Complete task' : 'Change status' });
    if (status === 'done' && t.status !== 'done' && t.repeat && t.repeat !== 'none') {
      const nx = addTask({ title: t.title, priority: t.priority, due: nextDue(t.due || U.today(), t.repeat), projectId: t.projectId, notes: t.notes, tags: (t.tags || []).slice(), subtasks: (t.subtasks || []).map((x) => ({ id: U.uid(), text: x.text, done: false })), repeat: t.repeat });
      K.db.update('tasks', t.id, { repeat: 'none' }, { silent: true });
      setTimeout(() => UI.toast('Next: ' + U.fmtDay(nx.due)), 0);
    }
    return r;
  });

  const meta = (t) => {
    if (!K.pref('tasksShowMeta')) return t.due ? '<span class="' + (t.due < U.today() && t.status !== 'done' ? 'late' : '') + '">' + esc(U.relDay(t.due)) + '</span>' : '';
    const p = t.projectId && K.db.get('projects', t.projectId);
    const late = t.due && t.due < U.today() && t.status !== 'done';
    const sub = (t.subtasks || []).length ? (t.subtasks.filter((s) => s.done).length + '/' + t.subtasks.length) : '';
    return (t.priority ? '<span class="prio prio-' + t.priority + '">' + ['', 'LOW', 'MED', 'HIGH'][t.priority] + '</span>' : '') +
      (sub ? '<span title="Subtasks">' + K.icon('check') + sub + '</span>' : '') +
      (p ? '<span><span class="dot" style="background:' + esc(p.color || 'var(--accent)') + '"></span> ' + esc(p.title) + '</span>' : '') +
      UI.tagsHtml(t.tags) +
      (t.repeat && t.repeat !== 'none' ? '<span title="Repeats ' + esc(t.repeat) + '">' + K.icon('refresh') + '</span>' : '') +
      (t.estimate ? '<span title="Estimate">⏱ ' + fmtEst(+t.estimate) + '</span>' : '') +
      (t.due ? '<span class="' + (late ? 'late' : '') + '">' + esc(U.relDay(t.due)) + '</span>' : '');
  };
  K.taskRowHtml = (t, sel) => '<div class="task-row' + (t.status === 'done' ? ' done' : '') + (sel ? ' on' : '') + '" data-id="' + t.id + '"><button class="cbx' + (t.status === 'done' ? ' on' : '') + '" data-toggle="' + t.id + '" title="Complete" aria-label="Complete">' + (t.status === 'done' ? K.icon('check') : '') + '</button><span class="tt">' + (t.status === 'doing' ? '<span class="badge" style="margin-right:6px">IN PROGRESS</span>' : '') + esc(t.title || 'Untitled') + '</span><span class="meta">' + meta(t) + '</span></div>';

  const filtered0 = () => { const q = st.q.toLowerCase(); return K.db.all('tasks').filter((t) => (!st.project || (st.project === '_none' ? !t.projectId : t.projectId === st.project)) && (!st.tag || (t.tags || []).includes(st.tag)) && (!q || ((t.title || '') + ' ' + (t.notes || '') + ' ' + (t.tags || []).join(' ')).toLowerCase().includes(q))); };
  const filtered = () => filtered0().filter((t) => (st.prio === '' || String(t.priority || 0) === st.prio) && (!st.focus || t.status === 'done' && t.completedAt && U.ymd(new Date(t.completedAt)) === U.today() || t.status !== 'done' && t.due && t.due <= U.today()));
  const smartSort = (a, b) => (a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : (b.priority || 0) - (a.priority || 0) || a.created - b.created;
  const sortTasks = (a, b) => {
    const m = K.pref('tasksSort');
    if (m === 'priority') return (b.priority || 0) - (a.priority || 0) || smartSort(a, b);
    if (m === 'title') return (a.title || '').localeCompare(b.title || '');
    if (m === 'created') return b.created - a.created;
    return smartSort(a, b);
  };

  function listHtml(sel) {
    const today = U.today(), wk = U.ymd(U.addDays(new Date(), 7));
    const groups = [['Overdue', 'overdue'], ['Today', ''], ['Next 7 days', ''], ['Later', ''], ['No date', ''], ['Done', '']].map(([n, c]) => ({ n, c, items: [] }));
    filtered().sort(sortTasks).forEach((t) => {
      if (t.status === 'done') return groups[5].items.push(t);
      if (!t.due) return groups[4].items.push(t);
      if (t.due < today) return groups[0].items.push(t);
      if (t.due === today) return groups[1].items.push(t);
      if (t.due <= wk) return groups[2].items.push(t);
      groups[3].items.push(t);
    });
    groups[5].items.sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
    let h = '';
    groups.forEach((g, i) => {
      if (!g.items.length) return;
      const isDone = i === 5;
      if (isDone && !K.pref('tasksShowCompleted')) return;
      const est = isDone ? 0 : g.items.reduce((a, t) => a + (+t.estimate || 0), 0);
      if (est) g.n += ' · ⏱ ' + fmtEst(est);
      h += '<div class="task-group"><h4 class="' + g.c + '">' + g.n + ' <span class="badge">' + g.items.length + '</span>' + (isDone ? '<button class="link-btn sm" data-showdone>' + (st.showDone ? 'Hide' : 'Show') + '</button>' : '') + '</h4>';
      if (!isDone || st.showDone) h += g.items.slice(0, isDone ? 100 : 1000).map((t) => K.taskRowHtml(t, t.id === sel)).join('');
      h += '</div>';
    });
    return h || '<div class="empty">' + K.icon('tasks', 'xl') + '<p>No tasks. Add one above.</p></div>';
  }

  function boardHtml() {
    const items = filtered();
    return STATUS.map((s) => {
      const list = items.filter((t) => t.status === s.value).sort(s.value === 'done' ? (a, b) => (b.completedAt || 0) - (a.completedAt || 0) : sortTasks);
      return '<div class="bcol" data-status="' + s.value + '"><div class="bcol-h' + (s.value === 'doing' && list.length > wip() ? ' over-wip' : '') + '"' + (s.value === 'doing' ? ' title="Work-in-progress limit: ' + wip() + '"' : '') + '>' + s.label + ' <span class="badge">' + list.length + (s.value === 'doing' ? ' / ' + wip() : '') + '</span>' + (s.value === 'doing' && list.length > wip() ? ' <span class="late sm">over limit</span>' : '') + '</div><div class="bcol-b">' +
        list.slice(0, 200).map((t) => '<div class="bcard" draggable="true" data-id="' + t.id + '"><div class="bt">' + esc(t.title) + '</div><div class="bm">' + meta(t) + '</div></div>').join('') +
        '<button class="btn ghost sm" data-addcol="' + s.value + '">' + K.icon('plus') + 'Add</button></div></div>';
    }).join('');
  }

  function panel(t, onClose) {
    const projects = K.db.all('projects').sort((a, b) => a.title.localeCompare(b.title));
    const el = U.h(`<aside class="task-panel">
      <div class="tp-head"><button class="cbx${t.status === 'done' ? ' on' : ''}" data-ptoggle title="Complete">${t.status === 'done' ? K.icon('check') : ''}</button><span class="grow" style="flex:1"></span>
        <button class="icon-btn" data-pmore title="More">${K.icon('more')}</button><button class="icon-btn" data-pclose title="Close">${K.icon('close')}</button></div>
      <div class="tp-body">
        <textarea class="inp title-inp" name="title" rows="2" style="resize:none;font-size:16px">${esc(t.title)}</textarea>
        <div class="form-grid">
          ${UI.fieldHtml({ name: 'status', label: 'Status', type: 'select', options: STATUS, value: t.status })}
          ${UI.fieldHtml({ name: 'priority', label: 'Priority', type: 'select', options: PRIO, value: t.priority || 0 })}
          ${UI.fieldHtml({ name: 'due', label: 'Due date', type: 'date', value: t.due })}
          ${UI.fieldHtml({ name: 'repeat', label: 'Repeat', type: 'select', options: REPEAT, value: t.repeat || 'none' })}
          ${UI.fieldHtml({ name: 'estimate', label: 'Estimate (minutes)', type: 'number', value: t.estimate || '' })}
          <div class="field"><span>Quick due</span><div class="btn-row" data-qdue><button class="btn sm" data-d="0">Today</button><button class="btn sm" data-d="1">Tomorrow</button><button class="btn sm" data-d="7">+1 week</button><button class="btn sm" data-d="">Clear</button></div></div>
          ${UI.fieldHtml({ name: 'projectId', label: 'Project', type: 'select', options: [{ value: '', label: 'None' }].concat(projects.map((p) => ({ value: p.id, label: p.title }))), value: t.projectId || '' })}
          ${UI.fieldHtml({ name: 'tags', label: 'Tags', value: (t.tags || []).join(', '), full: true, placeholder: 'comma separated' })}
        </div>
        <div><div class="field"><span>Subtasks</span></div><div class="subtasks"></div><input class="inp sm" data-newsub placeholder="Add subtask and press Enter"></div>
        <label class="field full"><span>Notes</span><textarea class="inp" name="notes" rows="6" placeholder="Details, links, [[wiki links]]">${esc(t.notes)}</textarea></label>
        <div class="muted sm">Created ${U.ago(t.created)}${t.completedAt ? ' · Completed ' + U.ago(t.completedAt) : ''}</div>
      </div>
    </aside>`);
    const subs = el.querySelector('.subtasks');
    const cur = () => K.db.get('tasks', t.id);
    const drawSubs = () => {
      subs.innerHTML = (cur().subtasks || []).map((s, i) => '<div class="st' + (s.done ? ' done' : '') + '" data-si="' + i + '"><input type="checkbox"' + (s.done ? ' checked' : '') + ' data-sdone><input type="text" value="' + esc(s.text) + '" data-stext><button class="icon-btn sm" data-sdel title="Remove">' + K.icon('close') + '</button></div>').join('');
    };
    drawSubs();
    const upd = (patch, label, coalesce) => { K.db.update('tasks', t.id, patch, { silent: true, label, coalesce }); onClose('refresh'); };
    el.querySelector('[name=title]').addEventListener('input', U.debounce((e) => upd({ title: e.target.value.replace(/\n/g, ' ') }, 'Rename task', 'title'), 300));
    el.querySelector('[name=title]').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
    el.querySelector('[name=notes]').addEventListener('input', U.debounce((e) => upd({ notes: e.target.value }, 'Edit notes', 'notes'), 400));
    el.querySelector('[name=status]').addEventListener('change', (e) => { const s = e.target.value; upd({ status: s, completedAt: s === 'done' ? Date.now() : null }, 'Change status'); });
    el.querySelector('[name=priority]').addEventListener('change', (e) => upd({ priority: +e.target.value }, 'Priority'));
    el.querySelector('[name=due]').addEventListener('change', (e) => upd({ due: e.target.value }, 'Due date'));
    el.querySelector('[name=repeat]').addEventListener('change', (e) => upd({ repeat: e.target.value }, 'Repeat'));
    el.querySelector('[name=estimate]').addEventListener('change', (e) => upd({ estimate: e.target.value === '' ? '' : Math.max(0, Math.round(+e.target.value)) }, 'Estimate'));
    el.querySelector('[data-qdue]').addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (!b) return; const v = b.dataset.d === '' ? '' : U.ymd(U.addDays(new Date(), +b.dataset.d)); el.querySelector('[name=due]').value = v; upd({ due: v }, 'Due date'); });
    el.querySelector('[name=projectId]').addEventListener('change', (e) => upd({ projectId: e.target.value || null }, 'Project'));
    el.querySelector('[name=tags]').addEventListener('change', (e) => upd({ tags: UI.parseTags(e.target.value) }, 'Tags'));
    el.querySelector('[data-newsub]').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || !e.target.value.trim()) return;
      upd({ subtasks: (cur().subtasks || []).concat([{ id: U.uid(), text: e.target.value.trim(), done: false }]) }, 'Add subtask');
      e.target.value = '';
      drawSubs();
    });
    subs.addEventListener('change', (e) => {
      const row = e.target.closest('[data-si]'); if (!row) return;
      const list = U.clone(cur().subtasks); const s = list[+row.dataset.si];
      if (e.target.matches('[data-sdone]')) s.done = e.target.checked;
      if (e.target.matches('[data-stext]')) s.text = e.target.value;
      upd({ subtasks: list }, 'Edit subtask');
      drawSubs();
    });
    subs.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sdel]'); if (!b) return;
      const list = U.clone(cur().subtasks); list.splice(+b.closest('[data-si]').dataset.si, 1);
      upd({ subtasks: list }, 'Remove subtask'); drawSubs();
    });
    el.querySelector('[data-ptoggle]').onclick = () => { setStatus(cur(), cur().status === 'done' ? 'todo' : 'done'); };
    el.querySelector('[data-pclose]').onclick = () => onClose('close');
    el.querySelector('[data-pmore]').onclick = (e) => UI.menu(e.currentTarget, UI.itemMenu('tasks', cur(), [{ label: 'Turn open subtasks into tasks', icon: 'tasks', run: () => { const x = cur(); const open = (x.subtasks || []).filter((s2) => !s2.done); if (!open.length) return UI.toast('No open subtasks'); K.db.batch('Subtasks to tasks', () => { open.forEach((s2) => { const nt = addTask({ title: s2.text, projectId: x.projectId, due: x.due || '', tags: (x.tags || []).slice(), priority: x.priority || 0 }); K.db.link('tasks:' + x.id, 'tasks:' + nt.id); }); K.db.update('tasks', x.id, { subtasks: (x.subtasks || []).filter((s2) => s2.done) }); }); UI.toast(open.length + ' tasks created and linked'); } }, { label: 'Add to calendar as event', icon: 'calendar', run: () => { const x = cur(); const ev = K.db.create('events', { title: x.title, date: x.due || U.today(), endDate: x.due || U.today(), allDay: true, start: '', end: '', repeat: 'none', color: U.colorList[2], notes: x.notes }, { label: 'Create event' }); K.db.link('tasks:' + x.id, 'events:' + ev.id); UI.toast('Event created and linked'); } }]));
    el.querySelector('.tp-body').appendChild(UI.linksPanel('tasks', t.id));
    return el;
  }

  K.register({
    key: 'tasks', title: 'Tasks', noun: 'Task', icon: 'tasks',
    create() {
      const qa = U.$('.view-tasks [data-quick]');
      if (qa) { qa.focus(); return; }
      location.hash = '#/tasks';
      setTimeout(() => { const q = U.$('.view-tasks [data-quick]'); if (q) q.focus(); }, 30);
    },
    render(view, r) {
      const projects = K.db.all('projects').sort((a, b) => a.title.localeCompare(b.title));
      const tags = Array.from(new Set(K.db.all('tasks').flatMap((t) => t.tags || []))).sort();
      if (r.q.get('project')) st.project = r.q.get('project');
      if (!st.mode) { st.mode = K.pref('tasksView'); st.showDone = K.pref('tasksShowCompleted') && st.showDone; }
      const el = U.h(`<div class="tasks-shell${K.pref('tasksStrikeDone') ? '' : ' nostrike'}">
        <div class="toolbar">
          <div class="seg sm"><button data-mode="list" class="${st.mode === 'list' ? 'on' : ''}">${K.icon('list')}List</button><button data-mode="board" class="${st.mode === 'board' ? 'on' : ''}">${K.icon('board')}Board</button></div>
          <select class="inp sm" data-fp style="width:auto;max-width:180px" title="Filter by project"><option value="">All projects</option><option value="_none"${st.project === '_none' ? ' selected' : ''}>No project</option>${projects.map((p) => '<option value="' + p.id + '"' + (st.project === p.id ? ' selected' : '') + '>' + esc(p.title) + '</option>').join('')}</select>
          <select class="inp sm" data-ft style="width:auto;max-width:150px" title="Filter by tag"><option value="">All tags</option>${tags.map((t) => '<option value="' + esc(t) + '"' + (st.tag === t ? ' selected' : '') + '>#' + esc(t) + '</option>').join('')}</select>
          <select class="inp sm" data-fprio style="width:auto" title="Filter by priority"><option value="">Any priority</option>${PRIO.slice().reverse().map((p2) => '<option value="' + p2.value + '"' + (st.prio === String(p2.value) ? ' selected' : '') + '>' + (p2.value ? p2.label : 'No priority') + '</option>').join('')}</select>
          <select class="inp sm" data-fsort style="width:auto" title="Sort">${[['smart', 'Smart order'], ['priority', 'Priority'], ['title', 'Title'], ['created', 'Newest']].map(([v, l]) => '<option value="' + v + '"' + (K.pref('tasksSort') === v ? ' selected' : '') + '>' + l + '</option>').join('')}</select>
          <button class="btn sm${st.focus ? ' primary' : ''}" data-focus title="Show only what is due today or overdue">${K.icon('target')}Today</button>
          <input class="inp sm" type="search" data-fq placeholder="Filter" value="${esc(st.q)}" style="width:140px" aria-label="Filter tasks">
          <span class="grow"></span>
          <span class="muted sm" data-count></span>
          <button class="icon-btn" data-more title="More">${K.icon('more')}</button>
        </div>
        <div class="quick-add"><input class="inp" data-quick placeholder="Add task — try: Call Ana tomorrow !high #work +project" aria-label="Quick add task"><button class="btn primary" data-qadd>${K.icon('plus')}Add</button></div>
        <div class="tasks-main"><div class="${st.mode === 'list' ? 'tasks-list' : 'board'}" data-main></div></div>
      </div>`);
      view.appendChild(el);
      const main = el.querySelector('[data-main]');
      const draw = () => {
        main.innerHTML = st.mode === 'list' ? listHtml(r.id) : boardHtml();
        const all = filtered();
        el.querySelector('[data-count]').textContent = all.filter((t) => t.status !== 'done').length + ' open · ' + all.filter((t) => t.status === 'done').length + ' done · ' + K.db.all('tasks').filter((t) => t.status === 'done' && t.completedAt && U.ymd(new Date(t.completedAt)) === U.today()).length + ' today';
      };
      draw();
      const task = r.id && K.db.get('tasks', r.id);
      if (task) el.querySelector('.tasks-main').appendChild(panel(task, (what) => { if (what === 'close') location.hash = '#/tasks'; else draw(); }));

      const q = el.querySelector('[data-quick]');
      const add = (status) => {
        if (!q.value.trim()) return q.focus();
        const f = K.pref('tasksQuickParse') ? K.parseQuickTask(q.value) : { title: q.value.trim(), tags: [], projectId: null };
        if (!f.due) delete f.due;
        if (!f.priority) delete f.priority;
        if (!f.projectId && st.project && st.project !== '_none') f.projectId = st.project;
        if (st.tag && !f.tags.includes(st.tag)) f.tags.push(st.tag);
        status = status || q.dataset.status;
        delete q.dataset.status;
        if (status) { f.status = status; if (status === 'done') f.completedAt = Date.now(); }
        q.value = '';
        addTask(f);
        setTimeout(() => { const qq = U.$('.view-tasks [data-quick]'); if (qq) qq.focus(); }, 0);
      };
      q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
      el.querySelector('[data-qadd]').onclick = () => add();
      el.querySelector('[data-fp]').onchange = (e) => { st.project = e.target.value; K.shell.render(); };
      el.querySelector('[data-ft]').onchange = (e) => { st.tag = e.target.value; K.shell.render(); };
      el.querySelector('[data-fprio]').onchange = (e) => { st.prio = e.target.value; K.shell.render(); };
      el.querySelector('[data-fsort]').onchange = (e) => { K.setPref ? K.setPref('tasksSort', e.target.value) : K.db.setSetting('pref:tasksSort', e.target.value); K.shell.render(); };
      el.querySelector('[data-focus]').onclick = () => { st.focus = !st.focus; K.shell.render(); };
      el.querySelector('[data-fq]').addEventListener('input', U.debounce((e) => { st.q = e.target.value; draw(); }, 150));
      el.addEventListener('click', (e) => {
        const m = e.target.closest('[data-mode]');
        if (m) { st.mode = m.dataset.mode; K.shell.render(); return; }
        if (e.target.closest('[data-showdone]')) { st.showDone = !st.showDone; draw(); return; }
        const tg = e.target.closest('[data-toggle]');
        if (tg) { e.stopPropagation(); const t = K.db.get('tasks', tg.dataset.toggle); setStatus(t, t.status === 'done' ? 'todo' : 'done'); return; }
        const ac = e.target.closest('[data-addcol]');
        if (ac) { q.focus(); q.dataset.status = ac.dataset.addcol; if (q.value.trim()) add(ac.dataset.addcol); return; }
        const row = e.target.closest('.task-row[data-id], .bcard[data-id]');
        if (row) location.hash = '#/tasks/' + row.dataset.id;
        if (e.target.closest('[data-more]')) UI.menu(e.target.closest('[data-more]'), [
          { label: 'Export tasks as Excel (.xlsx)', icon: 'download', run: () => K.exp.tableExport('Tasks', tableRows(), 'xlsx') },
          { label: 'Export tasks as PDF', icon: 'download', run: () => K.exp.tableExport('Tasks', tableRows(), 'pdf') },
          { label: 'Export tasks (CSV)', icon: 'download', run: exportCsv },
          { label: 'Move overdue tasks to today', icon: 'calendar', run: () => {
            const od = K.db.all('tasks').filter((t) => t.status !== 'done' && t.due && t.due < U.today());
            if (!od.length) return UI.toast('No overdue tasks');
            K.db.batch('Reschedule overdue', () => od.forEach((t) => K.db.update('tasks', t.id, { due: U.today() })));
            UI.toast('Moved ' + od.length + ' tasks to today', { action: { label: 'Undo', run: K.shell.undo } });
          } },
          { label: 'Copy shown tasks as Markdown', icon: 'copy', run: () => { const l = filtered().sort(sortTasks); K.copyText('- ' + '' + l.map((t) => '[' + (t.status === 'done' ? 'x' : ' ') + '] ' + t.title + (t.due ? ' (due ' + t.due + ')' : '') + (t.priority ? ' !' + ['', 'low', 'med', 'high'][t.priority] : '')).join('\n- ')); } },
          { label: 'Copy weekly report (done in 7 days)', icon: 'copy', run: () => { const since = Date.now() - 7 * 864e5; const l = K.db.all('tasks').filter((t) => t.status === 'done' && (t.completedAt || 0) >= since).sort((a, b) => a.completedAt - b.completedAt); const byP = {}; l.forEach((t) => { const p = (K.db.get('projects', t.projectId) || {}).title || 'Other'; (byP[p] = byP[p] || []).push(t); }); K.copyText('Done in the last 7 days (' + l.length + ')\n' + Object.entries(byP).map(([p, ts]) => '\n' + p + '\n' + ts.map((t) => '- ' + t.title).join('\n')).join('\n')); } },
          { label: 'Set work-in-progress limit…', icon: 'board', run: async () => { const v = await UI.form({ title: 'In-progress limit', ok: 'Save', fields: [{ name: 'w', label: 'Max tasks in progress', type: 'number', value: wip() }] }); if (v && v.w > 0) { K.db.setSetting('tasksWip', Math.round(v.w)); K.shell.render(); } } },
          { label: 'Import tasks (CSV)', icon: 'upload', run: importCsv },
          { label: 'Delete all completed tasks', icon: 'trash', danger: true, run: async () => {
            const done = K.db.all('tasks').filter((t) => t.status === 'done');
            if (!done.length) return UI.toast('No completed tasks');
            if (!(await UI.confirm('Delete ' + done.length + ' completed tasks?', { ok: 'Delete', danger: true }))) return;
            K.db.batch('Delete completed', () => done.forEach((t) => K.db.remove('tasks', t.id)));
            UI.toast('Deleted ' + done.length + ' tasks', { action: { label: 'Undo', run: K.shell.undo } });
          } }
        ]);
      });
      // board drag and drop
      let dragId = null;
      main.addEventListener('dragstart', (e) => { const c = e.target.closest('.bcard'); if (!c) return; dragId = c.dataset.id; c.classList.add('dragging'); e.dataTransfer.setData('text/plain', dragId); e.dataTransfer.effectAllowed = 'move'; });
      main.addEventListener('dragend', (e) => { const c = e.target.closest('.bcard'); if (c) c.classList.remove('dragging'); U.$$('.bcol.over', main).forEach((x) => x.classList.remove('over')); });
      main.addEventListener('dragover', (e) => { const col = e.target.closest('.bcol'); if (!col || !dragId) return; e.preventDefault(); U.$$('.bcol', main).forEach((x) => x.classList.toggle('over', x === col)); });
      main.addEventListener('drop', (e) => {
        const col = e.target.closest('.bcol'); if (!col || !dragId) return;
        e.preventDefault();
        const t = K.db.get('tasks', dragId); dragId = null;
        if (t && t.status !== col.dataset.status) setStatus(t, col.dataset.status);
      });
    },
    onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'n') { const q = U.$('.view-tasks [data-quick]'); if (q) { e.preventDefault(); q.focus(); } return; }
      // j / k move through visible tasks, x completes the selected one, Escape closes the panel
      const rows = U.$$('.view-tasks .task-row[data-id], .view-tasks .bcard[data-id]');
      const cur = K.shell.route.id;
      const i = rows.findIndex((x) => x.dataset.id === cur);
      if (e.key === 'j' || e.key === 'k') { e.preventDefault(); const n = rows[U.clamp(i + (e.key === 'j' ? 1 : -1), 0, rows.length - 1)]; if (n) location.hash = '#/tasks/' + n.dataset.id; }
      else if (e.key === 'x' && cur) { const t = K.db.get('tasks', cur); if (t) { e.preventDefault(); setStatus(t, t.status === 'done' ? 'todo' : 'done'); } }
      else if (e.key === 'Escape' && cur) location.hash = '#/tasks';
      else if (cur && /^(Delete|Backspace)$/.test(e.key) && !/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) { const t = K.db.get('tasks', cur); if (t) { e.preventDefault(); const nx = rows[i + 1] || rows[i - 1]; K.db.remove('tasks', cur); location.hash = nx ? '#/tasks/' + nx.dataset.id : '#/tasks'; UI.toast('Deleted “' + t.title + '”', { action: { label: 'Undo', run: K.shell.undo } }); } }
      else if (cur && e.key === 'd') { const t = K.db.get('tasks', cur); if (t) { e.preventDefault(); const c = K.db.duplicate ? K.db.duplicate('tasks', cur) : null; if (c) { location.hash = '#/tasks/' + c.id; UI.toast('Duplicated'); } } }
      else if (cur && /^[0-3]$/.test(e.key)) { const t = K.db.get('tasks', cur); if (t) { e.preventDefault(); K.db.update('tasks', cur, { priority: +e.key }, { label: 'Priority' }); } }
      else if (cur && (e.key === 't' || e.key === 'm' || e.key === 'w')) { const t = K.db.get('tasks', cur); if (t) { e.preventDefault(); K.db.update('tasks', cur, { due: U.ymd(U.addDays(new Date(), e.key === 't' ? 0 : e.key === 'm' ? 1 : 7)) }, { label: 'Reschedule' }); } }
    },
    commands: [
      { title: 'Export tasks as Excel (.xlsx)', icon: 'download', run: () => K.exp.tableExport('Tasks', tableRows(), 'xlsx') },
      { title: 'Export tasks as PDF', icon: 'download', run: () => K.exp.tableExport('Tasks', tableRows(), 'pdf') }
    ]
  });

  const tableRows = () => [['Title', 'Status', 'Priority', 'Due', 'Project', 'Tags', 'Repeat', 'Notes']].concat(K.db.all('tasks').sort(sortTasks).map((t) => [t.title, (STATUS.find((x) => x.value === t.status) || {}).label || t.status, ['', 'Low', 'Medium', 'High'][t.priority || 0], t.due || '', (K.db.get('projects', t.projectId) || {}).title || '', (t.tags || []).join(', '), t.repeat && t.repeat !== 'none' ? t.repeat : '', t.notes || '']));
  const exportCsv = () => {
    const rows = [['Title', 'Status', 'Priority', 'Due', 'Project', 'Tags', 'Notes', 'Subtasks', 'Created', 'Completed']];
    K.db.all('tasks').sort(sortTasks).forEach((t) => rows.push([t.title, t.status, t.priority || 0, t.due || '', (K.db.get('projects', t.projectId) || {}).title || '', (t.tags || []).join(' '), t.notes || '', (t.subtasks || []).map((s) => (s.done ? '[x] ' : '[ ] ') + s.text).join(' | '), new Date(t.created).toISOString(), t.completedAt ? new Date(t.completedAt).toISOString() : '']));
    U.download('tasks.csv', '﻿' + U.csvStringify(rows), 'text/csv');
  };
  const importCsv = async () => {
    const [f] = await U.pickFiles('.csv,text/csv');
    if (!f) return;
    const rows = U.csvParse(await U.readFile(f));
    const head = (rows.shift() || []).map((h) => h.trim().toLowerCase());
    const col = (n) => head.indexOf(n);
    let n = 0;
    K.db.batch('Import tasks', () => rows.forEach((r) => {
      const title = r[col('title')] || r[0];
      if (!title) return;
      const pname = col('project') >= 0 ? r[col('project')] : '';
      const p = pname ? K.db.all('projects').find((x) => x.title === pname) : null;
      const status = ['todo', 'doing', 'done'].includes(r[col('status')]) ? r[col('status')] : 'todo';
      addTask({ title, status, priority: U.clamp(+r[col('priority')] || 0, 0, 3), due: /^\d{4}-\d{2}-\d{2}$/.test(r[col('due')] || '') ? r[col('due')] : '', projectId: p ? p.id : null, tags: UI.parseTags(r[col('tags')] || ''), notes: r[col('notes')] || '', completedAt: status === 'done' ? Date.now() : null });
      n++;
    }));
    UI.toast('Imported ' + n + ' tasks');
  };
  K.apps.tasks.addTask = addTask;
  K.apps.tasks.setStatus = setStatus;
})();

/* Projects: status, schedule, progress from linked tasks, milestones, timeline, linked items. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc;

  K.type('projects', { label: 'Project', icon: 'projects', app: 'projects', title: (p) => p.title, text: (p) => (p.description || '') + ' ' + (p.milestones || []).map((m) => m.title).join(' ') });
  const STATUS = [{ value: 'planning', label: 'Planning' }, { value: 'active', label: 'Active' }, { value: 'hold', label: 'On hold' }, { value: 'done', label: 'Completed' }];

  K.projectProgress = (pid) => {
    const ts = K.db.all('tasks').filter((t) => t.projectId === pid);
    const done = ts.filter((t) => t.status === 'done').length;
    return { total: ts.length, done, pct: ts.length ? Math.round((done / ts.length) * 100) : 0 };
  };

  const st = { status: '', sort: 'due' };
  const PRIO = [{ value: '', label: 'None' }, { value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }];
  K.projectBudget = (p) => { const b = +p.budget || 0, sp = +p.spent || 0; if (!b) return null; return { budget: b, spent: sp, left: b - sp, pct: Math.round((sp / b) * 100), over: sp > b }; };
  const overdueOf = (pid) => K.db.all('tasks').filter((t) => t.projectId === pid && t.status !== 'done' && t.due && t.due < U.today());
  const money = (v) => (K.rec ? K.rec.money(v) : String(v));
  const nextMs = (p) => (p.milestones || []).filter((m) => !m.done && m.date).sort((a, b) => a.date.localeCompare(b.date))[0];
  const estLeft = (pid) => K.db.all('tasks').filter((t) => t.projectId === pid && t.status !== 'done').reduce((a, t) => a + (+t.estimate || 0), 0);
  const doneWeek = (pid) => K.db.all('tasks').filter((t) => t.projectId === pid && t.status === 'done' && (t.completedAt || 0) > Date.now() - 7 * 864e5).length;
  const TEMPLATES = {
    'Website launch': { days: 42, milestones: [['Design approved', 10], ['Content complete', 24], ['Launch', 42]], tasks: [['Write sitemap', 3], ['Wireframes', 7], ['Visual design', 10], ['Write copy', 20], ['Build pages', 30], ['QA on phones', 38], ['Go live', 42]] },
    'Event': { days: 60, milestones: [['Venue booked', 14], ['Invites sent', 30], ['Event day', 60]], tasks: [['Set budget', 3], ['Shortlist venues', 10], ['Book venue', 14], ['Guest list', 20], ['Send invites', 30], ['Catering', 40], ['Run of show', 55]] },
    'Product release': { days: 56, milestones: [['Spec signed off', 7], ['Beta', 35], ['Release', 56]], tasks: [['Write spec', 5], ['Build MVP', 28], ['Internal test', 32], ['Beta feedback', 45], ['Release notes', 52], ['Announce', 56]] }
  };
  const fromTemplate = async () => {
    const v = await UI.form({ title: 'New project from template', ok: 'Create', fields: [{ name: 't', label: 'Template', type: 'select', options: Object.keys(TEMPLATES) }, { name: 'start', label: 'Start date', type: 'date', value: U.today() }] });
    if (!v) return; const T = TEMPLATES[v.t]; const a = v.start || U.today(); const at = (n) => U.ymd(U.addDays(U.parseYmd(a), n)); let np;
    K.db.batch('Project from template', () => { np = K.db.create('projects', { title: v.t, description: '', status: 'planning', start: a, due: at(T.days), color: U.colorList[Object.keys(TEMPLATES).indexOf(v.t) % U.colorList.length], milestones: T.milestones.map(([t, n]) => ({ id: U.uid(), title: t, date: at(n), done: false })) }); T.tasks.forEach(([t, n]) => K.apps.tasks.addTask({ title: t, due: at(n), projectId: np.id })); });
    location.hash = '#/projects/' + np.id;
  };
  const shiftDates = async (id) => {
    const v = await UI.form({ title: 'Shift project dates', ok: 'Shift', fields: [{ name: 'n', label: 'Days (negative moves earlier)', type: 'number', value: 7 }, { name: 'tasks', label: 'Also move open task due dates', type: 'checkbox', value: true }] });
    if (!v || !v.n) return; const sh = (d) => (d ? U.ymd(U.addDays(U.parseYmd(d), v.n)) : d); const x = K.db.get('projects', id);
    K.db.batch('Shift project dates', () => { K.db.update('projects', id, { start: sh(x.start), due: sh(x.due), milestones: (x.milestones || []).map((m) => Object.assign({}, m, { date: m.done ? m.date : sh(m.date) })) }); if (v.tasks) K.db.all('tasks').filter((t) => t.projectId === id && t.status !== 'done' && t.due).forEach((t) => K.db.update('tasks', t.id, { due: sh(t.due) })); });
    UI.toast('Dates moved ' + v.n + ' days');
  };
  const statusReport = (id) => { const x = K.db.get('projects', id), pr = K.projectProgress(id), nm = nextMs(x); const ups = (x.updates || []).slice(-1)[0]; return x.title + ' status (' + U.today() + ')\n' + K.projectHealth(x).label + ' · ' + pr.pct + '% done (' + pr.done + '/' + pr.total + ' tasks)' + (x.owner ? ' · owner ' + x.owner : '') + '\nDone in the last 7 days: ' + doneWeek(id) + (nm ? '\nNext milestone: ' + nm.title + ' (' + nm.date + ')' : '') + (+x.budget ? '\nBudget: ' + money(+x.spent || 0) + ' of ' + money(x.budget) : '') + (ups ? '\nLatest update: ' + ups.text : ''); };
  /* Health compares share of work done with share of time elapsed */
  K.projectHealth = (p) => {
    const pr = K.projectProgress(p.id);
    if (p.status === 'done') return { label: 'Completed', cls: 'ok' };
    if (!p.start || !p.due) return { label: 'No schedule', cls: '' };
    const a = U.parseYmd(p.start), b = U.parseYmd(p.due), now = U.parseYmd(U.today());
    const left = Math.round((b - now) / 86400000);
    if (left < 0) return { label: 'Overdue by ' + -left + 'd', cls: 'bad', left };
    const elapsed = U.clamp((now - a) / Math.max(1, b - a), 0, 1);
    const done = pr.total ? pr.done / pr.total : 0;
    if (pr.total && done + 0.15 < elapsed) return { label: 'At risk · ' + left + 'd left', cls: 'warn', left };
    return { label: 'On track · ' + left + 'd left', cls: 'ok', left };
  };
  const summaryMd = (id) => {
    const x = K.db.get('projects', id), pr = K.projectProgress(id);
    return '# ' + x.title + '\n\n**Status:** ' + (STATUS.find((s2) => s2.value === x.status) || {}).label + ' · ' + pr.pct + '% complete (' + pr.done + ' of ' + pr.total + ' tasks) · ' + K.projectHealth(x).label + '\n\n**Dates:** ' + (x.start || '?') + ' to ' + (x.due || '?') + '\n\n' + (x.description || '') + '\n\n## Milestones\n\n' + ((x.milestones || []).map((m) => '- [' + (m.done ? 'x' : ' ') + '] ' + m.title + (m.date ? ' (' + m.date + ')' : '')).join('\n') || 'None') + '\n\n## Tasks\n\n' + (K.db.all('tasks').filter((t) => t.projectId === id).map((t) => '- [' + (t.status === 'done' ? 'x' : ' ') + '] ' + t.title + (t.due ? ' (due ' + t.due + ')' : '')).join('\n') || 'None') + '\n';
  };
  const duplicateWithTasks = (id) => {
    const x = K.db.get('projects', id);
    let np;
    K.db.batch('Duplicate project', () => {
      np = K.db.create('projects', Object.assign(U.clone(x), { id: undefined, title: x.title + ' (copy)', pinned: false, status: 'planning', milestones: (x.milestones || []).map((m) => Object.assign({}, m, { id: U.uid(), done: false })) }));
      K.db.all('tasks').filter((t) => t.projectId === id).forEach((t) => K.apps.tasks.addTask({ title: t.title, priority: t.priority, due: t.due, projectId: np.id, notes: t.notes, tags: (t.tags || []).slice(), subtasks: (t.subtasks || []).map((q) => ({ id: U.uid(), text: q.text, done: false })) }));
    });
    location.hash = '#/projects/' + np.id;
  };

  const exportAllCsv = () => {
    const rows = [['Title', 'Status', 'Start', 'Due', 'Owner', 'Priority', 'Budget', 'Spent', 'Tasks done', 'Tasks total', 'Health']].concat(K.db.all('projects').sort((a, b) => (a.title || '').localeCompare(b.title || '')).map((p) => { const pr = K.projectProgress(p.id); return [p.title, p.status, p.start || '', p.due || '', p.owner || '', p.priority || '', p.budget || '', p.spent || '', pr.done, pr.total, K.projectHealth(p).label]; }));
    U.download('projects.csv', '\ufeff' + U.csvStringify(rows), 'text/csv');
  };
  const create = () => {
    const p = K.db.create('projects', { title: 'New project', description: '', status: K.pref('projDefaultStatus'), start: U.today(), due: U.ymd(U.addDays(new Date(), 30)), color: U.colorList[0], milestones: [] }, { label: 'New project' });
    location.hash = '#/projects/' + p.id;
    setTimeout(() => { const t = U.$('.view-projects .title-inp'); if (t) { t.focus(); t.select(); } }, 30);
    return p;
  };

  function timeline(p, tasks) {
    const pts = [p.start, p.due].concat(tasks.map((t) => t.due), (p.milestones || []).map((m) => m.date)).filter(Boolean).sort();
    if (pts.length < 1) return '<div class="muted sm">Set project dates, task due dates or milestones to see a timeline.</div>';
    let a = U.parseYmd(pts[0]), b = U.parseYmd(pts[pts.length - 1]);
    if (b - a < 7 * 86400000) b = U.addDays(a, 7);
    const span = b - a;
    const x = (d) => ((U.parseYmd(d) - a) / span) * 100;
    const ticks = [];
    const step = Math.max(1, Math.ceil(span / 86400000 / 8));
    for (let d = new Date(a); d <= b; d = U.addDays(d, step)) ticks.push(new Date(d));
    let h = '<div class="timeline"><div style="position:relative;min-width:500px"><div class="tl-axis">' + ticks.map((d) => '<span style="left:' + x(U.ymd(d)) + '%">' + d.getDate() + ' ' + U.MONTHS[d.getMonth()].slice(0, 3) + '</span>').join('') + '</div>';
    const today = U.today();
    if (today >= U.ymd(a) && today <= U.ymd(b)) h += '<div class="tl-today" style="left:' + x(today) + '%" title="Today"></div>';
    if (p.start && p.due) h += '<div class="tl-row"><div class="tl-bar" style="left:' + x(p.start) + '%;width:' + Math.max(1, x(p.due) - x(p.start)) + '%;background:' + esc(p.color || 'var(--accent)') + '">' + esc(p.title) + '</div></div>';
    (p.milestones || []).filter((m) => m.date).sort((m1, m2) => (m1.date < m2.date ? -1 : 1)).forEach((m) => { h += '<div class="tl-row"><div class="tl-ms" style="left:' + x(m.date) + '%' + (m.done ? ';background:var(--ok)' : '') + '"></div><div class="tl-lbl" style="left:calc(' + x(m.date) + '% + 10px)">◆ ' + esc(m.title) + '</div></div>'; });
    tasks.filter((t) => t.due).sort((t1, t2) => (t1.due < t2.due ? -1 : 1)).slice(0, 30).forEach((t) => {
      const s = U.ymd(new Date(Math.min(U.parseYmd(t.due), Math.max(+a, t.created))));
      h += '<div class="tl-row"><a class="tl-bar" href="#/tasks/' + t.id + '" style="left:' + x(s) + '%;width:' + Math.max(1.2, x(t.due) - x(s)) + '%;' + (t.status === 'done' ? 'background:var(--ok)' : '') + '" title="' + esc(t.title + ' · due ' + t.due) + '">' + esc(t.title) + '</a></div>';
    });
    return h + '</div></div>';
  }

  function detail(det, p0, ctx) {
    const id = p0.id;
    const P = () => K.db.get('projects', id);
    const p = P();
    const tasks = K.db.all('tasks').filter((t) => t.projectId === id && (K.pref('projShowDone') || t.status !== 'done')).sort((a, b) => (a.status === 'done') - (b.status === 'done') || (a.due || '9999').localeCompare(b.due || '9999'));
    const prog = K.projectProgress(id);
    const late = p.due && p.due < U.today() && p.status !== 'done';
    const el = U.h(`<div class="detail-scroll">
      <div class="toolbar">
        <span class="dot" style="background:${esc(p.color)};width:12px;height:12px"></span>
        <input class="title-inp" value="${esc(p.title)}" aria-label="Project name">
        <select class="inp sm" data-k="status" style="width:auto">${STATUS.map((s) => '<option value="' + s.value + '"' + (p.status === s.value ? ' selected' : '') + '>' + s.label + '</option>').join('')}</select>
        <button class="icon-btn" data-more title="More">${K.icon('more')}</button>
      </div>
      <div class="proj-grid">
        <div class="card"><div class="card-head"><h3>Overview</h3></div><div class="card-body">
          <div style="display:flex;justify-content:space-between;margin-bottom:6px;gap:8px;flex-wrap:wrap"><b>${prog.pct}% complete</b><span class="health ${K.projectHealth(p).cls}">${esc(K.projectHealth(p).label)}</span><span class="muted sm">${prog.done} of ${prog.total} tasks</span></div>
          <div class="progress" style="margin-bottom:8px"><i style="width:${prog.pct}%;background:${esc(p.color)}"></i></div>
          <div class="muted sm" data-budget style="margin-bottom:8px"></div>
          <div class="muted sm proj-stats" style="margin-bottom:12px;display:flex;gap:12px;flex-wrap:wrap"><span>✓ ${doneWeek(id)} done in 7 days</span>${overdueOf(id).length ? '<span style="color:var(--danger)">' + overdueOf(id).length + ' overdue</span>' : ''}${estLeft(id) ? '<span>⏱ ' + (Math.round(estLeft(id) / 6) / 10) + ' h of work left</span>' : ''}${nextMs(p) ? '<span>★ Next: ' + esc(nextMs(p).title) + ' ' + esc(U.relDay(nextMs(p).date)) + '</span>' : ''}${+p.budget ? '<span class="' + ((+p.spent || 0) > +p.budget ? 'late' : '') + '">' + money(+p.spent || 0) + ' of ' + money(p.budget) + ' budget (' + Math.round(((+p.spent || 0) / +p.budget) * 100) + '%)</span>' : ''}</div>
          <div class="form-grid">
            ${UI.fieldHtml({ name: 'start', label: 'Start', type: 'date', value: p.start })}
            ${UI.fieldHtml({ name: 'due', label: 'Due' + (late ? ' (overdue)' : ''), type: 'date', value: p.due })}
            ${UI.fieldHtml({ name: 'owner', label: 'Owner', value: p.owner || '' })}
            ${UI.fieldHtml({ name: 'priority', label: 'Priority', type: 'select', options: PRIO, value: p.priority || '' })}
            ${UI.fieldHtml({ name: 'budget', label: 'Budget', type: 'number', value: p.budget || '', step: 'any' })}
            ${UI.fieldHtml({ name: 'spent', label: 'Spent so far', type: 'number', value: p.spent || '', step: 'any' })}
            <label class="field full"><span>Description</span><textarea class="inp" name="description" rows="4" placeholder="Goals, scope, [[links]]">${esc(p.description)}</textarea></label>
            ${UI.fieldHtml({ name: 'color', label: 'Color', type: 'color', value: p.color, full: true })}
          </div>
        </div></div>
        <div class="card"><div class="card-head"><h3>Tasks</h3><a class="btn sm" href="#/tasks?project=${id}">Open in Tasks</a></div><div class="card-body">
          <div style="display:flex;gap:6px;margin-bottom:10px"><input class="inp sm" data-qt placeholder="Add task to project (Enter)"></div>
          <div data-tl>${tasks.length ? tasks.slice(0, 50).map((t) => K.taskRowHtml(t)).join('') : '<div class="muted sm">No tasks yet</div>'}</div>
        </div></div>
        <div class="card"><div class="card-head"><h3>Milestones</h3></div><div class="card-body">
          <div data-ms></div>
          <div style="display:flex;gap:6px;margin-top:10px"><input class="inp sm" data-mst placeholder="Milestone"><input class="inp sm" type="date" data-msd style="width:150px"><button class="btn sm" data-msadd>${K.icon('plus')}</button></div>
        </div></div>
        <div class="card"><div class="card-head"><h3>Upcoming</h3></div><div class="card-body" data-up></div></div>
        <div class="card span2"><div class="card-head"><h3>Status updates</h3></div><div class="card-body"><div style="display:flex;gap:6px;margin-bottom:10px"><input class="inp sm" data-upd placeholder="What changed this week? (Enter to post)"><button class="btn sm" data-updpost>Post</button></div><div class="row-list" data-updlist>${(p.updates || []).slice().reverse().slice(0, 10).map((u) => '<div class="r"><em>' + esc(u.date) + '</em><span class="t" style="white-space:normal">' + esc(u.text) + '</span></div>').join('') || '<div class="muted sm">No updates yet</div>'}</div></div></div>
        <div class="card span2"><div class="card-head"><h3>Timeline</h3></div><div class="card-body">${timeline(p, tasks)}</div></div>
      </div>
    </div>`);
    det.appendChild(el);
    el.querySelector('.proj-grid').appendChild(Object.assign(UI.linksPanel('projects', id), { className: 'links-panel card span2' }));
    UI.bindSwatches(el);
    const upd = (patch, label, silent = false, coalesce) => K.db.update('projects', id, patch, { label, silent, coalesce });
    const drawBudget = () => { const b = K.projectBudget(P()), box = el.querySelector('[data-budget]'); if (!b) { box.textContent = ''; return; } box.innerHTML = '<span style="' + (b.over ? 'color:var(--danger);font-weight:600' : b.pct >= 85 ? 'color:var(--warn,#b45309);font-weight:600' : '') + '">' + (b.over ? 'Over budget by ' + money(-b.left) : money(b.left) + ' left') + '</span> · ' + b.pct + '% of ' + money(b.budget) + ' spent'; };
    drawBudget();
    const title = el.querySelector('.title-inp');
    title.addEventListener('input', U.debounce(() => { upd({ title: title.value }, 'Rename', true, 'title'); ctx.refreshList(); }, 300));
    el.querySelector('[data-k=status]').onchange = async (e) => {
      const v = e.target.value;
      const open = K.db.all('tasks').filter((t) => t.projectId === id && t.status !== 'done');
      if (v === 'done' && open.length && (await UI.confirm('Also complete the ' + open.length + ' open task' + (open.length === 1 ? '' : 's') + '?', { title: 'Complete project', ok: 'Complete tasks' }))) {
        K.db.batch('Complete project', () => { upd({ status: v }, 'Project status', true); open.forEach((t) => K.db.update('tasks', t.id, { status: 'done', completedAt: Date.now() }, { silent: true })); });
        K.shell.render();
        return;
      }
      upd({ status: v }, 'Project status', true); ctx.refreshList();
    };
    const dateOrder = () => { const x = P(); if (x.start && x.due && x.due < x.start) UI.toast('Due date is before the start date', { error: true }); };
    el.querySelector('[name=start]').onchange = (e) => { upd({ start: e.target.value }, 'Start date'); dateOrder(); };
    el.querySelector('[name=due]').onchange = (e) => { upd({ due: e.target.value }, 'Due date'); dateOrder(); };
    el.querySelector('[name=owner]').onchange = (e) => upd({ owner: e.target.value }, 'Owner');
    el.querySelector('[name=priority]').onchange = (e) => upd({ priority: e.target.value }, 'Priority');
    el.querySelector('[name=budget]').onchange = (e) => { upd({ budget: e.target.value === '' ? '' : +e.target.value }, 'Budget'); drawBudget(); }
    el.querySelector('[name=spent]').onchange = (e) => { upd({ spent: e.target.value === '' ? '' : +e.target.value }, 'Spent'); drawBudget(); }
    const postUpd = () => { const i = el.querySelector('[data-upd]'); if (!i.value.trim()) return i.focus(); upd({ updates: (P().updates || []).concat({ date: U.today(), text: i.value.trim() }) }, 'Status update'); };
    el.querySelector('[data-updpost]').onclick = postUpd;
    el.querySelector('[data-upd]').addEventListener('keydown', (e) => { if (e.key === 'Enter') postUpd(); });
    el.querySelector('[name=color]').onchange = (e) => upd({ color: e.target.value }, 'Color');
    el.querySelector('[name=description]').addEventListener('input', U.debounce((e) => upd({ description: e.target.value }, 'Edit description', true, 'desc'), 400));
    el.querySelector('[data-qt]').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || !e.target.value.trim()) return;
      const f = K.parseQuickTask(e.target.value);
      f.projectId = id;
      K.apps.tasks.addTask(f);
      setTimeout(() => { const q = U.$('.view-projects [data-qt]'); if (q) q.focus(); }, 0);
    });
    el.querySelector('[data-tl]').addEventListener('click', (e) => {
      const tg = e.target.closest('[data-toggle]');
      if (tg) { const t = K.db.get('tasks', tg.dataset.toggle); K.apps.tasks.setStatus(t, t.status === 'done' ? 'todo' : 'done'); return; }
      const row = e.target.closest('.task-row');
      if (row) location.hash = '#/tasks/' + row.dataset.id;
    });
    const ms = el.querySelector('[data-ms]');
    const drawMs = () => {
      const list = (P().milestones || []).slice().sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
      ms.innerHTML = list.length ? list.map((m) => '<div class="ms-row' + (m.done ? ' done' : '') + '" data-mid="' + m.id + '"><button class="cbx' + (m.done ? ' on' : '') + '" data-mdone>' + (m.done ? K.icon('check') : '') + '</button><span class="t">' + esc(m.title) + '</span><span class="muted sm">' + (m.date ? U.fmtDay(m.date) : '') + '</span><button class="icon-btn sm" data-mdel title="Remove">' + K.icon('close') + '</button></div>').join('') : '<div class="muted sm">No milestones</div>';
    };
    drawMs();
    const addMs = () => {
      const t = el.querySelector('[data-mst]'), d = el.querySelector('[data-msd]');
      if (!t.value.trim()) return t.focus();
      upd({ milestones: (P().milestones || []).concat([{ id: U.uid(), title: t.value.trim(), date: d.value, done: false }]) }, 'Add milestone');
    };
    el.querySelector('[data-msadd]').onclick = addMs;
    el.querySelector('[data-mst]').addEventListener('keydown', (e) => { if (e.key === 'Enter') addMs(); });
    ms.addEventListener('click', (e) => {
      const row = e.target.closest('[data-mid]'); if (!row) return;
      const list = U.clone(P().milestones);
      const i = list.findIndex((m) => m.id === row.dataset.mid);
      if (e.target.closest('[data-mdone]')) { list[i].done = !list[i].done; upd({ milestones: list }, 'Milestone'); }
      if (e.target.closest('[data-mdel]')) { list.splice(i, 1); upd({ milestones: list }, 'Remove milestone'); }
    });
    // upcoming: linked events + due tasks
    const linkedEvents = K.db.linksOf('projects:' + id).filter((r) => r.startsWith('events:')).map((r) => K.db.resolve(r)).filter((e) => e && (e.endDate || e.date) >= U.today()).sort((a, b) => a.date.localeCompare(b.date));
    const dueSoon = tasks.filter((t) => t.status !== 'done' && t.due).slice(0, 6);
    const msSoon = (p.milestones || []).filter((m) => !m.done && m.date).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
    el.querySelector('[data-up]').innerHTML = (linkedEvents.length + dueSoon.length + msSoon.length) ? '<div class="row-list">' +
      msSoon.map((m) => '<div class="r">' + K.icon('star') + '<span class="t">' + esc(m.title) + '</span><em>' + U.relDay(m.date) + '</em></div>').join('') +
      linkedEvents.map((e) => '<a href="#/calendar/' + e.id + '">' + K.icon('calendar') + '<span class="t">' + esc(e.title) + '</span><em>' + U.relDay(e.date) + (e.start ? ' ' + e.start : '') + '</em></a>').join('') +
      dueSoon.map((t) => '<a href="#/tasks/' + t.id + '">' + K.icon('tasks') + '<span class="t">' + esc(t.title) + '</span><em' + (t.due < U.today() ? ' style="color:var(--danger)"' : '') + '>' + U.relDay(t.due) + '</em></a>').join('') + '</div>' : '<div class="muted sm">Nothing upcoming. Link events to this project or set task due dates.</div>';
    el.querySelector('[data-more]').onclick = (e) => UI.menu(e.currentTarget, UI.itemMenu('projects', P(), [
      { label: 'Schedule meeting for project', icon: 'calendar', run: async () => { const before = new Set(K.db.all('events').map((x) => x.id)); await K.apps.calendar.newEvent(U.today(), 10); const ne = K.db.all('events').find((x) => !before.has(x.id)); if (ne) { K.db.link('projects:' + id, 'events:' + ne.id); UI.toast('Event linked to project'); } } },
      { label: 'Duplicate with tasks', icon: 'copy', run: () => duplicateWithTasks(id) },
      { label: 'Shift all dates…', icon: 'calendar', run: () => shiftDates(id) },
      { label: 'Move overdue tasks to today', icon: 'calendar', run: () => { const od = overdueOf(id); if (!od.length) return UI.toast('No overdue tasks'); K.db.batch('Reschedule overdue', () => od.forEach((t) => K.db.update('tasks', t.id, { due: U.today() }))); UI.toast('Moved ' + od.length + ' task' + (od.length === 1 ? '' : 's') + ' to today', { action: { label: 'Undo', run: K.shell.undo } }); } },
      { label: 'Mark all milestones done', icon: 'check', run: () => { const x = P(); if (!(x.milestones || []).some((m) => !m.done)) return UI.toast('All milestones are already done'); upd({ milestones: x.milestones.map((m) => Object.assign({}, m, { done: true })) }, 'Complete milestones'); } },
      { label: 'Remove the latest status update', icon: 'trash', run: () => { const x = P(); if (!(x.updates || []).length) return UI.toast('No status updates'); upd({ updates: x.updates.slice(0, -1) }, 'Remove update'); UI.toast('Removed', { action: { label: 'Undo', run: K.shell.undo } }); } },
      { label: 'Copy tasks as Markdown checklist', icon: 'copy', run: () => { const l = K.db.all('tasks').filter((t) => t.projectId === id).sort((a, b) => (a.status === 'done') - (b.status === 'done') || (a.due || '9999').localeCompare(b.due || '9999')); if (!l.length) return UI.toast('No tasks'); K.copyText(l.map((t) => '- [' + (t.status === 'done' ? 'x' : ' ') + '] ' + t.title + (t.due ? ' (due ' + t.due + ')' : '')).join('\n')); } },
      { label: 'Copy status report', icon: 'copy', run: () => K.copyText(statusReport(id)) },
      { label: 'Export summary as Word (.docx)', icon: 'download', run: () => K.exp.mdExport(P().title, summaryMd(id), 'docx') },
      { label: 'Export summary as PDF', icon: 'download', run: () => K.exp.mdExport(P().title, summaryMd(id), 'pdf') },
      { label: 'Export project summary (Markdown)', icon: 'download', run: () => {
        const x = P(), pr = K.projectProgress(id);
        const md = '# ' + x.title + '\n\nStatus: ' + (STATUS.find((s) => s.value === x.status) || {}).label + ' · ' + pr.pct + '% (' + pr.done + '/' + pr.total + ')\nDates: ' + (x.start || '?') + ' → ' + (x.due || '?') + '\n\n' + (x.description || '') + '\n\n## Milestones\n\n' + (x.milestones || []).map((m) => '- [' + (m.done ? 'x' : ' ') + '] ' + m.title + (m.date ? ' (' + m.date + ')' : '')).join('\n') + '\n\n## Tasks\n\n' + K.db.all('tasks').filter((t) => t.projectId === id).map((t) => '- [' + (t.status === 'done' ? 'x' : ' ') + '] ' + t.title + (t.due ? ' — due ' + t.due : '')).join('\n') + '\n';
        U.download(U.safeName(x.title) + '.md', md, 'text/markdown');
      } }
    ]));
  }

  K.register({
    key: 'projects', title: 'Projects', noun: 'Project', icon: 'projects', create,
    docTitle: (id) => { const x = K.db.get('projects', id); return x ? x.title || 'Untitled' : ''; },
    commands: [
      { title: 'Export all projects (CSV)', icon: 'download', run: exportAllCsv },
      { title: 'New project from template', icon: 'projects', run: () => { K.shell.go('projects'); setTimeout(fromTemplate, 0); } },
      { title: 'Export project summary as Word (.docx)', icon: 'download', when: () => K.shell.route.app === 'projects' && K.db.get('projects', K.shell.route.id), run: () => K.exp.mdExport(K.db.get('projects', K.shell.route.id).title, summaryMd(K.shell.route.id), 'docx') },
      { title: 'Export project summary as PDF', icon: 'download', when: () => K.shell.route.app === 'projects' && K.db.get('projects', K.shell.route.id), run: () => K.exp.mdExport(K.db.get('projects', K.shell.route.id).title, summaryMd(K.shell.route.id), 'pdf') }
    ],
    render(view, r) {
      UI.listDetail(view, {
        app: 'projects', col: 'projects', id: r.id, empty: 'No projects',
        items: () => K.db.all('projects').filter((p) => !st.status || p.status === st.status).sort((a, b) => (a.status === 'done') - (b.status === 'done') || (st.sort === 'title' ? (a.title || '').localeCompare(b.title || '') : st.sort === 'progress' ? K.projectProgress(b.id).pct - K.projectProgress(a.id).pct : st.sort === 'priority' ? ['high', 'medium', 'low', ''].indexOf(a.priority || '') - ['high', 'medium', 'low', ''].indexOf(b.priority || '') : st.sort === 'updated' ? b.updated - a.updated : (a.due || '9999').localeCompare(b.due || '9999'))),
        row: (p) => { const pr = K.projectProgress(p.id); const hl = K.projectHealth(p); return '<div class="lr-t"><span class="dot" style="background:' + esc(p.color || 'var(--accent)') + '"></span>' + esc(p.title || 'Untitled') + '</div><div class="lr-s"><span class="health ' + hl.cls + '">' + esc(hl.label) + '</span> · ' + pr.done + '/' + pr.total + ' tasks' + (p.due ? ' · due ' + U.fmtDay(p.due) : '') + (p.priority === 'high' ? ' · <b class="late">high priority</b>' : '') + (p.owner ? ' · ' + esc(p.owner) : '') + (nextMs(p) ? ' · ★ ' + esc(nextMs(p).title) : '') + '</div><div class="progress" style="margin-top:6px"><i style="width:' + pr.pct + '%;background:' + esc(p.color || 'var(--accent)') + '"></i></div>'; },
        listTools: (box, ctx) => { const sl = U.h('<select class="inp sm" title="Filter by status" style="width:104px"><option value="">All</option>' + STATUS.map((x) => '<option value="' + x.value + '"' + (st.status === x.value ? ' selected' : '') + '>' + x.label + '</option>').join('') + '</select>'); sl.onchange = () => { st.status = sl.value; ctx.refreshList(); }; box.appendChild(sl); const so = U.h('<select class="inp sm" title="Sort projects" style="width:96px">' + [['due', 'Due date'], ['priority', 'Priority'], ['progress', 'Progress'], ['title', 'A–Z'], ['updated', 'Recent']].map(([v, l]) => '<option value="' + v + '"' + (st.sort === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>'); so.onchange = () => { st.sort = so.value; ctx.refreshList(); }; box.appendChild(so); const tb = U.h('<button class="icon-btn" title="New project from template">' + K.icon('copy') + '</button>'); tb.onclick = fromTemplate; box.appendChild(tb); },
        detail
      });
    }
  });
  K.PROJECT_STATUS = STATUS;
})();

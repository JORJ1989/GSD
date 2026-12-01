/* Work apps: deals, invoices, expenses, time tracker, meetings, OKRs, issues, roadmap, risks, tickets, feedback, inventory, job search, hiring. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc, E = K.rec;
  const d = (n) => E.addDays(U.today(), n);
  const G = 'Work';
  const PRI = [['low', 'Low', '#64748b'], ['medium', 'Medium', '#2f5bea'], ['high', 'High', '#d97706'], ['critical', 'Critical', '#dc2626']];

  /* ---------- Deals (CRM pipeline) ---------- */
  const PROB = { lead: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 };
  E.define({
    key: 'deals', title: 'Deals', noun: 'Deal', icon: 'deals', group: G, desc: 'Sales pipeline with stages, values, probabilities and a weighted forecast.',
    board: 'stage', amount: 'value', date: 'close', defaultView: 'board', views: ['board', 'list', 'table', 'calendar', 'chart'],
    fields: [
      { k: 'company', label: 'Company', type: 'text', list: true },
      { k: 'contact', label: 'Contact', type: 'ref', col: 'contacts' },
      { k: 'value', label: 'Value', type: 'money', sum: true, list: true },
      { k: 'stage', label: 'Stage', type: 'select', def: 'lead', options: [['lead', 'Lead', '#64748b'], ['qualified', 'Qualified', '#0891b2'], ['proposal', 'Proposal', '#2f5bea'], ['negotiation', 'Negotiation', '#7c3aed'], ['won', 'Won', '#0f9d76'], ['lost', 'Lost', '#dc2626']] },
      { k: 'prob', label: 'Probability', type: 'percent', def: 10, min: 0, max: 100 },
      { k: 'weighted', label: 'Weighted value', type: 'money', sum: true, calc: (it) => ((+it.value || 0) * (+it.prob || 0)) / 100 },
      { k: 'close', label: 'Expected close', type: 'date', due: 7 },
      { k: 'source', label: 'Source', type: 'select', options: ['Referral', 'Website', 'Outbound', 'Event', 'Partner'] },
      { k: 'next', label: 'Next step', type: 'text', full: true },
      { k: 'notes', label: 'Notes', type: 'md' }
    ],
    onMove: (it, v) => (v in PROB ? { prob: PROB[v] } : null),
    summary: (l) => { const open = l.filter((x) => !['won', 'lost'].includes(x.stage)); return [[l.length, 'deals'], [E.money(E.sum(open, (x) => x.value)), 'open pipeline'], [E.money(E.sum(open, (x) => (x.value * x.prob) / 100)), 'weighted forecast'], [E.money(E.sum(l.filter((x) => x.stage === 'won'), (x) => x.value)), 'won']]; },
    chart: [{ title: 'Pipeline value by stage', type: 'bar', by: 'stage', sum: 'value', money: true }, { title: 'Deals by source', type: 'bar', by: 'source' }],
    quick: (it, api) => [{ label: 'Won', icon: 'check', run: (x) => api.update(x.id, { stage: 'won', prob: 100 }, 'Mark won') }],
    samples: () => [
      { title: 'Annual plan — Northwind', company: 'Northwind', value: 24000, stage: 'proposal', prob: 50, close: d(12), source: 'Referral', next: 'Send revised quote' },
      { title: 'Pilot — Globex', company: 'Globex', value: 6500, stage: 'qualified', prob: 25, close: d(25), source: 'Website' },
      { title: 'Renewal — Initech', company: 'Initech', value: 12000, stage: 'won', prob: 100, close: d(-5), source: 'Outbound' }
    ]
  });

  /* ---------- Invoices ---------- */
  const invTotals = (it) => { const sub = E.sum(it.items || [], (r) => (+r.qty || 0) * (+r.price || 0)); const disc = +it.discount || 0; const tax = ((sub - disc) * (+it.tax || 0)) / 100; return { sub, disc, tax, total: sub - disc + tax }; };
  const invMd = (it) => {
    const t = invTotals(it);
    const c = it.client ? it.client : '';
    return '# Invoice ' + (it.number || '') + '\n\n' + '| | |\n| --- | --- |\n| Bill to | ' + c.replace(/\n/g, ', ') + ' |\n| Issued | ' + (it.issued ? U.fmtDay(it.issued) : '') + ' |\n| Due | ' + (it.due ? U.fmtDay(it.due) : '') + ' |\n| Status | ' + (it.status || '') + ' |\n\n' +
      '| Description | Qty | Unit price | Amount |\n| --- | --- | --- | --- |\n' + (it.items || []).map((r) => '| ' + String(r.desc || '').replace(/\|/g, '/') + ' | ' + (r.qty || 0) + ' | ' + E.money(r.price || 0) + ' | ' + E.money((+r.qty || 0) * (+r.price || 0)) + ' |').join('\n') +
      '\n\n**Subtotal:** ' + E.money(t.sub) + (t.disc ? '  \n**Discount:** −' + E.money(t.disc) : '') + (it.tax ? '  \n**Tax (' + it.tax + '%):** ' + E.money(t.tax) : '') + '  \n**Total due:** ' + E.money(t.total) + '\n\n' + (it.terms || '');
  };
  E.define({
    key: 'invoices', title: 'Invoices', noun: 'Invoice', icon: 'invoice', group: G, desc: 'Create invoices with line items, tax and discounts, track payment and export to PDF or Word.',
    board: 'status', amount: 'total', date: 'due', titleLabel: 'Invoice title', sort: '-issued',
    fields: [
      { k: 'number', label: 'Invoice number', type: 'text', list: true },
      { k: 'client', label: 'Bill to', type: 'text', list: true },
      { k: 'contact', label: 'Client contact', type: 'ref', col: 'contacts' },
      { k: 'issued', label: 'Issued', type: 'date', def: () => U.today() },
      { k: 'due', label: 'Due', type: 'date', due: 7, def: () => d(30) },
      { k: 'status', label: 'Status', type: 'select', def: 'draft', options: [['draft', 'Draft', '#64748b'], ['sent', 'Sent', '#2f5bea'], ['paid', 'Paid', '#0f9d76'], ['void', 'Void', '#94a3b8']] },
      { k: 'tax', label: 'Tax %', type: 'percent', def: 0 },
      { k: 'discount', label: 'Discount', type: 'money', def: 0 },
      { k: 'total', label: 'Total', type: 'money', sum: true, calc: (it) => invTotals(it).total },
      { k: 'items', label: 'Line items', type: 'lines', addLabel: 'Add line', cols: [{ k: 'desc', label: 'Description' }, { k: 'qty', label: 'Qty', type: 'number', w: '80px', def: 1 }, { k: 'price', label: 'Unit price', type: 'money', w: '120px', def: 0 }, { k: 'amt', label: 'Amount', type: 'money', w: '120px', calc: (r) => (+r.qty || 0) * (+r.price || 0) }], total: (rows, it) => { const t = invTotals(Object.assign({}, it, { items: rows })); return 'Subtotal <b>' + E.money(t.sub) + '</b>' + (t.disc ? ' · discount −' + E.money(t.disc) : '') + (t.tax ? ' · tax ' + E.money(t.tax) : '') + ' · Total <b>' + E.money(t.total) + '</b>'; } },
      { k: 'terms', label: 'Notes and payment terms', type: 'md', rows: 3 }
    ],
    badge: (it) => { const over = it.status === 'sent' && it.due && it.due < U.today(); return over ? '<span class="ra-pill" style="--c:#dc2626">Overdue</span>' : E.html(E.defs.invoices.fields.find((f) => f.k === 'status'), it); },
    summary: (l) => [[l.length, 'invoices'], [E.money(E.sum(l.filter((x) => x.status === 'sent'), (x) => invTotals(x).total)), 'outstanding'], [l.filter((x) => x.status === 'sent' && x.due && x.due < U.today()).length, 'overdue'], [E.money(E.sum(l.filter((x) => x.status === 'paid'), (x) => invTotals(x).total)), 'paid']],
    init: () => { const n = K.db.all('invoices').map((x) => parseInt(String(x.number || '').replace(/\D/g, ''), 10) || 0); return { number: 'INV-' + String((n.length ? Math.max(...n) : 0) + 1).padStart(4, '0'), items: [{ desc: '', qty: 1, price: 0 }], title: '' }; },
    quick: (it, api) => [{ label: 'Invoice PDF', icon: 'download', run: (x) => K.exp.mdExport((x.number || 'Invoice') + ' ' + (x.client || ''), invMd(x), 'pdf') }, { label: 'Mark paid', icon: 'check', run: (x) => api.update(x.id, { status: 'paid' }, 'Mark paid') }],
    actions: (it) => [{ label: 'Invoice as Word (.docx)', icon: 'download', run: () => { const x = K.db.get('invoices', it.id); K.exp.mdExport((x.number || 'Invoice') + ' ' + (x.client || ''), invMd(x), 'docx'); } }],
    chart: [{ title: 'Invoiced by status', type: 'bar', by: 'status', sum: 'total', money: true }],
    samples: () => [
      { title: 'Website design — phase 1', number: 'INV-0001', client: 'Northwind Ltd', issued: d(-20), due: d(10), status: 'sent', tax: 20, discount: 0, items: [{ desc: 'Design workshop', qty: 1, price: 1200 }, { desc: 'Homepage design', qty: 1, price: 2400 }, { desc: 'Revisions (hours)', qty: 6, price: 90 }], terms: 'Payment within 30 days by bank transfer.' },
      { title: 'Consulting — October', number: 'INV-0002', client: 'Globex', issued: d(-45), due: d(-15), status: 'paid', tax: 0, discount: 100, items: [{ desc: 'Consulting hours', qty: 12, price: 110 }] }
    ]
  });

  /* ---------- Expenses ---------- */
  const CATS = [['Food', 'Food', '#d97706'], ['Travel', 'Travel', '#0891b2'], ['Office', 'Office', '#2f5bea'], ['Software', 'Software', '#7c3aed'], ['Transport', 'Transport', '#0f9d76'], ['Utilities', 'Utilities', '#64748b'], ['Housing', 'Housing', '#be185d'], ['Entertainment', 'Entertainment', '#db2777'], ['Health', 'Health', '#16a34a'], ['Shopping', 'Shopping', '#ea580c'], ['Other', 'Other', '#94a3b8']];
  K.EXPENSE_CATS = CATS;
  E.define({
    key: 'expenses', title: 'Expenses', noun: 'Expense', icon: 'receipt', group: G, desc: 'Log spending by category, see monthly totals and charts, and export for accounting.',
    date: 'date', defaultView: 'table', sort: '-date', views: ['table', 'list', 'calendar', 'chart'], titleLabel: 'Description',
    fields: [
      { k: 'date', label: 'Date', type: 'date', def: () => U.today(), list: true },
      { k: 'amount', label: 'Amount', type: 'money', sum: true, list: true },
      { k: 'category', label: 'Category', type: 'select', def: 'Other', options: CATS },
      { k: 'merchant', label: 'Merchant', type: 'text' },
      { k: 'method', label: 'Payment method', type: 'select', options: ['Card', 'Cash', 'Bank transfer', 'Other'] },
      { k: 'reimb', label: 'Reimbursable', type: 'check' },
      { k: 'project', label: 'Project', type: 'ref', col: 'projects' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 3 }
    ],
    summary: (l) => { const m = U.today().slice(0, 7); return [[l.length, 'expenses'], [E.money(E.sum(l, (x) => x.amount)), 'total'], [E.money(E.sum(l.filter((x) => (x.date || '').startsWith(m)), (x) => x.amount)), 'this month'], [E.money(E.sum(l.filter((x) => x.reimb), (x) => x.amount)), 'reimbursable']]; },
    chart: [{ title: 'Spending by category', type: 'bar', by: 'category', sum: 'amount', money: true }, { title: 'Spending by month', render: (l) => { const by = {}; l.forEach((x) => { if (x.date) by[x.date.slice(0, 7)] = (by[x.date.slice(0, 7)] || 0) + (+x.amount || 0); }); return E.barChart(Object.keys(by).sort().slice(-12).map((k) => ({ l: U.MONTHS[+k.slice(5) - 1].slice(0, 3) + ' ' + k.slice(2, 4), v: by[k] })), { money: true }); } }],
    calLabel: (it) => E.money(it.amount) + ' ' + (it.title || ''),
    samples: () => [
      { title: 'Team lunch', date: d(-2), amount: 86.4, category: 'Food', merchant: 'Bistro 21', method: 'Card', reimb: true },
      { title: 'Design software', date: d(-6), amount: 29, category: 'Software', merchant: 'Figma', method: 'Card' },
      { title: 'Train to client', date: d(-9), amount: 42.5, category: 'Travel', merchant: 'Rail', method: 'Card', reimb: true },
      { title: 'Groceries', date: d(-1), amount: 63.2, category: 'Food', merchant: 'Market', method: 'Card' },
      { title: 'Electricity', date: d(-12), amount: 74, category: 'Utilities', method: 'Bank transfer' }
    ]
  });

  /* ---------- Time tracker ---------- */
  E.define({
    key: 'timetracker', title: 'Time Tracker', noun: 'Time entry', plural: 'Time entries', icon: 'timer', group: G, desc: 'Start and stop timers, log hours against projects, and report billable time.',
    date: 'date', sort: '-date', defaultView: 'timer', views: ['timer', 'table', 'list', 'calendar', 'chart'], titleLabel: 'What did you work on?',
    fields: [
      { k: 'date', label: 'Date', type: 'date', def: () => U.today(), list: true },
      { k: 'minutes', label: 'Duration (minutes)', type: 'duration', sum: true, list: true, min: 0 },
      { k: 'project', label: 'Project', type: 'ref', col: 'projects' },
      { k: 'client', label: 'Client', type: 'text' },
      { k: 'billable', label: 'Billable', type: 'check', def: true },
      { k: 'rate', label: 'Hourly rate', type: 'money', def: 0 },
      { k: 'amount', label: 'Amount', type: 'money', sum: true, calc: (it) => (it.billable ? ((+it.minutes || 0) / 60) * (+it.rate || 0) : 0) },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 3 }
    ],
    summary: (l) => { const wk = U.ymd(U.startOfWeek(new Date(), 1)); return [[E.dur(E.sum(l.filter((x) => x.date === U.today()), (x) => x.minutes)), 'today'], [E.dur(E.sum(l.filter((x) => x.date >= wk), (x) => x.minutes)), 'this week'], [E.dur(E.sum(l.filter((x) => x.billable), (x) => x.minutes)), 'billable'], [E.money(E.sum(l, (x) => (x.billable ? (x.minutes / 60) * (x.rate || 0) : 0))), 'billable amount']]; },
    chart: [{ title: 'Hours by project', render: (l) => { const by = {}; l.forEach((x) => { const p = x.project && K.db.get('projects', x.project); const k = p ? p.title : 'No project'; by[k] = (by[k] || 0) + (+x.minutes || 0) / 60; }); return E.barChart(Object.entries(by).sort((a, b) => b[1] - a[1]).map(([l2, v]) => ({ l: l2, v }))); } }, { title: 'Hours per day (last 14 days)', render: (l) => E.barChart(Array.from({ length: 14 }, (_, i) => { const ds = d(i - 13); return { l: U.fmtDay(ds), v: E.sum(l.filter((x) => x.date === ds), (x) => x.minutes) / 60 }; })) }],
    calLabel: (it) => E.dur(it.minutes) + ' ' + (it.title || ''),
    custom: {
      timer: {
        label: 'Timer', icon: 'clock',
        render(box, list, api) {
          const run = K.db.settings.ttRunning;
          const projects = K.db.all('projects');
          const today = list.filter((x) => x.date === U.today());
          box.innerHTML = '<div class="page ra-timer"><div class="card"><div class="card-body"><div class="ra-tt"><input class="inp" data-tt-t placeholder="What are you working on?" value="' + esc(run ? run.title : '') + '"><select class="inp" data-tt-p aria-label="Project" style="max-width:220px"><option value="">No project</option>' + projects.map((p) => '<option value="' + p.id + '"' + (run && run.project === p.id ? ' selected' : '') + '>' + esc(p.title) + '</option>').join('') + '</select><span class="ra-ttclock" data-tt-c>0:00:00</span><button class="btn ' + (run ? 'danger' : 'primary') + '" data-tt-go>' + (run ? 'Stop' : 'Start') + '</button></div><div class="muted sm" style="margin-top:6px">' + (run ? 'Started ' + U.hm(new Date(run.start)) : 'Start a timer, or add entries by hand with New time entry.') + '</div></div></div>' +
            '<h3 class="ra-h">Today · ' + E.dur(E.sum(today, (x) => x.minutes)) + '</h3><div class="row-list">' + (today.length ? today.map((x) => '<a class="r" href="#/timetracker/' + x.id + '"><span class="t">' + esc(x.title || 'Untitled') + (x.project && K.db.get('projects', x.project) ? ' <span class="muted">· ' + esc(K.db.get('projects', x.project).title) + '</span>' : '') + '</span><em>' + E.dur(x.minutes) + '</em><button class="btn sm" data-again="' + x.id + '" title="Start again">' + K.icon('play') + '</button></a>').join('') : '<div class="muted sm">Nothing logged today</div>') + '</div></div>';
          const clock = box.querySelector('[data-tt-c]');
          const tick = () => { const r = K.db.settings.ttRunning; if (!r) return; const s = Math.floor((Date.now() - r.start) / 1000); clock.textContent = Math.floor(s / 3600) + ':' + U.pad(Math.floor(s / 60) % 60) + ':' + U.pad(s % 60); };
          tick(); const iv = setInterval(tick, 1000);
          const start = (title, project) => { K.db.setSetting('ttRunning', { start: Date.now(), title, project }); K.shell.render(); };
          box.querySelector('[data-tt-go]').onclick = () => {
            const r = K.db.settings.ttRunning;
            if (!r) return start(box.querySelector('[data-tt-t]').value, box.querySelector('[data-tt-p]').value);
            const mins = Math.max(1, Math.round((Date.now() - r.start) / 60000));
            K.db.setSetting('ttRunning', null);
            api.create({ title: box.querySelector('[data-tt-t]').value || r.title || 'Untitled work', project: box.querySelector('[data-tt-p]').value || r.project || '', date: U.ymd(new Date(r.start)), minutes: mins }, false);
            UI.toast('Logged ' + E.dur(mins));
          };
          box.querySelector('[data-tt-t]').addEventListener('change', (e) => { const r = K.db.settings.ttRunning; if (r) K.db.setSetting('ttRunning', Object.assign({}, r, { title: e.target.value })); });
          box.addEventListener('click', (e) => { const a = e.target.closest('[data-again]'); if (a) { e.preventDefault(); const x = api.get(a.dataset.again); if (K.db.settings.ttRunning) return UI.toast('Stop the running timer first'); start(x.title, x.project || ''); } });
          return () => clearInterval(iv);
        }
      }
    },
    samples: () => [
      { title: 'Homepage wireframes', date: U.today(), minutes: 95, billable: true, rate: 90 },
      { title: 'Client call', date: d(-1), minutes: 45, billable: true, rate: 90 },
      { title: 'Inbox and planning', date: d(-1), minutes: 30, billable: false }
    ]
  });

  /* ---------- Meetings ---------- */
  E.define({
    key: 'meetings', title: 'Meetings', noun: 'Meeting', icon: 'meeting', group: G, desc: 'Agendas, minutes and action items that turn into tasks.',
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar'],
    fields: [
      { k: 'date', label: 'Date', type: 'date', def: () => U.today(), list: true },
      { k: 'time', label: 'Time', type: 'time', list: true },
      { k: 'duration', label: 'Length (minutes)', type: 'duration', def: 30 },
      { k: 'type', label: 'Type', type: 'select', options: ['1:1', 'Team', 'Client', 'Interview', 'Review', 'Other'] },
      { k: 'location', label: 'Location or link', type: 'text' },
      { k: 'attendees', label: 'Attendees', type: 'text', full: true },
      { k: 'project', label: 'Project', type: 'ref', col: 'projects' },
      { k: 'agenda', label: 'Agenda', type: 'md', def: '1. \n2. \n3. ', rows: 4 },
      { k: 'notes', label: 'Minutes', type: 'md', rows: 6 },
      { k: 'actions', label: 'Action items', type: 'checklist', def: [] },
      { k: 'open', label: 'Open actions', type: 'number', calc: (it) => (it.actions || []).filter((a) => !a.d).length }
    ],
    quick: (it) => [{ label: 'Create tasks', icon: 'tasks', run: (x) => { const open = (x.actions || []).filter((a) => !a.d && a.t.trim()); if (!open.length) return UI.toast('No open action items'); K.db.batch('Create tasks from meeting', () => open.forEach((a) => { const t = K.db.create('tasks', { title: a.t, status: 'todo', priority: 2, due: '', projectId: x.project || null, subtasks: [], notes: 'From meeting: ' + x.title }); K.db.link('meetings:' + x.id, 'tasks:' + t.id); })); UI.toast(open.length + ' task' + (open.length === 1 ? '' : 's') + ' created and linked'); } }],
    calLabel: (it) => (it.time ? it.time + ' ' : '') + (it.title || ''),
    samples: () => [{ title: 'Weekly team sync', date: d(1), time: '10:00', duration: 30, type: 'Team', attendees: 'Ana, Marcus, Sam', agenda: '1. Wins\n2. Launch checklist\n3. Blockers', actions: [{ t: 'Share launch timeline', d: false }, { t: 'Book usability sessions', d: true }] }]
  });

  /* ---------- OKRs ---------- */
  const krPct = (r) => { const s = +r.start || 0, t = +r.target || 0, c = +r.current || 0; return t === s ? (c >= t ? 100 : 0) : U.clamp(((c - s) / (t - s)) * 100, 0, 100); };
  const okrPct = (it) => ((it.krs || []).length ? E.sum(it.krs, krPct) / it.krs.length : 0);
  const qtr = () => { const n = new Date(); return n.getFullYear() + ' Q' + (Math.floor(n.getMonth() / 3) + 1); };
  E.define({
    key: 'okrs', title: 'Goals & OKRs', noun: 'Objective', icon: 'target', group: G, desc: 'Objectives with measurable key results and automatic progress.',
    board: 'status', views: ['list', 'board', 'table'], titleLabel: 'Objective',
    fields: [
      { k: 'period', label: 'Period', type: 'text', def: qtr, list: true },
      { k: 'owner', label: 'Owner', type: 'text', list: true },
      { k: 'status', label: 'Status', type: 'select', def: 'track', options: [['track', 'On track', '#0f9d76'], ['risk', 'At risk', '#d97706'], ['off', 'Off track', '#dc2626'], ['done', 'Done', '#64748b']] },
      { k: 'progress', label: 'Progress', type: 'progress', calc: okrPct },
      { k: 'krs', label: 'Key results', type: 'lines', addLabel: 'Add key result', cols: [{ k: 'kr', label: 'Key result' }, { k: 'start', label: 'Start', type: 'number', w: '80px', def: 0 }, { k: 'target', label: 'Target', type: 'number', w: '80px', def: 100 }, { k: 'current', label: 'Current', type: 'number', w: '80px', def: 0 }, { k: 'pct', label: '%', w: '60px', calc: (r) => Math.round(krPct(r)) }], total: (rows) => 'Overall <b>' + Math.round(rows.length ? E.sum(rows, krPct) / rows.length : 0) + '%</b>' },
      { k: 'why', label: 'Why it matters', type: 'md', rows: 3 }
    ],
    cardExtra: (it) => E.bar(okrPct(it)),
    subtitle: (it) => [it.period, Math.round(okrPct(it)) + '%'].filter(Boolean).join(' · '),
    summary: (l) => [[l.length, 'objectives'], [Math.round(l.length ? E.sum(l, okrPct) / l.length : 0) + '%', 'average progress'], [l.filter((x) => x.status === 'risk' || x.status === 'off').length, 'need attention']],
    samples: () => [{ title: 'Launch the new website', period: qtr(), owner: 'Ana', status: 'track', krs: [{ kr: 'Ship redesigned homepage', start: 0, target: 1, current: 0 }, { kr: 'Signup conversion %', start: 2.1, target: 3.5, current: 2.8 }, { kr: 'Page load (s) under', start: 3.2, target: 1.5, current: 2.1 }] }]
  });

  /* ---------- Issues ---------- */
  E.define({
    key: 'issues', title: 'Issues', noun: 'Issue', icon: 'bug', group: G, desc: 'Bug and feature tracker with a board, priorities, estimates and subtasks.',
    board: 'status', date: 'due', defaultView: 'board', views: ['board', 'list', 'table', 'calendar', 'chart'],
    fields: [
      { k: 'kind', label: 'Type', type: 'select', def: 'bug', options: [['bug', 'Bug', '#dc2626'], ['feature', 'Feature', '#2f5bea'], ['improvement', 'Improvement', '#0f9d76'], ['chore', 'Chore', '#64748b']], list: true },
      { k: 'priority', label: 'Priority', type: 'select', def: 'medium', options: PRI, list: true },
      { k: 'status', label: 'Status', type: 'select', def: 'backlog', options: [['backlog', 'Backlog', '#94a3b8'], ['todo', 'To do', '#64748b'], ['doing', 'In progress', '#2f5bea'], ['review', 'In review', '#7c3aed'], ['done', 'Done', '#0f9d76']] },
      { k: 'assignee', label: 'Assignee', type: 'text' },
      { k: 'project', label: 'Project', type: 'ref', col: 'projects' },
      { k: 'due', label: 'Due', type: 'date', due: 3 },
      { k: 'points', label: 'Estimate (points)', type: 'number', sum: true, sumLabel: 'points' },
      { k: 'body', label: 'Description', type: 'md', def: '**Steps to reproduce**\n1. \n\n**Expected**\n\n**Actual**\n', rows: 6 },
      { k: 'subtasks', label: 'Subtasks', type: 'checklist', def: [] }
    ],
    color: (it) => (E.opt(E.defs.issues.fields[1], it.priority) || {}).c,
    summary: (l) => [[l.filter((x) => x.status !== 'done').length, 'open'], [l.filter((x) => x.kind === 'bug' && x.status !== 'done').length, 'open bugs'], [E.sum(l.filter((x) => x.status !== 'done'), (x) => x.points), 'points remaining'], [l.filter((x) => x.status === 'done').length, 'done']],
    chart: [{ title: 'Issues by status', type: 'bar', by: 'status' }, { title: 'Issues by priority', type: 'bar', by: 'priority' }],
    samples: () => [
      { title: 'Signup button misaligned on Safari', kind: 'bug', priority: 'high', status: 'todo', points: 2, due: d(2) },
      { title: 'Dark mode for marketing pages', kind: 'feature', priority: 'medium', status: 'backlog', points: 5 },
      { title: 'Compress hero images', kind: 'improvement', priority: 'medium', status: 'doing', points: 1, assignee: 'Sam' }
    ]
  });

  /* ---------- Roadmap ---------- */
  E.define({
    key: 'roadmap', title: 'Roadmap', noun: 'Initiative', icon: 'roadmap', group: G, desc: 'Plan initiatives on a timeline with themes, owners and progress.',
    date: 'start', end: 'end', board: 'status', defaultView: 'timeline', views: ['timeline', 'board', 'list', 'table', 'calendar'], sort: 'start',
    fields: [
      { k: 'start', label: 'Start', type: 'date', def: () => U.today(), list: true },
      { k: 'end', label: 'End', type: 'date', def: () => d(30) },
      { k: 'status', label: 'Status', type: 'select', def: 'planned', options: [['planned', 'Planned', '#64748b'], ['active', 'In progress', '#2f5bea'], ['shipped', 'Shipped', '#0f9d76'], ['paused', 'Paused', '#d97706']] },
      { k: 'theme', label: 'Theme', type: 'select', options: ['Product', 'Platform', 'Growth', 'Operations', 'Research'], list: true },
      { k: 'owner', label: 'Owner', type: 'text' },
      { k: 'progress', label: 'Progress', type: 'progress', def: 0 },
      { k: 'project', label: 'Project', type: 'ref', col: 'projects' },
      { k: 'body', label: 'Description', type: 'md', rows: 4 }
    ],
    barLabel: (it) => (it.progress ? it.progress + '%' : ''),
    samples: () => [
      { title: 'Website relaunch', start: d(-20), end: d(25), status: 'active', theme: 'Growth', progress: 40 },
      { title: 'Billing v2', start: d(10), end: d(70), status: 'planned', theme: 'Platform' },
      { title: 'Onboarding emails', start: d(-50), end: d(-10), status: 'shipped', theme: 'Growth', progress: 100 }
    ]
  });

  /* ---------- Risks ---------- */
  const score = (it) => (+it.likelihood || 0) * (+it.impact || 0);
  const scoreColor = (s) => (s >= 15 ? '#dc2626' : s >= 8 ? '#d97706' : s ? '#0f9d76' : '#94a3b8');
  const L5 = [['1', '1 · Rare'], ['2', '2 · Unlikely'], ['3', '3 · Possible'], ['4', '4 · Likely'], ['5', '5 · Almost certain']];
  const I5 = [['1', '1 · Minimal'], ['2', '2 · Minor'], ['3', '3 · Moderate'], ['4', '4 · Major'], ['5', '5 · Severe']];
  E.define({
    key: 'risks', title: 'Risk Register', noun: 'Risk', icon: 'shield', group: G, desc: 'Score risks by likelihood and impact, plan mitigations and see the heat map.',
    board: 'status', sort: '-score', views: ['matrix', 'list', 'table', 'board'],
    fields: [
      { k: 'likelihood', label: 'Likelihood', type: 'select', def: '3', options: L5 },
      { k: 'impact', label: 'Impact', type: 'select', def: '3', options: I5 },
      { k: 'score', label: 'Score', type: 'number', calc: score },
      { k: 'status', label: 'Status', type: 'select', def: 'open', options: [['open', 'Open', '#dc2626'], ['mitigating', 'Mitigating', '#d97706'], ['closed', 'Closed', '#0f9d76']] },
      { k: 'owner', label: 'Owner', type: 'text', list: true },
      { k: 'category', label: 'Category', type: 'select', options: ['Schedule', 'Budget', 'Technical', 'People', 'Legal', 'Security', 'External'] },
      { k: 'review', label: 'Next review', type: 'date', due: 7 },
      { k: 'project', label: 'Project', type: 'ref', col: 'projects' },
      { k: 'mitigation', label: 'Mitigation plan', type: 'md', rows: 4 }
    ],
    color: (it) => scoreColor(score(it)),
    badge: (it) => '<span class="ra-pill" style="--c:' + scoreColor(score(it)) + '">' + score(it) + '</span>',
    custom: {
      matrix: {
        label: 'Heat map', icon: 'grid',
        render(box, list) {
          const open = list.filter((x) => x.status !== 'closed');
          let g = '<div class="ra-matrix"><div class="ra-my">Likelihood →</div><div class="ra-mgrid">';
          for (let l = 5; l >= 1; l--) for (let i = 1; i <= 5; i++) { const its = open.filter((x) => +x.likelihood === l && +x.impact === i); g += '<div class="ra-mcell" style="--c:' + scoreColor(l * i) + '" title="Likelihood ' + l + ' × impact ' + i + '"><span class="s">' + l * i + '</span>' + its.map((x) => '<a href="#/risks/' + x.id + '">' + esc(x.title || 'Untitled') + '</a>').join('') + '</div>'; }
          g += '</div><div class="ra-mx">Impact →</div></div>';
          box.innerHTML = '<div class="page">' + g + '<p class="muted sm">Showing ' + open.length + ' open or mitigating risks. Closed risks are hidden.</p></div>';
        }
      }
    },
    samples: () => [
      { title: 'Launch date slips', likelihood: '3', impact: '4', status: 'mitigating', owner: 'Ana', category: 'Schedule', mitigation: 'Weekly checkpoint, cut scope if behind by Friday.' },
      { title: 'Key designer unavailable', likelihood: '2', impact: '3', status: 'open', category: 'People' },
      { title: 'Payment provider outage', likelihood: '1', impact: '5', status: 'open', category: 'External' }
    ]
  });

  /* ---------- Tickets (help desk) ---------- */
  E.define({
    key: 'tickets', title: 'Help Desk', noun: 'Ticket', icon: 'ticket', group: G, desc: 'Support tickets with priorities, due dates, channels and resolutions.',
    board: 'status', date: 'due', defaultView: 'board', views: ['board', 'list', 'table', 'calendar', 'chart'], titleLabel: 'Subject',
    fields: [
      { k: 'requester', label: 'Requester', type: 'text', list: true },
      { k: 'email', label: 'Email', type: 'email' },
      { k: 'priority', label: 'Priority', type: 'select', def: 'medium', options: PRI },
      { k: 'status', label: 'Status', type: 'select', def: 'new', options: [['new', 'New', '#2f5bea'], ['open', 'Open', '#d97706'], ['pending', 'Waiting on customer', '#7c3aed'], ['solved', 'Solved', '#0f9d76'], ['closed', 'Closed', '#94a3b8']] },
      { k: 'channel', label: 'Channel', type: 'select', options: ['Email', 'Phone', 'Chat', 'In person', 'Web form'] },
      { k: 'due', label: 'Respond by', type: 'date', due: 1, def: () => d(1) },
      { k: 'body', label: 'Description', type: 'md', rows: 5 },
      { k: 'resolution', label: 'Resolution', type: 'md', rows: 3 }
    ],
    summary: (l) => [[l.filter((x) => !['solved', 'closed'].includes(x.status)).length, 'open'], [l.filter((x) => !['solved', 'closed'].includes(x.status) && x.due && x.due < U.today()).length, 'overdue'], [l.filter((x) => x.priority === 'critical' && !['solved', 'closed'].includes(x.status)).length, 'critical'], [l.filter((x) => x.status === 'solved' || x.status === 'closed').length, 'resolved']],
    chart: [{ title: 'Tickets by channel', type: 'bar', by: 'channel' }, { title: 'Tickets by status', type: 'bar', by: 'status' }],
    quick: (it, api) => [{ label: 'Solve', icon: 'check', run: (x) => api.update(x.id, { status: 'solved' }, 'Solve ticket') }],
    samples: () => [{ title: 'Cannot reset password', requester: 'Jo Park', email: 'jo@example.com', priority: 'high', status: 'open', channel: 'Email', due: U.today() }, { title: 'Invoice copy request', requester: 'Lee Chen', priority: 'low', status: 'new', channel: 'Web form', due: d(2) }]
  });

  /* ---------- Feedback ---------- */
  E.define({
    key: 'feedback', title: 'Feedback', noun: 'Idea', icon: 'feedback', group: G, desc: 'Collect requests and ideas, upvote them and track what gets built.',
    board: 'status', sort: '-votes', views: ['list', 'board', 'table', 'chart'], titleLabel: 'Idea or request',
    fields: [
      { k: 'votes', label: 'Votes', type: 'number', def: 1, sum: true, dec: 0, list: true },
      { k: 'status', label: 'Status', type: 'select', def: 'new', options: [['new', 'New', '#2f5bea'], ['planned', 'Planned', '#7c3aed'], ['building', 'In progress', '#d97706'], ['done', 'Shipped', '#0f9d76'], ['declined', 'Declined', '#94a3b8']] },
      { k: 'area', label: 'Area', type: 'select', options: ['Product', 'Pricing', 'Support', 'Docs', 'Mobile', 'Other'], list: true },
      { k: 'source', label: 'Source', type: 'select', options: ['Customer', 'Team', 'Survey', 'Review', 'Social'] },
      { k: 'customer', label: 'Who asked', type: 'text' },
      { k: 'body', label: 'Details', type: 'md', rows: 4 }
    ],
    badge: (it) => '<span class="badge">▲ ' + (it.votes || 0) + '</span>',
    quick: (it, api) => [{ label: 'Upvote', icon: 'up', run: (x) => { api.update(x.id, { votes: (+x.votes || 0) + 1 }, 'Upvote'); K.shell.render(); } }],
    chart: [{ title: 'Votes by area', type: 'bar', by: 'area', sum: 'votes' }],
    samples: () => [{ title: 'Export reports to Excel', votes: 14, status: 'planned', area: 'Product', source: 'Customer' }, { title: 'Annual billing discount', votes: 6, status: 'new', area: 'Pricing', source: 'Survey' }]
  });

  /* ---------- Inventory ---------- */
  const stock = (it) => ((+it.qty || 0) <= 0 ? 'out' : (+it.qty || 0) <= (+it.reorder || 0) ? 'low' : 'ok');
  const STOCK = { ok: ['In stock', '#0f9d76'], low: ['Low', '#d97706'], out: ['Out of stock', '#dc2626'] };
  E.define({
    key: 'inventory', title: 'Inventory', noun: 'Item', icon: 'box', group: G, desc: 'Stock levels, reorder points, locations and value of everything you keep.',
    defaultView: 'table', views: ['table', 'list', 'gallery', 'chart'], titleLabel: 'Item name',
    fields: [
      { k: 'sku', label: 'SKU', type: 'text', list: true },
      { k: 'category', label: 'Category', type: 'select', options: ['Supplies', 'Equipment', 'Merchandise', 'Parts', 'Food', 'Other'] },
      { k: 'qty', label: 'Quantity', type: 'number', def: 0, dec: 0, sum: true, sumLabel: 'units', card: true },
      { k: 'reorder', label: 'Reorder at', type: 'number', def: 5, dec: 0 },
      { k: 'location', label: 'Location', type: 'text', list: true },
      { k: 'cost', label: 'Unit cost', type: 'money', def: 0 },
      { k: 'value', label: 'Stock value', type: 'money', sum: true, calc: (it) => (+it.qty || 0) * (+it.cost || 0) },
      { k: 'supplier', label: 'Supplier', type: 'text' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 3 }
    ],
    color: (it) => STOCK[stock(it)][1],
    badge: (it) => '<span class="ra-pill" style="--c:' + STOCK[stock(it)][1] + '">' + STOCK[stock(it)][0] + ' · ' + (it.qty || 0) + '</span>',
    summary: (l) => [[l.length, 'items'], [E.money(E.sum(l, (x) => (x.qty || 0) * (x.cost || 0))), 'stock value'], [l.filter((x) => stock(x) === 'low').length, 'low'], [l.filter((x) => stock(x) === 'out').length, 'out of stock']],
    quick: (it, api) => [{ label: '−1', run: (x) => { api.update(x.id, { qty: Math.max(0, (+x.qty || 0) - 1) }, 'Adjust stock'); K.shell.render(); } }, { label: '+1', run: (x) => { api.update(x.id, { qty: (+x.qty || 0) + 1 }, 'Adjust stock'); K.shell.render(); } }],
    chart: [{ title: 'Stock value by category', type: 'bar', by: 'category', sum: 'value', money: true }],
    samples: () => [{ title: 'A4 paper (ream)', sku: 'PAP-A4', category: 'Supplies', qty: 3, reorder: 5, location: 'Cupboard B', cost: 4.5 }, { title: 'USB-C chargers', sku: 'CHG-65', category: 'Equipment', qty: 12, reorder: 4, location: 'Shelf 2', cost: 29 }, { title: 'Branded mugs', sku: 'MRC-MUG', category: 'Merchandise', qty: 0, reorder: 10, cost: 6 }]
  });

  /* ---------- Job search ---------- */
  E.define({
    key: 'jobs', title: 'Job Search', noun: 'Application', icon: 'briefcase', group: G, desc: 'Track applications from wishlist to offer, with follow-ups and interview prep.',
    board: 'stage', date: 'followup', defaultView: 'board', views: ['board', 'list', 'table', 'calendar'], titleLabel: 'Role',
    fields: [
      { k: 'company', label: 'Company', type: 'text', list: true },
      { k: 'stage', label: 'Stage', type: 'select', def: 'wishlist', options: [['wishlist', 'Wishlist', '#94a3b8'], ['applied', 'Applied', '#2f5bea'], ['screen', 'Screening', '#0891b2'], ['interview', 'Interviewing', '#7c3aed'], ['offer', 'Offer', '#0f9d76'], ['rejected', 'Rejected', '#dc2626'], ['accepted', 'Accepted', '#16a34a']] },
      { k: 'applied', label: 'Applied on', type: 'date' },
      { k: 'followup', label: 'Follow up', type: 'date', due: 3 },
      { k: 'salary', label: 'Salary', type: 'money' },
      { k: 'location', label: 'Location', type: 'text', list: true },
      { k: 'remote', label: 'Remote', type: 'select', options: ['On-site', 'Hybrid', 'Remote'] },
      { k: 'url', label: 'Job posting', type: 'url' },
      { k: 'contact', label: 'Contact', type: 'ref', col: 'contacts' },
      { k: 'prep', label: 'Interview prep', type: 'checklist', def: [{ t: 'Research the company', d: false }, { t: 'Tailor CV', d: false }, { t: 'Prepare questions', d: false }] },
      { k: 'notes', label: 'Notes', type: 'md', rows: 4 }
    ],
    onMove: (it, v) => (v === 'applied' && !it.applied ? { applied: U.today(), followup: it.followup || d(7) } : null),
    samples: () => [{ title: 'Product Designer', company: 'Northwind', stage: 'interview', applied: d(-12), followup: d(2), location: 'Berlin', remote: 'Hybrid' }, { title: 'UX Lead', company: 'Globex', stage: 'applied', applied: d(-3), followup: d(4), remote: 'Remote' }]
  });

  /* ---------- Hiring ---------- */
  E.define({
    key: 'hiring', title: 'Hiring', noun: 'Candidate', icon: 'userplus', group: G, desc: 'Candidate pipeline with scorecards, interviews and ratings.',
    board: 'stage', date: 'interview', defaultView: 'board', views: ['board', 'list', 'table', 'calendar'], titleLabel: 'Candidate name',
    fields: [
      { k: 'role', label: 'Role', type: 'text', list: true },
      { k: 'stage', label: 'Stage', type: 'select', def: 'sourced', options: [['sourced', 'Sourced', '#94a3b8'], ['screen', 'Phone screen', '#0891b2'], ['interview', 'Interview', '#2f5bea'], ['final', 'Final round', '#7c3aed'], ['offer', 'Offer', '#0f9d76'], ['hired', 'Hired', '#16a34a'], ['rejected', 'Rejected', '#dc2626']] },
      { k: 'rating', label: 'Overall rating', type: 'rating' },
      { k: 'email', label: 'Email', type: 'email' },
      { k: 'phone', label: 'Phone', type: 'phone' },
      { k: 'source', label: 'Source', type: 'select', options: ['Referral', 'Job board', 'LinkedIn', 'Agency', 'Careers page'] },
      { k: 'interview', label: 'Next interview', type: 'date', due: 2 },
      { k: 'cv', label: 'CV / portfolio link', type: 'url' },
      { k: 'score', label: 'Scorecard', type: 'lines', addLabel: 'Add criterion', def: [{ c: 'Skills', s: '', n: '' }, { c: 'Experience', s: '', n: '' }, { c: 'Communication', s: '', n: '' }, { c: 'Culture add', s: '', n: '' }], cols: [{ k: 'c', label: 'Criterion' }, { k: 's', label: 'Score 1–5', type: 'number', w: '90px' }, { k: 'n', label: 'Notes' }], total: (rows) => { const s = rows.filter((r) => r.s !== '' && r.s != null); return 'Average <b>' + (s.length ? E.num(E.sum(s, (r) => r.s) / s.length, 1) : '—') + '</b>'; } },
      { k: 'notes', label: 'Notes', type: 'md', rows: 4 }
    ],
    cardExtra: (it) => (it.rating ? E.stars(it.rating) : ''),
    samples: () => [{ title: 'Priya Natarajan', role: 'Frontend engineer', stage: 'interview', rating: 4, source: 'Referral', interview: d(3) }, { title: 'Tom Becker', role: 'Frontend engineer', stage: 'screen', rating: 3, source: 'Job board' }]
  });
})();

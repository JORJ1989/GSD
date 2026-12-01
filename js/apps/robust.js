/* Robust pass: extra fields, summaries, quick actions and menu items for the record apps
   (Invoices, Expenses, Time Tracker, Budget, Habits, Journal, Recipes). Each add-on wraps the existing definition. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, E = K.rec;
  if (!E || !E.defs) return;
  const D = (k) => E.defs[k];
  const addField = (def, f) => { if (!def.fields.some((x) => x.k === f.k)) { if (f.calc && !f.ftype) f.ftype = f.type || 'text'; def.fields.push(f); } };
  const wrap = (def, name, extra) => { const o = def[name]; def[name] = (...a) => (o ? o(...a) : []).concat(extra(...a)); };
  const daysBetween = (a, b) => Math.round((U.parseYmd(b) - U.parseYmd(a)) / 864e5);
  const csv = (name, rows) => U.download(name, '﻿' + U.csvStringify(rows), 'text/csv');
  const today = () => U.today();
  const monthOf = (ds) => String(ds || '').slice(0, 7);
  const addMonths = (ds, n) => { const x = U.parseYmd(ds); const t = new Date(x.getFullYear(), x.getMonth() + n, 1); t.setDate(Math.min(x.getDate(), new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate())); return U.ymd(t); };
  const R = (K.robust = {});

  /* ---------- Invoices ---------- */
  const inv = D('invoices');
  if (inv) {
    addField(inv, { k: 'daysLate', label: 'Days overdue', type: 'number', dec: 0, calc: (it) => (it.status === 'sent' && it.due && it.due < today() ? daysBetween(it.due, today()) : 0) });
    addField(inv, { k: 'paidOn', label: 'Paid on', type: 'date' });
    R.nextInvoice = (it) => {
      const nums = K.db.all('invoices').map((x) => parseInt(String(x.number || '').replace(/\D/g, ''), 10) || 0);
      const pad = (/\d+/.exec(String(it.number || '')) || ['0000'])[0].length;
      const num = String(it.number || 'INV-').replace(/\d+$/, '') + String((nums.length ? Math.max.apply(null, nums) : 0) + 1).padStart(pad, '0');
      const gap = it.issued && it.due ? Math.max(1, daysBetween(it.issued, it.due)) : 30;
      return K.db.create('invoices', Object.assign(U.clone(it), { id: undefined, number: num, status: 'draft', issued: today(), due: E.addDays(today(), gap), paidOn: '', created: undefined, updated: undefined }), { label: 'Duplicate invoice' });
    };
    R.reminderText = (it) => 'Hello' + (it.client ? ' ' + it.client : '') + ',\n\nA friendly reminder that invoice ' + (it.number || '') + ' for ' + E.money(E.defs.invoices.fields.find((f) => f.k === 'total').calc(it)) + ' was due on ' + (it.due || '') + '. Could you let me know when to expect payment?\n\nThank you.';
    wrap(inv, 'quick', (it, api) => [
      { label: 'Next invoice', icon: 'copy', run: (x) => { const n = R.nextInvoice(x); location.hash = '#/invoices/' + n.id; } },
      { label: 'Reminder text', icon: 'mail', run: (x) => K.copyText(R.reminderText(x)) }
    ]);
    const oq = inv.quick;
    inv.quick = (it, api) => oq(it, api).map((a) => (a.label === 'Mark paid' ? Object.assign({}, a, { run: (x) => { const r = a.run(x); try { K.db.update('invoices', x.id, { paidOn: x.paidOn || today() }); } catch (e) { /* ignore */ } return r; } }) : a));
    const os = inv.summary;
    inv.summary = (l, api) => { const base = os(l, api); const late = l.filter((x) => x.status === 'sent' && x.due && x.due < today()); return base.concat([[E.money(E.sum(late, (x) => E.defs.invoices.fields.find((f) => f.k === 'total').calc(x))), 'overdue amount']]); };
  }

  /* ---------- Expenses ---------- */
  const exp = D('expenses');
  if (exp) {
    addField(exp, { k: 'recurring', label: 'Repeats', type: 'select', def: '', options: [['', 'One-off'], ['monthly', 'Every month'], ['yearly', 'Every year']] });
    R.addRecurring = (month) => {
      month = month || monthOf(today());
      const have = K.db.all('expenses');
      let n = 0;
      K.db.batch('Add recurring expenses', () => have.filter((x) => x.recurring && x.date && monthOf(x.date) < month).forEach((x) => {
        const target = x.recurring === 'yearly' ? addMonths(x.date, 12 * Math.max(1, Math.ceil((U.parseYmd(month + '-01').getFullYear() - U.parseYmd(x.date).getFullYear())))) : null;
        const nd = x.recurring === 'yearly' ? target : addMonths(x.date, (+month.slice(0, 4) - +x.date.slice(0, 4)) * 12 + (+month.slice(5) - +x.date.slice(5, 7)));
        if (!nd || monthOf(nd) !== month) return;
        if (have.some((y) => monthOf(y.date) === month && y.title === x.title && y.amount === x.amount)) return;
        K.db.create('expenses', Object.assign(U.clone(x), { id: undefined, date: nd, created: undefined, updated: undefined }), { label: 'Recurring expense' }); n++;
      }));
      return n;
    };
    exp.menu = ((o) => (api) => (o ? o(api) : []).concat([
      { label: "Add this month's recurring expenses", icon: 'refresh', run: () => { const n = R.addRecurring(); UI.toast(n ? 'Added ' + n + ' recurring expense' + (n === 1 ? '' : 's') : 'Nothing to add — recurring expenses are up to date'); } },
      { label: 'Export reimbursable expenses (CSV)', icon: 'download', run: () => { const l = api.all().filter((x) => x.reimb && x.date); if (!l.length) return UI.toast('No reimbursable expenses'); csv('reimbursable.csv', [['Date', 'Description', 'Merchant', 'Category', 'Amount']].concat(l.sort((a, b) => a.date.localeCompare(b.date)).map((x) => [x.date, x.title, x.merchant || '', x.category || '', x.amount || 0]))); } }
    ]))(exp.menu);
    wrap(exp, 'quick', () => [{ label: 'Repeat next month', icon: 'copy', run: (x) => { const c = K.db.create('expenses', Object.assign(U.clone(x), { id: undefined, date: addMonths(x.date || today(), 1), created: undefined, updated: undefined }), { label: 'Repeat expense' }); UI.toast('Copied to ' + c.date); } }]);
    const os = exp.summary;
    exp.summary = (l, api) => { const m = monthOf(today()); const mm = l.filter((x) => monthOf(x.date) === m); const day = new Date().getDate(); return os(l, api).concat([[E.money(E.sum(l.filter((x) => x.reimb), (x) => x.amount)), 'reimbursable'], [E.money(E.sum(mm, (x) => x.amount) / day), 'per day this month']]); };
  }

  /* ---------- Time tracker ---------- */
  const tt = D('timetracker');
  if (tt) {
    addField(tt, { k: 'hours', label: 'Hours', type: 'number', dec: 2, calc: (it) => Math.round(((+it.minutes || 0) / 60) * 100) / 100 });
    addField(tt, { k: 'billed', label: 'Invoiced', type: 'check' });
    R.invoiceUnbilled = async (client) => {
      const l = K.db.all('timetracker').filter((x) => x.billable && !x.billed && (+x.minutes || 0) > 0 && (!client || (x.client || '') === client));
      if (!l.length) { UI.toast('No unbilled billable time' + (client ? ' for ' + client : '')); return null; }
      const by = {};
      l.forEach((x) => { const p = x.project && K.db.get('projects', x.project); const k = (p ? p.title : x.title || 'Time') + '|' + (+x.rate || 0); (by[k] = by[k] || { desc: (p ? p.title : x.title || 'Time'), mins: 0, price: +x.rate || 0 }).mins += +x.minutes || 0; });
      const items = Object.values(by).map((g) => ({ desc: g.desc + ' (' + Math.round((g.mins / 60) * 100) / 100 + ' h)', qty: Math.round((g.mins / 60) * 100) / 100, price: g.price }));
      let made;
      K.db.batch('Invoice unbilled time', () => {
        const nums = K.db.all('invoices').map((x) => parseInt(String(x.number || '').replace(/\D/g, ''), 10) || 0);
        made = K.db.create('invoices', { title: 'Time ' + today(), number: 'INV-' + String((nums.length ? Math.max.apply(null, nums) : 0) + 1).padStart(4, '0'), client: client || l[0].client || '', issued: today(), due: E.addDays(today(), 30), status: 'draft', tax: 0, discount: 0, items, terms: '' }, { label: 'Invoice from time' });
        l.forEach((x) => K.db.update('timetracker', x.id, { billed: true }));
      });
      return made;
    };
    tt.menu = ((o) => (api) => (o ? o(api) : []).concat([
      { label: 'Create invoice from unbilled time', icon: 'invoice', run: async () => { const m = await R.invoiceUnbilled(''); if (m) { UI.toast('Invoice ' + m.number + ' created'); location.hash = '#/invoices/' + m.id; } } },
      { label: 'Export this week as timesheet (CSV)', icon: 'download', run: () => { const wk = U.ymd(U.startOfWeek(new Date(), 1)); const l = api.all().filter((x) => x.date >= wk).sort((a, b) => a.date.localeCompare(b.date)); if (!l.length) return UI.toast('No time logged this week'); csv('timesheet-' + wk + '.csv', [['Date', 'Task', 'Client', 'Hours', 'Billable', 'Amount']].concat(l.map((x) => [x.date, x.title, x.client || '', Math.round(((+x.minutes || 0) / 60) * 100) / 100, x.billable ? 'yes' : 'no', x.billable ? Math.round(((+x.minutes || 0) / 60) * (+x.rate || 0) * 100) / 100 : 0]))); } }
    ]))(tt.menu);
    wrap(tt, 'quick', () => [{ label: 'Repeat today', icon: 'copy', run: (x) => { const c = K.db.create('timetracker', Object.assign(U.clone(x), { id: undefined, date: today(), billed: false, created: undefined, updated: undefined }), { label: 'Repeat entry' }); UI.toast('Logged again for today'); return c; } }]);
    const os = tt.summary;
    tt.summary = (l, api) => os(l, api).concat([[E.money(E.sum(l.filter((x) => x.billable && !x.billed), (x) => ((+x.minutes || 0) / 60) * (+x.rate || 0))), 'unbilled']]);
  }

  /* ---------- Budget ---------- */
  const bud = D('budget');
  if (bud) {
    const spentIn = (cat, m) => E.sum(K.db.all('expenses').filter((x) => x.category === cat && monthOf(x.date) === m), (x) => x.amount);
    addField(bud, { k: 'used', label: 'Used', type: 'percent', calc: (it) => ((+it.limit || 0) ? (spentIn(it.category, monthOf(today())) / (+it.limit)) * 100 : 0) });
    R.adjustLimits = (pct) => { const l = K.db.all('budget'); K.db.batch('Adjust budgets', () => l.forEach((x) => K.db.update('budget', x.id, { limit: Math.round((+x.limit || 0) * (1 + pct / 100) * 100) / 100 }))); return l.length; };
    R.fromLastMonth = () => { const last = monthOf(addMonths(today(), -1)); const l = K.db.all('budget'); K.db.batch('Limits from last month', () => l.forEach((x) => { const s = spentIn(x.category, last); if (s > 0) K.db.update('budget', x.id, { limit: Math.ceil(s) }); })); return l.length; };
    R.addMissing = () => {
      const have = new Set(K.db.all('budget').map((x) => x.category)); const last = monthOf(addMonths(today(), -1)); let n = 0;
      K.db.batch('Add budget lines', () => Array.from(new Set(K.db.all('expenses').map((x) => x.category).filter(Boolean))).forEach((c) => { if (have.has(c)) return; K.db.create('budget', { title: c, category: c, limit: Math.ceil(spentIn(c, last)) || 0, rollover: false }, { label: 'New budget line' }); n++; }));
      return n;
    };
    bud.menu = ((o) => (api) => (o ? o(api) : []).concat([
      { label: 'Adjust every limit by a percentage…', icon: 'sliders', run: async () => { const v = await UI.form({ title: 'Adjust all budget limits', ok: 'Apply', fields: [{ name: 'p', label: 'Change in % (negative lowers)', type: 'number', value: 5 }] }); if (!v || !+v.p) return; const n = R.adjustLimits(+v.p); UI.toast('Updated ' + n + ' limits', { action: { label: 'Undo', run: K.shell.undo } }); } },
      { label: "Set limits from last month's spending", icon: 'calendar', run: async () => { if (!(await UI.confirm("Replace each limit with last month's spending where there was any?", { ok: 'Replace' }))) return; R.fromLastMonth(); UI.toast('Limits updated', { action: { label: 'Undo', run: K.shell.undo } }); } },
      { label: 'Add a line for every expense category without one', icon: 'plus', run: () => { const n = R.addMissing(); UI.toast(n ? 'Added ' + n + ' budget line' + (n === 1 ? '' : 's') : 'Every category already has a line'); } }
    ]))(bud.menu);
    wrap(bud, 'quick', () => [{ label: 'Limit = last month', icon: 'calendar', run: (x) => { const s = spentIn(x.category, monthOf(addMonths(today(), -1))); if (!s) return UI.toast('No spending last month in ' + x.category); K.db.update('budget', x.id, { limit: Math.ceil(s) }, { label: 'Budget limit' }); } }]);
    const os = bud.summary;
    bud.summary = (l, api) => { const m = monthOf(today()); return os(l, api).concat([[l.filter((x) => (+x.limit || 0) && spentIn(x.category, m) > +x.limit).length, 'over budget']]); };
  }

  /* ---------- Habits ---------- */
  const hab = D('habits');
  if (hab) {
    const best = (log) => { const ds = Object.keys(log || {}).filter((k) => log[k]).sort(); let b = 0, run = 0, prev = null; ds.forEach((k) => { run = prev && daysBetween(prev, k) === 1 ? run + 1 : 1; prev = k; if (run > b) b = run; }); return b; };
    R.bestStreak = best;
    addField(hab, { k: 'best', label: 'Best streak', type: 'number', dec: 0, unit: 'days', calc: (it) => best(it.log) });
    addField(hab, { k: 'week', label: 'Last 7 days', type: 'number', dec: 0, calc: (it) => { let n = 0; for (let i = 0; i < 7; i++) if ((it.log || {})[E.addDays(today(), -i)]) n++; return n; } });
    const due = (h, ds) => { const wd = U.parseYmd(ds).getDay(); return h.freq === 'weekdays' ? wd > 0 && wd < 6 : h.freq === 'weekends' ? wd === 0 || wd === 6 : true; };
    R.checkAllToday = () => { const t = today(); const l = K.db.all('habits').filter((h) => due(h, t) && !(h.log || {})[t]); K.db.batch('Check habits', () => l.forEach((h) => K.db.update('habits', h.id, { log: Object.assign({}, h.log || {}, { [t]: 1 }) }))); return l.length; };
    hab.menu = ((o) => (api) => (o ? o(api) : []).concat([
      { label: 'Check off every habit due today', icon: 'check', run: () => { const n = R.checkAllToday(); UI.toast(n ? 'Checked ' + n + ' habit' + (n === 1 ? '' : 's') : 'Nothing left to check today', n ? { action: { label: 'Undo', run: K.shell.undo } } : undefined); } },
      { label: 'Export check-in log (CSV)', icon: 'download', run: () => { const rows = [['Habit', 'Date']]; api.all().forEach((h) => Object.keys(h.log || {}).filter((k) => h.log[k]).sort().forEach((k) => rows.push([h.title, k]))); if (rows.length < 2) return UI.toast('No check-ins yet'); csv('habit-log.csv', rows); } }
    ]))(hab.menu);
    const os = hab.summary;
    hab.summary = (l, api) => os(l, api).concat([[Math.max(0, ...l.map((x) => best(x.log))) + ' days', 'longest streak ever']]);
  }

  /* ---------- Journal ---------- */
  const jr = D('journal');
  if (jr) {
    addField(jr, { k: 'read', label: 'Reading time', type: 'number', dec: 0, unit: 'min', calc: (it) => Math.max(1, Math.round(((it.body || '').split(/\s+/).filter(Boolean).length) / 220)) });
    R.onThisDay = () => { const md = today().slice(5); return K.db.all('journal').filter((x) => x.date && x.date.slice(5) === md && x.date < today()).sort((a, b) => b.date.localeCompare(a.date)); };
    R.avgMood = (days) => { const from = E.addDays(today(), -days); const l = K.db.all('journal').filter((x) => x.date >= from && +x.mood); return l.length ? Math.round((E.sum(l, (x) => +x.mood) / l.length) * 10) / 10 : 0; };
    jr.menu = ((o) => (api) => (o ? o(api) : []).concat([
      { label: 'On this day in earlier years', icon: 'calendar', run: () => { const l = R.onThisDay(); if (!l.length) return UI.toast('No entries from this date in earlier years'); UI.modal({ title: 'On this day', body: '<div class="row-list">' + l.map((x) => '<a href="#/journal/' + x.id + '"><span class="t">' + U.esc(x.title || x.date) + '</span><em>' + U.esc(x.date) + '</em></a>').join('') + '</div>' }); } },
      { label: 'Open a random past entry', icon: 'shuffle', run: () => { const l = api.all().filter((x) => x.date && x.date < today()); if (!l.length) return UI.toast('No past entries yet'); location.hash = '#/journal/' + l[Math.floor(Math.random() * l.length)].id; } },
      { label: 'Export all entries (Markdown)', icon: 'download', run: () => { const l = api.all().filter((x) => x.date).sort((a, b) => a.date.localeCompare(b.date)); if (!l.length) return UI.toast('No entries yet'); U.download('journal.md', l.map((x) => '## ' + x.date + (x.title && x.title !== U.fmtDay(x.date) ? ' — ' + x.title : '') + (x.mood ? '\n\nMood: ' + x.mood + '/5' : '') + '\n\n' + (x.body || '')).join('\n\n---\n\n') + '\n', 'text/markdown'); } }
    ]))(jr.menu);
    const os = jr.summary;
    jr.summary = (l, api) => os(l, api).concat(R.avgMood(30) ? [[R.avgMood(30) + ' / 5', 'average mood (30 days)']] : []);
  }

  /* ---------- Recipes ---------- */
  const rc = D('recipes');
  if (rc) {
    addField(rc, { k: 'ingCount', label: 'Ingredients', type: 'number', dec: 0, calc: (it) => (it.ingredients || []).filter((r) => r.item).length });
    R.toMarkdown = (x) => '# ' + (x.title || 'Recipe') + '\n\n' + [x.cuisine, x.course, x.servings ? 'Serves ' + x.servings : '', (+x.prep || 0) + (+x.cook || 0) ? ((+x.prep || 0) + (+x.cook || 0)) + ' min' : ''].filter(Boolean).join(' · ') + '\n\n## Ingredients\n\n' + (x.ingredients || []).filter((r) => r.item).map((r) => '- ' + [r.qty, r.unit, r.item].filter((v) => v !== undefined && v !== '').join(' ')).join('\n') + '\n\n## Method\n\n' + (x.steps || '') + '\n' + (x.source ? '\nSource: ' + x.source + '\n' : '');
    wrap(rc, 'quick', () => [{ label: 'Copy as Markdown', icon: 'copy', run: (x) => K.copyText(R.toMarkdown(x)) }]);
    rc.menu = ((o) => (api) => (o ? o(api) : []).concat([
      { label: 'What should I cook? (random pick)', icon: 'shuffle', run: () => { const l = api.all(); if (!l.length) return UI.toast('Add a recipe first'); location.hash = '#/recipes/' + l[Math.floor(Math.random() * l.length)].id; } },
      { label: 'Export cookbook (Markdown)', icon: 'download', run: () => { const l = api.all().sort((a, b) => (a.title || '').localeCompare(b.title || '')); if (!l.length) return UI.toast('No recipes yet'); U.download('cookbook.md', l.map(R.toMarkdown).join('\n---\n\n'), 'text/markdown'); } }
    ]))(rc.menu);
    const os = rc.summary;
    rc.summary = (l, api) => (os ? os(l, api) : [[l.length, 'recipes']]).concat([[l.filter((x) => (+x.prep || 0) + (+x.cook || 0) > 0 && (+x.prep || 0) + (+x.cook || 0) <= 30).length, '30 minutes or less']]);
  }
})();

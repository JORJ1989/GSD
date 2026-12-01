/* Money apps: budget, subscriptions, bills, net worth, investments, debt payoff, savings goals. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc, E = K.rec;
  const d = (n) => E.addDays(U.today(), n);
  const G = 'Money';
  const CYC = [['weekly', 'Weekly'], ['monthly', 'Monthly'], ['quarterly', 'Quarterly'], ['yearly', 'Yearly']];
  const perMonth = (amt, cyc) => (+amt || 0) * ({ weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 }[cyc] || 1);
  const advance = (date, cyc) => { const x = U.parseYmd(date || U.today()); if (cyc === 'weekly') x.setDate(x.getDate() + 7); else x.setMonth(x.getMonth() + ({ monthly: 1, quarterly: 3, yearly: 12 }[cyc] || 1)); return U.ymd(x); };
  const askMoney = async (title, label, value) => { const v = await UI.form({ title, ok: 'Save', fields: [{ name: 'v', label, type: 'number', value: value == null ? '' : value }] }); return v && v.v != null && v.v !== '' && !isNaN(+v.v) ? +v.v : null; };

  /* ---------- Budget ---------- */
  const spent = (cat, month) => E.sum(K.db.all('expenses').filter((x) => x.category === cat && (x.date || '').startsWith(month)), (x) => x.amount);
  const bst = { month: U.today().slice(0, 7) };
  E.define({
    key: 'budget', title: 'Budget', noun: 'Budget line', icon: 'wallet', group: G, desc: 'Monthly budgets per category, compared with what you actually spent in Expenses.',
    views: ['month', 'table', 'list'], defaultView: 'month', titleLabel: 'Name', sort: 'category',
    fields: [
      { k: 'category', label: 'Expense category', type: 'select', def: 'Food', options: K.EXPENSE_CATS || ['Other'], help: 'matched against Expenses' },
      { k: 'limit', label: 'Monthly budget', type: 'money', sum: true, list: true },
      { k: 'spent', label: 'Spent this month', type: 'money', sum: true, calc: (it) => spent(it.category, U.today().slice(0, 7)) },
      { k: 'left', label: 'Left this month', type: 'money', sum: true, calc: (it) => (+it.limit || 0) - spent(it.category, U.today().slice(0, 7)) },
      { k: 'rollover', label: 'Essential', type: 'check' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 3 }
    ],
    badge: (it) => { const s = spent(it.category, U.today().slice(0, 7)), l = +it.limit || 0; const p = l ? (s / l) * 100 : 0; return '<span class="ra-pill" style="--c:' + (p > 100 ? '#dc2626' : p > 85 ? '#d97706' : '#0f9d76') + '">' + Math.round(p) + '%</span>'; },
    summary: (l) => { const m = U.today().slice(0, 7); const b = E.sum(l, (x) => x.limit), s = E.sum(l, (x) => spent(x.category, m)); return [[E.money(b), 'budgeted'], [E.money(s), 'spent this month'], [E.money(b - s), 'left'], [l.filter((x) => spent(x.category, m) > (+x.limit || 0)).length, 'over budget']]; },
    custom: {
      month: {
        label: 'Month', icon: 'chart',
        render(box, list) {
          const m = bst.month;
          const cats = new Set(list.map((x) => x.category));
          const rows = list.map((x) => ({ l: x.title || x.category, v: spent(x.category, m), target: +x.limit || 0, c: spent(x.category, m) > (+x.limit || 0) ? '#dc2626' : '#0f9d76' }));
          const other = E.sum(K.db.all('expenses').filter((x) => !cats.has(x.category) && (x.date || '').startsWith(m)), (x) => x.amount);
          const tb = E.sum(rows, (r) => r.target), ts = E.sum(rows, (r) => r.v);
          const dt = new Date(+m.slice(0, 4), +m.slice(5) - 1, 1);
          box.innerHTML = '<div class="page"><div class="ra-calbar"><button class="icon-btn" data-m="-1" title="Previous month" aria-label="Previous month">' + K.icon('left') + '</button><b>' + U.MONTHS[dt.getMonth()] + ' ' + dt.getFullYear() + '</b><button class="icon-btn" data-m="1" title="Next month" aria-label="Next month">' + K.icon('right') + '</button><button class="btn sm" data-m="0">This month</button></div>' +
            '<div class="stat-grid" style="margin:12px 0"><a><b>' + E.money(tb) + '</b><span>Budgeted</span></a><a><b>' + E.money(ts) + '</b><span>Spent in budgeted categories</span></a><a><b style="color:' + (tb - ts < 0 ? 'var(--danger)' : 'var(--ok)') + '">' + E.money(tb - ts) + '</b><span>' + (tb - ts < 0 ? 'Over budget' : 'Remaining') + '</span></a></div>' +
            '<div class="card"><div class="card-head"><h3>Spent vs budget</h3><a class="btn sm" href="#/expenses">' + K.icon('receipt') + 'Expenses</a></div><div class="card-body">' + E.barChart(rows, { money: true }) + (other ? '<p class="muted sm" style="margin-top:10px">' + E.money(other) + ' spent in categories without a budget.</p>' : '') + '</div></div></div>';
          box.querySelector('.ra-calbar').onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; const n = +b.dataset.m; const x = n ? new Date(dt.getFullYear(), dt.getMonth() + n, 1) : new Date(); bst.month = U.ymd(x).slice(0, 7); K.shell.render(); };
        }
      }
    },
    samples: () => [{ title: 'Groceries and eating out', category: 'Food', limit: 450, rollover: true }, { title: 'Getting around', category: 'Transport', limit: 120 }, { title: 'Fun', category: 'Entertainment', limit: 100 }, { title: 'Work tools', category: 'Software', limit: 60 }]
  });

  /* ---------- Subscriptions ---------- */
  E.define({
    key: 'subscriptions', title: 'Subscriptions', noun: 'Subscription', icon: 'repeat', group: G, desc: 'Every recurring subscription with renewal dates and true monthly and yearly cost.',
    board: 'status', date: 'next', sort: 'next', views: ['list', 'table', 'calendar', 'chart'],
    fields: [
      { k: 'cost', label: 'Cost', type: 'money', list: true },
      { k: 'cycle', label: 'Billing cycle', type: 'select', def: 'monthly', options: CYC, list: true },
      { k: 'next', label: 'Next renewal', type: 'date', due: 7, def: () => d(30) },
      { k: 'monthly', label: 'Per month', type: 'money', sum: true, calc: (it) => (it.status === 'cancelled' ? 0 : perMonth(it.cost, it.cycle)) },
      { k: 'yearly', label: 'Per year', type: 'money', sum: true, calc: (it) => (it.status === 'cancelled' ? 0 : perMonth(it.cost, it.cycle) * 12) },
      { k: 'status', label: 'Status', type: 'select', def: 'active', options: [['active', 'Active', '#0f9d76'], ['trial', 'Free trial', '#2f5bea'], ['paused', 'Paused', '#d97706'], ['cancelled', 'Cancelled', '#94a3b8']] },
      { k: 'category', label: 'Category', type: 'select', options: ['Streaming', 'Software', 'News', 'Fitness', 'Cloud', 'Utilities', 'Other'] },
      { k: 'method', label: 'Paid with', type: 'text' },
      { k: 'url', label: 'Manage at', type: 'url' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    quick: (it, api) => [{ label: 'Renewed', icon: 'refresh', run: (x) => { api.update(x.id, { next: advance(x.next, x.cycle) }, 'Renew'); K.shell.render(); } }],
    chart: [{ title: 'Monthly cost by category', type: 'bar', by: 'category', sum: 'monthly', money: true }],
    calLabel: (it) => (it.title || '') + ' ' + E.money(it.cost),
    samples: () => [{ title: 'Music streaming', cost: 10.99, cycle: 'monthly', next: d(6), status: 'active', category: 'Streaming' }, { title: 'Cloud storage', cost: 99, cycle: 'yearly', next: d(80), status: 'active', category: 'Cloud' }, { title: 'News site', cost: 4, cycle: 'weekly', next: d(2), status: 'trial', category: 'News' }]
  });

  /* ---------- Bills ---------- */
  E.define({
    key: 'bills', title: 'Bills', noun: 'Bill', icon: 'bill', group: G, desc: 'Upcoming and recurring bills with due dates, autopay and payment history.',
    board: 'status', date: 'due', sort: 'due', views: ['list', 'board', 'table', 'calendar'],
    fields: [
      { k: 'amount', label: 'Amount', type: 'money', sum: true, list: true },
      { k: 'due', label: 'Due', type: 'date', due: 5, def: () => d(14), list: true },
      { k: 'repeat', label: 'Repeats', type: 'select', def: 'monthly', options: [['', 'Does not repeat']].concat(CYC) },
      { k: 'status', label: 'Status', type: 'select', def: 'unpaid', options: [['unpaid', 'Unpaid', '#d97706'], ['scheduled', 'Scheduled', '#2f5bea'], ['paid', 'Paid', '#0f9d76']] },
      { k: 'payee', label: 'Payee', type: 'text' },
      { k: 'autopay', label: 'Autopay', type: 'check' },
      { k: 'category', label: 'Category', type: 'select', options: ['Housing', 'Utilities', 'Insurance', 'Phone', 'Internet', 'Tax', 'Other'] },
      { k: 'history', label: 'Payment history', type: 'lines', cols: [{ k: 'date', label: 'Paid on', type: 'date' }, { k: 'amount', label: 'Amount', type: 'money' }], total: (rows) => 'Paid in total <b>' + E.money(E.sum(rows, (r) => r.amount)) + '</b>' }
    ],
    quick: (it, api) => [{ label: 'Mark paid', icon: 'check', primary: true, run: (x) => { const h = (x.history || []).concat([{ date: U.today(), amount: +x.amount || 0 }]); api.update(x.id, x.repeat ? { history: h, due: advance(x.due, x.repeat), status: 'unpaid' } : { history: h, status: 'paid' }, 'Pay bill'); UI.toast(x.repeat ? 'Paid. Next due ' + U.fmtDay(advance(x.due, x.repeat)) : 'Marked paid'); K.shell.render(); } }],
    summary: (l) => [[E.money(E.sum(l.filter((x) => x.status !== 'paid'), (x) => x.amount)), 'to pay'], [l.filter((x) => x.status !== 'paid' && x.due && x.due < U.today()).length, 'overdue'], [E.money(E.sum(l.filter((x) => x.status !== 'paid' && x.due && x.due <= d(30)), (x) => x.amount)), 'due in 30 days']],
    calLabel: (it) => E.money(it.amount) + ' ' + (it.title || ''),
    samples: () => [{ title: 'Rent', amount: 1250, due: d(4), repeat: 'monthly', status: 'scheduled', payee: 'Landlord', autopay: true, category: 'Housing' }, { title: 'Electricity', amount: 74, due: d(11), repeat: 'monthly', status: 'unpaid', category: 'Utilities' }, { title: 'Car insurance', amount: 540, due: d(40), repeat: 'yearly', status: 'unpaid', category: 'Insurance' }]
  });

  /* ---------- Net worth ---------- */
  const LIAB = ['credit', 'loan', 'mortgage'];
  const signed = (it) => (LIAB.includes(it.type) ? -Math.abs(+it.balance || 0) : +it.balance || 0);
  E.define({
    key: 'networth', title: 'Net Worth', noun: 'Account', icon: 'bank', group: G, desc: 'Assets and liabilities with balance history and a net-worth chart.',
    views: ['list', 'table', 'chart'], sort: '-balance', titleLabel: 'Account name',
    fields: [
      { k: 'type', label: 'Type', type: 'select', def: 'checking', options: [['checking', 'Checking', '#2f5bea'], ['savings', 'Savings', '#0f9d76'], ['investment', 'Investment', '#7c3aed'], ['property', 'Property', '#0891b2'], ['cash', 'Cash', '#16a34a'], ['credit', 'Credit card', '#dc2626'], ['loan', 'Loan', '#d97706'], ['mortgage', 'Mortgage', '#be185d']], list: true },
      { k: 'institution', label: 'Institution', type: 'text', list: true },
      { k: 'balance', label: 'Current balance', type: 'money' },
      { k: 'value', label: 'Counts as', type: 'money', sum: true, sumLabel: 'net worth', calc: signed },
      { k: 'history', label: 'Balance history', type: 'lines', addLabel: 'Add balance', cols: [{ k: 'date', label: 'Date', type: 'date', def: () => U.today() }, { k: 'balance', label: 'Balance', type: 'money' }] },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    quick: (it, api) => [{ label: 'Update balance', icon: 'edit', run: async (x) => { const v = await askMoney('Update balance', 'New balance for ' + (x.title || 'account'), x.balance); if (v == null) return; api.update(x.id, { balance: v, history: (x.history || []).filter((h) => h.date !== U.today()).concat([{ date: U.today(), balance: v }]) }, 'Update balance'); K.shell.render(); } }],
    summary: (l) => [[E.money(E.sum(l.filter((x) => signed(x) > 0), signed)), 'assets'], [E.money(-E.sum(l.filter((x) => signed(x) < 0), signed)), 'liabilities'], [E.money(E.sum(l, signed)), 'net worth']],
    chart: [{ title: 'Net worth over time', render: (l) => {
      const dates = Array.from(new Set(l.flatMap((x) => (x.history || []).map((h) => h.date)).filter(Boolean))).sort();
      const at = (x, dt) => { const h = (x.history || []).filter((q) => q.date && q.date <= dt).sort((a, b) => (a.date < b.date ? -1 : 1)).pop(); return h ? (LIAB.includes(x.type) ? -Math.abs(+h.balance || 0) : +h.balance || 0) : 0; };
      return E.lineChart([{ name: 'Net worth', points: dates.map((dt) => [U.parseYmd(dt).getTime(), E.sum(l, (x) => at(x, dt))]) }], { money: true });
    } }, { title: 'Balances by type', type: 'bar', by: 'type', sum: 'value', money: true }],
    samples: () => [
      { title: 'Everyday account', type: 'checking', institution: 'City Bank', balance: 2350, history: [{ date: d(-90), balance: 1800 }, { date: d(-60), balance: 2100 }, { date: d(-30), balance: 1950 }, { date: U.today(), balance: 2350 }] },
      { title: 'Rainy day fund', type: 'savings', institution: 'City Bank', balance: 8200, history: [{ date: d(-90), balance: 7000 }, { date: d(-60), balance: 7400 }, { date: d(-30), balance: 7800 }, { date: U.today(), balance: 8200 }] },
      { title: 'Credit card', type: 'credit', institution: 'Card Co', balance: 640, history: [{ date: d(-90), balance: 900 }, { date: d(-30), balance: 720 }, { date: U.today(), balance: 640 }] }
    ]
  });

  /* ---------- Investments ---------- */
  const value = (it) => (+it.qty || 0) * (+it.price || 0);
  const gain = (it) => value(it) - (+it.cost || 0);
  E.define({
    key: 'investments', title: 'Investments', noun: 'Holding', icon: 'trend', group: G, desc: 'Portfolio holdings with cost basis, value, gains and allocation.',
    views: ['table', 'list', 'chart'], defaultView: 'table', sort: '-value',
    fields: [
      { k: 'symbol', label: 'Symbol', type: 'text', list: true },
      { k: 'kind', label: 'Asset type', type: 'select', def: 'etf', options: [['stock', 'Stock'], ['etf', 'ETF'], ['fund', 'Mutual fund'], ['bond', 'Bond'], ['crypto', 'Crypto'], ['cash', 'Cash'], ['other', 'Other']] },
      { k: 'account', label: 'Account', type: 'text' },
      { k: 'qty', label: 'Quantity', type: 'number', dec: 6 },
      { k: 'cost', label: 'Cost basis (total)', type: 'money', sum: true },
      { k: 'price', label: 'Current price', type: 'money' },
      { k: 'value', label: 'Market value', type: 'money', sum: true, calc: value },
      { k: 'gain', label: 'Gain / loss', type: 'money', sum: true, calc: gain },
      { k: 'gainp', label: 'Return', type: 'percent', calc: (it) => (+it.cost ? (gain(it) / +it.cost) * 100 : 0) },
      { k: 'updated2', label: 'Price date', type: 'date' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    badge: (it) => '<span style="color:' + (gain(it) >= 0 ? 'var(--ok)' : 'var(--danger)') + '">' + (gain(it) >= 0 ? '+' : '') + E.num(+it.cost ? (gain(it) / it.cost) * 100 : 0, 1) + '%</span>',
    quick: (it, api) => [{ label: 'Update price', icon: 'edit', run: async (x) => { const v = await askMoney('Update price', 'Current price of ' + (x.symbol || x.title), x.price); if (v != null) { api.update(x.id, { price: v, updated2: U.today() }, 'Update price'); K.shell.render(); } } }],
    summary: (l) => { const v = E.sum(l, value), c = E.sum(l, (x) => x.cost); return [[l.length, 'holdings'], [E.money(v), 'value'], [(v - c >= 0 ? '+' : '') + E.money(v - c), 'gain'], [E.num(c ? ((v - c) / c) * 100 : 0, 1) + '%', 'return']]; },
    chart: [{ title: 'Allocation by asset type', type: 'bar', by: 'kind', sum: 'value', money: true }, { title: 'Value by holding', render: (l) => E.barChart(l.map((x) => ({ l: x.symbol || x.title, v: value(x) })).sort((a, b) => b.v - a.v), { money: true }) }],
    samples: () => [{ title: 'Global equity ETF', symbol: 'VWRL', kind: 'etf', qty: 40, cost: 3600, price: 112.4, updated2: U.today() }, { title: 'Government bonds', symbol: 'IGLT', kind: 'bond', qty: 120, cost: 1500, price: 11.9 }, { title: 'Bitcoin', symbol: 'BTC', kind: 'crypto', qty: 0.02, cost: 900, price: 61000 }]
  });

  /* ---------- Debt payoff ---------- */
  const payoff = (debts, extra, order) => {
    let ds = debts.map((x) => ({ id: x.id, t: x.title, b: +x.balance || 0, r: (+x.apr || 0) / 1200, m: +x.minimum || 0 })).filter((x) => x.b > 0);
    if (!ds.length) return { months: 0, interest: 0, done: [] };
    let month = 0, interest = 0; const done = [];
    while (ds.length && month < 600) {
      month++;
      ds.forEach((x) => { const i = x.b * x.r; interest += i; x.b += i; });
      let pool = extra + E.sum(debts, (x) => +x.minimum || 0);
      ds.forEach((x) => { const p = Math.min(x.m, x.b); x.b -= p; pool -= p; });
      ds.sort(order === 'avalanche' ? (a, b) => b.r - a.r : (a, b) => a.b - b.b);
      for (const x of ds) { if (pool <= 0) break; const p = Math.min(pool, x.b); x.b -= p; pool -= p; }
      ds.filter((x) => x.b <= 0.005).forEach((x) => done.push([x.t, month]));
      ds = ds.filter((x) => x.b > 0.005);
    }
    return { months: month, interest, done, stuck: ds.length > 0 };
  };
  E.define({
    key: 'debts', title: 'Debt Payoff', noun: 'Debt', icon: 'debt', group: G, desc: 'Plan debt payoff with snowball or avalanche strategies and see your debt-free date.',
    views: ['plan', 'table', 'list'], defaultView: 'plan', sort: '-apr',
    fields: [
      { k: 'balance', label: 'Balance', type: 'money', sum: true, list: true },
      { k: 'apr', label: 'Interest rate (APR %)', type: 'percent', list: true },
      { k: 'minimum', label: 'Minimum payment', type: 'money', sum: true },
      { k: 'lender', label: 'Lender', type: 'text' },
      { k: 'kind', label: 'Type', type: 'select', options: ['Credit card', 'Student loan', 'Car loan', 'Personal loan', 'Mortgage', 'Other'] },
      { k: 'months', label: 'Months at minimum', type: 'number', dec: 0, calc: (it) => payoff([it], 0, 'snowball').months },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    custom: {
      plan: {
        label: 'Plan', icon: 'chart',
        render(box, list) {
          const extra = K.db.settings.debtExtra == null ? 100 : +K.db.settings.debtExtra;
          const fmtM = (m) => { const x = new Date(); x.setMonth(x.getMonth() + m); return U.MONTHS[x.getMonth()] + ' ' + x.getFullYear(); };
          const sn = payoff(list, extra, 'snowball'), av = payoff(list, extra, 'avalanche'), mn = payoff(list, 0, 'snowball');
          const col = (t, r, hint) => '<div class="card"><div class="card-head"><h3>' + t + '</h3></div><div class="card-body"><div class="big-num">' + (r.stuck ? 'Never' : fmtM(r.months)) + '</div><div class="muted sm">' + (r.stuck ? 'Payments do not cover interest' : r.months + ' months · ' + E.money(r.interest) + ' interest') + '</div><p class="sm muted">' + hint + '</p><ol class="ra-order">' + r.done.map(([t, m]) => '<li>' + esc(t) + ' <span class="muted">· ' + fmtM(m) + '</span></li>').join('') + '</ol></div></div>';
          box.innerHTML = '<div class="page"><div class="ra-calbar"><label class="sm">Extra payment each month <input class="inp sm" type="number" step="any" data-extra value="' + extra + '" style="width:110px"></label><span class="muted sm">Total debt ' + E.money(E.sum(list, (x) => x.balance)) + ' · minimums ' + E.money(E.sum(list, (x) => x.minimum)) + '/month</span></div><div class="ra-3col">' + col('Snowball', sn, 'Smallest balance first. Quick wins.') + col('Avalanche', av, 'Highest interest first. Saves the most.') + col('Minimums only', mn, 'For comparison.') + '</div>' + (extra <= 0 ? '<p class="sm muted">Add an extra monthly payment to see how much sooner you could be debt-free.</p>' : '') + (extra > 0 && sn.months && av.months && !sn.stuck ? '<p class="sm">Avalanche saves <b>' + E.money(Math.max(0, sn.interest - av.interest)) + '</b> in interest compared with snowball. Paying ' + E.money(extra) + ' extra saves <b>' + E.money(Math.max(0, mn.interest - av.interest)) + '</b> versus minimums only.</p>' : '') + '</div>';
          box.querySelector('[data-extra]').onchange = (e) => { K.db.setSetting('debtExtra', Math.max(0, +e.target.value || 0)); K.shell.render(); };
        }
      }
    },
    samples: () => [{ title: 'Credit card', balance: 2400, apr: 22.9, minimum: 60, kind: 'Credit card' }, { title: 'Car loan', balance: 7800, apr: 6.5, minimum: 210, kind: 'Car loan' }, { title: 'Student loan', balance: 14500, apr: 4.1, minimum: 150, kind: 'Student loan' }]
  });

  /* ---------- Savings goals ---------- */
  const pct = (it) => ((+it.target || 0) ? U.clamp(((+it.saved || 0) / it.target) * 100, 0, 100) : 0);
  E.define({
    key: 'savings', title: 'Savings Goals', noun: 'Goal', icon: 'piggy', group: G, desc: 'Save toward goals with deposits, deadlines and the monthly amount you need.',
    views: ['gallery', 'list', 'table'], defaultView: 'gallery', date: 'deadline',
    fields: [
      { k: 'target', label: 'Target', type: 'money', sum: true },
      { k: 'saved', label: 'Saved so far', type: 'money', sum: true },
      { k: 'progress', label: 'Progress', type: 'progress', calc: pct, card: true },
      { k: 'deadline', label: 'Target date', type: 'date', due: 30 },
      { k: 'monthly', label: 'Needed per month', type: 'money', calc: (it) => { if (!it.deadline) return ''; const m = Math.max(1, E.days(U.today(), it.deadline) / 30.4); return Math.max(0, ((+it.target || 0) - (+it.saved || 0)) / m); }, card: true },
      { k: 'color', label: 'Color', type: 'color', def: '#0f9d76' },
      { k: 'deposits', label: 'Deposits', type: 'lines', addLabel: 'Add deposit', cols: [{ k: 'date', label: 'Date', type: 'date', def: () => U.today() }, { k: 'amount', label: 'Amount', type: 'money' }, { k: 'note', label: 'Note' }], total: (rows) => 'Deposited <b>' + E.money(E.sum(rows, (r) => r.amount)) + '</b>' }
    ],
    subtitle: (it) => E.money(it.saved || 0) + ' of ' + E.money(it.target || 0),
    cover: (it) => '<span class="big-num" style="color:#fff">' + Math.round(pct(it)) + '%</span>',
    quick: (it, api) => [{ label: 'Add deposit', icon: 'plus', primary: true, run: async (x) => { const v = await askMoney('Add deposit', 'Amount', ''); if (v == null) return; api.update(x.id, { saved: (+x.saved || 0) + v, deposits: (x.deposits || []).concat([{ date: U.today(), amount: v, note: '' }]) }, 'Add deposit'); if ((+x.saved || 0) + v >= (+x.target || 0) && x.target) UI.toast('Goal reached! 🎉'); K.shell.render(); } }],
    samples: () => [{ title: 'Emergency fund', target: 6000, saved: 3900, deadline: d(240), color: '#0f9d76' }, { title: 'Japan trip', target: 3500, saved: 900, deadline: d(300), color: '#2f5bea' }, { title: 'New laptop', target: 1800, saved: 1500, deadline: d(60), color: '#7c3aed' }]
  });
})();

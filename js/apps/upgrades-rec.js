/* GSD 4.1: app-specific improvements for the 100 record apps.
   Every app gets four of its own: built-in templates, an insights line, a new field and a new action.
   (The six shared upgrades live in js/core/engine.js.) */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, E = K.rec;
  const T = () => U.today();
  const d = (n) => E.addDays(U.today(), n);
  const BIG = ['md', 'longtext', 'lines', 'checklist', 'code'];
  const avg = (l, fn) => (l.length ? E.sum(l, fn) / l.length : 0);
  const maxBy = (l, fn) => l.reduce((a, x) => (a == null || fn(x) > fn(a) ? x : a), null);
  const minBy = (l, fn) => l.reduce((a, x) => (a == null || fn(x) < fn(a) ? x : a), null);
  const n = (v) => +v || 0;
  const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '—');
  const ttl = (x) => (x ? x.title || 'Untitled' : '—');
  const ck = (l) => (l || []).filter((x) => x.d).length;
  const copy = (s, msg) => { if (K.copyText) K.copyText(s); else navigator.clipboard.writeText(s).then(() => UI.toast(msg || 'Copied')); };
  const thisMonth = () => U.today().slice(0, 7);
  const inMonth = (dt) => String(dt || '').slice(0, 7) === thisMonth();
  const inYear = (dt) => String(dt || '').slice(0, 4) === U.today().slice(0, 4);
  const age = (dt) => (dt ? E.days(dt, T()) : 0);
  const refresh = () => K.shell.render();
  const checklist = (...t) => t.map((x) => ({ t: x, d: false }));
  const S = { touched: [], meta: {} };

  const up = (key, o) => {
    const def = E.defs[key];
    if (!def) { console.warn('upgrade: no app', key); return; }
    if (o.templates) def.templates = (def.templates || []).concat(o.templates);
    if (o.insights) def.insights = o.insights;
    (o.fields || []).forEach((f) => {
      if (f.calc && !f.ftype) f.ftype = f.type || 'text';
      const i = def.fields.findIndex((x) => BIG.includes(x.type));
      if (i < 0) def.fields.push(f); else def.fields.splice(i, 0, f);
    });
    if (o.quick) { const old = def.quick; def.quick = (it, api) => (old ? old(it, api) : []).concat(o.quick(it, api)); }
    if (o.menu) { const old = def.menu; def.menu = (api) => (old ? old(api) : []).concat(o.menu(def.api)); }
    S.touched.push(key);
    S.meta[key] = o;
  };
  E.upgraded = S.touched;
  E.upgradeMeta = S.meta;

  /* =============================== WORK =============================== */
  up('deals', {
    templates: [{ name: 'New inbound lead', data: { stage: 'lead', source: 'Website', next: 'Book discovery call' } }, { name: 'Renewal', data: { stage: 'proposal', source: 'Referral', title: 'Renewal', next: 'Send renewal quote' } }],
    insights: (l) => { const open = l.filter((x) => !['won', 'lost'].includes(x.stage)); const closed = l.filter((x) => ['won', 'lost'].includes(x.stage)); return [['Win rate', pct(l.filter((x) => x.stage === 'won').length, closed.length)], ['Average open deal', E.money(avg(open, (x) => n(x.value)))], ['Stale (no edit in 14 days)', open.filter((x) => Date.now() - (x.updated || 0) > 14 * 864e5).length], ['Closing this month', open.filter((x) => inMonth(x.close)).length]]; },
    fields: [{ k: 'lostReason', label: 'Lost reason', type: 'select', options: ['Price', 'Timing', 'Competitor', 'No budget', 'No response', 'Other'], when: (it) => it.stage === 'lost' }],
    quick: (it, api) => [{ label: 'Mark won', icon: 'check', run: (x) => { api.update(x.id, { stage: 'won', prob: 100, close: x.close || T() }, 'Win deal'); UI.toast('Deal won 🎉'); refresh(); } }]
  });
  up('invoices', {
    templates: [{ name: 'Monthly retainer', data: { title: 'Monthly retainer', items: [{ desc: 'Retainer', qty: 1, price: 2000 }], terms: 'Payment due within 30 days.' } }, { name: 'Hourly work', data: { title: 'Consulting', items: [{ desc: 'Consulting (hours)', qty: 10, price: 90 }], terms: 'Payment due within 14 days.' } }],
    insights: (l) => { const tot = (x) => n(x.total != null ? x.total : 0) || E.sum(x.items || [], (r) => n(r.qty) * n(r.price)); const out = l.filter((x) => x.status === 'sent'); const over = out.filter((x) => x.due && x.due < T()); return [['Outstanding', E.money(E.sum(out, tot))], ['Overdue', over.length + ' (' + E.money(E.sum(over, tot)) + ')'], ['Paid this year', E.money(E.sum(l.filter((x) => x.status === 'paid' && inYear(x.paidOn || x.issued)), tot))]]; },
    fields: [{ k: 'paidOn', label: 'Paid on', type: 'date', when: (it) => it.status === 'paid' }],
    quick: (it, api) => [{ label: 'Mark paid', icon: 'check', run: (x) => { api.update(x.id, { status: 'paid', paidOn: T() }, 'Mark invoice paid'); refresh(); } }]
  });
  up('expenses', {
    templates: [{ name: 'Business lunch', data: { title: 'Business lunch', category: 'Food', method: 'Card', reimb: true } }, { name: 'Train ticket', data: { title: 'Train ticket', category: 'Transport', method: 'Card', reimb: true } }],
    insights: (l) => { const m = l.filter((x) => inMonth(x.date)); const by = {}; m.forEach((x) => (by[x.category || 'Other'] = (by[x.category || 'Other'] || 0) + n(x.amount))); const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0]; return [['This month', E.money(E.sum(m, (x) => n(x.amount)))], ['Top category', top ? top[0] + ' ' + E.money(top[1]) : '—'], ['To reclaim', E.money(E.sum(l.filter((x) => x.reimb && !x.reclaimed), (x) => n(x.amount)))]]; },
    fields: [{ k: 'reclaimed', label: 'Reimbursed', type: 'check', when: (it) => it.reimb }],
    menu: (api) => [{ label: 'Mark all reimbursable as reimbursed', icon: 'check', run: () => { const l = api.all().filter((x) => x.reimb && !x.reclaimed); K.db.batch('Reimbursed', () => l.forEach((x) => K.db.update('expenses', x.id, { reclaimed: true }))); UI.toast(l.length + ' expenses marked reimbursed'); } }]
  });
  up('timetracker', {
    templates: [{ name: 'Deep work block', data: { title: 'Deep work', minutes: 90, billable: false } }, { name: 'Client call', data: { title: 'Client call', minutes: 30, billable: true } }],
    insights: (l) => { const wk = l.filter((x) => x.date >= d(-6)); return [['Last 7 days', E.num(E.sum(wk, (x) => n(x.minutes)) / 60, 1) + ' h'], ['Billable share', pct(E.sum(l.filter((x) => x.billable), (x) => n(x.minutes)), E.sum(l, (x) => n(x.minutes)))], ['Unbilled', E.money(E.sum(l.filter((x) => x.billable && !x.invoiced), (x) => n(x.minutes) / 60 * n(x.rate)))]]; },
    fields: [{ k: 'invoiced', label: 'Invoiced', type: 'check', when: (it) => it.billable }],
    menu: (api) => [{ label: 'Invoice unbilled time', icon: 'invoice', run: () => { const l = api.all().filter((x) => x.billable && !x.invoiced && n(x.minutes)); if (!l.length) return UI.toast('No unbilled time'); const inv = E.defs.invoices.api.create({ title: 'Time ' + U.fmtDay(T()), client: l[0].client || '', items: l.map((x) => ({ desc: (x.date || '') + ' ' + (x.title || ''), qty: +(n(x.minutes) / 60).toFixed(2), price: n(x.rate) })) }, false); K.db.batch('Mark invoiced', () => l.forEach((x) => K.db.update('timetracker', x.id, { invoiced: true }))); location.hash = '#/invoices/' + inv.id; } }]
  });
  up('meetings', {
    templates: [{ name: 'Weekly 1:1', data: { title: 'Weekly 1:1', type: '1:1', duration: 30, agenda: '- Wins this week\n- Blockers\n- Growth\n- Feedback' } }, { name: 'Project kickoff', data: { title: 'Kickoff', type: 'Team', duration: 60, agenda: '- Goals and scope\n- Roles\n- Timeline\n- Risks\n- Next steps' } }],
    insights: (l) => { const wk = l.filter((x) => x.date >= d(-6) && x.date <= T()); return [['Meeting time, last 7 days', E.num(E.sum(wk, (x) => n(x.duration)) / 60, 1) + ' h'], ['Open action items', E.sum(l, (x) => (x.actions || []).filter((a) => !a.d).length)], ['Upcoming', l.filter((x) => x.date > T()).length]]; },
    fields: [{ k: 'cost', label: 'Meeting cost', type: 'money', calc: (it) => { const people = String(it.attendees || '').split(',').filter((s) => s.trim()).length || 1; return (n(it.duration) / 60) * people * n(K.db.settings.meetingRate || 50); } }],
    quick: () => [{ label: 'Copy minutes', icon: 'copy', run: (x) => copy('# ' + (x.title || 'Meeting') + ' (' + (x.date || '') + ')\nAttendees: ' + (x.attendees || '') + '\n\n## Notes\n' + (x.notes || '') + '\n\n## Actions\n' + (x.actions || []).map((a) => '- [' + (a.d ? 'x' : ' ') + '] ' + a.t).join('\n'), 'Minutes copied') }]
  });
  up('okrs', {
    templates: [{ name: 'Growth objective', data: { title: 'Grow active users', krs: [{ kr: 'Weekly active users', start: 1000, target: 2000, now: 1000 }, { kr: 'Activation rate %', start: 30, target: 45, now: 30 }] } }, { name: 'Quality objective', data: { title: 'Raise product quality', krs: [{ kr: 'Open critical bugs', start: 20, target: 0, now: 20 }, { kr: 'Crash-free sessions %', start: 97, target: 99.5, now: 97 }] } }],
    insights: (l) => [['Average progress', Math.round(avg(l, (x) => n(E.defs.okrs.api.F('progress').calc(x)))) + '%'], ['At risk or off track', l.filter((x) => ['risk', 'off'].includes(x.status)).length], ['Done', l.filter((x) => x.status === 'done').length]],
    fields: [{ k: 'confidence', label: 'Confidence', type: 'select', options: [['high', 'High', '#0f9d76'], ['medium', 'Medium', '#d97706'], ['low', 'Low', '#dc2626']] }],
    quick: (it, api) => [{ label: 'Weekly check-in', icon: 'check', run: async (x) => { const v = await UI.form({ title: 'Check-in: ' + (x.title || ''), ok: 'Save', fields: [{ name: 'c', label: 'Confidence', type: 'select', options: [{ value: 'high', label: 'High' }, { value: 'medium', label: 'Medium' }, { value: 'low', label: 'Low' }], value: x.confidence || 'medium' }, { name: 'note', label: 'What changed?', type: 'textarea', rows: 2 }] }); if (v) { api.update(x.id, { confidence: v.c, why: (x.why || '') + '\n\n**' + T() + ' check-in (' + v.c + '):** ' + (v.note || '') }, 'OKR check-in'); refresh(); } } }]
  });
  up('issues', {
    templates: [{ name: 'Bug report', data: { kind: 'bug', priority: 'high', status: 'todo', body: '**Steps to reproduce**\n1. \n\n**Expected**\n\n**Actual**\n\n**Environment**\n' } }, { name: 'Feature request', data: { kind: 'feature', priority: 'medium', status: 'backlog', body: '**Problem**\n\n**Proposed solution**\n\n**Acceptance criteria**\n- [ ] ' } }],
    insights: (l) => { const open = l.filter((x) => x.status !== 'done'); return [['Open bugs', open.filter((x) => x.kind === 'bug').length], ['Open points', E.sum(open, (x) => n(x.points))], ['Overdue', open.filter((x) => x.due && x.due < T()).length], ['Oldest open', open.length ? age(U.ymd(new Date(minBy(open, (x) => x.created || 0).created || Date.now()))) + ' days' : '—']]; },
    fields: [{ k: 'version', label: 'Fix version', type: 'text' }],
    quick: (it, api) => [{ label: 'Start work', icon: 'play', run: (x) => { api.update(x.id, { status: 'doing' }, 'Start issue'); refresh(); } }]
  });
  up('roadmap', {
    templates: [{ name: 'Quarter initiative', data: { status: 'planned', theme: 'Product', start: d(0), end: d(90) } }, { name: 'Research spike', data: { status: 'planned', theme: 'Research', start: d(7), end: d(21) } }],
    insights: (l) => [['Active', l.filter((x) => x.status === 'active').length], ['Shipped this year', l.filter((x) => x.status === 'shipped' && inYear(x.end)).length], ['Late (past end, not shipped)', l.filter((x) => x.end && x.end < T() && x.status !== 'shipped').length]],
    fields: [{ k: 'confidence', label: 'Delivery confidence', type: 'select', options: [['high', 'High', '#0f9d76'], ['medium', 'Medium', '#d97706'], ['low', 'Low', '#dc2626']] }],
    quick: (it, api) => [{ label: 'Slip 2 weeks', icon: 'clock', run: (x) => { api.update(x.id, { start: x.start ? E.addDays(x.start, 14) : x.start, end: x.end ? E.addDays(x.end, 14) : x.end }, 'Slip initiative'); UI.toast('Moved two weeks later'); refresh(); } }]
  });
  up('risks', {
    templates: [{ name: 'Key person dependency', data: { title: 'Key person dependency', category: 'People', likelihood: '3', impact: '4', mitigation: 'Document knowledge, pair up, cross-train.' } }, { name: 'Vendor outage', data: { title: 'Critical vendor outage', category: 'External', likelihood: '2', impact: '5', mitigation: 'Identify fallback vendor; agree SLA.' } }],
    insights: (l) => { const open = l.filter((x) => x.status !== 'closed'); return [['Open high risks (score ≥ 15)', open.filter((x) => n(x.likelihood) * n(x.impact) >= 15).length], ['Reviews overdue', open.filter((x) => x.review && x.review < T()).length], ['Average score', E.num(avg(open, (x) => n(x.likelihood) * n(x.impact)), 1)]]; },
    fields: [{ k: 'trend', label: 'Trend', type: 'select', options: [['up', 'Rising', '#dc2626'], ['flat', 'Stable', '#64748b'], ['down', 'Falling', '#0f9d76']] }],
    quick: (it, api) => [{ label: 'Reviewed today', icon: 'check', run: (x) => { api.update(x.id, { review: E.addDays(T(), 30) }, 'Review risk'); UI.toast('Next review in 30 days'); refresh(); } }]
  });
  up('tickets', {
    templates: [{ name: 'Password reset', data: { title: 'Password reset request', priority: 'low', channel: 'Email', resolution: 'Sent reset link and confirmed login.' } }, { name: 'Billing question', data: { title: 'Billing question', priority: 'medium', channel: 'Email' } }],
    insights: (l) => { const open = l.filter((x) => !['solved', 'closed'].includes(x.status)); return [['Open', open.length], ['Breaching due date', open.filter((x) => x.due && x.due < T()).length], ['Solved last 7 days', l.filter((x) => ['solved', 'closed'].includes(x.status) && (x.updated || 0) > Date.now() - 7 * 864e5).length]]; },
    fields: [{ k: 'csat', label: 'Customer satisfaction', type: 'rating' }],
    quick: () => [{ label: 'Copy reply', icon: 'copy', run: (x) => copy('Hi ' + ((x.requester || '').split(' ')[0] || 'there') + ',\n\nThanks for getting in touch about “' + (x.title || '') + '”.\n\n' + (x.resolution || '') + '\n\nBest regards', 'Reply copied') }]
  });
  up('feedback', {
    templates: [{ name: 'Customer request', data: { source: 'Customer', status: 'new', votes: 1 } }, { name: 'Survey theme', data: { source: 'Survey', status: 'new' } }],
    insights: (l) => [['Most wanted', ttl(maxBy(l.filter((x) => !['done', 'declined'].includes(x.status)), (x) => n(x.votes)))], ['Total votes', E.sum(l, (x) => n(x.votes))], ['Shipped', l.filter((x) => x.status === 'done').length]],
    fields: [{ k: 'effort', label: 'Effort', type: 'select', options: [['s', 'Small', '#0f9d76'], ['m', 'Medium', '#d97706'], ['l', 'Large', '#dc2626']] }],
    quick: (it, api) => [{ label: '+1 vote', icon: 'up', run: (x) => { api.update(x.id, { votes: n(x.votes) + 1 }, 'Vote'); refresh(); } }]
  });
  up('inventory', {
    templates: [{ name: 'Office supply', data: { category: 'Supplies', qty: 10, reorder: 3 } }, { name: 'Spare part', data: { category: 'Parts', qty: 2, reorder: 1 } }],
    insights: (l) => [['Below reorder point', l.filter((x) => n(x.qty) <= n(x.reorder)).length], ['Out of stock', l.filter((x) => n(x.qty) <= 0).length], ['Stock value', E.money(E.sum(l, (x) => n(x.qty) * n(x.cost)))]],
    fields: [{ k: 'counted', label: 'Last stock count', type: 'date' }],
    menu: (api) => [{ label: 'Copy reorder list', icon: 'copy', run: () => { const l = api.all().filter((x) => n(x.qty) <= n(x.reorder)); copy('Reorder list\n\n' + (l.map((x) => '- ' + x.title + (x.sku ? ' (' + x.sku + ')' : '') + ': have ' + n(x.qty) + ', order ' + Math.max(1, n(x.reorder) * 2 - n(x.qty)) + (x.supplier ? ' from ' + x.supplier : '')).join('\n') || 'Nothing to reorder'), 'Reorder list copied'); } }]
  });
  up('jobs', {
    templates: [{ name: 'Remote role', data: { stage: 'wishlist', remote: 'Remote', prep: checklist('Tailor CV', 'Write cover letter', 'Research company', 'Prepare STAR stories') } }, { name: 'Referral', data: { stage: 'applied', applied: T(), followup: d(7), notes: 'Referred by: ' } }],
    insights: (l) => { const act = l.filter((x) => !['rejected', 'accepted', 'wishlist'].includes(x.stage)); return [['Active applications', act.length], ['Interview rate', pct(l.filter((x) => ['interview', 'offer', 'accepted'].includes(x.stage)).length, l.filter((x) => x.stage !== 'wishlist').length)], ['Follow-ups due', act.filter((x) => x.followup && x.followup <= T()).length]]; },
    fields: [{ k: 'excitement', label: 'Excitement', type: 'rating' }],
    quick: (it, api) => [{ label: 'Followed up', icon: 'check', run: (x) => { api.update(x.id, { followup: d(7), notes: (x.notes || '') + '\n- Followed up ' + T() }, 'Follow up'); UI.toast('Next follow-up in a week'); refresh(); } }]
  });
  up('hiring', {
    templates: [{ name: 'Engineer scorecard', data: { score: [{ crit: 'Problem solving', s: '' }, { crit: 'Code quality', s: '' }, { crit: 'Communication', s: '' }, { crit: 'Culture add', s: '' }] } }, { name: 'Referral candidate', data: { source: 'Referral', stage: 'screen' } }],
    insights: (l) => [['In process', l.filter((x) => !['hired', 'rejected'].includes(x.stage)).length], ['Interviews this week', l.filter((x) => x.interview >= T() && x.interview <= d(7)).length], ['Best source', (() => { const by = {}; l.filter((x) => x.stage === 'hired').forEach((x) => (by[x.source || 'Other'] = (by[x.source || 'Other'] || 0) + 1)); const t = Object.entries(by).sort((a, b) => b[1] - a[1])[0]; return t ? t[0] : '—'; })()]],
    fields: [{ k: 'salaryAsk', label: 'Salary expectation', type: 'money' }],
    quick: () => [{ label: 'Copy rejection note', icon: 'copy', run: (x) => copy('Hi ' + ((x.title || '').split(' ')[0] || '') + ',\n\nThank you for your time interviewing for the ' + (x.role || '') + ' role. After careful consideration we have decided not to move forward. We were glad to meet you and wish you the best.\n\nKind regards', 'Note copied') }]
  });

  /* =============================== KNOWLEDGE =============================== */
  up('wiki', {
    templates: [{ name: 'How-to guide', data: { status: 'draft', body: '## Goal\n\n## Before you start\n\n## Steps\n1. \n\n## Troubleshooting\n' } }, { name: 'Team page', data: { status: 'draft', body: '## Who we are\n\n## What we own\n\n## How to reach us\n\n## Rituals\n' } }],
    insights: (l) => [['Pages', l.length], ['Outdated', l.filter((x) => x.status === 'outdated').length], ['Not edited in 90 days', l.filter((x) => Date.now() - (x.updated || 0) > 90 * 864e5).length]],
    fields: [{ k: 'reviewBy', label: 'Review by', type: 'date', due: 7 }],
    quick: () => [{ label: 'Copy wiki link', icon: 'copy', run: (x) => copy('[[' + (x.title || '') + ']]', 'Wiki link copied') }]
  });
  up('snippets', {
    templates: [{ name: 'Fetch JSON', data: { title: 'Fetch JSON', lang: 'js', code: "const res = await fetch(url);\nif (!res.ok) throw new Error(res.status);\nconst data = await res.json();" } }, { name: 'SQL upsert', data: { title: 'Upsert', lang: 'sql', code: 'INSERT INTO t (id, v) VALUES (1, 2)\nON CONFLICT (id) DO UPDATE SET v = EXCLUDED.v;' } }],
    insights: (l) => { const by = {}; l.forEach((x) => (by[x.lang || 'txt'] = (by[x.lang || 'txt'] || 0) + 1)); const t = Object.entries(by).sort((a, b) => b[1] - a[1])[0]; return [['Most used language', t ? t[0] + ' (' + t[1] + ')' : '—'], ['Total lines', E.sum(l, (x) => String(x.code || '').split('\n').length)], ['Favourites', l.filter((x) => x.fav).length]]; },
    fields: [{ k: 'fav', label: 'Favourite', type: 'check', list: true }],
    quick: () => [{ label: 'Copy as Markdown', icon: 'copy', run: (x) => copy('```' + (x.lang || '') + '\n' + (x.code || '') + '\n```', 'Code block copied') }]
  });
  up('forms', {
    templates: [{ name: 'Event RSVP', data: { title: 'Event RSVP', status: 'open', questions: [{ q: 'Your name', type: 'text', req: true }, { q: 'Attending?', type: 'choice', opts: 'Yes, No, Maybe', req: true }, { q: 'Dietary needs', type: 'text' }] } }, { name: 'Customer satisfaction', data: { title: 'Customer satisfaction', status: 'open', questions: [{ q: 'How satisfied are you? (1-5)', type: 'number', req: true }, { q: 'What could we do better?', type: 'long' }] } }],
    insights: (l) => [['Open forms', l.filter((x) => x.status === 'open').length], ['Responses', E.sum(l, (x) => (x.responses || []).length)], ['Most answered', ttl(maxBy(l, (x) => (x.responses || []).length))]],
    fields: [{ k: 'closeOn', label: 'Close on', type: 'date', due: 3 }],
    quick: (it, api) => [{ label: 'Close form', icon: 'lock', run: (x) => { api.update(x.id, { status: 'closed', closeOn: x.closeOn || T() }, 'Close form'); refresh(); } }]
  });
  up('databases', {
    templates: [{ name: 'Contacts table', data: { title: 'Contacts', columns: [{ name: 'Name', type: 'text' }, { name: 'Email', type: 'text' }, { name: 'Company', type: 'text' }, { name: 'Met on', type: 'date' }] } }, { name: 'Price list', data: { title: 'Price list', columns: [{ name: 'Item', type: 'text' }, { name: 'Price', type: 'number' }, { name: 'In stock', type: 'check' }] } }],
    insights: (l) => [['Tables', l.length], ['Rows', E.sum(l, (x) => (x.rows || []).length)], ['Largest', ttl(maxBy(l, (x) => (x.rows || []).length))]],
    fields: [{ k: 'owner', label: 'Owner', type: 'text', list: true }],
    quick: () => [{ label: 'Copy as CSV', icon: 'copy', run: (x) => { const cols = (x.columns || []).filter((c) => c.name); copy(U.csvStringify([cols.map((c) => c.name)].concat((x.rows || []).map((r) => cols.map((c, i) => (Array.isArray(r) ? r[i] : r[c.name] != null ? r[c.name] : r[c.id] != null ? r[c.id] : '') ?? '')))), 'CSV copied'); } }]
  });
  up('whiteboard', {
    templates: [{ name: 'Blank board', data: { title: 'Untitled board', shapes: [] } }, { name: 'Retro board', data: { title: 'Retro', shapes: [{ t: 'text', x: 60, y: 40, text: 'Went well', c: '#0f9d76' }, { t: 'text', x: 360, y: 40, text: 'To improve', c: '#d97706' }, { t: 'text', x: 660, y: 40, text: 'Actions', c: '#2f5bea' }] } }],
    insights: (l) => [['Boards', l.length], ['Shapes', E.sum(l, (x) => (x.shapes || []).length)], ['Sticky notes', E.sum(l, (x) => (x.shapes || []).filter((s) => s.t === 'sticky').length)]],
    fields: [{ k: 'shared', label: 'Shared with', type: 'text' }],
    quick: (it, api) => [{ label: 'Clear board', icon: 'trash', run: async (x) => { if (await UI.confirm('Remove every shape from this board? You can undo.', { ok: 'Clear', danger: true })) { api.update(x.id, { shapes: [] }, 'Clear board'); refresh(); } } }]
  });
  const mmCount = (n2) => (n2 ? 1 + (n2.c || []).reduce((a, c) => a + mmCount(c), 0) : 0);
  const mmMd = (n2, dep) => (n2 ? '  '.repeat(dep) + '- ' + (n2.t || '') + '\n' + (n2.c || []).map((c) => mmMd(c, dep + 1)).join('') : '');
  up('mindmaps', {
    templates: [{ name: 'SWOT', data: { title: 'SWOT', root: { t: 'SWOT', c: [{ t: 'Strengths', c: [] }, { t: 'Weaknesses', c: [] }, { t: 'Opportunities', c: [] }, { t: 'Threats', c: [] }] } } }, { name: 'Project plan', data: { title: 'Project plan', root: { t: 'Project', c: [{ t: 'Goals', c: [] }, { t: 'People', c: [] }, { t: 'Milestones', c: [] }, { t: 'Risks', c: [] }] } } }],
    insights: (l) => [['Maps', l.length], ['Ideas', E.sum(l, (x) => mmCount(x.root))], ['Biggest map', ttl(maxBy(l, (x) => mmCount(x.root)))]],
    fields: [{ k: 'purpose', label: 'Purpose', type: 'select', options: ['Brainstorm', 'Plan', 'Study', 'Decision', 'Other'] }],
    quick: () => [{ label: 'Copy outline', icon: 'copy', run: (x) => copy(mmMd(x.root, 0), 'Outline copied') }]
  });
  up('citations', {
    templates: [{ name: 'Journal article', data: { kind: 'Article', status: 'unread' } }, { name: 'Web page', data: { kind: 'Website', status: 'unread', year: U.today().slice(0, 4) } }],
    insights: (l) => [['To read', l.filter((x) => x.status === 'unread').length], ['Read', l.filter((x) => x.status === 'read').length], ['Missing DOI or URL', l.filter((x) => !x.doi && !x.url).length]],
    fields: [{ k: 'project', label: 'For project / paper', type: 'text', list: true }],
    quick: () => [{ label: 'Copy in-text cite', icon: 'copy', run: (x) => { const a = String(x.authors || '').split(/;| and /)[0].split(',')[0].trim() || x.title || ''; const many = /;| and /.test(x.authors || ''); copy('(' + a + (many ? ' et al.' : '') + ', ' + (x.year || 'n.d.') + ')', 'Citation copied'); } }]
  });
  up('flashcards', {
    templates: [{ name: 'Language deck', data: { subject: 'Language', cards: [{ front: 'hello', back: 'hola' }] } }, { name: 'Definitions deck', data: { subject: 'Definitions', cards: [{ front: 'Term', back: 'Definition' }] } }],
    insights: (l) => [['Cards', E.sum(l, (x) => (x.cards || []).length)], ['Due today', E.sum(l, (x) => (x.cards || []).filter((c) => !c.due || c.due <= T()).length)], ['Studied today', l.filter((x) => x.lastStudy === T()).length + ' decks']],
    fields: [{ k: 'lastStudy', label: 'Last studied', type: 'date' }],
    quick: (it, api) => [{ label: 'Reverse cards', icon: 'loop', run: async (x) => { if (!(await UI.confirm('Add a reversed copy (back → front) of every card?', { ok: 'Add' }))) return; api.update(x.id, { cards: (x.cards || []).concat((x.cards || []).map((c) => ({ front: c.back, back: c.front }))) }, 'Reverse cards'); refresh(); } }]
  });
  up('courses', {
    templates: [{ name: 'Online course', data: { status: 'planned', lessons: checklist('Module 1', 'Module 2', 'Module 3', 'Final project') } }, { name: 'Certification', data: { status: 'planned', cert: true, lessons: checklist('Study guide', 'Practice exam 1', 'Practice exam 2', 'Book exam') } }],
    insights: (l) => [['Active', l.filter((x) => x.status === 'active').length], ['Lessons left', E.sum(l.filter((x) => x.status === 'active'), (x) => (x.lessons || []).length - ck(x.lessons))], ['Spent on learning', E.money(E.sum(l, (x) => n(x.cost)))]],
    fields: [{ k: 'weekly', label: 'Hours per week', type: 'number', dec: 1, unit: 'h' }],
    quick: (it, api) => [{ label: 'Next lesson done', icon: 'check', run: (x) => { const ls = U.clone(x.lessons || []); const i = ls.findIndex((a) => !a.d); if (i < 0) return UI.toast('All lessons done'); ls[i].d = true; api.update(x.id, { lessons: ls, status: ls.every((a) => a.d) ? 'done' : 'active' }, 'Lesson done'); UI.toast('Done: ' + ls[i].t); refresh(); } }]
  });

  /* =============================== MONEY =============================== */
  up('budget', {
    templates: [{ name: 'Groceries', data: { title: 'Groceries', category: 'Food', limit: 400 } }, { name: 'Fun money', data: { title: 'Fun', category: 'Entertainment', limit: 150 } }],
    insights: (l) => { const F = E.defs.budget.api.F; const over = l.filter((x) => n(F('left').calc(x)) < 0); const total = E.sum(l, (x) => n(x.limit)); return [['Over budget', over.length ? over.map((x) => x.title).join(', ') : 'none'], ['Used this month', pct(E.sum(l, (x) => n(F('spent').calc(x))), total)], ['Month elapsed', pct(new Date().getDate(), new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate())]]; },
    fields: [{ k: 'alertAt', label: 'Warn at % used', type: 'percent', def: 80 }],
    menu: () => [{ label: 'Copy budget report', icon: 'copy', run: () => { const F = E.defs.budget.api.F; copy('Budget ' + thisMonth() + '\n\n' + K.db.all('budget').map((x) => x.title + ': ' + E.money(F('spent').calc(x)) + ' of ' + E.money(x.limit)).join('\n'), 'Report copied'); } }]
  });
  up('subscriptions', {
    templates: [{ name: 'Streaming', data: { category: 'Streaming', cycle: 'monthly', status: 'active' } }, { name: 'Annual software', data: { category: 'Software', cycle: 'yearly', status: 'active' } }],
    insights: (l) => { const F = E.defs.subscriptions.api.F; const act = l.filter((x) => x.status === 'active' || x.status === 'trial'); return [['Renewing in 7 days', act.filter((x) => x.next && x.next >= T() && x.next <= d(7)).length], ['Trials ending', l.filter((x) => x.status === 'trial').length], ['Most expensive', ttl(maxBy(act, (x) => n(F('yearly').calc(x))))]]; },
    fields: [{ k: 'worth', label: 'Worth it?', type: 'select', options: [['yes', 'Keep', '#0f9d76'], ['maybe', 'Review', '#d97706'], ['no', 'Cancel', '#dc2626']] }],
    menu: (api) => [{ label: 'Show what I could save', icon: 'piggy', run: () => { const F = api.F; const l = api.all().filter((x) => x.worth === 'no' || x.worth === 'maybe'); UI.toast(l.length ? 'Cancelling ' + l.length + ' marked subscriptions saves ' + E.money(E.sum(l, (x) => n(F('yearly').calc(x)))) + ' a year' : 'Mark subscriptions as Review or Cancel first', { ms: 4000 }); } }]
  });
  up('bills', {
    templates: [{ name: 'Rent', data: { title: 'Rent', category: 'Housing', repeat: 'monthly' } }, { name: 'Phone', data: { title: 'Phone', category: 'Phone', repeat: 'monthly', autopay: true } }],
    insights: (l) => { const un = l.filter((x) => x.status !== 'paid'); return [['Due in 7 days', E.money(E.sum(un.filter((x) => x.due && x.due <= d(7)), (x) => n(x.amount)))], ['Overdue', un.filter((x) => x.due && x.due < T()).length], ['Monthly fixed costs', E.money(E.sum(l, (x) => n(x.amount) * ({ weekly: 4.33, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 }[x.repeat] || 0)))]]; },
    fields: [{ k: 'account', label: 'Account / reference', type: 'text' }],
    quick: () => [{ label: 'Copy payment details', icon: 'copy', run: (x) => copy((x.payee || x.title || '') + (x.account ? ' · ref ' + x.account : '') + ' · ' + E.money(x.amount) + (x.due ? ' · due ' + x.due : ''), 'Details copied') }]
  });
  up('networth', {
    templates: [{ name: 'Savings account', data: { type: 'savings' } }, { name: 'Credit card', data: { type: 'credit' } }],
    insights: (l) => { const F = E.defs.networth.api.F; const a = E.sum(l.filter((x) => n(F('value').calc(x)) > 0), (x) => n(F('value').calc(x))); const li = -E.sum(l.filter((x) => n(F('value').calc(x)) < 0), (x) => n(F('value').calc(x))); return [['Assets', E.money(a)], ['Liabilities', E.money(li)], ['Debt-to-asset', pct(li, a)]]; },
    fields: [{ k: 'liquid', label: 'Liquid (cash within a week)', type: 'check' }],
    quick: (it, api) => [{ label: 'Record balance', icon: 'plus', run: async (x) => { const v = await UI.form({ title: 'Balance for ' + (x.title || ''), ok: 'Save', fields: [{ name: 'b', label: 'Balance today', type: 'number', step: 'any', value: x.balance }] }); if (v && v.b != null) { api.update(x.id, { balance: v.b, history: (x.history || []).concat({ date: T(), balance: v.b }) }, 'Record balance'); refresh(); } } }]
  });
  up('investments', {
    templates: [{ name: 'Index ETF', data: { kind: 'etf', account: 'Brokerage' } }, { name: 'Crypto holding', data: { kind: 'crypto' } }],
    insights: (l) => { const F = E.defs.investments.api.F; const best = maxBy(l, (x) => n(F('gainp').calc(x))); const worst = minBy(l, (x) => n(F('gainp').calc(x))); return [['Best', best ? (best.symbol || best.title) + ' ' + E.num(F('gainp').calc(best), 1) + '%' : '—'], ['Worst', worst ? (worst.symbol || worst.title) + ' ' + E.num(F('gainp').calc(worst), 1) + '%' : '—'], ['Prices older than 7 days', l.filter((x) => !x.updated2 || x.updated2 < d(-7)).length]]; },
    fields: [{ k: 'targetPct', label: 'Target allocation', type: 'percent' }],
    quick: (it, api) => [{ label: 'Update price', icon: 'trend', run: async (x) => { const v = await UI.form({ title: 'Price for ' + (x.symbol || x.title || ''), ok: 'Save', fields: [{ name: 'p', label: 'Current price', type: 'number', step: 'any', value: x.price }] }); if (v && v.p != null) { api.update(x.id, { price: v.p, updated2: T() }, 'Update price'); refresh(); } } }]
  });
  up('debts', {
    templates: [{ name: 'Credit card', data: { kind: 'Credit card', apr: 22 } }, { name: 'Student loan', data: { kind: 'Student loan', apr: 5 } }],
    insights: (l) => [['Total owed', E.money(E.sum(l, (x) => n(x.balance)))], ['Highest rate', ttl(maxBy(l, (x) => n(x.apr)))], ['Monthly interest now', E.money(E.sum(l, (x) => (n(x.balance) * n(x.apr)) / 1200))]],
    fields: [{ k: 'paidOff', label: 'Paid off on', type: 'date' }],
    quick: (it, api) => [{ label: 'Log payment', icon: 'check', run: async (x) => { const v = await UI.form({ title: 'Payment to ' + (x.title || ''), ok: 'Log', fields: [{ name: 'a', label: 'Amount', type: 'number', step: 'any', value: x.minimum }] }); if (v && v.a) { const b = Math.max(0, n(x.balance) - v.a); api.update(x.id, Object.assign({ balance: b }, b === 0 ? { paidOff: T() } : {}), 'Debt payment'); UI.toast(b === 0 ? 'Paid off! 🎉' : 'Balance now ' + E.money(b)); refresh(); } } }]
  });
  up('savings', {
    templates: [{ name: 'Emergency fund', data: { title: 'Emergency fund', target: 6000, deadline: d(365) } }, { name: 'Holiday', data: { title: 'Holiday', target: 1500, deadline: d(180) } }],
    insights: (l) => [['Saved in total', E.money(E.sum(l, (x) => n(x.saved)))], ['Still to save', E.money(E.sum(l, (x) => Math.max(0, n(x.target) - n(x.saved))))], ['Closest to goal', ttl(maxBy(l.filter((x) => n(x.saved) < n(x.target)), (x) => n(x.saved) / (n(x.target) || 1)))]],
    fields: [{ k: 'account', label: 'Kept in account', type: 'text' }],
    quick: (it, api) => [{ label: 'Add deposit', icon: 'plus', run: async (x) => { const v = await UI.form({ title: 'Deposit to ' + (x.title || ''), ok: 'Add', fields: [{ name: 'a', label: 'Amount', type: 'number', step: 'any' }] }); if (v && v.a) { api.update(x.id, { saved: n(x.saved) + v.a, deposits: (x.deposits || []).concat({ date: T(), amount: v.a }) }, 'Deposit'); refresh(); } } }]
  });

  /* =============================== LIFE =============================== */
  up('journal', {
    templates: [{ name: 'Evening reflection', data: { body: '## What went well?\n\n## What did I learn?\n\n## Tomorrow I will…\n' } }, { name: 'Weekly review', data: { body: '## Wins\n\n## Challenges\n\n## Next week\n' } }],
    insights: (l) => [['Entries this month', l.filter((x) => inMonth(x.date)).length], ['Average mood (30 days)', E.num(avg(l.filter((x) => x.date >= d(-30) && x.mood), (x) => n(x.mood)), 1)], ['Words written', E.num(E.sum(l, (x) => String(x.body || '').split(/\s+/).filter(Boolean).length), 0)]],
    fields: [{ k: 'weather', label: 'Weather', type: 'select', options: ['☀️ Sunny', '⛅ Cloudy', '🌧 Rain', '❄️ Snow', '🌫 Fog', '🌬 Wind'] }],
    menu: (api) => [{ label: 'On this day', icon: 'cal2', run: () => { const md = T().slice(5); const l = api.all().filter((x) => x.date && x.date.slice(5) === md && x.date !== T()); if (!l.length) return UI.toast('No entries from this day in earlier years'); location.hash = '#/journal/' + l[0].id; } }]
  });
  up('habits', {
    templates: [{ name: 'Drink water', data: { title: 'Drink 2 L of water', freq: 'daily', color: '#0891b2' } }, { name: 'Weekly review', data: { title: 'Weekly review', freq: 'weekly', color: '#7c3aed' } }],
    insights: (l) => { const F = E.defs.habits.api.F; return [['Longest streak', (() => { const b = maxBy(l, (x) => n(F('streak').calc(x))); return b ? b.title + ' (' + F('streak').calc(b) + ')' : '—'; })()], ['Needs attention (<50% in 30 days)', l.filter((x) => n(F('rate').calc(x)) < 50).length], ['Done today', l.filter((x) => (x.log || {})[T()]).length + ' of ' + l.length]]; },
    fields: [{ k: 'cue', label: 'Cue / trigger', type: 'text', placeholder: 'After my morning coffee…' }],
    menu: (api) => [{ label: 'Check in all habits today', icon: 'check', run: () => { const l = api.all().filter((x) => !(x.log || {})[T()]); K.db.batch('Check in all', () => l.forEach((x) => K.db.update('habits', x.id, { log: Object.assign({}, x.log || {}, { [T()]: 1 }) }))); UI.toast(l.length + ' habits checked in'); } }]
  });
  up('mood', {
    templates: [{ name: 'Good day', data: { mood: '4', energy: 4 } }, { name: 'Rough day', data: { mood: '2', energy: 2 } }],
    insights: (l) => { const w = l.filter((x) => x.date >= d(-6)), p = l.filter((x) => x.date >= d(-13) && x.date < d(-6)); const a = avg(w, (x) => n(x.mood)), b = avg(p, (x) => n(x.mood)); return [['This week', E.num(a, 1)], ['vs last week', p.length && w.length ? (a >= b ? '▲ ' : '▼ ') + E.num(Math.abs(a - b), 1) : '—'], ['Average sleep', E.num(avg(l.filter((x) => n(x.sleep)), (x) => n(x.sleep)), 1) + ' h']]; },
    fields: [{ k: 'stress', label: 'Stress', type: 'rating' }],
    menu: (api) => [{ label: 'Quick check-in', icon: 'smile', run: async () => { const v = await UI.form({ title: 'How are you right now?', ok: 'Save', fields: [{ name: 'm', label: 'Mood', type: 'select', options: [{ value: '5', label: '😄 Great' }, { value: '4', label: '🙂 Good' }, { value: '3', label: '😐 Okay' }, { value: '2', label: '🙁 Low' }, { value: '1', label: '😞 Bad' }], value: '3' }] }); if (v) api.create({ title: 'Check-in', date: T(), mood: v.m }, false); } }]
  });
  up('books', {
    templates: [{ name: 'Book club pick', data: { status: 'want', format: 'Paper', notes: '## Discussion questions\n- ' } }, { name: 'Audiobook', data: { status: 'reading', format: 'Audiobook', started: T() } }],
    insights: (l) => { const read = l.filter((x) => x.status === 'read' && inYear(x.finished)); const goal = n(K.db.settings.readingGoal || 12); return [['Read this year', read.length + ' of ' + goal + ' goal'], ['Pages this year', E.num(E.sum(read, (x) => n(x.pages)), 0)], ['Average rating', E.num(avg(l.filter((x) => n(x.rating)), (x) => n(x.rating)), 1)]]; },
    fields: [{ k: 'quote', label: 'Favourite quote', type: 'longtext', rows: 2 }],
    menu: () => [{ label: 'Set yearly reading goal', icon: 'target', run: async () => { const v = await UI.form({ title: 'Reading goal', ok: 'Save', fields: [{ name: 'g', label: 'Books this year', type: 'number', value: K.db.settings.readingGoal || 12 }] }); if (v && v.g) { K.db.setSetting('readingGoal', v.g); refresh(); } } }]
  });
  up('watchlist', {
    templates: [{ name: 'Movie night pick', data: { kind: 'movie', status: 'want' } }, { name: 'New series', data: { kind: 'series', status: 'want', season: 'S1' } }],
    insights: (l) => [['To watch', l.filter((x) => x.status === 'want').length], ['Watched this year', l.filter((x) => x.status === 'watched' && inYear(x.watchedOn)).length], ['Top rated', ttl(maxBy(l.filter((x) => n(x.rating)), (x) => n(x.rating)))]],
    fields: [{ k: 'watchedOn', label: 'Watched on', type: 'date' }],
    menu: (api) => [{ label: 'Pick something to watch', icon: 'shuffle', run: () => { const l = api.all().filter((x) => x.status === 'want'); if (!l.length) return UI.toast('Nothing on the list'); const p = l[Math.floor(Math.random() * l.length)]; UI.toast('Tonight: ' + p.title + (p.where ? ' (' + p.where + ')' : '')); location.hash = '#/watchlist/' + p.id; } }]
  });
  up('recipes', {
    templates: [{ name: 'Weeknight dinner', data: { course: 'Dinner', servings: 4, prep: 15, cook: 25, steps: '1. Prep\n2. Cook\n3. Serve' } }, { name: 'Baking', data: { course: 'Dessert', servings: 8, prep: 20, cook: 35 } }],
    insights: (l) => [['Quick (≤ 30 min)', l.filter((x) => n(x.prep) + n(x.cook) <= 30 && n(x.prep) + n(x.cook) > 0).length], ['Favourites (5★)', l.filter((x) => n(x.rating) >= 5).length], ['Most cooked', ttl(maxBy(l, (x) => n(x.cooked)))]],
    fields: [{ k: 'cooked', label: 'Times cooked', type: 'number', dec: 0, def: 0 }],
    quick: (it, api) => [{ label: 'Cooked it', icon: 'chef', run: (x) => { api.update(x.id, { cooked: n(x.cooked) + 1, lastCooked: T() }, 'Cooked'); UI.toast('Cooked ' + (n(x.cooked) + 1) + ' times'); refresh(); } }]
  });
  up('meals', {
    templates: [{ name: 'Leftovers', data: { title: 'Leftovers', meal: 'Lunch', people: 1 } }, { name: 'Takeaway night', data: { title: 'Takeaway', meal: 'Dinner' } }],
    insights: (l) => { const wk = l.filter((x) => x.date >= T() && x.date <= d(6)); return [['Planned next 7 days', wk.length], ['Dinners unplanned this week', 7 - new Set(wk.filter((x) => x.meal === 'Dinner').map((x) => x.date)).size], ['From recipes', pct(wk.filter((x) => x.recipe).length, wk.length)]]; },
    fields: [{ k: 'cook', label: 'Who cooks', type: 'text' }],
    menu: (api) => [{ label: 'Copy next week to the week after', icon: 'copy', run: () => { const l = api.all().filter((x) => x.date >= T() && x.date <= d(6)); K.db.batch('Repeat week', () => l.forEach((x) => { const c = U.clone(x); ['id', 'created', 'updated'].forEach((k) => delete c[k]); c.date = E.addDays(x.date, 7); K.db.create('meals', c); })); UI.toast(l.length + ' meals copied a week ahead'); } }]
  });
  up('shopping', {
    templates: [{ name: 'Weekly basics', data: { title: 'Weekly basics', items: checklist('Milk', 'Bread', 'Eggs', 'Fruit', 'Vegetables', 'Coffee') } }, { name: 'Party', data: { title: 'Party', items: checklist('Snacks', 'Drinks', 'Ice', 'Napkins', 'Cups') } }],
    insights: (l) => [['Items left', E.sum(l, (x) => (x.items || []).filter((i) => !i.d).length)], ['Lists done', l.filter((x) => (x.items || []).length && (x.items || []).every((i) => i.d)).length], ['Budgeted', E.money(E.sum(l, (x) => n(x.budget)))]],
    fields: [{ k: 'when', label: 'Shopping day', type: 'date' }],
    quick: (it, api) => [{ label: 'Clear ticked items', icon: 'check', run: (x) => { api.update(x.id, { items: (x.items || []).filter((i) => !i.d) }, 'Clear ticked'); refresh(); } }]
  });
  up('trips', {
    templates: [{ name: 'City break', data: { status: 'idea', itinerary: [{ day: 'Day 1', plan: 'Arrive, walk the old town' }, { day: 'Day 2', plan: 'Museums' }, { day: 'Day 3', plan: 'Markets, depart' }] } }, { name: 'Business trip', data: { status: 'planning', notes: '- Expenses to file\n- Meetings' } }],
    insights: (l) => { const next = minBy(l.filter((x) => x.start >= T()), (x) => x.start); return [['Next trip', next ? (next.dest || next.title) + ' in ' + E.days(T(), next.start) + ' days' : '—'], ['Days away this year', E.sum(l.filter((x) => inYear(x.start)), (x) => (x.start && x.end ? E.days(x.start, x.end) + 1 : 0))], ['Over budget', l.filter((x) => n(x.budget) && n(E.defs.trips.api.F('spent').calc(x)) > n(x.budget)).length]]; },
    fields: [{ k: 'currency', label: 'Local currency', type: 'text' }],
    quick: () => [{ label: 'Copy itinerary', icon: 'copy', run: (x) => copy((x.title || 'Trip') + (x.dest ? ' · ' + x.dest : '') + '\n' + (x.start || '') + ' → ' + (x.end || '') + '\n\n' + (x.itinerary || []).map((r) => Object.values(r).filter(Boolean).join(' · ')).join('\n'), 'Itinerary copied') }]
  });
  up('packing', {
    templates: [{ name: 'Carry-on only', data: { title: 'Carry-on', items: checklist('Passport', 'Chargers', 'Toiletries (100 ml)', '3 tops', '2 bottoms', 'Underwear', 'Headphones') } }, { name: 'Camping', data: { title: 'Camping', items: checklist('Tent', 'Sleeping bag', 'Mat', 'Stove', 'Head torch', 'First aid kit', 'Water filter') } }],
    insights: (l) => [['Items left to pack', E.sum(l, (x) => (x.items || []).filter((i) => !i.d).length)], ['Fully packed', l.filter((x) => (x.items || []).length && (x.items || []).every((i) => i.d)).length], ['Biggest list', ttl(maxBy(l, (x) => (x.items || []).length))]],
    fields: [{ k: 'bag', label: 'Bag', type: 'select', options: ['Carry-on', 'Checked', 'Backpack', 'Duffel'] }],
    quick: (it, api) => [{ label: 'Unpack all (reuse list)', icon: 'loop', run: (x) => { api.update(x.id, { items: (x.items || []).map((i) => ({ t: i.t, d: false })) }, 'Reset packing list'); refresh(); } }]
  });
  up('gifts', {
    templates: [{ name: 'Birthday gift', data: { occasion: 'Birthday', status: 'idea' } }, { name: 'Holiday gift', data: { occasion: 'Holiday', status: 'idea', date: U.today().slice(0, 4) + '-12-25' } }],
    insights: (l) => [['Upcoming in 30 days', l.filter((x) => x.date >= T() && x.date <= d(30) && x.status !== 'given').length], ['Still to buy', l.filter((x) => x.status === 'idea').length], ['Spent this year', E.money(E.sum(l.filter((x) => x.status !== 'idea' && inYear(x.date)), (x) => n(x.price)))]],
    fields: [{ k: 'budgetMax', label: 'Budget up to', type: 'money' }],
    quick: (it, api) => [{ label: 'Mark bought', icon: 'check', run: (x) => { api.update(x.id, { status: 'bought' }, 'Gift bought'); refresh(); } }]
  });
  up('vault', {
    templates: [{ name: 'Wi-Fi network', data: { category: 'Wi-Fi' } }, { name: 'Bank login', data: { category: 'Bank' } }],
    insights: (l) => [['Entries', l.length], ['Not changed in a year', l.filter((x) => !x.changed || x.changed < d(-365)).length], ['Without 2FA', l.filter((x) => x.category === 'Login' && !x.twofa).length]],
    fields: [{ k: 'twofa', label: 'Two-factor enabled', type: 'check', list: true }],
    quick: (it, api) => [{ label: 'Changed today', icon: 'check', run: (x) => { api.update(x.id, { changed: T() }, 'Password changed'); refresh(); } }]
  });

  /* =============================== HEALTH =============================== */
  up('workouts', {
    templates: [{ name: 'Push day', data: { title: 'Push day', kind: 'Strength', sets: [{ ex: 'Bench press', sets: 4, reps: 8, kg: 60 }, { ex: 'Overhead press', sets: 3, reps: 10, kg: 30 }, { ex: 'Dips', sets: 3, reps: 12, kg: 0 }] } }, { name: 'Easy run', data: { title: 'Easy run', kind: 'Run', minutes: 30, distance: 5 } }],
    insights: (l) => { const wk = l.filter((x) => x.date >= d(-6)); return [['Workouts this week', wk.length], ['Minutes this week', E.sum(wk, (x) => n(x.minutes))], ['Days since last', l.length ? age(maxBy(l, (x) => x.date || '').date) : '—']]; },
    fields: [{ k: 'pr', label: 'Personal record', type: 'check', list: true }],
    quick: (it, api) => [{ label: 'Repeat today', icon: 'loop', run: (x) => { const c = U.clone(x); ['id', 'created', 'updated', 'pr'].forEach((k) => delete c[k]); c.date = T(); const nw = api.create(c, false); location.hash = '#/workouts/' + nw.id; } }]
  });
  up('health', {
    templates: [{ name: 'Morning weigh-in', data: { title: 'Weigh-in' } }, { name: 'Blood pressure check', data: { title: 'Blood pressure' } }],
    insights: (l) => { const w = l.filter((x) => n(x.weight)).sort((a, b) => String(a.date).localeCompare(String(b.date))); const ch = w.length > 1 ? n(w[w.length - 1].weight) - n(w[0].weight) : 0; return [['Weight change', w.length > 1 ? (ch > 0 ? '+' : '') + E.num(ch, 1) : '—'], ['Average sleep (7 days)', E.num(avg(l.filter((x) => x.date >= d(-6) && n(x.sleep)), (x) => n(x.sleep)), 1) + ' h'], ['Average steps (7 days)', E.num(avg(l.filter((x) => x.date >= d(-6) && n(x.steps)), (x) => n(x.steps)), 0)]]; },
    fields: [{ k: 'bmi', label: 'BMI', type: 'number', dec: 1, calc: (it) => { const h = n(K.db.settings.heightCm) / 100; return h && n(it.weight) ? n(it.weight) / (h * h) : ''; } }],
    menu: () => [{ label: 'Set my height (for BMI)', icon: 'health', run: async () => { const v = await UI.form({ title: 'Height', ok: 'Save', fields: [{ name: 'h', label: 'Height in cm', type: 'number', value: K.db.settings.heightCm || '' }] }); if (v && v.h) { K.db.setSetting('heightCm', v.h); refresh(); } } }]
  });
  up('meds', {
    templates: [{ name: 'Daily vitamin', data: { title: 'Vitamin D', form: 'Supplement', perDay: 1, active: true } }, { name: 'Short course', data: { form: 'Tablet', perDay: 3, active: true } }],
    insights: (l) => { const F = E.defs.meds.api.F; const act = l.filter((x) => x.active); return [['Active', act.length], ['Running low (< 7 days)', act.filter((x) => n(F('left').calc(x)) < 7).length], ['Refills due in 7 days', act.filter((x) => x.refill && x.refill <= d(7)).length]]; },
    fields: [{ k: 'withFood', label: 'Take with food', type: 'check' }],
    quick: (it, api) => [{ label: 'Refilled', icon: 'plus', run: async (x) => { const v = await UI.form({ title: 'Refill ' + (x.title || ''), ok: 'Add', fields: [{ name: 'q', label: 'Doses added', type: 'number', value: 30 }] }); if (v && v.q) { api.update(x.id, { stock: n(x.stock) + v.q, refill: E.addDays(T(), Math.floor((n(x.stock) + v.q) / Math.max(1, n(x.perDay)))) }, 'Refill'); refresh(); } } }]
  });

  /* =============================== HOME =============================== */
  up('maintenance', {
    templates: [{ name: 'Boiler service', data: { title: 'Boiler service', area: 'Heating', every: 365 } }, { name: 'Smoke alarm test', data: { title: 'Test smoke alarms', area: 'Home', every: 30, steps: checklist('Press test button', 'Replace battery if weak') } }],
    insights: (l) => { const F = E.defs.maintenance.api.F; return [['Overdue', l.filter((x) => F('next').calc(x) && F('next').calc(x) < T()).length], ['Due in 30 days', l.filter((x) => { const nx = F('next').calc(x); return nx && nx >= T() && nx <= d(30); }).length], ['Spent this year', E.money(E.sum(l, (x) => E.sum((x.history || []).filter((h) => inYear(h.date)), (h) => n(h.cost))))]]; },
    fields: [{ k: 'diy', label: 'Do it myself', type: 'check' }],
    quick: (it, api) => [{ label: 'Done today', icon: 'check', run: (x) => { api.update(x.id, { last: T(), history: (x.history || []).concat({ date: T(), note: 'Done', cost: x.cost || '' }), steps: (x.steps || []).map((s2) => ({ t: s2.t, d: false })) }, 'Maintenance done'); refresh(); } }]
  });
  up('plants', {
    templates: [{ name: 'Succulent', data: { light: 'Full sun', water: 14, feed: 60 } }, { name: 'Fern', data: { light: 'Low', water: 4, feed: 30 } }],
    insights: (l) => { const F = E.defs.plants.api.F; return [['Thirsty now', l.filter((x) => F('nextWater').calc(x) && F('nextWater').calc(x) <= T()).length], ['Need feeding', l.filter((x) => n(x.feed) && (!x.fed || E.addDays(x.fed, n(x.feed)) <= T())).length], ['Rooms', new Set(l.map((x) => x.room).filter(Boolean)).size]]; },
    fields: [{ k: 'toxic', label: 'Toxic to pets', type: 'check' }],
    quick: (it, api) => [{ label: 'Fed today', icon: 'plant', run: (x) => { api.update(x.id, { fed: T() }, 'Feed plant'); refresh(); } }]
  });
  up('pets', {
    templates: [{ name: 'Puppy', data: { species: 'Dog', care: '- Vaccinations at 8, 12, 16 weeks\n- Worming monthly' } }, { name: 'Indoor cat', data: { species: 'Cat' } }],
    insights: (l) => { const F = E.defs.pets.api.F; return [['Vaccinations due in 30 days', l.filter((x) => F('nextVax').calc(x) && F('nextVax').calc(x) <= d(30)).length], ['Birthdays this month', l.filter((x) => x.birthday && x.birthday.slice(5, 7) === T().slice(5, 7)).length], ['Pets', l.length]]; },
    fields: [{ k: 'food', label: 'Food and portion', type: 'text' }],
    quick: (it, api) => [{ label: 'Log weight', icon: 'health', run: async (x) => { const v = await UI.form({ title: 'Weight for ' + (x.title || ''), ok: 'Save', fields: [{ name: 'w', label: 'Weight (kg)', type: 'number', step: 'any', value: x.weight }] }); if (v && v.w) { api.update(x.id, { weight: v.w, care: (x.care || '') + '\n- ' + T() + ': ' + v.w + ' kg' }, 'Pet weight'); refresh(); } } }]
  });
  up('vehicles', {
    templates: [{ name: 'Family car', data: { fuel: 'Petrol' } }, { name: 'Electric car', data: { fuel: 'Electric' } }],
    insights: (l) => [['Renewals in 30 days', l.filter((x) => [x.service, x.insurance, x.inspection].some((dt) => dt && dt <= d(30))).length], ['Spent this year', E.money(E.sum(l, (x) => E.sum((x.log || []).filter((r) => inYear(r.date)), (r) => n(r.cost))))], ['Total distance logged', E.num(E.sum(l, (x) => n(x.mileage)), 0)]],
    fields: [{ k: 'tyres', label: 'Tyre pressure', type: 'text' }],
    quick: (it, api) => [{ label: 'Log fuel', icon: 'car', run: async (x) => { const v = await UI.form({ title: 'Fuel up', ok: 'Log', fields: [{ name: 'c', label: 'Cost', type: 'number', step: 'any' }, { name: 'm', label: 'Odometer', type: 'number', value: x.mileage }] }); if (v && v.c) { api.update(x.id, { mileage: v.m || x.mileage, log: (x.log || []).concat({ date: T(), kind: 'Fuel', cost: v.c, miles: v.m || '' }) }, 'Log fuel'); refresh(); } } }]
  });
  up('collections', {
    templates: [{ name: 'Vinyl record', data: { category: 'Vinyl', condition: 'Very good' } }, { name: 'Trading card', data: { category: 'Cards', condition: 'Near mint' } }],
    insights: (l) => [['Items', l.length], ['Value vs paid', E.money(E.sum(l, (x) => n(x.value) - n(x.paid)))], ['Most valuable', ttl(maxBy(l, (x) => n(x.value)))]],
    fields: [{ k: 'forSale', label: 'For sale / trade', type: 'check', list: true }],
    menu: (api) => [{ label: 'Copy for-sale list', icon: 'copy', run: () => copy('For sale\n\n' + (api.all().filter((x) => x.forSale).map((x) => '- ' + x.title + (x.condition ? ' (' + x.condition + ')' : '') + (x.value ? ' ' + E.money(x.value) : '')).join('\n') || 'Nothing marked for sale'), 'List copied') }]
  });

  /* =============================== BUSINESS =============================== */
  up('clients', {
    templates: [{ name: 'New key account', data: { tier: 'key', health: 'good', since: T() } }, { name: 'Small client', data: { tier: 'small', health: 'good', since: T() } }],
    insights: (l) => [['At risk', l.filter((x) => x.health === 'risk' || x.health === 'watch').length], ['Key accounts', l.filter((x) => x.tier === 'key').length], ['No contact in 60 days', l.filter((x) => !x.lastContact || x.lastContact < d(-60)).length]],
    fields: [{ k: 'lastContact', label: 'Last contact', type: 'date' }],
    quick: (it, api) => [{ label: 'Contacted today', icon: 'chat', run: (x) => { api.update(x.id, { lastContact: T() }, 'Client contact'); refresh(); } }]
  });
  up('quotes', {
    templates: [{ name: 'Day-rate quote', data: { title: 'Consulting', items: [{ desc: 'Consulting (days)', qty: 5, price: 600 }], terms: 'Valid for 30 days. 50% upfront.' } }, { name: 'Fixed-price project', data: { title: 'Project', items: [{ desc: 'Discovery', qty: 1, price: 1500 }, { desc: 'Delivery', qty: 1, price: 6000 }], terms: 'Fixed price. Two revision rounds.' } }],
    insights: (l) => [['Expiring in 7 days', l.filter((x) => x.status === 'sent' && x.valid && x.valid <= d(7)).length], ['Average quote', E.money(avg(l, (x) => n(E.defs.quotes.api.F('total').calc(x))))], ['Sent this month', l.filter((x) => inMonth(x.date) && x.status !== 'draft').length]],
    fields: [{ k: 'followup', label: 'Follow up on', type: 'date', due: 2 }],
    quick: (it, api) => [{ label: 'Extend 30 days', icon: 'clock', run: (x) => { api.update(x.id, { valid: E.addDays(x.valid && x.valid > T() ? x.valid : T(), 30), status: x.status === 'expired' ? 'sent' : x.status }, 'Extend quote'); refresh(); } }]
  });
  up('contracts', {
    templates: [{ name: 'Mutual NDA', data: { kind: 'NDA', status: 'draft', notice: 0, end: d(730) } }, { name: 'Supplier agreement', data: { kind: 'Supplier', status: 'draft', notice: 60, autorenew: true } }],
    insights: (l) => { const F = E.defs.contracts.api.F; return [['Notice deadlines in 30 days', l.filter((x) => { const nb = F('noticeBy').calc(x); return nb && nb >= T() && nb <= d(30); }).length], ['Active value', E.money(E.sum(l.filter((x) => x.status === 'active'), (x) => n(x.value)))], ['Ending in 90 days', l.filter((x) => x.status === 'active' && x.end && x.end <= d(90)).length]]; },
    fields: [{ k: 'signed', label: 'Signed on', type: 'date' }],
    quick: (it, api) => [{ label: 'Renew 1 year', icon: 'loop', run: (x) => { api.update(x.id, { start: x.end || T(), end: E.addDays(x.end || T(), 365), status: 'active' }, 'Renew contract'); refresh(); } }]
  });
  up('purchases', {
    templates: [{ name: 'Office supplies order', data: { title: 'Office supplies', items: [{ desc: 'Paper (box)', qty: 5, price: 25 }, { desc: 'Toner', qty: 2, price: 80 }] } }, { name: 'Equipment purchase', data: { title: 'Equipment', items: [{ desc: 'Laptop', qty: 1, price: 1400 }] } }],
    insights: (l) => [['Awaiting approval', l.filter((x) => x.status === 'approval').length], ['Late deliveries', l.filter((x) => x.status === 'ordered' && x.deliver && x.deliver < T()).length], ['Spend this month', E.money(E.sum(l.filter((x) => inMonth(x.date) && x.status !== 'cancelled'), (x) => n(E.defs.purchases.api.F('total').calc(x))))]],
    fields: [{ k: 'approver', label: 'Approver', type: 'text' }],
    quick: (it, api) => [{ label: 'Approve & order', icon: 'check', run: (x) => { api.update(x.id, { status: 'ordered' }, 'Approve PO'); refresh(); } }]
  });
  up('vendors', {
    templates: [{ name: 'Software vendor', data: { category: 'Software', terms: 'Prepaid' } }, { name: 'Logistics partner', data: { category: 'Logistics', terms: 'Net 30' } }],
    insights: (l) => [['Preferred', l.filter((x) => n(x.rating) >= 4).length], ['Biggest spend', ttl(maxBy(l, (x) => n(E.defs.vendors.api.F('spend').calc(x))))], ['Reviews due', l.filter((x) => x.review && x.review <= T()).length]],
    fields: [{ k: 'review', label: 'Next vendor review', type: 'date', due: 14 }],
    quick: (it) => [{ label: 'New purchase order', icon: 'cart2', run: (x) => { const po = E.defs.purchases.api.create({ vendor: x.id, supplier: x.title }, false); location.hash = '#/purchases/' + po.id; } }]
  });
  up('assets', {
    templates: [{ name: 'Standard laptop', data: { category: 'Laptop', life: 3, status: 'use' } }, { name: 'Office chair', data: { category: 'Furniture', life: 7, status: 'use' } }],
    insights: (l) => [['Unassigned', l.filter((x) => x.status !== 'retired' && !x.assigned).length], ['Warranty ending in 60 days', l.filter((x) => x.warranty && x.warranty >= T() && x.warranty <= d(60)).length], ['Book value', E.money(E.sum(l, (x) => n(E.defs.assets.api.F('book').calc(x))))]],
    fields: [{ k: 'location', label: 'Location', type: 'text' }],
    quick: (it, api) => [{ label: 'Check in to spare', icon: 'box', run: (x) => { api.update(x.id, { assigned: '', status: 'spare' }, 'Return asset'); refresh(); } }]
  });
  up('licenses', {
    templates: [{ name: 'Per-seat SaaS', data: { seats: 10, used: 0 } }, { name: 'Single licence', data: { seats: 1, used: 1 } }],
    insights: (l) => [['Unused seats', E.sum(l, (x) => Math.max(0, n(x.seats) - n(x.used)))], ['Wasted cost', E.money(E.sum(l, (x) => (n(x.seats) ? n(x.cost) / n(x.seats) : 0) * Math.max(0, n(x.seats) - n(x.used))))], ['Renewing in 30 days', l.filter((x) => x.renewal && x.renewal <= d(30)).length]],
    fields: [{ k: 'users', label: 'Assigned users', type: 'longtext', rows: 2 }],
    quick: (it, api) => [{ label: 'Right-size seats', icon: 'check', run: (x) => { api.update(x.id, { seats: Math.max(n(x.used), 1) }, 'Right-size licence'); UI.toast('Seats set to ' + Math.max(n(x.used), 1)); refresh(); } }]
  });
  up('domains', {
    templates: [{ name: 'Main website', data: { purpose: 'Main site', autorenew: true } }, { name: 'Campaign domain', data: { purpose: 'Redirect' } }],
    insights: (l) => [['Expiring in 60 days', l.filter((x) => x.expires && x.expires <= d(60)).length], ['SSL expiring in 30 days', l.filter((x) => x.ssl && x.ssl <= d(30)).length], ['Not on auto-renew', l.filter((x) => !x.autorenew).length]],
    fields: [{ k: 'locked', label: 'Transfer lock on', type: 'check' }],
    quick: (it, api) => [{ label: 'Renewed 1 year', icon: 'loop', run: (x) => { api.update(x.id, { expires: E.addDays(x.expires || T(), 365) }, 'Renew domain'); refresh(); } }]
  });
  up('shipments', {
    templates: [{ name: 'Inbound stock', data: { direction: 'in', status: 'transit' } }, { name: 'Customer order', data: { direction: 'out', status: 'label' } }],
    insights: (l) => [['In transit', l.filter((x) => ['transit', 'out'].includes(x.status)).length], ['Late', l.filter((x) => x.status !== 'delivered' && x.eta && x.eta < T()).length], ['Problems', l.filter((x) => x.status === 'problem').length]],
    fields: [{ k: 'order', label: 'Order / reference', type: 'text', list: true }],
    quick: (it, api) => [{ label: 'Delivered', icon: 'check', run: (x) => { api.update(x.id, { status: 'delivered', eta: x.eta || T() }, 'Delivered'); refresh(); } }]
  });
  up('campaigns', {
    templates: [{ name: 'Newsletter push', data: { channel: 'Email', status: 'planned', brief: '## Audience\n\n## Message\n\n## CTA\n' } }, { name: 'Paid social test', data: { channel: 'Social ads', status: 'planned', budget: 500 } }],
    insights: (l) => { const F = E.defs.campaigns.api.F; return [['Best ROI', ttl(maxBy(l.filter((x) => n(x.spend)), (x) => n(F('roi').calc(x))))], ['Budget left', E.money(E.sum(l.filter((x) => x.status !== 'done'), (x) => n(x.budget) - n(x.spend)))], ['Lead → customer', pct(E.sum(l, (x) => n(x.conv)), E.sum(l, (x) => n(x.leads)))]]; },
    fields: [{ k: 'utm', label: 'UTM campaign tag', type: 'text' }],
    quick: () => [{ label: 'Copy tracking link', icon: 'copy', run: async (x) => { const v = await UI.prompt('Landing page URL', 'https://example.com/', { title: 'Tracking link', ok: 'Copy' }); if (v) copy(v + (v.includes('?') ? '&' : '?') + 'utm_source=' + encodeURIComponent(String(x.channel || 'other').toLowerCase().replace(/\s+/g, '-')) + '&utm_campaign=' + encodeURIComponent(x.utm || String(x.title || '').toLowerCase().replace(/\s+/g, '-')), 'Tracking link copied'); } }]
  });
  up('content', {
    templates: [{ name: 'Blog post', data: { channel: 'Blog', status: 'idea', body: '# Title\n\n## Hook\n\n## Main points\n\n## Call to action\n' } }, { name: 'LinkedIn post', data: { channel: 'LinkedIn', status: 'idea' } }],
    insights: (l) => [['Scheduled next 14 days', l.filter((x) => x.date >= T() && x.date <= d(14)).length], ['Published this month', l.filter((x) => x.status === 'published' && inMonth(x.date)).length], ['Ideas in backlog', l.filter((x) => x.status === 'idea').length]],
    fields: [{ k: 'hashtags', label: 'Hashtags', type: 'text' }],
    quick: (it, api) => [{ label: 'Repurpose', icon: 'copy', run: async (x) => { const v = await UI.form({ title: 'Repurpose for another channel', ok: 'Create', fields: [{ name: 'c', label: 'Channel', type: 'select', options: ['Blog', 'Newsletter', 'LinkedIn', 'Instagram', 'X', 'YouTube', 'Podcast'] }] }); if (v) { const c = api.create({ title: x.title, channel: v.c, status: 'draft', body: x.body, campaign: x.campaign }, false); K.db.link('content:' + x.id, 'content:' + c.id); location.hash = '#/content/' + c.id; } } }]
  });
  up('events2', {
    templates: [{ name: 'Team offsite', data: { title: 'Team offsite', todo: checklist('Book venue', 'Send invites', 'Plan agenda', 'Order catering', 'Arrange travel') } }, { name: 'Birthday party', data: { title: 'Birthday party', todo: checklist('Invite guests', 'Cake', 'Decorations', 'Playlist') } }],
    insights: (l) => { const next = minBy(l.filter((x) => x.date >= T()), (x) => x.date); return [['Next event', next ? next.title + ' in ' + E.days(T(), next.date) + ' days' : '—'], ['Open to-dos', E.sum(l.filter((x) => x.status !== 'done'), (x) => (x.todo || []).length - ck(x.todo))], ['Over budget', l.filter((x) => n(x.budget) && n(E.defs.events2.api.F('costs').calc(x)) > n(x.budget)).length]]; },
    fields: [{ k: 'dress', label: 'Dress code', type: 'text' }],
    quick: () => [{ label: 'Copy invitation', icon: 'copy', run: (x) => copy('You are invited: ' + (x.title || '') + '\n' + (x.date ? U.fmtDay(x.date) : '') + (x.time ? ' at ' + x.time : '') + (x.venue ? '\n' + x.venue : '') + (x.dress ? '\nDress code: ' + x.dress : '') + '\n\nPlease RSVP.', 'Invitation copied') }]
  });

  /* =============================== TEAMS =============================== */
  up('sprints', {
    templates: [{ name: 'Two-week sprint', data: { start: T(), end: d(13), status: 'planned', capacity: 30 } }, { name: 'One-week sprint', data: { start: T(), end: d(6), status: 'planned', capacity: 15 } }],
    insights: (l) => { const closed = l.filter((x) => x.status === 'closed'); const done = (x) => E.sum((x.stories || []).filter((s2) => s2.done), (s2) => n(s2.pts)); return [['Velocity (avg of closed)', E.num(avg(closed, done), 1)], ['Active sprint left', (() => { const a = l.find((x) => x.status === 'active'); return a ? E.sum((a.stories || []).filter((s2) => !s2.done), (s2) => n(s2.pts)) + ' pts' : '—'; })()], ['Overcommitted', l.filter((x) => n(x.capacity) && n(E.defs.sprints.api.F('committed').calc(x)) > n(x.capacity)).length]]; },
    fields: [{ k: 'review', label: 'Sprint review notes', type: 'longtext', rows: 2 }],
    quick: (it, api) => [{ label: 'Close & carry over', icon: 'sprint', run: (x) => { const left = (x.stories || []).filter((s2) => !s2.done); api.update(x.id, { status: 'closed' }, 'Close sprint'); if (left.length) { const nx = api.create({ title: 'Sprint after ' + (x.title || ''), start: E.addDays(x.end || T(), 1), end: E.addDays(x.end || T(), 1 + Math.max(6, E.days(x.start || T(), x.end || T()))), status: 'planned', capacity: x.capacity, team: x.team, stories: U.clone(left) }, false); location.hash = '#/sprints/' + nx.id; UI.toast(left.length + ' stories carried over'); } else refresh(); } }]
  });
  up('standups', {
    templates: [{ name: 'Normal day', data: { mood: 'ok', yesterday: '', today: '' } }, { name: 'Blocked', data: { mood: 'stuck', blockers: 'Waiting on: ' } }],
    insights: (l) => [['Updates today', l.filter((x) => x.date === T()).length], ['Blocked this week', l.filter((x) => x.date >= d(-6) && String(x.blockers || '').trim()).length], ['Stuck mood (7 days)', l.filter((x) => x.date >= d(-6) && x.mood === 'stuck').length]],
    fields: [{ k: 'person', label: 'Person', type: 'text', list: true }],
    menu: (api) => [{ label: 'Start today from yesterday', icon: 'loop', run: () => { const last = maxBy(api.all().filter((x) => x.date < T()), (x) => x.date || ''); const it = api.create({ title: 'Standup', date: T(), person: last ? last.person : '', yesterday: last ? last.today || '' : '' }, false); location.hash = '#/standups/' + it.id; } }]
  });
  up('retros', {
    templates: [{ name: 'Start / Stop / Continue', data: { format: 'Start / Stop / Continue' } }, { name: '4Ls', data: { format: '4Ls' } }],
    insights: (l) => [['Average score', E.num(avg(l.filter((x) => n(x.score)), (x) => n(x.score)), 1)], ['Open actions', E.sum(l, (x) => (x.actions || []).filter((a) => !a.d).length)], ['Actions completed', pct(E.sum(l, (x) => ck(x.actions)), E.sum(l, (x) => (x.actions || []).length))]],
    fields: [{ k: 'facilitator', label: 'Facilitator', type: 'text' }],
    quick: () => [{ label: 'Copy summary', icon: 'copy', run: (x) => copy('Retro: ' + (x.title || '') + ' (' + (x.date || '') + ')\n\nWent well:\n' + (x.good || []).map((a) => '- ' + a.t).join('\n') + '\n\nImprove:\n' + (x.improve || []).map((a) => '- ' + a.t).join('\n') + '\n\nActions:\n' + (x.actions || []).map((a) => '- [' + (a.d ? 'x' : ' ') + '] ' + a.t).join('\n'), 'Summary copied') }]
  });
  up('decisions', {
    templates: [{ name: 'Architecture decision (ADR)', data: { status: 'proposed', impact: 'high', context: '## Context\n\n## Constraints\n', options: '1. \n2. \n3. ', outcome: '## Decision\n\n## Consequences\n' } }, { name: 'Small team decision', data: { status: 'decided', impact: 'low', date: T() } }],
    insights: (l) => [['Awaiting decision', l.filter((x) => x.status === 'proposed').length], ['Reviews due', l.filter((x) => x.status === 'decided' && x.review && x.review <= T()).length], ['Reversed', l.filter((x) => x.status === 'reversed').length]],
    fields: [{ k: 'stakeholders', label: 'Stakeholders consulted', type: 'text' }],
    quick: (it, api) => [{ label: 'Mark decided', icon: 'gavel', run: (x) => { api.update(x.id, { status: 'decided', date: x.date || T(), review: x.review || d(90) }, 'Decide'); refresh(); } }]
  });
  up('sops', {
    templates: [{ name: 'Month-end close', data: { area: 'Finance', every: 'Monthly', steps: checklist('Reconcile bank', 'Send invoices', 'Chase overdue', 'Run payroll report', 'Archive receipts') } }, { name: 'New laptop setup', data: { area: 'Operations', every: 'As needed', steps: checklist('Update OS', 'Install apps', 'Enable disk encryption', 'Add to device list') } }],
    insights: (l) => [['Procedures', l.length], ['Not run in a year', l.filter((x) => !(x.runs || []).some((r) => r.date >= d(-365))).length], ['Runs this month', E.sum(l, (x) => (x.runs || []).filter((r) => inMonth(r.date)).length)]],
    fields: [{ k: 'minutes', label: 'Typical time', type: 'number', dec: 0, unit: 'min' }],
    quick: () => [{ label: 'Copy as checklist', icon: 'copy', run: (x) => copy((x.title || '') + '\n' + (x.steps || []).map((s2) => '- [ ] ' + s2.t).join('\n'), 'Checklist copied') }]
  });
  up('team', {
    templates: [{ name: 'New engineer', data: { dept: 'Engineering', started: T() } }, { name: 'Contractor', data: { dept: 'Operations', started: T(), bio: 'Contract ends: ' } }],
    insights: (l) => { const by = {}; l.forEach((x) => (by[x.dept || 'None'] = (by[x.dept || 'None'] || 0) + 1)); const t = Object.entries(by).sort((a, b) => b[1] - a[1])[0]; return [['People', l.length], ['Largest team', t ? t[0] + ' (' + t[1] + ')' : '—'], ['Work anniversaries this month', l.filter((x) => x.started && x.started.slice(5, 7) === T().slice(5, 7) && x.started.slice(0, 4) < T().slice(0, 4)).length]]; },
    fields: [{ k: 'birthday', label: 'Birthday', type: 'date' }],
    quick: () => [{ label: 'Copy contact card', icon: 'copy', run: (x) => copy([x.title, x.role, x.dept, x.email, x.phone, x.location, x.tz].filter(Boolean).join('\n'), 'Contact copied') }]
  });
  up('timeoff', {
    templates: [{ name: 'Week of vacation', data: { kind: 'Vacation', start: d(30), end: d(34) } }, { name: 'Sick day', data: { kind: 'Sick', start: T(), end: T(), status: 'approved' } }],
    insights: (l) => { const F = E.defs.timeoff.api.F; const ok = l.filter((x) => x.status === 'approved' && inYear(x.start)); return [['Approved days this year', E.sum(ok, (x) => n(F('days').calc(x)))], ['Pending requests', l.filter((x) => x.status === 'requested').length], ['Out today', l.filter((x) => x.status === 'approved' && x.start <= T() && x.end >= T()).map((x) => x.title).join(', ') || 'nobody']]; },
    fields: [{ k: 'halfDay', label: 'Half day', type: 'check' }],
    quick: (it, api) => [{ label: 'Decline', icon: 'close', run: (x) => { api.update(x.id, { status: 'declined' }, 'Decline'); refresh(); } }]
  });
  up('onboarding', {
    templates: [{ name: 'Engineer onboarding', data: { steps: checklist('Laptop and accounts', 'Dev environment', 'First pull request', 'Meet the team', 'Shadow on-call', '30-day check-in') } }, { name: 'Sales onboarding', data: { steps: checklist('CRM access', 'Product training', 'Shadow 3 calls', 'Pitch practice', 'First solo call') } }],
    insights: (l) => [['In progress', l.filter((x) => x.status !== 'done').length], ['Starting in 14 days', l.filter((x) => x.start >= T() && x.start <= d(14)).length], ['Average completion', Math.round(avg(l, (x) => ((x.steps || []).length ? (ck(x.steps) / x.steps.length) * 100 : 0))) + '%']],
    fields: [{ k: 'checkin', label: '30-day check-in', type: 'date', def: () => d(30), due: 3 }],
    quick: (it, api) => [{ label: 'Next step done', icon: 'check', run: (x) => { const s2 = U.clone(x.steps || []); const i = s2.findIndex((a) => !a.d); if (i < 0) return UI.toast('All steps done'); s2[i].d = true; api.update(x.id, { steps: s2, status: s2.every((a) => a.d) ? 'done' : x.status }, 'Onboarding step'); refresh(); } }]
  });

  /* =============================== STUDIO =============================== */
  up('writing', {
    templates: [{ name: 'NaNoWriMo novel', data: { genre: 'Novel', status: 'drafting', goal: 50000, deadline: U.today().slice(0, 4) + '-11-30' } }, { name: 'Short story', data: { genre: 'Short story', status: 'outline', goal: 5000 } }],
    insights: (l) => { const F = E.defs.writing.api.F; return [['Words in progress', E.num(E.sum(l.filter((x) => !['published'].includes(x.status)), (x) => n(F('words').calc(x))), 0)], ['Closest to goal', ttl(maxBy(l.filter((x) => n(F('progress').calc(x)) < 100), (x) => n(F('progress').calc(x))))], ['Deadlines in 30 days', l.filter((x) => x.deadline && x.deadline >= T() && x.deadline <= d(30)).length]]; },
    fields: [{ k: 'pov', label: 'Point of view / tense', type: 'text' }],
    quick: (it, api) => [{ label: 'Log today’s words', icon: 'pen', run: async (x) => { const v = await UI.form({ title: 'Words written today', ok: 'Log', fields: [{ name: 'w', label: 'Words', type: 'number' }, { name: 'c', label: 'Chapter', type: 'text' }] }); if (v && v.w) { api.update(x.id, { chapters: (x.chapters || []).concat({ title: v.c || 'Session ' + T(), words: v.w, stage: 'Draft' }) }, 'Log words'); refresh(); } } }]
  });
  up('podcast', {
    templates: [{ name: 'Interview episode', data: { status: 'idea', questions: '1. How did you get started?\n2. What surprised you?\n3. Biggest mistake?\n4. Advice for listeners?' } }, { name: 'Solo episode', data: { status: 'idea', questions: '- Intro\n- Main idea\n- Story\n- Takeaway' } }],
    insights: (l) => [['Published', l.filter((x) => x.status === 'published').length], ['Next to publish', ttl(minBy(l.filter((x) => x.publish >= T() && x.status !== 'published'), (x) => x.publish))], ['Average length', E.num(avg(l.filter((x) => n(x.length)), (x) => n(x.length)), 0) + ' min']],
    fields: [{ k: 'downloads', label: 'Downloads', type: 'number', dec: 0, sum: true }],
    quick: () => [{ label: 'Copy guest invite', icon: 'copy', run: (x) => copy('Hi ' + ((x.guest || '').split(' ')[0] || '') + ',\n\nI host ' + (x.show || 'a podcast') + ' and would love to have you on to talk about “' + (x.title || '') + '”. Recording takes about an hour, remotely.' + (x.record ? ' Would ' + U.fmtDay(x.record) + ' work?' : '') + '\n\nThanks!', 'Invite copied') }]
  });
  up('videos', {
    templates: [{ name: 'Tutorial', data: { platform: 'YouTube', length: 10, script: '## Hook (0:00)\n\n## Problem\n\n## Steps\n\n## Recap and CTA\n' } }, { name: 'Short', data: { platform: 'Shorts', length: 1, script: 'Hook in 2 seconds:\n\nPayoff:\n' } }],
    insights: (l) => [['Total views', E.num(E.sum(l, (x) => n(x.views)), 0)], ['Best video', ttl(maxBy(l, (x) => n(x.views)))], ['In production', l.filter((x) => !['idea', 'published'].includes(x.status)).length]],
    fields: [{ k: 'thumb', label: 'Thumbnail text', type: 'text' }],
    quick: () => [{ label: 'Copy description', icon: 'copy', run: (x) => copy((x.title || '') + '\n\n' + (x.hook || '') + '\n\nChapters:\n' + String(x.script || '').split('\n').filter((s2) => /^#+\s/.test(s2)).map((s2) => '- ' + s2.replace(/^#+\s*/, '')).join('\n'), 'Description copied') }]
  });
  up('songs', {
    templates: [{ name: 'Verse / chorus chart', data: { status: 'learning', chart: '[Verse]\nC        G        Am       F\n\n[Chorus]\nF        G        C\n' } }, { name: '12-bar blues', data: { key: 'A', status: 'learning', chart: 'A  A  A  A\nD  D  A  A\nE  D  A  E' } }],
    insights: (l) => [['Mastered', l.filter((x) => x.status === 'mastered').length], ['Learning', l.filter((x) => x.status === 'learning').length], ['Most common key', (() => { const by = {}; l.forEach((x) => x.key && (by[x.key] = (by[x.key] || 0) + 1)); const t = Object.entries(by).sort((a, b) => b[1] - a[1])[0]; return t ? t[0] : '—'; })()]],
    fields: [{ k: 'practised', label: 'Last practised', type: 'date' }],
    quick: (it, api) => [{ label: 'Practised today', icon: 'music', run: (x) => { api.update(x.id, { practised: T() }, 'Practise'); refresh(); } }]
  });
  up('palettes', {
    templates: [{ name: 'Monochrome blue', data: { title: 'Mono blue', colors: [{ name: '900', hex: '#0b1f4d', role: 'Text' }, { name: '600', hex: '#2f5bea', role: 'Primary' }, { name: '300', hex: '#9db4f5', role: 'Secondary' }, { name: '50', hex: '#eef2fd', role: 'Background' }] } }, { name: 'Status colours', data: { title: 'Status', colors: [{ name: 'Success', hex: '#0f9d76', role: 'Success' }, { name: 'Warning', hex: '#d97706', role: 'Warning' }, { name: 'Danger', hex: '#dc2626', role: 'Danger' }] } }],
    insights: (l) => [['Palettes', l.length], ['Colours', E.sum(l, (x) => (x.colors || []).length)], ['Largest', ttl(maxBy(l, (x) => (x.colors || []).length))]],
    fields: [{ k: 'font', label: 'Paired typeface', type: 'text' }],
    quick: () => [{ label: 'Copy as JSON', icon: 'copy', run: (x) => copy(JSON.stringify(Object.fromEntries((x.colors || []).map((c, i) => [c.name || 'color' + (i + 1), c.hex])), null, 2), 'JSON copied') }]
  });
  up('prompts', {
    templates: [{ name: 'Rewrite for clarity', data: { category: 'Writing', prompt: 'Rewrite the following to be clear and concise for {{audience}}. Keep the meaning.\n\n{{text}}' } }, { name: 'Code review', data: { category: 'Coding', prompt: 'Review this {{language}} code for bugs, readability and edge cases. List issues by severity.\n\n{{code}}' } }],
    insights: (l) => [['Most used', ttl(maxBy(l, (x) => n(x.uses)))], ['Never used', l.filter((x) => !n(x.uses)).length], ['Total uses', E.sum(l, (x) => n(x.uses))]],
    fields: [{ k: 'model', label: 'Works best with', type: 'text' }],
    quick: (it, api) => [{ label: 'Duplicate as variant', icon: 'copy', run: (x) => { const c = api.create({ title: (x.title || '') + ' (variant)', category: x.category, prompt: x.prompt }, false); location.hash = '#/prompts/' + c.id; } }]
  });

  /* =============================== KNOWLEDGE (v4) =============================== */
  up('vocabulary', {
    templates: [{ name: 'Verb', data: { pos: 'Verb', status: 'new' } }, { name: 'Phrase', data: { pos: 'Phrase', status: 'new' } }],
    insights: (l) => [['Due for review (not seen in 3 days)', l.filter((x) => x.status !== 'mastered' && (!x.lastSeen || x.lastSeen < d(-3))).length], ['Added this week', l.filter((x) => (x.created || 0) > Date.now() - 7 * 864e5).length], ['Mastered', pct(l.filter((x) => x.status === 'mastered').length, l.length)]],
    fields: [{ k: 'gender', label: 'Grammatical gender', type: 'select', options: ['Masculine', 'Feminine', 'Neuter', 'n/a'] }],
    quick: (it, api) => [{ label: 'Reset to new', icon: 'loop', run: (x) => { api.update(x.id, { status: 'new', seen: 0, correct: 0 }, 'Reset word'); refresh(); } }]
  });
  up('study', {
    templates: [{ name: 'Final exam', data: { goal: 30, exam: d(28) } }, { name: 'Quiz', data: { goal: 4, exam: d(7) } }],
    insights: (l) => { const F = E.defs.study.api.F; const wk = E.sum(l, (x) => E.sum((x.sessions || []).filter((s2) => s2.date >= d(-6)), (s2) => n(s2.min))); return [['Studied last 7 days', E.num(wk / 60, 1) + ' h'], ['Next exam', (() => { const x = minBy(l.filter((y) => y.exam >= T() && y.status !== 'done'), (y) => y.exam); return x ? x.title + ' in ' + E.days(T(), x.exam) + ' days' : '—'; })()], ['Behind schedule', l.filter((x) => x.status !== 'done' && n(F('perDay').calc(x)) > 3).length]]; },
    fields: [{ k: 'room', label: 'Exam room / format', type: 'text' }],
    quick: (it, api) => [{ label: 'Mark exam taken', icon: 'check', run: (x) => { api.update(x.id, { status: 'done' }, 'Exam taken'); refresh(); } }]
  });
  up('grades', {
    templates: [{ name: '3-credit course', data: { credits: 3, grade: 'In progress' } }, { name: '4-credit lab course', data: { credits: 4, grade: 'In progress' } }],
    insights: (l) => [['Courses in progress', l.filter((x) => x.grade === 'In progress').length], ['Best grade', ttl(maxBy(l.filter((x) => n(E.defs.grades.api.F('points').calc(x))), (x) => n(E.defs.grades.api.F('points').calc(x)) / (n(x.credits) || 1)))], ['Terms', new Set(l.map((x) => x.term).filter(Boolean)).size]],
    fields: [{ k: 'target', label: 'Target grade', type: 'select', options: ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C'] }],
    menu: (api) => [{ label: 'What GPA if…', icon: 'calc', run: async () => { const v = await UI.form({ title: 'Projected GPA', ok: 'Calculate', fields: [{ name: 'g', label: 'Grade for every in-progress course', type: 'select', options: ['A', 'A-', 'B+', 'B', 'B-', 'C'] }] }); if (!v) return; const GP = { A: 4, 'A-': 3.7, 'B+': 3.3, B: 3, 'B-': 2.7, C: 2, 'A+': 4, 'C+': 2.3, 'C-': 1.7, 'D+': 1.3, D: 1, F: 0 }; const l = api.all().map((x) => Object.assign({}, x, { grade: x.grade === 'In progress' ? v.g : x.grade })).filter((x) => GP[x.grade] != null && n(x.credits)); const cr = E.sum(l, (x) => n(x.credits)); UI.toast('Projected GPA: ' + (cr ? (E.sum(l, (x) => n(x.credits) * GP[x.grade]) / cr).toFixed(2) : '—'), { ms: 4000 }); } }]
  });
  up('assignments', {
    templates: [{ name: 'Essay', data: { kind: 'Essay', weight: 20, parts: checklist('Research', 'Outline', 'Draft', 'Edit', 'References') } }, { name: 'Lab report', data: { kind: 'Lab', weight: 10, parts: checklist('Run experiment', 'Analyse data', 'Write up') } }],
    insights: (l) => [['Due in 3 days', l.filter((x) => ['todo', 'doing'].includes(x.status) && x.due && x.due <= d(3)).length], ['Average result', E.num(avg(l.filter((x) => E.defs.assignments.api.F('pct').calc(x) !== ''), (x) => n(E.defs.assignments.api.F('pct').calc(x))), 1) + '%'], ['Submitted on time', pct(l.filter((x) => x.submitted && x.due && x.submitted <= x.due).length, l.filter((x) => x.submitted).length)]],
    fields: [{ k: 'submitted', label: 'Submitted on', type: 'date' }],
    quick: (it, api) => [{ label: 'Submit', icon: 'check', run: (x) => { api.update(x.id, { status: 'submitted', submitted: T() }, 'Submit'); refresh(); } }]
  });
  up('familytree', {
    templates: [{ name: 'Ancestor (unknown dates)', data: { gender: 'Unknown', bio: 'Sources:\n- ' } }, { name: 'Living relative', data: { bio: '' } }],
    insights: (l) => [['People', l.length], ['Oldest recorded', ttl(minBy(l.filter((x) => x.born), (x) => x.born))], ['Missing birth date', l.filter((x) => !x.born).length]],
    fields: [{ k: 'birthName', label: 'Birth name', type: 'text' }],
    quick: (it, api) => [{ label: 'Add child', icon: 'userplus', run: (x) => { const c = api.create({ title: '', parent1: x.id, parent2: x.spouse || '' }, false); location.hash = '#/familytree/' + c.id; } }]
  });
  up('matrix', {
    templates: [{ name: 'Choose a tool', data: { criteria: [{ name: 'Cost', weight: 4 }, { name: 'Ease of use', weight: 3 }, { name: 'Features', weight: 3 }, { name: 'Support', weight: 2 }], options: [{ name: 'Option A' }, { name: 'Option B' }] } }, { name: 'Job offer', data: { criteria: [{ name: 'Salary', weight: 4 }, { name: 'Growth', weight: 4 }, { name: 'Team', weight: 3 }, { name: 'Commute', weight: 2 }, { name: 'Benefits', weight: 2 }], options: [{ name: 'Offer 1' }, { name: 'Offer 2' }] } }],
    insights: (l) => [['Open decisions', l.filter((x) => x.status === 'open').length], ['Due in 7 days', l.filter((x) => x.status === 'open' && x.by && x.by <= d(7)).length], ['Decided', l.filter((x) => x.status === 'decided').length]],
    fields: [{ k: 'gut', label: 'Gut feeling pick', type: 'text' }],
    quick: (it, api) => [{ label: 'Decide on leader', icon: 'gavel', run: (x) => { const w = E.defs.matrix.api.F('winner').calc(x); if (!w) return UI.toast('Score the options first'); api.update(x.id, { status: 'decided', outcome: (x.outcome || '') + '\n\n**Chose ' + w + '** on ' + T() + (x.gut && x.gut !== w ? ' (gut said ' + x.gut + ')' : '') }, 'Decide'); refresh(); } }]
  });

  /* =============================== LIFESTYLE =============================== */
  up('wishlist', {
    templates: [{ name: 'Gadget', data: { category: 'Tech', priority: 'b' } }, { name: 'Experience', data: { category: 'Experience', priority: 'c' } }],
    insights: (l) => [['Cheapest wanted', ttl(minBy(l.filter((x) => x.status === 'want' && n(x.price)), (x) => n(x.price)))], ['Must-haves total', E.money(E.sum(l.filter((x) => x.priority === 'a' && ['want', 'saving'].includes(x.status)), (x) => n(x.price)))], ['Waiting 30+ days', l.filter((x) => x.status === 'want' && (x.created || 0) < Date.now() - 30 * 864e5).length]],
    fields: [{ k: 'salePrice', label: 'Wait for price below', type: 'money' }],
    quick: (it, api) => [{ label: 'Bought it', icon: 'check', run: (x) => { api.update(x.id, { status: 'bought' }, 'Bought'); refresh(); } }]
  });
  up('restaurants', {
    templates: [{ name: 'Date night spot', data: { status: 'try', price: '3' } }, { name: 'Quick lunch', data: { status: 'try', price: '1' } }],
    insights: (l) => [['To try', l.filter((x) => x.status === 'try').length], ['Visits this year', E.sum(l, (x) => (x.visits || []).filter((v) => inYear(v.date)).length)], ['Not visited in 6 months (favourites)', l.filter((x) => x.status === 'fav' && (!E.defs.restaurants.api.F('last').calc(x) || E.defs.restaurants.api.F('last').calc(x) < d(-182))).length]],
    fields: [{ k: 'booking', label: 'Booking needed', type: 'check' }],
    quick: (it, api) => [{ label: 'Log visit today', icon: 'plus', run: (x) => { api.update(x.id, { visits: (x.visits || []).concat({ date: T() }), status: x.status === 'try' ? 'been' : x.status }, 'Log visit'); refresh(); } }]
  });
  up('bucketlist', {
    templates: [{ name: 'Big trip', data: { category: 'Travel', steps: checklist('Choose dates', 'Save money', 'Book travel', 'Go!') } }, { name: 'Learn a skill', data: { category: 'Learning', steps: checklist('Find a class', 'Practise weekly', 'Show someone') } }],
    insights: (l) => [['Next target', ttl(minBy(l.filter((x) => x.status !== 'done' && x.target), (x) => x.target))], ['Cost of remaining', E.money(E.sum(l.filter((x) => x.status !== 'done'), (x) => n(x.cost)))], ['Done', pct(l.filter((x) => x.status === 'done').length, l.length)]],
    fields: [{ k: 'with', label: 'With whom', type: 'text' }],
    quick: (it, api) => [{ label: 'Achieved!', icon: 'rocket', run: (x) => { api.update(x.id, { status: 'done', doneOn: x.doneOn || T() }, 'Achieved'); UI.toast('Amazing! 🎉'); refresh(); } }]
  });
  up('tastings', {
    templates: [{ name: 'Wine tasting', data: { kind: 'Wine', notes: '**Appearance:**\n\n**Nose:**\n\n**Palate:**\n\n**Finish:**' } }, { name: 'Coffee cupping', data: { kind: 'Coffee', notes: '**Aroma:**\n\n**Acidity:**\n\n**Body:**\n\n**Aftertaste:**' } }],
    insights: (l) => [['Buy again', l.filter((x) => x.again).length], ['Best value (rating ÷ price)', ttl(maxBy(l.filter((x) => n(x.price) && n(x.rating)), (x) => n(x.rating) / n(x.price)))], ['Top flavour', (() => { const by = {}; l.forEach((x) => (x.flavours || []).forEach((f) => (by[f] = (by[f] || 0) + 1))); const t = Object.entries(by).sort((a, b) => b[1] - a[1])[0]; return t ? t[0] : '—'; })()]],
    fields: [{ k: 'pairing', label: 'Food pairing', type: 'text' }],
    menu: (api) => [{ label: 'Copy shopping list (buy again)', icon: 'cart2', run: () => copy('Buy again\n\n' + (api.all().filter((x) => x.again).map((x) => '- ' + x.title + (x.producer ? ' — ' + x.producer : '') + (x.price ? ' (' + E.money(x.price) + ')' : '')).join('\n') || 'Nothing marked'), 'List copied') }]
  });
  up('games', {
    templates: [{ name: 'Board game night', data: { players: [{ name: '', score: '' }, { name: '', score: '' }, { name: '', score: '' }, { name: '', score: '' }] } }, { name: 'Golf round', data: { lowWins: true, players: [{ name: '', score: '' }, { name: '', score: '' }] } }],
    insights: (l) => [['Games played', l.length], ['This month', l.filter((x) => inMonth(x.date)).length], ['Most played', (() => { const by = {}; l.forEach((x) => (by[x.title] = (by[x.title] || 0) + 1)); const t = Object.entries(by).sort((a, b) => b[1] - a[1])[0]; return t ? t[0] : '—'; })()]],
    fields: [{ k: 'duration', label: 'Play time', type: 'number', dec: 0, unit: 'min' }],
    quick: (it, api) => [{ label: 'Rematch', icon: 'loop', run: (x) => { const c = api.create({ title: x.title, date: T(), lowWins: x.lowWins, place: x.place, players: (x.players || []).map((p) => ({ name: p.name, score: '' })) }, false); location.hash = '#/games/' + c.id; } }]
  });
  up('hikes', {
    templates: [{ name: 'Day hike', data: { status: 'wish', difficulty: 'moderate' } }, { name: 'Family walk', data: { status: 'wish', difficulty: 'easy' } }],
    insights: (l) => { const h = l.filter((x) => x.status === 'done'); return [['Longest', ttl(maxBy(h, (x) => n(x.distance)))], ['This year', E.num(E.sum(h.filter((x) => inYear(x.date)), (x) => n(x.distance)), 1) + ' km'], ['On the wish list', l.filter((x) => x.status === 'wish').length]]; },
    fields: [{ k: 'weather', label: 'Weather', type: 'text' }],
    quick: () => [{ label: 'Copy trip plan', icon: 'copy', run: (x) => copy('Hiking ' + (x.title || '') + (x.area ? ' (' + x.area + ')' : '') + (x.date ? ' on ' + x.date : '') + '\n' + E.num(x.distance, 1) + ' km, ' + E.num(x.elevation, 0) + ' m up' + (x.hours ? ', about ' + x.hours + ' h' : '') + (x.url ? '\nRoute: ' + x.url : '') + '\nBack by: ', 'Plan copied (leave with someone)') }]
  });
  up('meditation', {
    templates: [{ name: '5-minute breather', data: { minutes: 5, kind: 'Breath' } }, { name: '20-minute body scan', data: { minutes: 20, kind: 'Body scan' } }],
    insights: (l) => [['Sessions this month', l.filter((x) => inMonth(x.date)).length], ['Average session', E.num(avg(l, (x) => n(x.minutes)), 0) + ' min'], ['Favourite practice', (() => { const by = {}; l.forEach((x) => x.kind && (by[x.kind] = (by[x.kind] || 0) + 1)); const t = Object.entries(by).sort((a, b) => b[1] - a[1])[0]; return t ? t[0] : '—'; })()]],
    fields: [{ k: 'place', label: 'Where', type: 'text' }],
    menu: (api) => [{ label: 'Log 10 minutes now', icon: 'plus', run: () => { api.create({ title: 'Session', date: T(), minutes: 10 }, false); UI.toast('Logged 10 minutes'); } }]
  });
  up('babylog', {
    templates: [{ name: 'Bottle feed', data: { kind: 'Feed', side: 'Bottle', amount: 120 } }, { name: 'Nap', data: { kind: 'Sleep' } }],
    insights: (l) => { const y = l.filter((x) => x.date === d(-1)); return [['Feeds yesterday', y.filter((x) => x.kind === 'Feed').length], ['Milk yesterday', E.num(E.sum(y.filter((x) => x.kind === 'Feed'), (x) => n(x.amount)), 0) + ' ml'], ['Last diaper', (() => { const x = maxBy(l.filter((z) => z.kind === 'Diaper'), (z) => (z.date || '') + (z.time || '')); return x ? (x.date === T() ? 'today ' : x.date + ' ') + (x.time || '') : '—'; })()]]; },
    fields: [{ k: 'temp', label: 'Temperature', type: 'number', dec: 1, unit: '°C', when: (it) => ['Medicine', 'Growth'].includes(it.kind) }],
    quick: (it, api) => [{ label: 'End now', icon: 'clock', run: (x) => { const t = new Date(); api.update(x.id, { end: String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') }, 'End'); refresh(); } }]
  });
  up('chores', {
    templates: [{ name: 'Weekly clean', data: { freq: 'weekly', points: 2 } }, { name: 'Daily dishes', data: { title: 'Dishes', room: 'Kitchen', freq: 'daily', points: 1 } }],
    insights: (l) => [['Overdue', l.filter((x) => E.defs.chores.api.F('next').calc(x) < T()).length], ['Unassigned', l.filter((x) => !x.who).length], ['Done this week', E.sum(l, (x) => (x.log || []).filter((g) => g.date >= d(-6)).length)]],
    fields: [{ k: 'minutes', label: 'Takes', type: 'number', dec: 0, unit: 'min' }],
    menu: (api) => [{ label: 'Rotate assignments', icon: 'loop', run: () => { const l = api.all().filter((x) => x.who); const people = Array.from(new Set(l.map((x) => x.who))); if (people.length < 2) return UI.toast('Assign chores to at least two people first'); K.db.batch('Rotate chores', () => l.forEach((x) => K.db.update('chores', x.id, { who: people[(people.indexOf(x.who) + 1) % people.length] }))); UI.toast('Chores rotated'); } }]
  });
  up('garden', {
    templates: [{ name: 'Salad crop', data: { title: 'Lettuce', dth: 45, sun: 'Part shade', spacing: 25 } }, { name: 'Fruiting crop', data: { title: 'Tomato', dth: 70, sun: 'Full sun', spacing: 50 } }],
    insights: (l) => [['Ready in 14 days', l.filter((x) => { const r = E.defs.garden.api.F('ready').calc(x); return r && r <= d(14) && ['sown', 'growing'].includes(x.status); }).length], ['Harvests this year', E.sum(l, (x) => (x.harvests || []).filter((h) => inYear(h.date)).length)], ['Beds in use', new Set(l.filter((x) => x.status !== 'done' && x.status !== 'planned').map((x) => x.bed).filter(Boolean)).size]],
    fields: [{ k: 'seedSource', label: 'Seed source', type: 'text' }],
    quick: (it, api) => [{ label: 'Sow today', icon: 'plant', run: (x) => { api.update(x.id, { sown: T(), status: 'sown' }, 'Sow'); refresh(); } }]
  });

  /* =============================== ADMIN =============================== */
  up('splitter', {
    templates: [{ name: 'Holiday house', data: { members: 'Alex, Sam, Jo, Kim' } }, { name: 'Flatmates', data: { members: 'Me, Flatmate' } }],
    insights: (l) => [['Groups with money owed', l.filter((x) => n(E.defs.splitter.api.F('open').calc(x)) > 0.005).length], ['Total to settle', E.money(E.sum(l, (x) => n(E.defs.splitter.api.F('open').calc(x))))], ['Biggest group', ttl(maxBy(l, (x) => n(E.defs.splitter.api.F('total').calc(x))))]],
    fields: [{ k: 'currency', label: 'Currency', type: 'text' }],
    quick: (it, api) => [{ label: 'Quick add expense', icon: 'plus', run: async (x) => { const v = await UI.form({ title: 'Add expense', ok: 'Add', fields: [{ name: 'w', label: 'What' }, { name: 'a', label: 'Amount', type: 'number', step: 'any' }, { name: 'p', label: 'Paid by', type: 'select', options: String(x.members || '').split(',').map((s2) => s2.trim()).filter(Boolean) }] }); if (v && v.a) { api.update(x.id, { expenses: (x.expenses || []).concat({ date: T(), desc: v.w, paidBy: v.p, amount: v.a }) }, 'Add expense'); refresh(); } } }]
  });
  up('ious', {
    templates: [{ name: 'Lent money', data: { dir: 'owed', kind: 'Money', due: d(30) } }, { name: 'Borrowed item', data: { dir: 'owe', kind: 'Item' } }],
    insights: (l) => [['Overdue', l.filter((x) => x.status === 'open' && x.due && x.due < T()).length], ['Oldest open', ttl(minBy(l.filter((x) => x.status === 'open'), (x) => x.date || ''))], ['People involved', new Set(l.filter((x) => x.status === 'open').map((x) => x.person)).size]],
    fields: [{ k: 'settledOn', label: 'Settled on', type: 'date', when: (it) => it.status !== 'open' }],
    quick: (it, api) => [{ label: 'Part payment', icon: 'piggy', run: async (x) => { const v = await UI.form({ title: 'Part payment', ok: 'Save', fields: [{ name: 'a', label: 'Amount paid back', type: 'number', step: 'any' }] }); if (v && v.a) { const left = Math.max(0, n(x.amount) - v.a); api.update(x.id, Object.assign({ amount: left, notes: (x.notes || '') + '\n' + T() + ': paid ' + E.money(v.a) }, left === 0 ? { status: 'settled', settledOn: T() } : {}), 'Part payment'); refresh(); } } }]
  });
  up('warranties', {
    templates: [{ name: 'Large appliance', data: { months: 24 } }, { name: 'Electronics (extended)', data: { months: 36 } }],
    insights: (l) => { const F = E.defs.warranties.api.F; return [['Expiring next', ttl(minBy(l.filter((x) => F('expires').calc(x) >= T()), (x) => F('expires').calc(x)))], ['Expired', l.filter((x) => F('expires').calc(x) && F('expires').calc(x) < T()).length], ['Claims made', l.filter((x) => String(x.claims || '').trim()).length]]; },
    fields: [{ k: 'extended', label: 'Extended warranty', type: 'check' }],
    quick: (it, api) => [{ label: 'Extend 12 months', icon: 'shield', run: (x) => { api.update(x.id, { months: n(x.months) + 12, extended: true }, 'Extend warranty'); refresh(); } }]
  });
  up('insurance', {
    templates: [{ name: 'Car policy', data: { kind: 'Car', freq: 'yearly' } }, { name: 'Travel policy', data: { kind: 'Travel', freq: 'yearly' } }],
    insights: (l) => [['Renewals in 30 days', l.filter((x) => x.renewal && x.renewal <= d(30)).length], ['Total cover', E.money(E.sum(l, (x) => n(x.cover)))], ['Biggest premium', ttl(maxBy(l, (x) => n(E.defs.insurance.api.F('annual').calc(x))))]],
    fields: [{ k: 'quote2', label: 'Best renewal quote found', type: 'money' }],
    quick: (it, api) => [{ label: 'Renewed', icon: 'loop', run: (x) => { api.update(x.id, { renewal: E.addDays(x.renewal || T(), 365) }, 'Renew policy'); refresh(); } }]
  });
  up('documents', {
    templates: [{ name: 'Passport', data: { kind: 'Passport' } }, { name: 'Driving licence', data: { kind: 'Driving licence' } }],
    insights: (l) => [['Next expiry', ttl(minBy(l.filter((x) => x.expires && x.expires >= T()), (x) => x.expires))], ['Holders', new Set(l.map((x) => x.holder).filter(Boolean)).size], ['No expiry recorded', l.filter((x) => !x.expires).length]],
    fields: [{ k: 'copy', label: 'Digital copy stored at', type: 'text' }],
    quick: (it, api) => [{ label: 'Renewed', icon: 'id', run: async (x) => { const v = await UI.form({ title: 'Renewed ' + (x.title || ''), ok: 'Save', fields: [{ name: 'e', label: 'New expiry date', type: 'date', value: x.expires ? E.addDays(x.expires, 3652) : '' }, { name: 'n', label: 'New document number', value: x.number || '' }] }); if (v) { api.update(x.id, { issued: T(), expires: v.e, number: v.n }, 'Renew document'); refresh(); } } }]
  });
  up('taxes', {
    templates: [{ name: 'Receipt for deduction', data: { kind: 'Deduction', status: 'gather' } }, { name: 'Quarterly payment', data: { kind: 'Payment', status: 'ready' } }],
    insights: (l) => { const y = l.filter((x) => n(x.year) === +T().slice(0, 4)); return [['Documents to gather', y.filter((x) => x.status === 'gather').length], ['Ready to file', pct(y.filter((x) => x.status !== 'gather').length, y.length)], ['Deductible share of income', pct(E.sum(y.filter((x) => x.kind === 'Deduction'), (x) => n(x.amount)), E.sum(y.filter((x) => x.kind === 'Income'), (x) => n(x.amount)))]]; },
    fields: [{ k: 'deadline', label: 'Filing deadline', type: 'date', due: 14 }],
    menu: (api) => [{ label: 'Start next tax year', icon: 'loop', run: () => { const y = +T().slice(0, 4); const recurring = api.all().filter((x) => n(x.year) === y - 1 && ['Income', 'Payment'].includes(x.kind)); K.db.batch('Next tax year', () => recurring.forEach((x) => K.db.create('taxes', { title: x.title, year: y, kind: x.kind, category: x.category, status: 'gather' }))); UI.toast(recurring.length + ' recurring items copied to ' + y); } }]
  });
  up('donations', {
    templates: [{ name: 'Monthly gift', data: { recurring: true, deductible: true, method: 'Bank transfer' } }, { name: 'Volunteering', data: { method: 'Volunteer time', deductible: false } }],
    insights: (l) => [['Largest gift', ttl(maxBy(l, (x) => n(x.amount)))], ['Organisations', new Set(l.map((x) => x.title)).size], ['Average gift', E.money(avg(l, (x) => n(x.amount)))]],
    fields: [{ k: 'goal', label: 'Part of giving goal', type: 'check' }],
    quick: (it, api) => [{ label: 'Give again today', icon: 'gift', run: (x) => { const c = U.clone(x); ['id', 'created', 'updated'].forEach((k) => delete c[k]); c.date = T(); c.receipt = false; const nw = api.create(c, false); location.hash = '#/donations/' + nw.id; } }]
  });
  up('meters', {
    templates: [{ name: 'Gas meter', data: { kind: 'Gas', unit: 'm³' } }, { name: 'Solar inverter', data: { kind: 'Solar', unit: 'kWh' } }],
    insights: (l) => [['Readings overdue (30+ days)', l.filter((x) => { const r = (x.readings || []).map((y) => y.date).filter(Boolean).sort().pop(); return !r || r < d(-30); }).length], ['Estimated monthly cost', E.money(E.sum(l, (x) => n(E.defs.meters.api.F('monthly').calc(x))))], ['Meters', l.length]],
    fields: [{ k: 'tariffEnd', label: 'Tariff ends', type: 'date', due: 30 }],
    quick: () => [{ label: 'Copy readings', icon: 'copy', run: (x) => copy((x.title || 'Meter') + (x.serial ? ' (' + x.serial + ')' : '') + '\n' + (x.readings || []).map((r) => r.date + ': ' + r.value + ' ' + (x.unit || '')).join('\n'), 'Readings copied') }]
  });
})();

/* GSD 5 apps, part 1: shared kit + Work (8), Business (10), Teams (8).
   Every app is a record app on the shared engine (K.rec). since: 6 marks them as new in this release. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, E = K.rec;
  const d = (x) => E.addDays(U.today(), x);
  const T = () => U.today();
  const num = (v) => +v || 0;
  const cnt = (l, f) => l.filter(f).length;
  const avg = (l, f) => { const a = l.map(f).filter((v) => v !== '' && v != null && !isNaN(+v)); return a.length ? a.reduce((s, v) => s + +v, 0) / a.length : ''; };
  const rd = (v, p = 1) => (v === '' || v == null ? '' : E.num(v, p));
  const copy = (s) => { if (K.copyText) K.copyText(s); else navigator.clipboard.writeText(s); };
  const mins = (a, b) => { if (!a || !b) return 0; const [h1, m1] = a.split(':').map(Number), [h2, m2] = b.split(':').map(Number); let x = h2 * 60 + m2 - (h1 * 60 + m1); if (x < 0) x += 1440; return x; };
  const monthKey = () => T().slice(0, 7);
  const K6 = (E.kit = {
    d, T, num, cnt, avg, rd, copy, mins, monthKey,
    t: (k, label, o) => Object.assign({ k, label, type: 'text' }, o),
    n: (k, label, o) => Object.assign({ k, label, type: 'number', dec: 0 }, o),
    m: (k, label, o) => Object.assign({ k, label, type: 'money' }, o),
    pc: (k, label, o) => Object.assign({ k, label, type: 'percent' }, o),
    pg: (k, label, o) => Object.assign({ k, label, type: 'progress' }, o),
    dt: (k, label, o) => Object.assign({ k, label, type: 'date' }, o),
    tm: (k, label, o) => Object.assign({ k, label, type: 'time' }, o),
    ck: (k, label, o) => Object.assign({ k, label, type: 'check' }, o),
    rt: (k, label, o) => Object.assign({ k, label, type: 'rating' }, o),
    s: (k, label, options, o) => Object.assign({ k, label, type: 'select', options }, o),
    ms: (k, label, options, o) => Object.assign({ k, label, type: 'multi', options }, o),
    lt: (k, label, o) => Object.assign({ k, label, type: 'longtext', rows: 3 }, o),
    md: (k, label, o) => Object.assign({ k, label, type: 'md', rows: 6 }, o),
    cd: (k, label, o) => Object.assign({ k, label, type: 'code', rows: 10 }, o),
    cl: (k, label, o) => Object.assign({ k, label, type: 'checklist' }, o),
    ln: (k, label, cols, o) => Object.assign({ k, label, type: 'lines', cols, addLabel: 'Add row' }, o),
    ur: (k, label, o) => Object.assign({ k, label, type: 'url' }, o),
    em: (k, label, o) => Object.assign({ k, label, type: 'email' }, o),
    ph: (k, label, o) => Object.assign({ k, label, type: 'phone' }, o),
    co: (k, label, o) => Object.assign({ k, label, type: 'color' }, o),
    ref: (k, label, col, o) => Object.assign({ k, label, type: 'ref', col }, o),
    line: (list, series, x, o) => E.lineChart(series.map((sr, j) => ({ name: sr[0], color: U.colorList[j], points: list.filter((it) => it[x] && sr[1](it) !== '' && sr[1](it) != null && !isNaN(+sr[1](it))).map((it) => [U.parseYmd(it[x]).getTime(), +sr[1](it)]) })), o || {}),
    ckPct: (l) => (l && l.length ? (l.filter((x) => x.d).length / l.length) * 100 : 0),
    due: (date, soon, label) => { if (!date) return ''; const x = E.days(T(), date); return '<span class="ra-pill" style="--c:' + (x < 0 ? '#dc2626' : x <= soon ? '#d97706' : '#0f9d76') + '">' + (x < 0 ? (label || 'Overdue') + ' ' + Math.abs(x) + 'd' : x === 0 ? 'Today' : x + 'd left') + '</span>'; },
    streak: (dates) => { const set = new Set(dates); let c = 0, x = set.has(T()) ? T() : d(-1); while (set.has(x) && c < 3650) { c++; x = E.addDays(x, -1); } return c; },
    /* define a record app with a "Next stage" and "Copy summary" action built in */
    A: (key, title, noun, icon, group, desc, o) => {
      if (E.defs[key]) throw new Error('Duplicate app key: ' + key);
      const def = Object.assign({ key, since: 6, title, noun, icon, group, desc }, o);
      if (o.tpl) { def.templates = o.tpl.map(([name, data]) => ({ name, data })); delete def.tpl; }
      if (o.ins) { def.insights = o.ins; delete def.ins; }
      const bf = o.board && o.fields.find((f) => f.k === o.board);
      def.quick = (it, api) => [].concat(bf ? [{ label: 'Next stage', icon: 'right', run: (x) => { const op = E.opts(bf); const i = op.findIndex((p) => String(p.v) === String(x[o.board])); const nx = op[Math.min(op.length - 1, i + 1)]; api.update(x.id, { [o.board]: nx.v }, 'Next stage'); K.shell.render(); } }] : [], [{ label: 'Copy summary', icon: 'copy', run: (x) => copy(E.itemMd(def, x)) }], o.quick ? o.quick(it, api) : []);
      return E.define(def);
    }
  });
  const { t, n, m, pc, pg, dt, tm, ck, rt, s, ms, lt, md, cl, ln, ur, em, ph, ref, A, ckPct, due } = K6;
  const W = 'Work', B = 'Business', TM = 'Teams';

  /* =============================== WORK =============================== */
  const bant = (it) => ['budget', 'authority', 'need', 'timing'].filter((k) => it[k]).length * 25;
  A('leads', 'Leads', 'Lead', 'userplus', W, 'Prospects before they become deals: source, BANT qualification score, next follow-up and value.', {
    board: 'status', date: 'next', sort: 'next', titleLabel: 'Contact name',
    fields: [t('company', 'Company', { list: true }), em('email', 'Email'), ph('phone', 'Phone'),
      s('source', 'Source', ['Website', 'Referral', 'Event', 'Cold outreach', 'Social', 'Partner'], { list: true }),
      s('status', 'Stage', ['New', 'Contacted', 'Qualified', 'Proposal', 'Won', 'Lost'], { def: 'New' }),
      ck('budget', 'Has budget'), ck('authority', 'Talking to decision maker'), ck('need', 'Clear need'), ck('timing', 'Buying soon'),
      pg('score', 'Qualification', { calc: bant, card: true }), m('value', 'Potential value', { sum: true }), dt('next', 'Next follow-up', { due: 2 }), dt('last', 'Last contacted'), md('notes', 'Notes', { rows: 4 })],
    summary: (l) => [[l.length, 'leads'], [cnt(l, (x) => !['Won', 'Lost'].includes(x.status)), 'open'], [E.money(E.sum(l.filter((x) => !['Won', 'Lost'].includes(x.status)), (x) => num(x.value))), 'open value']],
    ins: (l) => [['Hot (score 75+)', cnt(l, (x) => bant(x) >= 75 && !['Won', 'Lost'].includes(x.status))], ['Follow-ups due', cnt(l, (x) => x.next && x.next <= T() && !['Won', 'Lost'].includes(x.status))], ['Won', cnt(l, (x) => x.status === 'Won') + ' of ' + l.length]],
    tpl: [['Inbound enquiry', { source: 'Website', status: 'New', need: true }], ['Referral', { source: 'Referral', status: 'Contacted', authority: true }]],
    quick: () => [{ label: 'Contacted today', icon: 'check', run: (x) => { K.db.update('leads', x.id, { last: T(), next: d(3), status: x.status === 'New' ? 'Contacted' : x.status }); K.shell.render(); } }],
    samples: () => [{ title: 'Priya Nair', company: 'Northwind Studio', source: 'Referral', status: 'Qualified', budget: true, need: true, timing: true, value: 8400, next: d(2) }, { title: 'Tom Becker', company: 'Becker & Sons', source: 'Website', status: 'New', value: 2200, next: d(-1) }]
  });

  A('calllog', 'Call Log', 'Call', 'phone', W, 'Log inbound and outbound calls with outcomes, duration and follow-ups.', {
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar', 'chart'], titleLabel: 'Who / topic',
    fields: [t('company', 'Company', { list: true }), s('dir', 'Direction', ['Outbound', 'Inbound'], { def: 'Outbound' }), dt('date', 'Date', { def: () => T() }), tm('time', 'Time'),
      n('min', 'Minutes', { sum: true, def: 10 }), s('outcome', 'Outcome', ['Connected', 'Voicemail', 'No answer', 'Follow-up needed', 'Closed'], { list: true }), dt('follow', 'Follow up on', { due: 1 }), md('notes', 'Notes', { rows: 5 })],
    chart: [{ title: 'Calls by outcome', type: 'bar', by: 'outcome' }, { title: 'Minutes per call', type: 'line', x: 'date', y: ['min'] }],
    ins: (l) => [['Calls this week', cnt(l, (x) => x.date >= d(-6))], ['Connect rate', l.length ? Math.round((cnt(l, (x) => x.outcome === 'Connected' || x.outcome === 'Closed') / l.length) * 100) + '%' : ''], ['Follow-ups due', cnt(l, (x) => x.follow && x.follow <= T())]],
    tpl: [['Sales call', { dir: 'Outbound', min: 15 }], ['Support call', { dir: 'Inbound', min: 10, outcome: 'Connected' }]],
    samples: () => [{ title: 'Renewal check-in', company: 'Halcyon Ltd', dir: 'Outbound', date: d(-1), min: 18, outcome: 'Connected', follow: d(5) }, { title: 'Pricing question', company: 'Orbit Co', dir: 'Inbound', date: T(), min: 6, outcome: 'Follow-up needed', follow: d(1) }]
  });

  A('changes', 'Change Requests', 'Change', 'loop', W, 'Change management: risk, approval, scheduled window, plan and rollback steps.', {
    board: 'status', date: 'window', sort: 'window', titleLabel: 'Change',
    fields: [s('kind', 'Type', ['Standard', 'Normal', 'Emergency'], { list: true }), s('risk', 'Risk', [['Low', 'Low', '#0f9d76'], ['Medium', 'Medium', '#d97706'], ['High', 'High', '#dc2626']], { list: true }),
      s('status', 'Status', ['Requested', 'Approved', 'Scheduled', 'Implemented', 'Rolled back', 'Rejected'], { def: 'Requested' }), t('owner', 'Requested by'), t('approver', 'Approver'), dt('window', 'Change window', { due: 2 }),
      cl('checks', 'Pre-flight checks'), md('plan', 'Implementation plan', { rows: 5 }), md('rollback', 'Rollback plan', { rows: 4 }), md('result', 'Result', { rows: 3 })],
    ins: (l) => [['Awaiting approval', cnt(l, (x) => x.status === 'Requested')], ['High risk open', cnt(l, (x) => x.risk === 'High' && !['Implemented', 'Rolled back', 'Rejected'].includes(x.status))], ['Rolled back', cnt(l, (x) => x.status === 'Rolled back')]],
    tpl: [['Standard change', { kind: 'Standard', risk: 'Low' }], ['Emergency fix', { kind: 'Emergency', risk: 'High' }]],
    samples: () => [{ title: 'Upgrade database to v16', kind: 'Normal', risk: 'Medium', status: 'Approved', owner: 'Dana', approver: 'Lee', window: d(6), checks: [{ t: 'Backup verified', d: true }, { t: 'Staging tested', d: false }], rollback: 'Restore snapshot taken before the window.' }]
  });

  const IMIN = ['SEV1', 'SEV2', 'SEV3', 'SEV4'];
  A('incidents', 'Incidents', 'Incident', 'bug', W, 'Outages and incidents with severity, timeline, root cause and follow-up actions for a blameless postmortem.', {
    board: 'status', date: 'start', end: 'resolved', sort: '-start', views: ['board', 'list', 'table', 'timeline', 'chart'], defaultView: 'board', titleLabel: 'Incident',
    fields: [s('sev', 'Severity', [['SEV1', 'SEV1', '#dc2626'], ['SEV2', 'SEV2', '#ea580c'], ['SEV3', 'SEV3', '#d97706'], ['SEV4', 'SEV4', '#64748b']], { def: 'SEV3', list: true }),
      s('status', 'Status', ['Open', 'Investigating', 'Mitigated', 'Resolved', 'Postmortem done'], { def: 'Open' }), dt('start', 'Started', { def: () => T() }), dt('resolved', 'Resolved'),
      n('open', 'Days open', { calc: (it) => (it.start ? E.days(it.start, it.resolved || T()) : '') }), t('lead', 'Incident lead'), lt('impact', 'Customer impact'),
      ln('timeline', 'Timeline', [{ k: 'time', label: 'When', w: '150px', type: 'time' }, { k: 'what', label: 'What happened' }]), md('cause', 'Root cause', { rows: 4 }), cl('actions', 'Follow-up actions')],
    chart: [{ title: 'Incidents by severity', type: 'bar', by: 'sev' }, { title: 'Incidents by status', type: 'bar', by: 'status' }],
    ins: (l) => [['Open', cnt(l, (x) => !['Resolved', 'Postmortem done'].includes(x.status))], ['SEV1/2 this year', cnt(l, (x) => ['SEV1', 'SEV2'].includes(x.sev) && String(x.start).slice(0, 4) === T().slice(0, 4))], ['Avg days to resolve', rd(avg(l.filter((x) => x.resolved), (x) => E.days(x.start, x.resolved)))]],
    tpl: [['Outage', { sev: 'SEV2', status: 'Investigating' }], ['Degraded performance', { sev: 'SEV3' }]],
    samples: () => [{ title: 'Checkout errors', sev: 'SEV2', status: 'Resolved', start: d(-9), resolved: d(-9), lead: 'Sam', impact: '4% of checkouts failed for 40 minutes.', timeline: [{ time: '14:05', what: 'Alerts fired' }, { time: '14:45', what: 'Rolled back release' }], cause: 'Missing index on new query.', actions: [{ t: 'Add query review step', d: false }] }]
  });

  A('releases', 'Releases', 'Release', 'rocket', W, 'Release planning with versions, ship dates, a go/no-go checklist and changelog.', {
    board: 'status', date: 'ship', sort: 'ship', titleLabel: 'Version',
    fields: [s('channel', 'Channel', ['Production', 'Beta', 'Internal', 'App store'], { list: true }), s('status', 'Status', ['Planned', 'In QA', 'Staged', 'Released', 'Rolled back'], { def: 'Planned' }), dt('ship', 'Ship date', { due: 3 }),
      pg('ready', 'Ready', { calc: (it) => ckPct(it.gate), card: true }), cl('gate', 'Go / no-go checklist', { def: () => ['QA signed off', 'Docs updated', 'Changelog written', 'Version tagged', 'Rollback tested', 'Announcement ready'].map((x) => ({ t: x, d: false })) }), md('log', 'Changelog', { rows: 8 })],
    ins: (l) => [['Next release', (() => { const x = l.filter((y) => y.ship >= T() && y.status !== 'Released').sort((a, b) => a.ship.localeCompare(b.ship))[0]; return x ? x.title + ' (' + U.fmtDay(x.ship) + ')' : ''; })()], ['Released this year', cnt(l, (x) => x.status === 'Released' && String(x.ship).slice(0, 4) === T().slice(0, 4))], ['Not ready & due in 7 days', cnt(l, (x) => x.ship && x.ship <= d(7) && x.status !== 'Released' && ckPct(x.gate) < 100)]],
    tpl: [['Minor release', { channel: 'Production', ship: d(14) }], ['Beta build', { channel: 'Beta', ship: d(7) }]],
    samples: () => [{ title: 'v2.4.0', channel: 'Production', status: 'In QA', ship: d(5), gate: ['QA signed off', 'Docs updated', 'Changelog written', 'Version tagged'].map((x, i) => ({ t: x, d: i < 2 })), log: '- Faster search\n- Fixed export bug' }, { title: 'v2.3.2', channel: 'Production', status: 'Released', ship: d(-20) }]
  });

  A('testcases', 'Test Cases', 'Test case', 'check', W, 'Manual test cases with steps, expected results, status and pass rate.', {
    board: 'status', sort: 'area', titleLabel: 'Test name',
    fields: [t('area', 'Area', { list: true }), s('priority', 'Priority', ['P1', 'P2', 'P3'], { def: 'P2', list: true }), s('status', 'Result', [['Not run', 'Not run', '#64748b'], ['Passing', 'Passing', '#0f9d76'], ['Failing', 'Failing', '#dc2626'], ['Blocked', 'Blocked', '#d97706'], ['Skipped', 'Skipped', '#94a3b8']], { def: 'Not run' }),
      dt('lastRun', 'Last run'), ck('auto', 'Automated'), md('steps', 'Steps', { rows: 5 }), lt('expected', 'Expected result')],
    summary: (l) => [[l.length, 'cases'], [l.length ? Math.round((cnt(l, (x) => x.status === 'Passing') / l.length) * 100) + '%' : '—', 'passing'], [cnt(l, (x) => x.status === 'Failing'), 'failing']],
    ins: (l) => [['Never run', cnt(l, (x) => !x.lastRun)], ['Stale (30+ days)', cnt(l, (x) => x.lastRun && x.lastRun < d(-30))], ['Automated', cnt(l, (x) => x.auto) + ' of ' + l.length]],
    tpl: [['Smoke test', { priority: 'P1', area: 'Core' }], ['Regression check', { priority: 'P2' }]],
    quick: () => [{ label: 'Passed today', icon: 'check', run: (x) => { K.db.update('testcases', x.id, { status: 'Passing', lastRun: T() }); K.shell.render(); } }, { label: 'Failed today', icon: 'close', run: (x) => { K.db.update('testcases', x.id, { status: 'Failing', lastRun: T() }); K.shell.render(); } }],
    samples: () => [{ title: 'Login with valid password', area: 'Auth', priority: 'P1', status: 'Passing', lastRun: d(-2), steps: '1. Open login\n2. Enter valid details\n3. Submit', expected: 'User lands on dashboard.' }, { title: 'Export to PDF', area: 'Export', priority: 'P2', status: 'Failing', lastRun: d(-1) }]
  });

  A('requirements', 'Requirements', 'Requirement', 'clipboard', W, 'Product requirements and user stories with MoSCoW priority, acceptance criteria and status.', {
    board: 'status', sort: 'moscow', titleLabel: 'Requirement',
    fields: [s('type', 'Type', ['Feature', 'User story', 'Constraint', 'Non-functional'], { list: true }), s('moscow', 'Priority', [['Must', 'Must', '#dc2626'], ['Should', 'Should', '#d97706'], ['Could', 'Could', '#2f5bea'], ["Won't", "Won't", '#94a3b8']], { def: 'Should', list: true }),
      s('status', 'Status', ['Proposed', 'Approved', 'Building', 'Done', 'Dropped'], { def: 'Proposed' }), t('owner', 'Owner'), n('points', 'Points', { sum: true }), pg('met', 'Criteria met', { calc: (it) => ckPct(it.criteria) }), cl('criteria', 'Acceptance criteria'), md('story', 'Description / story', { rows: 5 })],
    ins: (l) => [['Must-haves not done', cnt(l, (x) => x.moscow === 'Must' && x.status !== 'Done')], ['Points not done', E.sum(l.filter((x) => !['Done', 'Dropped'].includes(x.status)), (x) => num(x.points))], ['Unowned', cnt(l, (x) => !x.owner && !['Done', 'Dropped'].includes(x.status))]],
    tpl: [['User story', { type: 'User story', story: 'As a ___, I want ___ so that ___.' }], ['Non-functional', { type: 'Non-functional', moscow: 'Should' }]],
    samples: () => [{ title: 'Export data as CSV', type: 'User story', moscow: 'Must', status: 'Building', owner: 'Ana', points: 5, criteria: [{ t: 'Includes all columns', d: true }, { t: 'Opens in Excel', d: false }], story: 'As an admin I want to export records so that I can share them.' }, { title: 'Pages load in under 2s', type: 'Non-functional', moscow: 'Should', status: 'Approved', points: 8 }]
  });

  const quad = (it) => ({ HighHigh: 'Manage closely', HighLow: 'Keep satisfied', LowHigh: 'Keep informed', LowLow: 'Monitor' })[(it.influence === 'High' ? 'High' : 'Low') + (it.interest === 'High' ? 'High' : 'Low')];
  A('stakeholders', 'Stakeholders', 'Stakeholder', 'users', W, 'Stakeholder map with influence, interest, stance and a contact cadence with next-touch dates.', {
    board: 'stance', date: 'nextTouch', sort: 'nextTouch', titleLabel: 'Name',
    fields: [t('org', 'Organisation / team', { list: true }), t('role', 'Role'), s('influence', 'Influence', ['Low', 'Medium', 'High'], { def: 'Medium' }), s('interest', 'Interest', ['Low', 'Medium', 'High'], { def: 'Medium' }), t('quadrant', 'Approach', { calc: quad, list: true }),
      s('stance', 'Stance', [['Champion', 'Champion', '#0f9d76'], ['Supporter', 'Supporter', '#2f5bea'], ['Neutral', 'Neutral', '#64748b'], ['Skeptic', 'Skeptic', '#d97706'], ['Blocker', 'Blocker', '#dc2626']], { def: 'Neutral' }),
      s('cadence', 'Touch every', [['7', 'Week'], ['14', 'Two weeks'], ['30', 'Month'], ['90', 'Quarter']], { def: '30' }), dt('lastTouch', 'Last touch'), dt('nextTouch', 'Next touch', { calc: (it) => (it.lastTouch ? E.addDays(it.lastTouch, +it.cadence || 30) : T()), due: 2 }), md('strategy', 'Engagement notes', { rows: 4 })],
    ins: (l) => [['Manage closely', cnt(l, (x) => quad(x) === 'Manage closely')], ['Blockers & skeptics', cnt(l, (x) => ['Blocker', 'Skeptic'].includes(x.stance))], ['Touch overdue', cnt(l, (x) => x.lastTouch && E.addDays(x.lastTouch, +x.cadence || 30) < T())]],
    tpl: [['Executive sponsor', { influence: 'High', interest: 'Medium', cadence: '14' }], ['End user', { influence: 'Low', interest: 'High' }]],
    quick: () => [{ label: 'Touched today', icon: 'check', run: (x) => { K.db.update('stakeholders', x.id, { lastTouch: T() }); K.shell.render(); } }],
    samples: () => [{ title: 'Morgan Ellis', org: 'Finance', role: 'CFO', influence: 'High', interest: 'High', stance: 'Skeptic', cadence: '14', lastTouch: d(-20) }, { title: 'Riya Shah', org: 'Support', role: 'Team lead', influence: 'Medium', interest: 'High', stance: 'Champion', cadence: '30', lastTouch: d(-5) }]
  });

  /* =============================== BUSINESS =============================== */
  A('competitors', 'Competitors', 'Competitor', 'target', B, 'Competitor profiles with pricing, strengths, weaknesses and a threat rating.', {
    board: 'threat', sort: 'title', views: ['board', 'list', 'table', 'gallery'], defaultView: 'board',
    fields: [ur('site', 'Website'), s('threat', 'Threat', [['Low', 'Low', '#0f9d76'], ['Medium', 'Medium', '#d97706'], ['High', 'High', '#dc2626']], { def: 'Medium', card: true }), m('price', 'Entry price / month', { list: true }), t('size', 'Size / funding'), t('segment', 'Target segment', { list: true }), rt('features', 'Feature strength'), dt('reviewed', 'Last reviewed', { def: () => T() }),
      md('strengths', 'Strengths', { rows: 3 }), md('weak', 'Weaknesses', { rows: 3 }), md('notes', 'How we win against them', { rows: 4 })],
    ins: (l) => [['High threat', cnt(l, (x) => x.threat === 'High')], ['Not reviewed in 90 days', cnt(l, (x) => !x.reviewed || x.reviewed < d(-90))], ['Average entry price', E.money(avg(l.filter((x) => x.price), (x) => x.price))]],
    tpl: [['Direct competitor', { threat: 'High' }], ['Adjacent player', { threat: 'Low' }]],
    samples: () => [{ title: 'RivalSoft', site: 'rivalsoft.example', threat: 'High', price: 29, segment: 'Small teams', features: 4, strengths: '- Strong brand\n- Integrations', weak: '- Slow support' }, { title: 'LiteTool', threat: 'Low', price: 9, segment: 'Freelancers', features: 2 }]
  });

  const margin = (it) => (+it.price ? ((+it.price - (+it.cost || 0)) / +it.price) * 100 : '');
  A('products', 'Products', 'Product', 'package', B, 'Product catalogue with SKU, price, cost, margin and stock level.', {
    board: 'status', amount: 'price', sort: 'title', views: ['table', 'gallery', 'board', 'list', 'chart'], defaultView: 'table',
    fields: [t('sku', 'SKU', { list: true }), s('category', 'Category', ['Physical', 'Digital', 'Service', 'Subscription', 'Bundle'], { list: true }), s('status', 'Status', ['Draft', 'Active', 'Discontinued'], { def: 'Active' }), m('price', 'Price', { card: true }), m('cost', 'Unit cost'), pc('margin', 'Margin', { calc: margin }), n('stock', 'In stock', { sum: true }), n('reorder', 'Reorder at', { def: 5 }), ur('url', 'Product page'), md('desc', 'Description', { rows: 4 })],
    chart: [{ title: 'Margin by product', render: (l) => E.barChart(l.filter((x) => margin(x) !== '').map((x) => ({ l: x.title, v: +margin(x).toFixed(1) })).sort((a, b) => b.v - a.v)) }, { title: 'Products by category', type: 'bar', by: 'category' }],
    ins: (l) => [['Average margin', rd(avg(l, margin)) ? rd(avg(l, margin)) + '%' : ''], ['Low stock', cnt(l, (x) => x.category === 'Physical' && x.stock !== '' && num(x.stock) <= num(x.reorder))], ['Stock value at cost', E.money(E.sum(l, (x) => num(x.stock) * num(x.cost)))]],
    tpl: [['Physical product', { category: 'Physical', reorder: 10 }], ['Digital download', { category: 'Digital' }]],
    samples: () => [{ title: 'Canvas tote bag', sku: 'TB-001', category: 'Physical', price: 24, cost: 8.5, stock: 40, reorder: 10 }, { title: 'Starter e-book', sku: 'EB-100', category: 'Digital', price: 15, cost: 0 }, { title: 'Ceramic mug', sku: 'MG-020', category: 'Physical', price: 16, cost: 6, stock: 3, reorder: 8 }]
  });

  const ordTotal = (it) => E.sum(it.items || [], (r) => num(r.qty) * num(r.price)) + num(it.shipping);
  A('orders', 'Orders', 'Order', 'cart', B, 'Customer orders with line items, shipping, status and a fulfilment board.', {
    board: 'status', date: 'date', amount: 'total', sort: '-date', views: ['board', 'list', 'table', 'calendar', 'chart'], defaultView: 'board', titleLabel: 'Order reference',
    fields: [t('customer', 'Customer', { list: true, card: true }), dt('date', 'Order date', { def: () => T() }), s('status', 'Status', ['New', 'Paid', 'Packed', 'Shipped', 'Delivered', 'Cancelled'], { def: 'New' }), s('channel', 'Channel', ['Website', 'Marketplace', 'In person', 'Phone', 'Email']),
      ln('items', 'Items', [{ k: 'name', label: 'Item' }, { k: 'qty', label: 'Qty', type: 'number', w: '80px', def: 1 }, { k: 'price', label: 'Unit price', type: 'money', w: '110px', def: 0 }, { k: 'line', label: 'Line', type: 'money', w: '110px', calc: (r) => num(r.qty) * num(r.price) }], { total: (rows, it) => 'Total <b>' + E.money(E.sum(rows, (r) => num(r.qty) * num(r.price)) + num((it || {}).shipping)) + '</b>' }),
      m('shipping', 'Shipping'), m('total', 'Order total', { calc: ordTotal, sum: true }), t('tracking', 'Tracking number'), lt('notes', 'Notes')],
    init: () => ({ title: 'ORD-' + String(K.db.count('orders') + 1001) }),
    chart: [{ title: 'Revenue by day', render: (l) => K6.line(l, [['Revenue', ordTotal]], 'date', { money: true }) }, { title: 'Orders by status', type: 'bar', by: 'status' }],
    ins: (l) => [['To ship', cnt(l, (x) => ['Paid', 'Packed'].includes(x.status))], ['Average order', E.money(avg(l.filter((x) => x.status !== 'Cancelled'), ordTotal))], ['Revenue this month', E.money(E.sum(l.filter((x) => x.status !== 'Cancelled' && String(x.date).slice(0, 7) === monthKey()), ordTotal))]],
    tpl: [['Web order', { channel: 'Website', status: 'Paid' }], ['Phone order', { channel: 'Phone' }]],
    samples: () => [{ title: 'ORD-1001', customer: 'Jo Fields', date: d(-3), status: 'Shipped', channel: 'Website', items: [{ name: 'Canvas tote bag', qty: 2, price: 24 }], shipping: 4.5, tracking: 'ZX4455' }, { title: 'ORD-1002', customer: 'Lina Ortiz', date: T(), status: 'Paid', items: [{ name: 'Ceramic mug', qty: 1, price: 16 }] }]
  });

  A('returns', 'Returns & Refunds', 'Return', 'repeat', B, 'Return requests with reasons, approval, refund amounts and resolution tracking.', {
    board: 'status', date: 'requested', amount: 'refund', sort: '-requested', titleLabel: 'Order / item',
    fields: [t('customer', 'Customer', { list: true }), dt('requested', 'Requested', { def: () => T() }), s('reason', 'Reason', ['Damaged', 'Wrong item', 'Not as described', 'Changed mind', 'Too late', 'Faulty'], { list: true }), s('status', 'Status', ['Requested', 'Approved', 'Received', 'Refunded', 'Rejected'], { def: 'Requested' }), s('resolution', 'Resolution', ['Refund', 'Replacement', 'Store credit', 'None']), m('refund', 'Refund amount', { sum: true }), dt('closed', 'Closed on'), md('notes', 'Notes', { rows: 3 })],
    ins: (l) => [['Open', cnt(l, (x) => !['Refunded', 'Rejected'].includes(x.status))], ['Refunded this month', E.money(E.sum(l.filter((x) => x.status === 'Refunded' && String(x.closed || x.requested).slice(0, 7) === monthKey()), (x) => num(x.refund)))], ['Top reason', (() => { const c = {}; l.forEach((x) => x.reason && (c[x.reason] = (c[x.reason] || 0) + 1)); const e = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return e ? e[0] + ' (' + e[1] + ')' : ''; })()]],
    tpl: [['Damaged item', { reason: 'Damaged', resolution: 'Replacement' }], ['Change of mind', { reason: 'Changed mind', resolution: 'Refund' }]],
    samples: () => [{ title: 'ORD-1001 tote bag', customer: 'Jo Fields', requested: d(-1), reason: 'Damaged', status: 'Approved', resolution: 'Replacement', refund: 0 }, { title: 'ORD-0990 mug', customer: 'Sam Reid', requested: d(-8), reason: 'Changed mind', status: 'Refunded', resolution: 'Refund', refund: 16, closed: d(-4) }]
  });

  A('partners', 'Partners', 'Partner', 'globe', B, 'Resellers, affiliates and integration partners with tiers, commission and renewal dates.', {
    board: 'status', date: 'renewal', amount: 'revenue', sort: 'title',
    fields: [s('type', 'Type', ['Reseller', 'Affiliate', 'Integration', 'Referral', 'Agency'], { list: true }), s('tier', 'Tier', ['Bronze', 'Silver', 'Gold', 'Platinum']), s('status', 'Status', ['Prospect', 'Onboarding', 'Active', 'Paused', 'Ended'], { def: 'Prospect' }), t('contact', 'Contact'), em('email', 'Email'), pc('commission', 'Commission', { def: 10 }), m('revenue', 'Revenue generated', { sum: true }), m('owed', 'Commission owed', { calc: (it) => (num(it.revenue) * num(it.commission)) / 100, sum: true }), dt('renewal', 'Agreement renews', { due: 30 }), md('notes', 'Notes', { rows: 4 })],
    ins: (l) => [['Active', cnt(l, (x) => x.status === 'Active')], ['Commission owed', E.money(E.sum(l, (x) => (num(x.revenue) * num(x.commission)) / 100))], ['Renewing in 60 days', cnt(l, (x) => x.renewal && x.renewal >= T() && x.renewal <= d(60))]],
    tpl: [['Affiliate', { type: 'Affiliate', commission: 15 }], ['Reseller', { type: 'Reseller', commission: 25, tier: 'Silver' }]],
    samples: () => [{ title: 'BrightWorks Agency', type: 'Agency', tier: 'Gold', status: 'Active', contact: 'Kim Alder', commission: 20, revenue: 18500, renewal: d(40) }, { title: 'Stackly', type: 'Integration', status: 'Onboarding', commission: 0 }]
  });

  A('grants', 'Grants & Funding', 'Application', 'gift', B, 'Grant and funding applications with deadlines, requirements checklists and decisions.', {
    board: 'status', date: 'deadline', amount: 'amount', sort: 'deadline', titleLabel: 'Grant / fund',
    fields: [t('funder', 'Funder', { list: true }), m('amount', 'Amount', { sum: true }), s('status', 'Status', ['Researching', 'Drafting', 'Submitted', 'Awarded', 'Declined'], { def: 'Researching' }), dt('deadline', 'Deadline', { due: 14 }), dt('decision', 'Decision expected'), pg('ready', 'Requirements', { calc: (it) => ckPct(it.reqs) }), cl('reqs', 'Requirements'), ur('url', 'Call link'), md('narrative', 'Narrative draft', { rows: 8 })],
    summary: (l) => [[l.length, 'applications'], [E.money(E.sum(l.filter((x) => x.status === 'Awarded'), (x) => num(x.amount))), 'awarded'], [E.money(E.sum(l.filter((x) => ['Drafting', 'Submitted'].includes(x.status)), (x) => num(x.amount))), 'in play']],
    ins: (l) => [['Deadlines in 30 days', cnt(l, (x) => x.deadline && x.deadline >= T() && x.deadline <= d(30) && !['Awarded', 'Declined', 'Submitted'].includes(x.status))], ['Success rate', cnt(l, (x) => ['Awarded', 'Declined'].includes(x.status)) ? Math.round((cnt(l, (x) => x.status === 'Awarded') / cnt(l, (x) => ['Awarded', 'Declined'].includes(x.status))) * 100) + '%' : ''], ['Not ready & due soon', cnt(l, (x) => x.deadline && x.deadline <= d(14) && ckPct(x.reqs) < 100 && x.status === 'Drafting')]],
    tpl: [['Small grant', { amount: 5000, reqs: [{ t: 'Budget', d: false }, { t: 'Narrative', d: false }] }], ['Large foundation grant', { amount: 50000, reqs: [{ t: 'Budget', d: false }, { t: 'Narrative', d: false }, { t: 'Letters of support', d: false }, { t: 'Accounts', d: false }] }]],
    samples: () => [{ title: 'Community Innovation Fund', funder: 'Regional Trust', amount: 12000, status: 'Drafting', deadline: d(12), reqs: [{ t: 'Budget', d: true }, { t: 'Narrative', d: false }, { t: 'Letters of support', d: false }] }]
  });

  const ice = (it) => (it.impact && it.confidence && it.ease ? Math.round(((+it.impact + +it.confidence + +it.ease) / 3) * 10) / 10 : '');
  A('ideas', 'Idea Pipeline', 'Idea', 'sun', B, 'Capture business and product ideas, score them with ICE (impact, confidence, ease) and move the best forward.', {
    board: 'status', sort: '-ice', titleLabel: 'Idea',
    fields: [s('category', 'Area', ['Product', 'Marketing', 'Operations', 'Pricing', 'Partnerships', 'Other'], { list: true }), s('status', 'Stage', ['Inbox', 'Exploring', 'Building', 'Shipped', 'Parked'], { def: 'Inbox' }), n('impact', 'Impact (1–10)', { min: 1, max: 10 }), n('confidence', 'Confidence (1–10)', { min: 1, max: 10 }), n('ease', 'Ease (1–10)', { min: 1, max: 10 }), n('ice', 'ICE score', { dec: 1, calc: ice, list: true, card: true }), t('owner', 'Owner'), md('pitch', 'The idea', { rows: 5 }), md('test', 'Cheapest way to test it', { rows: 3 })],
    ins: (l) => [['Top idea', (() => { const x = l.filter((y) => ice(y) !== '' && !['Shipped', 'Parked'].includes(y.status)).sort((a, b) => ice(b) - ice(a))[0]; return x ? x.title + ' (' + ice(x) + ')' : ''; })()], ['Unscored', cnt(l, (x) => ice(x) === '')], ['Shipped', cnt(l, (x) => x.status === 'Shipped')]],
    tpl: [['Quick win', { impact: 5, confidence: 8, ease: 9 }], ['Big bet', { impact: 9, confidence: 4, ease: 3 }]],
    samples: () => [{ title: 'Annual plan discount', category: 'Pricing', status: 'Exploring', impact: 7, confidence: 6, ease: 8, pitch: 'Offer 2 months free on yearly billing.' }, { title: 'Partner webinar series', category: 'Marketing', impact: 6, confidence: 5, ease: 4 }]
  });

  A('revenue', 'Revenue', 'Revenue entry', 'trend', B, 'Income by stream with recurring revenue, monthly totals and charts.', {
    date: 'date', amount: 'amount', sort: '-date', views: ['table', 'list', 'chart', 'calendar'], defaultView: 'table', plural: 'Revenue entries', titleLabel: 'Description',
    fields: [dt('date', 'Date', { def: () => T() }), m('amount', 'Amount', { sum: true, list: true }), s('stream', 'Stream', ['Product sales', 'Services', 'Subscriptions', 'Consulting', 'Affiliate', 'Other'], { list: true }), t('client', 'Client / source'), ck('recurring', 'Recurring monthly'), ck('invoiced', 'Invoiced'), lt('notes', 'Notes', { rows: 2 })],
    chart: [{ title: 'Revenue by stream', type: 'bar', by: 'stream', sum: 'amount', money: true }, { title: 'Revenue over time', type: 'line', x: 'date', y: ['amount'], money: true }],
    ins: (l) => [['This month', E.money(E.sum(l.filter((x) => String(x.date).slice(0, 7) === monthKey()), (x) => num(x.amount)))], ['Recurring per month', E.money(E.sum(l.filter((x) => x.recurring), (x) => num(x.amount)))], ['Top stream', (() => { const c = {}; l.forEach((x) => (c[x.stream || 'Other'] = (c[x.stream || 'Other'] || 0) + num(x.amount))); const e = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return e ? e[0] : ''; })()]],
    tpl: [['Subscription payment', { stream: 'Subscriptions', recurring: true }], ['Project fee', { stream: 'Services', invoiced: true }]],
    samples: () => [{ title: 'Monthly retainer', date: d(-3), amount: 2500, stream: 'Services', client: 'Halcyon Ltd', recurring: true, invoiced: true }, { title: 'Tote bag sales', date: d(-1), amount: 480, stream: 'Product sales' }, { title: 'Workshop', date: d(-20), amount: 1200, stream: 'Consulting' }]
  });

  const kpiProg = (it) => { const a = +it.actual, g = +it.target; if (isNaN(a) || !g || it.actual === '' || it.actual == null) return ''; return Math.max(0, Math.min(100, it.dir === 'Lower is better' ? (g / (a || g)) * 100 : (a / g) * 100)); };
  A('kpis', 'KPI Scorecard', 'KPI', 'chart', B, 'Track key metrics against targets with direction, owner and a history of readings.', {
    board: 'health', sort: 'title', views: ['list', 'table', 'board', 'chart'], titleLabel: 'Metric',
    fields: [t('unit', 'Unit', { def: '' }), s('dir', 'Better when', ['Higher is better', 'Lower is better'], { def: 'Higher is better' }), n('target', 'Target', { dec: 2 }), n('actual', 'Actual', { dec: 2, card: true, list: true }), pg('prog', 'Progress to target', { calc: kpiProg }),
      s('health', 'Health', [['On track', 'On track', '#0f9d76'], ['At risk', 'At risk', '#d97706'], ['Off track', 'Off track', '#dc2626']], { calc: (it) => { const p = kpiProg(it); return p === '' ? '' : p >= 90 ? 'On track' : p >= 70 ? 'At risk' : 'Off track'; }, list: true }),
      t('owner', 'Owner'), t('period', 'Period', { def: 'Monthly' }), ln('hist', 'History', [{ k: 'date', label: 'Date', type: 'date', w: '160px', def: () => T() }, { k: 'value', label: 'Value', type: 'number', w: '140px' }]), lt('notes', 'Notes')],
    chart: [{ title: 'Progress to target', render: (l) => E.barChart(l.filter((x) => kpiProg(x) !== '').map((x) => ({ l: x.title, v: Math.round(kpiProg(x)), c: kpiProg(x) >= 90 ? '#0f9d76' : kpiProg(x) >= 70 ? '#d97706' : '#dc2626' })), { max: 100 }) }],
    ins: (l) => [['Off track', cnt(l, (x) => kpiProg(x) !== '' && kpiProg(x) < 70)], ['On track', cnt(l, (x) => kpiProg(x) !== '' && kpiProg(x) >= 90)], ['No reading', cnt(l, (x) => x.actual === '' || x.actual == null)]],
    tpl: [['Revenue KPI', { unit: '$', dir: 'Higher is better', period: 'Monthly' }], ['Churn KPI', { unit: '%', dir: 'Lower is better', period: 'Monthly' }]],
    quick: (it, api) => [{ label: 'Record reading', icon: 'plus', run: async (x) => { const v = await UI.form({ title: 'New reading for ' + (x.title || 'KPI'), ok: 'Save', fields: [{ name: 'value', label: 'Value', type: 'number', step: 'any', value: x.actual }] }); if (v && v.value != null && v.value !== '') { api.update(x.id, { actual: +v.value, hist: (x.hist || []).concat({ date: T(), value: +v.value }) }, 'KPI reading'); K.shell.render(); } } }],
    samples: () => [{ title: 'Monthly revenue', unit: '$', target: 20000, actual: 17500, owner: 'Ana', hist: [{ date: d(-30), value: 15800 }, { date: T(), value: 17500 }] }, { title: 'Customer churn', unit: '%', dir: 'Lower is better', target: 3, actual: 4.1, owner: 'Lee' }]
  });

  A('salescomm', 'Sales Commissions', 'Commission', 'deals', B, 'Commission tracking per rep and sale, with rates, amounts owed and paid status.', {
    date: 'date', amount: 'commission', sort: '-date', views: ['table', 'list', 'chart', 'calendar'], defaultView: 'table', titleLabel: 'Deal / sale',
    fields: [t('rep', 'Rep', { list: true }), dt('date', 'Closed on', { def: () => T() }), m('sale', 'Sale amount', { sum: true }), pc('rate', 'Commission rate', { def: 5 }), m('commission', 'Commission', { calc: (it) => (num(it.sale) * num(it.rate)) / 100, sum: true, list: true }), ck('paid', 'Paid'), dt('paidOn', 'Paid on'), lt('notes', 'Notes', { rows: 2 })],
    chart: [{ title: 'Commission by rep', render: (l) => { const by = {}; l.forEach((x) => (by[x.rep || 'Unassigned'] = (by[x.rep || 'Unassigned'] || 0) + (num(x.sale) * num(x.rate)) / 100)); return E.barChart(Object.entries(by).map(([k, v]) => ({ l: k, v })), { money: true }); } }],
    ins: (l) => [['Unpaid', E.money(E.sum(l.filter((x) => !x.paid), (x) => (num(x.sale) * num(x.rate)) / 100))], ['This month', E.money(E.sum(l.filter((x) => String(x.date).slice(0, 7) === monthKey()), (x) => (num(x.sale) * num(x.rate)) / 100))], ['Reps', new Set(l.map((x) => x.rep).filter(Boolean)).size]],
    tpl: [['Standard 5%', { rate: 5 }], ['Enterprise 8%', { rate: 8 }]],
    quick: () => [{ label: 'Mark paid', icon: 'check', run: (x) => { K.db.update('salescomm', x.id, { paid: true, paidOn: T() }); K.shell.render(); } }],
    samples: () => [{ title: 'Northwind annual plan', rep: 'Priya', date: d(-6), sale: 9600, rate: 6 }, { title: 'Orbit onboarding', rep: 'Tom', date: d(-14), sale: 3200, rate: 5, paid: true, paidOn: d(-3) }]
  });

  /* =============================== TEAMS =============================== */
  const roomHours = (it) => mins(it.start, it.end) / 60;
  const clash = (l, it) => l.some((o) => o.id !== it.id && o.status !== 'Cancelled' && o.room === it.room && o.date === it.date && o.start < it.end && o.end > it.start);
  A('rooms', 'Room Booking', 'Booking', 'building', TM, 'Book meeting rooms and shared spaces by date and time, with clash warnings.', {
    date: 'date', sort: 'date', views: ['list', 'table', 'calendar', 'chart'], titleLabel: 'Meeting',
    fields: [t('room', 'Room', { list: true }), dt('date', 'Date', { def: () => T() }), tm('start', 'Start', { def: '09:00' }), tm('end', 'End', { def: '10:00' }), n('hours', 'Hours', { dec: 2, calc: roomHours, sum: true }), t('booker', 'Booked by'), n('people', 'Attendees', { def: 4 }), s('status', 'Status', ['Booked', 'Cancelled'], { def: 'Booked' }), cl('setup', 'Setup needed'), lt('notes', 'Notes', { rows: 2 })],
    badge: (it) => (it.status !== 'Cancelled' && clash(K.db.all('rooms'), it) ? '<span class="ra-pill" style="--c:#dc2626">Clash</span>' : ''),
    chart: [{ title: 'Hours booked by room', render: (l) => { const by = {}; l.filter((x) => x.status !== 'Cancelled').forEach((x) => (by[x.room || 'No room'] = (by[x.room || 'No room'] || 0) + roomHours(x))); return E.barChart(Object.entries(by).map(([k, v]) => ({ l: k, v: +v.toFixed(1) }))); } }],
    ins: (l) => [['Today', cnt(l, (x) => x.date === T() && x.status !== 'Cancelled')], ['Clashes', cnt(l, (x) => x.status !== 'Cancelled' && clash(l, x))], ['Hours this week', rd(E.sum(l.filter((x) => x.date >= d(-6) && x.date <= T() && x.status !== 'Cancelled'), roomHours))]],
    tpl: [['Team meeting', { room: 'Room A', people: 8 }], ['Interview', { room: 'Room B', people: 3 }]],
    samples: () => [{ title: 'Sprint planning', room: 'Room A', date: T(), start: '10:00', end: '11:30', booker: 'Dana', people: 8 }, { title: 'Candidate interview', room: 'Room B', date: d(1), start: '14:00', end: '15:00', booker: 'Lee', people: 3 }]
  });

  A('shifts', 'Shift Schedule', 'Shift', 'clock', TM, 'Staff shifts by person, role and day, with hours worked and swap requests.', {
    date: 'date', board: 'status', sort: 'date', views: ['list', 'table', 'calendar', 'board', 'chart'], titleLabel: 'Person',
    fields: [dt('date', 'Date', { def: () => T() }), tm('start', 'Start', { def: '09:00' }), tm('end', 'End', { def: '17:00' }), n('hours', 'Hours', { dec: 2, calc: (it) => mins(it.start, it.end) / 60, sum: true, list: true }), t('role', 'Role', { list: true }), t('where', 'Location'), s('status', 'Status', ['Scheduled', 'Swap requested', 'Completed', 'Missed'], { def: 'Scheduled' }), lt('notes', 'Notes', { rows: 2 })],
    chart: [{ title: 'Hours per person', render: (l) => { const by = {}; l.forEach((x) => (by[x.title || 'Unnamed'] = (by[x.title || 'Unnamed'] || 0) + mins(x.start, x.end) / 60)); return E.barChart(Object.entries(by).map(([k, v]) => ({ l: k, v: +v.toFixed(1) }))); } }],
    ins: (l) => [['Shifts this week', cnt(l, (x) => x.date >= T() && x.date <= d(6))], ['Swap requests', cnt(l, (x) => x.status === 'Swap requested')], ['Hours next 7 days', rd(E.sum(l.filter((x) => x.date >= T() && x.date <= d(6)), (x) => mins(x.start, x.end) / 60))]],
    tpl: [['Day shift', { start: '09:00', end: '17:00' }], ['Evening shift', { start: '16:00', end: '23:00' }]],
    samples: () => [{ title: 'Alex Rowe', date: T(), start: '09:00', end: '17:00', role: 'Front desk', where: 'Main' }, { title: 'Mia Chen', date: d(1), start: '12:00', end: '20:00', role: 'Barista', status: 'Swap requested' }]
  });

  A('kudos', 'Kudos', 'Kudos', 'star', TM, 'Peer recognition: who thanked whom, for which value, with a leaderboard of recipients.', {
    date: 'date', sort: '-date', views: ['list', 'table', 'chart'], plural: 'Kudos', titleLabel: 'Headline',
    fields: [t('from', 'From', { list: true }), t('to', 'To', { list: true }), dt('date', 'Date', { def: () => T() }), s('value', 'Value', ['Teamwork', 'Craft', 'Initiative', 'Customer focus', 'Above and beyond'], { list: true }), ck('shared', 'Shared with the team'), md('message', 'Message', { rows: 4 })],
    chart: [{ title: 'Most recognised', render: (l) => { const by = {}; l.forEach((x) => x.to && (by[x.to] = (by[x.to] || 0) + 1)); return E.barChart(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => ({ l: k, v }))); } }, { title: 'By value', type: 'bar', by: 'value' }],
    ins: (l) => [['This month', cnt(l, (x) => String(x.date).slice(0, 7) === monthKey())], ['Most recognised', (() => { const c = {}; l.forEach((x) => x.to && (c[x.to] = (c[x.to] || 0) + 1)); const e = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return e ? e[0] + ' (' + e[1] + ')' : ''; })()], ['Most generous', (() => { const c = {}; l.forEach((x) => x.from && (c[x.from] = (c[x.from] || 0) + 1)); const e = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return e ? e[0] : ''; })()]],
    tpl: [['Thank you', { value: 'Teamwork' }], ['Above and beyond', { value: 'Above and beyond' }]],
    samples: () => [{ title: 'Saved the release', from: 'Dana', to: 'Sam', date: d(-2), value: 'Above and beyond', shared: true, message: 'Stayed late to fix the release blocker.' }, { title: 'Great onboarding doc', from: 'Lee', to: 'Mia', date: d(-9), value: 'Craft' }]
  });

  A('oneonones', '1:1 Notes', '1:1', 'meeting', TM, 'One-to-one meeting notes with mood, topics, action items and the next meeting date.', {
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar', 'chart'], titleLabel: 'Meeting title',
    fields: [t('person', 'With', { list: true }), dt('date', 'Date', { def: () => T() }), rt('mood', 'Their mood'), dt('next', 'Next 1:1', { due: 2 }), s('cadence', 'Cadence', ['Weekly', 'Fortnightly', 'Monthly'], { def: 'Fortnightly' }), md('topics', 'Topics discussed', { rows: 5 }), cl('actions', 'Action items'), md('private', 'Private notes', { rows: 3 })],
    chart: [{ title: 'Mood over time', type: 'line', x: 'date', y: ['mood'] }],
    ins: (l) => [['Overdue next 1:1', cnt(l, (x) => x.next && x.next < T())], ['Open actions', E.sum(l, (x) => cnt(x.actions || [], (a) => !a.d))], ['Average mood', rd(avg(l, (x) => x.mood)) ? rd(avg(l, (x) => x.mood)) + ' / 5' : '']],
    tpl: [['Weekly check-in', { cadence: 'Weekly', topics: '- Wins\n- Blockers\n- Priorities' }], ['Career conversation', { cadence: 'Monthly', topics: '- Growth goals\n- Feedback' }]],
    samples: () => [{ title: 'Check-in with Sam', person: 'Sam', date: d(-4), mood: 4, next: d(10), topics: '- Release stress\n- Moving to backend', actions: [{ t: 'Share design doc', d: false }, { t: 'Book training', d: true }] }]
  });

  const lvlAvg = (it) => avg(it.skills || [], (r) => r.level);
  A('skills', 'Skills Matrix', 'Person', 'sliders', TM, 'Team skills with levels from 1 to 5 against goals, to spot gaps and plan development.', {
    sort: 'title', views: ['list', 'table', 'chart'], plural: 'People', titleLabel: 'Name',
    fields: [t('role', 'Role', { list: true }), t('team', 'Team'), n('avg', 'Average level', { dec: 1, calc: lvlAvg, list: true }), n('gaps', 'Skills below goal', { calc: (it) => cnt(it.skills || [], (r) => num(r.level) < num(r.goal)) }),
      ln('skills', 'Skills', [{ k: 'skill', label: 'Skill' }, { k: 'level', label: 'Level 1–5', type: 'number', w: '110px', def: 3 }, { k: 'goal', label: 'Goal', type: 'number', w: '90px', def: 4 }]), md('plan', 'Development plan', { rows: 4 })],
    chart: [{ title: 'Average level for each skill', render: (l) => { const by = {}; l.forEach((x) => (x.skills || []).forEach((r) => { if (!r.skill) return; (by[r.skill] = by[r.skill] || []).push(num(r.level)); })); return E.barChart(Object.entries(by).map(([k, v]) => ({ l: k + ' (' + v.length + ')', v: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) })), { max: 5 }); } }],
    ins: (l) => [['People', l.length], ['With gaps', cnt(l, (x) => cnt(x.skills || [], (r) => num(r.level) < num(r.goal)) > 0)], ['Team average', rd(avg(l, lvlAvg))]],
    tpl: [['Engineer', { role: 'Engineer', skills: [{ skill: 'Testing', level: 3, goal: 4 }, { skill: 'System design', level: 2, goal: 4 }] }], ['Designer', { role: 'Designer', skills: [{ skill: 'Prototyping', level: 3, goal: 4 }, { skill: 'Research', level: 2, goal: 3 }] }]],
    samples: () => [{ title: 'Sam Okafor', role: 'Engineer', team: 'Platform', skills: [{ skill: 'Testing', level: 4, goal: 4 }, { skill: 'System design', level: 2, goal: 4 }, { skill: 'Mentoring', level: 3, goal: 3 }] }]
  });

  A('training', 'Training Records', 'Course', 'school', TM, 'Training and certification records with hours, cost, completion and expiry reminders.', {
    board: 'status', date: 'due', amount: 'cost', sort: 'due', titleLabel: 'Course',
    fields: [t('person', 'Person', { list: true }), t('provider', 'Provider'), s('status', 'Status', ['Planned', 'In progress', 'Completed', 'Skipped'], { def: 'Planned' }), dt('due', 'Due / completed', { due: 7 }), n('hours', 'Hours', { dec: 1, sum: true }), m('cost', 'Cost', { sum: true }), ck('cert', 'Certificate received'), dt('expires', 'Certificate expires', { due: 60 }), md('notes', 'Notes', { rows: 3 })],
    ins: (l) => [['Hours completed', rd(E.sum(l.filter((x) => x.status === 'Completed'), (x) => num(x.hours)))], ['Certs expiring in 90 days', cnt(l, (x) => x.expires && x.expires >= T() && x.expires <= d(90))], ['Spend this year', E.money(E.sum(l.filter((x) => String(x.due).slice(0, 4) === T().slice(0, 4)), (x) => num(x.cost)))]],
    tpl: [['Compliance course', { hours: 2, cost: 0 }], ['Conference', { hours: 16, cost: 900 }]],
    samples: () => [{ title: 'First aid at work', person: 'Alex Rowe', provider: 'SafeCo', status: 'Completed', due: d(-100), hours: 8, cost: 120, cert: true, expires: d(260) }, { title: 'Advanced SQL', person: 'Sam Okafor', status: 'In progress', due: d(14), hours: 12, cost: 300 }]
  });

  A('announcements', 'Announcements', 'Announcement', 'megaphone', TM, 'Draft, schedule and archive internal announcements with audience and pinned notices.', {
    board: 'status', date: 'publish', sort: '-publish', titleLabel: 'Headline',
    fields: [s('audience', 'Audience', ['Everyone', 'Managers', 'Engineering', 'Sales', 'Support', 'Leadership'], { def: 'Everyone', list: true }), s('status', 'Status', ['Draft', 'Scheduled', 'Published', 'Archived'], { def: 'Draft' }), dt('publish', 'Publish on', { due: 1 }), ck('pinned', 'Pinned'), t('author', 'Author'), md('body', 'Message', { rows: 8 })],
    ins: (l) => [['Drafts', cnt(l, (x) => x.status === 'Draft')], ['Scheduled', cnt(l, (x) => x.status === 'Scheduled')], ['Pinned', cnt(l, (x) => x.pinned && x.status === 'Published')]],
    tpl: [['Company news', { audience: 'Everyone' }], ['Policy change', { audience: 'Everyone', pinned: true }]],
    quick: (it) => [{ label: 'Copy as plain text', icon: 'copy', run: (x) => copy((x.title || '') + '\n\n' + (x.body || '')) }],
    samples: () => [{ title: 'Office closed on Friday', audience: 'Everyone', status: 'Published', publish: d(-2), pinned: true, author: 'People team', body: 'The office will be closed for maintenance.' }, { title: 'New expenses policy', audience: 'Managers', status: 'Draft' }]
  });

  A('reviews', 'Performance Reviews', 'Review', 'trophy', TM, 'Review cycles with competency ratings, strengths, growth areas and goals for the next period.', {
    board: 'status', date: 'due', sort: 'due', titleLabel: 'Person',
    fields: [t('cycle', 'Cycle', { list: true, def: () => 'H' + (new Date().getMonth() < 6 ? 1 : 2) + ' ' + new Date().getFullYear() }), s('status', 'Stage', ['Not started', 'Self review', 'Manager review', 'Calibration', 'Delivered'], { def: 'Not started' }), dt('due', 'Due', { due: 7 }), t('reviewer', 'Reviewer'), n('overall', 'Overall rating (1–5)', { dec: 1, calc: (it) => avg(it.ratings || [], (r) => r.score), list: true, card: true }),
      ln('ratings', 'Competencies', [{ k: 'comp', label: 'Competency' }, { k: 'score', label: 'Score 1–5', type: 'number', w: '110px' }, { k: 'note', label: 'Evidence' }]), md('strengths', 'Strengths', { rows: 4 }), md('growth', 'Growth areas', { rows: 4 }), cl('goals', 'Goals for next period')],
    ins: (l) => [['Not delivered', cnt(l, (x) => x.status !== 'Delivered')], ['Overdue', cnt(l, (x) => x.due && x.due < T() && x.status !== 'Delivered')], ['Average rating', rd(avg(l, (x) => avg(x.ratings || [], (r) => r.score)))]],
    tpl: [['Mid-year review', { ratings: [{ comp: 'Delivery' }, { comp: 'Collaboration' }, { comp: 'Ownership' }] }], ['Annual review', { ratings: [{ comp: 'Delivery' }, { comp: 'Collaboration' }, { comp: 'Ownership' }, { comp: 'Growth' }] }]],
    samples: () => [{ title: 'Sam Okafor', status: 'Manager review', due: d(9), reviewer: 'Dana', ratings: [{ comp: 'Delivery', score: 4, note: 'Shipped 3 big features' }, { comp: 'Collaboration', score: 5 }], strengths: '- Reliable\n- Great mentor', goals: [{ t: 'Lead a project', d: false }] }]
  });
})();

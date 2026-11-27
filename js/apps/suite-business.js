/* Business and team apps (GSD 4): clients, quotes, contracts, purchase orders, vendors, assets, licences, domains,
   shipments, campaigns, content calendar, event planner, sprints, standups, retrospectives, decision log, SOPs,
   team directory, time off, onboarding. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc, E = K.rec;
  const d = (n) => E.addDays(U.today(), n);
  const B = 'Business', T = 'Teams';
  const V5 = 5;
  const dueBadge = (date, soon = 30) => { if (!date) return ''; const n = E.days(U.today(), date); return '<span class="ra-pill" style="--c:' + (n < 0 ? '#dc2626' : n <= soon ? '#d97706' : '#0f9d76') + '">' + (n < 0 ? 'Expired ' + Math.abs(n) + 'd ago' : n === 0 ? 'Today' : n + 'd left') + '</span>'; };
  const PRI = [['low', 'Low', '#64748b'], ['medium', 'Medium', '#2f5bea'], ['high', 'High', '#d97706'], ['critical', 'Critical', '#dc2626']];
  const ask = async (title, fields) => UI.form({ title, ok: 'OK', fields });

  /* shared line-item documents (quotes and purchase orders) */
  const docTotals = (it) => { const sub = E.sum(it.items || [], (r) => (+r.qty || 0) * (+r.price || 0)); const disc = +it.discount || 0; const tax = ((sub - disc) * (+it.tax || 0)) / 100; return { sub, disc, tax, total: sub - disc + tax }; };
  const lineCols = [{ k: 'desc', label: 'Description' }, { k: 'qty', label: 'Qty', type: 'number', w: '80px', def: 1 }, { k: 'price', label: 'Unit price', type: 'money', w: '120px', def: 0 }, { k: 'amt', label: 'Amount', type: 'money', w: '120px', calc: (r) => (+r.qty || 0) * (+r.price || 0) }];
  const lineTotal = (rows, it) => { const t = docTotals(Object.assign({}, it, { items: rows })); return 'Subtotal <b>' + E.money(t.sub) + '</b>' + (t.disc ? ' · discount −' + E.money(t.disc) : '') + (t.tax ? ' · tax ' + E.money(t.tax) : '') + ' · Total <b>' + E.money(t.total) + '</b>'; };
  const docMd = (kind, it, party, partyLabel) => { const t = docTotals(it); return '# ' + kind + ' ' + (it.number || '') + '\n\n| | |\n| --- | --- |\n| ' + partyLabel + ' | ' + String(party || '').replace(/\n/g, ', ') + ' |\n| Date | ' + (it.date ? U.fmtDay(it.date) : '') + ' |\n' + (it.valid ? '| Valid until | ' + U.fmtDay(it.valid) + ' |\n' : '') + (it.deliver ? '| Deliver by | ' + U.fmtDay(it.deliver) + ' |\n' : '') + '\n| Description | Qty | Unit price | Amount |\n| --- | --- | --- | --- |\n' + (it.items || []).map((r) => '| ' + String(r.desc || '').replace(/\|/g, '/') + ' | ' + (r.qty || 0) + ' | ' + E.money(r.price || 0) + ' | ' + E.money((+r.qty || 0) * (+r.price || 0)) + ' |').join('\n') + '\n\n**Subtotal:** ' + E.money(t.sub) + (t.disc ? '  \n**Discount:** −' + E.money(t.disc) : '') + (it.tax ? '  \n**Tax (' + it.tax + '%):** ' + E.money(t.tax) : '') + '  \n**Total:** ' + E.money(t.total) + '\n\n' + (it.terms || ''); };
  const nextNo = (col, prefix) => { const n = K.db.all(col).map((x) => parseInt(String(x.number || '').replace(/\D/g, ''), 10) || 0); return prefix + String((n.length ? Math.max(...n) : 0) + 1).padStart(4, '0'); };

  /* ---------- Clients ---------- */
  const lifetime = (it) => E.sum(K.db.all('invoices').filter((x) => x.status === 'paid' && (x.client || '').toLowerCase().includes((it.title || '\u0000').toLowerCase())), (x) => E.sum(x.items || [], (r) => (+r.qty || 0) * (+r.price || 0)) - (+x.discount || 0));
  E.define({
    key: 'clients', since: V5, title: 'Clients', noun: 'Client', icon: 'building', group: B, desc: 'Client accounts with tiers, health, contacts and lifetime value from paid invoices.',
    board: 'health', views: ['list', 'table', 'board', 'gallery'], titleLabel: 'Company name',
    fields: [
      { k: 'industry', label: 'Industry', type: 'select', options: ['Technology', 'Retail', 'Finance', 'Healthcare', 'Education', 'Manufacturing', 'Media', 'Non-profit', 'Government', 'Other'], list: true },
      { k: 'tier', label: 'Tier', type: 'select', def: 'standard', options: [['key', 'Key account', '#7c3aed'], ['standard', 'Standard', '#2f5bea'], ['small', 'Small', '#64748b']] },
      { k: 'health', label: 'Health', type: 'select', def: 'good', options: [['good', 'Healthy', '#0f9d76'], ['watch', 'Watch', '#d97706'], ['risk', 'At risk', '#dc2626'], ['churned', 'Churned', '#94a3b8']] },
      { k: 'contact', label: 'Main contact', type: 'ref', col: 'contacts' },
      { k: 'email', label: 'Billing email', type: 'email' }, { k: 'phone', label: 'Phone', type: 'phone' }, { k: 'website', label: 'Website', type: 'url' },
      { k: 'since', label: 'Client since', type: 'date' },
      { k: 'ltv', label: 'Lifetime value (paid invoices)', type: 'money', sum: true, calc: lifetime, card: true },
      { k: 'address', label: 'Address', type: 'longtext', rows: 2 },
      { k: 'notes', label: 'Account notes', type: 'md', rows: 4 }
    ],
    quick: (it) => [{ label: 'New invoice', icon: 'invoice', run: (x) => { const inv = K.rec.defs.invoices.api.create({ client: x.title, contact: x.contact || '' }, false); K.db.link('clients:' + x.id, 'invoices:' + inv.id); location.hash = '#/invoices/' + inv.id; } }],
    samples: () => [{ title: 'Northwind Ltd', industry: 'Retail', tier: 'key', health: 'good', since: d(-400), website: 'northwind.example' }, { title: 'Globex', industry: 'Technology', tier: 'standard', health: 'watch', since: d(-90) }]
  });

  /* ---------- Quotes ---------- */
  E.define({
    key: 'quotes', since: V5, title: 'Quotes', noun: 'Quote', icon: 'quote2', group: B, desc: 'Estimates and proposals with line items. Export to PDF and convert accepted quotes into invoices.',
    board: 'status', amount: 'total', date: 'valid', sort: '-date', views: ['list', 'board', 'table', 'calendar'], titleLabel: 'Quote title',
    fields: [
      { k: 'number', label: 'Quote number', type: 'text', list: true },
      { k: 'client', label: 'Prepared for', type: 'text', list: true },
      { k: 'date', label: 'Date', type: 'date', def: () => U.today() },
      { k: 'valid', label: 'Valid until', type: 'date', due: 5, def: () => d(30) },
      { k: 'status', label: 'Status', type: 'select', def: 'draft', options: [['draft', 'Draft', '#64748b'], ['sent', 'Sent', '#2f5bea'], ['accepted', 'Accepted', '#0f9d76'], ['declined', 'Declined', '#dc2626'], ['expired', 'Expired', '#94a3b8']] },
      { k: 'tax', label: 'Tax %', type: 'percent', def: 0 }, { k: 'discount', label: 'Discount', type: 'money', def: 0 },
      { k: 'total', label: 'Total', type: 'money', sum: true, calc: (it) => docTotals(it).total },
      { k: 'items', label: 'Line items', type: 'lines', addLabel: 'Add line', cols: lineCols, total: lineTotal },
      { k: 'terms', label: 'Scope, assumptions and terms', type: 'md', rows: 4 }
    ],
    init: () => ({ number: nextNo('quotes', 'Q-'), items: [{ desc: '', qty: 1, price: 0 }] }),
    summary: (l) => [[l.length, 'quotes'], [E.money(E.sum(l.filter((x) => x.status === 'sent'), (x) => docTotals(x).total)), 'awaiting answer'], [E.money(E.sum(l.filter((x) => x.status === 'accepted'), (x) => docTotals(x).total)), 'accepted'], [Math.round((l.filter((x) => x.status === 'accepted').length / Math.max(1, l.filter((x) => ['accepted', 'declined'].includes(x.status)).length)) * 100) + '%', 'win rate']],
    quick: (it, api) => [
      { label: 'Quote PDF', icon: 'download', run: (x) => K.exp.mdExport((x.number || 'Quote') + ' ' + (x.client || ''), docMd('Quote', x, x.client, 'Prepared for'), 'pdf') },
      { label: 'Convert to invoice', icon: 'invoice', run: (x) => { const inv = K.rec.defs.invoices.api.create({ title: x.title, client: x.client, items: U.clone(x.items || []), tax: x.tax || 0, discount: x.discount || 0, terms: x.terms || '' }, false); api.update(x.id, { status: 'accepted' }, 'Accept quote'); K.db.link('quotes:' + x.id, 'invoices:' + inv.id); UI.toast('Invoice ' + inv.number + ' created and linked'); location.hash = '#/invoices/' + inv.id; } }
    ],
    actions: (it) => [{ label: 'Quote as Word (.docx)', icon: 'download', run: () => { const x = K.db.get('quotes', it.id); K.exp.mdExport((x.number || 'Quote') + ' ' + (x.client || ''), docMd('Quote', x, x.client, 'Prepared for'), 'docx'); } }],
    samples: () => [{ title: 'Website redesign', number: 'Q-0001', client: 'Globex', status: 'sent', date: d(-3), valid: d(27), tax: 20, items: [{ desc: 'Discovery workshop', qty: 1, price: 900 }, { desc: 'Design (days)', qty: 8, price: 650 }, { desc: 'Build (days)', qty: 10, price: 700 }], terms: 'Two rounds of revisions included.' }]
  });

  /* ---------- Contracts ---------- */
  const noticeBy = (it) => (it.end && +it.notice ? E.addDays(it.end, -+it.notice) : '');
  E.define({
    key: 'contracts', since: V5, title: 'Contracts', noun: 'Contract', icon: 'contract', group: B, desc: 'Agreements with values, terms, renewal dates and notice deadlines.',
    board: 'status', date: 'end', sort: 'end', views: ['list', 'table', 'board', 'timeline', 'calendar'],
    fields: [
      { k: 'party', label: 'Counterparty', type: 'text', list: true },
      { k: 'kind', label: 'Type', type: 'select', options: ['Service agreement', 'NDA', 'Employment', 'Lease', 'Supplier', 'Licence', 'Partnership', 'Other'], list: true },
      { k: 'status', label: 'Status', type: 'select', def: 'active', options: [['draft', 'Draft', '#64748b'], ['review', 'In review', '#d97706'], ['active', 'Active', '#0f9d76'], ['expired', 'Expired', '#94a3b8'], ['terminated', 'Terminated', '#dc2626']] },
      { k: 'start', label: 'Start', type: 'date', def: () => U.today() }, { k: 'end', label: 'End', type: 'date', def: () => d(365) },
      { k: 'value', label: 'Contract value', type: 'money', sum: true },
      { k: 'autorenew', label: 'Renews automatically', type: 'check' },
      { k: 'notice', label: 'Notice period (days)', type: 'number', dec: 0, def: 30 },
      { k: 'noticeBy', label: 'Give notice by', type: 'date', calc: noticeBy },
      { k: 'owner', label: 'Owner', type: 'text' },
      { k: 'terms', label: 'Key terms', type: 'md', rows: 5 },
      { k: 'obligations', label: 'Obligations', type: 'checklist', def: [] }
    ],
    badge: (it) => (it.status === 'active' ? dueBadge(noticeBy(it) || it.end, 30) : ''),
    samples: () => [{ title: 'Office lease', party: 'City Properties', kind: 'Lease', status: 'active', start: d(-300), end: d(65), value: 30000, autorenew: true, notice: 60 }, { title: 'Design agency retainer', party: 'Studio North', kind: 'Service agreement', status: 'active', start: d(-30), end: d(335), value: 18000, notice: 30 }]
  });

  /* ---------- Purchase orders ---------- */
  E.define({
    key: 'purchases', since: V5, title: 'Purchase Orders', noun: 'Purchase order', icon: 'cart2', group: B, desc: 'Order from suppliers with line items, approvals, delivery dates and PDF export.',
    board: 'status', amount: 'total', date: 'deliver', sort: '-date', views: ['list', 'board', 'table', 'calendar'], titleLabel: 'Order title',
    fields: [
      { k: 'number', label: 'PO number', type: 'text', list: true },
      { k: 'vendor', label: 'Supplier', type: 'ref', col: 'vendors' },
      { k: 'supplier', label: 'Supplier name', type: 'text', list: true },
      { k: 'date', label: 'Order date', type: 'date', def: () => U.today() },
      { k: 'deliver', label: 'Deliver by', type: 'date', due: 3, def: () => d(14) },
      { k: 'status', label: 'Status', type: 'select', def: 'draft', options: [['draft', 'Draft', '#64748b'], ['approval', 'Awaiting approval', '#d97706'], ['ordered', 'Ordered', '#2f5bea'], ['received', 'Received', '#0f9d76'], ['cancelled', 'Cancelled', '#94a3b8']] },
      { k: 'tax', label: 'Tax %', type: 'percent', def: 0 }, { k: 'discount', label: 'Discount', type: 'money', def: 0 },
      { k: 'total', label: 'Total', type: 'money', sum: true, calc: (it) => docTotals(it).total },
      { k: 'items', label: 'Items', type: 'lines', addLabel: 'Add item', cols: lineCols, total: lineTotal },
      { k: 'terms', label: 'Delivery instructions', type: 'md', rows: 3 }
    ],
    init: () => ({ number: nextNo('purchases', 'PO-'), items: [{ desc: '', qty: 1, price: 0 }] }),
    quick: (it, api) => [{ label: 'PO PDF', icon: 'download', run: (x) => K.exp.mdExport((x.number || 'PO') + ' ' + (x.supplier || ''), docMd('Purchase order', x, x.supplier, 'Supplier'), 'pdf') }, { label: 'Received', icon: 'check', run: (x) => { api.update(x.id, { status: 'received' }, 'Receive order'); K.shell.render(); } }],
    samples: () => [{ title: 'Office chairs', number: 'PO-0001', supplier: 'Seat Co', status: 'ordered', date: d(-4), deliver: d(6), tax: 20, items: [{ desc: 'Ergonomic chair', qty: 6, price: 189 }] }]
  });

  /* ---------- Vendors ---------- */
  E.define({
    key: 'vendors', since: V5, title: 'Vendors', noun: 'Vendor', icon: 'truck', group: B, desc: 'Suppliers with categories, terms, ratings and contacts.',
    views: ['list', 'table', 'gallery'], filters: ['category'], titleLabel: 'Vendor name',
    fields: [
      { k: 'category', label: 'Category', type: 'select', options: ['Supplies', 'Software', 'Services', 'Logistics', 'Manufacturing', 'Marketing', 'Facilities', 'Other'], list: true },
      { k: 'rating', label: 'Rating', type: 'rating', card: true },
      { k: 'contact', label: 'Contact person', type: 'text' }, { k: 'email', label: 'Email', type: 'email' }, { k: 'phone', label: 'Phone', type: 'phone' }, { k: 'website', label: 'Website', type: 'url' },
      { k: 'terms', label: 'Payment terms', type: 'select', options: ['Prepaid', 'Net 15', 'Net 30', 'Net 60', 'On delivery'] },
      { k: 'account', label: 'Account number', type: 'text' },
      { k: 'spend', label: 'Spend (received POs)', type: 'money', sum: true, calc: (it) => E.sum(K.db.all('purchases').filter((p) => p.vendor === it.id && p.status === 'received'), (p) => docTotals(p).total) },
      { k: 'notes', label: 'Notes', type: 'md', rows: 3 }
    ],
    samples: () => [{ title: 'Seat Co', category: 'Supplies', rating: 4, terms: 'Net 30', email: 'orders@seatco.example' }, { title: 'CloudHost', category: 'Software', rating: 5, terms: 'Prepaid' }]
  });

  /* ---------- Assets ---------- */
  const bookValue = (it) => { const c = +it.cost || 0, y = +it.life || 0; if (!c || !y || !it.bought) return c; const age = E.days(it.bought, U.today()) / 365.25; return Math.max(+it.salvage || 0, c - ((c - (+it.salvage || 0)) * age) / y); };
  E.define({
    key: 'assets', since: V5, title: 'Assets', noun: 'Asset', icon: 'laptop', group: B, desc: 'Equipment register with owners, serial numbers, warranties and depreciated book value.',
    board: 'status', views: ['table', 'list', 'board', 'chart'], defaultView: 'table', titleLabel: 'Asset name',
    fields: [
      { k: 'tag', label: 'Asset tag', type: 'text', list: true },
      { k: 'category', label: 'Category', type: 'select', options: ['Laptop', 'Desktop', 'Phone', 'Monitor', 'Furniture', 'Vehicle', 'Tool', 'Software', 'Other'] },
      { k: 'status', label: 'Status', type: 'select', def: 'use', options: [['use', 'In use', '#0f9d76'], ['spare', 'Spare', '#2f5bea'], ['repair', 'In repair', '#d97706'], ['retired', 'Retired', '#94a3b8']] },
      { k: 'assigned', label: 'Assigned to', type: 'ref', col: 'team' },
      { k: 'serial', label: 'Serial number', type: 'text' },
      { k: 'bought', label: 'Purchased', type: 'date' },
      { k: 'cost', label: 'Cost', type: 'money', sum: true },
      { k: 'life', label: 'Useful life (years)', type: 'number', def: 3 },
      { k: 'salvage', label: 'Salvage value', type: 'money', def: 0 },
      { k: 'book', label: 'Book value today', type: 'money', sum: true, calc: bookValue },
      { k: 'warranty', label: 'Warranty ends', type: 'date', due: 30 },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    chart: [{ title: 'Book value by category', type: 'bar', by: 'category', sum: 'book', money: true }],
    samples: () => [{ title: 'MacBook Pro 14"', tag: 'IT-0001', category: 'Laptop', status: 'use', serial: 'C02XY123', bought: d(-500), cost: 2199, life: 4, warranty: d(230) }, { title: '27" monitor', tag: 'IT-0002', category: 'Monitor', status: 'spare', bought: d(-800), cost: 349, life: 5 }]
  });

  /* ---------- Software licences ---------- */
  E.define({
    key: 'licenses', since: V5, title: 'Licences', noun: 'Licence', icon: 'key', group: B, desc: 'Software licences and seats with costs per seat and renewal dates.',
    date: 'renewal', sort: 'renewal', views: ['table', 'list', 'calendar'], defaultView: 'table', titleLabel: 'Product',
    fields: [
      { k: 'vendor', label: 'Vendor', type: 'text', list: true },
      { k: 'seats', label: 'Seats', type: 'number', dec: 0, def: 1 }, { k: 'used', label: 'Seats in use', type: 'number', dec: 0, def: 0 },
      { k: 'free', label: 'Seats free', type: 'number', dec: 0, calc: (it) => (+it.seats || 0) - (+it.used || 0) },
      { k: 'cost', label: 'Cost per year', type: 'money', sum: true },
      { k: 'perSeat', label: 'Cost per seat', type: 'money', calc: (it) => (+it.seats ? (+it.cost || 0) / +it.seats : 0) },
      { k: 'renewal', label: 'Renewal', type: 'date', due: 30, def: () => d(365) },
      { k: 'key', label: 'Licence key or account', type: 'text' },
      { k: 'admin', label: 'Admin', type: 'text' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    badge: (it) => ((+it.used || 0) > (+it.seats || 0) ? '<span class="ra-pill" style="--c:#dc2626">Over by ' + ((+it.used || 0) - (+it.seats || 0)) + '</span>' : dueBadge(it.renewal)),
    samples: () => [{ title: 'Design suite', vendor: 'Figma', seats: 5, used: 4, cost: 900, renewal: d(48) }, { title: 'Office apps', vendor: 'Microsoft', seats: 10, used: 11, cost: 1500, renewal: d(200) }]
  });

  /* ---------- Domains ---------- */
  E.define({
    key: 'domains', since: V5, title: 'Domains', noun: 'Domain', icon: 'globe', group: B, desc: 'Domain names and certificates with registrars, DNS hosts and expiry warnings.',
    date: 'expires', sort: 'expires', views: ['table', 'list', 'calendar'], defaultView: 'table', titleLabel: 'Domain name',
    fields: [
      { k: 'registrar', label: 'Registrar', type: 'text', list: true },
      { k: 'expires', label: 'Domain expires', type: 'date', due: 30, def: () => d(365) },
      { k: 'ssl', label: 'Certificate expires', type: 'date', due: 14 },
      { k: 'autorenew', label: 'Auto-renew', type: 'check', def: true },
      { k: 'dns', label: 'DNS host', type: 'text' },
      { k: 'cost', label: 'Cost per year', type: 'money', sum: true },
      { k: 'purpose', label: 'Used for', type: 'select', options: ['Main site', 'Redirect', 'Email', 'Product', 'Parked', 'Other'] },
      { k: 'records', label: 'DNS records', type: 'lines', cols: [{ k: 'type', label: 'Type', type: 'select', options: ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS'], w: '90px' }, { k: 'name', label: 'Name', w: '140px' }, { k: 'value', label: 'Value' }] }
    ],
    badge: (it) => dueBadge([it.expires, it.ssl].filter(Boolean).sort()[0]),
    samples: () => [{ title: 'example.com', registrar: 'Namecheap', expires: d(40), ssl: d(12), autorenew: true, dns: 'Cloudflare', cost: 12, purpose: 'Main site', records: [{ type: 'A', name: '@', value: '203.0.113.10' }, { type: 'MX', name: '@', value: 'mail.example.com' }] }]
  });

  /* ---------- Shipments ---------- */
  const TRACK = { UPS: 'https://www.ups.com/track?tracknum=', FedEx: 'https://www.fedex.com/fedextrack/?trknbr=', DHL: 'https://www.dhl.com/en/express/tracking.html?AWB=', USPS: 'https://tools.usps.com/go/TrackConfirmAction?tLabels=', 'Royal Mail': 'https://www.royalmail.com/track-your-item#/tracking-results/' };
  E.define({
    key: 'shipments', since: V5, title: 'Shipments', noun: 'Shipment', icon: 'package', group: B, desc: 'Incoming and outgoing parcels with carriers, tracking links and delivery dates.',
    board: 'status', date: 'eta', sort: 'eta', views: ['board', 'list', 'table', 'calendar'], defaultView: 'board', titleLabel: 'What is it?',
    fields: [
      { k: 'direction', label: 'Direction', type: 'select', def: 'in', options: [['in', 'Incoming', '#2f5bea'], ['out', 'Outgoing', '#7c3aed']], list: true },
      { k: 'carrier', label: 'Carrier', type: 'select', options: ['UPS', 'FedEx', 'DHL', 'USPS', 'Royal Mail', 'Local courier', 'Other'], list: true },
      { k: 'tracking', label: 'Tracking number', type: 'text' },
      { k: 'status', label: 'Status', type: 'select', def: 'label', options: [['label', 'Label created', '#64748b'], ['transit', 'In transit', '#2f5bea'], ['out', 'Out for delivery', '#d97706'], ['delivered', 'Delivered', '#0f9d76'], ['problem', 'Problem', '#dc2626']] },
      { k: 'eta', label: 'Expected', type: 'date', due: 1 },
      { k: 'from', label: 'From / to', type: 'text' },
      { k: 'cost', label: 'Shipping cost', type: 'money', sum: true },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    quick: () => [{ label: 'Track', icon: 'external', run: (x) => { const b = TRACK[x.carrier]; if (!b || !x.tracking) return UI.toast('Add a supported carrier and tracking number'); if (!K.pref('externalLinkConfirm') || confirm('Open the carrier’s tracking page? This leaves GSD.')) window.open(b + encodeURIComponent(x.tracking), '_blank', 'noopener'); } }],
    samples: () => [{ title: 'Office chairs', direction: 'in', carrier: 'DHL', tracking: '1234567890', status: 'transit', eta: d(2), from: 'Seat Co' }, { title: 'Client samples', direction: 'out', carrier: 'UPS', tracking: '1Z999AA10123456784', status: 'delivered', eta: d(-1), cost: 14.5 }]
  });

  /* ---------- Campaigns ---------- */
  E.define({
    key: 'campaigns', since: V5, title: 'Campaigns', noun: 'Campaign', icon: 'megaphone', group: B, desc: 'Marketing campaigns with budgets, spend, leads, conversions, cost per lead and ROI.',
    board: 'status', date: 'start', end: 'end', views: ['list', 'table', 'board', 'timeline', 'chart'],
    fields: [
      { k: 'channel', label: 'Channel', type: 'select', options: ['Email', 'Search ads', 'Social ads', 'Content', 'Events', 'Partners', 'Print', 'Other'], list: true },
      { k: 'status', label: 'Status', type: 'select', def: 'planned', options: [['planned', 'Planned', '#64748b'], ['live', 'Live', '#0f9d76'], ['paused', 'Paused', '#d97706'], ['done', 'Finished', '#94a3b8']] },
      { k: 'start', label: 'Start', type: 'date', def: () => U.today() }, { k: 'end', label: 'End', type: 'date', def: () => d(30) },
      { k: 'budget', label: 'Budget', type: 'money', sum: true }, { k: 'spend', label: 'Spent', type: 'money', sum: true },
      { k: 'leads', label: 'Leads', type: 'number', dec: 0, sum: true }, { k: 'conv', label: 'Conversions', type: 'number', dec: 0, sum: true },
      { k: 'revenue', label: 'Revenue', type: 'money', sum: true },
      { k: 'cpl', label: 'Cost per lead', type: 'money', calc: (it) => (+it.leads ? (+it.spend || 0) / it.leads : 0) },
      { k: 'roi', label: 'ROI', type: 'percent', calc: (it) => (+it.spend ? (((+it.revenue || 0) - it.spend) / it.spend) * 100 : 0) },
      { k: 'brief', label: 'Brief', type: 'md', rows: 4 }
    ],
    chart: [{ title: 'Spend vs revenue', render: (l) => E.barChart(l.map((x) => ({ l: x.title || 'Untitled', v: +x.revenue || 0, target: +x.spend || 0 })), { money: true }) }, { title: 'Leads by channel', type: 'bar', by: 'channel', sum: 'leads' }],
    samples: () => [{ title: 'Spring newsletter', channel: 'Email', status: 'done', start: d(-60), end: d(-45), budget: 300, spend: 250, leads: 120, conv: 14, revenue: 4200 }, { title: 'Launch ads', channel: 'Social ads', status: 'live', start: d(-7), end: d(21), budget: 2000, spend: 640, leads: 85, conv: 6, revenue: 1800 }]
  });

  /* ---------- Content calendar ---------- */
  E.define({
    key: 'content', since: V5, title: 'Content Calendar', noun: 'Post', icon: 'pencil', group: B, desc: 'Plan blog posts, newsletters and social posts by channel, date and status.',
    board: 'status', date: 'date', defaultView: 'calendar', views: ['calendar', 'board', 'list', 'table'], titleLabel: 'Headline',
    fields: [
      { k: 'channel', label: 'Channel', type: 'select', def: 'Blog', options: [['Blog', 'Blog', '#2f5bea'], ['Newsletter', 'Newsletter', '#7c3aed'], ['LinkedIn', 'LinkedIn', '#0891b2'], ['Instagram', 'Instagram', '#db2777'], ['X', 'X', '#16181d'], ['YouTube', 'YouTube', '#dc2626'], ['Podcast', 'Podcast', '#d97706']], list: true },
      { k: 'status', label: 'Status', type: 'select', def: 'idea', options: [['idea', 'Idea', '#94a3b8'], ['draft', 'Drafting', '#d97706'], ['review', 'In review', '#7c3aed'], ['scheduled', 'Scheduled', '#2f5bea'], ['published', 'Published', '#0f9d76']] },
      { k: 'date', label: 'Publish date', type: 'date', def: () => d(7) },
      { k: 'author', label: 'Author', type: 'text' },
      { k: 'campaign', label: 'Campaign', type: 'ref', col: 'campaigns' },
      { k: 'url', label: 'Published link', type: 'url' },
      { k: 'body', label: 'Copy', type: 'md', rows: 10 },
      { k: 'chars', label: 'Characters', type: 'number', dec: 0, calc: (it) => (it.body || '').length }
    ],
    color: (it) => (E.opt(E.defs.content.fields[0], it.channel) || {}).c,
    calLabel: (it) => (it.channel ? it.channel[0] + ' · ' : '') + (it.title || ''),
    quick: (it, api) => [{ label: 'Copy text', icon: 'copy', run: (x) => (K.copyText || ((t) => navigator.clipboard.writeText(t)))(x.body || '') }],
    samples: () => [{ title: '5 lessons from our relaunch', channel: 'Blog', status: 'draft', date: d(5), author: 'Ana' }, { title: 'Launch announcement', channel: 'LinkedIn', status: 'scheduled', date: d(2), body: 'We just relaunched our website — here is what changed and why.' }, { title: 'November digest', channel: 'Newsletter', status: 'idea', date: d(10) }]
  });

  /* ---------- Event planner ---------- */
  const rsvp = (it, v) => E.sum((it.guests || []).filter((g) => g.rsvp === v), (g) => 1 + (+g.plus || 0));
  E.define({
    key: 'events2', since: V5, title: 'Event Planner', noun: 'Event', icon: 'party', group: B, desc: 'Plan events end to end: guest list and RSVPs, run of show, budget and to-dos.',
    date: 'date', board: 'status', sort: 'date', views: ['list', 'table', 'calendar', 'board'], titleLabel: 'Event name',
    fields: [
      { k: 'date', label: 'Date', type: 'date', def: () => d(30), list: true },
      { k: 'time', label: 'Start time', type: 'time' },
      { k: 'venue', label: 'Venue', type: 'text', list: true },
      { k: 'status', label: 'Status', type: 'select', def: 'planning', options: [['idea', 'Idea', '#94a3b8'], ['planning', 'Planning', '#d97706'], ['confirmed', 'Confirmed', '#2f5bea'], ['done', 'Done', '#0f9d76']] },
      { k: 'capacity', label: 'Capacity', type: 'number', dec: 0 },
      { k: 'yes', label: 'Attending (incl. plus-ones)', type: 'number', dec: 0, calc: (it) => rsvp(it, 'Yes') },
      { k: 'budget', label: 'Budget', type: 'money', sum: true },
      { k: 'costs', label: 'Costs so far', type: 'money', sum: true, calc: (it) => E.sum(it.budgetLines || [], (r) => r.cost) },
      { k: 'guests', label: 'Guest list', type: 'lines', addLabel: 'Add guest', cols: [{ k: 'name', label: 'Name' }, { k: 'email', label: 'Email' }, { k: 'rsvp', label: 'RSVP', type: 'select', options: ['Invited', 'Yes', 'No', 'Maybe'], w: '110px', def: 'Invited' }, { k: 'plus', label: '+', type: 'number', w: '60px', def: 0 }, { k: 'diet', label: 'Dietary', w: '130px' }], total: (rows) => { const c = (v) => rows.filter((g) => g.rsvp === v).length; return c('Yes') + ' yes · ' + c('Maybe') + ' maybe · ' + c('No') + ' no · ' + c('Invited') + ' no reply'; } },
      { k: 'schedule', label: 'Run of show', type: 'lines', addLabel: 'Add slot', cols: [{ k: 'time', label: 'Time', type: 'time', w: '100px' }, { k: 'what', label: 'What' }, { k: 'who', label: 'Who', w: '160px' }] },
      { k: 'budgetLines', label: 'Budget items', type: 'lines', addLabel: 'Add cost', cols: [{ k: 'item', label: 'Item' }, { k: 'vendor', label: 'Supplier' }, { k: 'cost', label: 'Cost', type: 'money', w: '110px' }, { k: 'paid', label: 'Paid', type: 'check', w: '60px' }], total: (rows, it) => 'Total <b>' + E.money(E.sum(rows, (r) => r.cost)) + '</b>' + (it && it.budget ? ' of ' + E.money(it.budget) : '') },
      { k: 'todo', label: 'To-dos', type: 'checklist', def: [] }
    ],
    quick: () => [{ label: 'Export guest list', icon: 'download', run: (x) => K.exp.tableExport((x.title || 'Event') + ' guests', [['Name', 'Email', 'RSVP', 'Plus-ones', 'Dietary']].concat((x.guests || []).map((g) => [g.name, g.email, g.rsvp, +g.plus || 0, g.diet])), 'xlsx') }],
    samples: () => [{ title: 'Customer summit', date: d(45), time: '09:30', venue: 'Riverside Hall', status: 'planning', capacity: 120, budget: 8000, guests: [{ name: 'Jo Park', email: 'jo@example.com', rsvp: 'Yes', plus: 1, diet: 'Vegetarian' }, { name: 'Lee Chen', rsvp: 'Maybe', plus: 0 }, { name: 'Sam Ortiz', rsvp: 'Invited', plus: 0 }], schedule: [{ time: '09:30', what: 'Doors and coffee', who: 'Front desk' }, { time: '10:00', what: 'Keynote', who: 'Ana' }], budgetLines: [{ item: 'Venue', vendor: 'Riverside Hall', cost: 3500, paid: true }, { item: 'Catering', vendor: 'Bistro 21', cost: 2400, paid: false }], todo: [{ t: 'Send invitations', d: true }, { t: 'Book AV', d: false }] }]
  });

  /* ================= Teams ================= */
  /* ---------- Sprints ---------- */
  const sprintPts = (it) => { const s = it.stories || []; const tot = E.sum(s, (r) => r.pts), done = E.sum(s.filter((r) => r.done), (r) => r.pts); return { tot, done }; };
  E.define({
    key: 'sprints', since: V5, title: 'Sprints', noun: 'Sprint', icon: 'sprint', group: T, desc: 'Time-boxed sprints with goals, stories, points, capacity and a burndown.',
    date: 'start', end: 'end', board: 'status', sort: '-start', views: ['list', 'timeline', 'table', 'board'],
    fields: [
      { k: 'start', label: 'Start', type: 'date', def: () => U.today() }, { k: 'end', label: 'End', type: 'date', def: () => d(13) },
      { k: 'status', label: 'Status', type: 'select', def: 'planned', options: [['planned', 'Planned', '#64748b'], ['active', 'Active', '#2f5bea'], ['closed', 'Closed', '#0f9d76']] },
      { k: 'team', label: 'Team', type: 'text', list: true },
      { k: 'capacity', label: 'Capacity (points)', type: 'number', dec: 0 },
      { k: 'committed', label: 'Committed', type: 'number', dec: 0, calc: (it) => sprintPts(it).tot },
      { k: 'progress', label: 'Done', type: 'progress', calc: (it) => { const p = sprintPts(it); return p.tot ? (p.done / p.tot) * 100 : 0; } },
      { k: 'goal', label: 'Sprint goal', type: 'text', full: true },
      { k: 'stories', label: 'Stories', type: 'lines', addLabel: 'Add story', cols: [{ k: 'story', label: 'Story' }, { k: 'pts', label: 'Points', type: 'number', w: '80px', def: 1 }, { k: 'owner', label: 'Owner', w: '120px' }, { k: 'done', label: 'Done', type: 'check', w: '60px' }, { k: 'doneOn', label: 'Done on', type: 'date', w: '140px' }], total: (rows, it) => { const t = E.sum(rows, (r) => r.pts), dn = E.sum(rows.filter((r) => r.done), (r) => r.pts); return dn + ' of ' + t + ' points done' + (it && +it.capacity && t > +it.capacity ? ' · <b style="color:var(--danger)">over capacity</b>' : ''); } },
      { k: 'notes', label: 'Notes', type: 'md', rows: 3 }
    ],
    detail: (box, it) => {
      const p = sprintPts(it); if (!it.start || !it.end || !p.tot) { box.innerHTML = ''; return; }
      const days = Math.max(1, E.days(it.start, it.end));
      const ideal = [[U.parseYmd(it.start).getTime(), p.tot], [U.parseYmd(it.end).getTime(), 0]];
      const actual = []; for (let i = 0; i <= days; i++) { const ds = E.addDays(it.start, i); if (ds > U.today()) break; actual.push([U.parseYmd(ds).getTime(), p.tot - E.sum((it.stories || []).filter((s) => s.done && (s.doneOn || U.today()) <= ds), (s) => s.pts)]); }
      box.innerHTML = '<div class="card"><div class="card-head"><h3>Burndown</h3></div><div class="card-body">' + E.lineChart([{ name: 'Ideal', points: ideal, color: '#94a3b8' }, { name: 'Remaining', points: actual, color: '#2f5bea' }]) + '<p class="muted sm">Tick a story as done and set its done date to update the burndown.</p></div></div>';
    },
    cardExtra: (it) => { const p = sprintPts(it); return E.bar(p.tot ? (p.done / p.tot) * 100 : 0); },
    samples: () => [{ title: 'Sprint 14', start: d(-6), end: d(7), status: 'active', team: 'Web', capacity: 24, goal: 'Ship the new homepage behind a flag', stories: [{ story: 'Hero section', pts: 5, owner: 'Sam', done: true, doneOn: d(-3) }, { story: 'Pricing table', pts: 8, owner: 'Ana', done: true, doneOn: d(-1) }, { story: 'Signup flow', pts: 8, owner: 'Sam', done: false }, { story: 'Analytics events', pts: 3, owner: 'Lee', done: false }] }]
  });

  /* ---------- Standups ---------- */
  E.define({
    key: 'standups', since: V5, title: 'Standups', noun: 'Update', icon: 'chat', group: T, desc: 'Daily async standups: yesterday, today and blockers, per person.',
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar'], filters: ['mood'], titleLabel: 'Person',
    fields: [
      { k: 'date', label: 'Date', type: 'date', def: () => U.today(), list: true },
      { k: 'mood', label: 'Feeling', type: 'select', options: [['great', 'Great', '#0f9d76'], ['ok', 'Okay', '#d97706'], ['stuck', 'Stuck', '#dc2626']] },
      { k: 'yesterday', label: 'Yesterday', type: 'longtext', rows: 3 },
      { k: 'today', label: 'Today', type: 'longtext', rows: 3 },
      { k: 'blockers', label: 'Blockers', type: 'longtext', rows: 2 },
      { k: 'blocked', label: 'Blocked', type: 'check', calc: (it) => !!String(it.blockers || '').trim() }
    ],
    badge: (it) => (String(it.blockers || '').trim() ? '<span class="ra-pill" style="--c:#dc2626">Blocked</span>' : ''),
    summary: (l) => { const t = l.filter((x) => x.date === U.today()); return [[t.length, 'updates today'], [t.filter((x) => String(x.blockers || '').trim()).length, 'blocked today'], [l.length, 'all updates']]; },
    menu: (api) => [{ label: "Copy today's digest", icon: 'copy', run: () => { const t = api.all().filter((x) => x.date === U.today()); (K.copyText || ((s) => navigator.clipboard.writeText(s)))(t.map((x) => '*' + x.title + '*\nYesterday: ' + (x.yesterday || '—') + '\nToday: ' + (x.today || '—') + (x.blockers ? '\nBlockers: ' + x.blockers : '')).join('\n\n') || 'No updates today'); } }],
    samples: () => [{ title: 'Sam', date: U.today(), mood: 'great', yesterday: 'Finished hero section', today: 'Signup flow', blockers: '' }, { title: 'Ana', date: U.today(), mood: 'stuck', yesterday: 'Pricing table', today: 'Copy review', blockers: 'Waiting for final prices' }]
  });

  /* ---------- Retrospectives ---------- */
  E.define({
    key: 'retros', since: V5, title: 'Retrospectives', noun: 'Retro', icon: 'loop', group: T, desc: 'Team retros: what went well, what to improve, and actions that become tasks.',
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar'],
    fields: [
      { k: 'date', label: 'Date', type: 'date', def: () => U.today(), list: true },
      { k: 'sprint', label: 'Sprint', type: 'ref', col: 'sprints' },
      { k: 'format', label: 'Format', type: 'select', def: 'Went well / Improve', options: ['Went well / Improve', 'Start / Stop / Continue', 'Mad / Sad / Glad', '4Ls'] },
      { k: 'score', label: 'Team happiness', type: 'rating' },
      { k: 'good', label: 'Went well', type: 'checklist', def: [] },
      { k: 'improve', label: 'To improve', type: 'checklist', def: [] },
      { k: 'actions', label: 'Actions', type: 'checklist', def: [] }
    ],
    quick: () => [{ label: 'Actions to tasks', icon: 'tasks', run: (x) => { const open = (x.actions || []).filter((a) => !a.d && a.t.trim()); if (!open.length) return UI.toast('No open actions'); K.db.batch('Create tasks from retro', () => open.forEach((a) => { const t = K.db.create('tasks', { title: a.t, status: 'todo', priority: 2, due: '', subtasks: [], notes: 'From retro: ' + x.title }); K.db.link('retros:' + x.id, 'tasks:' + t.id); })); UI.toast(open.length + ' task' + (open.length === 1 ? '' : 's') + ' created'); } }],
    samples: () => [{ title: 'Sprint 13 retro', date: d(-7), score: 4, good: [{ t: 'Clear goal', d: false }, { t: 'Pairing on tricky bugs', d: false }], improve: [{ t: 'Too many meetings', d: false }], actions: [{ t: 'Make Wednesday meeting-free', d: false }] }]
  });

  /* ---------- Decision log ---------- */
  E.define({
    key: 'decisions', since: V5, title: 'Decision Log', noun: 'Decision', icon: 'gavel', group: T, desc: 'Record decisions with context, options, outcome, owner and review date.',
    board: 'status', date: 'date', sort: '-date', views: ['list', 'table', 'board'],
    fields: [
      { k: 'date', label: 'Decided on', type: 'date', def: () => U.today(), list: true },
      { k: 'status', label: 'Status', type: 'select', def: 'proposed', options: [['proposed', 'Proposed', '#d97706'], ['decided', 'Decided', '#0f9d76'], ['superseded', 'Superseded', '#94a3b8'], ['reversed', 'Reversed', '#dc2626']] },
      { k: 'owner', label: 'Decision owner', type: 'text', list: true },
      { k: 'impact', label: 'Impact', type: 'select', options: PRI },
      { k: 'review', label: 'Review on', type: 'date', due: 7 },
      { k: 'project', label: 'Project', type: 'ref', col: 'projects' },
      { k: 'context', label: 'Context', type: 'md', rows: 4 },
      { k: 'options', label: 'Options considered', type: 'md', rows: 4 },
      { k: 'outcome', label: 'Decision and reasoning', type: 'md', rows: 4 }
    ],
    samples: () => [{ title: 'Use a static site generator for the new website', status: 'decided', date: d(-20), owner: 'Ana', impact: 'high', context: 'Current CMS is slow and costly.', options: '- Keep CMS\n- Headless CMS\n- Static site generator', outcome: 'Static site: fastest, cheapest, team knows Markdown.' }]
  });

  /* ---------- SOPs ---------- */
  E.define({
    key: 'sops', since: V5, title: 'Procedures', noun: 'Procedure', icon: 'clipboard', group: T, desc: 'Standard operating procedures with step checklists you can run again and again, with a run log.',
    views: ['list', 'table'], filters: ['area'],
    fields: [
      { k: 'area', label: 'Area', type: 'select', options: ['Operations', 'Finance', 'Sales', 'Support', 'Engineering', 'People', 'Home', 'Other'], list: true },
      { k: 'owner', label: 'Owner', type: 'text' },
      { k: 'every', label: 'How often', type: 'select', options: ['As needed', 'Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly'] },
      { k: 'lastRun', label: 'Last run', type: 'date', calc: (it) => ((it.runs || []).map((r) => r.date).filter(Boolean).sort().pop() || '') },
      { k: 'purpose', label: 'Purpose', type: 'md', rows: 2 },
      { k: 'steps', label: 'Steps', type: 'checklist', def: [] },
      { k: 'runs', label: 'Run log', type: 'lines', cols: [{ k: 'date', label: 'Date', type: 'date', w: '140px' }, { k: 'by', label: 'By', w: '140px' }, { k: 'note', label: 'Notes' }] }
    ],
    quick: (it, api) => [{ label: 'Finish run', icon: 'check', primary: true, run: async (x) => { const s = x.steps || []; const left = s.filter((t) => !t.d).length; if (left && !(await UI.confirm(left + ' step' + (left === 1 ? ' is' : 's are') + ' not ticked. Log the run anyway?', { ok: 'Log run' }))) return; api.update(x.id, { runs: (x.runs || []).concat([{ date: U.today(), by: '', note: left ? left + ' steps skipped' : 'All steps done' }]), steps: s.map((t) => Object.assign({}, t, { d: false })) }, 'Log run'); UI.toast('Run logged and checklist reset'); K.shell.render(); } }],
    samples: () => [{ title: 'Month-end close', area: 'Finance', every: 'Monthly', owner: 'Lee', purpose: 'Close the books within 3 working days.', steps: [{ t: 'Reconcile bank accounts', d: false }, { t: 'Chase unpaid invoices', d: false }, { t: 'Review expenses', d: false }, { t: 'Send report', d: false }], runs: [{ date: d(-27), by: 'Lee', note: 'All steps done' }] }]
  });

  /* ---------- Team directory with org chart ---------- */
  const orgTree = (list) => {
    const ids = new Set(list.map((x) => x.id)); const kids = {}; list.forEach((x) => { const p = x.manager && ids.has(x.manager) && x.manager !== x.id ? x.manager : ''; (kids[p] = kids[p] || []).push(x); });
    const seen = new Set();
    const node = (x) => { if (seen.has(x.id)) return ''; seen.add(x.id); return '<li><a class="ra-org" href="#/team/' + x.id + '"><b>' + esc(x.title || 'Unnamed') + '</b><span>' + esc(x.role || '') + '</span><em>' + esc(x.dept || '') + '</em></a>' + ((kids[x.id] || []).length ? '<ul>' + kids[x.id].map(node).join('') + '</ul>' : '') + '</li>'; };
    return '<div class="ra-orgwrap"><ul class="ra-orgtree">' + (kids[''] || []).map(node).join('') + '</ul></div>';
  };
  E.define({
    key: 'team', since: V5, title: 'Team Directory', noun: 'Person', plural: 'People', icon: 'users', group: T, desc: 'People directory with roles, skills, time zones and an automatic org chart.',
    views: ['org', 'gallery', 'list', 'table'], defaultView: 'org', filters: ['dept'], titleLabel: 'Full name',
    fields: [
      { k: 'role', label: 'Role', type: 'text', list: true },
      { k: 'dept', label: 'Department', type: 'select', options: ['Leadership', 'Engineering', 'Design', 'Product', 'Marketing', 'Sales', 'Support', 'Operations', 'Finance', 'People'], list: true },
      { k: 'manager', label: 'Reports to', type: 'ref', col: 'team' },
      { k: 'email', label: 'Email', type: 'email' }, { k: 'phone', label: 'Phone', type: 'phone' },
      { k: 'location', label: 'Location', type: 'text' },
      { k: 'tz', label: 'Time zone', type: 'select', options: ['UTC−8', 'UTC−5', 'UTC', 'UTC+1', 'UTC+2', 'UTC+5:30', 'UTC+8', 'UTC+9', 'UTC+10'] },
      { k: 'started', label: 'Start date', type: 'date' },
      { k: 'skills', label: 'Skills', type: 'multi', options: ['Leadership', 'JavaScript', 'Python', 'Design', 'Writing', 'Data', 'Sales', 'Support', 'Finance', 'Research'] },
      { k: 'reports', label: 'Direct reports', type: 'number', dec: 0, calc: (it) => K.db.all('team').filter((x) => x.manager === it.id).length },
      { k: 'bio', label: 'About', type: 'md', rows: 3 }
    ],
    cover: (it) => '<span style="font-size:30px;font-weight:700;color:#fff">' + esc((it.title || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()) + '</span>',
    color: (it) => U.colorList[['Leadership', 'Engineering', 'Design', 'Product', 'Marketing', 'Sales', 'Support', 'Operations', 'Finance', 'People'].indexOf(it.dept) % U.colorList.length] || '',
    custom: { org: { label: 'Org chart', icon: 'mindmap', render(box, list) { box.innerHTML = '<div class="page">' + (list.length ? orgTree(list) : '<div class="empty">No people</div>') + '<p class="muted sm">Set “Reports to” on each person to build the chart.</p></div>'; } } },
    samples: () => { const a = U.uid(), b = U.uid(); return [{ id: a, title: 'Ana Fischer', role: 'Head of Product', dept: 'Leadership', tz: 'UTC+1', skills: ['Leadership', 'Research'] }, { id: b, title: 'Sam Ortiz', role: 'Engineering Lead', dept: 'Engineering', manager: a, tz: 'UTC', skills: ['JavaScript', 'Leadership'] }, { title: 'Lee Chen', role: 'Frontend Engineer', dept: 'Engineering', manager: b, tz: 'UTC+8', skills: ['JavaScript', 'Design'] }, { title: 'Priya Nair', role: 'Product Designer', dept: 'Design', manager: a, tz: 'UTC+5:30', skills: ['Design', 'Research'] }]; }
  });

  /* ---------- Time off ---------- */
  const workdays = (a, b) => { if (!a || !b || b < a) return 0; let n = 0, x = a, i = 0; while (x <= b && i++ < 800) { const wd = U.parseYmd(x).getDay(); if (wd && wd < 6) n++; x = E.addDays(x, 1); } return n; };
  E.define({
    key: 'timeoff', since: V5, title: 'Time Off', noun: 'Request', icon: 'beach', group: T, desc: 'Leave requests and approvals, working days used and a team calendar.',
    date: 'start', end: 'end', board: 'status', sort: 'start', views: ['timeline', 'calendar', 'list', 'table', 'board'], defaultView: 'timeline', titleLabel: 'Person',
    fields: [
      { k: 'kind', label: 'Type', type: 'select', def: 'Vacation', options: [['Vacation', 'Vacation', '#0f9d76'], ['Sick', 'Sick', '#dc2626'], ['Personal', 'Personal', '#7c3aed'], ['Parental', 'Parental', '#db2777'], ['Training', 'Training', '#2f5bea'], ['Unpaid', 'Unpaid', '#64748b']], list: true },
      { k: 'start', label: 'From', type: 'date', def: () => d(14) }, { k: 'end', label: 'To', type: 'date', def: () => d(18) },
      { k: 'days', label: 'Working days', type: 'number', dec: 0, sum: true, calc: (it) => workdays(it.start, it.end), list: true },
      { k: 'status', label: 'Status', type: 'select', def: 'requested', options: [['requested', 'Requested', '#d97706'], ['approved', 'Approved', '#0f9d76'], ['declined', 'Declined', '#dc2626'], ['cancelled', 'Cancelled', '#94a3b8']] },
      { k: 'cover', label: 'Covering', type: 'text' },
      { k: 'note', label: 'Note', type: 'longtext', rows: 2 }
    ],
    color: (it) => (E.opt(E.defs.timeoff.fields[0], it.kind) || {}).c,
    barLabel: (it) => it.kind || '',
    calLabel: (it) => (it.title || '') + ' · ' + (it.kind || ''),
    quick: (it, api) => [{ label: 'Approve', icon: 'check', run: (x) => { api.update(x.id, { status: 'approved' }, 'Approve'); K.shell.render(); } }, { label: 'Decline', run: (x) => { api.update(x.id, { status: 'declined' }, 'Decline'); K.shell.render(); } }],
    summary: (l) => { const y = String(new Date().getFullYear()); const a = l.filter((x) => x.status === 'approved' && (x.start || '').startsWith(y)); return [[l.filter((x) => x.status === 'requested').length, 'awaiting approval'], [E.sum(a, (x) => workdays(x.start, x.end)), 'days approved this year'], [l.filter((x) => x.status === 'approved' && x.start <= U.today() && x.end >= U.today()).length, 'out today']]; },
    samples: () => [{ title: 'Sam Ortiz', kind: 'Vacation', start: d(10), end: d(17), status: 'approved', cover: 'Lee' }, { title: 'Ana Fischer', kind: 'Training', start: d(25), end: d(26), status: 'requested' }]
  });

  /* ---------- Onboarding ---------- */
  const ONB = ['Send welcome email', 'Laptop and accounts ready', 'Meet the team', 'Read the handbook', 'Set up 1:1s', 'First small task shipped', '30-day check-in', '60-day check-in', '90-day review'];
  E.define({
    key: 'onboarding', since: V5, title: 'Onboarding', noun: 'Onboarding plan', icon: 'rocket', group: T, desc: 'New-hire onboarding plans with buddies, milestones and progress.',
    date: 'start', board: 'status', views: ['list', 'board', 'table'], titleLabel: 'New hire',
    fields: [
      { k: 'role', label: 'Role', type: 'text', list: true },
      { k: 'start', label: 'Start date', type: 'date', def: () => d(14) },
      { k: 'manager', label: 'Manager', type: 'ref', col: 'team' },
      { k: 'buddy', label: 'Buddy', type: 'text' },
      { k: 'status', label: 'Status', type: 'select', def: 'pre', options: [['pre', 'Before day one', '#64748b'], ['first', 'First 30 days', '#2f5bea'], ['ramp', 'Ramping up', '#7c3aed'], ['done', 'Complete', '#0f9d76']] },
      { k: 'progress', label: 'Progress', type: 'progress', calc: (it) => { const s = (it.steps || []).filter((x) => x.t); return s.length ? (s.filter((x) => x.d).length / s.length) * 100 : 0; } },
      { k: 'steps', label: 'Checklist', type: 'checklist', def: () => ONB.map((t) => ({ t, d: false })) },
      { k: 'notes', label: 'Notes', type: 'md', rows: 3 }
    ],
    cardExtra: (it) => { const s = (it.steps || []).filter((x) => x.t); return E.bar(s.length ? (s.filter((x) => x.d).length / s.length) * 100 : 0); },
    samples: () => [{ title: 'Jordan Blake', role: 'Support Specialist', start: d(-10), buddy: 'Lee', status: 'first', steps: ONB.map((t, i) => ({ t, d: i < 4 })) }]
  });
})();

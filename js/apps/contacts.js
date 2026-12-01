/* Contacts: people directory with favorites, birthdays (shown in Calendar), vCard/CSV import and export. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc;

  K.type('contacts', { label: 'Contact', icon: 'contacts', app: 'contacts', title: (c) => c.title, text: (c) => [c.company, c.role, (c.emails || []).join(' '), (c.phones || []).join(' '), c.address, c.notes, c.website].join(' ') });

  const colorFor = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return U.colorList[h % U.colorList.length]; };
  const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  const st = { fav: false, rel: '', tag: '', reach: false };
  const RELS = ['Family', 'Friend', 'Work', 'Client', 'Neighbour', 'Other'];
  const TZS = ['', 'UTC−10', 'UTC−8', 'UTC−7', 'UTC−6', 'UTC−5', 'UTC−3', 'UTC', 'UTC+1', 'UTC+2', 'UTC+3', 'UTC+4', 'UTC+5:30', 'UTC+7', 'UTC+8', 'UTC+9', 'UTC+10', 'UTC+12'];
  const tzOff = (tz) => { const m = /^UTC([+−-])?(\d+)?(?::(\d+))?$/.exec(tz || ''); if (!m) return null; const sg = m[1] === '+' ? 1 : m[1] ? -1 : 1; return sg * ((+m[2] || 0) * 60 + (+m[3] || 0)); };
  const theirTime = (tz) => { const o = tzOff(tz); if (o == null) return ''; const d = new Date(Date.now() + (o + new Date().getTimezoneOffset()) * 60000); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const reachDue = (c) => { if (!+c.cadence) return null; const last = c.lastContact || (c.created ? U.ymd(new Date(c.created)) : U.today()); return U.ymd(U.addDays(U.parseYmd(last), +c.cadence)); };
  const ageOf = (b) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(b || '')) return ''; const d = U.parseYmd(b), n = new Date(); let a = n.getFullYear() - d.getFullYear(); if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--; return a; };
  const lastName = (c) => { const p = String(c.title || '').trim().split(/\s+/); return (p.length > 1 ? p[p.length - 1] : p[0] || '').toLowerCase(); };
  const sorter = () => {
    const m = K.pref('contactsSort');
    return (a, b) => (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || (m === 'last' ? lastName(a).localeCompare(lastName(b)) : m === 'company' ? (a.company || '~').localeCompare(b.company || '~') : m === 'recent' ? b.updated - a.updated : 0) || a.title.localeCompare(b.title);
  };
  const copy = (txt) => { const done = () => UI.toast(/\n/.test(txt) || txt.length > 48 ? 'Copied to clipboard' : 'Copied ' + txt, { ms: 1500 }); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => fallbackCopy(txt, done)); else fallbackCopy(txt, done); };
  const fallbackCopy = (txt, done) => { const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { UI.toast('Copy failed', { error: true }); } t.remove(); };
  K.copyText = copy;
  const dupGroups = () => {
    const by = {};
    K.db.all('contacts').forEach((c) => {
      const digits = (x) => String(x).replace(/\D/g, '').slice(-9);
      const keys = [c.title.trim().toLowerCase()].concat((c.emails || []).map((e) => e.toLowerCase()), (c.phones || []).map(digits).filter((d) => d.length >= 7).map((d) => 'tel:' + d));
      keys.forEach((k) => { if (k) (by[k] = by[k] || new Set()).add(c.id); });
    });
    const seen = new Set(), out = [];
    Object.values(by).forEach((set) => { if (set.size < 2) return; const ids = Array.from(set).sort(); const key = ids.join(','); if (seen.has(key)) return; seen.add(key); out.push(ids.map((id) => K.db.get('contacts', id))); });
    return out;
  };
  const merge = (list) => {
    const [keep, ...rest] = list.slice().sort((a, b) => a.created - b.created);
    const uniq = (arr) => Array.from(new Set(arr.filter(Boolean)));
    const patch = { emails: uniq(list.flatMap((c) => c.emails || [])), phones: uniq(list.flatMap((c) => c.phones || [])), tags: uniq(list.flatMap((c) => c.tags || [])), favorite: list.some((c) => c.favorite) };
    ['company', 'role', 'website', 'birthday', 'address'].forEach((k) => { patch[k] = keep[k] || (rest.find((c) => c[k]) || {})[k] || ''; });
    patch.notes = uniq(list.map((c) => c.notes)).join('\n\n');
    K.db.batch('Merge contacts', () => {
      K.db.update('contacts', keep.id, patch);
      rest.forEach((c) => { K.db.linksOf('contacts:' + c.id).forEach((r) => K.db.link('contacts:' + keep.id, r)); K.db.remove('contacts', c.id); });
    });
    return keep;
  };
  const findDuplicates = async () => {
    const groups = dupGroups();
    if (!groups.length) return UI.toast('No duplicate contacts found');
    const v = await UI.modal({ title: 'Duplicate contacts', body: '<p>' + groups.length + ' group' + (groups.length === 1 ? '' : 's') + ' share a name or email. Merging keeps the oldest card and combines emails, phones, tags and notes.</p><div class="row-list">' + groups.map((g) => '<div class="r"><span class="t">' + g.map((c) => esc(c.title)).join(' + ') + '</span></div>').join('') + '</div>', actions: [{ label: 'Cancel', value: null }, { label: 'Merge all', primary: true, value: 'merge' }] });
    if (v !== 'merge') return;
    groups.forEach(merge);
    UI.toast('Merged ' + groups.length + ' group' + (groups.length === 1 ? '' : 's'), { action: { label: 'Undo', run: K.shell.undo } });
  };
  const birthdays = () => {
    const occ = K.occurrences(new Date(), U.addDays(new Date(), 365)).filter((o) => o.kind === 'bday');
    const seen = new Set();
    const list = occ.filter((o) => (seen.has(o.contact.id) ? false : seen.add(o.contact.id)));
    UI.modal({ title: 'Upcoming birthdays', body: list.length ? '<div class="row-list">' + list.slice(0, 30).map((o) => '<a href="#/contacts/' + o.contact.id + '" data-close>' + K.avatar(o.contact) + '<span class="t">' + esc(o.contact.title) + (o.age ? ' <span class="muted sm">turns ' + o.age + '</span>' : '') + '</span><em>' + esc(U.relDay(o.date)) + '</em></a>').join('') + '</div>' : '<p class="muted">No birthdays saved. Add a birthday to a contact to see it here and in Calendar.</p>', onOpen: (b, close) => b.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(null); }) });
  };
  const tableRows = () => [['Name', 'Company', 'Title', 'Email', 'Phone', 'Address', 'Birthday', 'Website', 'Tags']].concat(K.db.all('contacts').sort(sorter()).map((c) => [c.title, c.company || '', c.role || '', (c.emails || []).join('; '), (c.phones || []).join('; '), (c.address || '').replace(/\n/g, ', '), c.birthday || '', c.website || '', (c.tags || []).join(', ')]));
  K.avatar = (c, lg) => '<span class="avatar' + (lg ? ' lg' : '') + '" style="background:' + colorFor(c.title) + '">' + esc(initials(c.title)) + '</span>';

  const fields = (c) => [
    { name: 'title', label: 'Full name', value: c.title, full: true, required: true },
    { name: 'company', label: 'Company', value: c.company },
    { name: 'role', label: 'Title / role', value: c.role },
    { name: 'emails', label: 'Emails (one per line)', type: 'textarea', rows: 2, value: (c.emails || []).join('\n') },
    { name: 'phones', label: 'Phones (one per line)', type: 'textarea', rows: 2, value: (c.phones || []).join('\n') },
    { name: 'website', label: 'Website', value: c.website },
    { name: 'relation', label: 'Relationship', type: 'select', options: [''].concat(RELS), value: c.relation || '' },
    { name: 'cadence', label: 'Keep in touch every (days)', type: 'number', value: c.cadence || '' },
    { name: 'tz', label: 'Time zone', type: 'select', options: TZS.map((t) => ({ value: t, label: t || 'Same as mine' })), value: c.tz || '' },
    { name: 'social', label: 'Social handles (one per line)', type: 'textarea', rows: 2, value: (c.social || []).join('\n') },
    { name: 'birthday', label: 'Birthday', type: 'date', value: /^\d{4}-\d{2}-\d{2}$/.test(c.birthday || '') ? c.birthday : '' },
    { name: 'address', label: 'Address', type: 'textarea', rows: 2, value: c.address },
    { name: 'notes', label: 'Notes', type: 'textarea', rows: 3, value: c.notes },
    { name: 'tags', label: 'Tags', type: 'tags', value: c.tags, full: true },
    { name: 'favorite', label: 'Favorite', type: 'checkbox', value: c.favorite }
  ];
  const clean = (v) => { v.emails = Array.from(new Set(String(v.emails || '').split(/\n|,/).map((s) => s.trim().toLowerCase()).filter(Boolean))); v.phones = String(v.phones || '').split(/\n/).map((s) => s.trim()).filter(Boolean); v.social = String(v.social || '').split(/\n/).map((s) => s.trim()).filter(Boolean); v.cadence = v.cadence ? Math.max(1, Math.round(+v.cadence)) : ''; v.title = v.title.trim(); return v; };
  const validate = (v) => {
    if (!v.title.trim()) return 'Name is required';
    const bad = String(v.emails || '').split(/\n|,/).map((s) => s.trim()).filter(Boolean).find((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    if (bad) return 'Invalid email: ' + bad;
    return null;
  };
  const create = async () => {
    const v = await UI.form({ title: 'New contact', fields: fields({}), validate, ok: 'Create' });
    if (!v) return;
    const c = K.db.create('contacts', clean(v), { label: 'New contact' });
    location.hash = '#/contacts/' + c.id;
  };
  const edit = async (c) => {
    const v = await UI.form({ title: 'Edit contact', fields: fields(c), validate });
    if (v) K.db.update('contacts', c.id, clean(v), { label: 'Edit contact' });
  };

  /* vCard 3.0 */
  const vEsc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const vUn = (s) => String(s || '').replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
  const fold = (l) => {
    if (l.length <= 75) return l;
    const out = []; let i = 0, max = 75;
    while (i < l.length) { let e = Math.min(l.length, i + max); if (e < l.length && /[\ud800-\udbff]/.test(l[e - 1])) e--; out.push((i ? ' ' : '') + l.slice(i, e)); i = e; max = 74; }
    return out.join('\r\n');
  };
  const toVcard = (list) => list.map((c) => {
    const parts = c.title.split(/\s+/);
    const last = parts.length > 1 ? parts.pop() : '';
    const L = ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + vEsc(c.title), 'N:' + vEsc(last) + ';' + vEsc(parts.join(' ')) + ';;;'];
    if (c.company) L.push('ORG:' + vEsc(c.company));
    if (c.role) L.push('TITLE:' + vEsc(c.role));
    (c.emails || []).forEach((e) => L.push('EMAIL;TYPE=INTERNET:' + e));
    (c.phones || []).forEach((p) => L.push('TEL:' + vEsc(p)));
    if (c.address) L.push('ADR:;;' + vEsc(c.address) + ';;;;');
    if (c.birthday) L.push('BDAY:' + c.birthday);
    (c.social || []).forEach((h) => L.push('X-SOCIALPROFILE:' + vEsc(h)));
    if (c.website) L.push('URL:' + c.website);
    if (c.notes) L.push('NOTE:' + vEsc(c.notes));
    if ((c.tags || []).length) L.push('CATEGORIES:' + c.tags.map(vEsc).join(','));
    L.push('END:VCARD');
    return L.map(fold).join('\r\n');
  }).join('\r\n') + '\r\n';
  const fromVcard = (text) => {
    text = text.replace(/\r?\n[ \t]/g, '');
    return text.split(/BEGIN:VCARD/i).slice(1).map((b) => {
      const lines = b.split(/\r?\n/);
      const get = (k) => lines.filter((l) => new RegExp('^(item\\d+\\.)?' + k + '[;:]', 'i').test(l)).map((l) => l.slice(l.indexOf(':') + 1).trim());
      const n = get('N')[0];
      const fn = get('FN')[0] || (n ? n.split(';').slice(0, 2).reverse().join(' ').trim() : '');
      const bd = (get('BDAY')[0] || '').replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3').slice(0, 10);
      return {
        title: vUn(fn) || 'Unnamed', company: vUn((get('ORG')[0] || '').split(';')[0]), role: vUn(get('TITLE')[0] || ''),
        emails: get('EMAIL'), phones: get('TEL').map(vUn), address: vUn((get('ADR')[0] || '').split(';').filter(Boolean).join(', ')),
        birthday: /^\d{4}-\d{2}-\d{2}$/.test(bd) ? bd : '', website: get('URL')[0] || '', notes: vUn(get('NOTE')[0] || ''),
        tags: UI.parseTags(vUn(get('CATEGORIES')[0] || '')), social: get('X-SOCIALPROFILE').map(vUn)
      };
    });
  };
  const importContacts = async () => {
    const [f] = await U.pickFiles('.vcf,.vcard,.csv,text/vcard,text/csv');
    if (!f) return;
    const text = await U.readFile(f);
    let list;
    if (/BEGIN:VCARD/i.test(text)) list = fromVcard(text);
    else {
      const rows = U.csvParse(text);
      const head = (rows.shift() || []).map((h) => h.trim().toLowerCase());
      const ix = (...n) => head.findIndex((h) => n.some((x) => h.includes(x)));
      const iName = ix('name'), iEmail = ix('email', 'e-mail'), iPhone = ix('phone', 'mobile'), iCo = ix('company', 'organization'), iRole = ix('title', 'role', 'job'), iBd = ix('birthday', 'bday'), iWeb = ix('website', 'url'), iAd = ix('address'), iNo = ix('notes', 'note'), iTg = ix('tags', 'categories', 'labels');
      list = rows.filter((r) => r.some(Boolean)).map((r) => ({ title: r[iName] || r[0] || 'Unnamed', emails: iEmail >= 0 && r[iEmail] ? r[iEmail].split(/[;,]\s*/) : [], phones: iPhone >= 0 && r[iPhone] ? [r[iPhone]] : [], company: iCo >= 0 ? r[iCo] : '', role: iRole >= 0 && iRole !== iName ? r[iRole] : '', birthday: iBd >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(r[iBd] || '') ? r[iBd] : '', website: iWeb >= 0 ? r[iWeb] || '' : '', address: iAd >= 0 ? r[iAd] || '' : '', notes: iNo >= 0 ? r[iNo] || '' : '', tags: iTg >= 0 ? UI.parseTags(r[iTg] || '') : [] }));
    }
    const existing = new Set(K.db.all('contacts').map((c) => c.title.toLowerCase() + '|' + (c.emails[0] || '')));
    const seenMail = new Set(K.db.all('contacts').flatMap((c) => (c.emails || []).map((e) => e.toLowerCase())));
    let n = 0, dup = 0;
    K.db.batch('Import contacts', () => list.forEach((c) => {
      c.emails = (c.emails || []).map((e) => e.toLowerCase());
      const key = c.title.toLowerCase() + '|' + (c.emails[0] || '');
      if (existing.has(key) || c.emails.some((e) => seenMail.has(e))) { dup++; return; }
      c.emails.forEach((e) => seenMail.add(e));
      existing.add(key);
      K.db.create('contacts', c);
      n++;
    }));
    UI.toast('Imported ' + n + ' contacts' + (dup ? ' (' + dup + ' duplicates skipped)' : ''));
  };
  const exportCsv = () => {
    const rows = [['Name', 'Company', 'Title', 'Email', 'Phone', 'Address', 'Birthday', 'Website', 'Notes', 'Tags']];
    K.db.all('contacts').sort((a, b) => a.title.localeCompare(b.title)).forEach((c) => rows.push([c.title, c.company || '', c.role || '', (c.emails || []).join('; '), (c.phones || []).join('; '), c.address || '', c.birthday || '', c.website || '', c.notes || '', (c.tags || []).join(' ')]));
    U.download('contacts.csv', '\uFEFF' + U.csvStringify(rows), 'text/csv');
  };

  function detail(det, c) {
    const row = (label, html) => (html ? '<dt>' + label + '</dt><dd>' + html + '</dd>' : '');
    const upcoming = K.occurrences(new Date(), U.addDays(new Date(), 365)).find((o) => o.kind === 'bday' && o.contact.id === c.id);
    const el = U.h(`<div class="detail-scroll">
      <div class="ct-head">${K.avatar(c, true)}<div style="flex:1;min-width:0"><h2>${esc(c.title)} ${c.favorite ? '<span style="color:var(--warn)">★</span>' : ''}</h2><div class="muted">${esc([c.role, c.company].filter(Boolean).join(' · '))}</div></div>
        <div class="btn-row">${(c.emails || [])[0] ? '<a class="btn" href="mailto:' + esc(c.emails[0]) + '">' + K.icon('mail') + 'Email</a>' : ''}${(c.phones || [])[0] ? '<a class="btn" href="tel:' + esc(c.phones[0].replace(/[^\d+]/g, '')) + '">' + K.icon('phone') + 'Call</a>' : ''}<button class="btn" data-edit>${K.icon('edit')}Edit</button><button class="icon-btn" data-more title="More">${K.icon('more')}</button></div>
      </div>
      <dl class="ct-fields">
        ${row('Email', (c.emails || []).map((e) => '<a href="mailto:' + esc(e) + '">' + esc(e) + '</a> <button class="icon-btn sm" data-copy="' + esc(e) + '" title="Copy">' + K.icon('copy') + '</button>').join('<br>'))}
        ${row('Phone', (c.phones || []).map((p) => '<a href="tel:' + esc(p.replace(/[^\d+]/g, '')) + '">' + esc(p) + '</a> <button class="icon-btn sm" data-copy="' + esc(p) + '" title="Copy">' + K.icon('copy') + '</button>').join('<br>'))}
        ${row('Relationship', esc(c.relation || ''))}
        ${row('Keep in touch', +c.cadence ? 'Every ' + c.cadence + ' days · ' + (reachDue(c) < U.today() ? '<b class="late">reach out now (was due ' + esc(U.relDay(reachDue(c))) + ')</b>' : 'next ' + esc(U.relDay(reachDue(c)))) : '')}
        ${row('Local time', c.tz ? esc(theirTime(c.tz)) + ' <span class="muted sm">(' + esc(c.tz) + ')</span>' : '')}
        ${row('Social', (c.social || []).map((h) => /^https?:/i.test(h) ? '<a href="' + esc(h) + '" target="_blank" rel="noopener noreferrer">' + esc(h) + '</a>' : esc(h)).join('<br>'))}
        ${row('Last contact', (c.lastContact ? esc(U.relDay(c.lastContact)) + ' ' : '<span class="muted">Never</span> ') + '<button class="btn sm" data-logc>Log today</button>')}
        ${row('Website', c.website ? '<a href="' + esc(/^https?:/i.test(c.website) ? c.website : 'https://' + c.website) + '" target="_blank" rel="noopener noreferrer">' + esc(c.website) + '</a>' : '')}
        ${row('Address', esc(c.address || '').replace(/\n/g, '<br>'))}
        ${row('Birthday', c.birthday ? esc(U.fmtDay(c.birthday)) + (ageOf(c.birthday) !== '' ? ' <span class="muted sm">· age ' + ageOf(c.birthday) + '</span>' : '') + (upcoming ? ' <span class="muted sm">· next ' + esc(U.relDay(upcoming.date)) + '</span>' : '') : '')}
        ${row('Tags', UI.tagsHtml(c.tags))}
        ${row('Notes', esc(c.notes || '').replace(/\n/g, '<br>'))}
        ${row('Added', U.ago(c.created))}
      </dl>
      <div class="card" style="margin-top:12px"><div class="card-head"><h3>Interactions</h3><button class="btn sm" data-logi>${K.icon('plus')}Log interaction</button></div><div class="card-body"><div class="row-list">${(c.interactions || []).slice().reverse().slice(0, 15).map((x) => '<div class="r"><em>' + esc(x.date) + '</em><b>' + esc(x.kind) + '</b><span class="t" style="white-space:normal">' + esc(x.note || '') + '</span></div>').join('') || '<div class="muted sm">No interactions logged yet</div>'}</div></div></div>
      ${c.company && K.db.all('contacts').some((x) => x.id !== c.id && (x.company || '').toLowerCase() === c.company.toLowerCase()) ? '<div class="card" style="margin-top:12px"><div class="card-head"><h3>Also at ' + esc(c.company) + '</h3></div><div class="card-body"><div class="row-list">' + K.db.all('contacts').filter((x) => x.id !== c.id && (x.company || '').toLowerCase() === c.company.toLowerCase()).map((x) => '<a href="#/contacts/' + x.id + '">' + K.avatar(x) + '<span class="t">' + esc(x.title) + '</span><em>' + esc(x.role || '') + '</em></a>').join('') + '</div></div></div>' : ''}
    </div>`);
    det.appendChild(el);
    det.appendChild(UI.linksPanel('contacts', c.id));
    el.querySelector('[data-edit]').onclick = () => edit(c);
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-copy]'); if (b) copy(b.dataset.copy); if (e.target.closest('[data-logc]')) K.db.update('contacts', c.id, { lastContact: U.today() }, { label: 'Log contact' }); });
    el.querySelector('[data-logi]').onclick = async () => { const v = await UI.form({ title: 'Log interaction with ' + c.title, ok: 'Log', fields: [{ name: 'kind', label: 'Type', type: 'select', options: ['Call', 'Email', 'Meeting', 'Message', 'Coffee', 'Other'] }, { name: 'date', label: 'Date', type: 'date', value: U.today() }, { name: 'note', label: 'Note', type: 'textarea', rows: 3 }] }); if (!v) return; const x = K.db.get('contacts', c.id); K.db.update('contacts', c.id, { interactions: (x.interactions || []).concat({ date: v.date || U.today(), kind: v.kind, note: v.note }), lastContact: (v.date || U.today()) > (x.lastContact || '') ? v.date || U.today() : x.lastContact }, { label: 'Log interaction' }); };
    el.querySelector('[data-more]').onclick = (e) => UI.menu(e.currentTarget, UI.itemMenu('contacts', c, [
      { label: c.favorite ? 'Remove favorite' : 'Mark favorite', icon: 'star', run: () => K.db.update('contacts', c.id, { favorite: !c.favorite }, { label: 'Favorite' }) },
      ...(+c.cadence ? [{ label: 'Snooze reach-out for 7 days', icon: 'clock', run: () => { K.db.update('contacts', c.id, { lastContact: U.ymd(U.addDays(new Date(), 7 - Math.max(1, +c.cadence))) }, { label: 'Snooze reach-out' }); UI.toast('Reminder moved 7 days out'); } }] : []),
      { label: 'Export vCard', icon: 'download', run: () => U.download(U.safeName(c.title) + '.vcf', toVcard([c]), 'text/vcard') },
      { label: 'Copy contact card', icon: 'copy', run: () => copy([c.title, [c.role, c.company].filter(Boolean).join(', '), ...(c.emails || []), ...(c.phones || []), c.address].filter(Boolean).join('\n')) },
      { label: 'Schedule event with contact', icon: 'calendar', run: async () => { const before = new Set(K.db.all('events').map((x) => x.id)); await K.apps.calendar.newEvent(U.today(), 10); const ne = K.db.all('events').find((x) => !before.has(x.id)); if (ne) { K.db.link('contacts:' + c.id, 'events:' + ne.id); UI.toast('Event linked to ' + c.title); } } }
    ]));
  }

  K.register({
    key: 'contacts', title: 'Contacts', noun: 'Contact', icon: 'contacts', create,
    render(view, r) {
      const ctx = UI.listDetail(view, {
        app: 'contacts', col: 'contacts', id: r.id, empty: 'No contacts',
        items: () => K.db.all('contacts').filter((c) => (!st.fav || c.favorite) && (!st.rel || c.relation === st.rel) && (!st.tag || (c.tags || []).includes(st.tag)) && (!st.reach || (reachDue(c) && reachDue(c) <= U.today()))).sort(sorter()),
        row: (c) => (K.pref('contactsAvatars') ? K.avatar(c) : '') + '<div><div class="lr-t">' + esc(c.title) + (c.favorite ? ' <span style="color:var(--warn)">★</span>' : '') + '</div><div class="lr-s">' + esc([c.company, (c.emails || [])[0]].filter(Boolean).join(' · ')) + '</div></div>',
        listTools: (box, lctx) => {
          const fv = U.h('<button class="icon-btn' + (st.fav ? ' on' : '') + '" title="Favorites only">' + K.icon('star') + '</button>');
          fv.onclick = () => { st.fav = !st.fav; fv.classList.toggle('on', st.fav); lctx.refreshList(); U.$$('.list-row', lctx.el).forEach((a) => a.classList.add('ct')); };
          box.appendChild(fv);
          const rc = U.h('<button class="icon-btn' + (st.reach ? ' on' : '') + '" title="Due to reach out (keep-in-touch)">' + K.icon('clock') + '</button>'); rc.onclick = () => { st.reach = !st.reach; K.shell.render(); }; box.appendChild(rc);
          const rl = U.h('<select class="inp sm" title="Relationship" style="width:88px"><option value="">Everyone</option>' + RELS.map((r2) => '<option' + (st.rel === r2 ? ' selected' : '') + '>' + r2 + '</option>').join('') + '</select>'); rl.onchange = () => { st.rel = rl.value; K.shell.render(); }; box.appendChild(rl);
          const tags = Array.from(new Set(K.db.all('contacts').flatMap((c) => c.tags || []))).sort();
          if (tags.length) { const tg = U.h('<select class="inp sm" title="Tag" style="width:80px"><option value="">Tags</option>' + tags.map((t) => '<option value="' + esc(t) + '"' + (st.tag === t ? ' selected' : '') + '>#' + esc(t) + '</option>').join('') + '</select>'); tg.onchange = () => { st.tag = tg.value; K.shell.render(); }; box.appendChild(tg); }
          const so = U.h('<select class="inp sm" title="Sort" style="width:84px">' + [['name', 'Name'], ['last', 'Last name'], ['company', 'Company'], ['recent', 'Recent']].map(([v, l]) => '<option value="' + v + '"' + (K.pref('contactsSort') === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>'); so.onchange = () => { K.setPref('contactsSort', so.value); K.shell.render(); }; box.appendChild(so);
          const b = U.h('<button class="icon-btn" title="Import / export">' + K.icon('more') + '</button>');
          b.onclick = () => UI.menu(b, [
            { label: 'Import vCard or CSV', icon: 'upload', run: importContacts },
            { label: 'Export all as vCard', icon: 'download', run: () => U.download('contacts.vcf', toVcard(K.db.all('contacts')), 'text/vcard') },
            { label: 'Export all as CSV', icon: 'download', run: exportCsv },
            { label: 'Export all as Excel (.xlsx)', icon: 'download', run: () => K.exp.tableExport('Contacts', tableRows(), 'xlsx') },
            { label: 'Export all as PDF', icon: 'download', run: () => K.exp.tableExport('Contacts', tableRows(), 'pdf') },
            '-',
            { label: 'Copy emails of contacts shown', icon: 'mail', run: () => { const em = lctx.items ? [] : []; const list = K.db.all('contacts').filter((c) => (!st.fav || c.favorite) && (!st.rel || c.relation === st.rel) && (!st.tag || (c.tags || []).includes(st.tag)) && (!st.reach || (reachDue(c) && reachDue(c) <= U.today()))); list.forEach((c) => (c.emails || [])[0] && em.push(c.title + ' <' + c.emails[0] + '>')); if (!em.length) return UI.toast('No emails in this list'); copy(em.join(', ')); } },
            { label: 'Copy phone numbers of contacts shown', icon: 'copy', run: () => { const list = K.db.all('contacts').filter((c) => (!st.fav || c.favorite) && (!st.rel || c.relation === st.rel) && (!st.tag || (c.tags || []).includes(st.tag))).sort(sorter()); const ph = []; list.forEach((c) => (c.phones || [])[0] && ph.push(c.title + ': ' + c.phones[0])); if (!ph.length) return UI.toast('No phone numbers in this list'); copy(ph.join('\n')); } },
            { label: 'Export favorites as vCard', icon: 'download', run: () => { const f = K.db.all('contacts').filter((c) => c.favorite); if (!f.length) return UI.toast('No favorites yet'); U.download('favorites.vcf', toVcard(f), 'text/vcard'); } },
            { label: 'Find duplicates', icon: 'copy', run: findDuplicates },
            { label: 'Upcoming birthdays', icon: 'calendar', run: birthdays }
          ]);
          box.appendChild(b);
        },
        detail: (det, c) => detail(det, c)
      });
      // letter separators
      U.$$('.list-row', ctx.el).forEach((a) => a.classList.add('ct'));
      const orig = ctx.refreshList;
      ctx.refreshList = () => { orig(); U.$$('.list-row', ctx.el).forEach((a) => a.classList.add('ct')); };
      ctx.el.querySelector('[data-filter]').addEventListener('input', () => U.$$('.list-row', ctx.el).forEach((a) => a.classList.add('ct')));
    },
    docTitle: (id) => { const x = K.db.get('contacts', id); return x ? x.title : ''; },
    commands: [{ title: 'Import contacts (vCard, CSV)', icon: 'upload', run: importContacts },
      { title: 'Find duplicate contacts', icon: 'copy', run: findDuplicates },
      { title: 'Upcoming birthdays', icon: 'calendar', run: birthdays },
      { title: 'Export contacts as Excel (.xlsx)', icon: 'download', run: () => K.exp.tableExport('Contacts', tableRows(), 'xlsx') },
      { title: 'Export contacts as PDF', icon: 'download', run: () => K.exp.tableExport('Contacts', tableRows(), 'pdf') }]
  });
  K.apps.contacts.toVcard = toVcard;
  K.apps.contacts.fromVcard = fromVcard;
  K.apps.contacts.dupGroups = dupGroups;
  K.apps.contacts.merge = merge;
})();

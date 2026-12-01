/* Calendar: month / week / agenda views, recurring events, task due dates and contact birthdays, ICS import/export. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc;

  K.type('events', {
    label: 'Event', icon: 'calendar', app: 'calendar', title: (e) => e.title,
    text: (e) => [e.location, e.notes, e.date].join(' '),
    href: (id) => '#/calendar/' + id
  });

  const st = { view: null, cursor: new Date(), q: '', tag: '' };
  const isoWeek = (d) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 86400000 + 1) / 7); };
  const addMin = (hm, m) => { const t = toMin(hm); if (t === null) return ''; const x = Math.min(23 * 60 + 59, t + m); return U.pad(Math.floor(x / 60)) + ':' + U.pad(x % 60); };
  const REPEAT = [{ value: 'none', label: 'Does not repeat' }, { value: 'daily', label: 'Daily' }, { value: 'weekdays', label: 'Every weekday' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }, { value: 'yearly', label: 'Yearly' }];
  const toMin = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
  const REMIND = [{ value: '', label: 'No reminder' }, { value: '0', label: 'At start time' }, { value: '5', label: '5 minutes before' }, { value: '10', label: '10 minutes before' }, { value: '15', label: '15 minutes before' }, { value: '30', label: '30 minutes before' }, { value: '60', label: '1 hour before' }];
  /* tag filter applied to every view (tasks and birthdays hide while a tag is chosen) */
  const filt = (occ) => st.tag ? occ.filter((o) => o.kind === 'event' && (o.ev.tags || []).includes(st.tag)) : occ;
  const allTags = () => Array.from(new Set([].concat(...K.db.all('events').map((e) => e.tags || [])))).sort();
  const timedOf = (occ, k) => occ.filter((o) => o.date === k && o.kind === 'event' && !o.ev.allDay && o.ev.start && o.first && o.last).map((o) => ({ o, a: toMin(o.ev.start), b: Math.max(toMin(o.ev.start) + 1, toMin(o.ev.end) ?? toMin(o.ev.start) + 60) }));
  /* ids of events that overlap another timed event on the same day */
  const conflictsOn = (occ, k) => { const t = timedOf(occ, k), bad = new Set(); t.forEach((x, i) => t.forEach((y, j) => { if (i < j && x.a < y.b && y.a < x.b) { bad.add(x.o.ev.id); bad.add(y.o.ev.id); } })); return bad; };
  const bookedMin = (occ, keys) => keys.reduce((sum, k) => sum + timedOf(occ, k).reduce((a, t) => a + (t.b - t.a), 0), 0);
  const warnConflict = (ev) => { if (!ev || ev.allDay || !ev.start) return; const d = U.parseYmd(ev.date); const bad = conflictsOn(K.occurrences(d, d), ev.date); if (bad.has(ev.id)) UI.toast('Heads up: "' + ev.title + '" overlaps another event', { ms: 4000 }); };

  /* Expand all calendar entries overlapping [from, to] (Date objects, inclusive days). */
  K.occurrences = (from, to) => {
    const out = [];
    const f = U.ymd(from), t = U.ymd(to);
    const dayList = [];
    for (let d = new Date(from); d <= to; d = U.addDays(d, 1)) dayList.push(new Date(d));
    K.db.all('events').forEach((ev) => {
      const sd = U.parseYmd(ev.date);
      if (!sd) return;
      const span = Math.max(0, Math.round(((U.parseYmd(ev.endDate || ev.date) || sd) - sd) / 86400000));
      const until = ev.until ? U.parseYmd(ev.until) : null;
      const rep = ev.repeat || 'none';
      const push = (occStart) => {
        for (let k = 0; k <= span; k++) {
          const day = U.ymd(U.addDays(occStart, k));
          if (day < f || day > t) continue;
          out.push({ kind: 'event', ev, date: day, first: k === 0, last: k === span, occ: U.ymd(occStart) });
        }
      };
      if (rep === 'none') { push(sd); return; }
      // recurring: test each candidate start day in [from - span, to]
      for (let d = U.addDays(from, -span); d <= to; d = U.addDays(d, 1)) {
        if (d < sd) continue;
        if (until && d > until) break;
        let hit = false;
        if (rep === 'daily') hit = true;
        else if (rep === 'weekdays') hit = d.getDay() > 0 && d.getDay() < 6;
        else if (rep === 'weekly') hit = d.getDay() === sd.getDay();
        else if (rep === 'monthly') hit = d.getDate() === sd.getDate();
        else if (rep === 'yearly') hit = d.getDate() === sd.getDate() && d.getMonth() === sd.getMonth();
        if (hit && !(ev.exdates || []).includes(U.ymd(d))) push(new Date(d));
      }
    });
    if (K.pref('calShowTasks')) K.db.all('tasks').forEach((tk) => { if (tk.due && tk.due >= f && tk.due <= t) out.push({ kind: 'task', task: tk, date: tk.due }); });
    if (K.pref('calShowBirthdays')) K.db.all('contacts').forEach((c) => {
      const m = /^(?:(\d{4})-)?(\d{2})-(\d{2})$/.exec(c.birthday || '');
      if (!m) return;
      dayList.forEach((d) => { if (d.getMonth() + 1 === +m[2] && d.getDate() === +m[3]) out.push({ kind: 'bday', contact: c, date: U.ymd(d), age: m[1] ? d.getFullYear() - +m[1] : null }); });
    });
    const key = (o) => (o.kind === 'bday' ? '0' : o.kind === 'task' ? '2' : o.ev.allDay || !o.ev.start ? '1' : '3' + o.ev.start);
    out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
    return out;
  };

  const evLabel = (o) => {
    if (o.kind === 'task') return '☐ ' + o.task.title;
    if (o.kind === 'bday') return '🎂 ' + o.contact.title + (o.age ? ' (' + o.age + ')' : '');
    return o.ev.title || '(no title)';
  };
  const chipHtml = (o) => {
    if (o.kind === 'task') return '<button class="ev task' + (o.task.status === 'done' ? ' done' : '') + '" data-task="' + o.task.id + '" title="Task: ' + esc(o.task.title) + '">' + esc(o.task.title) + '</button>';
    if (o.kind === 'bday') return '<button class="ev bday" data-contact="' + o.contact.id + '">' + esc(evLabel(o)) + '</button>';
    const tm = !o.ev.allDay && o.ev.start && o.first ? '<span class="tm">' + U.fmtTime(o.ev.start) + '</span>' : '';
    return '<button class="ev" draggable="' + ((o.ev.repeat || 'none') === 'none') + '" data-ev="' + o.ev.id + '" data-occ="' + o.occ + '" style="background:' + esc(o.ev.color || 'var(--accent)') + '" title="' + esc(o.ev.title + (o.ev.location ? ' @ ' + o.ev.location : '')) + '">' + tm + esc(o.ev.title || '(no title)') + '</button>';
  };

  const evFields = (e) => [
    { name: 'title', label: 'Title', value: e.title, full: true, required: true },
    { name: 'date', label: 'Date', type: 'date', value: e.date },
    { name: 'endDate', label: 'End date', type: 'date', value: e.endDate || e.date },
    { name: 'allDay', label: 'All day', type: 'checkbox', value: e.allDay, full: true },
    { name: 'start', label: 'Start', type: 'time', value: e.start },
    { name: 'end', label: 'End', type: 'time', value: e.end },
    { name: 'repeat', label: 'Repeat', type: 'select', options: REPEAT, value: e.repeat || 'none' },
    { name: 'until', label: 'Repeat until', type: 'date', value: e.until || '' },
    { name: 'location', label: 'Location', value: e.location, full: true },
    { name: 'attendees', label: 'Attendees', value: e.attendees || '', full: true },
    { name: 'remind', label: 'Reminder', type: 'select', options: REMIND, value: e.remind == null ? '' : String(e.remind) },
    { name: 'color', label: 'Color', type: 'color', value: e.color || U.colorList[0], full: true },
    { name: 'notes', label: 'Notes', type: 'textarea', value: e.notes, rows: 3 },
    { name: 'tags', label: 'Tags', type: 'tags', value: e.tags, full: true }
  ];
  const validate = (v) => {
    if (!v.title.trim()) return 'Title is required';
    if (!v.date) return 'Date is required';
    if (v.endDate && v.endDate < v.date) return 'End date is before start date';
    if (!v.allDay && v.start && v.end && v.endDate === v.date && toMin(v.end) < toMin(v.start)) return 'End time is before start time';
    if (v.until && v.until < v.date) return 'Repeat-until is before the start date';
    return null;
  };
  const normalize = (v) => { if (!v.endDate || v.endDate < v.date) v.endDate = v.date; if (v.allDay) { v.start = ''; v.end = ''; } if (v.repeat === 'none') v.until = ''; return v; };

  const newEvent = async (date, hour) => {
    const d = date || U.ymd(st.cursor);
    const st0 = hour !== undefined ? U.pad(hour) + ':00' : '09:00';
    const base = { title: '', date: d, endDate: d, allDay: hour === undefined && !!date, start: st0, end: addMin(st0, K.pref('calEventDuration')), repeat: 'none', color: K.pref('calDefaultColor') || U.colorList[0], tags: [] };
    const v = await UI.form({ title: 'New event', fields: evFields(base), validate, ok: 'Create' });
    if (!v) return;
    warnConflict(K.db.create('events', normalize(v), { label: 'New event' }));
  };
  const newEventAt = async (date, start, end) => {
    const base = { title: '', date, endDate: date, allDay: false, start, end, repeat: 'none', color: K.pref('calDefaultColor') || U.colorList[0], tags: [] };
    const v = await UI.form({ title: 'New event', fields: evFields(base), validate, ok: 'Create' });
    if (v) warnConflict(K.db.create('events', normalize(v), { label: 'New event' }));
  };
  /* free slots of at least `dur` minutes between two times on a day */
  const freeSlots = (date, dur, from, to) => {
    const d = U.parseYmd(date); const busy = timedOf(K.occurrences(d, d), date).sort((x, y) => x.a - y.a);
    const out = []; let cur = from;
    busy.forEach((t) => { if (t.a - cur >= dur) out.push([cur, t.a]); cur = Math.max(cur, t.b); });
    if (to - cur >= dur) out.push([cur, to]);
    return out.filter((x) => x[0] < to);
  };
  const hm = (m) => U.pad(Math.floor(m / 60)) + ':' + U.pad(m % 60);
  const findSlot = async () => {
    const v = await UI.form({ title: 'Find a free slot', ok: 'Find', fields: [{ name: 'd', label: 'Day', type: 'date', value: U.ymd(st.cursor) }, { name: 'dur', label: 'Length (minutes)', type: 'number', value: K.pref('calEventDuration') || 60 }, { name: 'from', label: 'Earliest', type: 'time', value: U.pad(K.pref('calDayStart') || 9) + ':00' }, { name: 'to', label: 'Latest', type: 'time', value: '18:00' }], validate: (o) => !o.d ? 'Pick a day' : (+o.dur > 0 ? '' : 'Length must be above 0') });
    if (!v) return;
    const dur = +v.dur, slots = freeSlots(v.d, dur, toMin(v.from) ?? 540, toMin(v.to) ?? 1080);
    const body = U.h('<div>' + (slots.length ? '<p class="muted sm">Free on ' + esc(U.fmtDay(v.d)) + ' for ' + dur + ' minutes or more. Pick one to book it.</p><div class="row-list">' + slots.map((x) => '<a href="#" data-slot="' + x[0] + '"><span class="t">' + U.fmtTime(hm(x[0])) + ' – ' + U.fmtTime(hm(x[1])) + '</span><em>' + Math.round((x[1] - x[0]) / 6) / 10 + ' h free</em></a>').join('') + '</div>' : '<p>No free slot of ' + dur + ' minutes on ' + esc(U.fmtDay(v.d)) + '.</p>') + '</div>');
    const pick = await UI.modal({ title: 'Free slots', body, actions: [{ label: 'Close', value: null }], onOpen: (bd, close) => bd.addEventListener('click', (e) => { const a = e.target.closest('[data-slot]'); if (!a) return; e.preventDefault(); close(+a.dataset.slot); }) });
    if (typeof pick === 'number') newEventAt(v.d, hm(pick), hm(Math.min(pick + dur, 23 * 60 + 59)));
  };
  const rangeOf = () => {
    const c = st.cursor;
    if (st.view === 'month') return [new Date(c.getFullYear(), c.getMonth(), 1), new Date(c.getFullYear(), c.getMonth() + 1, 0)];
    if (st.view === 'year') return [new Date(c.getFullYear(), 0, 1), new Date(c.getFullYear(), 11, 31)];
    if (st.view === 'week') { const s0 = U.startOfWeek(c, K.db.settings.weekStart); return [s0, U.addDays(s0, 6)]; }
    const d0 = new Date(c.getFullYear(), c.getMonth(), c.getDate());
    return st.view === 'day' ? [d0, d0] : [d0, U.addDays(d0, K.pref('calAgendaDays') - 1)];
  };
  const copyRange = () => {
    const [a, b] = rangeOf(); const occ = filt(K.occurrences(a, b)); const by = {};
    occ.forEach((o) => (by[o.date] = by[o.date] || []).push(o));
    const txt = Object.keys(by).sort().map((k) => '## ' + U.fmtDay(k) + '\n' + by[k].map((o) => '- ' + (o.kind === 'event' ? (o.ev.allDay || !o.ev.start ? 'All day' : U.fmtTime(o.ev.start)) + ' ' + o.ev.title + (o.ev.location ? ' @ ' + o.ev.location : '') : evLabel(o))).join('\n')).join('\n\n');
    K.copyText(txt || 'Nothing scheduled');
  };
  /* reminders: checked every 30 seconds while GSD is open */
  const notified = new Set();
  setInterval(() => {
    try {
      if (!K.db || !K.db.all) return;
      const now = new Date(), k = U.ymd(now), nm = now.getHours() * 60 + now.getMinutes();
      K.occurrences(now, now).forEach((o) => {
        if (o.kind !== 'event' || o.ev.remind === '' || o.ev.remind == null || o.ev.allDay || !o.ev.start || !o.first) return;
        const at = toMin(o.ev.start) - +o.ev.remind, key = o.ev.id + k;
        if (nm >= at && nm <= toMin(o.ev.start) && !notified.has(key)) {
          notified.add(key);
          const msg = (o.ev.title || 'Event') + ' at ' + U.fmtTime(o.ev.start) + (o.ev.location ? ' · ' + o.ev.location : '');
          UI.toast('⏰ ' + msg, { ms: 10000 });
          try { if (window.Notification && Notification.permission === 'granted') new Notification('GSD reminder', { body: msg }); } catch (e) { /* ignore */ }
        }
      });
    } catch (e) { /* not ready */ }
  }, 30000);
  /* "Lunch with Ana tomorrow 12:30" -> event. Dates via the task parser, times like 9, 9:30, 3pm, 15:00 */
  const quickAdd = (text) => {
    let t = String(text || '').trim();
    if (!t) return null;
    let start = '', endT = '', m; const extra = {};
    const to24 = (h, mi, ap) => { h = +h; mi = mi ? +mi : 0; if (ap) { if (/pm/i.test(ap) && h < 12) h += 12; if (/am/i.test(ap) && h === 12) h = 0; } return h < 24 && mi < 60 ? U.pad(h) + ':' + U.pad(mi) : ''; };
    const cut = (mm) => { t = (t.slice(0, mm.index) + ' ' + t.slice(mm.index + mm[0].length)).replace(/\s+/g, ' ').trim(); };
    // @place
    if ((m = /(?:^|\s)@([^\s#!]+(?:\s[A-Z0-9][^\s#!]*)*)/.exec(t))) { extra.location = m[1].trim(); cut(m); }
    // every day / week / month / year
    if ((m = /\bevery\s+(day|week|month|year)\b/i.exec(t))) { extra.repeat = { day: 'daily', week: 'weekly', month: 'monthly', year: 'yearly' }[m[1].toLowerCase()]; cut(m); }
    // noon / midnight
    if ((m = /\b(?:at\s+)?(noon|midnight)\b/i.exec(t))) { start = /noon/i.test(m[1]) ? '12:00' : '00:00'; cut(m); }
    // ranges "2-3:30pm", "14:00-15:30", "9am to 10am"
    else if ((m = /\b(?:at\s+|from\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|–|to|until)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i.exec(t)) || (m = /\b(?:at\s+|from\s+)?(\d{1,2}):(\d{2})()\s*(?:-|–|to|until)\s*(\d{1,2}):(\d{2})()\b/i.exec(t))) {
      const ap2 = m[6] || '', ap1 = m[3] || (ap2 && +m[1] <= +m[4] ? ap2 : ap2);
      let a = to24(m[1], m[2], ap1); const b = to24(m[4], m[5], ap2);
      if (a && b && !m[3] && ap2 && a > b) a = to24(m[1], m[2], /pm/i.test(ap2) ? 'am' : 'pm');
      if (a && b) { start = a; endT = b; cut(m); }
    }
    else if ((m = /\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i.exec(t)) || (m = /\b(?:at\s+)?(\d{1,2}):(\d{2})\b/.exec(t))) {
      const v = to24(m[1], m[2], m[3]); if (v) { start = v; cut(m); }
    }
    // "for 90 min" / "for 2h"
    if ((m = /\bfor\s+(\d+(?:\.\d+)?)\s*(h|hr|hrs|hours?|m|min|mins|minutes?)\b/i.exec(t))) { extra.dur = Math.round(/^h/i.test(m[2]) ? +m[1] * 60 : +m[1]); cut(m); }
    const p = K.parseQuickTask ? K.parseQuickTask(t) : { title: t };
    const date = p.due || U.ymd(st.cursor);
    const ev = { title: p.title || t || 'Event', date, endDate: date, allDay: !start, start, end: start ? (endT || addMin(start, extra.dur || K.pref('calEventDuration'))) : '', repeat: 'none', color: K.pref('calDefaultColor') || U.colorList[0], tags: p.tags || [], location: '', notes: '' };
    if (extra.location) ev.location = extra.location;
    if (extra.repeat) ev.repeat = extra.repeat;
    return K.db.create('events', ev, { label: 'Quick add event' });
  };
  const nextEvent = () => {
    const from = U.ymd(U.addDays(st.cursor, 1)); let best = null;
    K.occurrences(U.parseYmd(from), U.addDays(U.parseYmd(from), 366)).filter((o) => o.kind === 'event').forEach((o) => { if (!best || o.date < best.date) best = o; });
    if (!best) return UI.toast('No upcoming events in the next year');
    st.cursor = U.parseYmd(best.date); K.shell.render();
  };
  const removeDupEvents = () => {
    const seen = new Set(), dup = [];
    K.db.all('events').sort((a, b) => (a.created || 0) - (b.created || 0)).forEach((e) => { const k = [e.title, e.date, e.start, e.end, e.repeat].join('|').toLowerCase(); if (seen.has(k)) dup.push(e); else seen.add(k); });
    if (!dup.length) return UI.toast('No duplicate events');
    K.db.batch('Remove duplicate events', () => dup.forEach((e) => K.db.remove('events', e.id)));
    UI.toast('Removed ' + dup.length + ' duplicate event' + (dup.length === 1 ? '' : 's'), { action: { label: 'Undo', run: K.shell.undo } });
  };
  const gotoDate = async () => {
    const v = await UI.form({ title: 'Go to date', ok: 'Go', fields: [{ name: 'd', label: 'Date', type: 'date', value: U.ymd(st.cursor) }] });
    if (v && v.d) { st.cursor = U.parseYmd(v.d); K.shell.render(); }
  };
  const tableRows = () => [['Title', 'Date', 'End date', 'All day', 'Start', 'End', 'Repeat', 'Location', 'Notes', 'Tags']].concat(K.db.all('events').sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || ''))).map((e) => [e.title, e.date, e.endDate || e.date, e.allDay ? 'yes' : 'no', e.start || '', e.end || '', e.repeat || 'none', e.location || '', e.notes || '', (e.tags || []).join(', ')]));

  const editEvent = async (id, occ) => {
    const e = K.db.get('events', id);
    if (!e) return;
    const body = U.h('<div><form class="form-grid" onsubmit="return false">' + evFields(e).map((f) => UI.fieldHtml(f.type === 'tags' ? Object.assign({}, f, { type: 'text', value: (f.value || []).join(', ') }) : f)).join('') + '</form></div>');
    UI.bindSwatches(body);
    const lp = UI.linksPanel('events', id);
    lp.style.margin = '14px -18px -16px';
    body.appendChild(lp);
    const rec = e.repeat && e.repeat !== 'none';
    const v = await UI.modal({
      title: 'Edit event' + (rec ? ' (series)' : ''), body,
      actions: [
        { label: 'Delete', danger: true, onClick: async (b, close) => {
          if (rec && occ) {
            const which = await UI.modal({ title: 'Delete recurring event', body: '<p>Delete only this occurrence (' + U.fmtDay(occ) + ') or the whole series?</p>', actions: [{ label: 'Cancel', value: null }, { label: 'This occurrence', value: 'one' }, { label: 'Whole series', danger: true, primary: true, value: 'all' }] });
            if (!which) return false;
            if (which === 'one') K.db.update('events', id, { exdates: (e.exdates || []).concat([occ]) }, { label: 'Delete occurrence' });
            else K.db.remove('events', id, { label: 'Delete event' });
          } else {
            if (!(await UI.confirm('Delete "' + (e.title || 'event') + '"?', { ok: 'Delete', danger: true }))) return false;
            K.db.remove('events', id, { label: 'Delete event' });
          }
          UI.toast('Event deleted', { action: { label: 'Undo', run: K.shell.undo } });
          close('deleted');
          return false;
        } },
        { label: 'Copy to next week', onClick: () => { const c = K.db.duplicate('events', id); if (c) { const nd = U.ymd(U.addDays(U.parseYmd(e.date), 7)); K.db.update('events', c.id, { title: e.title, date: nd, endDate: U.ymd(U.addDays(U.parseYmd(e.endDate || e.date), 7)), exdates: [] }, { label: 'Copy to next week' }); UI.toast('Copied to ' + U.fmtDay(nd)); } return 'dup'; } },
        { label: 'Duplicate', onClick: () => { const c = K.db.duplicate('events', id); if (c) K.db.update('events', c.id, { title: e.title }, { label: 'Duplicate' }); return 'dup'; } },
        { label: 'Cancel', value: null },
        { label: 'Save', primary: true, onClick: (b) => { const val = UI.readForm(b, evFields(e)); const err = validate(val); if (err) { UI.toast(err, { error: true }); return false; } return val; } }
      ]
    });
    if (v && typeof v === 'object') { K.db.update('events', id, normalize(v), { label: 'Edit event' }); warnConflict(K.db.get('events', id)); }
  };

  /* ICS */
  const icsEsc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const icsUnesc = (s) => String(s || '').replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
  const fold = (l) => { const out = []; while (l.length > 74) { out.push(l.slice(0, 74)); l = ' ' + l.slice(74); } out.push(l); return out.join('\r\n'); };
  const exportIcs = () => {
    const dt = (d, t) => d.replace(/-/g, '') + (t ? 'T' + t.replace(':', '') + '00' : '');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GSD//EN', 'CALSCALE:GREGORIAN'];
    K.db.all('events').forEach((e) => {
      lines.push('BEGIN:VEVENT', 'UID:' + e.id + '@gsd.local', 'DTSTAMP:' + new Date(e.updated).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), 'SUMMARY:' + icsEsc(e.title));
      if (e.allDay || !e.start) { lines.push('DTSTART;VALUE=DATE:' + dt(e.date)); lines.push('DTEND;VALUE=DATE:' + dt(U.ymd(U.addDays(U.parseYmd(e.endDate || e.date), 1)))); }
      else { lines.push('DTSTART:' + dt(e.date, e.start)); lines.push('DTEND:' + dt(e.endDate || e.date, e.end || e.start)); }
      if (e.location) lines.push('LOCATION:' + icsEsc(e.location));
      if (e.notes) lines.push('DESCRIPTION:' + icsEsc(e.notes));
      const fr = { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY', weekdays: 'WEEKLY;BYDAY=MO,TU,WE,TH,FR' }[e.repeat];
      if (fr) lines.push('RRULE:FREQ=' + fr + (e.until ? ';UNTIL=' + dt(e.until) : ''));
      (e.exdates || []).forEach((x) => lines.push('EXDATE;VALUE=DATE:' + dt(x)));
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    U.download('calendar.ics', lines.map(fold).join('\r\n') + '\r\n', 'text/calendar');
  };
  const importIcs = async () => {
    const [f] = await U.pickFiles('.ics,text/calendar');
    if (!f) return;
    const text = (await U.readFile(f)).replace(/\r?\n[ \t]/g, '');
    const blocks = text.split(/BEGIN:VEVENT/).slice(1);
    const parseDt = (v) => { const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/.exec(v || ''); return m ? { d: m[1] + '-' + m[2] + '-' + m[3], t: m[4] ? m[4] + ':' + m[5] : '' } : null; };
    let n = 0;
    K.db.batch('Import calendar', () => {
      blocks.forEach((b) => {
        const get = (k) => { const m = new RegExp('^' + k + '(;[^:\\n]*)?:(.*)$', 'mi').exec(b); return m ? m[2].trim() : ''; };
        const s = parseDt(get('DTSTART'));
        if (!s) return;
        const e = parseDt(get('DTEND'));
        const allDay = !s.t;
        let endDate = e ? e.d : s.d;
        if (allDay && e) endDate = U.ymd(U.addDays(U.parseYmd(e.d), -1));
        if (endDate < s.d) endDate = s.d;
        const rr = get('RRULE');
        const fm = /FREQ=(\w+)/.exec(rr);
        let repeat = fm ? { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly' }[fm[1]] || 'none' : 'none';
        if (/BYDAY=MO,TU,WE,TH,FR/.test(rr)) repeat = 'weekdays';
        const um = /UNTIL=(\d{8})/.exec(rr);
        K.db.create('events', {
          title: icsUnesc(get('SUMMARY')) || '(no title)', date: s.d, endDate, allDay, start: s.t, end: e ? e.t : '',
          location: icsUnesc(get('LOCATION')), notes: icsUnesc(get('DESCRIPTION')), repeat, until: um ? parseDt(um[1]).d : '', color: U.colorList[0]
        });
        n++;
      });
    });
    UI.toast('Imported ' + n + ' event' + (n === 1 ? '' : 's'));
  };

  /* Views */
  function header(view) {
    const c = st.cursor;
    let label;
    if (st.view === 'month') label = U.MONTHS[c.getMonth()] + ' ' + c.getFullYear();
    else if (st.view === 'week') { const s = U.startOfWeek(c, K.db.settings.weekStart); const e = U.addDays(s, 6); label = U.fmtDay(s) + ' – ' + U.fmtDay(e) + (K.pref('calWeekNumbers') ? ' · W' + isoWeek(s) : ''); }
    else if (st.view === 'day') label = U.relDay(U.ymd(c)) === U.fmtDay(c) ? U.fmtDay(c) : U.relDay(U.ymd(c)) + ' · ' + U.fmtDay(c);
    else if (st.view === 'year') label = String(c.getFullYear());
    else label = 'From ' + U.fmtDay(c);
    if (st.view === 'week' || st.view === 'day') { const [a, b] = rangeOf(); const keys = []; for (let d = new Date(a); d <= b; d = U.addDays(d, 1)) keys.push(U.ymd(d)); const bm = bookedMin(filt(K.occurrences(a, b)), keys); if (bm) label += ' · ' + Math.round(bm / 6) / 10 + ' h booked'; }
    const tags = allTags();
    const el = U.h(`<div class="toolbar">
      <button class="btn" data-today title="Today (T)">Today</button>
      <button class="icon-btn" data-nav="-1" title="Previous (←)">${K.icon('left')}</button>
      <button class="icon-btn" data-nav="1" title="Next (→)">${K.icon('right')}</button>
      <h3 style="font-size:16px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(label)}</h3>
      <span class="grow"></span>
      <input class="inp sm cal-quick" data-quick placeholder="Quick add: Lunch tomorrow 12:30" aria-label="Quick add event">
      ${st.view === 'agenda' ? '<input class="inp sm" type="search" data-q placeholder="Filter" style="width:120px" value="' + esc(st.q) + '" aria-label="Filter events">' : ''}
      ${tags.length ? '<select class="inp sm" data-tagf style="width:auto" aria-label="Filter by tag"><option value="">All tags</option>' + tags.map((t) => '<option' + (t === st.tag ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>' : ''}
      <button class="icon-btn" data-goto title="Go to date (G)">${K.icon('calendar')}</button>
      <div class="seg sm"><button data-v="day" class="${st.view === 'day' ? 'on' : ''}" title="Day (D)">Day</button><button data-v="month" class="${st.view === 'month' ? 'on' : ''}" title="Month (M)">Month</button><button data-v="week" class="${st.view === 'week' ? 'on' : ''}" title="Week (W)">Week</button><button data-v="agenda" class="${st.view === 'agenda' ? 'on' : ''}" title="Agenda (A)">Agenda</button><button data-v="year" class="${st.view === 'year' ? 'on' : ''}" title="Year (Y)">Year</button></div>
      <button class="icon-btn" data-more title="More">${K.icon('more')}</button>
    </div>`);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.today !== undefined) { st.cursor = new Date(); K.shell.render(); }
      if (b.dataset.nav) nav(+b.dataset.nav);
      if (b.dataset.v) { st.view = b.dataset.v; K.shell.render(); }
      if (b.dataset.goto !== undefined) gotoDate();
      if (b.dataset.more !== undefined) UI.menu(b, [
        { label: 'New event', icon: 'plus', kbd: 'Alt N', run: () => newEvent() },
        { label: 'Export events as Excel (.xlsx)', icon: 'download', run: () => K.exp.tableExport('Events', tableRows(), 'xlsx') },
        { label: 'Export events as PDF', icon: 'download', run: () => K.exp.tableExport('Events', tableRows(), 'pdf') },
        { label: 'Find a free slot…', icon: 'search', run: findSlot },
        { label: 'Jump to next event', icon: 'right', kbd: 'E', run: nextEvent },
        { label: 'Remove duplicate events', icon: 'trash', run: removeDupEvents },
        { label: 'Copy what is shown as text', icon: 'copy', run: copyRange },
        { label: (K.pref('calShowTasks') ? 'Hide' : 'Show') + ' task due dates', icon: 'tasks', run: () => { K.setPref('calShowTasks', !K.pref('calShowTasks')); K.shell.render(); } },
        { label: (K.pref('calShowBirthdays') ? 'Hide' : 'Show') + ' birthdays', icon: 'contacts', run: () => { K.setPref('calShowBirthdays', !K.pref('calShowBirthdays')); K.shell.render(); } },
        { label: 'Allow desktop reminders', icon: 'clock', run: () => { if (!window.Notification) return UI.toast('This browser has no desktop notifications'); Notification.requestPermission().then((p) => UI.toast(p === 'granted' ? 'Desktop reminders on' : 'Reminders will show inside GSD only')); } },
        { label: 'Import .ics', icon: 'upload', run: importIcs },
        { label: 'Export .ics', icon: 'download', run: exportIcs },
        { label: 'Week starts on ' + (K.db.settings.weekStart === 1 ? 'Sunday' : 'Monday'), icon: 'calendar', run: () => { K.db.setSetting('weekStart', K.db.settings.weekStart === 1 ? 0 : 1); K.shell.render(); } }
      ]);
    });
    const qa = el.querySelector('[data-quick]');
    qa.addEventListener('keydown', (e) => { if (e.key === 'Enter' && qa.value.trim()) { e.preventDefault(); const ev = quickAdd(qa.value); if (ev) { UI.toast('Added "' + ev.title + '" on ' + U.fmtDay(ev.date) + (ev.start ? ' ' + U.fmtTime(ev.start) : '')); st.cursor = U.parseYmd(ev.date); K.shell.render(); } } if (e.key === 'Escape') qa.blur(); });
    const tf = el.querySelector('[data-tagf]');
    if (tf) tf.addEventListener('change', () => { st.tag = tf.value; K.shell.render(); });
    const fq = el.querySelector('[data-q]');
    if (fq) fq.addEventListener('input', U.debounce(() => { st.q = fq.value; const a = view.querySelector('.agenda'); if (a) { a.remove(); agenda(view); } }, 200));
    view.appendChild(el);
  }
  const nav = (d) => {
    const c = st.cursor;
    if (st.view === 'month') st.cursor = new Date(c.getFullYear(), c.getMonth() + d, 1);
    else if (st.view === 'week') st.cursor = U.addDays(c, 7 * d);
    else if (st.view === 'day') st.cursor = U.addDays(c, d);
    else if (st.view === 'year') st.cursor = new Date(c.getFullYear() + d, c.getMonth(), 1);
    else st.cursor = U.addDays(c, K.pref('calAgendaDays') * d);
    K.shell.render();
  };

  function month(view) {
    const c = st.cursor, ws = K.db.settings.weekStart;
    const first = new Date(c.getFullYear(), c.getMonth(), 1);
    const start = U.startOfWeek(first, ws);
    const weeks = Math.ceil(((first - start) / 86400000 + new Date(c.getFullYear(), c.getMonth() + 1, 0).getDate()) / 7);
    const end = U.addDays(start, weeks * 7 - 1);
    const occ = filt(K.occurrences(start, end));
    const byDay = {};
    occ.forEach((o) => (byDay[o.date] = byDay[o.date] || []).push(o));
    const today = U.today();
    let h = '<div class="cal-month" style="grid-template-rows:auto repeat(' + weeks + ',minmax(var(--cal-row,96px),1fr))">';
    for (let i = 0; i < 7; i++) h += '<div class="cal-dow">' + U.DAYS[(i + ws) % 7] + '</div>';
    for (let i = 0; i < weeks * 7; i++) {
      const d = U.addDays(start, i), key = U.ymd(d);
      const list = byDay[key] || [];
      const max = 4;
      h += '<div class="cal-day' + (d.getMonth() !== c.getMonth() ? ' other' : '') + (key === today ? ' today' : '') + '" data-day="' + key + '">' + (i % 7 === 0 && K.pref('calWeekNumbers') ? '<span class="wkn">W' + isoWeek(d) + '</span>' : '') + '<span class="dn">' + d.getDate() + '</span>' + list.slice(0, max).map(chipHtml).join('') + (list.length > max ? '<span class="more-ev" data-moreday="' + key + '">+' + (list.length - max) + ' more</span>' : '') + '</div>';
    }
    view.appendChild(U.h(h + '</div>'));
  }

  function week(view, n = 7) {
    const s = n === 7 ? U.startOfWeek(st.cursor, K.db.settings.weekStart) : new Date(st.cursor.getFullYear(), st.cursor.getMonth(), st.cursor.getDate());
    const e = U.addDays(s, n - 1);
    const occ = filt(K.occurrences(s, e));
    const today = U.today();
    const days = Array.from({ length: n }, (_, i) => U.addDays(s, i));
    let h = '<div class="cal-week' + (n === 1 ? ' one' : '') + '"><div class="wk-head"><div></div>' + days.map((d) => '<div class="' + (U.ymd(d) === today ? 'today' : '') + '">' + U.DAYS[d.getDay()] + ' <b>' + d.getDate() + '</b></div>').join('') + '</div>';
    h += '<div class="wk-allday"><div>all-day</div>' + days.map((d) => { const k = U.ymd(d); return '<div data-day="' + k + '">' + occ.filter((o) => o.date === k && (o.kind !== 'event' || o.ev.allDay || !o.ev.start || !(o.first && o.last))).map(chipHtml).join('') + '</div>'; }).join('') + '</div>';
    h += '<div class="wk-body"><div class="wk-hours">' + Array.from({ length: 24 }, (_, i) => '<div>' + (i ? U.fmtTime(U.pad(i) + ':00') : '') + '</div>').join('') + '</div>';
    days.forEach((d) => {
      const k = U.ymd(d);
      const timed = occ.filter((o) => o.date === k && o.kind === 'event' && !o.ev.allDay && o.ev.start && o.first && o.last).map((o) => { const a = toMin(o.ev.start), b = Math.max(a + 20, toMin(o.ev.end) ?? a + 60); return { o, a, b }; });
      // column packing for overlaps
      const cols = [];
      timed.forEach((t) => { let ci = cols.findIndex((c) => c <= t.a); if (ci < 0) { ci = cols.length; cols.push(0); } cols[ci] = t.b; t.ci = ci; });
      const nc = Math.max(1, cols.length);
      h += '<div class="wk-col' + (k === today ? ' today' : '') + '" data-wday="' + k + '">' + timed.map((t) => '<div class="wk-ev" data-ev="' + t.o.ev.id + '" data-occ="' + t.o.occ + '" style="top:' + (t.a / 60 * 44) + 'px;height:' + Math.max(18, (t.b - t.a) / 60 * 44 - 2) + 'px;left:calc(' + (t.ci / nc * 100) + '% + 2px);width:calc(' + (100 / nc) + '% - 4px);background:' + esc(t.o.ev.color || 'var(--accent)') + '"><b>' + esc(U.fmtTime(t.o.ev.start)) + '</b> ' + esc(t.o.ev.title) + (t.o.ev.location ? '<br><span style="opacity:.8">' + esc(t.o.ev.location) + '</span>' : '') + '</div>').join('') + (k === today ? '<div class="now-line" style="top:' + ((new Date().getHours() * 60 + new Date().getMinutes()) / 60 * 44) + 'px"></div>' : '') + '</div>';
    });
    h += '</div></div>';
    const el = U.h(h);
    view.appendChild(el);
    setTimeout(() => { el.scrollTop = K.pref('calDayStart') * 44; }, 0);
  }

  function year(view) {
    const y = st.cursor.getFullYear(), ws = K.db.settings.weekStart, today = U.today();
    const occ = filt(K.occurrences(new Date(y, 0, 1), new Date(y, 11, 31)));
    const cnt = {}; occ.forEach((o) => { cnt[o.date] = (cnt[o.date] || 0) + 1; });
    let h = '<div class="cal-year">';
    for (let m = 0; m < 12; m++) {
      const first = new Date(y, m, 1), lead = (first.getDay() - ws + 7) % 7, nd = new Date(y, m + 1, 0).getDate();
      h += '<div class="cy-m"><h4 data-ym="' + m + '">' + U.MONTHS[m] + '</h4><div class="cy-g">' + Array.from({ length: 7 }, (_, i) => '<span class="cy-dow">' + U.DAYS[(i + ws) % 7].slice(0, 2) + '</span>').join('') + '<span></span>'.repeat(lead);
      for (let d = 1; d <= nd; d++) { const k = y + '-' + U.pad(m + 1) + '-' + U.pad(d), n = cnt[k] || 0; h += '<button class="cy-d' + (k === today ? ' today' : '') + (n ? ' busy b' + Math.min(3, n) : '') + '" data-yd="' + k + '" title="' + esc(U.fmtDay(k) + (n ? ': ' + n + ' item' + (n === 1 ? '' : 's') : '')) + '">' + d + '</button>'; }
      h += '</div></div>';
    }
    view.appendChild(U.h(h + '</div>'));
  }

  function agenda(view) {
    const s = new Date(st.cursor.getFullYear(), st.cursor.getMonth(), st.cursor.getDate());
    const nd = K.pref('calAgendaDays');
    const q = (st.q || '').toLowerCase();
    const occ = filt(K.occurrences(s, U.addDays(s, nd - 1))).filter((o) => !q || evLabel(o).toLowerCase().includes(q) || (o.ev && ((o.ev.location || '') + ' ' + (o.ev.notes || '')).toLowerCase().includes(q)));
    const byDay = {};
    occ.forEach((o) => (byDay[o.date] = byDay[o.date] || []).push(o));
    const today = U.today();
    const days = Object.keys(byDay).sort();
    const conf = {}; days.forEach((k) => { conf[k] = conflictsOn(occ, k); });
    let h = '<div class="agenda">';
    if (!days.length) h += '<div class="empty">' + K.icon('calendar', 'xl') + '<p>' + (q ? 'No matching events' : 'Nothing scheduled in the next ' + nd + ' days') + '</p></div>';
    days.forEach((k) => {
      h += '<div class="ag-day"><h3 class="' + (k === today ? 'today' : '') + '">' + esc(U.relDay(k)) + (U.relDay(k) !== U.fmtDay(k) ? ' · ' + U.fmtDay(k) : '') + '</h3>';
      byDay[k].forEach((o) => {
        let tm, t, attr, color;
        if (o.kind === 'task') { tm = 'Task'; t = esc(o.task.title) + (o.task.status === 'done' ? ' <span class="badge">done</span>' : ''); attr = 'data-task="' + o.task.id + '"'; color = 'var(--text-3)'; }
        else if (o.kind === 'bday') { tm = 'Birthday'; t = esc(evLabel(o).slice(2)); attr = 'data-contact="' + o.contact.id + '"'; color = '#db2777'; }
        else { tm = o.ev.allDay || !o.ev.start ? 'All day' : U.fmtTime(o.ev.start) + (o.ev.end ? '–' + U.fmtTime(o.ev.end) : ''); t = esc(o.ev.title) + (conf[k].has(o.ev.id) ? ' <span class="late sm" title="Overlaps another event">⚠ overlap</span>' : '') + (o.ev.location ? '<small>' + esc(o.ev.location) + '</small>' : '') + (o.ev.attendees ? '<small>With ' + esc(o.ev.attendees) + '</small>' : '') + (o.ev.remind !== '' && o.ev.remind != null ? '<small>⏰ ' + (+o.ev.remind ? o.ev.remind + ' min before' : 'at start') + '</small>' : ''); attr = 'data-ev="' + o.ev.id + '" data-occ="' + o.occ + '"'; color = o.ev.color || 'var(--accent)'; }
        h += '<div class="ag-ev" ' + attr + '><span class="dot" style="background:' + esc(color) + '"></span><span class="tm">' + tm + '</span><span class="t">' + t + '</span></div>';
      });
      h += '</div>';
    });
    view.appendChild(U.h(h + '</div>'));
  }

  K.register({
    key: 'calendar', title: 'Calendar', noun: 'Event', icon: 'calendar',
    create: () => newEvent(),
    render(view, r) {
      if (!st.view) st.view = innerWidth < 700 && K.pref('calView') === 'month' ? 'agenda' : K.pref('calView');
      const wrap = U.h('<div class="cal"></div>');
      view.appendChild(wrap);
      header(wrap);
      if (st.view === 'month') month(wrap); else if (st.view === 'week') week(wrap); else if (st.view === 'day') week(wrap, 1); else if (st.view === 'year') year(wrap); else agenda(wrap);
      // drag a one-off event chip to another day to reschedule it
      wrap.addEventListener('dragstart', (e) => { const c = e.target.closest('[data-ev]'); if (c) { e.dataTransfer.setData('text/x-gsd-event', c.dataset.ev); e.dataTransfer.effectAllowed = 'move'; } });
      wrap.addEventListener('dragover', (e) => { if (e.target.closest('[data-day]') && Array.from(e.dataTransfer.types).includes('text/x-gsd-event')) { e.preventDefault(); U.$$('.drop-on', wrap).forEach((x) => x.classList.remove('drop-on')); e.target.closest('[data-day]').classList.add('drop-on'); } });
      wrap.addEventListener('drop', (e) => {
        const day = e.target.closest('[data-day]'); const id = e.dataTransfer.getData('text/x-gsd-event');
        U.$$('.drop-on', wrap).forEach((x) => x.classList.remove('drop-on'));
        const ev = id && K.db.get('events', id);
        if (!day || !ev) return;
        e.preventDefault();
        const span = Math.round(((U.parseYmd(ev.endDate || ev.date)) - U.parseYmd(ev.date)) / 86400000);
        const nd = day.dataset.day;
        if (nd === ev.date) return;
        K.db.update('events', id, { date: nd, endDate: U.ymd(U.addDays(U.parseYmd(nd), span)) }, { label: 'Move event' });
        UI.toast('Moved to ' + U.fmtDay(nd), { action: { label: 'Undo', run: K.shell.undo } });
      });
      wrap.addEventListener('click', (e) => {
        const yd = e.target.closest('[data-yd]');
        if (yd) { st.cursor = U.parseYmd(yd.dataset.yd); st.view = 'day'; K.shell.render(); return; }
        const ym = e.target.closest('[data-ym]');
        if (ym) { st.cursor = new Date(st.cursor.getFullYear(), +ym.dataset.ym, 1); st.view = 'month'; K.shell.render(); return; }
        const ev = e.target.closest('[data-ev]');
        if (ev) { e.stopPropagation(); return editEvent(ev.dataset.ev, ev.dataset.occ); }
        const tk = e.target.closest('[data-task]');
        if (tk) { e.stopPropagation(); location.hash = '#/tasks/' + tk.dataset.task; return; }
        const ct = e.target.closest('[data-contact]');
        if (ct) { e.stopPropagation(); location.hash = '#/contacts/' + ct.dataset.contact; return; }
        const more = e.target.closest('[data-moreday]');
        if (more) { e.stopPropagation(); st.cursor = U.parseYmd(more.dataset.moreday); st.view = 'agenda'; K.shell.render(); return; }
        const wd = e.target.closest('[data-wday]');
        if (wd) { const y = e.clientY - wd.getBoundingClientRect().top; return newEvent(wd.dataset.wday, U.clamp(Math.floor(y / 44), 0, 23)); }
        const day = e.target.closest('[data-day]');
        if (day) newEvent(day.dataset.day);
      });
      if (r.id && K.db.get('events', r.id)) {
        const e = K.db.get('events', r.id);
        history.replaceState(null, '', '#/calendar');
        st.cursor = U.parseYmd(e.date) || new Date();
        setTimeout(() => { K.shell.render(); editEvent(r.id); }, 0);
      }
    },
    onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (e.key === 'ArrowLeft') nav(-1);
      else if (e.key === 'ArrowRight') nav(1);
      else if (k === 't') { st.cursor = new Date(); K.shell.render(); }
      else if (k === 'm' || k === 'w' || k === 'a' || k === 'd' || k === 'y') { st.view = { m: 'month', w: 'week', a: 'agenda', d: 'day', y: 'year' }[k]; K.shell.render(); }
      else if (k === 'g') { e.preventDefault(); gotoDate(); }
      else if (k === 'n') { e.preventDefault(); newEvent(); }
      else if (k === 'e') { e.preventDefault(); nextEvent(); }
      else if (k === 'q') { e.preventDefault(); const q = document.querySelector('[data-quick]'); if (q) q.focus(); }
    },
    commands: [{ title: 'Export calendar (.ics)', icon: 'download', run: exportIcs }, { title: 'Import calendar (.ics)', icon: 'upload', run: importIcs },
      { title: 'Export events as Excel (.xlsx)', icon: 'download', run: () => K.exp.tableExport('Events', tableRows(), 'xlsx') },
      { title: 'Export events as PDF', icon: 'download', run: () => K.exp.tableExport('Events', tableRows(), 'pdf') },
      { title: 'Calendar: find a free slot', icon: 'search', run: () => { K.shell.go('calendar'); setTimeout(findSlot, 0); } },
      { title: 'Calendar: go to date', icon: 'calendar', run: () => { K.shell.go('calendar'); setTimeout(gotoDate, 0); } }]
  });
  K.apps.calendar.newEvent = newEvent;
  K.apps.calendar.quickAdd = quickAdd;
  K.apps.calendar.removeDupEvents = removeDupEvents;
  K.apps.calendar.editEvent = editEvent;
  K.apps.calendar.freeSlots = freeSlots;
  K.apps.calendar.findSlot = findSlot;
})();

/* Flow: making the 200 apps work together.
   13 Automations (#/flow)   14 Recipes   15 Insights overview (#/insights) with pinned numbers
   16 Quick capture (Alt+Shift+N)   17 Today strip + recent items on the Home landing page
   The automation engine listens to K.db.on and tolerates several event shapes, because the exact shape is only known in the real app.
   Load after nav-plus.js. */
(function () {
  'use strict';
  const gx = K.gx;
  if (!gx) { console.warn('flow: nav-plus.js must load first'); return; }
  const U = K.util, UI = K.ui, S = K.shell, esc = U.esc;
  const cols = () => (K.db.COLS || Object.keys(K.types || {}));
  const nameOf = (c) => { const d = K.rec && K.rec.defs[c]; return (d && (d.title || d.noun)) || (K.apps[c] && K.apps[c].title) || c; };
  const titleOf = (c, it) => { try { return (K.types[c] && K.types[c].title(it)) || it.title || it.name || 'Untitled'; } catch (e) { return 'Untitled'; } };
  const fieldsOf = (c) => { const d = K.rec && K.rec.defs[c]; return d ? d.fields.filter((f) => !f.calc) : []; };

  /* ---------- rules ---------- */
  const OPS = { is: (a, b) => String(a) === String(b), 'is not': (a, b) => String(a) !== String(b), contains: (a, b) => String(a).toLowerCase().includes(String(b).toLowerCase()), '>': (a, b) => parseFloat(a) > parseFloat(b), '<': (a, b) => parseFloat(a) < parseFloat(b), 'is empty': (a) => a === '' || a == null, 'is not empty': (a) => !(a === '' || a == null) };
  const getRules = () => gx.get('rules', []);
  const setRules = (r) => gx.set('rules', r);
  const log = gx.ls.get('flowlog', []);
  const note = (rule, msg) => { log.unshift({ t: Date.now(), rule: rule.name, msg }); log.length = Math.min(log.length, 40); gx.ls.set('flowlog', log); };
  let depth = 0, running = false;
  const matches = (rule, it) => !rule.field || (OPS[rule.op] || OPS.is)(it[rule.field], rule.value);
  const act = (rule, col, it) => {
    const a = rule.act || {};
    const fill = (s) => String(s || '').replace(/\{title\}/g, titleOf(col, it)).replace(/\{(\w+)\}/g, (m, k) => (it[k] != null ? it[k] : m));
    if (a.type === 'toast') { gx.toast(fill(a.text) || rule.name, { ms: 4000 }); note(rule, 'Showed a message for ' + titleOf(col, it)); }
    else if (a.type === 'set' && a.field) { K.db.update(col, it.id, { [a.field]: fill(a.value) }); note(rule, 'Set ' + a.field + ' on ' + titleOf(col, it)); }
    else if (a.type === 'create' && a.target) { const d = K.rec && K.rec.defs[a.target]; const base = d && d.fields[0] ? { [d.fields[0].k]: fill(a.text) } : { title: fill(a.text) }; K.db.create(d ? d.col : a.target, base); note(rule, 'Created ' + nameOf(a.target) + ': ' + fill(a.text)); }
  };
  const onChange = (ev, b, c) => {
    if (running || depth > 2) return;
    let col, kind, it;
    if (ev && typeof ev === 'object') { col = ev.col || ev.collection || ev.type; if (ev.silent || ev.type === 'status' || ev.type === 'settings' || ev.type === 'history' || ev.type === 'reload') return; kind = ev.kind || ev.action || ev.op || ev.event || ev.type; it = ev.item || ev.data || ev.value; if (!it && ev.id) { try { it = K.db.get(col, ev.id); } catch (e) { /* ignore */ } } }
    else { kind = ev; col = b; it = c; }
    if (!col || !it || typeof it !== 'object') return;
    kind = /creat|add|insert/i.test(kind || '') ? 'create' : /updat|change|edit/i.test(kind || '') ? 'update' : /remov|delet/i.test(kind || '') ? 'remove' : '';
    if (!kind) return;
    getRules().filter((r) => r.on !== false && r.col === col && r.when === kind).forEach((r) => {
      let ok = false; try { ok = matches(r, it); } catch (e) { /* ignore */ }
      if (!ok) return;
      depth++; running = r.act && r.act.type === 'set'; try { act(r, col, it); } catch (e) { note(r, 'Failed: ' + e.message); } finally { depth--; running = false; }
    });
  };
  let hooked = false;
  const hook = () => { if (hooked || !K.db.on) return; hooked = true; try { K.db.on(onChange); } catch (e) { hooked = false; } };
  hook();
  gx.flow = { rules: getRules, run: onChange, OPS };

  const RECIPES = [
    { name: 'Tell me when an invoice is over 1000', col: 'invoices', when: 'create', field: 'total', op: '>', value: '1000', act: { type: 'toast', text: 'Large invoice: {title}' } },
    { name: 'Add a follow-up task for each new contact', col: 'contacts', when: 'create', act: { type: 'create', target: 'tasks', text: 'Follow up with {title}' } },
    { name: 'Remind me when a bill is marked Overdue', col: 'bills', when: 'update', field: 'status', op: 'is', value: 'Overdue', act: { type: 'toast', text: '{title} is overdue' } },
    { name: 'Mark done items with a done date', col: 'tasks', when: 'update', field: 'status', op: 'is', value: 'Done', act: { type: 'set', field: 'doneOn', value: '' } }
  ];

  const ruleForm = (rule, done) => {
    const r = Object.assign({ id: 'r' + Date.now().toString(36), on: true, col: '', when: 'create', field: '', op: 'is', value: '', act: { type: 'toast', text: '' } }, rule || {});
    r.act = Object.assign({}, r.act);
    const apps = Object.keys(K.rec ? K.rec.defs : {});
    const body = U.h('<div class="gx-form"></div>');
    const draw = () => {
      const fs = r.col ? fieldsOf(r.col) : [];
      const sel = (id, opts, v) => '<select data-f="' + id + '">' + opts.map((o) => '<option value="' + esc(o[0]) + '"' + (o[0] === v ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
      const fo = [['', '(any)']].concat(fs.map((f) => [f.k, f.label || f.k]));
      body.innerHTML = '<label>Name<input data-f="name" value="' + esc(r.name || '') + '"></label>' +
        '<label>When a record in ' + sel('col', [['', 'choose an app']].concat(apps.map((a) => [a, nameOf(a)])), r.col) + ' is ' + sel('when', [['create', 'created'], ['update', 'changed']], r.when) + '</label>' +
        '<label>Only if ' + sel('field', fo, r.field) + ' ' + sel('op', Object.keys(OPS).map((o) => [o, o]), r.op) + ' <input data-f="value" value="' + esc(r.value || '') + '" placeholder="value"></label>' +
        '<label>Then ' + sel('atype', [['toast', 'show a message'], ['create', 'create a record'], ['set', 'set a field']], r.act.type) + '</label>' +
        (r.act.type === 'create' ? '<label>In ' + sel('atarget', apps.map((a) => [a, nameOf(a)]), r.act.target || apps[0]) + ' with name <input data-f="atext" value="' + esc(r.act.text || '') + '"></label>' : '') +
        (r.act.type === 'set' ? '<label>Set ' + sel('afield', fo.slice(1), r.act.field) + ' to <input data-f="avalue" value="' + esc(r.act.value || '') + '"></label>' : '') +
        (r.act.type === 'toast' ? '<label>Message <input data-f="atext" value="' + esc(r.act.text || '') + '"></label>' : '') +
        '<p class="gx-muted">Use {title} or any field name in braces, for example {total}.</p>';
      body.querySelectorAll('[data-f]').forEach((el) => {
        el.onchange = el.oninput = () => {
          const f = el.dataset.f, v = el.value;
          if (f === 'atype') { r.act = { type: v, text: '' }; draw(); return; }
          if (f === 'col') { r.col = v; r.field = ''; draw(); return; }
          if (f === 'atarget') r.act.target = v; else if (f === 'atext') r.act.text = v; else if (f === 'afield') r.act.field = v; else if (f === 'avalue') r.act.value = v; else r[f] = v;
        };
      });
    };
    draw();
    gx.dlg(rule ? 'Edit automation' : 'New automation', body, [{ label: 'Cancel' }, { label: 'Save', primary: true, run: () => { if (!r.col) { gx.toast('Choose an app first', { error: true }); return false; } r.name = r.name || 'Automation'; const all = getRules().filter((x) => x.id !== r.id); all.push(r); setRules(all); done && done(); } }], { wide: true });
  };

  gx.page('flow', 'Automations', 'bolt', (el) => {
    const draw = () => {
      const rules = getRules();
      el.innerHTML = '<h1>Automations</h1><p class="gx-muted">Rules run while GSD is open, when a record is created or changed.' + (hooked ? '' : ' <b>This build did not offer a change listener, so rules cannot run.</b>') + '</p><div class="gx-row"><button class="btn primary" data-new>New automation</button></div>' +
        (rules.length ? gx.table(['On', 'Name', 'Rule', ''], rules.map((r) => ['<input type="checkbox" data-on="' + r.id + '"' + (r.on !== false ? ' checked' : '') + '>', esc(r.name), esc('When ' + nameOf(r.col) + ' ' + (r.when === 'create' ? 'created' : 'changed') + (r.field ? ' and ' + r.field + ' ' + r.op + ' ' + (r.value || '') : '') + ' → ' + r.act.type), '<button class="btn sm" data-ed="' + r.id + '">Edit</button> <button class="btn sm" data-rm="' + r.id + '">Delete</button>'])) : '<div class="gx-card"><p>No automations yet. Start from a recipe below.</p></div>') +
        '<h2 style="margin-top:18px">Recipes</h2><div class="gx-grid">' + RECIPES.map((r, i) => '<div class="gx-card"><b>' + esc(r.name) + '</b><div class="gx-row"><button class="btn sm" data-rec="' + i + '">Add</button></div></div>').join('') + '</div>' +
        '<h2 style="margin-top:18px">Recent activity</h2>' + (log.length ? gx.table(['When', 'Rule', 'What happened'], log.slice(0, 15).map((l) => [esc(new Date(l.t).toLocaleTimeString()), esc(l.rule), esc(l.msg)])) : '<p class="gx-muted">Nothing has run yet.</p>');
      el.querySelector('[data-new]').onclick = () => ruleForm(null, draw);
      el.querySelectorAll('[data-ed]').forEach((b) => { b.onclick = () => ruleForm(getRules().find((r) => r.id === b.dataset.ed), draw); });
      el.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => { setRules(getRules().filter((r) => r.id !== b.dataset.rm)); draw(); }; });
      el.querySelectorAll('[data-on]').forEach((b) => { b.onchange = () => { setRules(getRules().map((r) => (r.id === b.dataset.on ? Object.assign({}, r, { on: b.checked }) : r))); }; });
      el.querySelectorAll('[data-rec]').forEach((b) => { b.onclick = () => { const r = Object.assign({ id: 'r' + Date.now().toString(36), on: true }, JSON.parse(JSON.stringify(RECIPES[+b.dataset.rec]))); if (K.rec && !K.rec.defs[r.col]) { gx.toast('That app is not in this build', { error: true }); return; } setRules(getRules().concat(r)); draw(); }; });
    };
    draw();
  });

  /* ---------- 15 insights overview ---------- */
  const pins = () => gx.get('pinInsights', []);
  const collect = () => {
    const out = [];
    Object.keys(K.rec ? K.rec.defs : {}).forEach((k) => {
      const d = K.rec.defs[k]; if (!d.insights) return;
      let list = []; try { list = K.db.all(d.col); } catch (e) { return; }
      if (!list.length) return;
      try { (d.insights(list, d.api) || []).forEach((ins, i) => out.push({ id: k + ':' + i, app: k, label: String(ins.label || ins[0] || ''), value: String(ins.value != null ? ins.value : ins[1] != null ? ins[1] : ''), tone: ins.tone })); } catch (e) { /* ignore */ }
    });
    return out.filter((x) => x.label);
  };
  const card = (x, pinned) => '<div class="gx-card gx-ins" data-id="' + esc(x.id) + '"><div class="gx-muted">' + esc(nameOf(x.app)) + '</div><div style="font-size:22px;font-weight:600">' + esc(x.value) + '</div><div>' + esc(x.label) + '</div><div class="gx-row"><a class="btn sm" href="' + K.landing.href(x.app) + '">Open</a><button class="btn sm" data-pin="' + esc(x.id) + '">' + (pinned ? 'Unpin' : 'Pin') + '</button></div></div>';
  const insightsHTML = (items, onlyPinned) => { const p = pins(); const list = onlyPinned ? items.filter((x) => p.includes(x.id)) : items; return list.length ? '<div class="gx-grid">' + list.map((x) => card(x, p.includes(x.id))).join('') + '</div>' : ''; };
  const wirePins = (el, redraw) => el.querySelectorAll('[data-pin]').forEach((b) => { b.onclick = (e) => { e.preventDefault(); const id = b.dataset.pin, p = pins(); gx.set('pinInsights', p.includes(id) ? p.filter((x) => x !== id) : p.concat(id)); redraw(); }; });
  gx.page('insights', 'Insights overview', 'chart', (el) => {
    const draw = () => {
      const items = collect(), p = pins();
      el.innerHTML = '<h1>Insights overview</h1><p class="gx-muted">The headline numbers from every app that has data. Pin the ones you want on your Home page.</p>' +
        (p.length ? '<h2>Pinned</h2>' + insightsHTML(items, true) : '') + '<h2>All</h2>' + (items.length ? insightsHTML(items, false) : '<p>Nothing to show yet. Add some records and the numbers appear here.</p>');
      wirePins(el, draw);
    };
    draw();
  });

  /* ---------- 16 quick capture ---------- */
  const capture = () => {
    const apps = Object.keys(K.rec ? K.rec.defs : {}).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
    const last = gx.ls.get('capApp', apps[0]);
    const body = U.h('<div class="gx-form"><label>Save to <select data-app>' + apps.map((a) => '<option value="' + esc(a) + '"' + (a === last ? ' selected' : '') + '>' + esc(nameOf(a)) + '</option>').join('') + '</select></label><label>Name <input data-t placeholder="What is it?" autofocus></label></div>');
    const save = () => {
      const a = body.querySelector('[data-app]').value, t = body.querySelector('[data-t]').value.trim(); if (!t) return false;
      const d = K.rec.defs[a], f0 = d.fields[0];
      try { K.db.create(d.col, { [f0 ? f0.k : 'title']: t }); gx.ls.set('capApp', a); gx.toast('Saved to ' + nameOf(a), { ms: 2000 }); } catch (e) { gx.toast('Could not save: ' + e.message, { error: true }); return false; }
    };
    const dlg = gx.dlg('Quick capture', body, [{ label: 'Cancel' }, { label: 'Save', primary: true, run: save }]);
    const inp = body.querySelector('[data-t]'); setTimeout(() => inp.focus(), 30);
    inp.onkeydown = (e) => { if (e.key === 'Enter') { if (save() !== false) dlg.close(); } };
  };
  document.addEventListener('keydown', (e) => { if (e.altKey && e.shiftKey && (e.key === 'N' || e.key === 'n')) { e.preventDefault(); capture(); } });
  gx.capture = capture;

  /* ---------- 17 Home: today strip, pinned insights, recent items ---------- */
  const recentItems = () => {
    const out = [];
    Object.keys(K.rec ? K.rec.defs : {}).forEach((k) => { const d = K.rec.defs[k]; try { K.db.all(d.col).forEach((it) => out.push({ app: k, it, t: it.updatedAt || it.createdAt || 0 })); } catch (e) { /* ignore */ } });
    return out.sort((a, b) => b.t - a.t).slice(0, 8);
  };
  const dueToday = () => {
    const today = U.today ? U.today() : gx.stamp(), out = [];
    Object.keys(K.rec ? K.rec.defs : {}).forEach((k) => { const d = K.rec.defs[k]; if (!d.date) return; try { K.db.all(d.col).forEach((it) => { const v = String(it[d.date] || '').slice(0, 10); if (v === today) out.push({ app: k, it }); }); } catch (e) { /* ignore */ } });
    return out.slice(0, 10);
  };
  const strip = (host) => {
    if (!host || host.querySelector('.gx-home')) return;
    const items = collect(), recent = recentItems(), due = dueToday();
    const el = U.h('<div class="gx-home gx-page"><div class="gx-row"><a class="btn sm" href="#/insights">Insights overview</a><a class="btn sm" href="#/flow">Automations</a><a class="btn sm" href="#/datahealth">Data health</a><button class="btn sm" data-cap>Quick capture (Alt+Shift+N)</button></div>' +
      (due.length ? '<h2>Today</h2><ul>' + due.map((x) => '<li><a href="' + K.landing.href(x.app) + '">' + esc(titleOf(K.rec.defs[x.app].col, x.it)) + '</a> <span class="gx-muted">' + esc(nameOf(x.app)) + '</span></li>').join('') + '</ul>' : '') +
      (pins().length ? '<h2>Pinned numbers</h2>' + insightsHTML(items, true) : '') +
      (recent.length ? '<h2>Recently changed</h2><ul>' + recent.map((x) => '<li><a href="' + K.landing.href(x.app) + '">' + esc(titleOf(K.rec.defs[x.app].col, x.it)) + '</a> <span class="gx-muted">' + esc(nameOf(x.app)) + '</span></li>').join('') + '</ul>' : '') + '</div>');
    el.querySelector('[data-cap]').onclick = capture;
    wirePins(el, () => { el.remove(); strip(host); });
    host.insertBefore(el, host.firstChild);
  };
  const L = K.apps.landing;
  if (L && L.render) {
    const lr = L.render;
    L.render = function (view, r) {
      const out = lr.apply(this, arguments);
      try { if (!r || !r.id) strip(view); } catch (e) { console.warn('flow home', e); }
      return out;
    };
  }

  [['Automations', 'bolt', () => gx.go('#/flow')], ['Insights overview', 'chart', () => gx.go('#/insights')], ['Quick capture', 'plus', capture], ['New automation', 'bolt', () => ruleForm(null, () => gx.go('#/flow'))]].forEach(([title, icon, run]) => gx.cmd({ title, icon, group: 'General', run }));
  K.flow = { rules: getRules, capture, collect, recipes: RECIPES, onChange };
})();

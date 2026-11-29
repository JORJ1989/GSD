/* Reusable UI building blocks: modal, forms, toasts, menus, item picker, links panel, list/detail layout. */
(function () {
  'use strict';
  const U = K.util;
  const esc = U.esc;
  const UI = (K.ui = {});
  const root = () => document.getElementById('overlay-root');

  /* ---------- Toasts ---------- */
  UI.toast = (msg, opts = {}) => {
    const box = document.getElementById('toasts');
    const t = U.h('<div class="toast' + (opts.error ? ' error' : '') + '"><span>' + esc(msg) + '</span></div>');
    if (opts.action) {
      const b = U.h('<button class="btn sm">' + esc(opts.action.label) + '</button>');
      b.onclick = () => { opts.action.run(); t.remove(); };
      t.appendChild(b);
    }
    box.appendChild(t);
    while (box.children.length > 4) box.firstElementChild.remove();
    const base = K.pref ? K.pref('toastDuration') * 1000 : 3200;
    const ms = opts.ms ? Math.round(opts.ms * base / 3200) : base;
    t.addEventListener('click', (e) => { if (!e.target.closest('button')) t.remove(); });
    setTimeout(() => t.classList.add('out'), ms);
    setTimeout(() => t.remove(), ms + 300);
  };

  /* ---------- Modal ---------- */
  const stack = [];
  UI.modal = ({ title, body, actions = [], wide, onOpen, cls }) =>
    new Promise((resolve) => {
      const prevFocus = document.activeElement;
      const m = U.h('<div class="modal-wrap" role="dialog" aria-modal="true"><div class="modal' + (wide ? ' wide' : '') + (cls ? ' ' + cls : '') + '"><div class="modal-head"><h2>' + esc(title || '') + '</h2><button class="icon-btn" data-x title="Close (Esc)">' + K.icon('close') + '</button></div><div class="modal-body"></div><div class="modal-foot"></div></div></div>');
      const bodyEl = m.querySelector('.modal-body');
      if (typeof body === 'string') bodyEl.innerHTML = body;
      else if (body) bodyEl.appendChild(body);
      const foot = m.querySelector('.modal-foot');
      if (!actions.length) foot.remove();
      const close = (v) => {
        const i = stack.indexOf(entry);
        if (i >= 0) stack.splice(i, 1);
        m.remove();
        if (prevFocus && prevFocus.focus) try { prevFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
        resolve(v);
      };
      const entry = { el: m, close };
      actions.forEach((a) => {
        const b = U.h('<button class="btn' + (a.primary ? ' primary' : '') + (a.danger ? ' danger' : '') + '">' + esc(a.label) + '</button>');
        b.onclick = async () => {
          if (a.onClick) { const r = await a.onClick(bodyEl, close); if (r === false) return; if (r !== undefined) return close(r); }
          close(a.value !== undefined ? a.value : a.label);
        };
        foot.appendChild(b);
      });
      m.querySelector('[data-x]').onclick = () => close(null);
      m.addEventListener('mousedown', (e) => { if (e.target === m) close(null); });
      m.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey && e.target.tagName !== 'TEXTAREA' && !e.target.isContentEditable && e.target.tagName !== 'BUTTON') {
          const p = actions.findIndex((a) => a.primary);
          if (p >= 0) { e.preventDefault(); foot.children[p].click(); }
        }
      });
      root().appendChild(m);
      stack.push(entry);
      K.hydrateIcons(m);
      if (onOpen) onOpen(bodyEl, close);
      const f = bodyEl.querySelector('[autofocus], input:not([type=hidden]):not([type=checkbox]), textarea, select');
      setTimeout(() => (f || foot.querySelector('.primary') || m.querySelector('[data-x]')).focus(), 10);
    });
  UI.closeTop = () => { const e = stack[stack.length - 1]; if (e) { e.close(null); return true; } return false; };
  UI.hasModal = () => stack.length > 0;

  UI.confirm = (msg, { title = 'Confirm', ok = 'OK', danger = false } = {}) =>
    UI.modal({ title, body: '<p>' + esc(msg) + '</p>', actions: [{ label: 'Cancel', value: false }, { label: ok, primary: true, danger, value: true }] }).then((v) => v === true);

  UI.prompt = (label, value = '', { title = '', ok = 'OK' } = {}) =>
    UI.modal({
      title: title || label,
      body: '<label class="field"><span>' + esc(label) + '</span><input class="inp" value="' + esc(value) + '"></label>',
      actions: [{ label: 'Cancel', value: null }, { label: ok, primary: true, onClick: (b) => b.querySelector('input').value }]
    }).then((v) => (v === null || v === undefined ? null : v));

  /* Declarative form: fields = [{name,label,type,value,options,placeholder,full,rows}] */
  UI.fieldHtml = (f) => {
    const v = f.value == null ? '' : f.value;
    const id = 'f_' + f.name;
    let inner;
    if (f.type === 'textarea') inner = '<textarea class="inp" name="' + f.name + '" id="' + id + '" rows="' + (f.rows || 4) + '" placeholder="' + esc(f.placeholder || '') + '">' + esc(v) + '</textarea>';
    else if (f.type === 'select') inner = '<select class="inp" name="' + f.name + '" id="' + id + '">' + f.options.map((o) => { const ov = typeof o === 'object' ? o.value : o; const ol = typeof o === 'object' ? o.label : o; return '<option value="' + esc(ov) + '"' + (String(ov) === String(v) ? ' selected' : '') + '>' + esc(ol) + '</option>'; }).join('') + '</select>';
    else if (f.type === 'checkbox') return '<label class="field check' + (f.full ? ' full' : '') + '"><input type="checkbox" name="' + f.name + '" id="' + id + '"' + (v ? ' checked' : '') + '><span>' + esc(f.label) + '</span></label>';
    else if (f.type === 'color') inner = '<div class="swatches" data-name="' + f.name + '">' + U.colorList.map((c) => '<button type="button" class="sw' + (c === v ? ' on' : '') + '" data-c="' + c + '" style="background:' + c + '" title="' + c + '"></button>').join('') + '<input type="hidden" name="' + f.name + '" value="' + esc(v || U.colorList[0]) + '"></div>';
    else inner = '<input class="inp" type="' + (f.type || 'text') + '" name="' + f.name + '" id="' + id + '" value="' + esc(v) + '" placeholder="' + esc(f.placeholder || '') + '"' + (f.required ? ' required' : '') + (f.step ? ' step="' + f.step + '"' : '') + '>';
    return '<label class="field' + (f.full || f.type === 'textarea' ? ' full' : '') + '" for="' + id + '"><span>' + esc(f.label) + '</span>' + inner + '</label>';
  };
  UI.bindSwatches = (root) => {
    U.$$('.swatches', root).forEach((s) => s.addEventListener('click', (e) => {
      const b = e.target.closest('.sw');
      if (!b) return;
      U.$$('.sw', s).forEach((x) => x.classList.toggle('on', x === b));
      s.querySelector('input').value = b.dataset.c;
      s.querySelector('input').dispatchEvent(new Event('change', { bubbles: true }));
    }));
  };
  UI.readForm = (root, fields) => {
    const out = {};
    fields.forEach((f) => {
      const el = root.querySelector('[name="' + f.name + '"]');
      if (!el) return;
      if (f.type === 'checkbox') out[f.name] = el.checked;
      else if (f.type === 'number') out[f.name] = el.value === '' ? null : +el.value;
      else if (f.type === 'tags') out[f.name] = UI.parseTags(el.value);
      else out[f.name] = el.value;
    });
    return out;
  };
  UI.parseTags = (s) => Array.from(new Set(String(s || '').split(/[,\s]+/).map((t) => t.replace(/^#/, '').trim().toLowerCase()).filter(Boolean)));
  UI.form = ({ title, fields, ok = 'Save', extra = [], validate }) => {
    const body = U.h('<form class="form-grid" onsubmit="return false">' + fields.map((f) => UI.fieldHtml(f.type === 'tags' ? Object.assign({}, f, { type: 'text', value: (f.value || []).join(', '), placeholder: f.placeholder || 'comma separated' }) : f)).join('') + '</form>');
    UI.bindSwatches(body);
    return UI.modal({
      title, body,
      actions: extra.concat([{ label: 'Cancel', value: null }, {
        label: ok, primary: true,
        onClick: (b) => {
          const v = UI.readForm(b, fields);
          if (validate) { const err = validate(v); if (err) { UI.toast(err, { error: true }); return false; } }
          return v;
        }
      }])
    });
  };

  /* ---------- Dropdown menu ---------- */
  UI.menu = (anchor, items) => {
    UI.closeMenu();
    const m = U.h('<div class="menu" role="menu"></div>');
    items.filter(Boolean).forEach((it) => {
      if (it === '-') return m.appendChild(U.h('<div class="menu-sep"></div>'));
      const b = U.h('<button class="menu-item' + (it.danger ? ' danger' : '') + '" role="menuitem">' + (it.icon ? K.icon(it.icon) : '<span class="i"></span>') + '<span>' + esc(it.label) + '</span>' + (it.kbd ? '<kbd>' + esc(it.kbd) + '</kbd>' : '') + '</button>');
      b.onclick = (e) => { e.stopPropagation(); UI.closeMenu(); it.run(); };
      m.appendChild(b);
    });
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect();
    const mw = m.offsetWidth, mh = m.offsetHeight;
    let x = r.right - mw, y = r.bottom + 2;
    if (x < 4) x = Math.min(r.left, window.innerWidth - mw - 4);
    if (y + mh > window.innerHeight - 4) y = Math.max(4, r.top - mh - 2);
    m.style.left = Math.max(4, x) + 'px';
    m.style.top = y + 'px';
    UI._menu = m;
    const first = m.querySelector('button');
    if (first) first.focus();
    m.addEventListener('keydown', (e) => {
      const bs = U.$$('button', m);
      const i = bs.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
      if (e.key === 'Escape') { e.stopPropagation(); UI.closeMenu(); anchor.focus(); }
    });
    setTimeout(() => document.addEventListener('mousedown', UI._menuAway = (e) => { if (!m.contains(e.target)) UI.closeMenu(); }), 0);
  };
  UI.closeMenu = () => {
    if (UI._menu) { UI._menu.remove(); UI._menu = null; document.removeEventListener('mousedown', UI._menuAway); return true; }
    return false;
  };

  /* ---------- Item references ---------- */
  UI.refLabel = (ref) => {
    const p = K.db.parseRef(ref);
    const t = K.types[p.col];
    const it = K.db.get(p.col, p.id);
    if (!t || !it) return null;
    return { title: t.title(it) || 'Untitled', icon: t.icon, label: t.label, col: p.col, id: p.id };
  };
  UI.chip = (ref, removable) => {
    const l = UI.refLabel(ref);
    if (!l) return '';
    return '<span class="chip" data-ref="' + esc(ref) + '"><a href="' + K.types[l.col].href(l.id) + '">' + K.icon(l.icon) + '<span>' + esc(l.title) + '</span></a>' + (removable ? '<button class="chip-x" data-unlink="' + esc(ref) + '" title="Remove link">' + K.icon('close') + '</button>' : '') + '</span>';
  };

  /* Search every item across collections */
  UI.searchAll = (q, limit = 50, cols) => {
    const res = [];
    Object.keys(K.types).forEach((col) => {
      if (cols && !cols.includes(col)) return;
      const t = K.types[col];
      K.db.all(col).forEach((it) => {
        const title = t.title(it) || '';
        const fz = K.pref('searchFuzzy') ? U.fuzzy : (a, b) => (String(b).toLowerCase().includes(String(a).toLowerCase().trim()) ? 1 : 0);
        const ts = fz(q, title) * 3;
        const text = t.text && K.pref('searchBodies') ? t.text(it) : '';
        const bs = ts ? 0 : fz(q, title + ' ' + (it.tags || []).join(' ') + ' ' + text);
        const s = ts + bs;
        if (s > 0) res.push({ col, id: it.id, item: it, score: s + (it.updated || 0) / 1e14, title, text });
      });
    });
    res.sort((a, b) => b.score - a.score);
    return res.slice(0, limit);
  };

  /* Picker modal for any item (used for linking and moving) */
  UI.pickItem = ({ title = 'Link item', exclude = [], cols } = {}) =>
    UI.modal({
      title,
      body: '<input class="inp" placeholder="Search items" data-q><div class="pick-list" data-list></div>',
      onOpen: (b, close) => {
        const q = b.querySelector('[data-q]'), list = b.querySelector('[data-list]');
        let sel = 0, rows = [];
        const draw = () => {
          rows = (q.value ? UI.searchAll(q.value, 40, cols) : Object.keys(K.types).filter((c) => !cols || cols.includes(c)).flatMap((c) => K.db.all(c).map((it) => ({ col: c, id: it.id, item: it, updated: it.updated }))).sort((a, b) => b.updated - a.updated).slice(0, 40))
            .filter((r) => !exclude.includes(r.col + ':' + r.id));
          sel = Math.min(sel, Math.max(0, rows.length - 1));
          list.innerHTML = rows.length ? rows.map((r, i) => '<button class="pick-row' + (i === sel ? ' on' : '') + '" data-i="' + i + '">' + K.icon(K.types[r.col].icon) + '<span>' + esc(K.types[r.col].title(r.item) || 'Untitled') + '</span><em>' + esc(K.types[r.col].label) + '</em></button>').join('') : '<div class="empty sm">No items</div>';
        };
        q.addEventListener('input', () => { sel = 0; draw(); });
        q.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(rows.length - 1, sel + 1); draw(); }
          if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
          if (e.key === 'Enter' && rows[sel]) { e.preventDefault(); e.stopPropagation(); close(rows[sel].col + ':' + rows[sel].id); }
        });
        list.addEventListener('click', (e) => { const r = e.target.closest('[data-i]'); if (r) close(rows[+r.dataset.i].col + ':' + rows[+r.dataset.i].id); });
        draw();
      }
    });

  /* Links panel: explicit links + implicit relations + wiki-mentions */
  UI.linksPanel = (col, id) => {
    const ref = col + ':' + id;
    const el = U.h('<section class="links-panel"><div class="lp-head"><h4>' + K.icon('link') + ' Linked</h4><button class="btn sm" data-add>' + K.icon('plus') + 'Link</button></div><div class="lp-body"></div></section>');
    const draw = () => {
      const refs = K.db.linksOf(ref);
      const implicit = K.relations ? K.relations(col, id) : [];
      const body = el.querySelector('.lp-body');
      el.querySelector('.lp-head h4').innerHTML = K.icon('link') + ' Linked' + (refs.length + implicit.length ? ' <span class="badge">' + (refs.length + implicit.length) + '</span>' : '');
      body.innerHTML = (refs.length ? '<div class="chips">' + refs.map((r) => UI.chip(r, true)).join('') + '</div>' : '') +
        (implicit.length ? '<div class="lp-sub">Related</div><div class="chips">' + implicit.map((r) => UI.chip(r)).join('') + '</div>' : '') +
        (!refs.length && !implicit.length ? '<div class="muted sm">No links</div>' : '');
    };
    if (window.innerWidth < 900 && !UI._lpOpen) el.classList.add('collapsed');
    el.querySelector('.lp-head h4').addEventListener('click', () => { el.classList.toggle('collapsed'); UI._lpOpen = !el.classList.contains('collapsed'); });
    el.querySelector('[data-add]').onclick = async () => {
      const r = await UI.pickItem({ exclude: [ref].concat(K.db.linksOf(ref)) });
      if (r) { K.db.link(ref, r); draw(); }
    };
    el.addEventListener('click', (e) => {
      const x = e.target.closest('[data-unlink]');
      if (x) { e.preventDefault(); K.db.unlink(ref, x.dataset.unlink); draw(); }
    });
    draw();
    return el;
  };

  /* Folder picker */
  UI.pickFolder = async (title = 'Move to folder', current) => {
    const folders = K.db.all('folders');
    const path = (f) => { const p = []; let x = f; let n = 0; while (x && n++ < 50) { p.unshift(x.title || 'Untitled'); x = x.folderId ? K.db.get('folders', x.folderId) : null; } return p.join(' / '); };
    const opts = [{ value: '', label: 'Root (no folder)' }].concat(folders.map((f) => ({ value: f.id, label: path(f) })).sort((a, b) => a.label.localeCompare(b.label)));
    const v = await UI.form({ title, ok: 'Move', fields: [{ name: 'folder', label: 'Folder', type: 'select', options: opts, value: current || '' }] });
    return v ? v.folder || null : undefined;
  };

  /* ---------- List / detail layout ---------- */
  /* cfg: {app, col, id, view, items(): [], row(item): html, detail(el,item,ctx), empty, listTools(el), filter: true, sortLabel} */
  UI.listDetail = (view, cfg) => {
    const el = U.h('<div class="split' + (cfg.id ? ' has-detail' : '') + '"><aside class="split-list"><div class="list-tools"><input class="inp sm" type="search" placeholder="Filter" data-filter value="' + esc(UI._filters[cfg.app] || '') + '"><div class="list-extra"></div></div><div class="list-body" role="listbox"></div></aside><section class="split-detail"></section></div>');
    view.appendChild(el);
    const listBody = el.querySelector('.list-body');
    const filter = el.querySelector('[data-filter]');
    const ctx = {
      el,
      refreshList() {
        const q = filter.value;
        UI._filters[cfg.app] = q;
        let items = cfg.items();
        if (q) items = items.filter((it) => U.fuzzy(q, (K.types[cfg.col].title(it) || '') + ' ' + (it.tags || []).join(' ') + ' ' + (K.types[cfg.col].text ? K.types[cfg.col].text(it) : '') + (cfg.extraText ? ' ' + cfg.extraText(it) : '')));
        listBody.innerHTML = items.length ? items.map((it) => '<a class="list-row' + (it.id === cfg.id ? ' on' : '') + '" href="' + K.types[cfg.col].href(it.id) + '" data-id="' + it.id + '">' + cfg.row(it) + '</a>').join('') : '<div class="empty sm">' + esc(q ? 'No matches' : cfg.empty || 'Nothing here yet') + '</div>';
      }
    };
    filter.addEventListener('input', ctx.refreshList);
    if (cfg.listTools) cfg.listTools(el.querySelector('.list-extra'), ctx);
    ctx.refreshList();
    const det = el.querySelector('.split-detail');
    const item = cfg.id ? K.db.get(cfg.col, cfg.id) : null;
    if (item) {
      const back = U.h('<a class="back-link" href="#/' + cfg.app + '">' + K.icon('left') + '<span>All</span></a>');
      det.appendChild(back);
      cfg.detail(det, item, ctx);
      const on = listBody.querySelector('.on');
      if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
    } else {
      det.innerHTML = '<div class="empty big">' + K.icon(K.types[cfg.col].icon, 'xl') + '<p>' + esc(cfg.id ? 'Item not found' : cfg.placeholder || 'Select an item') + '</p><button class="btn primary" data-new>' + K.icon('plus') + 'New ' + esc(K.types[cfg.col].label.toLowerCase()) + '</button></div>';
      det.querySelector('[data-new]').onclick = () => K.shell.newItem();
    }
    return ctx;
  };
  UI._filters = {};

  /* Standard item header actions (pin, folder, duplicate, export, delete) */
  UI.itemMenu = (col, item, extra = []) => [
    { label: item.pinned ? 'Unpin' : 'Pin to sidebar', icon: 'pin', run: () => K.db.update(col, item.id, { pinned: !item.pinned }, { label: 'Pin' }) },
    { label: 'Move to folder', icon: 'folder', run: async () => { const f = await UI.pickFolder('Move to folder', item.folderId); if (f !== undefined) K.db.update(col, item.id, { folderId: f }, { label: 'Move' }); } },
    { label: 'Duplicate', icon: 'copy', run: () => { const c = K.db.duplicate(col, item.id); if (c) location.hash = K.types[col].href(c.id); } },
    ...extra,
    '-',
    { label: 'Delete', icon: 'trash', danger: true, run: () => UI.deleteItem(col, item) }
  ];
  UI.deleteItem = async (col, item) => {
    const t = K.types[col];
    if (K.pref('confirmDelete') && !(await UI.confirm('Delete "' + (t.title(item) || 'Untitled') + '"?', { title: 'Delete ' + t.label.toLowerCase(), ok: 'Delete', danger: true }))) return;
    K.db.remove(col, item.id);
    if (col === 'files') K.db.delBlob(item.id).catch(() => {});
    UI.toast(t.label + ' deleted', { action: { label: 'Undo', run: () => K.shell.undo() } });
    const open = col === 'sheets' && K.shell.route.app === 'sheets' ? K.shell.route.id : null; // a tab of a deleted spreadsheet
    if (location.hash.includes(item.id) || (open && !K.db.get(col, open))) location.hash = '#/' + t.app;
  };

  UI.tagsHtml = (tags) => (tags || []).map((t) => '<span class="tag">#' + esc(t) + '</span>').join('');
  UI.tagInput = (value, onChange) => {
    const i = U.h('<input class="inp tag-inp" placeholder="#tags" value="' + esc((value || []).map((t) => '#' + t).join(' ')) + '" title="Tags (space or comma separated)">');
    i.addEventListener('change', () => onChange(UI.parseTags(i.value)));
    return i;
  };
})();

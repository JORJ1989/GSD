/* Files: virtual folder tree that organizes uploaded files and every other item (docs, sheets, notes...). */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc;

  K.type('folders', { label: 'Folder', icon: 'folder', app: 'files', title: (f) => f.title, href: (id) => '#/files/' + id });
  K.type('files', { label: 'File', icon: 'file', app: 'files', title: (f) => f.title, text: (f) => f.mime || '', href: (id) => '#/files/' + (K.db.get('files', id) ? K.db.get('files', id).folderId || '' : '') + '?open=' + id });

  const st = { sort: null, dir: 1, q: '', layout: 'list', sel: new Set(), type: '', starred: false, recent: false, everywhere: false };
  const TYPES = { image: (m) => /^image\//.test(m), pdf: (m) => m === 'application/pdf', audio: (m) => /^audio\//.test(m), video: (m) => /^video\//.test(m), text: (m, n) => /^text\/|json|xml|csv|markdown/.test(m) || /^(txt|md|csv|json)$/i.test(extOf(n)), other: (m, n) => !['image', 'pdf', 'audio', 'video', 'text'].some((k) => TYPES[k](m, n)) };
  const folderSize = (id) => { const ids = new Set([id].concat(Array.from(descendants(id)))); return K.db.all('files').filter((f) => ids.has(f.folderId)).reduce((a, f) => a + (f.size || 0), 0); };
  const removeEmptyFolders = () => { const used = new Set(); ORGANIZABLE.forEach((c) => K.db.all(c).forEach((x) => x.folderId && used.add(x.folderId))); const empty = K.db.all('folders').filter((f) => !used.has(f.id)); if (!empty.length) return UI.toast('No empty folders'); K.db.batch('Remove empty folders', () => empty.forEach((f) => K.db.remove('folders', f.id))); UI.toast('Removed ' + empty.length + ' empty folder' + (empty.length === 1 ? '' : 's'), { action: { label: 'Undo', run: K.shell.undo } }); };
  const ORGANIZABLE = ['folders', 'docs', 'sheets', 'decks', 'notes', 'projects', 'files', 'contacts', 'bookmarks', 'tasks', 'events'];
  const fileIcon = (mime) => (/^image\//.test(mime) ? 'image' : 'file');
  const extOf = (n) => (/\.([a-z0-9]{1,6})$/i.exec(n) || [])[1] || '';

  const descendants = (id) => { const out = new Set(); const walk = (p) => K.db.all('folders').forEach((f) => { if (f.folderId === p && !out.has(f.id)) { out.add(f.id); walk(f.id); } }); walk(id); return out; };

  const newFolder = async (parent) => {
    const name = await UI.prompt('Folder name', 'New folder', { title: 'New folder', ok: 'Create' });
    if (name === null) return;
    K.db.create('folders', { title: name.trim() || 'New folder', folderId: parent || null }, { label: 'New folder' });
  };
  /* "report.pdf" -> "report (2).pdf" when the folder already holds that name */
  const uniqueName = (name, folderId, taken) => {
    const used = new Set(K.db.all('files').filter((f) => (f.folderId || null) === (folderId || null)).map((f) => f.title.toLowerCase()));
    (taken || []).forEach((n) => used.add(n.toLowerCase()));
    if (!used.has(name.toLowerCase())) return name;
    const dot = name.lastIndexOf('.'), base = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : '';
    const m = /^(.*) \((\d+)\)$/.exec(base), root = m ? m[1] : base;
    for (let i = m ? +m[2] + 1 : 2; i < 10000; i++) { const c = root + ' (' + i + ')' + ext; if (!used.has(c.toLowerCase())) return c; }
    return name;
  };
  const upload = async (files, folderId) => {
    if (!files.length) return;
    let ok = 0; const tooBig = [], failed = [], names = [];
    const maxB = K.pref('filesMaxUploadMB') * 1048576;
    let i = 0;
    for (const f of files) {
      i++; if (files.length > 3) UI.toast('Uploading ' + i + ' of ' + files.length + '…', { ms: 1200 });
      if (f.size > maxB) { tooBig.push(f.name); continue; }
      const id = U.uid();
      try {
        await K.db.putBlob(id, f);
        const nm = uniqueName(f.name, folderId, names); names.push(nm);
        K.db.create('files', { id, title: nm, size: f.size, mime: f.type || 'application/octet-stream', folderId: folderId || null, lastModified: f.lastModified || Date.now() }, { label: 'Upload file' });
        ok++;
      } catch (e) {
        console.error(e); failed.push(f.name + ' (' + (e.message || 'storage full') + ')');
      }
    }
    if (tooBig.length) UI.toast(tooBig.length === 1 ? tooBig[0] + ' is larger than ' + K.pref('filesMaxUploadMB') + ' MB (see Preferences)' : tooBig.length + ' files are larger than ' + K.pref('filesMaxUploadMB') + ' MB and were skipped', { error: true, ms: 5000 });
    if (failed.length) UI.toast('Could not store ' + failed.slice(0, 2).join(', ') + (failed.length > 2 ? ' and ' + (failed.length - 2) + ' more' : ''), { error: true, ms: 5000 });
    if (ok) UI.toast('Uploaded ' + ok + ' file' + (ok > 1 ? 's' : ''));
  };
  const download = async (f) => {
    const b = await K.db.getBlob(f.id);
    if (!b) return UI.toast('File content is missing from storage', { error: true });
    U.download(f.title, b);
  };
  const preview = async (f) => {
    const b = await K.db.getBlob(f.id);
    if (!b) return UI.toast('File content is missing from storage', { error: true });
    const url = URL.createObjectURL(b);
    let body;
    const m = f.mime || '';
    if (/^image\//.test(m)) body = '<img src="' + url + '" alt="">';
    else if (/^video\//.test(m)) body = '<video src="' + url + '" controls style="width:100%"></video>';
    else if (/^audio\//.test(m)) body = '<audio src="' + url + '" controls style="width:100%"></audio>';
    else if (m === 'application/pdf') body = '<iframe src="' + url + '" title="PDF preview"></iframe>';
    else if (/^text\/|json|xml|javascript|csv|markdown/.test(m) || /^(txt|md|csv|json|js|css|html|xml|log|ini|yml|yaml)$/i.test(extOf(f.title))) {
      const t = await b.slice(0, 512 * 1024).text();
      body = '<pre>' + esc(t) + (b.size > 512 * 1024 ? '\n… (truncated)' : '') + '</pre>';
    } else body = '<div class="empty">' + K.icon('file', 'xl') + '<p>No preview for this file type</p></div>';
    await UI.modal({
      title: f.title, wide: true,
      body: '<div class="preview-box">' + body + '</div><p class="muted sm" style="margin-top:10px">' + esc(m) + ' · ' + U.fmtBytes(f.size || b.size) + ' · added ' + U.ago(f.created) + '</p>',
      actions: [
        /^text\/(plain|markdown)|^text\/html/.test(m) || /^(txt|md|html?)$/i.test(extOf(f.title)) ? { label: 'Open as document', onClick: async () => { const t = await b.text(); const html = /html?$/i.test(extOf(f.title)) ? U.sanitizeHtml(t) : /md$/i.test(extOf(f.title)) ? U.sanitizeHtml(K.md.toHtml(t)) : t.split(/\r?\n/).map((l) => '<p>' + (esc(l) || '<br>') + '</p>').join(''); const d = K.db.create('docs', { title: f.title.replace(/\.[^.]+$/, ''), html, text: U.stripHtml(html), folderId: f.folderId }, { label: 'Convert file' }); K.db.link('files:' + f.id, 'docs:' + d.id); location.hash = '#/docs/' + d.id; return 'x'; } } : null,
        /csv$/i.test(extOf(f.title)) ? { label: 'Open as spreadsheet', onClick: async () => { const rows = U.csvParse(await b.text()); const cells = {}; rows.forEach((r, i) => r.forEach((v, j) => { if (v !== '') cells[K.formula.addr(i, j)] = v; })); const s = K.db.create('sheets', { title: f.title.replace(/\.[^.]+$/, ''), cells, fmt: {}, colW: {}, rows: Math.max(100, rows.length + 20), cols: Math.max(26, Math.max(0, ...rows.map((r) => r.length)) + 2), folderId: f.folderId }, { label: 'Convert file' }); K.db.link('files:' + f.id, 'sheets:' + s.id); location.hash = '#/sheets/' + s.id; return 'x'; } } : null,
        { label: 'Download', onClick: () => { download(f); return false; } },
        { label: 'Close', primary: true }
      ].filter(Boolean)
    });
    URL.revokeObjectURL(url);
  };

  const copyFile = async (f) => {
    const b = await K.db.getBlob(f.id);
    if (!b) return UI.toast('File content is missing from storage', { error: true });
    const id = U.uid();
    await K.db.putBlob(id, b);
    const dot = f.title.lastIndexOf('.');
    const name = uniqueName(dot > 0 ? f.title.slice(0, dot).replace(/ \(copy\)$/, '') + ' (copy)' + f.title.slice(dot) : f.title.replace(/ \(copy\)$/, '') + ' (copy)', f.folderId);
    K.db.create('files', { id, title: name, size: f.size, mime: f.mime, folderId: f.folderId || null, lastModified: Date.now() }, { label: 'Copy file' });
  };
  const storageReport = () => {
    const by = {};
    K.db.all('files').forEach((f) => { const k = (f.mime || '').split('/')[0] || 'other'; const e = by[k] || (by[k] = { n: 0, b: 0 }); e.n++; e.b += f.size || 0; });
    const total = Object.values(by).reduce((a, e) => a + e.b, 0) || 1;
    const big = K.db.all('files').sort((a, b) => (b.size || 0) - (a.size || 0)).slice(0, 8);
    UI.modal({ title: 'Storage by type', body: (Object.keys(by).length ? Object.keys(by).sort((a, b) => by[b].b - by[a].b).map((k) => '<div style="margin-bottom:8px"><div style="display:flex;justify-content:space-between"><b>' + esc(k) + '</b><span class="muted sm">' + by[k].n + ' files · ' + U.fmtBytes(by[k].b) + '</span></div><div class="progress"><i style="width:' + (by[k].b / total * 100).toFixed(1) + '%"></i></div></div>').join('') + '<div class="lp-sub">Largest files</div><div class="row-list">' + big.map((f) => '<div class="r"><span class="t">' + esc(f.title) + '</span><em>' + U.fmtBytes(f.size || 0) + '</em></div>').join('') + '</div>' : '<p class="muted">No uploaded files.</p>') });
  };

  const rowsIn = (folderId) => {
    const rows = [];
    const wide = st.recent || st.starred || (st.everywhere && st.q);
    ORGANIZABLE.forEach((col) => K.db.all(col).forEach((it) => { if (wide || (it.folderId || null) === (folderId || null)) rows.push({ col, it }); }));
    for (let i = rows.length - 1; i >= 0; i--) { const { col, it } = rows[i]; const drop = (st.recent && !(col === 'files' && (it.created || 0) > Date.now() - 7 * 864e5)) || (st.starred && !it.starred) || (st.type && !(col === 'files' && TYPES[st.type](it.mime || '', it.title || ''))) || (wide && !st.recent && !st.starred && !DOCLIKE.includes(col)); if (drop) rows.splice(i, 1); }
    const kind = (r) => (r.col === 'folders' ? 0 : 1);
    const val = (r) => st.sort === 'name' ? (K.types[r.col].title(r.it) || '').toLowerCase() : st.sort === 'type' ? K.types[r.col].label + extOf(r.it.title) : st.sort === 'size' ? (r.it.size || 0) : r.it.updated;
    const q = st.q.toLowerCase();
    if (q) return rows.filter((r) => (K.types[r.col].title(r.it) || '').toLowerCase().includes(q)).sort((a, b) => kind(a) - kind(b) || (val(a) < val(b) ? -st.dir : val(a) > val(b) ? st.dir : 0));
    rows.sort((a, b) => kind(a) - kind(b) || (val(a) < val(b) ? -st.dir : val(a) > val(b) ? st.dir : 0));
    return rows;
  };
  const DOCLIKE = ['folders', 'files', 'docs', 'sheets', 'decks', 'notes'];
  const showAllItems = () => K.db.settings.filesShowAll === true;

  K.register({
    onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
      if (e.key === '/') { const q = U.$('.view-files [data-fq]'); if (q) { e.preventDefault(); q.focus(); } }
      else if (e.key === 'Delete' && st.sel.size) { const b = U.$('.view-files [data-bdel]'); if (b) { e.preventDefault(); b.click(); } }
      else if (e.key === 'Escape' && st.sel.size) { const b = U.$('.view-files [data-bclear]'); if (b) b.click(); }
    },
    key: 'files', title: 'Files', noun: 'Folder', icon: 'files',
    create: () => newFolder(K.shell.route.app === 'files' ? K.shell.route.id : null),
    render(view, r) {
      if (!st.sort) st.sort = K.pref('filesSort');
      const cur = r.id && K.db.get('folders', r.id) ? r.id : null;
      const folders = K.db.all('folders');
      const tree = (parent, depth) => folders.filter((f) => (f.folderId || null) === parent).sort((a, b) => a.title.localeCompare(b.title)).map((f) => '<a href="#/files/' + f.id + '" class="' + (f.id === cur ? 'on' : '') + '" data-drop="' + f.id + '" style="padding-left:' + (10 + depth * 14) + 'px">' + '<span style="color:' + esc(f.color || 'inherit') + ';display:inline-flex">' + K.icon('folder') + '</span><span>' + esc(f.title) + '</span></a>' + tree(f.id, depth + 1)).join('');
      const crumbs = [];
      let x = cur ? K.db.get('folders', cur) : null, guard = 0;
      while (x && guard++ < 50) { crumbs.unshift(x); x = x.folderId ? K.db.get('folders', x.folderId) : null; }
      const totalBytes = K.db.all('files').reduce((s, f) => s + (f.size || 0), 0);
      const el = U.h(`<div class="files">
        <nav class="ftree"><a href="#/files" class="${!cur ? 'on' : ''}" data-drop="">${K.icon('files')}<span>All files (root)</span></a>${tree(null, 1)}</nav>
        <div class="fmain">
          <div class="toolbar">
            <div class="crumbs"><a href="#/files" data-drop="">Root</a>${crumbs.map((c) => ' / <a href="#/files/' + c.id + '" data-drop="' + c.id + '">' + esc(c.title) + '</a>').join('')}</div>
            <input class="inp sm" type="search" data-fq placeholder="Filter" value="${esc(st.q)}" style="width:130px" aria-label="Filter this folder">
            <label class="muted sm" title="Search every folder, not only this one" style="display:inline-flex;gap:4px;align-items:center"><input type="checkbox" data-everywhere${st.everywhere ? ' checked' : ''}>All folders</label>
            <select class="inp sm" data-ftype style="width:auto" title="File type"><option value="">All types</option>${[['image', 'Images'], ['pdf', 'PDFs'], ['text', 'Text & data'], ['audio', 'Audio'], ['video', 'Video'], ['other', 'Other']].map(([v, l]) => '<option value="' + v + '"' + (st.type === v ? ' selected' : '') + '>' + l + '</option>').join('')}</select>
            <button class="icon-btn${st.starred ? ' on' : ''}" data-starred title="Starred items">${K.icon('star')}</button>
            <button class="icon-btn${st.recent ? ' on' : ''}" data-recent title="Uploaded in the last 7 days (all folders)">${K.icon('clock')}</button>
            <span class="grow"></span>
            <div class="seg sm"><button data-lay="list" class="${st.layout === 'list' ? 'on' : ''}" title="List">${K.icon('list')}</button><button data-lay="grid" class="${st.layout === 'grid' ? 'on' : ''}" title="Grid">${K.icon('grid')}</button></div>
            <span class="muted sm hide-m">${cur ? 'This folder ' + U.fmtBytes(folderSize(cur)) + ' · ' : ''}${K.db.count('files')} files · ${U.fmtBytes(totalBytes)}</span>
            <button class="btn sm" data-nf>${K.icon('folder')}New folder</button>
            <button class="btn sm primary" data-up>${K.icon('upload')}Upload</button>
            <button class="icon-btn" data-more title="More">${K.icon('more')}</button>
          </div>
          <div class="fbulk" hidden><span data-bn></span><button class="btn sm" data-bdl>${K.icon('download')}Download</button><button class="btn sm" data-bstar>${K.icon('star')}Star</button><button class="btn sm" data-bmove>${K.icon('folder')}Move</button><button class="btn sm danger" data-bdel>${K.icon('trash')}Delete</button><button class="btn sm" data-bclear>Clear</button></div>
          <div class="fgrid" style="position:relative"><div class="dropzone">Drop files to upload</div><div class="ficons" hidden></div><table class="ftable"><thead><tr>
            <th style="width:28px"><input type="checkbox" data-selall aria-label="Select all"></th><th data-s="name">Name${st.sort === 'name' ? (st.dir > 0 ? ' ↑' : ' ↓') : ''}</th><th data-s="type" class="hide-m">Kind${st.sort === 'type' ? (st.dir > 0 ? ' ↑' : ' ↓') : ''}</th><th data-s="size" class="hide-m">Size${st.sort === 'size' ? (st.dir > 0 ? ' ↑' : ' ↓') : ''}</th><th data-s="updated">Modified${st.sort === 'updated' ? (st.dir > 0 ? ' ↑' : ' ↓') : ''}</th><th style="width:40px"></th>
          </tr></thead><tbody data-rows></tbody></table></div>
        </div>
      </div>`);
      view.appendChild(el);
      const tbody = el.querySelector('[data-rows]');
      const rows = rowsIn(cur).filter((r2) => showAllItems() || cur || DOCLIKE.includes(r2.col));
      tbody.innerHTML = rows.length ? rows.map(({ col, it }) => {
        const t = K.types[col];
        const isF = col === 'folders';
        const count = isF ? ORGANIZABLE.reduce((s, c) => s + K.db.all(c).filter((y) => y.folderId === it.id).length, 0) : 0;
        return '<tr draggable="true" data-ref="' + col + ':' + it.id + '"' + (st.sel.has(col + ':' + it.id) ? ' class="picked"' : '') + '><td><input type="checkbox" data-pick' + (st.sel.has(col + ':' + it.id) ? ' checked' : '') + ' aria-label="Select"></td><td><a class="fn" href="' + (col === 'files' ? '#' : t.href(it.id)) + '" data-open>' + (isF ? K.icon('folder', 'folder') : K.icon(col === 'files' ? fileIcon(it.mime) : t.icon)) + '<span>' + (it.starred ? '<span style="color:var(--warn)">★</span> ' : '') + esc(t.title(it) || 'Untitled') + (it.desc ? '<small class="muted" style="display:block;font-size:11px">' + esc(it.desc) + '</small>' : '') + (st.recent || st.starred || (st.everywhere && st.q) ? '<small class="muted" style="display:block;font-size:11px">in ' + esc((K.db.get('folders', it.folderId) || { title: 'Root' }).title) + '</small>' : '') + '</span></a></td><td class="m hide-m">' + esc(col === 'files' ? (extOf(it.title).toUpperCase() || 'File') : t.label) + '</td><td class="m hide-m">' + (col === 'files' ? U.fmtBytes(it.size || 0) : isF ? count + ' item' + (count === 1 ? '' : 's') : '—') + '</td><td class="m">' + U.ago(it.updated) + '</td><td><button class="icon-btn sm" data-rmore title="Actions">' + K.icon('more') + '</button></td></tr>';
      }).join('') : '<tr><td colspan="6"><div class="empty">' + K.icon('folder', 'xl') + '<p>This folder is empty. Drop files here, upload, or move items in from their menu.</p></div></td></tr>';

      // grid view with image thumbnails
      const icons = el.querySelector('.ficons');
      const urls = [];
      if (st.layout === 'grid') {
        el.querySelector('.ftable').hidden = true;
        icons.hidden = false;
        icons.innerHTML = rows.length ? rows.map(({ col, it }) => '<a class="ficon" draggable="true" data-ref="' + col + ':' + it.id + '" href="' + (col === 'files' ? '#' : K.types[col].href(it.id)) + '" data-open><span class="fth">' + K.icon(col === 'folders' ? 'folder' : col === 'files' ? fileIcon(it.mime) : K.types[col].icon) + '</span><span class="fnm">' + esc(K.types[col].title(it) || 'Untitled') + '</span></a>').join('') : '<div class="empty">' + K.icon('folder', 'xl') + '<p>Empty</p></div>';
        rows.filter((x) => x.col === 'files' && /^image\//.test(x.it.mime || '')).forEach(async ({ it }) => { const b = await K.db.getBlob(it.id); if (!b) return; const u = URL.createObjectURL(b); urls.push(u); const box = icons.querySelector('[data-ref="files:' + it.id + '"] .fth'); if (box) box.innerHTML = '<img src="' + u + '" alt="">'; });
        icons.addEventListener('click', (e) => { const a = e.target.closest('[data-ref^="files:"]'); if (a) { e.preventDefault(); preview(K.db.get('files', a.dataset.ref.slice(6))); } });
      }
      // multi-select
      const bulk = el.querySelector('.fbulk');
      const drawBulk = () => { bulk.hidden = !st.sel.size; el.querySelector('[data-bn]').textContent = st.sel.size + ' selected'; };
      Array.from(st.sel).forEach((ref) => { if (!K.db.resolve(ref)) st.sel.delete(ref); });
      drawBulk();
      tbody.addEventListener('change', (e) => { const c = e.target.closest('[data-pick]'); if (!c) return; const ref = c.closest('tr').dataset.ref; if (c.checked) st.sel.add(ref); else st.sel.delete(ref); c.closest('tr').classList.toggle('picked', c.checked); drawBulk(); });
      el.querySelector('[data-selall]').addEventListener('change', (e) => { rows.forEach(({ col, it }) => { if (e.target.checked) st.sel.add(col + ':' + it.id); else st.sel.delete(col + ':' + it.id); }); K.shell.render(); });
      el.querySelector('[data-bclear]').onclick = () => { st.sel.clear(); K.shell.render(); };
      el.querySelector('[data-bdl]').onclick = async () => { const fs = Array.from(st.sel).filter((r2) => r2.startsWith('files:')).map((r2) => K.db.get('files', r2.slice(6))).filter(Boolean); if (!fs.length) return UI.toast('Select files (not folders or documents) to download'); for (const f of fs) { await download(f); await new Promise((res) => setTimeout(res, 250)); } };
      el.querySelector('[data-bstar]').onclick = () => { const refs = Array.from(st.sel); const on = !refs.every((r2) => (K.db.resolve(r2) || {}).starred); K.db.batch('Star items', () => refs.forEach((r2) => { const p2 = K.db.parseRef(r2); K.db.update(p2.col, p2.id, { starred: on }); })); };
      el.querySelector('[data-ftype]').onchange = (e) => { st.type = e.target.value; K.shell.render(); };
      el.querySelector('[data-everywhere]').onchange = (e) => { st.everywhere = e.target.checked; K.shell.render(); };
      el.querySelector('[data-starred]').onclick = () => { st.starred = !st.starred; st.recent = false; K.shell.render(); };
      el.querySelector('[data-recent]').onclick = () => { st.recent = !st.recent; st.starred = false; K.shell.render(); };
      const onPaste = (e) => { if (!document.body.contains(el)) return document.removeEventListener('paste', onPaste); if (e.target.closest && e.target.closest('input,textarea,[contenteditable]')) return; const fs = Array.from((e.clipboardData && e.clipboardData.files) || []); if (!fs.length) return; e.preventDefault(); upload(fs.map((f, i) => (f.name && f.name !== 'image.png' ? f : new File([f], 'Pasted ' + U.today() + ' ' + (i + 1) + '.' + ((f.type.split('/')[1] || 'bin').replace('jpeg', 'jpg')), { type: f.type }))), cur); };
      document.addEventListener('paste', onPaste);
      el.querySelector('[data-bmove]').onclick = async () => { const f = await UI.pickFolder('Move ' + st.sel.size + ' items', cur); if (f === undefined) return; K.db.batch('Move items', () => Array.from(st.sel).forEach((ref) => moveTo(ref, f))); st.sel.clear(); K.shell.render(); };
      el.querySelector('[data-bdel]').onclick = async () => {
        const n = st.sel.size;
        if (K.pref('confirmDelete') && !(await UI.confirm('Delete ' + n + ' selected items? Folders keep their contents.', { ok: 'Delete', danger: true }))) return;
        const refs = Array.from(st.sel);
        K.db.batch('Delete items', () => refs.forEach((ref) => { const p = K.db.parseRef(ref); if (K.db.get(p.col, p.id)) K.db.remove(p.col, p.id); }));
        st.sel.clear();
        UI.toast('Deleted ' + n + ' items', { action: { label: 'Undo', run: K.shell.undo } });
        K.shell.render();
      };
      el.querySelector('[data-fq]').addEventListener('input', U.debounce((e) => { st.q = e.target.value; K.shell.render(); setTimeout(() => { const q = U.$('.view-files [data-fq]'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 0); }, 250));
      el.querySelector('.seg').addEventListener('click', (e) => { const b = e.target.closest('[data-lay]'); if (b) { st.layout = b.dataset.lay; K.shell.render(); } });
      el.querySelector('[data-nf]').onclick = () => newFolder(cur);
      el.querySelector('[data-up]').onclick = async () => upload(await U.pickFiles('', true), cur);
      el.querySelector('[data-more]').onclick = (e) => UI.menu(e.currentTarget, [
        { label: showAllItems() ? 'Root: show only files and documents' : 'Root: show every unfiled item', icon: 'filter', run: () => { K.db.setSetting('filesShowAll', !showAllItems()); K.shell.render(); } },
        { label: 'Storage by type', icon: 'chart', run: storageReport },
        { label: 'Export listing as CSV', icon: 'download', run: () => U.download('files.csv', '\ufeff' + U.csvStringify([['Name', 'Kind', 'Size (bytes)', 'Added']].concat(rows.map(({ col, it }) => [K.types[col].title(it), K.types[col].label, it.size || '', it.created ? U.ymd(new Date(it.created)) : '']))), 'text/csv') },
        { label: 'Remove empty folders', icon: 'trash', run: removeEmptyFolders },
        cur ? { label: 'Folder colour…', icon: 'palette', run: async () => { const v = await UI.form({ title: 'Folder colour', ok: 'Save', fields: [{ name: 'c', label: 'Colour', type: 'color', value: K.db.get('folders', cur).color || U.colorList[0] }] }); if (v) K.db.update('folders', cur, { color: v.c }, { label: 'Folder colour' }); } } : null,
        { label: 'Export listing as Excel (.xlsx)', icon: 'download', run: () => K.exp.tableExport('Files', [['Name', 'Kind', 'Size', 'Modified']].concat(rows.map(({ col, it }) => [K.types[col].title(it) || 'Untitled', col === 'files' ? (extOf(it.title).toUpperCase() || 'File') : K.types[col].label, col === 'files' ? U.fmtBytes(it.size || 0) : '', new Date(it.updated).toLocaleString()])), 'xlsx') },
        cur ? { label: 'Rename folder', icon: 'edit', run: () => rename('folders', K.db.get('folders', cur)) } : null,
        cur ? { label: 'Delete folder (keep contents)', icon: 'trash', danger: true, run: () => UI.deleteItem('folders', K.db.get('folders', cur)) } : null
      ]);
      el.querySelector('thead').addEventListener('click', (e) => { const th = e.target.closest('[data-s]'); if (!th) return; if (st.sort === th.dataset.s) st.dir *= -1; else { st.sort = th.dataset.s; st.dir = 1; } K.shell.render(); });
      const rename = async (col, it) => { const n = await UI.prompt('Name', it.title, { title: 'Rename', ok: 'Rename' }); if (n !== null && n.trim()) K.db.update(col, it.id, { title: n.trim() }, { label: 'Rename' }); };
      const moveTo = (ref, target) => {
        const p = K.db.parseRef(ref);
        if (p.col === 'folders' && (p.id === target || descendants(p.id).has(target))) return UI.toast('Cannot move a folder into itself', { error: true });
        K.db.update(p.col, p.id, { folderId: target || null }, { label: 'Move' });
      };
      tbody.addEventListener('click', (e) => {
        const tr = e.target.closest('tr[data-ref]'); if (!tr) return;
        const p = K.db.parseRef(tr.dataset.ref);
        const it = K.db.get(p.col, p.id);
        if (e.target.closest('[data-open]') && p.col === 'files') { e.preventDefault(); preview(it); return; }
        const m = e.target.closest('[data-rmore]');
        if (!m) return;
        UI.menu(m, [
          { label: 'Open', icon: 'external', run: () => (p.col === 'files' ? preview(it) : (location.hash = K.types[p.col].href(p.id))) },
          p.col === 'files' ? { label: 'Download', icon: 'download', run: () => download(it) } : null,
          p.col === 'files' ? { label: 'Make a copy', icon: 'copy', run: () => copyFile(it) } : null,
          { label: 'Copy name', icon: 'copy', run: () => K.copyText(K.types[p.col].title(it) || '') },
          { label: it.starred ? 'Unstar' : 'Star', icon: 'star', run: () => K.db.update(p.col, p.id, { starred: !it.starred }, { label: 'Star' }) },
          p.col === 'files' || p.col === 'folders' ? { label: it.desc ? 'Edit description…' : 'Add description…', icon: 'edit', run: async () => { const d = await UI.prompt('Description', it.desc || '', { title: 'Description', ok: 'Save' }); if (d !== null) K.db.update(p.col, p.id, { desc: d.trim() }, { label: 'Description' }); } } : null,
          p.col === 'folders' ? { label: 'Folder colour…', icon: 'palette', run: async () => { const v = await UI.form({ title: 'Folder colour', ok: 'Save', fields: [{ name: 'c', label: 'Colour', type: 'color', value: it.color || U.colorList[0] }] }); if (v) K.db.update('folders', it.id, { color: v.c }, { label: 'Folder colour' }); } } : null,
          p.col === 'files' || p.col === 'folders' ? { label: 'Rename', icon: 'edit', run: () => rename(p.col, it) } : null,
          { label: 'Move to…', icon: 'folder', run: async () => { const f = await UI.pickFolder('Move to folder', it.folderId); if (f !== undefined) moveTo(tr.dataset.ref, f); } },
          { label: it.pinned ? 'Unpin' : 'Pin to sidebar', icon: 'pin', run: () => K.db.update(p.col, p.id, { pinned: !it.pinned }, { label: 'Pin' }) },
          p.col !== 'folders' ? { label: 'Remove from folder', icon: 'up', run: () => K.db.update(p.col, p.id, { folderId: null }, { label: 'Move' }) } : null,
          p.col === 'files' ? { label: 'Linked items…', icon: 'link', run: () => UI.modal({ title: it.title, body: UI.linksPanel('files', it.id) }) } : null,
          '-',
          { label: p.col === 'folders' ? 'Delete folder (keep contents)' : 'Delete', icon: 'trash', danger: true, run: () => UI.deleteItem(p.col, it) }
        ]);
      });
      // drag & drop: move items onto folders, upload external files
      let dragRef = null;
      el.addEventListener('dragstart', (e) => { const tr = e.target.closest('tr[data-ref]'); if (tr) { dragRef = tr.dataset.ref; e.dataTransfer.setData('text/plain', dragRef); e.dataTransfer.effectAllowed = 'move'; } });
      el.addEventListener('dragend', () => { dragRef = null; });
      const fmain = el.querySelector('.fmain');
      el.addEventListener('dragover', (e) => {
        const ext = Array.from(e.dataTransfer.types || []).includes('Files');
        const tgt = e.target.closest('[data-drop], tr[data-ref^="folders:"]');
        if (ext) { e.preventDefault(); fmain.classList.add('drag'); }
        else if (dragRef && tgt) e.preventDefault();
      });
      el.addEventListener('dragleave', (e) => { if (!fmain.contains(e.relatedTarget)) fmain.classList.remove('drag'); });
      el.addEventListener('drop', (e) => {
        fmain.classList.remove('drag');
        const tgt = e.target.closest('[data-drop], tr[data-ref^="folders:"]');
        const target = tgt ? (tgt.dataset.drop !== undefined ? tgt.dataset.drop : K.db.parseRef(tgt.dataset.ref).id) : cur;
        if (e.dataTransfer.files && e.dataTransfer.files.length) { e.preventDefault(); upload(Array.from(e.dataTransfer.files), target || null); return; }
        if (dragRef && tgt) { e.preventDefault(); if (dragRef !== 'folders:' + target) moveTo(dragRef, target); }
      });
      const open = r.q.get('open');
      if (open && K.db.get('files', open)) { history.replaceState(null, '', '#/files' + (cur ? '/' + cur : '')); setTimeout(() => preview(K.db.get('files', open)), 0); }
      return () => { document.removeEventListener('paste', onPaste); urls.forEach((u) => URL.revokeObjectURL(u)); };
    }
  });
  K.apps.files.upload = upload;
  K.apps.files.uniqueName = uniqueName;
})();

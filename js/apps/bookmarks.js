/* Bookmarks: saved links with tags, favorites, visit counts, browser HTML import/export. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc;

  K.type('bookmarks', { label: 'Bookmark', icon: 'bookmarks', app: 'bookmarks', title: (b) => b.title, text: (b) => (b.url || '') + ' ' + (b.description || ''), href: (id) => '#/bookmarks/' + id });

  const st = { tag: '', sort: null, q: '', layout: 'grid' };
  const tableRows = () => [['Title', 'URL', 'Description', 'Tags', 'Favorite', 'Visits', 'Added']].concat(K.db.all('bookmarks').sort((a, b) => (a.title || '').localeCompare(b.title || '')).map((b) => [b.title || '', b.url || '', b.description || '', (b.tags || []).join(', '), b.favorite ? 'yes' : '', b.visits || 0, U.ymd(new Date(b.created))]));
  const dedupe = () => {
    const seen = {}, dup = [];
    K.db.all('bookmarks').sort((a, b) => a.created - b.created).forEach((b) => { const k = (b.url || '').replace(/\/+$/, '').replace(/^https?:\/\/(www\.)?/i, '').toLowerCase(); if (seen[k]) dup.push(b); else seen[k] = b; });
    if (!dup.length) return UI.toast('No duplicate URLs');
    K.db.batch('Remove duplicate bookmarks', () => dup.forEach((b) => K.db.remove('bookmarks', b.id)));
    UI.toast('Removed ' + dup.length + ' duplicate' + (dup.length === 1 ? '' : 's'), { action: { label: 'Undo', run: K.shell.undo } });
  };
  const SIX_MONTHS = 182 * 864e5;
  const special = { __fav: (b) => b.favorite, __later: (b) => b.readLater, __stale: (b) => (b.lastVisit || b.created || 0) < Date.now() - SIX_MONTHS, __untagged: (b) => !(b.tags || []).length };
  const mdList = (list) => list.map((b) => '- [' + String(b.title).replace(/[[\]]/g, '') + '](' + b.url + ')' + (b.description ? ' — ' + b.description : '')).join('\n');
  const renameTag = async () => {
    const tags = Array.from(new Set(K.db.all('bookmarks').flatMap((b) => b.tags || []))).sort();
    if (!tags.length) return UI.toast('No tags yet');
    const v = await UI.form({ title: 'Rename or merge a tag', ok: 'Rename', fields: [{ name: 'from', label: 'Tag', type: 'select', options: tags }, { name: 'to', label: 'New name (an existing tag merges)' }] });
    if (!v || !v.to.trim()) return; const to = UI.parseTags(v.to)[0]; if (!to) return;
    const hit = K.db.all('bookmarks').filter((b) => (b.tags || []).includes(v.from));
    K.db.batch('Rename tag', () => hit.forEach((b) => K.db.update('bookmarks', b.id, { tags: Array.from(new Set(b.tags.map((t) => (t === v.from ? to : t)))) })));
    if (st.tag === v.from) st.tag = to; UI.toast('Renamed on ' + hit.length + ' bookmarks');
  };
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
  const normUrl = (u) => { u = String(u || '').trim(); if (!u) return ''; if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u; return u; };
  const colorFor = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return U.colorList[h % U.colorList.length]; };
  const fields = (b) => [
    { name: 'url', label: 'URL', value: b.url, full: true, required: true, placeholder: 'https://' },
    { name: 'title', label: 'Title', value: b.title, full: true, placeholder: 'Defaults to the site name' },
    { name: 'description', label: 'Description', type: 'textarea', rows: 2, value: b.description },
    { name: 'tags', label: 'Tags', type: 'tags', value: b.tags, full: true },
    { name: 'favorite', label: 'Favorite', type: 'checkbox', value: b.favorite },
    { name: 'readLater', label: 'Read later', type: 'checkbox', value: b.readLater }
  ];
  const validate = (v) => { const u = normUrl(v.url); if (!u) return 'URL is required'; if (!/^(https?|ftp|file|mailto):/i.test(u)) return 'Only http, https, ftp, file and mailto links are allowed'; try { new URL(u); } catch (e) { return 'That does not look like a valid URL'; } return null; };
  const stripTrack = (u) => { try { const x = new URL(u); let ch = false; Array.from(x.searchParams.keys()).forEach((k) => { if (/^(utm_[a-z]+|fbclid|gclid|mc_eid|igshid|ref_src)$/i.test(k)) { x.searchParams.delete(k); ch = true; } }); return ch ? x.toString() : u; } catch (e) { return u; } };
  const urlKey = (u) => String(u || '').replace(/#.*$/, '').replace(/\/+$/, '').replace(/^https?:\/\/(www\.)?/i, '').toLowerCase();
  const known = (u) => { const k = urlKey(u); return K.db.all('bookmarks').some((b) => urlKey(b.url) === k); };
  K.bookmarkTools = { stripTrack, urlKey, normUrl };
  const clean = (v) => { v.url = stripTrack(normUrl(v.url)); if (!v.title.trim()) v.title = host(v.url); return v; };

  const create = async (prefill = {}) => {
    const v = await UI.form({ title: 'New bookmark', fields: fields(prefill), validate, ok: 'Save' });
    if (!v) return;
    const c = clean(v);
    if (known(c.url) && !(await UI.confirm('This URL is already bookmarked. Save another copy?'))) return;
    K.db.create('bookmarks', Object.assign(c, { visits: 0, lastVisit: 0 }), { label: 'New bookmark' });
  };
  const edit = async (b) => {
    const v = await UI.form({ title: 'Edit bookmark', fields: fields(b), validate, extra: [{ label: 'Delete', danger: true, onClick: (x, close) => { close(null); UI.deleteItem('bookmarks', b); return false; } }] });
    if (v) K.db.update('bookmarks', b.id, clean(v), { label: 'Edit bookmark' });
  };
  const open = async (b) => {
    if (K.pref('externalLinkConfirm') && !(await UI.confirm('Open ' + b.url + ' in a new tab?', { title: 'Open link', ok: 'Open' }))) return;
    K.db.update('bookmarks', b.id, { visits: (b.visits || 0) + 1, lastVisit: Date.now() }, { silent: true, touch: false, label: 'Visit' }); window.open(b.url, '_blank', 'noopener,noreferrer');
  };

  const exportHtml = () => {
    const list = K.db.all('bookmarks');
    const h = '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n' +
      list.map((b) => '    <DT><A HREF="' + esc(b.url) + '" ADD_DATE="' + Math.floor(b.created / 1000) + '"' + ((b.tags || []).length ? ' TAGS="' + esc(b.tags.join(',')) + '"' : '') + '>' + esc(b.title) + '</A>' + (b.description ? '\n    <DD>' + esc(b.description) : '')).join('\n') + '\n</DL><p>\n';
    U.download('bookmarks.html', h, 'text/html');
  };
  const importHtml = async () => {
    const [f] = await U.pickFiles('.html,.htm,text/html');
    if (!f) return;
    const doc = new DOMParser().parseFromString(await U.readFile(f), 'text/html');
    const existing = new Set(K.db.all('bookmarks').map((b) => urlKey(b.url)));
    let n = 0;
    K.db.batch('Import bookmarks', () => doc.querySelectorAll('a[href]').forEach((a) => {
      const url = a.getAttribute('href');
      if (!/^(https?|ftp):/i.test(url) || existing.has(urlKey(url))) return;
      existing.add(urlKey(url));
      // folder names become tags
      const tags = UI.parseTags(a.getAttribute('tags') || '');
      let dl = a.closest('dl');
      while (dl) { const h = dl.previousElementSibling; if (h && /^H3$/i.test(h.tagName)) tags.push(h.textContent.trim().toLowerCase().replace(/\s+/g, '-')); dl = dl.parentElement && dl.parentElement.closest('dl'); }
      const dd = a.parentElement && a.parentElement.nextElementSibling;
      K.db.create('bookmarks', { url, title: a.textContent.trim() || host(url), description: dd && /^DD$/i.test(dd.tagName) ? dd.textContent.trim() : '', tags: Array.from(new Set(tags)).filter((t) => t && !/^(bookmarks|bookmarks-bar|bookmarks-toolbar|other-bookmarks)$/.test(t)), favorite: false, visits: 0 });
      n++;
    }));
    UI.toast('Imported ' + n + ' bookmarks');
  };

  K.register({
    key: 'bookmarks', title: 'Bookmarks', noun: 'Bookmark', icon: 'bookmarks', create: () => create(),
    render(view, r) {
      if (r.id) { const b = K.db.get('bookmarks', r.id); history.replaceState(null, '', '#/bookmarks'); if (b) setTimeout(() => edit(b), 0); }
      const all = K.db.all('bookmarks');
      const tags = Array.from(new Set(all.flatMap((b) => b.tags || []))).sort();
      if (st.tag && st.tag !== '__fav' && !tags.includes(st.tag)) st.tag = '';
      if (!st.sort) st.sort = { recent: 'recent', title: 'az', visits: 'visited' }[K.pref('bmSort')] || 'recent';
      const el = U.h(`<div>
        <div class="toolbar">
          <input class="inp sm" type="search" data-q placeholder="Filter bookmarks" value="${esc(st.q)}" style="max-width:280px">
          <select class="inp sm" data-sort aria-label="Sort bookmarks" style="width:auto"><option value="recent">Recently added</option><option value="visited">Most visited</option><option value="last">Last opened</option><option value="az">A–Z</option><option value="domain">By site</option></select>
          <input class="inp sm" data-paste placeholder="Paste a URL and press Enter" style="max-width:240px" aria-label="Quick add URL">
          <span class="grow"></span>
          <span class="muted sm" data-count></span>
          <div class="seg sm"><button data-lay="grid" class="${st.layout === 'grid' ? 'on' : ''}" title="Cards">${K.icon('grid')}</button><button data-lay="list" class="${st.layout === 'list' ? 'on' : ''}" title="Compact list">${K.icon('list')}</button></div>
          <button class="btn primary sm" data-add>${K.icon('plus')}Add</button>
          <button class="icon-btn" data-more title="More">${K.icon('more')}</button>
        </div>
        ${tags.length ? '<div class="tagbar"><button data-tag="" class="' + (!st.tag ? 'on' : '') + '">All</button><button data-tag="__fav" class="' + (st.tag === '__fav' ? 'on' : '') + '">★ Favorites</button><button data-tag="__later" class="' + (st.tag === '__later' ? 'on' : '') + '">📖 Read later (' + all.filter((b) => b.readLater).length + ')</button><button data-tag="__stale" class="' + (st.tag === '__stale' ? 'on' : '') + '" title="Not opened in six months">Unused</button><button data-tag="__untagged" class="' + (st.tag === '__untagged' ? 'on' : '') + '">Untagged</button>' + tags.map((t) => '<button data-tag="' + esc(t) + '" class="' + (st.tag === t ? 'on' : '') + '">#' + esc(t) + '</button>').join('') + '</div>' : ''}
        <div class="bm-grid${st.layout === 'list' ? ' compact' : ''}" data-grid></div>
      </div>`);
      view.appendChild(el);
      el.querySelector('[data-sort]').value = st.sort;
      const grid = el.querySelector('[data-grid]');
      const draw = () => {
        let list = K.db.all('bookmarks').filter((b) => (!st.tag || (special[st.tag] ? special[st.tag](b) : (b.tags || []).includes(st.tag))) && (!st.q || U.fuzzy(st.q, b.title + ' ' + b.url + ' ' + (b.description || '') + ' ' + (b.tags || []).join(' '))));
        const s = { recent: (a, b) => b.created - a.created, visited: (a, b) => (b.visits || 0) - (a.visits || 0), last: (a, b) => (b.lastVisit || 0) - (a.lastVisit || 0), az: (a, b) => (a.title || '').localeCompare(b.title || ''), domain: (a, b) => host(a.url).localeCompare(host(b.url)) || (a.title || '').localeCompare(b.title || '') }[st.sort];
        list.sort((a, b) => (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || s(a, b));
        el.querySelector('[data-count]').textContent = list.length + ' of ' + K.db.count('bookmarks');
        st.shown = list;
        grid.innerHTML = list.length ? list.map((b) => '<div class="bm" data-id="' + b.id + '"><span class="fav" style="background:' + colorFor(host(b.url)) + '">' + esc((host(b.url)[0] || '?').toUpperCase()) + '</span><div class="bmt"><a class="t" href="' + esc(b.url) + '" target="_blank" rel="noopener noreferrer" data-open>' + (b.favorite ? '★ ' : '') + esc(b.title) + '</a><div class="u">' + (b.readLater ? '<span class="badge">📖 later</span> ' : '') + '<button class="link-btn" data-host="' + esc(host(b.url)) + '" title="Show only this site">' + esc(host(b.url)) + '</button>' + (b.visits ? ' · ' + b.visits + ' visit' + (b.visits > 1 ? 's' : '') : '') + '</div>' + (b.description && K.pref('bmDescriptions') ? '<div class="d">' + esc(b.description) + '</div>' : '') + '<div style="margin-top:4px">' + (b.tags || []).map((t) => '<button class="tag" data-tag="' + esc(t) + '">#' + esc(t) + '</button>').join('') + '</div></div><div class="acts"><button class="icon-btn sm" data-edit title="Edit">' + K.icon('edit') + '</button><button class="icon-btn sm" data-bmore title="More">' + K.icon('more') + '</button></div></div>').join('') : '<div class="empty" style="grid-column:1/-1">' + K.icon('bookmarks', 'xl') + '<p>' + (K.db.count('bookmarks') ? 'No matches' : 'No bookmarks yet') + '</p></div>';
      };
      draw();
      el.querySelector('[data-q]').addEventListener('input', (e) => { st.q = e.target.value; draw(); });
      el.querySelector('[data-q]').addEventListener('keydown', (e) => { if (e.key === 'Enter' && st.shown && st.shown[0]) { e.preventDefault(); open(st.shown[0]); } });
      el.querySelector('[data-sort]').onchange = (e) => { st.sort = e.target.value; draw(); };
      el.querySelector('[data-add]').onclick = () => create();
      const pst = el.querySelector('[data-paste]');
      const quickAdd = (raw) => {
        const lines = String(raw).split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
        let added = 0, dup = 0, bad = 0;
        K.db.batch('Add bookmarks', () => lines.forEach((line) => {
          const tags = []; let rest = line.replace(/\s#([\w-]+)/g, (_, g) => { tags.push(g.toLowerCase()); return ''; });
          const m = rest.match(/^(\S+)\s*(.*)$/); if (!m) return;
          const v = { url: m[1], title: m[2].trim(), description: '', tags: tags.concat(st.tag && st.tag !== '__fav' && !st.tag.startsWith('__') ? [st.tag] : []), favorite: st.tag === '__fav' };
          if (!/^[a-z][a-z0-9+.-]*:/i.test(v.url) && !/^[^\s/]+\.[a-z]{2,}(?:[/:?#]|$)|^localhost(?::|\/|$)/i.test(v.url)) { bad++; return; }
          if (validate(v)) { bad++; return; }
          const c = clean(v);
          if (known(c.url)) { dup++; return; }
          K.db.create('bookmarks', Object.assign(c, { visits: 0, lastVisit: 0 }), { label: 'New bookmark' }); added++;
        }));
        UI.toast((added ? 'Saved ' + added + ' bookmark' + (added === 1 ? '' : 's') : 'Nothing saved') + (dup ? ' · ' + dup + ' already saved' : '') + (bad ? ' · ' + bad + ' not a valid link' : ''), { error: !added && !!bad });
        return added;
      };
      K.bookmarkTools.quickAdd = quickAdd;
      pst.addEventListener('keydown', (e) => { if (e.key === 'Enter' && pst.value.trim()) { if (quickAdd(pst.value)) pst.value = ''; } });
      pst.addEventListener('paste', (e) => { const t = (e.clipboardData || window.clipboardData || { getData: () => '' }).getData('text'); if (/\n/.test(t.trim())) { e.preventDefault(); quickAdd(t); } });
      el.addEventListener('click', (e) => {
        const t = e.target.closest('[data-tag]');
        if (t) { e.preventDefault(); e.stopPropagation(); st.tag = t.dataset.tag; K.shell.render(); return; }
        const hb = e.target.closest('[data-host]');
        if (hb) { e.preventDefault(); e.stopPropagation(); st.q = hb.dataset.host; el.querySelector('[data-q]').value = st.q; draw(); return; }
        const ly = e.target.closest('[data-lay]');
        if (ly) { st.layout = ly.dataset.lay; K.shell.render(); return; }
        if (e.target.closest('[data-more]')) return UI.menu(e.target.closest('[data-more]'), [{ label: 'Import browser bookmarks (.html)', icon: 'upload', run: importHtml }, { label: 'Export bookmarks (.html)', icon: 'download', run: exportHtml },
          { label: 'Export as Excel (.xlsx)', icon: 'download', run: () => K.exp.tableExport('Bookmarks', tableRows(), 'xlsx') },
          { label: 'Export as PDF', icon: 'download', run: () => K.exp.tableExport('Bookmarks', tableRows(), 'pdf') },
          '-',
          { label: 'Export as CSV', icon: 'download', run: () => U.download('bookmarks.csv', '\ufeff' + U.csvStringify(tableRows()), 'text/csv') },
          { label: 'Mark all Read later as read', icon: 'check', run: () => { const l = K.db.all('bookmarks').filter((b) => b.readLater); if (!l.length) return UI.toast('Read later is empty'); K.db.batch('Clear read later', () => l.forEach((b) => K.db.update('bookmarks', b.id, { readLater: false, readAt: Date.now() }))); UI.toast(l.length + ' marked as read', { action: { label: 'Undo', run: K.shell.undo } }); } },
          { label: 'Remove duplicate URLs', icon: 'trash', run: dedupe },
          { label: 'Rename or merge a tag…', icon: 'tag', run: renameTag },
          { label: 'Copy shown as Markdown links', icon: 'copy', run: () => K.copyText(mdList(st.shown || [])) },
          { label: 'Download shown as Markdown (.md)', icon: 'download', run: () => U.download('bookmarks.md', '# Bookmarks\n\n' + mdList(st.shown || []) + '\n', 'text/markdown') },
          { label: 'Surprise me from Read later', icon: 'shuffle', run: () => { const l = K.db.all('bookmarks').filter((b) => b.readLater); if (!l.length) return UI.toast('Read later is empty'); open(l[Math.floor(Math.random() * l.length)]); } },
          { label: 'Open all shown (' + U.$$('.bm[data-id]', el).length + ')', icon: 'external', run: async () => { const ids = U.$$('.bm[data-id]', el).map((x) => x.dataset.id); if (ids.length > 5 && !(await UI.confirm('Open ' + ids.length + ' tabs?', { ok: 'Open' }))) return; ids.forEach((id) => { const b = K.db.get('bookmarks', id); window.open(b.url, '_blank', 'noopener,noreferrer'); K.db.update('bookmarks', id, { visits: (b.visits || 0) + 1, lastVisit: Date.now() }, { silent: true, touch: false }); }); } }]);
        const card = e.target.closest('.bm[data-id]');
        if (!card) return;
        const b = K.db.get('bookmarks', card.dataset.id);
        if (e.target.closest('[data-open]')) { e.preventDefault(); open(b); return; }
        if (e.target.closest('[data-edit]')) return edit(b);
        const m = e.target.closest('[data-bmore]');
        if (m) UI.menu(m, UI.itemMenu('bookmarks', b, [
          { label: b.favorite ? 'Remove favorite' : 'Mark favorite', icon: 'star', run: () => K.db.update('bookmarks', b.id, { favorite: !b.favorite }, { label: 'Favorite' }) },
          { label: b.readLater ? 'Mark as read' : 'Read later', icon: 'book', run: () => K.db.update('bookmarks', b.id, { readLater: !b.readLater, readAt: b.readLater ? Date.now() : null }, { label: 'Read later' }) },
          { label: 'Copy as Markdown link', icon: 'copy', run: () => K.copyText(mdList([b])) },
          { label: 'Copy URL', icon: 'copy', run: () => navigator.clipboard && navigator.clipboard.writeText(b.url).then(() => UI.toast('Copied'), () => {}) },
          { label: 'Linked items…', icon: 'link', run: () => UI.modal({ title: b.title, body: UI.linksPanel('bookmarks', b.id) }) }
        ]));
      });
    },
    onKey(e) { if (e.key === '/' && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) { const q = U.$('.view-bookmarks [data-q]'); if (q) { e.preventDefault(); q.focus(); } } },
    commands: [{ title: 'Import browser bookmarks', icon: 'upload', run: importHtml }, { title: 'Export bookmarks', icon: 'download', run: exportHtml },
      { title: 'Export bookmarks as Excel (.xlsx)', icon: 'download', run: () => K.exp.tableExport('Bookmarks', tableRows(), 'xlsx') },
      { title: 'Export bookmarks as PDF', icon: 'download', run: () => K.exp.tableExport('Bookmarks', tableRows(), 'pdf') },
      { title: 'Remove duplicate bookmarks', icon: 'trash', run: dedupe }]
  });
})();

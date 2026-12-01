/* Notes: Markdown notes with live preview, [[wiki links]], backlinks, tags, pinning, import/export. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc;

  K.type('notes', { label: 'Note', icon: 'notes', app: 'notes', title: (n) => n.title, text: (n) => n.body || '' });

  const st = { mode: null };
  let justCreated = null;
  const create = (init = {}) => {
    const n = K.db.create('notes', Object.assign({ title: 'Untitled note', body: '' }, init), { label: 'New note' });
    justCreated = n.id;
    location.hash = '#/notes/' + n.id;
    setTimeout(() => { const t = U.$('.view-notes .title-inp'); if (t && !init.title) { t.focus(); t.select(); } }, 30);
    return n;
  };
  K.wikiHtml = (t) => {
    const ref = K.findByTitle(t);
    if (ref) { const p = K.db.parseRef(ref); return '<a class="wiki" href="' + K.types[p.col].href(p.id) + '">' + esc(t) + '</a>'; }
    return '<span class="wiki missing" data-create="' + esc(t) + '" title="Create note">' + esc(t) + '</span>';
  };
  const render = (body) => K.md.toHtml(body, { wiki: K.pref('notesWikiLinks') ? K.wikiHtml : (t) => '[[' + esc(t) + ']]' });
  const st2 = { tag: '', sort: 'updated', archived: false };
  const NOTE_TPL = {
    'Meeting notes': '**Date:** {date}\n**Attendees:** \n\n## Agenda\n- \n\n## Notes\n\n## Actions\n- [ ] ',
    'Idea': '## The idea\n\n## Why it matters\n\n## Next step\n- [ ] ',
    'Book notes': '**Author:** \n**Finished:** {date}\n\n## Summary\n\n## Key ideas\n- \n\n## Quotes\n> ',
    'Decision': '## Context\n\n## Options\n1. \n2. \n\n## Decision\n\n## Why'
  };
  const fromTemplate = async () => { const v = await UI.form({ title: 'New note from template', ok: 'Create', fields: [{ name: 't', label: 'Template', type: 'select', options: Object.keys(NOTE_TPL) }] }); if (v) create({ title: v.t + ' ' + U.today(), body: NOTE_TPL[v.t].replace(/\{date\}/g, U.today()) }); };
  const tocOf = (body) => (body.match(/^#{1,3}\s+.+$/gm) || []).map((h) => { const lvl = h.match(/^#+/)[0].length; return '  '.repeat(lvl - 1) + '- ' + h.replace(/^#+\s+/, ''); }).join('\n');
  const nowStamp = () => { const d = new Date(); return U.today() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const dailyNote = () => {
    const t = U.today();
    const ex = K.db.all('notes').find((n) => n.title === t);
    if (ex) { location.hash = '#/notes/' + ex.id; return ex; }
    return create({ title: t, body: '## Plan\n\n- [ ] \n\n## Log\n\n', tags: ['daily'] });
  };

  function detail(det, n, ctx) {
    const pm = K.pref('notesMode');
    const mode = st.mode || (pm === 'split' && innerWidth < 900 ? 'edit' : pm);
    const el = U.h(`<div style="display:flex;flex-direction:column;flex:1;min-height:0">
      <div class="toolbar">
        <input class="title-inp" value="${esc(n.title)}" aria-label="Title">
        <div class="seg sm"><button data-m="edit" class="${mode === 'edit' ? 'on' : ''}" title="Edit">${K.icon('edit')}</button><button data-m="split" class="${mode === 'split' ? 'on' : ''}" title="Split">${K.icon('board')}</button><button data-m="preview" class="${mode === 'preview' ? 'on' : ''}" title="Preview">${K.icon('eye')}</button></div>
        <span class="doc-status" data-count></span>
        <button class="icon-btn${n.pinned ? ' on' : ''}" data-pin title="Pin">${K.icon('pin')}</button>
        <button class="icon-btn" data-more title="More">${K.icon('more')}</button>
      </div>
      <div class="note-fmt" role="toolbar" aria-label="Formatting">${[['h', 'H', 'Heading'], ['b', '<b>B</b>', 'Bold (Ctrl B)'], ['i', '<i>I</i>', 'Italic (Ctrl I)'], ['s', '<s>S</s>', 'Strikethrough'], ['ul', '•', 'Bullet list'], ['ck', '☐', 'Checkbox'], ['q', '❝', 'Quote'], ['code', '&lt;/&gt;', 'Code'], ['link', '[[ ]]', 'Wiki link (Ctrl K)'], ['date', '📅', 'Insert date and time (Ctrl ;)']].map(([k, l, t]) => '<button class="btn sm ghost" data-fmt="' + k + '" title="' + t + '">' + l + '</button>').join('')}${n.locked ? '<span class="badge" title="Unlock from the ⋯ menu">🔒 Locked</span>' : ''}</div>
      <div class="note-edit mode-${mode}"><textarea class="note-src" spellcheck="${K.pref('notesSpellcheck')}" placeholder="Write in Markdown. Link other items with [[Title]]."></textarea><div class="note-prev rich"></div></div>
    </div>`);
    det.appendChild(el);
    el.querySelector('.title-inp').after(UI.tagInput(n.tags, (tags) => { K.db.update('notes', n.id, { tags }, { silent: true, label: 'Tags' }); ctx.refreshList(); }));
    det.appendChild(UI.linksPanel('notes', n.id));
    const src = el.querySelector('.note-src'), prev = el.querySelector('.note-prev');
    src.value = n.body || '';
    if (n.locked) { src.readOnly = true; el.querySelector('.note-fmt').classList.add('disabled'); }
    src.style.fontSize = K.pref('notesFontSize') + 'px';
    if (!K.pref('notesMono')) src.style.fontFamily = 'var(--font)';
    const cnt = el.querySelector('[data-count]');
    const drawPrev = () => {
      prev.innerHTML = render(src.value) || '<p class="muted">Nothing to preview</p>';
      const w = (src.value.match(/\S+/g) || []).length;
      cnt.textContent = w + ' words · ' + src.value.length + ' chars · ' + Math.max(1, Math.round(w / 220)) + ' min read';
      // make task checkboxes in preview clickable (index maps to source order)
      U.$$('input[type=checkbox]', prev).forEach((c, i) => { c.disabled = false; c.dataset.ti = i; });
    };
    drawPrev();
    let pending = false;
    const commit = () => { if (!pending) return; pending = false; K.db.update('notes', n.id, { body: src.value }, { silent: true, coalesce: 'body', label: 'Edit note' }); ctx.refreshList(); };
    const later = U.debounce(commit, 400);
    src.addEventListener('input', () => { pending = true; later(); drawPrev(); });
    src.addEventListener('blur', commit);
    src.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const a0 = src.selectionStart, a1 = src.selectionEnd, v0 = src.value;
        const multi = v0.slice(a0, a1).includes('\n');
        if (multi || e.shiftKey) {
          const ls = v0.lastIndexOf('\n', a0 - 1) + 1, le = v0.indexOf('\n', a1) < 0 ? v0.length : v0.indexOf('\n', a1);
          const block = v0.slice(ls, le).split('\n').map((l) => (e.shiftKey ? l.replace(/^( {1,2}|\t)/, '') : '  ' + l)).join('\n');
          src.setSelectionRange(ls, le); document.execCommand('insertText', false, block); src.setSelectionRange(ls, ls + block.length);
        } else document.execCommand('insertText', false, '  ');
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      const wrap = (a, b) => { e.preventDefault(); e.stopPropagation(); const s0 = src.selectionStart, s1 = src.selectionEnd, sel = src.value.slice(s0, s1); document.execCommand('insertText', false, a + sel + b); if (!sel) src.setSelectionRange(s0 + a.length, s0 + a.length); };
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'b') return wrap('**', '**');
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'i') return wrap('_', '_');
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'k') return wrap('[[', ']]');
      if (mod && e.shiftKey && e.key.toLowerCase() === 'x') return wrap('~~', '~~');
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'e') return wrap('`', '`');
      if (mod && e.altKey && /^[1-3]$/.test(e.key)) { e.preventDefault(); const p0 = src.selectionStart, ls = src.value.lastIndexOf('\n', p0 - 1) + 1, le = src.value.indexOf('\n', p0) < 0 ? src.value.length : src.value.indexOf('\n', p0); const line = src.value.slice(ls, le).replace(/^#{1,6}\s+/, ''); src.setSelectionRange(ls, le); document.execCommand('insertText', false, '#'.repeat(+e.key) + ' ' + line); return; }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'd') { e.preventDefault(); const p0 = src.selectionStart, ls = src.value.lastIndexOf('\n', p0 - 1) + 1, le = src.value.indexOf('\n', p0) < 0 ? src.value.length : src.value.indexOf('\n', p0); const line = src.value.slice(ls, le); src.setSelectionRange(le, le); document.execCommand('insertText', false, '\n' + line); return; }
      if (mod && e.key === ';') { e.preventDefault(); document.execCommand('insertText', false, nowStamp()); return; }
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault(); const v = src.value, a = src.selectionStart, ls = v.lastIndexOf('\n', a - 1) + 1, le = v.indexOf('\n', a) < 0 ? v.length : v.indexOf('\n', a); const line = v.slice(ls, le), col = a - ls;
        if (e.key === 'ArrowUp' && ls > 0) { const ps = v.lastIndexOf('\n', ls - 2) + 1; const prevL = v.slice(ps, ls - 1); src.setSelectionRange(ps, le); document.execCommand('insertText', false, line + '\n' + prevL); src.setSelectionRange(ps + col, ps + col); }
        else if (e.key === 'ArrowDown' && le < v.length) { const ne = v.indexOf('\n', le + 1) < 0 ? v.length : v.indexOf('\n', le + 1); const nextL = v.slice(le + 1, ne); src.setSelectionRange(ls, ne); document.execCommand('insertText', false, nextL + '\n' + line); const p2 = ls + nextL.length + 1 + col; src.setSelectionRange(p2, p2); }
        return;
      }
      if (mod && e.key === 'Enter') { e.preventDefault(); const s0 = src.selectionStart; const ls = src.value.lastIndexOf('\n', s0 - 1) + 1; const line = src.value.slice(ls); const m2 = /^(\s*[-*+]\s)\[( |x|X)\]/.exec(line); if (m2) { src.setSelectionRange(ls + m2[1].length + 1, ls + m2[1].length + 2); document.execCommand('insertText', false, m2[2] === ' ' ? 'x' : ' '); src.setSelectionRange(s0, s0); } return; }
      if (e.key === 'Enter' && K.pref('notesContinueLists')) {
        // continue lists
        const s = src.selectionStart, line = src.value.slice(src.value.lastIndexOf('\n', s - 1) + 1, s);
        const m = /^(\s*)([-*+]|\d+[.)])\s(\[[ xX]\]\s)?/.exec(line);
        if (m) {
          e.preventDefault();
          if (line.trim() === m[0].trim()) { src.setSelectionRange(s - line.length, s); document.execCommand('insertText', false, ''); return; }
          const bullet = /\d/.test(m[2]) ? (parseInt(m[2], 10) + 1) + m[2].slice(-1) : m[2];
          document.execCommand('insertText', false, '\n' + m[1] + bullet + ' ' + (m[3] ? '[ ] ' : ''));
        }
      }
    });
    src.addEventListener('paste', (e) => {
      const t = ((e.clipboardData || {}).getData ? e.clipboardData.getData('text') : '').trim();
      const sel = src.value.slice(src.selectionStart, src.selectionEnd);
      if (sel && !/\n/.test(sel) && /^https?:\/\/\S+$/i.test(t)) { e.preventDefault(); document.execCommand('insertText', false, '[' + sel + '](' + t + ')'); }
    });
    const selInfo = () => { const a = src.selectionStart, b = src.selectionEnd; if (a === b) return drawPrev(); const sel = src.value.slice(a, b); cnt.textContent = (sel.match(/\S+/g) || []).length + ' words selected · ' + sel.length + ' chars'; };
    ['select', 'keyup', 'mouseup'].forEach((ev) => src.addEventListener(ev, () => { if (src.selectionStart !== src.selectionEnd || /selected/.test(cnt.textContent)) selInfo(); }));
    const title = el.querySelector('.title-inp');
    title.addEventListener('input', U.debounce(() => { K.db.update('notes', n.id, { title: title.value }, { silent: true, coalesce: 'title', label: 'Rename' }); ctx.refreshList(); }, 300));
    title.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); src.focus(); } });
    el.querySelector('.note-fmt').addEventListener('click', (e) => {
      const b = e.target.closest('[data-fmt]'); if (!b || src.readOnly) return;
      src.focus(); const k = b.dataset.fmt; const s0 = src.selectionStart, s1 = src.selectionEnd, sel = src.value.slice(s0, s1);
      const ls = src.value.lastIndexOf('\n', s0 - 1) + 1;
      const pre = { h: '## ', ul: '- ', ck: '- [ ] ', q: '> ' }[k];
      if (pre) { src.setSelectionRange(ls, ls); document.execCommand('insertText', false, pre); }
      else if (k === 'date') document.execCommand('insertText', false, nowStamp());
      else { const [a, z] = { b: ['**', '**'], i: ['_', '_'], s: ['~~', '~~'], code: ['`', '`'], link: ['[[', ']]'] }[k]; document.execCommand('insertText', false, a + sel + z); if (!sel) src.setSelectionRange(s0 + a.length, s0 + a.length); }
      pending = true; later(); drawPrev();
    });
    el.querySelector('.seg').addEventListener('click', (e) => {
      const b = e.target.closest('[data-m]'); if (!b) return;
      st.mode = b.dataset.m;
      el.querySelector('.note-edit').className = 'note-edit mode-' + st.mode;
      U.$$('[data-m]', el).forEach((x) => x.classList.toggle('on', x === b));
      if (st.mode !== 'preview') src.focus();
    });
    prev.addEventListener('change', (e) => {
      const c = e.target.closest('input[data-ti]'); if (!c) return;
      let i = -1; const idx = +c.dataset.ti;
      src.value = src.value.replace(/^(\s*[-*+]\s)\[( |x|X)\]/gm, (m0, a, v) => (++i === idx ? a + (c.checked ? '[x]' : '[ ]') : m0));
      pending = true; commit(); drawPrev();
    });
    prev.addEventListener('click', (e) => {
      const c = e.target.closest('[data-create]');
      if (c) { commit(); create({ title: c.dataset.create, body: '' }); }
    });
    el.querySelector('[data-pin]').onclick = () => K.db.update('notes', n.id, { pinned: !K.db.get('notes', n.id).pinned }, { label: 'Pin' });
    el.querySelector('[data-more]').onclick = (e) => { commit(); const cur = K.db.get('notes', n.id); UI.menu(e.currentTarget, UI.itemMenu('notes', cur, [
      { label: cur.locked ? 'Unlock note' : 'Lock note (read-only)', icon: 'lock', run: () => K.db.update('notes', n.id, { locked: !cur.locked }, { label: 'Lock note' }) },
      { label: cur.archived ? 'Unarchive' : 'Archive note', icon: 'box', run: () => { K.db.update('notes', n.id, { archived: !cur.archived }, { label: 'Archive note' }); if (!cur.archived && !st2.archived) location.hash = '#/notes'; } },
      { label: 'Insert table of contents', icon: 'list', run: () => { const toc = tocOf(src.value); if (!toc) return UI.toast('Add some # headings first'); src.focus(); src.setSelectionRange(0, 0); document.execCommand('insertText', false, '**Contents**\n\n' + toc + '\n\n'); pending = true; commit(); drawPrev(); } },
      { label: 'Copy [[wiki link]] to this note', icon: 'link', run: () => K.copyText('[[' + (cur.title || 'Untitled') + ']]') },
      { label: 'Merge into another note…', icon: 'link', run: async () => { const others = K.db.all('notes').filter((x) => x.id !== n.id).sort((a, b) => (a.title || '').localeCompare(b.title || '')); if (!others.length) return UI.toast('No other notes'); const v = await UI.form({ title: 'Merge “' + (cur.title || '') + '” into…', ok: 'Merge', fields: [{ name: 't', label: 'Target note', type: 'select', options: others.map((x) => ({ value: x.id, label: x.title || 'Untitled' })) }] }); if (!v) return; const t = K.db.get('notes', v.t); K.db.batch('Merge notes', () => { K.db.update('notes', t.id, { body: (t.body || '') + '\n\n## ' + (cur.title || 'Merged') + '\n\n' + (cur.body || ''), tags: Array.from(new Set((t.tags || []).concat(cur.tags || []))) }); K.db.remove('notes', n.id); }); location.hash = '#/notes/' + t.id; UI.toast('Merged · Ctrl Z to undo'); } },
      { label: 'Copy as rich text', icon: 'copy', run: async () => { const html = U.sanitizeHtml(K.md.toHtml(cur.body || '')); try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([cur.body || ''], { type: 'text/plain' }) })]); UI.toast('Copied with formatting'); } catch (x) { K.copyText(cur.body || ''); } } },
      '-',
      { label: 'Export as Word (.docx)', icon: 'download', run: () => K.exp.noteDocx(K.db.get('notes', n.id)) },
      { label: 'Export as PDF', icon: 'download', run: () => K.exp.notePdf(K.db.get('notes', n.id)) },
      { label: 'Export Markdown', icon: 'download', run: () => { const x = K.db.get('notes', n.id); U.download(U.safeName(x.title) + '.md', '# ' + x.title + '\n\n' + x.body, 'text/markdown'); } },
      { label: 'Convert to document', icon: 'docs', run: () => { const x = K.db.get('notes', n.id); const html = U.sanitizeHtml(K.md.toHtml(x.body)); const d = K.db.create('docs', { title: x.title, html, text: U.stripHtml(html), tags: x.tags }, { label: 'Convert to document' }); K.db.link('notes:' + x.id, 'docs:' + d.id); location.hash = '#/docs/' + d.id; } },
      { label: 'Extract checklist to tasks', icon: 'tasks', run: () => {
        const x = K.db.get('notes', n.id);
        const items = (x.body.match(/^\s*[-*+]\s\[ \]\s+(.+)$/gm) || []).map((l) => l.replace(/^\s*[-*+]\s\[ \]\s+/, ''));
        if (!items.length) return UI.toast('No unchecked "- [ ]" items found');
        K.db.batch('Extract tasks', () => items.forEach((t) => { const tk = K.apps.tasks.addTask(K.parseQuickTask(t)); K.db.link('notes:' + x.id, 'tasks:' + tk.id); }));
        UI.toast('Created ' + items.length + ' tasks');
      } }
    ])); };
    if (!n.body && justCreated === n.id) setTimeout(() => { if (document.activeElement !== title) src.focus(); }, 30);
    justCreated = null;
    return commit;
  }

  const exportAll = () => {
    const l = K.db.all('notes').filter((x) => !x.archived).sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    if (!l.length) return UI.toast('No notes to export');
    U.download('notes.md', l.map((x) => '# ' + (x.title || 'Untitled') + (x.tags && x.tags.length ? '\n\nTags: ' + x.tags.map((t) => '#' + t).join(' ') : '') + '\n\n' + (x.body || '')).join('\n\n---\n\n') + '\n', 'text/markdown');
    UI.toast('Exported ' + l.length + ' notes');
  };
  const importNotes = async () => {
    const files = await U.pickFiles('.md,.markdown,.txt,text/plain,text/markdown', true);
    let last;
    for (const f of files) {
      let body = await U.readFile(f);
      let title = f.name.replace(/\.[^.]+$/, '');
      const m = /^#\s+(.+)\r?\n+/.exec(body);
      if (m) { title = m[1].trim(); body = body.slice(m[0].length); }
      last = K.db.create('notes', { title, body }, { label: 'Import note' });
    }
    if (last) { location.hash = '#/notes/' + last.id; UI.toast('Imported ' + files.length + ' note' + (files.length > 1 ? 's' : '')); }
  };

  K.register({
    key: 'notes', title: 'Notes', noun: 'Note', icon: 'notes', create: () => create(),
    render(view, r) {
      let cleanup;
      UI.listDetail(view, {
        app: 'notes', col: 'notes', id: r.id, empty: 'No notes',
        items: () => K.db.all('notes').filter((x) => (!st2.tag || (x.tags || []).includes(st2.tag)) && (st2.archived ? x.archived : !x.archived)).sort((a, b) => (b.pinned - a.pinned) || (st2.sort === 'title' ? (a.title || '').localeCompare(b.title || '') : st2.sort === 'created' ? b.created - a.created : st2.sort === 'words' ? (b.body || '').length - (a.body || '').length : b.updated - a.updated)),
        row: (n) => '<div class="lr-t">' + (n.pinned ? K.icon('pin') : '') + esc(n.title || 'Untitled') + '</div><div class="lr-s">' + U.ago(n.updated) + ' ' + UI.tagsHtml(n.tags) + '</div><div class="lr-p">' + esc((n.body || '').replace(/[#*_>`[\]-]/g, '').slice(0, 140)) + '</div>',
        listTools: (box, ctx) => {
          const tags = Array.from(new Set(K.db.all('notes').flatMap((x) => x.tags || []))).sort();
          if (tags.length) { const sl = U.h('<select class="inp sm" title="Filter by tag" style="width:96px"><option value="">All tags</option>' + tags.map((t) => '<option' + (t === st2.tag ? ' selected' : '') + ' value="' + esc(t) + '">#' + esc(t) + '</option>').join('') + '</select>'); sl.onchange = () => { st2.tag = sl.value; ctx.refreshList(); }; box.appendChild(sl); }
          const so = U.h('<select class="inp sm" title="Sort notes" style="width:92px">' + [['updated', 'Recent'], ['created', 'Newest'], ['title', 'A–Z'], ['words', 'Longest']].map(([v, l]) => '<option value="' + v + '"' + (st2.sort === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>'); so.onchange = () => { st2.sort = so.value; ctx.refreshList(); }; box.appendChild(so);
          const ar = U.h('<button class="icon-btn' + (st2.archived ? ' on' : '') + '" title="' + (st2.archived ? 'Showing archived notes' : 'Show archived notes') + '">' + K.icon('box') + '</button>'); ar.onclick = () => { st2.archived = !st2.archived; K.shell.render(); }; box.appendChild(ar);
          const tp = U.h('<button class="icon-btn" title="New note from template">' + K.icon('copy') + '</button>'); tp.onclick = fromTemplate; box.appendChild(tp);
          const d = U.h('<button class="icon-btn" title="Today\'s note">' + K.icon('calendar') + '</button>'); d.onclick = dailyNote; box.appendChild(d);
          const xa = U.h('<button class="icon-btn" title="Export all notes as one Markdown file">' + K.icon('download') + '</button>'); xa.onclick = exportAll; box.appendChild(xa);
          const b = U.h('<button class="icon-btn" title="Import .md or .txt">' + K.icon('upload') + '</button>'); b.onclick = importNotes; box.appendChild(b);
        },
        detail: (det, n, ctx) => { cleanup = detail(det, n, ctx); }
      });
      return () => cleanup && cleanup();
    },
    docTitle: (id) => { const n = K.db.get('notes', id); return n ? n.title || 'Untitled' : ''; },
    commands: [
      { title: 'Export all notes (Markdown)', icon: 'download', run: exportAll },
      { title: 'Import notes (md, txt)', icon: 'upload', run: importNotes },
      { title: 'New note from template', icon: 'notes', run: () => { K.shell.go('notes'); setTimeout(fromTemplate, 0); } },
      { title: "Open today's note", icon: 'calendar', keywords: 'daily journal', run: () => { K.shell.go('notes'); setTimeout(dailyNote, 0); } },
      { title: 'Export note as Word (.docx)', icon: 'download', when: () => K.shell.route.app === 'notes' && K.db.get('notes', K.shell.route.id), run: () => K.exp.noteDocx(K.db.get('notes', K.shell.route.id)) },
      { title: 'Export note as PDF', icon: 'download', when: () => K.shell.route.app === 'notes' && K.db.get('notes', K.shell.route.id), run: () => K.exp.notePdf(K.db.get('notes', K.shell.route.id)) }
    ]
  });
  K.apps.notes.createNote = create;
})();

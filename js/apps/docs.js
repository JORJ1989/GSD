/* Docs: rich text documents with formatting, tables, images, checklists, find/replace, import/export. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc;

  K.type('docs', { label: 'Document', icon: 'docs', app: 'docs', title: (d) => d.title, text: (d) => d.text || '' });

  let justCreated = null;
  const create = (init = {}) => {
    const d = K.db.create('docs', Object.assign({ title: 'Untitled document', html: '', text: '' }, init), { label: 'New document' });
    justCreated = d.id;
    location.hash = '#/docs/' + d.id;
    setTimeout(() => { const t = U.$('.view-docs .title-inp'); if (t && !init.html) { t.focus(); t.select(); } }, 30);
    return d;
  };

  const TEMPLATES = {
    blank: ['Blank', ''],
    meeting: ['Meeting notes', () => '<h1>Meeting notes</h1><p><b>Date:</b> ' + U.fmtDay(U.today()) + '</p><p><b>Attendees:</b> </p><h2>Agenda</h2><ul><li><br></li></ul><h2>Decisions</h2><ul><li><br></li></ul><h2>Action items</h2><ul class="checklist"><li data-checked="false"><br></li></ul>'],
    report: ['Report', '<h1>Report title</h1><p><i>Summary in one paragraph.</i></p><h2>Background</h2><p><br></p><h2>Findings</h2><p><br></p><h2>Recommendations</h2><ol><li><br></li></ol>'],
    letter: ['Letter', () => '<p>' + U.fmtDay(U.today()) + '</p><p><br></p><p>Dear ,</p><p><br></p><p>Sincerely,</p><p><br></p>'],
    plan: ['Project plan', '<h1>Project plan</h1><h2>Goal</h2><p><br></p><h2>Scope</h2><ul><li><br></li></ul><h2>Timeline</h2><table><tr><th>Phase</th><th>Dates</th><th>Owner</th></tr><tr><td><br></td><td><br></td><td><br></td></tr></table><h2>Risks</h2><ul><li><br></li></ul>']
  };
  const fromTemplate = async () => {
    const mine = K.db.settings.docTemplates || [];
    const v = await UI.form({ title: 'New document', ok: 'Create', fields: [{ name: 't', label: 'Template', type: 'select', value: 'meeting', options: Object.keys(TEMPLATES).map((k) => ({ value: k, label: TEMPLATES[k][0] })).concat(mine.map((m, i) => ({ value: 'u' + i, label: m.name + ' (yours)' }))) }] });
    if (!v) return;
    if (/^u\d+$/.test(v.t)) { const m = mine[+v.t.slice(1)]; if (m) create({ title: m.name, html: m.html, text: U.stripHtml(m.html) }); return; }
    const t = TEMPLATES[v.t];
    const html = typeof t[1] === 'function' ? t[1]() : t[1];
    create({ title: v.t === 'blank' ? 'Untitled document' : t[0], html, text: U.stripHtml(html) });
  };

  const importDoc = async () => {
    const files = await U.pickFiles('.txt,.md,.markdown,.html,.htm,text/plain,text/markdown,text/html', true);
    let last;
    for (const f of files) {
      const txt = await U.readFile(f);
      const name = f.name.replace(/\.[^.]+$/, '');
      let html;
      if (/\.html?$/i.test(f.name)) {
        const body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(txt);
        html = U.sanitizeHtml(body ? body[1] : txt);
      } else if (/\.(md|markdown)$/i.test(f.name)) html = U.sanitizeHtml(K.md.toHtml(txt));
      else html = txt.split(/\r?\n/).map((l) => '<p>' + (esc(l) || '<br>') + '</p>').join('');
      last = K.db.create('docs', { title: name, html, text: U.stripHtml(html) }, { label: 'Import document' });
    }
    if (last) { location.hash = '#/docs/' + last.id; UI.toast('Imported ' + files.length + ' document' + (files.length > 1 ? 's' : '')); }
  };

  const exportDoc = (d, fmt) => {
    const name = U.safeName(d.title);
    if (fmt === 'html') {
      const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(d.title) + '</title><style>body{font:16px/1.6 -apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;color:#16181d}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px 8px}blockquote{border-left:3px solid #2f5bea;margin:10px 0;padding:4px 14px;color:#4a505c}pre{background:#f1f2f4;padding:10px}img{max-width:100%}ul.checklist{list-style:none;padding-left:4px}ul.checklist li::before{content:"☐ "}ul.checklist li[data-checked=true]::before{content:"☑ "}</style></head><body><h1>' + esc(d.title) + '</h1>' + d.html + '</body></html>';
      U.download(name + '.html', html, 'text/html');
    } else if (fmt === 'md') U.download(name + '.md', '# ' + d.title + '\n\n' + K.md.fromHtml(d.html), 'text/markdown');
    else if (fmt === 'docx') K.exp.docDocx(d);
    else if (fmt === 'pdf') K.exp.docPdf(d);
    else U.download(name + '.txt', d.title + '\n\n' + htmlToText(d.html), 'text/plain');
  };
  const htmlToText = (html) => {
    const div = document.createElement('div');
    div.innerHTML = html;
    div.querySelectorAll('br').forEach((b) => b.replaceWith('\n'));
    div.querySelectorAll('p,div,h1,h2,h3,h4,li,blockquote,pre,tr').forEach((b) => b.append('\n'));
    return div.textContent.replace(/\n{3,}/g, '\n\n').trim() + '\n';
  };

  const COLORS = [['Default', ''], ['Red', '#c62828'], ['Orange', '#d9480f'], ['Green', '#2b8a3e'], ['Blue', '#2f5bea'], ['Purple', '#7048e8'], ['Grey', '#6b7280']];
  const docStats = (text) => {
    const words = text.match(/[A-Za-z\u00C0-\u024F0-9']+/g) || [];
    const sentences = text.split(/(?<=[.!?])\s+|\n+/).map((x) => x.trim()).filter((x) => /\w/.test(x));
    const lens = sentences.map((x) => (x.match(/\S+/g) || []).length);
    const stop = new Set('the a an and or of to in on for is are was were be it this that with as at by from i you we they he she not but have has had'.split(' '));
    const freq = {}; words.forEach((w) => { const k = w.toLowerCase(); if (k.length > 2 && !stop.has(k)) freq[k] = (freq[k] || 0) + 1; });
    const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const syl = (w) => Math.max(1, (w.toLowerCase().replace(/e$/, '').match(/[aeiouy]+/g) || []).length);
    const sy = words.reduce((a, w) => a + syl(w), 0);
    const fk = words.length && sentences.length ? Math.round(206.835 - 1.015 * (words.length / sentences.length) - 84.6 * (sy / words.length)) : 0;
    return { words: words.length, sentences: sentences.length, avg: sentences.length ? Math.round(words.length / sentences.length * 10) / 10 : 0, longest: lens.length ? Math.max(...lens) : 0, paragraphs: text.split(/\n\s*\n|\n/).filter((x) => x.trim()).length, top, ease: fk };
  };
  const ease = (n) => n >= 70 ? 'easy' : n >= 50 ? 'fairly hard' : 'hard';
  K.docStats = docStats;

  function detail(det, d, ctx) {
    const el = U.h(`<div style="display:flex;flex-direction:column;flex:1;min-height:0">
      <div class="toolbar">
        <input class="title-inp" value="${esc(d.title)}" aria-label="Title">
        <span class="doc-status" data-count></span>
        <button class="icon-btn" data-outline title="Outline">${K.icon('list')}</button>
        <button class="icon-btn" data-focus title="Focus mode (Ctrl+Shift+F)">${K.icon('expand')}</button>
        <button class="icon-btn" data-find title="Find and replace (Ctrl+H)">${K.icon('search')}</button>
        <button class="icon-btn" data-print title="Print / save as PDF">${K.icon('print')}</button>
        <button class="icon-btn" data-more title="More">${K.icon('more')}</button>
      </div>
      <div class="toolbar fmt" role="toolbar" aria-label="Formatting">
        <select class="inp sm" data-block style="width:120px" title="Paragraph style">
          <option value="p">Paragraph</option><option value="h1">Heading 1</option><option value="h2">Heading 2</option><option value="h3">Heading 3</option><option value="blockquote">Quote</option><option value="pre">Code block</option>
        </select>
        <button class="fmt-btn" data-cmd="bold" title="Bold (Ctrl+B)"><b>B</b></button>
        <button class="fmt-btn" data-cmd="italic" title="Italic (Ctrl+I)"><i>I</i></button>
        <button class="fmt-btn" data-cmd="underline" title="Underline (Ctrl+U)"><u>U</u></button>
        <button class="fmt-btn" data-cmd="strikeThrough" title="Strikethrough"><s>S</s></button>
        <button class="fmt-btn" data-cmd="hilite" title="Highlight" style="background:linear-gradient(transparent 60%,#f5c51888 60%)">H</button>
        <button class="fmt-btn" data-cmd="color" title="Text colour"><span style="border-bottom:3px solid #c62828;line-height:1">A</span></button>
        <button class="fmt-btn" data-cmd="case" title="Change case of selection">Aa</button>
        <span class="sep"></span>
        <button class="fmt-btn" data-cmd="insertUnorderedList" title="Bulleted list">${K.icon('list')}</button>
        <button class="fmt-btn" data-cmd="insertOrderedList" title="Numbered list" style="font-size:12px">1.</button>
        <button class="fmt-btn" data-cmd="checklist" title="Checklist">${K.icon('tasks')}</button>
        <button class="fmt-btn" data-cmd="outdent" title="Outdent">⇤</button>
        <button class="fmt-btn" data-cmd="indent" title="Indent">⇥</button>
        <span class="sep"></span>
        <button class="fmt-btn" data-cmd="justifyLeft" title="Align left">⯇</button>
        <button class="fmt-btn" data-cmd="justifyCenter" title="Center">≡</button>
        <button class="fmt-btn" data-cmd="justifyRight" title="Align right">⯈</button>
        <span class="sep"></span>
        <button class="fmt-btn" data-cmd="link" title="Link (Ctrl+K inside editor)">${K.icon('link')}</button>
        <button class="fmt-btn" data-cmd="image" title="Insert image">${K.icon('image')}</button>
        <button class="fmt-btn" data-cmd="table" title="Insert table">${K.icon('table')}</button>
        <button class="fmt-btn" data-cmd="hr" title="Divider">—</button>
        <button class="fmt-btn" data-cmd="callout" title="Callout box">!</button>
        <button class="fmt-btn" data-cmd="toc" title="Insert table of contents">${K.icon('list')}</button>
        <button class="fmt-btn" data-cmd="date" title="Insert date (Ctrl+;)">${K.icon('calendar')}</button>
        <button class="fmt-btn" data-cmd="code" title="Inline code">${K.icon('code')}</button>
        <button class="fmt-btn" data-cmd="removeFormat" title="Clear formatting">⨯</button>
      </div>
      <div class="findbar" hidden>
        <input class="inp sm" data-fq placeholder="Find"><input class="inp sm" data-fr placeholder="Replace with">
        <button class="btn sm" data-fnext>Next</button><button class="btn sm" data-frep>Replace</button><button class="btn sm" data-fall>Replace all</button>
        <label class="sm"><input type="checkbox" data-fcase> Match case</label><span class="sm muted" data-fcount></span>
        <button class="icon-btn sm" data-fclose title="Close">${K.icon('close')}</button>
      </div>
      <div class="doc-body"><nav class="doc-outline" hidden></nav><div class="doc-wrap"><div class="doc-page pw-${K.pref('docsPageWidth')}"><div class="doc-editor rich" contenteditable="true" spellcheck="${K.pref('docsSpellcheck')}" data-placeholder="Start writing…"></div></div></div></div>
    </div>`);
    det.appendChild(el);
    if (!K.pref('docsShowToolbar')) el.querySelector('.toolbar.fmt').hidden = true;
    if (!K.pref('docsShowCount')) el.querySelector('[data-count]').hidden = true;
    const tagInp = UI.tagInput(d.tags, (tags) => K.db.update('docs', d.id, { tags }, { silent: true, label: 'Tags' }));
    el.querySelector('[data-count]').before(tagInp);
    det.appendChild(UI.linksPanel('docs', d.id));
    const ed = el.querySelector('.doc-editor');
    Object.assign(ed.style, { fontSize: K.pref('docsFontSize') + 'px', lineHeight: K.pref('docsLineHeight'), fontFamily: K.FONTS[{ sans: 'system', serif: 'serif', mono: 'mono' }[K.pref('docsFont')]] });
    ed.innerHTML = d.html || '';
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { /* ignore */ }

    const title = el.querySelector('.title-inp');
    const count = el.querySelector('[data-count]');
    const updCount = () => {
      const t = ed.innerText || '';
      const w = (t.match(/\S+/g) || []).length;
      const goal = (K.db.get('docs', d.id) || d).goal;
      count.textContent = w + (goal ? ' / ' + goal : '') + ' words' + (goal ? ' (' + Math.min(100, Math.round(w / goal * 100)) + '%)' : '') + ' · ' + t.replace(/\s/g, '').length + ' chars · ' + Math.max(1, Math.round(w / 220)) + ' min read';
      count.classList.toggle('goal-met', !!goal && w >= goal);
      if (!outline.hidden) drawOutline();
    };
    const outline = el.querySelector('.doc-outline');
    const drawOutline = () => {
      const hs = U.$$('h1,h2,h3', ed);
      outline.innerHTML = '<div class="lp-sub">Outline</div>' + (hs.length ? hs.map((h, i) => '<button class="ol-' + h.tagName.toLowerCase() + '" data-h="' + i + '">' + esc(h.textContent || 'Untitled') + '</button>').join('') : '<div class="muted sm">No headings</div>');
    };
    outline.addEventListener('click', (e) => { const b = e.target.closest('[data-h]'); if (!b) return; const h = U.$$('h1,h2,h3', ed)[+b.dataset.h]; if (h) h.scrollIntoView({ block: 'start', behavior: K.pref('reduceMotion') ? 'auto' : 'smooth' }); });
    el.querySelector('[data-outline]').onclick = (e) => { outline.hidden = !outline.hidden; e.currentTarget.classList.toggle('on', !outline.hidden); if (!outline.hidden) drawOutline(); };
    const toggleFocus = () => { const v = document.querySelector('#view'); v.classList.toggle('focus-mode'); el.querySelector('[data-focus]').classList.toggle('on', v.classList.contains('focus-mode')); };
    el.querySelector('[data-focus]').onclick = toggleFocus;
    let pending = false;
    const commit = () => {
      if (!pending) return;
      pending = false;
      K.db.update('docs', d.id, { html: ed.innerHTML, text: (ed.innerText || '').replace(/\s+/g, ' ').trim() }, { silent: true, coalesce: 'type', label: 'Edit document' });
    };
    const saveSoon = U.debounce(commit, 350);
    ed.addEventListener('input', () => { pending = true; saveSoon(); updCount(); });
    // smart quotes and dashes (optional)
    ed.addEventListener('beforeinput', (e) => {
      if (!K.pref('docsSmartQuotes') || e.inputType !== 'insertText' || !e.data) return;
      const s = getSelection(); if (!s.rangeCount || !s.isCollapsed) return;
      const n = s.anchorNode, off = s.anchorOffset;
      const prev = n.nodeType === 3 ? n.data.slice(Math.max(0, off - 1), off) : '';
      let rep = null;
      if (e.data === '"') rep = !prev || /[\s(\[{\u2014]/.test(prev) ? '\u201c' : '\u201d';
      else if (e.data === "'") rep = !prev || /[\s(\[{\u2014]/.test(prev) ? '\u2018' : '\u2019';
      else if (e.data === '-' && prev === '-' && n.nodeType === 3) { e.preventDefault(); const r = document.createRange(); r.setStart(n, off - 1); r.setEnd(n, off); s.removeAllRanges(); s.addRange(r); document.execCommand('insertText', false, '\u2014'); return; }
      if (rep) { e.preventDefault(); document.execCommand('insertText', false, rep); }
    });
    ed.addEventListener('blur', commit);
    title.addEventListener('input', U.debounce(() => { K.db.update('docs', d.id, { title: title.value }, { silent: true, coalesce: 'title', label: 'Rename' }); ctx.refreshList(); }, 300));
    title.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ed.focus(); } });
    updCount();

    // paste sanitization
    ed.addEventListener('paste', (e) => {
      const cd = e.clipboardData;
      if (!cd) return;
      const img = Array.from(cd.items || []).find((i) => i.type.startsWith('image/'));
      if (img) { e.preventDefault(); U.blobToDataUrl(img.getAsFile()).then((url) => document.execCommand('insertImage', false, url)); return; }
      const html = cd.getData('text/html');
      e.preventDefault();
      if (html) document.execCommand('insertHTML', false, U.sanitizeHtml(html.replace(/<!--(Start|End)Fragment-->/g, '')));
      else document.execCommand('insertText', false, cd.getData('text/plain'));
    });
    // checklist toggling
    ed.addEventListener('click', (e) => {
      const li = e.target.closest('ul.checklist > li');
      if (li && e.offsetX < 20) { li.dataset.checked = li.dataset.checked === 'true' ? 'false' : 'true'; pending = true; commit(); }
      const a = e.target.closest('a[href]');
      if (a && (e.ctrlKey || e.metaKey)) window.open(a.href, '_blank', 'noopener');
    });
    ed.addEventListener('keydown', (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); e.stopPropagation(); run('link'); }
      if (mod && e.key.toLowerCase() === 'h') { e.preventDefault(); openFind(); }
      if (mod && e.key === ';') { e.preventDefault(); run('date'); }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'f') { e.preventDefault(); toggleFocus(); }
      if (e.key === 'Tab') { e.preventDefault(); document.execCommand(e.shiftKey ? 'outdent' : 'indent'); }
      if (mod && e.altKey && /^[0-3]$/.test(e.key)) { e.preventDefault(); document.execCommand('formatBlock', false, e.key === '0' ? 'p' : 'h' + e.key); pending = true; commit(); }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'x') { e.preventDefault(); document.execCommand('strikeThrough'); }
      if (mod && e.key === '\\') { e.preventDefault(); document.execCommand('removeFormat'); pending = true; }
    });
    // typed shortcuts: "-- " becomes an em dash, "-> " an arrow, "(c) " a copyright sign
    ed.addEventListener('input', (ev) => {
      if (ev.inputType !== 'insertText' || ev.data !== ' ') return;
      const s0 = getSelection(); if (!s0.rangeCount || s0.anchorNode.nodeType !== 3) return;
      const node = s0.anchorNode, off = s0.anchorOffset, before = node.data.slice(0, off);
      const m = /(--|->|<-|\(c\)|\.\.\.)\s$/.exec(before); if (!m) return;
      const to = { '--': '—', '->': '→', '<-': '←', '(c)': '©', '...': '…' }[m[1]];
      const r = document.createRange(); r.setStart(node, off - m[0].length); r.setEnd(node, off); s0.removeAllRanges(); s0.addRange(r);
      document.execCommand('insertText', false, to + ' ');
    });

    // toolbar
    let savedRange = null;
    const saveSel = () => { const s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode)) savedRange = s.getRangeAt(0).cloneRange(); };
    const restoreSel = () => { ed.focus(); if (savedRange) { const s = getSelection(); s.removeAllRanges(); s.addRange(savedRange); } };
    document.addEventListener('selectionchange', onSel);
    function onSel() {
      if (!document.body.contains(ed)) return document.removeEventListener('selectionchange', onSel);
      const s = getSelection();
      if (!s.rangeCount || !ed.contains(s.anchorNode)) return;
      saveSel();
      U.$$('[data-cmd]', el).forEach((b) => { try { b.classList.toggle('on', ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList'].includes(b.dataset.cmd) && document.queryCommandState(b.dataset.cmd)); } catch (x) { /* ignore */ } });
      let n = s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement;
      const blk = n && n.closest('h1,h2,h3,blockquote,pre,p');
      el.querySelector('[data-block]').value = blk && ed.contains(blk) ? blk.tagName.toLowerCase() : 'p';
    }
    el.querySelector('.fmt').addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
    el.querySelector('[data-block]').addEventListener('change', (e) => { restoreSel(); document.execCommand('formatBlock', false, '<' + e.target.value + '>'); pending = true; commit(); });
    async function run(cmd) {
      restoreSel();
      if (cmd === 'link') {
        const sel = getSelection().toString();
        const url = await UI.prompt('URL', 'https://', { title: 'Insert link' });
        if (!url) return;
        restoreSel();
        const safe = /^(https?:|mailto:|tel:|#)/i.test(url) ? url : 'https://' + url.replace(/^\w+:/, '');
        if (sel) document.execCommand('createLink', false, safe);
        else document.execCommand('insertHTML', false, '<a href="' + esc(safe) + '" target="_blank" rel="noopener noreferrer">' + esc(url) + '</a>&nbsp;');
      } else if (cmd === 'image') {
        const [f] = await U.pickFiles('image/*');
        if (!f) return;
        if (f.size > 4 * 1048576) return UI.toast('Image larger than 4 MB. Use Files for large images.', { error: true });
        const url = await U.readFile(f, 'dataurl');
        restoreSel();
        document.execCommand('insertImage', false, url);
      } else if (cmd === 'table') {
        const v = await UI.form({ title: 'Insert table', ok: 'Insert', fields: [{ name: 'rows', label: 'Rows', type: 'number', value: 3 }, { name: 'cols', label: 'Columns', type: 'number', value: 3 }, { name: 'head', label: 'Header row', type: 'checkbox', value: true }] });
        if (!v) return;
        const r = U.clamp(v.rows || 3, 1, 50), c = U.clamp(v.cols || 3, 1, 12);
        let h = '<table>';
        for (let i = 0; i < r; i++) { h += '<tr>'; for (let j = 0; j < c; j++) h += i === 0 && v.head ? '<th><br></th>' : '<td><br></td>'; h += '</tr>'; }
        restoreSel();
        document.execCommand('insertHTML', false, h + '</table><p><br></p>');
      } else if (cmd === 'hr') document.execCommand('insertHorizontalRule');
      else if (cmd === 'date') document.execCommand('insertText', false, U.fmtDay(U.today()));
      else if (cmd === 'code') { const t = getSelection().toString(); document.execCommand('insertHTML', false, '<code>' + esc(t || 'code') + '</code>&#8203;'); }
      else if (cmd === 'color') {
        const btn = el.querySelector('[data-cmd="color"]');
        UI.menu(btn, COLORS.map(([n, c]) => ({ label: n, icon: 'palette', run: () => { restoreSel(); if (c) document.execCommand('foreColor', false, c); else document.execCommand('removeFormat'); pending = true; commit(); } })));
        return;
      } else if (cmd === 'case') {
        const t = getSelection().toString();
        if (!t) return UI.toast('Select some text first');
        const btn = el.querySelector('[data-cmd="case"]');
        UI.menu(btn, [['UPPER CASE', (x) => x.toUpperCase()], ['lower case', (x) => x.toLowerCase()], ['Title Case', (x) => x.toLowerCase().replace(/(^|[\s(\-"])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())], ['Sentence case', (x) => x.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (m, a, b) => a + b.toUpperCase())]].map(([n, f]) => ({ label: n, run: () => { restoreSel(); document.execCommand('insertText', false, f(t)); pending = true; commit(); } })));
        return;
      } else if (cmd === 'callout') { const t = getSelection().toString(); document.execCommand('insertHTML', false, '<blockquote class="callout"><b>Note:</b> ' + esc(t || 'Write the callout here') + '</blockquote><p><br></p>'); }
      else if (cmd === 'toc') {
        const hs = U.$$('h1,h2,h3', ed).filter((h) => h.textContent.trim() && !h.closest('.doc-toc'));
        if (!hs.length) return UI.toast('Add some headings first');
        const old = ed.querySelector('.doc-toc');
        const html = '<div class="doc-toc"><p><b>Contents</b></p><ul>' + hs.map((h) => '<li class="toc-' + h.tagName.toLowerCase() + '">' + esc(h.textContent.trim()) + '</li>').join('') + '</ul></div>';
        if (old) { old.outerHTML = html; UI.toast('Contents updated'); } else document.execCommand('insertHTML', false, html + '<p><br></p>');
      }
      else if (cmd === 'hilite') { document.execCommand('styleWithCSS', false, true); document.execCommand('hiliteColor', false, '#f5e27a'); document.execCommand('styleWithCSS', false, false); }
      else if (cmd === 'checklist') {
        document.execCommand('insertUnorderedList');
        const s = getSelection();
        const n = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
        const ul = n && n.closest('ul');
        if (ul && ed.contains(ul)) { ul.classList.toggle('checklist'); ul.querySelectorAll('li').forEach((li) => { if (!li.dataset.checked) li.dataset.checked = 'false'; }); }
      } else document.execCommand(cmd);
      pending = true;
      commit();
      updCount();
    }
    el.querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', () => run(b.dataset.cmd)));

    // find & replace
    const fb = el.querySelector('.findbar');
    const fq = fb.querySelector('[data-fq]'), fr = fb.querySelector('[data-fr]'), fcase = fb.querySelector('[data-fcase]'), fcount = fb.querySelector('[data-fcount]');
    function openFind() { fb.hidden = false; const s = getSelection().toString(); if (s) fq.value = s; fq.focus(); fq.select(); countMatches(); }
    const rx = () => fq.value ? new RegExp(fq.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), fcase.checked ? 'g' : 'gi') : null;
    const countMatches = () => { const r = rx(); fcount.textContent = r ? ((ed.textContent.match(r) || []).length + ' found') : ''; };
    const textNodes = () => { const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT); const out = []; let n; while ((n = w.nextNode())) out.push(n); return out; };
    let lastHit = null;
    const findNext = () => {
      const r = rx(); if (!r) return false;
      const nodes = textNodes();
      let startNode = lastHit ? lastHit.node : null, startOff = lastHit ? lastHit.end : 0, passed = !startNode;
      for (let pass = 0; pass < 2; pass++) {
        for (const n of nodes) {
          if (!passed) { if (n === startNode) passed = true; else continue; }
          r.lastIndex = 0;
          let m; const from = n === startNode && pass === 0 ? startOff : 0;
          while ((m = r.exec(n.data))) { if (m.index >= from) break; }
          if (m && m.index >= from) {
            const range = document.createRange();
            range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
            const s = getSelection(); s.removeAllRanges(); s.addRange(range);
            const rect = range.getBoundingClientRect(); const wrap = el.querySelector('.doc-wrap'); const wr = wrap.getBoundingClientRect();
            if (rect.top < wr.top || rect.bottom > wr.bottom) wrap.scrollTop += rect.top - wr.top - 120;
            lastHit = { node: n, end: m.index + m[0].length, range };
            return true;
          }
        }
        passed = true; startNode = null;
      }
      lastHit = null;
      return false;
    };
    fq.addEventListener('input', () => { lastHit = null; countMatches(); });
    fcase.addEventListener('change', countMatches);
    fq.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); findNext(); } if (e.key === 'Escape') { fb.hidden = true; ed.focus(); e.stopPropagation(); } });
    fb.querySelector('[data-fnext]').onclick = findNext;
    fb.querySelector('[data-frep]').onclick = () => {
      if (!lastHit) { findNext(); return; }
      const { range } = lastHit;
      const s = getSelection(); s.removeAllRanges(); s.addRange(range);
      ed.focus();
      document.execCommand('insertText', false, fr.value);
      lastHit = null; pending = true; commit(); countMatches(); findNext();
    };
    fb.querySelector('[data-fall]').onclick = () => {
      const r = rx(); if (!r) return;
      let n = 0;
      textNodes().forEach((t) => { const c = (t.data.match(r) || []).length; if (c) { n += c; t.data = t.data.replace(r, fr.value); } });
      pending = true; commit(); countMatches(); updCount();
      UI.toast('Replaced ' + n + ' occurrence' + (n === 1 ? '' : 's'));
    };
    fb.querySelector('[data-fclose]').onclick = () => { fb.hidden = true; };
    el.querySelector('[data-find]').onclick = openFind;
    el.querySelector('[data-print]').onclick = () => { commit(); window.print(); };
    const snapshot = (label) => { commit(); const cur = K.db.get('docs', d.id); if (!cur) return; const vs = (cur.versions || []).slice(); if (vs.length && vs[0].html === cur.html) return false; vs.unshift({ at: Date.now(), title: cur.title, html: cur.html, label: label || '' }); K.db.update('docs', d.id, { versions: vs.slice(0, 15) }, { silent: true, label: 'Save version' }); return true; };
    const verHistory = async () => {
      commit();
      const vs = (K.db.get('docs', d.id).versions || []);
      if (!vs.length) return UI.toast('No versions yet. Use “Save version” or keep editing: GSD saves one when you leave a changed document.');
      const body = U.h('<div class="row-list">' + vs.map((v, i) => '<a href="#" data-vi="' + i + '"><span class="t">' + esc(v.label || v.title || 'Version') + '</span><em>' + esc(U.ago(v.at)) + ' · ' + (U.stripHtml(v.html).match(/\S+/g) || []).length + ' words</em></a>').join('') + '</div>');
      const i = await UI.modal({ title: 'Version history', body, actions: [{ label: 'Close', value: null }], onOpen: (bd, close) => bd.addEventListener('click', (e) => { const a = e.target.closest('[data-vi]'); if (a) { e.preventDefault(); close(+a.dataset.vi); } }) });
      if (typeof i !== 'number') return;
      const v = vs[i];
      if (!(await UI.confirm('Restore the version from ' + U.ago(v.at) + '? The current text is saved as a version first.', { title: 'Restore version', ok: 'Restore' }))) return;
      snapshot('Before restore');
      K.db.update('docs', d.id, { html: v.html, text: U.stripHtml(v.html) }, { label: 'Restore version' });
      ed.innerHTML = v.html; updCount(); UI.toast('Version restored');
    };
    const openedHtml = d.html || '';
    const showStats = () => {
      const x = docStats(ed.innerText || '');
      UI.modal({ title: 'Document statistics', body: '<table class="tbl"><tr><td>Words</td><td><b>' + x.words + '</b></td></tr><tr><td>Sentences</td><td>' + x.sentences + '</td></tr><tr><td>Paragraphs</td><td>' + x.paragraphs + '</td></tr><tr><td>Average sentence</td><td>' + x.avg + ' words</td></tr><tr><td>Longest sentence</td><td>' + x.longest + ' words</td></tr><tr><td>Reading ease</td><td>' + x.ease + ' (' + ease(x.ease) + ')</td></tr><tr><td>Speaking time</td><td>' + Math.max(1, Math.round(x.words / 130)) + ' min</td></tr></table>' + (x.top.length ? '<p class="muted sm" style="margin-top:12px">Most used words: ' + x.top.map(([w, n]) => esc(w) + ' (' + n + ')').join(', ') + '</p>' : ''), actions: [{ label: 'Close', primary: true }] });
    };
    el.querySelector('[data-more]').onclick = (e) => UI.menu(e.currentTarget, UI.itemMenu('docs', K.db.get('docs', d.id), [
      '-',
      { label: 'Save version', icon: 'save', run: () => UI.toast(snapshot('Saved by you') === false ? 'No changes since the last version' : 'Version saved') },
      { label: 'Version history…', icon: 'clock', run: verHistory },
      { label: 'Document statistics', icon: 'chart', run: showStats },
      { label: 'Remove empty paragraphs', icon: 'trash', run: () => { const n = U.$$('p,div', ed).filter((x) => !x.textContent.trim() && !x.querySelector('img,table,hr,iframe,canvas') && x.parentElement === ed).length; if (!n) return UI.toast('No empty paragraphs'); U.$$('p,div', ed).filter((x) => !x.textContent.trim() && !x.querySelector('img,table,hr,iframe,canvas') && x.parentElement === ed).forEach((x) => x.remove()); pending = true; commit(); UI.toast('Removed ' + n + ' empty paragraph' + (n === 1 ? '' : 's')); } },
      { label: 'Curly quotes for the whole document', icon: 'edit', run: () => { let n = 0; const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT); const nodes = []; while (w.nextNode()) { if (!w.currentNode.parentElement.closest('pre,code')) nodes.push(w.currentNode); } nodes.forEach((t) => { const v = t.data.replace(/(^|[\s([{—–-])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s([{—–-])'/g, '$1‘').replace(/'/g, '’'); if (v !== t.data) { n++; t.data = v; } }); if (!n) return UI.toast('No straight quotes found'); pending = true; commit(); UI.toast('Quotes updated'); } },
      { label: 'Copy as plain text', icon: 'copy', run: () => K.copyText((ed.innerText || '').trim()) },
      { label: 'Word count of selection / document', icon: 'chart', run: () => { const sel = String(getSelection()); const t = sel.trim() && ed.contains(getSelection().anchorNode) ? sel : ed.innerText || ''; const w = (t.match(/\S+/g) || []).length; UI.toast((sel.trim() ? 'Selection: ' : 'Document: ') + w + ' word' + (w === 1 ? '' : 's') + ' · ' + t.length + ' characters · ' + Math.max(1, Math.round(w / 220)) + ' min read'); } },
      { label: 'Set word goal…', icon: 'target', run: async () => { const g = await UI.prompt('Word goal (0 to clear)', String(K.db.get('docs', d.id).goal || 1000), { title: 'Word goal', ok: 'Set' }); if (g === null) return; K.db.update('docs', d.id, { goal: Math.max(0, parseInt(g, 10) || 0) || null }, { silent: true, label: 'Word goal' }); updCount(); } },
      { label: 'Save as template…', icon: 'copy', run: async () => { commit(); const n = await UI.prompt('Template name', K.db.get('docs', d.id).title, { title: 'Save as template', ok: 'Save' }); if (!n) return; K.db.setSetting('docTemplates', (K.db.settings.docTemplates || []).filter((t) => t.name !== n).concat({ name: n, html: K.db.get('docs', d.id).html })); UI.toast('Template “' + n + '” saved'); } },
      { label: 'Copy as Markdown', icon: 'copy', run: () => { commit(); const x = K.db.get('docs', d.id); K.copyText('# ' + x.title + '\n\n' + K.md.fromHtml(x.html)); } },
      { label: 'Export as Word (.docx)', icon: 'download', run: () => { commit(); exportDoc(K.db.get('docs', d.id), 'docx'); } },
      { label: 'Export as PDF', icon: 'download', run: () => { commit(); exportDoc(K.db.get('docs', d.id), 'pdf'); } },
      { label: 'Export as HTML', icon: 'download', run: () => { commit(); exportDoc(K.db.get('docs', d.id), 'html'); } },
      { label: 'Export as Markdown', icon: 'download', run: () => { commit(); exportDoc(K.db.get('docs', d.id), 'md'); } },
      { label: 'Export as plain text', icon: 'download', run: () => { commit(); exportDoc(K.db.get('docs', d.id), 'txt'); } },
      { label: 'Print / PDF', icon: 'print', run: () => { commit(); window.print(); } }
    ]));
    if (!d.html && justCreated === d.id) setTimeout(() => { if (document.activeElement !== title) ed.focus(); }, 30);
    justCreated = null;
    return () => { commit(); const cur = K.db.get('docs', d.id); if (cur && cur.html !== openedHtml && openedHtml && (!(cur.versions || [])[0] || Date.now() - cur.versions[0].at > 6e5)) { const vs = (cur.versions || []).slice(); vs.unshift({ at: Date.now(), title: cur.title, html: openedHtml, label: 'Auto-saved before editing' }); K.db.update('docs', d.id, { versions: vs.slice(0, 15) }, { silent: true, label: 'Auto version' }); } document.removeEventListener('selectionchange', onSel); document.querySelector('#view').classList.remove('focus-mode'); };
  }

  K.register({
    key: 'docs', title: 'Docs', noun: 'Document', icon: 'docs', create: () => create(),
    render(view, r) {
      let cleanup;
      UI.listDetail(view, {
        app: 'docs', col: 'docs', id: r.id, empty: 'No documents',
        items: () => { const m = localStorage.getItem('gsd-docs-sort') || 'updated'; return K.db.all('docs').sort(m === 'title' ? (a, b) => (a.title || '').localeCompare(b.title || '') : m === 'created' ? (a, b) => b.created - a.created : m === 'words' ? (a, b) => ((b.text || '').split(' ').length - (a.text || '').split(' ').length) : (a, b) => b.updated - a.updated).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)); },
        row: (d) => '<div class="lr-t">' + (d.pinned ? K.icon('pin') : '') + esc(d.title || 'Untitled') + '</div><div class="lr-s">' + U.ago(d.updated) + ' · ' + ((d.text || '').match(/\S+/g) || []).length + ' words' + (d.goal ? ' of ' + d.goal : '') + ' ' + UI.tagsHtml(d.tags) + '</div><div class="lr-p">' + esc((d.text || '').slice(0, 140)) + '</div>',
        listTools: (box) => { const so = U.h('<select class="inp sm" title="Sort documents" aria-label="Sort documents" style="width:auto"><option value="updated">Recent</option><option value="created">Newest</option><option value="title">A–Z</option><option value="words">Longest</option></select>'); so.value = localStorage.getItem('gsd-docs-sort') || 'updated'; so.onchange = () => { localStorage.setItem('gsd-docs-sort', so.value); K.shell.render(); }; box.appendChild(so); const t = U.h('<button class="icon-btn" title="New from template">' + K.icon('copy') + '</button>'); t.onclick = fromTemplate; box.appendChild(t); const b = U.h('<button class="icon-btn" title="Import .txt, .md or .html">' + K.icon('upload') + '</button>'); b.onclick = importDoc; box.appendChild(b); },
        detail: (det, d, ctx) => { cleanup = detail(det, d, ctx); }
      });
      return () => cleanup && cleanup();
    },
    docTitle: (id) => { const d = K.db.get('docs', id); return d ? d.title || 'Untitled' : ''; },
    commands: [
      { title: 'Import document (txt, md, html)', icon: 'upload', run: importDoc },
      { title: 'New document from template', icon: 'copy', run: () => { K.shell.go('docs'); setTimeout(fromTemplate, 0); } },
      { title: 'Export document as Word (.docx)', icon: 'download', when: () => K.shell.route.app === 'docs' && K.db.get('docs', K.shell.route.id), run: () => exportDoc(K.db.get('docs', K.shell.route.id), 'docx') },
      { title: 'Export document as PDF', icon: 'download', when: () => K.shell.route.app === 'docs' && K.db.get('docs', K.shell.route.id), run: () => exportDoc(K.db.get('docs', K.shell.route.id), 'pdf') }
    ]
  });
  K.apps.docs.exportDoc = exportDoc;
})();

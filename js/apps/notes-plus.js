/* Notes Plus: 100 tools for the Markdown note editor. Works on the selected text, or on the whole note when nothing is selected. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc, EP = K.edPlus, H = EP.h, { N, T, S, C } = H;
  const A = 'notes';
  EP.def(A, 'Notes', [['Format', 'Format text', 'edit'], ['Lines', 'Lines', 'list'], ['Structure', 'Structure', 'board'], ['Tasks', 'Lists and tasks', 'tasks'], ['Links', 'Links and tags', 'link'], ['Find', 'Find and replace', 'search'], ['Insert', 'Insert', 'plus'], ['Analyze', 'Analyze', 'chart'], ['Note', 'Note and export', 'download']], () => {
    const x = {};
    x.ta = () => document.querySelector('.view-notes .note-src');
    x.id = () => K.shell.route.id;
    x.note = () => K.db.get('notes', x.id());
    x.val = () => x.ta().value;
    x.set = (v) => {
      const ta = x.ta(); if (ta.readOnly) { UI.toast('This note is locked', { error: true }); return false; }
      ta.focus(); ta.select(); let ok = false;
      try { ok = document.execCommand('insertText', false, v); } catch (e) { ok = false; }
      if (!ok || ta.value !== v) { ta.value = v; ta.dispatchEvent(new Event('input', { bubbles: true })); }
      return true;
    };
    x.range = () => { const ta = x.ta(), a = ta.selectionStart, b = ta.selectionEnd; return a === b ? [0, ta.value.length] : [a, b]; };
    x.hasSel = () => { const ta = x.ta(); return ta.selectionStart !== ta.selectionEnd; };
    x.part = () => { const [a, b] = x.range(); return x.val().slice(a, b); };
    x.put = (txt) => { const [a, b] = x.range(), v = x.val(); return x.set(v.slice(0, a) + txt + v.slice(b)); };
    x.map = (fn, msg) => { const t = x.part(), o = fn(t); if (o === t) return UI.toast('Nothing to change'); if (x.put(o) && msg) UI.toast(msg); };
    x.lines = (fn, msg) => x.map((t) => fn(t.split('\n')).join('\n'), msg);
    x.wrap = (a, z) => { const ta = x.ta(), s0 = ta.selectionStart, s1 = ta.selectionEnd, v = x.val(); if (s0 === s1) return UI.toast('Select some text first'); x.set(v.slice(0, s0) + a + v.slice(s0, s1) + z + v.slice(s1)); };
    x.append = (txt) => { const v = x.val(); x.set(v + (v && !v.endsWith('\n') ? '\n' : '') + txt); };
    x.insert = (txt) => { const ta = x.ta(), s0 = ta.selectionStart, s1 = ta.selectionEnd, v = x.val(); x.set(v.slice(0, s0) + txt + v.slice(s1)); };
    return x;
  });
  const add = (c, l, i, f) => EP.add(A, c, l, i, f), ask = (c, l, i, fl, f) => EP.ask(A, c, l, i, fl, f);
  const now = () => { const d = new Date(); return U.today() + ' ' + H.pad(d.getHours()) + ':' + H.pad(d.getMinutes()); };
  const HEAD = /^(#{1,6})\s+(.*)$/;

  /* ---- Format (1-14) ---- */
  add('Format', 'Bold selection', 'edit', (x) => x.wrap('**', '**'));
  add('Format', 'Italic selection', 'edit', (x) => x.wrap('_', '_'));
  add('Format', 'Strikethrough selection', 'edit', (x) => x.wrap('~~', '~~'));
  add('Format', 'Inline code', 'code', (x) => x.wrap('`', '`'));
  add('Format', 'Highlight selection (==text==)', 'edit', (x) => x.wrap('==', '=='));
  add('Format', 'Make selection a wiki link', 'link', (x) => x.wrap('[[', ']]'));
  ask('Format', 'Make selection a web link…', 'link', [T('u', 'Address', 'https://')], (v, x) => { const a = x.ta().selectionStart, b = x.ta().selectionEnd, t = x.val().slice(a, b) || v.u; x.set(x.val().slice(0, a) + '[' + t + '](' + v.u + ')' + x.val().slice(b)); });
  add('Format', 'UPPER CASE', 'edit', (x) => x.map((t) => t.toUpperCase(), 'Upper case'));
  add('Format', 'lower case', 'edit', (x) => x.map((t) => t.toLowerCase(), 'Lower case'));
  add('Format', 'Title Case', 'edit', (x) => x.map(H.title, 'Title case'));
  add('Format', 'Sentence case', 'edit', (x) => x.map(H.sentence, 'Sentence case'));
  add('Format', 'Remove Markdown formatting', 'eraser', (x) => x.map((t) => t.replace(/^#{1,6}\s+/gm, '').replace(/(\*\*|__|~~|==)(.+?)\1/g, '$2').replace(/(\*|_)(.+?)\1/g, '$2').replace(/`([^`]+)`/g, '$1').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[\[([^\]]+)\]\]/g, '$1').replace(/^>\s?/gm, ''), 'Formatting removed'));
  add('Format', 'Curl quotes', 'edit', (x) => x.map((t) => t.replace(/(^|[\s(\[{—])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s(\[{—])'/g, '$1‘').replace(/'/g, '’'), 'Quotes curled'));
  add('Format', 'Straighten quotes', 'edit', (x) => x.map((t) => t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'"), 'Quotes straightened'));

  /* ---- Lines (15-28) ---- */
  add('Lines', 'Sort lines A to Z', 'sort', (x) => x.lines((l) => l.slice().sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), 'Sorted'));
  add('Lines', 'Sort lines Z to A', 'sort', (x) => x.lines((l) => l.slice().sort((a, b) => b.localeCompare(a, undefined, { numeric: true })), 'Sorted'));
  add('Lines', 'Sort lines by length', 'sort', (x) => x.lines((l) => l.slice().sort((a, b) => a.length - b.length), 'Sorted by length'));
  add('Lines', 'Reverse the order of lines', 'refresh', (x) => x.lines((l) => l.slice().reverse(), 'Reversed'));
  add('Lines', 'Shuffle lines', 'shuffle', (x) => x.lines((l) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, 'Shuffled'));
  add('Lines', 'Remove duplicate lines', 'filter', (x) => x.lines((l) => { const s = new Set(); return l.filter((a) => !a.trim() || (s.has(a) ? false : s.add(a))); }, 'Duplicates removed'));
  add('Lines', 'Remove blank lines', 'trash', (x) => x.lines((l) => l.filter((a) => a.trim()), 'Blank lines removed'));
  add('Lines', 'Collapse repeated blank lines', 'trash', (x) => x.map((t) => t.replace(/\n{3,}/g, '\n\n'), 'Blank lines collapsed'));
  add('Lines', 'Trim spaces at line ends', 'eraser', (x) => x.lines((l) => l.map((a) => a.replace(/[ \t]+$/, '')), 'Trimmed'));
  add('Lines', 'Number the lines', 'hash', (x) => x.lines((l) => l.map((a, i) => (a.trim() ? i + 1 + '. ' + a : a)), 'Numbered'));
  add('Lines', 'Remove numbers from line starts', 'hash', (x) => x.lines((l) => l.map((a) => a.replace(/^\s*\d+[.)]\s+/, '')), 'Numbers removed'));
  add('Lines', 'Join lines into one paragraph', 'down', (x) => x.map((t) => t.split('\n').map((a) => a.trim()).filter(Boolean).join(' '), 'Joined'));
  add('Lines', 'Put each sentence on its own line', 'list', (x) => x.map((t) => t.replace(/([.!?])\s+(?=\S)/g, '$1\n'), 'Sentences split'));
  ask('Lines', 'Wrap lines at a width…', 'expand', [N('w', 'Characters per line', 80)], (v, x) => x.map((t) => t.split('\n\n').map((p) => { const w = Math.max(10, v.w), out = []; let cur = ''; p.replace(/\n/g, ' ').split(/\s+/).forEach((word) => { if ((cur + ' ' + word).trim().length > w && cur) { out.push(cur); cur = word; } else cur = (cur + ' ' + word).trim(); }); if (cur) out.push(cur); return out.join('\n'); }).join('\n\n'), 'Wrapped'));

  /* ---- Structure (29-40) ---- */
  const heads = (t, fn) => t.split('\n').map((l) => { const m = HEAD.exec(l); return m ? fn(m[1].length, m[2]) : l; }).join('\n');
  add('Structure', 'Demote all headings', 'down', (x) => x.map((t) => heads(t, (n, s) => '#'.repeat(Math.min(6, n + 1)) + ' ' + s), 'Headings demoted'));
  add('Structure', 'Promote all headings', 'up', (x) => x.map((t) => heads(t, (n, s) => '#'.repeat(Math.max(1, n - 1)) + ' ' + s), 'Headings promoted'));
  add('Structure', 'Number the headings (1, 1.1, 1.2)', 'hash', (x) => { const c = [0, 0, 0, 0, 0, 0]; x.map((t) => heads(t, (n, s) => { c[n - 1]++; for (let i = n; i < 6; i++) c[i] = 0; return '#'.repeat(n) + ' ' + c.slice(0, n).filter((v, i) => v || i === n - 1).join('.') + ' ' + s.replace(/^\d+(\.\d+)*\.?\s+/, ''); }), 'Headings numbered'); });
  add('Structure', 'Remove heading numbers', 'hash', (x) => x.map((t) => heads(t, (n, s) => '#'.repeat(n) + ' ' + s.replace(/^\d+(\.\d+)*\.?\s+/, '')), 'Numbers removed'));
  add('Structure', 'Turn headings into bold lines', 'edit', (x) => x.map((t) => heads(t, (n, s) => '**' + s + '**'), 'Headings are now bold lines'));
  add('Structure', 'Turn bold-only lines into headings', 'edit', (x) => x.map((t) => t.replace(/^\*\*([^*\n]+)\*\*\s*$/gm, '## $1'), 'Bold lines are now headings'));
  add('Structure', 'Update the table of contents', 'list', (x) => { const v = x.val(); const body = v.replace(/^\*\*Contents\*\*\n\n(?:[ ]*- .*\n?)+\n*/m, ''); const toc = (body.match(/^#{1,3}\s+.+$/gm) || []).map((h) => '  '.repeat(h.match(/^#+/)[0].length - 1) + '- ' + h.replace(/^#+\s+/, '')).join('\n'); if (!toc) return UI.toast('Add some # headings first'); x.set('**Contents**\n\n' + toc + '\n\n' + body); });
  add('Structure', 'Indent selected lines', 'right', (x) => x.lines((l) => l.map((a) => (a.trim() ? '  ' + a : a)), 'Indented'));
  add('Structure', 'Outdent selected lines', 'left', (x) => x.lines((l) => l.map((a) => a.replace(/^( {1,2}|\t)/, '')), 'Outdented'));
  add('Structure', 'Quote the selected lines', 'quote', (x) => x.lines((l) => l.map((a) => '> ' + a), 'Quoted'));
  add('Structure', 'Remove quote marks from lines', 'quote', (x) => x.lines((l) => l.map((a) => a.replace(/^>\s?/, '')), 'Unquoted'));
  add('Structure', 'Wrap in a code block', 'code', (x) => x.map((t) => '```\n' + t.replace(/\n$/, '') + '\n```\n', 'Wrapped in a code block'));

  /* ---- Lists and tasks (41-52) ---- */
  const TASK = /^(\s*[-*+]\s)\[( |x|X)\]/;
  add('Tasks', 'Check every task', 'check', (x) => x.map((t) => t.replace(/^(\s*[-*+]\s)\[ \]/gm, '$1[x]'), 'All tasks checked'));
  add('Tasks', 'Uncheck every task', 'check', (x) => x.map((t) => t.replace(/^(\s*[-*+]\s)\[[xX]\]/gm, '$1[ ]'), 'All tasks unchecked'));
  add('Tasks', 'Remove completed tasks', 'trash', (x) => x.lines((l) => l.filter((a) => !/^\s*[-*+]\s\[[xX]\]/.test(a)), 'Completed tasks removed'));
  add('Tasks', 'Move completed tasks to the bottom', 'down', (x) => x.lines((l) => { const done = l.filter((a) => /^\s*[-*+]\s\[[xX]\]/.test(a)); return l.filter((a) => !done.includes(a)).concat(done); }, 'Completed tasks moved'));
  add('Tasks', 'Sort tasks: open first', 'sort', (x) => x.lines((l) => { const t = l.filter((a) => TASK.test(a)), o = l.filter((a) => !TASK.test(a)); return o.concat(t.filter((a) => /\[ \]/.test(a)), t.filter((a) => !/\[ \]/.test(a))); }, 'Tasks sorted'));
  add('Tasks', 'Turn bullets into tasks', 'check', (x) => x.lines((l) => l.map((a) => (/^\s*[-*+]\s(?!\[)/.test(a) ? a.replace(/^(\s*[-*+]\s)/, '$1[ ] ') : a)), 'Bullets are now tasks'));
  add('Tasks', 'Turn tasks back into bullets', 'list', (x) => x.lines((l) => l.map((a) => a.replace(/^(\s*[-*+]\s)\[( |x|X)\]\s?/, '$1')), 'Tasks are now bullets'));
  add('Tasks', 'Turn bullets into a numbered list', 'hash', (x) => x.lines((l) => { let n = 0; return l.map((a) => (/^\s*[-*+]\s/.test(a) ? a.replace(/^(\s*)[-*+]\s/, '$1' + ++n + '. ') : a)); }, 'Numbered list'));
  add('Tasks', 'Turn a numbered list into bullets', 'list', (x) => x.lines((l) => l.map((a) => a.replace(/^(\s*)\d+[.)]\s/, '$1- ')), 'Bullet list'));
  add('Tasks', 'Task progress', 'chart', (x) => { const v = x.val(), all = (v.match(/^\s*[-*+]\s\[( |x|X)\]/gm) || []).length, done = (v.match(/^\s*[-*+]\s\[[xX]\]/gm) || []).length; H.report('Task progress', all ? H.kv([['Tasks', all], ['Done', done], ['Open', all - done], ['Complete', Math.round((done / all) * 100) + '%']]) : '<p>No tasks in this note.</p>'); });
  add('Tasks', 'Copy the open tasks', 'copy', (x) => { const l = (x.val().match(/^\s*[-*+]\s\[ \]\s+.+$/gm) || []); if (!l.length) return UI.toast('No open tasks'); H.copy(l.map((a) => a.trim()).join('\n')); });
  add('Tasks', 'Create tasks from the selected lines', 'tasks', (x) => { const t = x.hasSel() ? x.part() : ''; const items = t.split('\n').map((a) => a.replace(/^\s*(?:[-*+]\s(?:\[[ xX]\]\s)?|\d+[.)]\s)?/, '').trim()).filter(Boolean); if (!items.length) return UI.toast('Select some lines first'); K.db.batch('Tasks from note', () => items.forEach((s) => { const tk = K.apps.tasks.addTask(K.parseQuickTask(s)); K.db.link('notes:' + x.id(), 'tasks:' + tk.id); })); UI.toast(items.length + ' tasks created'); });

  /* ---- Links and tags (53-62) ---- */
  const wikis = (v) => Array.from(new Set((v.match(/\[\[([^\]\n]+)\]\]/g) || []).map((s) => s.slice(2, -2).trim())));
  add('Links', 'List the wiki links', 'link', (x) => { const l = wikis(x.val()); H.report(l.length + ' wiki links', l.length ? '<p>' + l.map((t) => esc(t) + (K.findByTitle(t) ? '' : ' <em class="muted">(missing)</em>')).join('<br>') + '</p>' : '<p>No [[wiki links]].</p>'); });
  add('Links', 'List the broken wiki links', 'alert', (x) => { const l = wikis(x.val()).filter((t) => !K.findByTitle(t)); H.report(l.length + ' broken links', l.length ? '<p>' + l.map(esc).join('<br>') + '</p>' : '<p>Every link points to something.</p>'); });
  add('Links', 'Create notes for the broken links', 'plus', async (x) => { const l = wikis(x.val()).filter((t) => !K.findByTitle(t)); if (!l.length) return UI.toast('No broken links'); if (!(await UI.confirm('Create ' + l.length + ' empty notes?', { ok: 'Create' }))) return; K.db.batch('Create linked notes', () => l.forEach((t) => H.mk('notes', { title: t, body: '' }, 'Create note'))); UI.toast(l.length + ' notes created'); });
  add('Links', 'Turn bare web addresses into links', 'link', (x) => x.map((t) => t.replace(/(^|[\s(])(https?:\/\/[^\s)<>]+)/g, (m, a, u) => a + '[' + u.replace(/^https?:\/\//, '') + '](' + u + ')'), 'Addresses are now links'));
  add('Links', 'List every web address', 'link', (x) => { const l = Array.from(new Set(x.val().match(/https?:\/\/[^\s)<>\]]+/g) || [])); H.report(l.length + ' web addresses', l.length ? '<p>' + l.map(esc).join('<br>') + '</p>' : '<p>None found.</p>'); });
  add('Links', 'List the #hashtags in the text', 'tag', (x) => { const m = {}; (x.val().match(/(^|\s)#[\p{L}][\p{L}\p{N}_-]*/gu) || []).forEach((t) => { t = t.trim().slice(1).toLowerCase(); m[t] = (m[t] || 0) + 1; }); const e = Object.entries(m); H.report('Hashtags', e.length ? H.bar(e.sort((a, b) => b[1] - a[1])) : '<p>No #hashtags.</p>'); });
  add('Links', 'Add the #hashtags to this note’s tags', 'tag', (x) => { const t = Array.from(new Set((x.val().match(/(^|\s)#[\p{L}][\p{L}\p{N}_-]*/gu) || []).map((s) => s.trim().slice(1).toLowerCase()))); if (!t.length) return UI.toast('No #hashtags'); const n = x.note(); K.db.update('notes', n.id, { tags: Array.from(new Set((n.tags || []).concat(t))) }, { label: 'Tags from text' }); H.rerender(); UI.toast(t.length + ' tags added'); });
  add('Links', 'Use the headings as tags', 'tag', (x) => { const t = Array.from(new Set((x.val().match(/^#{1,3}\s+.+$/gm) || []).map((h) => h.replace(/^#+\s+/, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')).filter((s) => s && s.length < 24))); if (!t.length) return UI.toast('No headings'); const n = x.note(); K.db.update('notes', n.id, { tags: Array.from(new Set((n.tags || []).concat(t))) }, { label: 'Tags from headings' }); H.rerender(); UI.toast(t.length + ' tags added'); });
  add('Links', 'Clear all tags on this note', 'trash', (x) => { K.db.update('notes', x.id(), { tags: [] }, { label: 'Clear tags' }); H.rerender(); });
  add('Links', 'Notes that link here', 'link', (x) => { const n = x.note(), t = (n.title || '').toLowerCase(); const l = K.db.all('notes').filter((o) => o.id !== n.id && (o.body || '').toLowerCase().includes('[[' + t + ']]')); H.report(l.length + ' notes link here', l.length ? '<p>' + l.map((o) => '<a href="#/notes/' + o.id + '">' + esc(o.title || 'Untitled') + '</a>').join(' · ') + '</p>' : '<p>No other note links to this one.</p>'); });

  /* ---- Find and replace (63-70) ---- */
  ask('Find', 'Regular expression replace…', 'search', [T('f', 'Pattern'), T('r', 'Replace with'), C('i', 'Ignore case', true)], (v, x) => { let re; try { re = new RegExp(v.f, v.i ? 'gi' : 'g'); } catch (e) { return '<p>That pattern is not valid.</p>'; } let n = 0; x.map((t) => t.replace(re, (...a) => { n++; return v.r.replace(/\$(\d)/g, (m, d) => (typeof a[+d] === 'string' ? a[+d] : '')); })); UI.toast(n + ' replaced'); });
  ask('Find', 'Replace a whole word…', 'search', [T('f', 'Word'), T('r', 'Replace with'), C('c', 'Match case')], (v, x) => { if (!v.f) return; const re = new RegExp('(?<![\\p{L}\\p{N}_])' + H.re(v.f) + '(?![\\p{L}\\p{N}_])', v.c ? 'gu' : 'giu'); let n = 0; x.map((t) => t.replace(re, () => { n++; return v.r; })); UI.toast(n + ' replaced'); });
  ask('Find', 'Count a word or phrase…', 'hash', [T('f', 'Word or phrase'), C('c', 'Match case')], (v, x) => { if (!v.f) return '<p>Enter something to count.</p>'; const n = (x.val().match(new RegExp(H.re(v.f), v.c ? 'g' : 'gi')) || []).length; return H.kv([['Occurrences', n], ['Lines containing it', x.val().split('\n').filter((l) => (v.c ? l : l.toLowerCase()).includes(v.c ? v.f : v.f.toLowerCase())).length]]); });
  ask('Find', 'List the lines that contain…', 'search', [T('f', 'Text')], (v, x) => { const l = x.val().split('\n').map((s, i) => [i + 1, s]).filter((p) => p[1].toLowerCase().includes(v.f.toLowerCase())); return l.length ? H.tbl(['Line', 'Text'], l.slice(0, 200).map((p) => [p[0], esc(p[1])])) : '<p>No lines match.</p>'; });
  ask('Find', 'Delete the lines that contain…', 'trash', [T('f', 'Text')], (v, x) => { if (!v.f) return; const f = v.f.toLowerCase(); let n = 0; x.lines((l) => l.filter((a) => (a.toLowerCase().includes(f) ? (n++, false) : true))); UI.toast(n + ' lines deleted'); });
  ask('Find', 'Keep only the lines that contain…', 'filter', [T('f', 'Text')], (v, x) => { if (!v.f) return; const f = v.f.toLowerCase(); x.lines((l) => l.filter((a) => a.toLowerCase().includes(f))); });
  ask('Find', 'Highlight every match…', 'edit', [T('f', 'Text')], (v, x) => { if (!v.f) return; let n = 0; x.map((t) => t.replace(new RegExp(H.re(v.f), 'gi'), (m) => { n++; return '==' + m + '=='; })); UI.toast(n + ' highlighted'); });
  add('Find', 'Remove all highlights', 'eraser', (x) => x.map((t) => t.replace(/==([^=\n]+)==/g, '$1'), 'Highlights removed'));

  /* ---- Insert (71-84) ---- */
  add('Insert', 'Today’s date', 'calendar', (x) => x.insert(U.today()));
  add('Insert', 'Current time', 'clock', (x) => x.insert(H.pad(new Date().getHours()) + ':' + H.pad(new Date().getMinutes())));
  add('Insert', 'Date and time', 'calendar', (x) => x.insert(now()));
  add('Insert', 'Long date (Friday 27 November 2026)', 'calendar', (x) => x.insert(new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })));
  add('Insert', 'Week number', 'calendar', (x) => { const d = new Date(); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); x.insert(t.getUTCFullYear() + '-W' + H.pad(Math.ceil(((t - y) / 864e5 + 1) / 7))); });
  add('Insert', 'Horizontal rule', 'minus', (x) => x.insert('\n\n---\n\n'));
  ask('Insert', 'Table…', 'table', [N('r', 'Rows', 3), N('c', 'Columns', 3)], (v, x) => { const r = Math.min(30, Math.max(1, v.r)), c = Math.min(10, Math.max(1, v.c)); const row = (f) => '| ' + Array.from({ length: c }, (_, i) => f(i)).join(' | ') + ' |'; x.insert('\n' + [row((i) => 'Column ' + (i + 1)), row(() => '---')].concat(Array.from({ length: r }, () => row(() => ' '))).join('\n') + '\n'); });
  ask('Insert', 'Checklist of N items…', 'check', [N('n', 'Items', 5)], (v, x) => x.insert(Array.from({ length: Math.min(50, Math.max(1, v.n)) }, () => '- [ ] ').join('\n') + '\n'));
  ask('Insert', 'Code block…', 'code', [T('l', 'Language', 'js')], (v, x) => x.insert('\n```' + v.l + '\n\n```\n'));
  add('Insert', 'Callout (> [!note])', 'alert', (x) => x.insert('\n> **Note:** \n'));
  add('Insert', 'Collapsible details block', 'down', (x) => x.insert('\n<details>\n<summary>Summary</summary>\n\nDetails here.\n\n</details>\n'));
  add('Insert', 'Meeting block', 'meeting', (x) => x.insert('\n**Date:** ' + U.today() + '\n**Attendees:** \n\n## Agenda\n- \n\n## Decisions\n- \n\n## Actions\n- [ ] \n'));
  add('Insert', 'Daily log entry', 'journal', (x) => x.append('\n### ' + now() + '\n\n'));
  ask('Insert', 'Lorem ipsum…', 'pen', [N('n', 'Paragraphs', 2)], (v, x) => x.insert(Array.from({ length: Math.min(10, Math.max(1, v.n)) }, (_, i) => H.LOREM.slice(i % 2, (i % 2) + 3).join(' ')).join('\n\n') + '\n'));

  /* ---- Analyze (85-94) ---- */
  add('Analyze', 'Statistics', 'chart', (x) => { const t = x.val(), w = H.words(t); H.report('Note statistics', H.kv([['Words', w.length], ['Characters', t.length], ['Characters without spaces', t.replace(/\s/g, '').length], ['Sentences', H.sentences(t).length], ['Paragraphs', t.split(/\n\s*\n/).filter((s) => s.trim()).length], ['Lines', t.split('\n').length], ['Unique words', new Set(w.map((s) => s.toLowerCase())).size], ['Reading time', Math.max(1, Math.round(w.length / 220)) + ' min'], ['Speaking time', Math.max(1, Math.round(w.length / 130)) + ' min']])); });
  add('Analyze', 'Readability', 'chart', (x) => { const t = x.val(), f = H.flesch(t); H.report('Readability', H.kv([['Flesch reading ease', f], ['Level', f >= 70 ? 'Easy' : f >= 50 ? 'Fairly hard' : 'Hard'], ['Average sentence', H.rd(H.words(t).length / Math.max(1, H.sentences(t).length), 1) + ' words']])); });
  add('Analyze', 'Most used words', 'chart', (x) => H.report('Most used words', H.bar(H.top(x.val(), 20))));
  add('Analyze', 'Repeated words in a row', 'alert', (x) => { const l = []; x.val().split('\n').forEach((s, i) => { const m = s.match(/\b(\p{L}+)\s+\1\b/giu); if (m) l.push([i + 1, esc(m.join(', '))]); }); H.report('Repeated words', l.length ? H.tbl(['Line', 'Words'], l) : '<p>No repeated words.</p>'); });
  add('Analyze', 'Longest sentences', 'list', (x) => { const l = H.sentences(x.val()).map((s) => [H.words(s).length, s]).sort((a, b) => b[0] - a[0]).slice(0, 10); H.report('Longest sentences', l.length ? H.tbl(['Words', 'Sentence'], l.map((p) => [p[0], esc(p[1].slice(0, 200))])) : '<p>No sentences.</p>'); });
  add('Analyze', 'Lines longer than 100 characters', 'expand', (x) => { const l = x.val().split('\n').map((s, i) => [i + 1, s]).filter((p) => p[1].length > 100); H.report(l.length + ' long lines', l.length ? H.tbl(['Line', 'Length'], l.slice(0, 100).map((p) => [p[0], p[1].length])) : '<p>No long lines.</p>'); });
  add('Analyze', 'Outline with word counts', 'list', (x) => { const parts = x.val().split(/^(?=#{1,6}\s)/m).filter((s) => HEAD.test(s)); H.report('Outline', parts.length ? H.tbl(['Heading', 'Words'], parts.map((s) => { const m = HEAD.exec(s.split('\n')[0]); return ['&nbsp;'.repeat((m[1].length - 1) * 2) + esc(m[2]), H.words(s.split('\n').slice(1).join(' ')).length]; })) : '<p>No headings.</p>'); });
  add('Analyze', 'Sentence length chart', 'chart', (x) => { const b = { '1-5': 0, '6-10': 0, '11-15': 0, '16-20': 0, '21-30': 0, '31+': 0 }; H.sentences(x.val()).forEach((s) => { const n = H.words(s).length; b[n <= 5 ? '1-5' : n <= 10 ? '6-10' : n <= 15 ? '11-15' : n <= 20 ? '16-20' : n <= 30 ? '21-30' : '31+']++; }); H.report('Sentence lengths', H.bar(Object.entries(b))); });
  add('Analyze', 'Possible passive voice', 'alert', (x) => { const l = H.sentences(x.val()).filter((s) => /\b(is|are|was|were|been|being|be)\s+\w+(ed|en)\b/i.test(s)); H.report(l.length + ' possible passive sentences', l.length ? '<p>' + l.slice(0, 40).map(esc).join('<br><br>') + '</p>' : '<p>None found.</p>'); });
  add('Analyze', 'Weak and filler words', 'alert', (x) => { const re = /\b(very|really|just|quite|actually|basically|literally|simply|somewhat|perhaps|maybe|things?|stuff)\b/gi, m = {}; (x.val().match(re) || []).forEach((w) => { w = w.toLowerCase(); m[w] = (m[w] || 0) + 1; }); const e = Object.entries(m).sort((a, b) => b[1] - a[1]); H.report('Weak words', e.length ? H.bar(e) : '<p>None found.</p>'); });

  /* ---- Note and export (95-100) ---- */
  add('Note', 'Duplicate this note', 'copy', (x) => { const n = x.note(), d = H.mk('notes', { title: (n.title || 'Note') + ' copy', body: x.val(), tags: (n.tags || []).slice() }, 'Duplicate note'); location.hash = '#/notes/' + d.id; });
  add('Note', 'Split into notes at each ## heading', 'board', async (x) => { const parts = x.val().split(/^(?=##\s)/m).filter((s) => /^##\s/.test(s)); if (parts.length < 2) return UI.toast('Needs at least two ## headings'); if (!(await UI.confirm('Create ' + parts.length + ' new notes from the ## sections? This note is kept.', { ok: 'Split' }))) return; K.db.batch('Split note', () => parts.forEach((p) => { const t = p.split('\n')[0].replace(/^##\s+/, ''); H.mk('notes', { title: t, body: p.split('\n').slice(1).join('\n').trim() }, 'Split note'); })); UI.toast(parts.length + ' notes created'); });
  add('Note', 'Set the title from the first heading', 'edit', (x) => { const m = /^#{1,6}\s+(.+)$/m.exec(x.val()); if (!m) return UI.toast('No heading found'); K.db.update('notes', x.id(), { title: m[1].trim() }, { label: 'Title from heading' }); H.rerender(); });
  add('Note', 'Insert text from another note…', 'link', async (x) => { const o = K.db.all('notes').filter((n) => n.id !== x.id()); if (!o.length) return UI.toast('No other notes'); const v = await UI.form({ title: 'Insert from', ok: 'Insert', fields: [S('n', 'Note', o.map((n) => [n.id, n.title || 'Untitled']))] }); if (v) x.insert('\n' + (K.db.get('notes', v.n).body || '') + '\n'); });
  add('Note', 'Copy as HTML', 'copy', (x) => H.copy(U.sanitizeHtml(K.md.toHtml(x.val()))));
  add('Note', 'Export as plain text (.txt)', 'download', (x) => { const n = x.note(); H.dl(U.safeName(n.title || 'note') + '.txt', (n.title || '') + '\n\n' + x.val().replace(/^#{1,6}\s+/gm, '').replace(/(\*\*|__|~~|==)(.+?)\1/g, '$2').replace(/\[\[([^\]]+)\]\]/g, '$1')); });
  EP.apps[A].lib = { now, HEAD, heads, TASK, wikis };
})();

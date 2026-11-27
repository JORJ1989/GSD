/* Notes Plus 2: 100 more tools for the note editor, including import from Word, OpenDocument, RTF, HTML, Markdown, text, PowerPoint and Excel.
   Tools work on the selected text, or on the whole note when nothing is selected. Every change can be undone with the editor's undo. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc, EP = K.edPlus, H = EP.h, { N, T, S, C } = H;
  const A = 'notes', L = EP.apps[A].lib, { now, HEAD, heads, TASK, wikis } = L;
  const add = (c, l, i, f) => EP.add(A, c, l, i, f), ask = (c, l, i, fl, f) => EP.ask(A, c, l, i, fl, f);
  [['Import', 'Import a file', 'upload', true], ['Write', 'Format 2', 'edit'], ['Rows', 'Lines 2', 'list'], ['Outline', 'Sections and headings', 'board'], ['Todo', 'Tasks 2', 'tasks'], ['Linking', 'Links 2', 'link'], ['Search', 'Find 2', 'search'], ['Put', 'Insert 2', 'plus'], ['Review', 'Check the writing', 'check'], ['Out', 'Copy and export 2', 'download']].forEach((c) => EP.cat(A, c[0], c[1], c[2], c[3]));
  const IMP = () => K.imp;
  const word = (t) => H.words(t).length;
  const lines = (x, fn, msg) => x.lines(fn, msg);
  const isoDay = (d) => d.getFullYear() + '-' + H.pad(d.getMonth() + 1) + '-' + H.pad(d.getDate());
  const needSel = (x) => (x.hasSel() ? true : (UI.toast('Select some text first'), false));
  const body = (x) => x.val();
  const sectionsOf = (v) => { const Ls = v.split('\n'), out = []; Ls.forEach((l, i) => { const m = HEAD.exec(l); if (m) out.push({ i, lvl: m[1].length, t: m[2] }); }); return { Ls, out }; };
  const range = (Ls, out, k) => { const s = out[k]; let e = Ls.length; for (let j = k + 1; j < out.length; j++) if (out[j].lvl <= s.lvl) { e = out[j].i; break; } return [s.i, e]; };
  const here = (x) => { const v = x.val(), ln = v.slice(0, x.ta().selectionStart).split('\n').length - 1, S2 = sectionsOf(v); let k = -1; S2.out.forEach((s, j) => { if (s.i <= ln) k = j; }); return Object.assign(S2, { k, v }); };
  const loadNote = async (multi) => { const fs = await IMP().pick('notes', multi); if (!fs || !fs.length) return []; const out = []; for (const f of fs) { const r = await IMP().load(f, 'notes'); if (r && r.body != null) out.push(r); } return out; };
  const newNote = (title, text) => K.db.create('notes', { title: title || 'Untitled', body: text, tags: [] }, { label: 'New note from editor' });

  /* ---- Import (1-8) ---- */
  add('Import', 'Import files as new notes…', 'upload', () => IMP().importNew('notes'));
  add('Import', 'Add files at the end of this note…', 'down', async (x) => { const r = await loadNote(true); if (!r.length) return; x.append(r.map((n) => (r.length > 1 ? '## ' + n.title + '\n\n' : '') + n.body.trim()).join('\n\n')); UI.toast('Added ' + r.length + (r.length === 1 ? ' file' : ' files')); });
  add('Import', 'Insert a file at the cursor…', 'upload', async (x) => { const r = await loadNote(false); if (!r.length) return; x.insert(r[0].body.trim() + '\n'); UI.toast('Inserted ' + r[0].title); });
  add('Import', 'Import a file and replace this note…', 'refresh', async (x) => { const r = await loadNote(false); if (!r.length) return; if (!(await UI.confirm('Replace the whole note with ' + r[0].title + '? You can undo this.'))) return; x.set(r[0].body.trim() + '\n'); });
  add('Import', 'Import a presentation as an outline…', 'slides', async (x) => { const f = (await IMP().pick('slides', false))[0]; if (!f) return; const r = await IMP().load(f, 'slides'); if (!r) return; x.insert(r.slides.map((s) => '## ' + (s.title || '(untitled)') + '\n\n' + [s.body, s.body2].filter(Boolean).join('\n\n') + (s.notes ? '\n\n> ' + s.notes.replace(/\n/g, '\n> ') : '')).join('\n\n') + '\n'); UI.toast('Inserted ' + r.slides.length + ' slides as an outline'); });
  add('Import', 'Import a spreadsheet as a Markdown table…', 'table', async (x) => { const f = (await IMP().pick('sheets', false))[0]; if (!f) return; const r = await IMP().load(f, 'sheets'); if (!r) return; const rows = IMP().sheetRows(r.sheets[0]).slice(0, 200).map((q) => q.map((c) => String(c == null ? '' : c).replace(/\|/g, '\\|').replace(/\n/g, ' '))); if (!rows.length) return UI.toast('The sheet is empty'); x.insert('| ' + rows[0].join(' | ') + ' |\n|' + rows[0].map(() => ' --- ').join('|') + '|\n' + rows.slice(1).map((q) => '| ' + q.join(' | ') + ' |').join('\n') + '\n'); UI.toast('Inserted ' + rows.length + ' rows from ' + r.sheets[0].name); });
  ask('Import', 'Paste HTML and convert it to Markdown…', 'code', [T('h', 'Paste HTML or a copied web page source', '', 9)], (v, x) => { if (!v.h.trim()) return UI.toast('Paste something first'); x.insert(K.md.fromHtml(U.sanitizeHtml(v.h)).trim() + '\n'); });
  add('Import', 'Which file types can be imported?', 'info', () => H.report('Import formats', '<p>' + esc(IMP().formats.notes) + '.</p><p>Word, OpenDocument and RTF files keep headings, bold, italic, links, lists and tables, which become Markdown. Presentations and spreadsheets can be inserted as an outline or a table. Pictures are not kept in notes, and old .doc files must be saved as .docx first.</p>'));

  /* ---- Format 2 (9-20) ---- */
  add('Write', 'Underline selection', 'edit', (x) => x.wrap('<u>', '</u>'));
  ask('Write', 'Make the selection a link…', 'link', [T('u', 'Web address', 'https://')], (v, x) => { if (!needSel(x)) return; if (!v.u.trim()) return; x.wrap('[', '](' + v.u.trim() + ')'); });
  add('Write', 'Put the selection in a code block', 'code', (x) => { if (!needSel(x)) return; x.wrap('```\n', '\n```'); });
  add('Write', 'Turn the selection into a quote block', 'quote', (x) => { if (!needSel(x)) return; lines(x, (l) => l.map((t) => '> ' + t)); });
  ask('Write', 'Turn the selection into a callout…', 'info', [S('k', 'Type', ['note', 'tip', 'warning', 'important'])], (v, x) => { if (!needSel(x)) return; lines(x, (l) => ['> [!' + v.k + ']'].concat(l.map((t) => '> ' + t))); });
  add('Write', 'Make the selection collapsible', 'down', (x) => { if (!needSel(x)) return; x.wrap('<details>\n<summary>Details</summary>\n\n', '\n\n</details>'); });
  add('Write', 'Mark the selection as a keyboard key', 'edit', (x) => x.wrap('<kbd>', '</kbd>'));
  add('Write', 'Mark the selection as inline maths', 'edit', (x) => x.wrap('$', '$'));
  add('Write', 'Superscript selection', 'edit', (x) => x.wrap('<sup>', '</sup>'));
  add('Write', 'Title Case for the selection or note', 'edit', (x) => x.map((t) => t.replace(/\b[\w’']+/g, (w, i) => (i && /^(a|an|and|as|at|but|by|for|in|nor|of|on|or|the|to|vs)$/i.test(w) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)))));
  add('Write', 'Sentence case for the selection or note', 'edit', (x) => x.map((t) => t.toLowerCase().replace(/(^|[.!?]\s+|\n\s*(?:[-*+>]\s+|#+\s+)?)([a-z])/g, (m, a, b) => a + b.toUpperCase())));
  add('Write', 'Escape Markdown characters in the selection', 'shield', (x) => { if (!needSel(x)) return; x.map((t) => t.replace(/([\\`*_{}[\]()#+\-!|>~])/g, '\\$1')); });

  /* ---- Lines 2 (21-32) ---- */
  add('Rows', 'Number the lines (1. 2. 3.)', 'hash', (x) => { let n = 0; lines(x, (l) => l.map((t) => (t.trim() ? ++n + '. ' + t : t))); });
  add('Rows', 'Remove line numbers', 'eraser', (x) => lines(x, (l) => l.map((t) => t.replace(/^\s*\d+[.):]\s+/, ''))));
  add('Rows', 'Sort lines by length', 'sort', (x) => lines(x, (l) => l.slice().sort((a, b) => a.length - b.length)));
  add('Rows', 'Sort lines by the first number in them', 'sort', (x) => lines(x, (l) => l.slice().sort((a, b) => parseFloat((/-?\d+(?:\.\d+)?/.exec(a) || [Infinity])[0]) - parseFloat((/-?\d+(?:\.\d+)?/.exec(b) || [Infinity])[0]))));
  add('Rows', 'Shuffle the lines', 'refresh', (x) => lines(x, (l) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }));
  ask('Rows', 'Join lines with a separator…', 'link', [T('s', 'Separator', ', ')], (v, x) => x.map((t) => t.split('\n').filter((l) => l.trim()).join(v.s)));
  ask('Rows', 'Split text into lines at a separator…', 'expand', [T('s', 'Separator', ',')], (v, x) => { if (!v.s) return UI.toast('Enter a separator'); x.map((t) => t.split(v.s).map((p) => p.trim()).join('\n')); });
  ask('Rows', 'Wrap lines at a width…', 'text', [N('n', 'Characters per line', 72)], (v, x) => x.map((t) => t.split('\n\n').map((p) => { if (/^\s*([-*+>#|]|\d+[.)]|```)/.test(p)) return p; const w = p.replace(/\s*\n\s*/g, ' ').split(' '), o = []; let cur = ''; w.forEach((q) => { if (cur && (cur + ' ' + q).length > v.n) { o.push(cur); cur = q; } else cur = cur ? cur + ' ' + q : q; }); if (cur) o.push(cur); return o.join('\n'); }).join('\n\n')));
  add('Rows', 'Join wrapped lines back into paragraphs', 'text', (x) => x.map((t) => t.split('\n\n').map((p) => (/^\s*([-*+>#|]|\d+[.)]|```)/.test(p) ? p : p.replace(/[ \t]*\n[ \t]*/g, ' '))).join('\n\n')));
  ask('Rows', 'Add text before and after each line…', 'edit', [T('a', 'Before'), T('b', 'After')], (v, x) => lines(x, (l) => l.map((t) => (t.trim() ? v.a + t + v.b : t))));
  ask('Rows', 'Keep only lines containing…', 'search', [T('t', 'Text')], (v, x) => { if (!v.t) return UI.toast('Enter text'); lines(x, (l) => l.filter((t) => t.toLowerCase().includes(v.t.toLowerCase()))); });
  add('Rows', 'Remove every blank line', 'eraser', (x) => lines(x, (l) => l.filter((t) => t.trim())));

  /* ---- Sections and headings (33-44) ---- */
  add('Outline', 'Promote every heading one level', 'up', (x) => x.map((t) => heads(t, (n, s) => '#'.repeat(Math.max(1, n - 1)) + ' ' + s)));
  add('Outline', 'Demote every heading one level', 'down', (x) => x.map((t) => heads(t, (n, s) => '#'.repeat(Math.min(6, n + 1)) + ' ' + s)));
  add('Outline', 'Number the headings (1, 1.1, 1.2)', 'hash', (x) => { const c = [0, 0, 0, 0, 0, 0]; x.map((t) => heads(t, (n, s) => { c[n - 1]++; for (let i = n; i < 6; i++) c[i] = 0; return '#'.repeat(n) + ' ' + c.slice(0, n).join('.') + ' ' + s.replace(/^\d+(\.\d+)*\.?\s+/, ''); })); });
  add('Outline', 'Insert a table of contents at the top', 'list', (x) => { const o = sectionsOf(x.val()).out.filter((h) => h.lvl <= 3); if (!o.length) return UI.toast('No headings'); x.set('## Contents\n\n' + o.map((h) => '  '.repeat(h.lvl - 1) + '- ' + h.t).join('\n') + '\n\n' + x.val()); });
  add('Outline', 'Sort the ## sections A to Z', 'sort', (x) => { const v = x.val(), Ls = v.split('\n'), idx = Ls.map((l, i) => (/^##\s/.test(l) ? i : -1)).filter((i) => i >= 0); if (idx.length < 2) return UI.toast('Needs at least two ## sections'); const pre = Ls.slice(0, idx[0]).join('\n'), secs = idx.map((s, k) => Ls.slice(s, idx[k + 1] === undefined ? Ls.length : idx[k + 1]).join('\n')); secs.sort((a, b) => a.localeCompare(b)); x.set((pre ? pre + '\n' : '') + secs.join('\n')); });
  add('Outline', 'Move the section under the cursor up', 'up', (x) => { const h = here(x); if (h.k < 0) return UI.toast('Put the cursor inside a section'); const [a, b] = range(h.Ls, h.out, h.k); let j = -1; for (let q = h.k - 1; q >= 0; q--) if (h.out[q].lvl <= h.out[h.k].lvl) { j = q; break; } if (j < 0 || h.out[j].lvl !== h.out[h.k].lvl) return UI.toast('Already the first section at this level'); const ja = h.out[j].i; x.set(h.Ls.slice(0, ja).concat(h.Ls.slice(a, b), h.Ls.slice(ja, a), h.Ls.slice(b)).join('\n')); });
  add('Outline', 'Move the section under the cursor down', 'down', (x) => { const h = here(x); if (h.k < 0) return UI.toast('Put the cursor inside a section'); const [a, b] = range(h.Ls, h.out, h.k), nx = h.out.findIndex((s) => s.i === b); if (nx < 0 || h.out[nx].lvl !== h.out[h.k].lvl) return UI.toast('Already the last section at this level'); const [, e] = range(h.Ls, h.out, nx); x.set(h.Ls.slice(0, a).concat(h.Ls.slice(b, e), h.Ls.slice(a, b), h.Ls.slice(e)).join('\n')); });
  add('Outline', 'Move the section under the cursor to a new note', 'upload', (x) => { const h = here(x); if (h.k < 0) return UI.toast('Put the cursor inside a section'); const [a, b] = range(h.Ls, h.out, h.k), txt = h.Ls.slice(a, b).join('\n').trim(); newNote(h.out[h.k].t, txt + '\n'); x.set(h.Ls.slice(0, a).concat(h.Ls.slice(b)).join('\n') + (x.val().includes('\n') ? '' : '')); UI.toast('Moved to a new note: ' + h.out[h.k].t); });
  add('Outline', 'Add a divider before every ## heading', 'edit', (x) => x.map((t) => t.replace(/(^|\n)(?!---\n)(##\s)/g, (m, a, b, off) => (off === 0 && !a ? '' + b : a + '---\n\n' + b)).replace(/\n{3,}/g, '\n\n')));
  add('Outline', 'Convert underlined headings (=== and ---) to #', 'edit', (x) => x.map((t) => t.replace(/^(.+)\n=+\s*$/gm, '# $1').replace(/^(.+)\n-{3,}\s*$/gm, '## $1')));
  add('Outline', 'Turn ALL CAPS lines into headings', 'edit', (x) => lines(x, (l) => l.map((t) => (/^[A-Z][A-Z0-9 ,:&'’-]{3,60}$/.test(t.trim()) && /[A-Z]{3}/.test(t) ? '## ' + t.trim().charAt(0) + t.trim().slice(1).toLowerCase() : t))));
  add('Outline', 'Word count of each section', 'chart', (x) => { const h = sectionsOf(x.val()); if (!h.out.length) return UI.toast('No headings'); H.report('Words per section', H.tbl(['Section', 'Words'], h.out.map((s, k) => { const [a, b] = range(h.Ls, h.out, k); return ['&nbsp;&nbsp;'.repeat(s.lvl - 1) + esc(s.t), word(h.Ls.slice(a + 1, b).join('\n'))]; }))); });

  /* ---- Tasks 2 (45-54) ---- */
  add('Todo', 'Tick every task', 'check', (x) => lines(x, (l) => l.map((t) => t.replace(/^(\s*[-*+]\s)\[ \]/, '$1[x]'))));
  add('Todo', 'Untick every task', 'check', (x) => lines(x, (l) => l.map((t) => t.replace(/^(\s*[-*+]\s)\[[xX]\]/, '$1[ ]'))));
  add('Todo', 'Move finished tasks to the bottom', 'down', (x) => { const v = x.val().split('\n'), done = v.filter((l) => /^\s*[-*+]\s\[[xX]\]/.test(l)); if (!done.length) return UI.toast('No finished tasks'); x.set(v.filter((l) => !/^\s*[-*+]\s\[[xX]\]/.test(l)).join('\n').replace(/\n*$/, '\n\n') + '## Done\n' + done.join('\n') + '\n'); });
  add('Todo', 'Delete finished tasks', 'trash', async (x) => { const n = x.val().split('\n').filter((l) => /^\s*[-*+]\s\[[xX]\]/.test(l)).length; if (!n) return UI.toast('No finished tasks'); if (!(await UI.confirm('Delete ' + n + ' finished tasks?'))) return; x.set(x.val().split('\n').filter((l) => !/^\s*[-*+]\s\[[xX]\]/.test(l)).join('\n')); });
  ask('Todo', 'Add a due date to open tasks…', 'calendar', [H.D('d', 'Due date')], (v, x) => { if (!v.d) return UI.toast('Pick a date'); lines(x, (l) => l.map((t) => (/^\s*[-*+]\s\[ \]/.test(t) && !/@\d{4}-\d\d-\d\d/.test(t) ? t + ' @' + v.d : t))); });
  add('Todo', 'List tasks that are overdue', 'alert', (x) => { const today = U.today(), o = []; x.val().split('\n').forEach((l, i) => { const m = /^\s*[-*+]\s\[ \]\s*(.*?)\s*@(\d{4}-\d\d-\d\d)/.exec(l); if (m && m[2] < today) o.push([i + 1, esc(m[1]), m[2]]); }); H.report(o.length + ' overdue', o.length ? H.tbl(['Line', 'Task', 'Due'], o) : '<p>Nothing is overdue. Add dates like @2026-12-31 to tasks.</p>'); });
  add('Todo', 'Turn tasks into plain bullets', 'list', (x) => lines(x, (l) => l.map((t) => t.replace(/^(\s*[-*+]\s)\[[ xX]\]\s*/, '$1'))));
  add('Todo', 'Task progress', 'chart', (x) => { const v = x.val().split('\n'), open = v.filter((l) => /^\s*[-*+]\s\[ \]/.test(l)).length, done = v.filter((l) => /^\s*[-*+]\s\[[xX]\]/.test(l)).length; H.report('Task progress', done + open ? H.kv([['Done', done], ['Open', open], ['Complete', Math.round((done / (done + open)) * 100) + '%']]) + H.bar([['Done', done], ['Open', open]]) : '<p>No tasks.</p>'); });
  add('Todo', 'Make a checklist from the sentences in the selection', 'tasks', (x) => { if (!needSel(x)) return; x.map((t) => (t.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*/g) || []).map((s) => s.trim()).filter(Boolean).map((s) => '- [ ] ' + s).join('\n')); });
  add('Todo', 'Add a priority marker (!) to open tasks that mention “urgent” or “asap”', 'flag', (x) => lines(x, (l) => l.map((t) => (TASK.test(t) && /urgent|asap/i.test(t) && !/!\s*$/.test(t) ? t + ' !' : t))));

  /* ---- Links 2 (55-62) ---- */
  add('Linking', 'Turn bare web addresses into links', 'link', (x) => x.map((t) => t.replace(/(^|[\s(])(https?:\/\/[^\s)<>\]]+)/g, (m, a, u) => a + '[' + (/^https?:\/\/(?:www\.)?([^/]+)/.exec(u) || [0, u])[1] + '](' + u + ')')));
  add('Linking', 'Remove link markup but keep the text', 'eraser', (x) => x.map((t) => t.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')));
  add('Linking', 'Turn [[wiki links]] into plain text', 'eraser', (x) => x.map((t) => t.replace(/\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]/g, (m, a, b) => b || a)));
  add('Linking', 'List every web address', 'link', (x) => { const u = Array.from(new Set(x.val().match(/https?:\/\/[^\s)<>\]]+/g) || [])); H.report(u.length + ' addresses', u.length ? H.tbl(['Address'], u.map((q) => [esc(q)])) : '<p>No web addresses.</p>'); });
  add('Linking', 'Copy every email address', 'mail', (x) => { const e = Array.from(new Set(x.val().match(/[\w.+-]+@[\w-]+\.[\w.-]+/g) || [])); if (!e.length) return UI.toast('No email addresses'); H.copy(e.join('\n')); });
  add('Linking', 'Convert links to reference style', 'link', (x) => { const refs = []; let v = x.val().replace(/(^|[^!])\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (m, a, t, u) => { let i = refs.indexOf(u); if (i < 0) i = refs.push(u) - 1; return a + '[' + t + '][' + (i + 1) + ']'; }); if (!refs.length) return UI.toast('No links to convert'); x.set(v.replace(/\n*$/, '\n\n') + refs.map((u, i) => '[' + (i + 1) + ']: ' + u).join('\n') + '\n'); });
  add('Linking', 'Wiki links that point to no note', 'alert', (x) => { const have = new Set(K.db.all('notes').map((n) => (n.title || '').trim().toLowerCase())), miss = wikis(x.val()).filter((w) => !have.has(w.split('|')[0].trim().toLowerCase())); H.report(miss.length + ' missing', miss.length ? H.tbl(['Link target'], miss.map((m) => [esc(m)])) : '<p>Every [[link]] points to a note.</p>'); });
  add('Linking', 'Notes that link to this one', 'link', (x) => { const t = (x.note().title || '').trim().toLowerCase(), o = K.db.all('notes').filter((n) => n.id !== x.id() && wikis(n.body || '').some((w) => w.split('|')[0].trim().toLowerCase() === t)); H.report(o.length + ' notes link here', o.length ? H.tbl(['Note'], o.map((n) => [esc(n.title || 'Untitled')])) : '<p>No other note links to this one with [[' + esc(x.note().title || '') + ']].</p>'); });

  /* ---- Find 2 (63-68) ---- */
  ask('Search', 'List the lines containing…', 'search', [T('t', 'Text')], (v, x) => { if (!v.t) return UI.toast('Enter text'); const o = []; x.val().split('\n').forEach((l, i) => { if (l.toLowerCase().includes(v.t.toLowerCase())) o.push([i + 1, esc(l)]); }); return o.length ? H.tbl(['Line', 'Text'], o.slice(0, 200)) : '<p>No line contains that.</p>'; });
  ask('Search', 'List the lines matching a pattern…', 'search', [T('r', 'Regular expression'), C('i', 'Ignore case', true)], (v, x) => { let re; try { re = new RegExp(v.r, v.i ? 'i' : ''); } catch (e) { return UI.toast('That pattern is not valid', { error: true }); } const o = []; x.val().split('\n').forEach((l, i) => { if (re.test(l)) o.push([i + 1, esc(l)]); }); return o.length ? H.tbl(['Line', 'Text'], o.slice(0, 200)) : '<p>No line matches.</p>'; });
  ask('Search', 'Count a word or phrase…', 'hash', [T('t', 'Word or phrase'), C('c', 'Match case', false)], (v, x) => { if (!v.t) return UI.toast('Enter text'); const re = new RegExp(v.t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), v.c ? 'g' : 'gi'); const n = (x.val().match(re) || []).length; return H.kv([['Occurrences', n], ['Per 1,000 words', H.rd((n / Math.max(1, word(x.val()))) * 1000, 2)]]); });
  ask('Search', 'Replace only the first match…', 'search', [T('a', 'Find'), T('b', 'Replace with')], (v, x) => { if (!v.a) return UI.toast('Enter text to find'); const t = x.part(), i = t.toLowerCase().indexOf(v.a.toLowerCase()); if (i < 0) return UI.toast('Not found'); x.put(t.slice(0, i) + v.b + t.slice(i + v.a.length)); });
  ask('Search', 'Replace with exact capitalisation…', 'search', [T('a', 'Find'), T('b', 'Replace with')], (v, x) => { if (!v.a) return UI.toast('Enter text to find'); x.map((t) => t.split(v.a).join(v.b), 'Replaced'); });
  ask('Search', 'Swap two words everywhere…', 'refresh', [T('a', 'Word one'), T('b', 'Word two')], (v, x) => { if (!v.a || !v.b) return UI.toast('Enter two words'); const e = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); x.map((t) => t.replace(new RegExp('\\b(' + e(v.a) + '|' + e(v.b) + ')\\b', 'g'), (m) => (m === v.a ? v.b : v.a)), 'Swapped'); });

  /* ---- Insert 2 (69-80) ---- */
  add('Put', 'Insert today’s date in full', 'calendar', (x) => x.insert(new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })));
  add('Put', 'Insert the week number', 'calendar', (x) => { const d = new Date(), t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); x.insert(t.getUTCFullYear() + '-W' + H.pad(Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7))); });
  add('Put', 'Insert a divider line', 'edit', (x) => x.insert('\n---\n'));
  ask('Put', 'Insert a table…', 'table', [N('r', 'Rows', 3), N('c', 'Columns', 3)], (v, x) => { const r = Math.max(1, Math.min(30, v.r | 0)), c = Math.max(1, Math.min(12, v.c | 0)); const row = (t) => '| ' + Array.from({ length: c }, (_, i) => t(i)).join(' | ') + ' |'; x.insert('\n' + row((i) => 'Column ' + (i + 1)) + '\n|' + ' --- |'.repeat(c) + '\n' + Array.from({ length: r }, () => row(() => ' ')).join('\n') + '\n'); });
  ask('Put', 'Insert a code block…', 'code', [S('l', 'Language', ['', 'js', 'python', 'html', 'css', 'json', 'bash', 'sql'])], (v, x) => x.insert('\n```' + v.l + '\n\n```\n'));
  add('Put', 'Insert a collapsible section', 'down', (x) => x.insert('\n<details>\n<summary>Summary</summary>\n\nHidden text.\n\n</details>\n'));
  ask('Put', 'Insert a callout…', 'info', [S('k', 'Type', ['note', 'tip', 'warning', 'important'])], (v, x) => x.insert('\n> [!' + v.k + ']\n> Write here.\n'));
  add('Put', 'Insert a footnote and its definition', 'note', (x) => { const v = x.val(), n = (v.match(/\[\^\d+\]:/g) || []).length + 1; x.insert('[^' + n + ']'); x.set(x.val().replace(/\n*$/, '\n\n') + '[^' + n + ']: '); });
  add('Put', 'Insert a meeting notes template', 'plus', (x) => x.insert('\n## Meeting: \n\n**Date:** ' + U.today() + '\n**Attendees:** \n\n### Agenda\n- \n\n### Decisions\n- \n\n### Actions\n- [ ] \n'));
  add('Put', 'Insert a daily journal template', 'plus', (x) => x.insert('\n## ' + U.today() + '\n\n**Mood:** \n\n### Three good things\n1. \n2. \n3. \n\n### Tomorrow\n- [ ] \n'));
  add('Put', 'Insert a random unique ID', 'hash', (x) => x.insert(U.uid() + U.uid()));
  add('Put', 'Insert a decision log entry', 'plus', (x) => x.insert('\n### Decision: \n- **Date:** ' + U.today() + '\n- **Context:** \n- **Options:** \n- **Decision:** \n- **Why:** \n'));

  /* ---- Check the writing (81-90) ---- */
  add('Review', 'Reading time', 'clock', (x) => { const w = word(x.part()); H.report('Reading time', H.kv([['Words', w], ['Reading at 230 wpm', Math.max(1, Math.round(w / 230)) + ' min'], ['Speaking at 130 wpm', Math.max(1, Math.round(w / 130)) + ' min']])); });
  add('Review', 'Longest sentences', 'alert', (x) => { const s = H.sentences(x.part()).map((q) => [word(q), esc(q)]).sort((a, b) => b[0] - a[0]).slice(0, 10); H.report('Longest sentences', s.length ? H.tbl(['Words', 'Sentence'], s) : '<p>No sentences.</p>'); });
  add('Review', 'Possible passive voice', 'alert', (x) => { const o = []; H.sentences(x.part()).forEach((s) => { if (/\b(is|are|was|were|be|been|being)\s+\w+(ed|en)\b/i.test(s)) o.push([esc(s)]); }); H.report(o.length + ' sentences', o.length ? H.tbl(['Sentence'], o.slice(0, 50)) : '<p>No obvious passive voice.</p>'); });
  add('Review', 'Repeated words (the the)', 'alert', (x) => { const o = []; x.val().split('\n').forEach((l, i) => { const m = l.match(/\b(\w+)\s+\1\b/gi); if (m) o.push([i + 1, esc(m.join(', '))]); }); H.report(o.length + ' lines', o.length ? H.tbl(['Line', 'Repeats'], o) : '<p>No repeated words.</p>'); });
  add('Review', 'Overused words', 'chart', (x) => { const t = H.top(x.part(), 15); H.report('Most used words', t.length ? H.tbl(['Word', 'Times'], t) : '<p>No text.</p>'); });
  ask('Review', 'Lines longer than…', 'alert', [N('n', 'Characters', 100)], (v, x) => { const o = []; x.val().split('\n').forEach((l, i) => { if (l.length > v.n) o.push([i + 1, l.length, esc(l.slice(0, 60)) + '…']); }); return o.length ? H.tbl(['Line', 'Length', 'Starts with'], o.slice(0, 100)) : '<p>No line is that long.</p>'; });
  add('Review', 'Headings that skip a level', 'alert', (x) => { const o = []; let p = 0; sectionsOf(x.val()).out.forEach((h) => { if (p && h.lvl > p + 1) o.push([h.i + 1, 'H' + p + ' then H' + h.lvl, esc(h.t)]); p = h.lvl; }); H.report(o.length + ' skipped levels', o.length ? H.tbl(['Line', 'Jump', 'Heading'], o) : '<p>Heading levels are in order.</p>'); });
  add('Review', 'Duplicate headings', 'copy', (x) => { const m = {}; sectionsOf(x.val()).out.forEach((h) => { const k = h.t.toLowerCase(); (m[k] = m[k] || []).push(h.i + 1); }); const e = Object.entries(m).filter((p) => p[1].length > 1); H.report(e.length + ' repeated', e.length ? H.tbl(['Heading', 'Lines'], e.map((p) => [esc(p[0]), p[1].join(', ')])) : '<p>No repeated headings.</p>'); });
  add('Review', 'Unfinished markers (TODO, FIXME, ???)', 'flag', (x) => { const o = []; x.val().split('\n').forEach((l, i) => { if (/\b(TODO|FIXME|TBD|XXX)\b|\?\?\?/.test(l)) o.push([i + 1, esc(l.trim())]); }); H.report(o.length + ' markers', o.length ? H.tbl(['Line', 'Text'], o) : '<p>No unfinished markers.</p>'); });
  add('Review', 'Readability', 'chart', (x) => { const t = x.part().replace(/[#>*_`|-]/g, ''); H.report('Readability', H.kv([['Flesch reading ease', H.flesch(t)], ['Words', word(t)], ['Sentences', H.sentences(t).length]])); });

  /* ---- Copy and export 2 (91-100) ---- */
  const title = (x) => U.safeName(x.note().title || 'note');
  add('Out', 'Copy as HTML', 'copy', (x) => H.copy(K.md.toHtml(x.part())));
  add('Out', 'Download as a web page', 'download', (x) => H.dl(title(x) + '.html', '<!DOCTYPE html><meta charset="utf-8"><title>' + esc(x.note().title || '') + '</title><style>body{font:16px/1.6 sans-serif;max-width:720px;margin:2rem auto;padding:0 1rem}pre,code{background:#f3f3f3}pre{padding:1rem;overflow:auto}blockquote{border-left:4px solid #ccc;margin:0;padding-left:1rem;color:#555}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px}</style>' + K.md.toHtml(x.val()), 'text/html'));
  add('Out', 'Download as plain text', 'download', (x) => H.dl(title(x) + '.txt', x.val().replace(/^#{1,6}\s+/gm, '').replace(/(\*\*|__|~~|==|`)/g, '').replace(/!?\[([^\]]*)\]\(([^)]*)\)/g, '$1 ($2)'), 'text/plain'));
  add('Out', 'Download as Markdown', 'download', (x) => H.dl(title(x) + '.md', x.val(), 'text/markdown'));
  add('Out', 'Download as a Word-compatible .doc', 'download', (x) => H.dl(title(x) + '.doc', '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>' + esc(x.note().title || '') + '</title></head><body>' + K.md.toHtml(x.val()) + '</body></html>', 'application/msword'));
  add('Out', 'Copy in Slack format', 'copy', (x) => H.copy(x.part().replace(/^#{1,6}\s+(.*)$/gm, '*$1*').replace(/\*\*(.+?)\*\*/g, '*$1*').replace(/~~(.+?)~~/g, '~$1~').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<$2|$1>').replace(/^(\s*)[-*+]\s/gm, '$1• ')));
  add('Out', 'Copy as JSON', 'copy', (x) => H.copy(JSON.stringify({ title: x.note().title, body: x.val(), tags: x.note().tags || [] }, null, 1)));
  add('Out', 'Copy the selection into a new note', 'plus', (x) => { if (!needSel(x)) return; const t = x.part(), f = t.trim().split('\n')[0].replace(/^[#>\-*\s]+/, '').slice(0, 60) || 'New note'; newNote(f, t + '\n'); UI.toast('New note: ' + f); });
  add('Out', 'Make a copy of this note', 'copy', (x) => { newNote((x.note().title || 'Note') + ' (copy)', x.val()); UI.toast('Copy created'); });
  add('Out', 'Copy the headings as an outline', 'copy', (x) => { const o = sectionsOf(x.val()).out; if (!o.length) return UI.toast('No headings'); H.copy(o.map((h) => '  '.repeat(h.lvl - 1) + '- ' + h.t).join('\n')); });
  void now; void body; void isoDay; void C;
})();

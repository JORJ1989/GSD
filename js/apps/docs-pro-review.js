/* Docs Pro review, part 1: Track Changes and threaded comments.
   Track Changes: insertions are <ins class="tc-ins">, deletions <del class="tc-del">, formatting changes <span class="tc-fmt">;
   each carries data-a (author), data-t (time) and data-tc (id). Typing, deleting, pasting and formatting are recorded while
   tracking is on. Markup views: All markup, Simple markup, No markup, Original. Accept or reject one change, all, or by person.
   Comments: <span class="cm" data-cm="id"> marks the text; the threads (with replies, @mentions and resolved state) are stored
   on the document as doc.comments. Old “simple inline notes” (.doc-comment) are converted when a document opens. */
(function () {
  'use strict';
  const DP = K.dp, U = K.util, UI = K.ui, esc = U.esc;
  if (!DP) return;
  const TC = (DP.tc = {});

  /* ---------- execCommand hooks (shared): fn(cmd, value) returns true when it handled the command ---------- */
  const execHooks = [];
  DP.execHook = (fn) => execHooks.push(fn);
  DP.execHookFirst = (fn) => execHooks.unshift(fn);
  const rawExec = document.execCommand.bind(document);
  DP.rawExec = (c, v) => { DP._raw = (DP._raw || 0) + 1; try { return rawExec(c, false, v); } finally { DP._raw--; } };
  document.execCommand = function (cmd, ui, val) {
    if (!DP._raw && execHooks.length) {
      const ed = DP.ed(), s = getSelection();
      if (ed && s.rangeCount && ed.contains(s.anchorNode)) {
        for (const h of execHooks) { const r = h(String(cmd), val); if (r === true) return true; if (r === false) return false; }
      }
    }
    return rawExec(cmd, ui, val);
  };

  /* ---------- state ---------- */
  TC.on = () => !!DP.meta('track', false);
  TC.view = () => DP.get('tcView', 'all');
  TC.stamp = () => { const u = DP.user(); return { a: u.name, t: DP.now(), tc: DP.uid('c') }; };
  const attrs = (o) => ' data-a="' + esc(o.a) + '" data-t="' + esc(o.t) + '" data-tc="' + esc(o.tc) + '"';
  const me = () => DP.user().name;
  const ownIns = (n) => { n = n && (n.nodeType === 1 ? n : n.parentElement); const i = n && n.closest('ins.tc-ins'); return i && DP.ed().contains(i) && i.dataset.a === me() ? i : null; };
  const inDel = (n) => { n = n && (n.nodeType === 1 ? n : n.parentElement); return n && n.closest('del.tc-del'); };

  TC.setOn = async (on) => {
    const d = DP.doc(); if (!d) return;
    if (!on && d.tcLock) {
      const pw = await UI.prompt('Password to turn off tracking', '', { title: 'Tracking is locked', ok: 'Unlock' });
      if (pw === null) return;
      if ((await DP.sha256(d.tcLock.salt + pw)) !== d.tcLock.hash) return UI.toast('Wrong password', { error: true });
    }
    if (!on && d.restrict && d.restrict.mode === 'tracked') return UI.toast('This document only allows tracked changes. Stop protection first (Review → Restrict editing).');
    DP.patch({ track: !!on }, on ? 'Track changes on' : 'Track changes off');
    TC.paint(); DP.drawStatus();
    UI.toast('Track changes ' + (on ? 'on: your edits are marked as ' + me() : 'off'), { ms: 1800 });
  };
  TC.lock = async () => {
    const d = DP.doc(); if (!d) return;
    if (d.tcLock) {
      const pw = await UI.prompt('Password', '', { title: 'Unlock tracking', ok: 'Unlock' }); if (pw === null) return;
      if ((await DP.sha256(d.tcLock.salt + pw)) !== d.tcLock.hash) return UI.toast('Wrong password', { error: true });
      DP.patch({ tcLock: null }, 'Unlock tracking'); return UI.toast('Tracking unlocked');
    }
    const v = await UI.form({ title: 'Lock tracking', ok: 'Lock', fields: [{ name: 'a', label: 'Password (others need it to turn tracking off)', type: 'password' }, { name: 'b', label: 'Type it again', type: 'password' }] });
    if (!v) return; if (!v.a || v.a !== v.b) return UI.toast('The passwords do not match', { error: true });
    const salt = DP.uid('s');
    DP.patch({ tcLock: { salt, hash: await DP.sha256(salt + v.a) }, track: true }, 'Lock tracking');
    TC.paint(); DP.drawStatus(); UI.toast('Tracking is on and locked');
  };

  /* ---------- recording edits ---------- */
  /* insert typed or pasted text as a tracked insertion (after any text it replaces, as Word shows it) */
  TC.insertText = (text) => {
    const s = getSelection(); if (!s.rangeCount) return;
    if (!s.isCollapsed) TC.markDeleted(s.getRangeAt(0), 'forward');
    let r = s.getRangeAt(0);
    /* never type inside deleted text: move after it */
    let d = inDel(r.startContainer); if (d) { while (d.parentElement && d.parentElement.closest('del.tc-del')) d = d.parentElement.closest('del.tc-del'); r = document.createRange(); r.setStartAfter(d); r.collapse(true); s.removeAllRanges(); s.addRange(r); }
    let host = ownIns(r.startContainer);
    if (!host) {
      /* the caret right after one of my insertions: continue inside it */
      let prev = null; const c = r.startContainer, o = r.startOffset;
      if (c.nodeType === 3 && o === 0) { let n = c; while (n && !n.previousSibling && n.parentNode !== DP.ed()) n = n.parentNode; prev = n && n.previousSibling; }
      else if (c.nodeType === 3 && o === c.length && !c.nextSibling) prev = null;
      else if (c.nodeType === 1 && o > 0) prev = c.childNodes[o - 1];
      if (prev && prev.nodeType === 1 && prev.matches('ins.tc-ins') && prev.dataset.a === me()) {
        let last = prev; while (last.lastChild) last = last.lastChild;
        if (last.nodeType === 3) { const nr = document.createRange(); nr.setStart(last, last.length); nr.collapse(true); s.removeAllRanges(); s.addRange(nr); host = prev; }
      }
    }
    if (host) {
      /* type straight into my own insertion, keeping spaces visible the way the browser does */
      const sel = getSelection(), rr = sel.getRangeAt(0); let n = rr.startContainer, o = rr.startOffset;
      if (n.nodeType !== 3) { const t = document.createTextNode(''); const ref = n.childNodes[o] || null; n.insertBefore(t, ref); n = t; o = 0; }
      let before = n.data.slice(0, o), after = n.data.slice(o);
      let add = String(text);
      if (/^[^\s\u00a0]/.test(add) && /[^\s\u00a0]\u00a0$/.test(before)) before = before.slice(0, -1) + ' ';
      if (/\s$/.test(add) && !after) add = add.replace(/\s$/, '\u00a0');
      if (/^\s/.test(add) && (!before || /[\s\u00a0]$/.test(before))) add = add.replace(/^\s/, '\u00a0');
      n.data = before + add + after;
      const nr = document.createRange(); nr.setStart(n, before.length + add.length); nr.collapse(true); sel.removeAllRanges(); sel.addRange(nr);
      return;
    }
    const st = TC.stamp(); const ins = document.createElement('ins'); ins.className = 'tc-ins'; ins.dataset.a = st.a; ins.dataset.t = st.t; ins.dataset.tc = st.tc;
    ins.textContent = String(text).replace(/^ | $/g, '\u00a0');
    r = s.getRangeAt(0); r.insertNode(ins);
    const nr = document.createRange(); nr.setStart(ins.firstChild || ins, ins.firstChild ? ins.firstChild.length : 0); nr.collapse(true); s.removeAllRanges(); s.addRange(nr);
  };
  /* mark a range as deleted: my own insertions really go; other text and pictures are wrapped in <del>.
     This works on the DOM directly: Chrome's insertHTML turns <del> into styled spans at the start of a paragraph. */
  TC.markDeleted = (range, dir) => {
    const ed = DP.ed(); if (!range || range.collapsed) return;
    const st = TC.stamp(), s = getSelection();
    const root = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentNode;
    const nodes = [];
    if (range.startContainer === range.endContainer && range.startContainer.nodeType === 3) nodes.push(range.startContainer);
    else { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n; while ((n = w.nextNode())) { if (!range.intersectsNode(n)) continue; if (n.nodeType === 3 || n.tagName === 'IMG') nodes.push(n); } }
    let first = null, last = null;
    const sc = range.startContainer, so = range.startOffset, ec = range.endContainer, eo = range.endOffset;
    nodes.forEach((nd) => {
      if (!ed.contains(nd) || inDel(nd)) return;
      let target = nd;
      if (nd.nodeType === 3) {
        const a = nd === sc ? so : 0, b = nd === ec ? eo : nd.length;
        if (b <= a) return;
        if (b < nd.length) nd.splitText(b);
        target = a > 0 ? nd.splitText(a) : nd;
      }
      if (ownIns(target)) { const p = target.parentNode; const marker = document.createTextNode(''); p.insertBefore(marker, target); target.remove(); if (!first) first = marker; last = marker; return; }
      const del = document.createElement('del'); del.className = 'tc-del'; del.dataset.a = st.a; del.dataset.t = st.t; del.dataset.tc = st.tc;
      target.parentNode.insertBefore(del, target); del.appendChild(target);
      if (!first) first = del; last = del;
    });
    TC.tidy();
    const r = document.createRange();
    const at = dir === 'forward' ? last : first;
    if (at && at.isConnected) { if (dir === 'forward') r.setStartAfter(at); else r.setStartBefore(at); } else { r.setStart(sc.isConnected ? sc : ed, sc.isConnected ? Math.min(so, sc.nodeType === 3 ? sc.length : sc.childNodes.length) : 0); }
    r.collapse(true); s.removeAllRanges(); s.addRange(r);
  };
  /* flatten nested marks, join neighbours from the same person, drop empty ones */
  TC.tidy = () => {
    const ed = DP.ed(); if (!ed) return;
    ed.querySelectorAll('del.tc-del del.tc-del, ins.tc-ins ins.tc-ins').forEach((n) => n.replaceWith(...Array.from(n.childNodes)));
    ed.querySelectorAll('ins.tc-ins, del.tc-del').forEach((n) => {
      if (!n.isConnected) return;
      if (!n.textContent && !n.querySelector('img')) { n.remove(); return; }
      let nx = n.nextSibling; while (nx && nx.nodeType === 3 && !nx.data.length) { const e = nx; nx = nx.nextSibling; e.remove(); }
      while (nx && nx.nodeType === 1 && nx.tagName === n.tagName && nx.dataset.a === n.dataset.a) { while (nx.firstChild) n.appendChild(nx.firstChild); const e = nx; nx = nx.nextSibling; e.remove(); }
    });
    ed.normalize();
  };
  const findDel = (id) => DP.ed().querySelector('del.tc-del[data-tc="' + CSS.escape(id) + '"]');
  const placeCaret = (node, off) => { const r = document.createRange(); r.setStart(node, off); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };

  /* a Backspace or Delete keystroke: extend by a character or word and mark it */
  TC.deleteKey = (inputType) => {
    const s = getSelection(); if (!s.rangeCount) return false;
    const fwd = /Forward/.test(inputType), unit = /Word/.test(inputType) ? 'word' : /Line/.test(inputType) ? 'lineboundary' : 'character';
    if (s.isCollapsed) {
      for (let i = 0; i < 40; i++) {
        const before = s.getRangeAt(0).cloneRange();
        s.modify('extend', fwd ? 'forward' : 'backward', unit);
        const r = s.getRangeAt(0);
        if (r.collapsed) return true;
        const txt = r.toString();
        /* crossing into the next paragraph: let the browser join the paragraphs (paragraph marks are not tracked) */
        if (!txt.length && !r.cloneContents().querySelector('img')) { s.removeAllRanges(); s.addRange(before); return false; }
        /* already deleted text: hop over it */
        const frag = r.cloneContents(); const allDel = Array.from(frag.childNodes).every((c) => (c.nodeType === 1 && c.matches('del.tc-del')) || (c.nodeType === 3 && !c.data.length));
        const edge = fwd ? r.endContainer : r.startContainer;
        if ((allDel && frag.childNodes.length) || inDel(edge) && inDel(fwd ? r.startContainer : r.endContainer)) { const c = r.cloneRange(); c.collapse(!fwd); s.removeAllRanges(); s.addRange(c); continue; }
        break;
      }
    }
    TC.markDeleted(s.getRangeAt(0).cloneRange(), fwd ? 'forward' : 'backward');
    return true;
  };

  const FMT = { bold: 'Bold', italic: 'Italic', underline: 'Underline', strikethrough: 'Strikethrough', superscript: 'Superscript', subscript: 'Subscript', forecolor: 'Font colour', hilitecolor: 'Highlight', backcolor: 'Highlight', fontname: 'Font', fontsize: 'Font size', removeformat: 'Clear formatting', justifyleft: 'Align left', justifycenter: 'Centre', justifyright: 'Align right', justifyfull: 'Justify', formatblock: 'Paragraph style', indent: 'Indent', outdent: 'Outdent' };
  /* record a formatting change around the current selection */
  TC.markFormat = (what) => {
    const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return;
    const r = s.getRangeAt(0); const st = TC.stamp();
    const sp = document.createElement('span'); sp.className = 'tc-fmt'; sp.dataset.a = st.a; sp.dataset.t = st.t; sp.dataset.tc = st.tc; sp.dataset.fmt = what;
    try { r.surroundContents(sp); } catch (e) { return; }
    const nr = document.createRange(); nr.selectNodeContents(sp); s.removeAllRanges(); s.addRange(nr);
  };
  DP.execHook((cmd, val) => {
    if (!TC.on()) return undefined;
    const c = cmd.toLowerCase();
    if (c === 'inserttext') { TC.insertText(String(val || '')); DP.fire(); return true; }
    if (c === 'inserthtml') {
      const s = getSelection(); if (!s.isCollapsed) TC.markDeleted(s.getRangeAt(0), 'backward');
      const box = document.createElement('div'); box.innerHTML = String(val || '');
      const st = TC.stamp();
      DP.textNodes(box).forEach((t) => { if (!t.data.length || t.parentElement && t.parentElement.closest('ins,del')) return; const i = document.createElement('ins'); i.className = 'tc-ins'; i.dataset.a = st.a; i.dataset.t = st.t; i.dataset.tc = st.tc; t.parentNode.insertBefore(i, t); i.appendChild(t); });
      box.querySelectorAll('img').forEach((im) => { if (im.closest('ins')) return; const i = document.createElement('ins'); i.className = 'tc-ins'; i.dataset.a = st.a; i.dataset.t = st.t; i.dataset.tc = st.tc; im.parentNode.insertBefore(i, im); i.appendChild(im); });
      DP.rawExec('insertHTML', box.innerHTML); DP.fire(); return true;
    }
    if (c === 'delete' || c === 'forwarddelete' || c === 'cut') {
      const s = getSelection();
      if (c === 'cut') DP.rawExec('copy');
      if (!s.isCollapsed) { TC.markDeleted(s.getRangeAt(0), c === 'forwarddelete' ? 'forward' : 'backward'); DP.fire(); return true; }
      if (TC.deleteKey(c === 'forwarddelete' ? 'deleteContentForward' : 'deleteContentBackward')) { DP.fire(); return true; }
      return undefined;
    }
    if (FMT[c]) {
      const s = getSelection(); const had = s.rangeCount && !s.isCollapsed;
      const ok = DP.rawExec(cmd, val);
      if (had && !/^justify|indent|outdent|formatblock/.test(c)) TC.markFormat(FMT[c] + (val && c !== 'formatblock' ? ': ' + val : ''));
      else if (had || /^justify|indent|outdent|formatblock/.test(c)) { const b = DP.blockOf(getSelection().anchorNode); if (b) { const st = TC.stamp(); b.dataset.tcp = FMT[c] + (c === 'formatblock' && val ? ' ' + String(val).replace(/[<>]/g, '') : ''); b.dataset.tcpA = st.a; b.dataset.tcpT = st.t; } }
      DP.fire(); return true;
    }
    return undefined;
  });

  /* typing goes through beforeinput */
  DP.onEditor((ed) => {
    ed.addEventListener('beforeinput', (e) => {
      if (e.defaultPrevented || !TC.on() || DP._raw) return;
      const t = e.inputType;
      if (t === 'insertText' || t === 'insertReplacementText') {
        e.preventDefault();
        const data = e.data != null ? e.data : (e.dataTransfer && e.dataTransfer.getData('text/plain')) || '';
        TC.insertText(data);
        ed.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: t, data }));
      } else if (/^delete/.test(t) && t !== 'deleteByDrag') {
        if (TC.deleteKey(t)) { e.preventDefault(); DP.fire(); }
      } else if (t === 'insertParagraph' || t === 'insertLineBreak') {
        const s = getSelection(); if (s.rangeCount && !s.isCollapsed) { e.preventDefault(); TC.markDeleted(s.getRangeAt(0), 'forward'); DP.rawExec(t === 'insertParagraph' ? 'insertParagraph' : 'insertLineBreak'); DP.fire(); }
      } else if (/^format/.test(t)) {
        const map = { formatBold: 'Bold', formatItalic: 'Italic', formatUnderline: 'Underline', formatStrikeThrough: 'Strikethrough', formatSuperscript: 'Superscript', formatSubscript: 'Subscript' };
        if (map[t]) { const s = getSelection(); if (s.rangeCount && !s.isCollapsed) setTimeout(() => { TC.markFormat(map[t]); DP.fire(); }, 0); }
      }
    });
    TC.paint();
  });

  /* ---------- showing changes ---------- */
  DP.css('dp-tc-css', `
.doc-editor ins.tc-ins { text-decoration: underline; text-decoration-thickness: 1px; color: var(--tc, #2f5bea); }
.doc-editor del.tc-del { text-decoration: line-through; color: var(--tc, #c62828); }
.doc-editor .tc-fmt { box-shadow: inset 0 -2px 0 color-mix(in srgb, var(--tc, #6a1b9a) 55%, transparent); }
.doc-editor [data-tcp] { box-shadow: -10px 0 0 -8px var(--tc, #6a1b9a); }
.doc-editor.tc-all :is(p,li,h1,h2,h3,h4,h5,h6,td,th,blockquote,pre):has(> ins.tc-ins, > del.tc-del, > .tc-fmt, ins.tc-ins, del.tc-del) { box-shadow: -14px 0 0 -12px #888; }
.doc-editor.tc-simple ins.tc-ins { text-decoration: none; color: inherit; }
.doc-editor.tc-simple del.tc-del, .doc-editor.tc-none del.tc-del { display: none; }
.doc-editor.tc-simple :is(p,li,h1,h2,h3,h4,h5,h6,td,th,blockquote,pre):has(ins.tc-ins, del.tc-del) { box-shadow: -14px 0 0 -12px #c62828; }
.doc-editor.tc-none ins.tc-ins, .doc-editor.tc-orig del.tc-del { text-decoration: none; color: inherit; }
.doc-editor.tc-none .tc-fmt, .doc-editor.tc-simple .tc-fmt, .doc-editor.tc-none [data-tcp], .doc-editor.tc-orig .tc-fmt { box-shadow: none; }
.doc-editor.tc-orig ins.tc-ins { display: none; }
.doc-editor .tc-cur { outline: 2px solid var(--accent); outline-offset: 1px; border-radius: 2px; }
@media print { .doc-editor:not(.tc-print) del.tc-del { display: none; } .doc-editor:not(.tc-print) ins.tc-ins { text-decoration: none; color: inherit; } }
`);
  TC.paint = () => {
    const ed = DP.ed(); if (!ed) return;
    ['tc-all', 'tc-simple', 'tc-none', 'tc-orig'].forEach((c) => ed.classList.remove(c));
    ed.classList.add('tc-' + TC.view());
    const names = new Set(Array.from(ed.querySelectorAll('[data-a],[data-tcp-a]')).map((n) => n.dataset.a || n.dataset.tcpA));
    DP.css('dp-tc-authors', Array.from(names).map((n) => '.doc-editor [data-a="' + CSS.escape(n) + '"],.doc-editor [data-tcp-a="' + CSS.escape(n) + '"]{--tc:' + DP.colorFor(n) + '}').join('\n'));
  };
  TC.setView = (v) => { DP.set('tcView', v); TC.paint(); DP.drawStatus(); };

  /* ---------- the list of changes ---------- */
  TC.list = (root) => {
    root = root || DP.ed(); if (!root) return [];
    const out = [];
    root.querySelectorAll('ins.tc-ins, del.tc-del, span.tc-fmt, [data-tcp]').forEach((n) => {
      if (n.matches('[data-tcp]') && !n.matches('ins,del,span.tc-fmt')) { out.push({ el: n, kind: 'para', a: n.dataset.tcpA, t: n.dataset.tcpT, text: n.dataset.tcp }); return; }
      const kind = n.tagName === 'INS' ? 'ins' : n.tagName === 'DEL' ? 'del' : 'fmt';
      out.push({ el: n, kind, a: n.dataset.a || '', t: n.dataset.t || '', id: n.dataset.tc, text: kind === 'fmt' ? n.dataset.fmt : n.textContent || (n.querySelector('img') ? '[picture]' : '') });
    });
    return out;
  };
  const unwrap = (el) => { const p = el.parentNode; if (!p) return; while (el.firstChild) p.insertBefore(el.firstChild, el); el.remove(); };
  TC.resolve = (c, accept) => {
    const el = c.el;
    if (c.kind === 'para') { if (!accept) { /* we cannot rebuild the old paragraph format: remove the mark and the style that changed */ el.removeAttribute('style'); } delete el.dataset.tcp; delete el.dataset.tcpA; delete el.dataset.tcpT; return; }
    if (c.kind === 'ins') { if (accept) unwrap(el); else el.remove(); }
    else if (c.kind === 'del') { if (accept) el.remove(); else unwrap(el); }
    else if (accept) unwrap(el);
    else { const inner = el.textContent; const t = document.createTextNode(inner); el.replaceWith(t); }
  };
  TC.resolveAll = (accept, filter) => {
    const ed = DP.ed(); const all = TC.list().filter(filter || (() => true));
    if (!all.length) return UI.toast('No tracked changes' + (filter ? ' for that person' : ''));
    DP.mut((accept ? 'Accept' : 'Reject') + ' all changes', () => { all.forEach((c) => TC.resolve(c, accept)); ed.normalize(); return all.length; });
    UI.toast((accept ? 'Accepted ' : 'Rejected ') + all.length + ' change' + (all.length === 1 ? '' : 's'));
    DP.refreshPane('changes'); DP.drawStatus();
  };
  TC.current = () => { const ed = DP.ed(); const cur = ed && ed.querySelector('.tc-cur'); if (cur) return TC.list().find((c) => c.el === cur); const a = DP.anchorEl(); const el = a && a.closest('ins.tc-ins,del.tc-del,span.tc-fmt,[data-tcp]'); return el && TC.list().find((c) => c.el === el); };
  TC.select = (c) => {
    const ed = DP.ed(); ed.querySelectorAll('.tc-cur').forEach((n) => n.classList.remove('tc-cur'));
    if (!c) return;
    c.el.classList.add('tc-cur'); c.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const r = document.createRange(); r.selectNodeContents(c.el); DP.range = r;
    setTimeout(() => c.el.classList && c.el.classList.remove('tc-cur'), 2500);
  };
  TC.move = (dir) => {
    const all = TC.list(); if (!all.length) return UI.toast('No tracked changes');
    const cur = TC.current(); let i = cur ? all.findIndex((c) => c.el === cur.el) : -1;
    if (i < 0) { const a = DP.anchorEl(); i = dir > 0 ? all.findIndex((c) => a && (a.compareDocumentPosition(c.el) & Node.DOCUMENT_POSITION_FOLLOWING)) - 1 : all.length; if (i < -1) i = -1; }
    const n = all[(i + dir + all.length) % all.length]; TC.select(n);
  };
  TC.one = (accept, andNext) => {
    const c = TC.current(); if (!c) { TC.move(1); return; }
    const ed = DP.ed(); DP.mut(accept ? 'Accept change' : 'Reject change', () => { TC.resolve(c, accept); ed.normalize(); return 1; });
    if (andNext) TC.move(1);
    DP.refreshPane('changes'); DP.drawStatus();
  };

  /* ---------- reviewing pane ---------- */
  const kindLabel = { ins: 'Inserted', del: 'Deleted', fmt: 'Formatted', para: 'Paragraph' };
  TC.pane = () => DP.pane('changes', 'Reviewing pane', (b) => {
    const all = TC.list(), cms = (DP.meta('comments', []) || []);
    const people = Array.from(new Set(all.map((c) => c.a).filter(Boolean)));
    const counts = { ins: 0, del: 0, fmt: 0, para: 0 }; all.forEach((c) => counts[c.kind]++);
    b.innerHTML = '<div class="dp-row"><b>' + all.length + ' revision' + (all.length === 1 ? '' : 's') + '</b><span class="dp-muted">' + counts.ins + ' insertions, ' + counts.del + ' deletions, ' + (counts.fmt + counts.para) + ' formatting, ' + cms.length + ' comments</span></div>' +
      '<div class="dp-row"><button class="btn sm" data-acc>Accept all</button><button class="btn sm" data-rej>Reject all</button>' + (people.length > 1 ? '<select class="inp sm" data-who style="width:auto"><option value="">Everyone</option>' + people.map((p) => '<option>' + esc(p) + '</option>').join('') + '</select>' : '') + '</div>' +
      all.map((c, i) => '<div class="dp-card" data-i="' + i + '"><div class="who"><span class="dp-av" style="background:' + DP.colorFor(c.a) + '">' + esc((c.a || '?').slice(0, 1)) + '</span>' + esc(c.a || 'Unknown') + ' <span class="when">' + esc(kindLabel[c.kind]) + ' · ' + esc(DP.when(c.t)) + '</span></div><div class="body" style="' + (c.kind === 'del' ? 'text-decoration:line-through;color:#c62828' : c.kind === 'ins' ? 'color:#2f5bea' : '') + '">' + esc(String(c.text).slice(0, 220)) + '</div><div class="dp-row"><button class="btn sm" data-a="' + i + '">Accept</button><button class="btn sm" data-r="' + i + '">Reject</button></div></div>').join('') +
      (all.length ? '' : '<p class="dp-muted">No tracked changes. Turn on Track Changes (Ctrl+Shift+E) and edit: every insertion, deletion and format change is listed here.</p>');
    const who = () => { const s = b.querySelector('[data-who]'); return s && s.value; };
    b.querySelector('[data-acc]').onclick = () => TC.resolveAll(true, who() ? (c) => c.a === who() : null);
    b.querySelector('[data-rej]').onclick = () => TC.resolveAll(false, who() ? (c) => c.a === who() : null);
    b.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]'), r = e.target.closest('[data-r]'), card = e.target.closest('.dp-card');
      if (a || r) { const c = all[+(a || r).dataset[a ? 'a' : 'r']]; DP.mut(a ? 'Accept change' : 'Reject change', () => { TC.resolve(c, !!a); DP.ed().normalize(); return 1; }); DP.refreshPane('changes'); DP.drawStatus(); return; }
      if (card) TC.select(all[+card.dataset.i]);
    });
  });

  /* ======================================================================= COMMENTS */
  const CM = (DP.cm = {});
  CM.all = () => (DP.meta('comments', []) || []).slice();
  CM.save = (list, label) => { DP.patch({ comments: list }, label || 'Comments'); DP.refreshPane('comments'); DP.drawStatus(); };
  CM.anchor = (id) => DP.ed() && DP.ed().querySelector('.cm[data-cm="' + CSS.escape(id) + '"]');
  CM.mentions = (text) => { const people = CM.people(); const out = []; people.forEach((p) => { if (new RegExp('@' + p.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(text)) out.push(p); }); return out; };
  CM.people = () => {
    const out = new Map();
    (K.db.all('contacts') || []).forEach((c) => { const n = (c.title || c.name || [c.first, c.last].filter(Boolean).join(' ') || '').trim(); if (n) out.set(n.toLowerCase(), { name: n, email: c.email || (c.emails && c.emails[0]) || '' }); });
    CM.all().forEach((c) => [c].concat(c.replies || []).forEach((r) => { if (r.a && !out.has(r.a.toLowerCase())) out.set(r.a.toLowerCase(), { name: r.a, email: '' }); }));
    TC.list().forEach((c) => { if (c.a && !out.has(c.a.toLowerCase())) out.set(c.a.toLowerCase(), { name: c.a, email: '' }); });
    return Array.from(out.values()).sort((a, b) => a.name.localeCompare(b.name));
  };
  CM.add = async (text) => {
    const s = getSelection(); DP.restore();
    let r = getSelection().getRangeAt(0);
    if (r.collapsed) { const sel = getSelection(); sel.modify('move', 'backward', 'word'); sel.modify('extend', 'forward', 'word'); r = sel.getRangeAt(0); if (!r.toString().trim()) return UI.toast('Select some text to comment on'); }
    r = r.cloneRange();
    if (text == null) { text = await CM.ask('New comment', ''); if (text == null) return; }
    if (!String(text).trim()) return;
    const id = DP.uid('cm'), u = DP.user();
    const sp = document.createElement('span'); sp.className = 'cm'; sp.dataset.cm = id;
    try { r.surroundContents(sp); } catch (e) { sp.appendChild(r.extractContents()); r.insertNode(sp); }
    const list = CM.all(); list.push({ id, a: u.name, t: DP.now(), text: String(text), replies: [], done: false, mentions: CM.mentions(text) });
    DP.fire(); CM.save(list, 'Add comment');
    if (!DP.paneOpen('comments')) CM.pane();
    CM.focus(id);
    s.removeAllRanges();
  };
  /* a small composer with @mention suggestions */
  CM.ask = (title, value) => new Promise((resolve) => {
    const body = U.h('<div><textarea class="inp" rows="4" style="width:100%" placeholder="Write a comment. Type @ to mention someone."></textarea><div class="dp-list" data-sug style="max-height:140px;overflow:auto"></div></div>');
    const ta = body.querySelector('textarea'), sug = body.querySelector('[data-sug]'); ta.value = value || '';
    const people = CM.people();
    ta.addEventListener('input', () => {
      const m = /@([\p{L}\p{N} .'-]{0,30})$/u.exec(ta.value.slice(0, ta.selectionStart));
      if (!m) { sug.innerHTML = ''; return; }
      const qy = m[1].toLowerCase(); const hits = people.filter((p) => p.name.toLowerCase().includes(qy)).slice(0, 8);
      sug.innerHTML = hits.map((p) => '<li data-n="' + esc(p.name) + '">' + esc(p.name) + (p.email ? ' <span class="dp-muted">' + esc(p.email) + '</span>' : '') + '</li>').join('');
    });
    sug.addEventListener('mousedown', (e) => { const li = e.target.closest('[data-n]'); if (!li) return; e.preventDefault(); const pos = ta.selectionStart, before = ta.value.slice(0, pos).replace(/@([\p{L}\p{N} .'-]{0,30})$/u, '@' + li.dataset.n + ' '); ta.value = before + ta.value.slice(pos); ta.selectionStart = ta.selectionEnd = before.length; sug.innerHTML = ''; ta.focus(); });
    UI.modal({ title, body, actions: [{ label: 'Cancel', value: null }, { label: 'Post', primary: true, onClick: () => ta.value }] }).then(resolve);
  });
  CM.focus = (id) => {
    const a = CM.anchor(id); const ed = DP.ed();
    ed.querySelectorAll('.cm.on').forEach((n) => n.classList.remove('on'));
    if (a) { a.classList.add('on'); a.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    const p = document.querySelector('.view-docs .dp-pane[data-pane="comments"]');
    if (p) { p.querySelectorAll('.dp-card').forEach((c) => c.classList.toggle('on', c.dataset.id === id)); const card = p.querySelector('.dp-card[data-id="' + CSS.escape(id) + '"]'); if (card) card.scrollIntoView({ block: 'nearest' }); }
  };
  const mentionHtml = (t) => esc(t).replace(/@([\p{L}\p{N}][\p{L}\p{N} .'-]{0,40}?)(?=[\s,.;:!?)]|$)/gu, (m) => '<b style="color:var(--accent)">' + m + '</b>');
  CM.edit = (id, rid, fn) => { const list = CM.all(); const c = list.find((x) => x.id === id); if (!c) return; if (rid) { const r = (c.replies || []).find((x) => x.id === rid); if (r) fn(r, c); } else fn(c); CM.save(list); };
  CM.remove = (id) => { const a = CM.anchor(id); if (a) { a.replaceWith(...Array.from(a.childNodes)); DP.fire(); } CM.save(CM.all().filter((c) => c.id !== id), 'Delete comment'); };
  CM.pane = () => DP.pane('comments', 'Comments', (b) => {
    const showDone = DP.get('cmShowDone', true), list = CM.all(), ed = DP.ed();
    const order = Array.from(ed.querySelectorAll('.cm[data-cm]')).map((n) => n.dataset.cm);
    list.sort((a, c) => { const i = order.indexOf(a.id), j = order.indexOf(c.id); return (i < 0 ? 1e9 : i) - (j < 0 ? 1e9 : j); });
    const meName = DP.user().name.toLowerCase();
    b.innerHTML = '<div class="dp-row"><button class="btn sm primary" data-new>New comment</button><button class="btn sm" data-prev>‹ Previous</button><button class="btn sm" data-next>Next ›</button></div>' +
      '<div class="dp-row"><label class="sm"><input type="checkbox" data-done' + (showDone ? ' checked' : '') + '> Show resolved</label><label class="sm"><input type="checkbox" data-mine' + (DP.get('cmMine') ? ' checked' : '') + '> Only mentions of me</label></div>' +
      list.filter((c) => (showDone || !c.done) && (!DP.get('cmMine') || (c.mentions || []).some((m) => m.name.toLowerCase() === meName) || (c.replies || []).some((r) => (r.mentions || []).some((m) => m.name.toLowerCase() === meName)))).map((c) => {
        const a = CM.anchor(c.id);
        const one = (r, isReply) => '<div style="' + (isReply ? 'margin:6px 0 0 14px;border-left:2px solid var(--line);padding-left:8px' : '') + '"><div class="who"><span class="dp-av" style="background:' + DP.colorFor(r.a) + '">' + esc((r.a || '?').slice(0, 1)) + '</span>' + esc(r.a) + ' <span class="when">' + esc(DP.when(r.t)) + (r.edited ? ' · edited' : '') + '</span></div><div class="body">' + mentionHtml(r.text) + '</div>' + (r.a === DP.user().name ? '<button class="btn sm" data-edit="' + esc(r.id || '') + '">Edit</button>' : '') + '</div>';
        return '<div class="dp-card" data-id="' + esc(c.id) + '" style="' + (c.done ? 'opacity:.6' : '') + '">' + (a ? '<div class="dp-muted sm" style="border-left:3px solid #f2c94c;padding-left:6px;margin-bottom:6px">' + esc(a.textContent.slice(0, 120)) + '</div>' : '<div class="dp-muted sm">The commented text was deleted.</div>') + one(c, false) + (c.replies || []).map((r) => one(r, true)).join('') +
          '<div class="dp-row"><button class="btn sm" data-reply>Reply</button><button class="btn sm" data-res>' + (c.done ? 'Reopen' : 'Resolve') + '</button><button class="btn sm" data-del>Delete</button>' + (c.mentions && c.mentions.some((m) => m.email) ? '<button class="btn sm" data-mail>Email @mentioned</button>' : '') + '</div></div>';
      }).join('') + (list.length ? '' : '<p class="dp-muted">No comments yet. Select text and press Ctrl+Alt+M.</p>');
    b.querySelector('[data-new]').onclick = () => CM.add();
    b.querySelector('[data-prev]').onclick = () => CM.move(-1);
    b.querySelector('[data-next]').onclick = () => CM.move(1);
    b.querySelector('[data-done]').onchange = (e) => { DP.set('cmShowDone', e.target.checked); DP.refreshPane('comments'); };
    b.querySelector('[data-mine]').onchange = (e) => { DP.set('cmMine', e.target.checked); DP.refreshPane('comments'); };
    b.addEventListener('click', async (e) => {
      const card = e.target.closest('.dp-card'); if (!card) return; const id = card.dataset.id;
      if (e.target.closest('[data-reply]')) { const t = await CM.ask('Reply', ''); if (t && t.trim()) CM.edit(id, null, (c) => { c.replies = (c.replies || []).concat({ id: DP.uid('r'), a: DP.user().name, t: DP.now(), text: t, mentions: CM.mentions(t) }); c.done = false; }); return; }
      if (e.target.closest('[data-res]')) { CM.edit(id, null, (c) => { c.done = !c.done; }); return; }
      if (e.target.closest('[data-del]')) { if (await UI.confirm('Delete this comment and its replies?', { title: 'Delete comment', ok: 'Delete', danger: true })) CM.remove(id); return; }
      if (e.target.closest('[data-mail]')) { const c = CM.all().find((x) => x.id === id); const to = (c.mentions || []).filter((m) => m.email).map((m) => m.email).join(','); const a = CM.anchor(id); window.open('mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent('You were mentioned in “' + (DP.doc().title || 'a document') + '”') + '&body=' + encodeURIComponent((a ? '“' + a.textContent.slice(0, 200) + '”\n\n' : '') + c.a + ': ' + c.text), '_self'); return; }
      const ed2 = e.target.closest('[data-edit]');
      if (ed2) { const rid = ed2.dataset.edit; const c = CM.all().find((x) => x.id === id); const r = rid ? (c.replies || []).find((x) => x.id === rid) : c; const t = await CM.ask('Edit comment', (r || c).text); if (t != null) CM.edit(id, rid || null, (x) => { x.text = t; x.edited = true; x.mentions = CM.mentions(t); }); return; }
      CM.focus(id);
    });
  });
  CM.move = (dir) => {
    const ids = Array.from(DP.ed().querySelectorAll('.cm[data-cm]')).map((n) => n.dataset.cm).filter((v, i, a) => a.indexOf(v) === i);
    if (!ids.length) return UI.toast('No comments');
    const on = DP.ed().querySelector('.cm.on'); let i = on ? ids.indexOf(on.dataset.cm) : -1;
    CM.focus(ids[(i + dir + ids.length) % ids.length]);
    if (!DP.paneOpen('comments')) CM.pane();
  };
  CM.resolveAll = () => { const l = CM.all(); l.forEach((c) => { c.done = true; }); CM.save(l, 'Resolve all comments'); UI.toast('Resolved ' + l.length + ' comments'); };
  CM.deleteAll = async () => { const l = CM.all(); if (!l.length) return UI.toast('No comments'); if (!(await UI.confirm('Delete all ' + l.length + ' comments?', { title: 'Delete all comments', ok: 'Delete', danger: true }))) return; DP.ed().querySelectorAll('.cm[data-cm]').forEach((n) => n.replaceWith(...Array.from(n.childNodes))); DP.fire(); CM.save([], 'Delete all comments'); };
  DP.css('dp-cm-css', `.doc-editor .cm { background: color-mix(in srgb, #f2c94c 38%, transparent); border-bottom: 2px solid #f2c94c; cursor: pointer; }
.doc-editor .cm.on { background: color-mix(in srgb, #f2994a 45%, transparent); }
.doc-editor.cm-hide .cm { background: none; border: 0; }
@media print { .doc-editor:not(.tc-print) .cm { background: none; border: 0; } }`);
  DP.onEditor((ed) => {
    /* convert the older inline notes */
    const old = Array.from(ed.querySelectorAll('span.doc-comment'));
    if (old.length) {
      const list = CM.all();
      old.forEach((s) => { const id = DP.uid('cm'); list.push({ id, a: DP.user().name, t: DP.now(), text: s.getAttribute('title') || '', replies: [], done: false }); s.className = 'cm'; s.removeAttribute('title'); s.removeAttribute('style'); s.dataset.cm = id; });
      DP.fire(); DP.patch({ comments: list }, 'Convert comments');
    }
    ed.addEventListener('click', (e) => { const c = e.target.closest('.cm[data-cm]'); if (c) { if (!DP.paneOpen('comments')) CM.pane(); CM.focus(c.dataset.cm); } });
    ed.classList.toggle('cm-hide', !!DP.get('cmHide'));
  });

  /* ---------- status bar ---------- */
  DP.status(20, () => {
    if (!DP.doc()) return null;
    const on = TC.on(), n = TC.list().length, c = CM.all().filter((x) => !x.done).length;
    const box = U.h('<span style="display:flex;gap:4px;align-items:center"></span>');
    const b1 = U.h('<button title="Track changes (Ctrl+Shift+E)" class="' + (on ? 'on' : '') + '">Track changes: ' + (on ? 'On' : 'Off') + (DP.meta('tcLock') ? ' 🔒' : '') + '</button>'); b1.onclick = () => TC.setOn(!on);
    box.appendChild(b1);
    if (n) { const b2 = U.h('<button title="Reviewing pane">' + n + ' change' + (n === 1 ? '' : 's') + '</button>'); b2.onclick = TC.pane; box.appendChild(b2); }
    if (c) { const b3 = U.h('<button title="Comments">💬 ' + c + '</button>'); b3.onclick = CM.pane; box.appendChild(b3); }
    return box;
  });

  /* ---------- keys ---------- */
  DP.key('ctrl+shift+e', () => TC.setOn(!TC.on()));
  DP.key('ctrl+alt+m', () => CM.add());
})();

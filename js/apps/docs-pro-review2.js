/* Docs Pro review, part 2: Compare, Combine, sharing and co-authoring, and protection.
   - Compare two documents (GSD documents or Word, OpenDocument, HTML or text files): a new document shows the differences
     as tracked changes, word by word. Combine merges several reviewers' copies of one original into one document.
   - Co-authoring: live editing between browsers on the same network over WebRTC (no server: the two sides swap a
     connection code by any means), with remote cursors and Word-style paragraph locks. On one device, open tabs also show
     who else has the document open. Review files (.gsdreview) carry a copy out for review and back for merging.
   - Protection: password encryption (AES-GCM, PBKDF2), Restrict editing (read only, tracked changes only, comments only,
     filling in forms) with editable exceptions, Mark as Final, and digital signatures (ECDSA P-256) with signature lines. */
(function () {
  'use strict';
  const DP = K.dp, U = K.util, UI = K.ui, esc = U.esc;
  if (!DP || !DP.tc) return;
  const TC = DP.tc, CM = DP.cm;

  /* ======================================================================= DIFF */
  /* Myers' O(ND) diff on two arrays of strings: returns [['=', i, j] | ['-', i, -1] | ['+', -1, j]] */
  const myers = (a, b) => {
    const n = a.length, m = b.length, max = n + m, off = max + 1;
    const v = new Int32Array(2 * max + 3); const trace = [];
    for (let d = 0; d <= max; d++) {
      trace.push(v.slice(off - d - 1, off + d + 2));
      for (let k = -d; k <= d; k += 2) {
        let x = (k === -d || (k !== d && v[off + k - 1] < v[off + k + 1])) ? v[off + k + 1] : v[off + k - 1] + 1;
        let y = x - k;
        while (x < n && y < m && a[x] === b[y]) { x++; y++; }
        v[off + k] = x;
        if (x >= n && y >= m) return back(trace, d, n, m);
      }
    }
    return [];
  };
  const back = (trace, D, n, m) => {
    const ops = []; let x = n, y = m;
    const get = (d, k) => trace[d][k + d + 1];
    for (let d = D; d > 0; d--) {
      const k = x - y;
      const pk = (k === -d || (k !== d && get(d, k - 1) < get(d, k + 1))) ? k + 1 : k - 1;
      const px = get(d, pk), py = px - pk;
      const sx = pk === k + 1 ? px : px + 1, sy = sx - k;
      while (x > sx && y > sy) { ops.push(['=', x - 1, y - 1]); x--; y--; }
      if (pk === k + 1) ops.push(['+', -1, py]); else ops.push(['-', px, -1]);
      x = px; y = py;
    }
    while (x > 0 && y > 0) { ops.push(['=', x - 1, y - 1]); x--; y--; }
    return ops.reverse();
  };
  DP.myers = myers;
  const TOK = /\s+|[\p{L}\p{N}'’_-]+|[^\s\p{L}\p{N}]/gu;
  const tokens = (s) => String(s || '').match(TOK) || [];
  DP.tokens = tokens;
  const norm = (el) => el.tagName + ':' + (el.textContent || '').replace(/\s+/g, ' ').trim() + (el.querySelectorAll ? '#' + el.querySelectorAll('img').length : '');
  const sim = (a, b) => { const A = new Set(tokens(a.textContent.toLowerCase()).filter((t) => /\S/.test(t))), B = new Set(tokens(b.textContent.toLowerCase()).filter((t) => /\S/.test(t))); if (!A.size && !B.size) return a.tagName === b.tagName ? 1 : 0; let i = 0; A.forEach((t) => { if (B.has(t)) i++; }); return i / (A.size + B.size - i); };
  /* the top-level blocks of some html; loose text is wrapped in a paragraph */
  const units = (html) => {
    const box = document.createElement('div'); box.innerHTML = DP.clean(html || '');
    const out = []; let loose = null;
    Array.from(box.childNodes).forEach((n) => {
      if (n.nodeType === 1 && !/^(SPAN|B|I|U|A|STRONG|EM|S|SUB|SUP|CODE|MARK|FONT|IMG|BR|INS|DEL|SMALL|KBD)$/.test(n.tagName)) { loose = null; out.push(n); return; }
      if (n.nodeType === 3 && !n.data.trim()) return;
      if (!loose) { loose = document.createElement('p'); out.push(loose); }
      loose.appendChild(n.cloneNode(true));
    });
    return out;
  };
  const mk = (tag, st) => { const e = document.createElement(tag); e.className = tag === 'ins' ? 'tc-ins' : 'tc-del'; e.dataset.a = st.a; e.dataset.t = st.t; e.dataset.tc = DP.uid('c'); return e; };
  /* wrap every text node and picture of an element */
  const wrapAll = (el, tag, st) => {
    DP.textNodes(el).forEach((t) => { if (!t.data.length) return; const w = mk(tag, st); t.parentNode.insertBefore(w, t); w.appendChild(t); });
    el.querySelectorAll('img').forEach((im) => { const w = mk(tag, st); im.parentNode.insertBefore(w, im); w.appendChild(im); });
    return el;
  };
  /* text node and offset for a character position */
  const locate = (root, at) => {
    const nodes = DP.textNodes(root); let pos = 0;
    for (const t of nodes) { if (at <= pos + t.length && (at > pos || at === 0)) return { node: t, off: at - pos }; pos += t.length; }
    const last = nodes[nodes.length - 1]; return last ? { node: last, off: last.length } : null;
  };
  /* wraps: [{s, e, tag, st}] by character range; inserts: [{at, text, tag, st}] */
  const applyEdits = (root, wraps, inserts) => {
    wraps.slice().sort((x, y) => y.s - x.s).forEach((w) => {
      let pos = 0; const segs = [];
      DP.textNodes(root).forEach((t) => { const a = Math.max(w.s, pos), b = Math.min(w.e, pos + t.length); if (b > a) segs.push({ t, a: a - pos, b: b - pos }); pos += t.length; });
      segs.reverse().forEach(({ t, a, b }) => { if (b < t.length) t.splitText(b); const mid = a > 0 ? t.splitText(a) : t; const e = mk(w.tag, w.st); mid.parentNode.insertBefore(e, mid); e.appendChild(mid); });
    });
    inserts.slice().sort((x, y) => y.at - x.at).forEach((ins) => {
      const e = mk(ins.tag, ins.st); e.textContent = ins.text;
      const loc = locate(root, ins.at);
      if (!loc) { root.appendChild(e); return; }
      let { node, off } = loc;
      if (off === node.length) { let n = node; while (n.parentNode !== root && !n.nextSibling && /^(INS|DEL)$/.test(n.parentNode.tagName)) n = n.parentNode; if (n !== node) { n.parentNode.insertBefore(e, n.nextSibling); return; } }
      if (off === 0) { node.parentNode.insertBefore(e, node); return; }
      const rest = node.splitText(off); rest.parentNode.insertBefore(e, rest);
    });
    return root;
  };
  /* token edits that turn element a into element b: wraps on b's text and inserts of a's text into b, or the reverse */
  const tokenOps = (aText, bText) => {
    const ta = tokens(aText), tb = tokens(bText), ops = myers(ta, tb);
    const out = []; let pa = 0, pb = 0;
    ops.forEach(([o, i, j]) => {
      if (o === '=') { pa += ta[i].length; pb += tb[j].length; return; }
      const last = out[out.length - 1];
      if (o === '-') { if (last && last.o === '-' && last.at === pb && last.endA === pa) { last.text += ta[i]; last.endA += ta[i].length; } else out.push({ o, at: pb, a: pa, endA: pa + ta[i].length, text: ta[i] }); pa += ta[i].length; }
      else { if (last && last.o === '+' && last.e === pb) { last.e += tb[j].length; last.text += tb[j]; } else out.push({ o, s: pb, e: pb + tb[j].length, aAt: pa, text: tb[j] }); pb += tb[j].length; }
    });
    return out;
  };
  /* align the blocks of two documents: returns rows {a, b} (a or b may be null) in b's order */
  const align = (A, B) => {
    const ops = myers(A.map(norm), B.map(norm)), rows = [];
    let gapA = [], gapB = [];
    const flush = () => {
      let ai = 0;
      gapB.forEach((b) => {
        let best = -1, bs = 0.34;
        for (let k = ai; k < gapA.length; k++) { const s = sim(gapA[k], b); if (s > bs) { bs = s; best = k; } }
        if (best >= 0) { for (; ai < best; ai++) rows.push({ a: gapA[ai], b: null }); rows.push({ a: gapA[best], b, changed: true }); ai = best + 1; } else rows.push({ a: null, b });
      });
      for (; ai < gapA.length; ai++) rows.push({ a: gapA[ai], b: null });
      gapA = []; gapB = [];
    };
    ops.forEach(([o, i, j]) => { if (o === '=') { flush(); rows.push({ a: A[i], b: B[j], same: true }); } else if (o === '-') gapA.push(A[i]); else gapB.push(B[j]); });
    flush();
    return rows;
  };
  DP.compareHtml = (origHtml, revHtml, author) => {
    const st = { a: author || 'Author', t: DP.now() };
    const rows = align(units(origHtml), units(revHtml));
    const out = document.createElement('div'); let ins = 0, del = 0;
    rows.forEach((r) => {
      if (r.same) { out.appendChild(r.b.cloneNode(true)); return; }
      if (r.a && !r.b) { out.appendChild(wrapAll(r.a.cloneNode(true), 'del', st)); del++; return; }
      if (!r.a && r.b) { out.appendChild(wrapAll(r.b.cloneNode(true), 'ins', st)); ins++; return; }
      const b = r.b.cloneNode(true);
      if (r.a.tagName !== r.b.tagName) { b.dataset.tcp = 'Changed from ' + r.a.tagName.toLowerCase() + ' to ' + r.b.tagName.toLowerCase(); b.dataset.tcpA = st.a; b.dataset.tcpT = st.t; }
      const ops = tokenOps(r.a.textContent, r.b.textContent);
      applyEdits(b, ops.filter((o) => o.o === '+').map((o) => ({ s: o.s, e: o.e, tag: 'ins', st })), ops.filter((o) => o.o === '-').map((o) => ({ at: o.at, text: o.text, tag: 'del', st })));
      ops.forEach((o) => { if (o.o === '+') ins++; else del++; });
      out.appendChild(b);
    });
    return { html: out.innerHTML, ins, del };
  };
  /* merge several revisions of one base document; revisions: [{html, author}] */
  DP.combineHtml = (baseHtml, revisions) => {
    const base = units(baseHtml), now = DP.now();
    const before = base.map(() => []), after = [], deleted = base.map(() => null), edits = base.map(() => ({ wraps: [], inserts: [] }));
    revisions.forEach((rv) => {
      const st = { a: rv.author || 'Reviewer', t: now };
      const rows = align(base, units(rv.html));
      let pending = [];
      rows.forEach((r) => {
        if (!r.a) { pending.push(wrapAll(r.b.cloneNode(true), 'ins', st)); return; }
        const i = base.indexOf(r.a);
        before[i].push(...pending); pending = [];
        if (!r.b) { if (!deleted[i]) deleted[i] = st; return; }
        if (r.same) return;
        tokenOps(r.b.textContent, r.a.textContent).forEach((o) => {
          /* ops that turn the revision into the base: '+' marks base text the reviewer removed, '-' marks reviewer text to add */
          if (o.o === '+') edits[i].wraps.push({ s: o.s, e: o.e, tag: 'del', st });
          else edits[i].inserts.push({ at: o.at, text: o.text, tag: 'ins', st });
        });
      });
      after.push(...pending);
    });
    const out = document.createElement('div');
    base.forEach((u, i) => {
      before[i].forEach((n) => out.appendChild(n));
      if (deleted[i]) { out.appendChild(wrapAll(u.cloneNode(true), 'del', deleted[i])); return; }
      /* overlapping deletions from two reviewers: keep the first */
      const w = edits[i].wraps.sort((x, y) => x.s - y.s).filter((x, k, arr) => !arr.slice(0, k).some((p) => x.s < p.e && p.s < x.e));
      out.appendChild(applyEdits(u.cloneNode(true), w, edits[i].inserts));
    });
    after.forEach((n) => out.appendChild(n));
    return out.innerHTML;
  };

  /* ---------- picking documents and files ---------- */
  const readSource = async (v) => {
    if (v === '__file') {
      const f = await DP.pickFile(K.imp ? K.imp.accept.docs : '.docx,.odt,.html,.htm,.txt,.md');
      if (!f) return null;
      const r = K.imp ? await K.imp.read(f, 'docs') : { title: f.name, html: '<p>' + esc(await f.text()) + '</p>' };
      return { title: r.title || f.name, html: U.sanitizeHtml(r.html || ''), author: '' };
    }
    const d = K.db.get('docs', v); return d ? { title: d.title, html: DP.htmlOf(d), author: '' } : null;
  };
  DP.htmlOf = (d) => { if (!d) return ''; if (d.id === DP.id() && DP.ed()) return DP.clean(DP.ed().innerHTML); if (d.enc && DP.enc && DP.enc.plain[d.id] != null) return DP.enc.plain[d.id]; return d.html || ''; };
  const docOptions = (cur) => K.db.all('docs').sort((a, b) => b.updated - a.updated).map((d) => ({ value: d.id, label: (d.title || 'Untitled') + (d.id === cur ? ' (this document)' : '') })).concat([{ value: '__file', label: 'A file on this device…' }]);
  const openNew = (title, html, extra) => { const d = K.db.create('docs', Object.assign({ title, html, text: U.stripHtml(html) }, extra || {}), { label: title }); location.hash = '#/docs/' + d.id; return d; };
  DP.compareUI = async () => {
    const cur = DP.id(), opts = docOptions(cur);
    const v = await UI.form({ title: 'Compare documents', ok: 'Compare', fields: [{ name: 'a', label: 'Original document', type: 'select', options: opts, value: cur }, { name: 'b', label: 'Revised document', type: 'select', options: opts, value: (opts.find((o) => o.value !== cur && o.value !== '__file') || opts[0]).value }, { name: 'who', label: 'Label changes with', value: 'Revised' }] });
    if (!v) return;
    const a = await readSource(v.a); if (!a) return; const b = await readSource(v.b); if (!b) return;
    const r = DP.compareHtml(a.html, b.html, v.who || 'Revised');
    openNew('Comparison of ' + a.title + ' and ' + b.title, r.html, { compared: { a: a.title, b: b.title, at: DP.now() } });
    UI.toast('Compared: ' + r.ins + ' insertions and ' + r.del + ' deletions are shown as tracked changes');
    setTimeout(() => TC.pane(), 400);
  };
  DP.combineUI = async () => {
    const cur = DP.id(), opts = docOptions(cur);
    const body = U.h('<div><label class="dp-field"><span>Original document</span><select class="inp" data-o>' + opts.map((o) => '<option value="' + esc(o.value) + '"' + (o.value === cur ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</select></label><div data-revs></div><button class="btn sm" data-add>Add another revised copy</button></div>');
    const revs = body.querySelector('[data-revs]');
    const addRow = () => { const row = U.h('<div class="dp-row"><select class="inp" data-r style="flex:2">' + opts.map((o) => '<option value="' + esc(o.value) + '">' + esc(o.label) + '</option>').join('') + '</select><input class="inp" data-w placeholder="Reviewer name" style="flex:1" value="Reviewer ' + (revs.children.length + 1) + '"></div>'); revs.appendChild(row); };
    addRow(); body.querySelector('[data-add]').onclick = addRow;
    const ok = await UI.modal({ title: 'Combine revisions', body, wide: true, actions: [{ label: 'Cancel', value: null }, { label: 'Combine', primary: true, value: true }] });
    if (!ok) return;
    const base = await readSource(body.querySelector('[data-o]').value); if (!base) return;
    const list = [];
    for (const row of Array.from(revs.children)) { const s = await readSource(row.querySelector('[data-r]').value); if (s) list.push({ html: s.html, author: row.querySelector('[data-w]').value || 'Reviewer' }); }
    if (!list.length) return;
    openNew('Combined: ' + base.title, DP.combineHtml(base.html, list), { track: true });
    UI.toast('Combined ' + list.length + ' revised cop' + (list.length === 1 ? 'y' : 'ies') + ' into one document with tracked changes');
    setTimeout(() => TC.pane(), 400);
  };

  /* ======================================================================= SHARING */
  const SH = (DP.share = {});
  /* review files: a copy goes out, the reviewed copy comes back and is merged */
  SH.sendForReview = () => {
    const d = DP.doc(); const pkg = { gsdReview: 1, title: d.title, html: DP.htmlOf(d), comments: d.comments || [], from: DP.user().name, sent: DP.now(), origin: d.id };
    DP.download(DP.safeName(d.title) + '.gsdreview', JSON.stringify(pkg), 'application/json');
    UI.toast('Review file saved. Send it to your reviewer; they open it with “Open a review file” in GSD.');
  };
  SH.openReview = async () => {
    const f = await DP.pickFile('.gsdreview,.json'); if (!f) return;
    let p; try { p = JSON.parse(await f.text()); } catch (e) { return UI.toast('That is not a review file', { error: true }); }
    if (!p.gsdReview) return UI.toast('That is not a review file', { error: true });
    if (p.returned) return SH.mergeReview(p);
    openNew(p.title + ' (for review)', U.sanitizeHtml(p.html), { track: true, comments: p.comments || [], review: { from: p.from, sent: p.sent, origin: p.origin, base: U.sanitizeHtml(p.html) } });
    UI.toast('Track changes is on. When you are done, use “Return the review file”.');
  };
  SH.returnReview = () => {
    const d = DP.doc(); if (!d.review) return UI.toast('This document did not come from a review file');
    const pkg = { gsdReview: 1, returned: 1, title: d.title.replace(/ \(for review\)$/, ''), html: DP.htmlOf(d), base: d.review.base, comments: d.comments || [], from: DP.user().name, sent: DP.now(), origin: d.review.origin };
    DP.download(DP.safeName(pkg.title) + ' - reviewed by ' + DP.safeName(DP.user().name) + '.gsdreview', JSON.stringify(pkg), 'application/json');
  };
  SH.mergeReview = async (p) => {
    let target = p.origin && K.db.get('docs', p.origin);
    if (!target) { UI.toast('The original is not in this GSD. A new document is made instead.'); target = null; }
    const reviewer = p.from || 'Reviewer';
    /* the reviewer's tracked changes keep their author; untracked edits are found by comparing with the copy that was sent */
    const accepted = (html) => { const b = document.createElement('div'); b.innerHTML = html; b.querySelectorAll('ins.tc-ins').forEach((n) => n.replaceWith(...Array.from(n.childNodes))); b.querySelectorAll('del.tc-del').forEach((n) => n.remove()); return b.innerHTML; };
    const merged = DP.combineHtml(accepted(p.base || ''), [{ html: accepted(U.sanitizeHtml(p.html)), author: reviewer }]);
    const comments = ((target && target.comments) || []).concat((p.comments || []).filter((c) => !((target && target.comments) || []).some((x) => x.id === c.id)));
    if (target) {
      const vs = (target.versions || []).slice(); vs.unshift({ at: Date.now(), title: target.title, html: target.html, label: 'Before merging ' + reviewer + '’s review' });
      K.db.update('docs', target.id, { html: merged, text: U.stripHtml(merged), comments, versions: vs.slice(0, 15) }, { label: 'Merge review' });
      location.hash = '#/docs/' + target.id; setTimeout(() => K.shell.render && K.shell.render(), 50);
    } else openNew(p.title + ' (merged)', merged, { comments });
    UI.toast(reviewer + '’s changes are shown as tracked changes');
    setTimeout(() => TC.pane(), 500);
  };
  /* the system share sheet, where the browser has one */
  SH.shareCopy = async () => {
    const d = DP.doc(); if (!d) return;
    const v = await UI.form({ title: 'Share a copy', ok: 'Share', fields: [{ name: 'f', label: 'Format', type: 'select', options: [{ value: 'docx', label: 'Word (.docx)' }, { value: 'pdf', label: 'PDF' }, { value: 'gsdreview', label: 'GSD review file' }, { value: 'html', label: 'Web page' }], value: 'docx' }] });
    if (!v) return;
    let blob, name = DP.safeName(d.title);
    if (v.f === 'gsdreview') { blob = new Blob([JSON.stringify({ gsdReview: 1, title: d.title, html: DP.htmlOf(d), comments: d.comments || [], from: DP.user().name, sent: DP.now(), origin: d.id })], { type: 'application/json' }); name += '.gsdreview'; }
    else if (v.f === 'html') { blob = new Blob(['<!DOCTYPE html><meta charset="utf-8"><title>' + esc(d.title) + '</title>' + DP.htmlOf(d)], { type: 'text/html' }); name += '.html'; }
    else if (DP.files && DP.files[v.f + 'Blob']) { blob = await DP.files[v.f + 'Blob'](d); name += '.' + v.f; }
    else return UI.toast('That format is not ready');
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: d.title }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    DP.download(name, blob); UI.toast('This browser has no share sheet, so the copy was downloaded');
  };

  /* ---------- live co-authoring ---------- */
  const CO = (DP.co = { peers: [], role: null, docId: null, remote: {} });
  const pack = async (obj) => { const s = new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream('deflate-raw')); const u8 = new Uint8Array(await new Response(s).arrayBuffer()); let b = ''; u8.forEach((x) => { b += String.fromCharCode(x); }); return 'GSD1.' + btoa(b); };
  const unpack = async (code) => { const t = String(code || '').trim().replace(/^GSD1\./, ''); const bin = atob(t), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return JSON.parse(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()); };
  const gather = (pc) => new Promise((res) => { if (pc.iceGatheringState === 'complete') return res(); const t = setTimeout(res, 4000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } }); });
  const newPeer = () => { if (typeof RTCPeerConnection === 'undefined') throw new Error('This browser cannot make direct connections (WebRTC is missing)'); return new RTCPeerConnection({ iceServers: [] }); };
  const bid = () => 'b' + Math.random().toString(36).slice(2, 9);
  const ensureIds = () => { const ed = DP.ed(); if (!ed) return; const seen = new Set(); Array.from(ed.children).forEach((c) => { if (!c.dataset.bid || seen.has(c.dataset.bid)) c.dataset.bid = bid(); seen.add(c.dataset.bid); }); };
  DP.stripper((box) => box.querySelectorAll('[data-bid]').forEach((n) => n.removeAttribute('data-bid')));
  let lastSent = new Map();
  const snapshot = () => { const m = new Map(); Array.from(DP.ed().children).forEach((c, i, arr) => m.set(c.dataset.bid, { html: c.outerHTML, after: i ? arr[i - 1].dataset.bid : null })); return m; };
  CO.send = (msg, except) => CO.peers.forEach((p) => { if (p !== except && p.dc && p.dc.readyState === 'open') try { p.dc.send(JSON.stringify(msg)); } catch (e) { /* ignore */ } });
  CO.active = () => CO.peers.some((p) => p.dc && p.dc.readyState === 'open') && DP.id() === CO.docId;
  const pushEdits = U.debounce(() => {
    if (!CO.active()) return;
    ensureIds(); const now = snapshot(), ops = [];
    now.forEach((v, k) => { const o = lastSent.get(k); if (!o || o.html !== v.html || o.after !== v.after) ops.push({ bid: k, html: v.html, after: v.after }); });
    lastSent.forEach((v, k) => { if (!now.has(k)) ops.push({ bid: k, del: true }); });
    lastSent = now;
    if (ops.length) CO.send({ t: 'ops', ops, from: DP.user().name });
  }, 220);
  const caretMsg = U.debounce(() => {
    if (!CO.active()) return; const s = getSelection(); const ed = DP.ed(); if (!s.rangeCount || !ed.contains(s.anchorNode)) return;
    let blk = s.anchorNode; while (blk && blk.parentNode !== ed) blk = blk.parentNode;
    if (!blk || !blk.dataset) return;
    const r = document.createRange(); r.selectNodeContents(blk); r.setEnd(s.anchorNode, s.anchorOffset);
    CO.send({ t: 'caret', bid: blk.dataset.bid, off: r.toString().length, user: DP.user().name, color: DP.user().color });
  }, 120);
  /* apply remote block edits; my caret stays where it was */
  const applyOps = (ops) => {
    const ed = DP.ed(); if (!ed) return;
    const s = getSelection(); let keep = null;
    if (s.rangeCount && ed.contains(s.anchorNode)) { let blk = s.anchorNode; while (blk && blk.parentNode !== ed) blk = blk.parentNode; if (blk && blk.dataset) { const r = document.createRange(); r.selectNodeContents(blk); r.setEnd(s.anchorNode, s.anchorOffset); keep = { bid: blk.dataset.bid, off: r.toString().length }; } }
    ops.forEach((o) => {
      const cur = ed.querySelector(':scope > [data-bid="' + CSS.escape(o.bid) + '"]');
      if (o.del) { if (cur) cur.remove(); lastSent.delete(o.bid); return; }
      const tmp = document.createElement('div'); tmp.innerHTML = U.sanitizeHtml(o.html); const n = tmp.firstElementChild; if (!n) return; n.dataset.bid = o.bid;
      if (cur) cur.replaceWith(n);
      else { const prev = o.after && ed.querySelector(':scope > [data-bid="' + CSS.escape(o.after) + '"]'); if (prev) prev.after(n); else ed.insertBefore(n, ed.firstChild); }
      lastSent.set(o.bid, { html: n.outerHTML, after: o.after });
    });
    if (keep) { const blk = ed.querySelector(':scope > [data-bid="' + CSS.escape(keep.bid) + '"]'); const loc = blk && locate(blk, keep.off); if (loc) { const r = document.createRange(); r.setStart(loc.node, Math.min(loc.off, loc.node.length)); r.collapse(true); s.removeAllRanges(); s.addRange(r); } }
    CO.silent = true; DP.fire(); CO.silent = false; drawCarets();
  };
  const drawCarets = () => {
    const ed = DP.ed(), host = DP.page(); if (!ed || !host) return;
    host.style.position = 'relative';
    host.querySelectorAll('.co-caret').forEach((n) => n.remove());
    ed.querySelectorAll('[data-co-lock]').forEach((n) => { n.removeAttribute('data-co-lock'); n.style.removeProperty('outline'); });
    Object.values(CO.remote).forEach((c) => {
      if (Date.now() - c.at > 15000) return;
      const blk = ed.querySelector(':scope > [data-bid="' + CSS.escape(c.bid) + '"]'); if (!blk) return;
      blk.setAttribute('data-co-lock', c.user); blk.style.outline = '2px dashed ' + c.color;
      const loc = locate(blk, c.off); let rect;
      if (loc) { const r = document.createRange(); r.setStart(loc.node, Math.min(loc.off, loc.node.length)); r.collapse(true); rect = r.getBoundingClientRect(); }
      if (!rect || (!rect.height && !rect.left)) rect = blk.getBoundingClientRect();
      const hr = host.getBoundingClientRect();
      const m = U.h('<div class="co-caret" style="position:absolute;left:' + (rect.left - hr.left) + 'px;top:' + (rect.top - hr.top) + 'px;height:' + Math.max(14, rect.height) + 'px;border-left:2px solid ' + c.color + ';pointer-events:none;z-index:5"><span style="position:absolute;top:-16px;left:-2px;background:' + c.color + ';color:#fff;font-size:10px;padding:0 4px;border-radius:3px;white-space:nowrap">' + esc(c.user) + '</span></div>');
      host.appendChild(m);
    });
  };
  DP.stripper((box) => box.querySelectorAll('[data-co-lock]').forEach((n) => { n.removeAttribute('data-co-lock'); n.style.removeProperty('outline'); if (!n.getAttribute('style')) n.removeAttribute('style'); }));
  const wire = (peer) => {
    const dc = peer.dc;
    dc.onopen = () => {
      UI.toast('Connected: co-authoring is live');
      if (CO.role === 'host') { ensureIds(); lastSent = snapshot(); dc.send(JSON.stringify({ t: 'doc', title: DP.doc().title, html: DP.ed().innerHTML, comments: DP.doc().comments || [], from: DP.user().name })); }
      dc.send(JSON.stringify({ t: 'hello', user: DP.user().name, color: DP.user().color }));
      DP.drawStatus();
    };
    dc.onclose = () => { UI.toast('A co-author disconnected'); CO.peers = CO.peers.filter((p) => p !== peer); DP.drawStatus(); };
    dc.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.t === 'doc' && CO.role === 'guest') {
        const d = K.db.create('docs', { title: m.title + ' (shared)', html: U.sanitizeHtml(m.html), text: '', comments: m.comments || [] }, { label: 'Join co-authoring' });
        CO.docId = d.id; location.hash = '#/docs/' + d.id; setTimeout(() => { ensureIds(); lastSent = snapshot(); }, 600);
        return;
      }
      if (CO.role === 'host') CO.send(m, peer); /* relay to the other guests */
      if (m.t === 'hello') { peer.user = m.user; UI.toast(m.user + ' joined'); DP.drawStatus(); }
      else if (m.t === 'ops' && DP.id() === CO.docId) applyOps(m.ops);
      else if (m.t === 'caret') { CO.remote[m.user] = Object.assign(m, { at: Date.now() }); drawCarets(); }
      else if (m.t === 'comments' && DP.id() === CO.docId) { DP.patch({ comments: m.comments }, 'Co-author comments'); DP.refreshPane('comments'); }
    };
  };
  CO.host = async () => {
    const d = DP.doc(); if (!d) return;
    CO.role = 'host'; CO.docId = d.id;
    const pc = newPeer(), dc = pc.createDataChannel('gsd'); const peer = { pc, dc }; wire(peer);
    await pc.setLocalDescription(await pc.createOffer()); await gather(pc);
    const code = await pack(pc.localDescription);
    const body = U.h('<div><p>1. Send this code to your co-author (chat, email, a USB stick: anything). Both computers must be on the same network.</p><textarea class="inp" rows="4" readonly style="width:100%;font:11px var(--mono)"></textarea><div class="dp-row"><button class="btn sm" data-copy>Copy code</button></div><p>2. Paste the answer code they send back:</p><textarea class="inp" rows="4" data-ans style="width:100%;font:11px var(--mono)" placeholder="GSD1.…"></textarea></div>');
    body.querySelector('textarea').value = code; body.querySelector('[data-copy]').onclick = () => K.copyText ? K.copyText(code) : navigator.clipboard.writeText(code);
    const ok = await UI.modal({ title: 'Start co-authoring', body, wide: true, actions: [{ label: 'Cancel', value: null }, { label: 'Connect', primary: true, onClick: (b) => b.querySelector('[data-ans]').value }] });
    if (!ok) { pc.close(); return; }
    try { await pc.setRemoteDescription(await unpack(ok)); CO.peers.push(peer); UI.toast('Connecting…'); } catch (e) { pc.close(); DP.fail(new Error('That answer code did not work')); }
  };
  CO.join = async () => {
    const code = await UI.prompt('Paste the code from the person who started the session', '', { title: 'Join co-authoring', ok: 'Next' });
    if (!code) return;
    CO.role = 'guest';
    const pc = newPeer(); const peer = { pc, dc: null };
    pc.ondatachannel = (e) => { peer.dc = e.channel; wire(peer); };
    try { await pc.setRemoteDescription(await unpack(code)); } catch (e) { return DP.fail(new Error('That code did not work')); }
    await pc.setLocalDescription(await pc.createAnswer()); await gather(pc);
    CO.peers.push(peer);
    const ans = await pack(pc.localDescription);
    const body = U.h('<div><p>Send this answer code back. The document opens here once you are connected.</p><textarea class="inp" rows="5" readonly style="width:100%;font:11px var(--mono)"></textarea></div>');
    body.querySelector('textarea').value = ans;
    UI.modal({ title: 'Your answer code', body, wide: true, actions: [{ label: 'Copy', onClick: () => { (K.copyText || navigator.clipboard.writeText.bind(navigator.clipboard))(ans); return false; } }, { label: 'Done', primary: true, value: true }] });
  };
  CO.leave = () => { CO.peers.forEach((p) => { try { p.pc.close(); } catch (e) { /* ignore */ } }); CO.peers = []; CO.role = null; CO.remote = {}; drawCarets(); DP.drawStatus(); UI.toast('Co-authoring ended'); };
  DP.onEditor((ed) => {
    ed.addEventListener('input', () => { if (!CO.silent) pushEdits(); });
    document.addEventListener('selectionchange', caretMsg);
    /* paragraph locks: a block someone else is typing in cannot be edited here */
    ed.addEventListener('beforeinput', (e) => {
      if (!CO.active()) return; const s = getSelection(); if (!s.rangeCount) return;
      let blk = s.anchorNode; while (blk && blk.parentNode !== ed) blk = blk.parentNode;
      const who = blk && blk.getAttribute && blk.getAttribute('data-co-lock');
      if (who) { e.preventDefault(); UI.toast(who + ' is editing this paragraph', { ms: 1200 }); }
    }, true);
  });
  const origSave = CM.save; CM.save = (list, label) => { origSave(list, label); if (CO.active()) CO.send({ t: 'comments', comments: list }); };
  /* who else has this document open in another tab of this browser */
  const TAB = DP.uid('tab'); let chan = null; const here = {};
  try { chan = new BroadcastChannel('gsd-docs-presence'); chan.onmessage = (e) => { const m = e.data || {}; if (m.tab === TAB) return; if (m.bye) delete here[m.tab]; else here[m.tab] = { id: m.id, user: m.user, at: Date.now() }; DP.drawStatus(); }; } catch (e) { chan = null; }
  setInterval(() => { if (chan && DP.id() && document.visibilityState === 'visible') chan.postMessage({ tab: TAB, id: DP.id(), user: DP.user().name }); }, 5000);
  window.addEventListener('pagehide', () => { if (chan) chan.postMessage({ tab: TAB, bye: 1 }); });
  DP.status(25, () => {
    const id = DP.id(); if (!id) return null;
    const others = Object.values(here).filter((h) => h.id === id && Date.now() - h.at < 12000).length;
    const live = CO.active() ? CO.peers.filter((p) => p.dc && p.dc.readyState === 'open').length : 0;
    if (!others && !live) return null;
    const b = U.h('<button title="People editing this document">👥 ' + (live ? live + ' co-author' + (live === 1 ? '' : 's') + ' live' : '') + (others ? (live ? ' · ' : '') + others + ' other tab' + (others === 1 ? '' : 's') : '') + '</button>');
    b.onclick = () => UI.menu(b, [{ label: 'Leave the session', icon: 'close', run: CO.leave }]);
    return b;
  });

  /* ======================================================================= PROTECTION */
  /* ---------- password encryption ---------- */
  const ENC = (DP.enc = { plain: {}, keys: {} });
  const b64 = (u8) => { let s = ''; new Uint8Array(u8).forEach((x) => { s += String.fromCharCode(x); }); return btoa(s); };
  const unb64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const derive = async (pw, salt) => crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' }, await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  ENC.seal = async (id, html) => { const k = ENC.keys[id]; if (!k) return null; const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.key, new TextEncoder().encode(html)); return { v: 1, salt: k.salt, iv: b64(iv), ct: b64(ct) }; };
  ENC.open = async (enc, pw) => { const salt = unb64(enc.salt), key = await derive(pw, salt); const html = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(enc.iv) }, key, unb64(enc.ct))); return { key, html }; };
  const sealSoon = {};
  DP.saveHook((id, patch) => {
    const d = K.db.get('docs', id); if (!d || !d.enc || patch.enc === null) return null;
    if (patch.versions) delete patch.versions;
    if (!patch.html) return patch;
    if (!ENC.keys[id]) return Object.assign(patch, { html: '', text: '' });
    ENC.plain[id] = patch.html;
    clearTimeout(sealSoon[id]);
    sealSoon[id] = setTimeout(async () => { const e = await ENC.seal(id, ENC.plain[id]); if (e) K.db.update('docs', id, { enc: e }, { silent: true, label: 'Encrypt document' }); }, 300);
    return Object.assign(patch, { html: '', text: '' });
  });
  ENC.unlock = async () => {
    const d = DP.doc(); if (!d || !d.enc) return;
    const pw = await UI.prompt('Password', '', { title: 'This document is encrypted', ok: 'Open' });
    if (pw === null) return;
    try {
      const r = await ENC.open(d.enc, pw);
      ENC.keys[d.id] = { key: r.key, salt: d.enc.salt }; ENC.plain[d.id] = r.html;
      const ed = DP.ed(); ed.innerHTML = r.html; ed.setAttribute('contenteditable', 'true'); DP.banner('enc', null);
      UI.toast('Unlocked for this session');
    } catch (e) { UI.toast('Wrong password', { error: true }); }
  };
  ENC.set = async () => {
    const d = DP.doc(); if (!d) return;
    if (d.enc) return ENC.remove();
    const v = await UI.form({ title: 'Encrypt with password', ok: 'Encrypt', fields: [{ name: 'a', label: 'Password', type: 'password' }, { name: 'b', label: 'Type it again', type: 'password' }] });
    if (!v) return; if (!v.a || v.a.length < 4) return UI.toast('Use at least 4 characters', { error: true }); if (v.a !== v.b) return UI.toast('The passwords do not match', { error: true });
    const saltU = crypto.getRandomValues(new Uint8Array(16)), salt = b64(saltU);
    ENC.keys[d.id] = { key: await derive(v.a, saltU), salt };
    const html = DP.htmlOf(d); ENC.plain[d.id] = html;
    const enc = await ENC.seal(d.id, html);
    K.db.update('docs', d.id, { enc, html: '', text: '', versions: [] }, { silent: true, label: 'Encrypt document' });
    DP.drawStatus();
    UI.toast('Encrypted. If you forget the password, the document cannot be recovered.', { ms: 5000 });
  };
  ENC.remove = async () => {
    const d = DP.doc(); if (!d || !d.enc) return;
    if (!ENC.keys[d.id]) { await ENC.unlock(); if (!ENC.keys[d.id]) return; }
    if (!(await UI.confirm('Remove the password from this document? It will be stored as plain text again.', { title: 'Remove encryption', ok: 'Remove' }))) return;
    const html = ENC.plain[d.id] || '';
    K.db.update('docs', d.id, { enc: null, html, text: U.stripHtml(html) }, { silent: true, label: 'Remove encryption' });
    delete ENC.keys[d.id]; delete ENC.plain[d.id]; DP.drawStatus(); UI.toast('Encryption removed');
  };
  DP.onEditor((ed, id) => {
    const d = K.db.get('docs', id); if (!d || !d.enc) return;
    if (ENC.plain[id] != null && ENC.keys[id]) { ed.innerHTML = ENC.plain[id]; return; }
    ed.innerHTML = ''; ed.setAttribute('contenteditable', 'false');
    DP.banner('enc', '🔒 This document is encrypted.', [{ label: 'Enter password', primary: true, run: ENC.unlock }]);
    setTimeout(ENC.unlock, 50);
  });
  /* exports of an encrypted document use the unlocked text */
  if (K.apps.docs && K.apps.docs.exportDoc) { const ex = K.apps.docs.exportDoc; K.apps.docs.exportDoc = (d, fmt) => ex(d && d.enc ? Object.assign({}, d, { html: ENC.plain[d.id] || '' }) : d, fmt); }

  /* ---------- restrict editing ---------- */
  const RX = (DP.rx = {});
  RX.state = () => DP.meta('restrict', null);
  const allowedAt = (node) => {
    const r = RX.state(); if (!r) return true;
    node = node && (node.nodeType === 1 ? node : node.parentElement); if (!node) return false;
    if (r.mode === 'tracked') return true;
    if (node.closest('.rx-ok')) return true;
    if (r.mode === 'forms') return !!node.closest('.cc,.ff');
    return false;
  };
  RX.allowedSel = () => { const s = getSelection(); if (!s.rangeCount) return false; return allowedAt(s.anchorNode) && allowedAt(s.focusNode); };
  let warned = 0;
  const refuse = () => { if (Date.now() - warned > 1500) { warned = Date.now(); const r = RX.state(); UI.toast(r.mode === 'forms' ? 'This document is protected: you can only fill in the form fields' : r.mode === 'comments' ? 'This document is protected: you can only add comments' : 'This part of the document is protected', { ms: 1500 }); } };
  DP.execHookFirst((cmd) => {
    const r = RX.state(); const fin = DP.meta('final');
    if (!r && !fin) return undefined;
    if (/^(copy|selectall)$/i.test(cmd)) return undefined;
    if (fin) { UI.toast('Marked as final. Choose “Edit anyway” to change it.'); return false; }
    if (!RX.allowedSel()) { refuse(); return false; }
    return undefined;
  });
  RX.paint = () => {
    const ed = DP.ed(); if (!ed) return;
    const r = RX.state(), fin = DP.meta('final'), enc = DP.meta('enc') && !ENC.keys[DP.id()];
    if (enc) return;
    const lockAll = fin || (r && (r.mode === 'readonly' || r.mode === 'comments') && !ed.querySelector('.rx-ok'));
    ed.setAttribute('contenteditable', lockAll ? 'false' : 'true');
    ed.classList.toggle('rx-on', !!r);
    if (fin) DP.banner('final', '✔ <b>Marked as final.</b> The author has finished this document.', [{ label: 'Edit anyway', run: () => { DP.patch({ final: false }, 'Edit anyway'); RX.paint(); } }]);
    else DP.banner('final', null);
    if (r) DP.banner('rx', '🛡 <b>Restricted editing:</b> ' + ({ readonly: 'read only', tracked: 'only tracked changes', comments: 'only comments', forms: 'only filling in forms' }[r.mode]) + (ed.querySelector('.rx-ok') ? ', except highlighted areas' : '') + '.', [{ label: 'Stop protection', run: RX.stop }]);
    else DP.banner('rx', null);
    if (r && r.mode === 'tracked' && !TC.on()) DP.patch({ track: true }, 'Track changes on');
  };
  DP.onEditor((ed) => {
    ed.addEventListener('beforeinput', (e) => { const r = RX.state(); if (!r && !DP.meta('final')) return; if (DP.meta('final') || !RX.allowedSel()) { e.preventDefault(); e.stopImmediatePropagation(); refuse(); } }, true);
    RX.paint();
  });
  DP.css('dp-rx-css', '.doc-editor.rx-on .rx-ok { background: color-mix(in srgb, #ffd54f 30%, transparent); outline: 1px dashed #c9a400; } @media print { .doc-editor .rx-ok { background: none; outline: 0; } }');
  RX.exception = () => {
    DP.restore(); const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return UI.toast('Select the text everyone may edit');
    const r = s.getRangeAt(0); const sp = document.createElement('span'); sp.className = 'rx-ok'; sp.dataset.rx = 'Everyone';
    try { r.surroundContents(sp); } catch (e) { sp.appendChild(r.extractContents()); r.insertNode(sp); }
    DP.fire(); UI.toast('Everyone may edit the selected text when protection is on');
  };
  RX.clearExceptions = () => { DP.ed().querySelectorAll('.rx-ok').forEach((n) => n.replaceWith(...Array.from(n.childNodes))); DP.fire(); };
  RX.start = async () => {
    if (RX.state()) return RX.stop();
    const v = await UI.form({ title: 'Restrict editing', ok: 'Start protection', fields: [{ name: 'mode', label: 'Allow only this type of editing', type: 'select', value: 'readonly', options: [{ value: 'readonly', label: 'No changes (read only)' }, { value: 'tracked', label: 'Tracked changes' }, { value: 'comments', label: 'Comments' }, { value: 'forms', label: 'Filling in forms' }] }, { name: 'a', label: 'Password (optional)', type: 'password' }, { name: 'b', label: 'Type it again', type: 'password' }] });
    if (!v) return; if ((v.a || '') !== (v.b || '')) return UI.toast('The passwords do not match', { error: true });
    const salt = DP.uid('s');
    DP.patch({ restrict: { mode: v.mode, salt, hash: v.a ? await DP.sha256(salt + v.a) : '' } }, 'Restrict editing');
    if (v.mode === 'tracked') DP.patch({ track: true }, 'Track changes on');
    RX.paint(); DP.drawStatus();
  };
  RX.stop = async () => {
    const r = RX.state(); if (!r) return;
    if (r.hash) { const pw = await UI.prompt('Password', '', { title: 'Stop protection', ok: 'Stop' }); if (pw === null) return; if ((await DP.sha256(r.salt + pw)) !== r.hash) return UI.toast('Wrong password', { error: true }); }
    DP.patch({ restrict: null }, 'Stop protection'); RX.paint(); UI.toast('Protection stopped');
  };
  /* accepting or rejecting is not allowed when only tracked changes are allowed */
  const origResolve = TC.resolve; TC.resolve = (c, accept) => { const r = RX.state(); if (r && r.mode === 'tracked') { refuse(); throw new Error('Accepting and rejecting are off while the document only allows tracked changes'); } return origResolve(c, accept); };
  RX.markFinal = async () => {
    const fin = !DP.meta('final');
    if (fin && !(await UI.confirm('Mark this document as final? Editing is switched off until someone chooses “Edit anyway”.', { title: 'Mark as final', ok: 'Mark as final' }))) return;
    DP.patch({ final: fin }, fin ? 'Mark as final' : 'Edit anyway'); RX.paint();
  };

  /* ---------- digital signatures ---------- */
  const SG = (DP.sig = {});
  const fp = async (jwk) => (await DP.sha256(jwk.x + '.' + jwk.y)).slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
  /* what a signature covers: the title and the text and formatting, without comments, signature pictures or co-authoring marks */
  SG.canon = (d) => { const box = document.createElement('div'); box.innerHTML = DP.htmlOf(d); box.querySelectorAll('.sigline').forEach((n) => { n.removeAttribute('data-signed'); const im = n.querySelector('.sig-img'); if (im) im.innerHTML = ''; }); box.querySelectorAll('.cm[data-cm]').forEach((n) => n.replaceWith(...Array.from(n.childNodes))); box.normalize(); return (d.title || '') + '\u0000' + box.innerHTML; };
  SG.identity = () => DP.get('sigId', null);
  SG.makeIdentity = async () => {
    const cur = SG.identity();
    const v = await UI.form({ title: cur ? 'Replace your signing identity' : 'Create your signing identity', ok: 'Create', fields: [{ name: 'name', label: 'Full name', value: (cur && cur.name) || (DP.user().name === 'You' ? '' : DP.user().name) }, { name: 'title', label: 'Title (optional)', value: (cur && cur.title) || '' }, { name: 'email', label: 'Email (optional)', value: (cur && cur.email) || '' }] });
    if (!v || !v.name) return null;
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const id = { name: v.name, title: v.title || '', email: v.email || '', pub: await crypto.subtle.exportKey('jwk', kp.publicKey), priv: await crypto.subtle.exportKey('jwk', kp.privateKey), created: DP.now() };
    DP.set('sigId', id); UI.toast('Signing identity created. Fingerprint ' + await fp(id.pub)); return id;
  };
  SG.sign = async (line) => {
    const d = DP.doc(); if (!d) return;
    let id = SG.identity(); if (!id) { id = await SG.makeIdentity(); if (!id) return; }
    const pad = U.h('<div><label class="dp-field"><span>Purpose for signing</span><input class="inp" data-p value="I approve this document"></label><div class="dp-field"><span>Signature (draw, or leave empty to use your typed name)</span><canvas width="460" height="120" style="border:1px solid var(--line);border-radius:6px;background:#fff;touch-action:none;width:100%"></canvas></div><button class="btn sm" data-clear>Clear</button> <button class="btn sm" data-img>Use a picture…</button></div>');
    const cv = pad.querySelector('canvas'), g = cv.getContext('2d'); let drew = false, img = null;
    g.lineWidth = 2.2; g.lineCap = 'round'; g.strokeStyle = '#123';
    let down = false; const P = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.onpointerdown = (e) => { down = true; drew = true; cv.setPointerCapture(e.pointerId); g.beginPath(); g.moveTo(...P(e)); };
    cv.onpointermove = (e) => { if (!down) return; g.lineTo(...P(e)); g.stroke(); };
    cv.onpointerup = () => { down = false; };
    pad.querySelector('[data-clear]').onclick = () => { g.clearRect(0, 0, cv.width, cv.height); drew = false; img = null; };
    pad.querySelector('[data-img]').onclick = async () => { const f = await DP.pickFile('image/*'); if (f) { img = await DP.fileToDataUrl(f); const im = new Image(); im.onload = () => { g.clearRect(0, 0, cv.width, cv.height); const s = Math.min(cv.width / im.width, cv.height / im.height); g.drawImage(im, 0, 0, im.width * s, im.height * s); drew = true; }; im.src = img; } };
    const ok = await UI.modal({ title: 'Sign as ' + id.name, body: pad, wide: true, actions: [{ label: 'Cancel', value: null }, { label: 'Sign', primary: true, value: true }] });
    if (!ok) return;
    const picture = drew ? cv.toDataURL('image/png') : '';
    if (line) { const im = line.querySelector('.sig-img'); if (im) im.innerHTML = picture ? '<img src="' + picture + '" alt="Signature of ' + esc(id.name) + '" style="max-height:60px">' : '<span style="font:italic 26px Georgia,serif">' + esc(id.name) + '</span>'; line.setAttribute('data-signed', id.name); DP.fire(); }
    const fresh = DP.doc();
    const priv = await crypto.subtle.importKey('jwk', id.priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const data = new TextEncoder().encode(SG.canon(fresh));
    const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, priv, data);
    const list = (fresh.signatures || []).concat({ name: id.name, title: id.title, email: id.email, purpose: pad.querySelector('[data-p]').value, at: DP.now(), pub: id.pub, sig: b64(sig), hash: await DP.sha256(SG.canon(fresh)) });
    DP.patch({ signatures: list, final: true }, 'Sign document'); RX.paint();
    UI.toast('Signed. The document is marked as final; any later edit makes the signature invalid.', { ms: 4000 });
    SG.pane();
  };
  SG.verify = async (d, s) => {
    try {
      const pub = await crypto.subtle.importKey('jwk', s.pub, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, unb64(s.sig), new TextEncoder().encode(SG.canon(d)));
      const mine = SG.identity(), f = await fp(s.pub), trusted = (mine && (await fp(mine.pub)) === f) || (DP.get('trustedKeys', []) || []).some((k) => k.fp === f);
      return { ok, trusted, fp: f };
    } catch (e) { return { ok: false, trusted: false, fp: '' }; }
  };
  SG.pane = () => DP.pane('sigs', 'Signatures', async (b) => {
    const d = DP.doc(), list = d.signatures || [];
    b.innerHTML = '<p class="dp-muted">Checking…</p>';
    const res = await Promise.all(list.map((s) => SG.verify(d, s)));
    const me = SG.identity();
    b.innerHTML = list.map((s, i) => '<div class="dp-card"><div class="who">' + (res[i].ok ? '✅' : '❌') + ' ' + esc(s.name) + (s.title ? ' <span class="when">' + esc(s.title) + '</span>' : '') + '</div><div class="body">' + (res[i].ok ? (res[i].trusted ? 'Valid signature.' : 'Valid signature, but the signer is not in your trusted list.') : '<b>Invalid:</b> the document changed after it was signed, or the signature is damaged.') + '<br><span class="dp-muted">' + esc(s.purpose || '') + ' · ' + esc(DP.when(s.at)) + '<br>Key ' + esc(res[i].fp) + '</span></div><button class="btn sm" data-rm="' + i + '">Remove</button></div>').join('') +
      (list.length ? '' : '<p class="dp-muted">No signatures. Sign to show the document has not changed since you approved it.</p>') +
      '<div class="dp-row"><button class="btn sm primary" data-sign>Sign this document</button><button class="btn sm" data-line>Add a signature line</button></div>' +
      '<div class="dp-row"><button class="btn sm" data-id>' + (me ? 'Replace my identity' : 'Create my identity') + '</button><button class="btn sm" data-exp' + (me ? '' : ' disabled') + '>Export my public key</button><button class="btn sm" data-trust>Trust a public key…</button></div>' +
      (me ? '<p class="dp-muted sm">You sign as ' + esc(me.name) + '. Your private key stays in this browser.</p>' : '');
    b.querySelector('[data-sign]').onclick = () => SG.sign(null);
    b.querySelector('[data-line]').onclick = SG.addLine;
    b.querySelector('[data-id]').onclick = async () => { await SG.makeIdentity(); SG.pane(); };
    const ex = b.querySelector('[data-exp]'); if (me) ex.onclick = async () => DP.download(DP.safeName(me.name) + '.gsdkey', JSON.stringify({ gsdKey: 1, name: me.name, title: me.title, email: me.email, pub: me.pub, fp: await fp(me.pub) }), 'application/json');
    b.querySelector('[data-trust]').onclick = async () => { const f = await DP.pickFile('.gsdkey,.json'); if (!f) return; try { const k = JSON.parse(await f.text()); if (!k.pub) throw 0; const t = (DP.get('trustedKeys', []) || []).filter((x) => x.fp !== k.fp); t.push({ name: k.name, fp: await fp(k.pub) }); DP.set('trustedKeys', t); UI.toast('You now trust ' + k.name); SG.pane(); } catch (e) { UI.toast('That is not a public key file', { error: true }); } };
    b.querySelectorAll('[data-rm]').forEach((x) => { x.onclick = async () => { if (!(await UI.confirm('Remove this signature?', { title: 'Remove signature', ok: 'Remove', danger: true }))) return; const l = (DP.doc().signatures || []).slice(); l.splice(+x.dataset.rm, 1); DP.patch({ signatures: l }, 'Remove signature'); SG.pane(); }; });
  }, { refresh: true });
  SG.addLine = async () => {
    const v = await UI.form({ title: 'Signature line', ok: 'Insert', fields: [{ name: 'name', label: 'Suggested signer', value: '' }, { name: 'title', label: 'Signer’s title', value: '' }, { name: 'email', label: 'Signer’s email', value: '' }, { name: 'instr', label: 'Instructions to the signer', value: 'Before signing, check that the content is correct.' }] });
    if (!v) return;
    DP.insertHtml('<div class="sigline" contenteditable="false" data-sigline="' + esc(JSON.stringify(v)) + '" style="width:300px;margin:18px 0"><div class="sig-img" style="min-height:48px;display:flex;align-items:flex-end;gap:8px"><span style="font-size:28px;color:#888">✕</span></div><div style="border-top:1px solid #333;padding-top:2px;font-size:12px"><b>' + esc(v.name) + '</b>' + (v.title ? '<br>' + esc(v.title) : '') + '</div></div><p><br></p>');
  };
  DP.onEditor((ed) => { ed.addEventListener('dblclick', (e) => { const l = e.target.closest('.sigline'); if (l) { e.preventDefault(); SG.sign(l); } }); });
  DP.status(30, () => {
    const d = DP.doc(); if (!d) return null; const parts = [];
    if (d.enc) parts.push('🔒 Encrypted'); if (d.restrict) parts.push('🛡 Restricted'); if (d.final) parts.push('✔ Final'); if ((d.signatures || []).length) parts.push('✍ Signed');
    if (!parts.length) return null; const b = U.h('<button title="Protection">' + parts.join(' · ') + '</button>'); b.onclick = () => (d.signatures || []).length ? SG.pane() : d.restrict ? RX.stop() : null; return b;
  });
})();

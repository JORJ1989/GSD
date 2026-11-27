/* Insert function browser for Sheets: every registered function by category, searchable, with its syntax.
   Adds an "fx" toolbar button next to the pivot button; the chosen function is written into the current cell. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, F = K.formula, esc = U.esc;
  const FB = (K.fnBrowser = K.fnBrowser || {});
  const CSS = '.fb-wrap{display:flex;gap:10px;min-height:320px}.fb-cats{width:170px;max-height:380px;overflow:auto;border-right:1px solid var(--border,#ddd);padding-right:8px}.fb-cats button{display:block;width:100%;text-align:left;background:none;border:0;padding:5px 6px;border-radius:5px;cursor:pointer;color:inherit;font:inherit}.fb-cats button.on{background:var(--accent-soft,#e6efff);font-weight:600}.fb-main{flex:1;min-width:0}.fb-list{max-height:250px;overflow:auto;border:1px solid var(--border,#ddd);border-radius:6px;margin-top:6px}.fb-list div{padding:4px 8px;cursor:pointer}.fb-list div.on{background:var(--accent-soft,#e6efff)}.fb-syn{margin-top:8px;padding:8px;border-radius:6px;background:var(--surface-2,#f4f4f4);font-family:ui-monospace,monospace;font-size:12px;word-break:break-word}';
  FB.list = () => F.FUNCTIONS.slice().sort().map((n) => ({ name: n, cat: (F.META[n] || {}).cat || 'Other', syn: (F.META[n] || {}).syn || n + '()' }));
  FB.categories = () => { const m = {}; FB.list().forEach((f) => { m[f.cat] = (m[f.cat] || 0) + 1; }); return Object.keys(m).sort().map((c) => [c, m[c]]); };
  FB.search = (q, cat) => { q = (q || '').trim().toLowerCase(); return FB.list().filter((f) => (!cat || cat === 'All' || f.cat === cat) && (!q || f.name.toLowerCase().includes(q) || f.syn.toLowerCase().includes(q))); };
  /* the text that goes into the cell: "=NAME(" so the user can continue typing */
  FB.insertText = (name, current) => { const t = String(current || ''); return t.startsWith('=') && t.length > 1 ? t + name + '(' : '=' + name + '('; };
  FB.insert = (name) => {
    const x = K.edPlus && K.edPlus.apps && K.edPlus.apps.sheets ? K.edPlus.apps.sheets.ctx() : null;
    const id = K.shell.route && K.shell.route.id, s = id && K.db.get('sheets', id), cur = x && x.cur && x.cur();
    if (!s || !cur) return UI.toast('Click a cell first', { error: true });
    const a = F.addr(cur.r, cur.c), cells = Object.assign({}, s.cells || {});
    cells[a] = FB.insertText(name, cells[a]);
    K.db.update('sheets', id, { cells }, { label: 'Insert ' + name });
    try { K.shell.render(); } catch (e) { /* ignore */ }
    UI.toast(name + ' put in ' + a + ' – edit the arguments in the cell');
  };
  FB.open = () => {
    if (!document.getElementById('fb-css')) { const st = document.createElement('style'); st.id = 'fb-css'; st.textContent = CSS; document.head.appendChild(st); }
    let cat = 'All', q = '', pick = null;
    const body = U.h('<div class="fb-wrap"><div class="fb-cats"></div><div class="fb-main"><input type="search" class="fb-q" placeholder="Search ' + FB.list().length + ' functions" style="width:100%"><div class="fb-list"></div><div class="fb-syn">Pick a function</div></div></div>');
    const cats = body.querySelector('.fb-cats'), list = body.querySelector('.fb-list'), syn = body.querySelector('.fb-syn'), inp = body.querySelector('.fb-q');
    const draw = () => {
      const cs = [['All', FB.list().length]].concat(FB.categories());
      cats.innerHTML = cs.map((c) => '<button data-c="' + esc(c[0]) + '" class="' + (c[0] === cat ? 'on' : '') + '">' + esc(c[0]) + ' <small>' + c[1] + '</small></button>').join('');
      const r = FB.search(q, cat).slice(0, 400);
      list.innerHTML = r.map((f) => '<div data-n="' + esc(f.name) + '" class="' + (f.name === pick ? 'on' : '') + '">' + esc(f.name) + '</div>').join('') || '<div>No match</div>';
      const f = pick && F.META[pick]; syn.textContent = f ? f.syn + '   [' + f.cat + ']' : 'Pick a function';
    };
    cats.onclick = (e) => { const b = e.target.closest('button'); if (b) { cat = b.getAttribute('data-c'); draw(); } };
    list.onclick = (e) => { const d = e.target.closest('div[data-n]'); if (d) { pick = d.getAttribute('data-n'); draw(); } };
    list.ondblclick = (e) => { const d = e.target.closest('div[data-n]'); if (d) { FB.insert(d.getAttribute('data-n')); const m = document.querySelector('.modal-close,[data-close]'); if (m) m.click(); } };
    inp.oninput = () => { q = inp.value; draw(); };
    draw();
    UI.modal({ title: 'Insert function', wide: true, body, actions: [{ label: 'Insert', primary: true, onClick: () => { if (!pick) { UI.toast('Pick a function first', { error: true }); return false; } FB.insert(pick); } }, { label: 'Cancel' }] });
    setTimeout(() => inp.focus(), 50);
  };
  FB.inject = () => {
    const t = document.querySelector('.view-sheets .title-inp'), bar = t && t.closest('.toolbar');
    if (!bar || bar.querySelector('[data-fnbrowser]')) return;
    const b = U.h('<button class="icon-btn" data-fnbrowser title="Insert function" style="font-style:italic;font-weight:600">fx</button>');
    b.onclick = () => FB.open();
    const anchor = bar.querySelector('[data-pivot]') || bar.querySelector('[data-pluse]') || bar.querySelector('[data-more]');
    if (anchor) bar.insertBefore(b, anchor); else bar.appendChild(b);
  };
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  let queued = false;
  const queue = () => { if (!queued) { queued = true; (window.requestAnimationFrame || setTimeout)(() => { queued = false; try { FB.inject(); } catch (e) { console.warn(e); } }); } };
  new MutationObserver(queue).observe(document.getElementById('view') || document.body, { childList: true, subtree: true });
  queue();
})();

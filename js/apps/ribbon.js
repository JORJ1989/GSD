/* Ribbon: an Office-style ribbon (tabs, grouped controls, split buttons, colour palettes, galleries) for the Docs,
   Sheets and Slides editors. It sits on top of the existing editors: it drives their own buttons and menus where they
   exist and adds new commands (font and size, colours, borders, number formats, line spacing, layouts, themes).
   Load after power-out.js and before main.js. Each editor keeps its title bar; the old formatting rows are hidden
   while the ribbon is shown. Double-click a tab, or use the arrow at the right, to collapse the ribbon. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc, F = K.formula;
  const RB = (K.ribbon = { defs: {}, version: 1 });
  const q = (s, r) => (r || document).querySelector(s);
  const qa = (s, r) => Array.from((r || document).querySelectorAll(s));
  const view = (k) => q('.view-' + k);
  const LS = { get: (k, d) => { try { const v = localStorage.getItem('gsd.rb.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('gsd.rb.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
  const toast = (m, o) => UI.toast(m, o);
  const rafq = (() => { let p = 0; return (fn) => { if (p) return; p = 1; requestAnimationFrame(() => { p = 0; try { fn(); } catch (e) { console.warn('ribbon', e); } }); }; })();
  const pad2 = (n) => String(n).padStart(2, '0');

  /* ---------------------------------------------------------------- styles */
  const CSS = `
.rb{flex:none;background:var(--surface);border-bottom:1px solid var(--line);user-select:none;-webkit-user-select:none;font-size:12px}
.rb-tabs{display:flex;align-items:flex-end;gap:1px;padding:0 10px;background:var(--surface-2);border-bottom:1px solid var(--line);overflow-x:auto}
.rb-tab{border:0;border-bottom:2px solid transparent;margin-bottom:-1px;background:transparent;padding:7px 13px;font:inherit;font-size:13px;color:var(--text-2);cursor:pointer;white-space:nowrap}
.rb-tab:hover{background:var(--hover);color:var(--text)}
.rb-tab.on{background:var(--surface);color:var(--accent);border-bottom-color:var(--accent);font-weight:600}
.rb-tab.file{background:var(--accent);color:#fff;font-weight:600;margin-right:6px;padding:7px 16px}
.rb-tab.file:hover{filter:brightness(1.1);background:var(--accent);color:#fff}
.rb-fill{flex:1}
.rb-qa{display:flex;align-items:center;gap:1px;padding-bottom:2px}
.rb-body{display:flex;align-items:stretch;padding:5px 6px 3px;overflow-x:auto;min-height:88px}
.rb.collapsed .rb-body{display:none}
.rb-grp{display:flex;flex-direction:column;padding:0 7px;border-right:1px solid var(--line);flex:none}
.rb-grp:last-child{border-right:0}
.rb-gi{display:flex;gap:3px;align-items:flex-start;flex:1}
.rb-gl{text-align:center;color:var(--text-3);font-size:11px;padding-top:3px;white-space:nowrap}
.rb-col{display:flex;flex-direction:column;gap:2px;justify-content:flex-start}
.rb-row{display:flex;align-items:center;gap:1px}
.rb-b{display:inline-flex;align-items:center;justify-content:center;gap:4px;min-width:26px;height:26px;padding:0 5px;border:1px solid transparent;background:transparent;color:var(--text);font:inherit;font-size:12px;cursor:pointer;white-space:nowrap}
.rb-b:hover{background:var(--hover);border-color:var(--line-2)}
.rb-b.on{background:var(--sel);border-color:var(--accent);color:var(--accent)}
.rb-b:disabled{opacity:.4;pointer-events:none}
.rb-b svg.i{width:16px;height:16px}
.rb-b.lg{flex-direction:column;height:66px;min-width:50px;padding:4px 6px;gap:2px;justify-content:flex-start}
.rb-b.lg .rb-ic{font-size:22px;line-height:28px;height:28px;display:flex;align-items:center}
.rb-b.lg svg.i{width:24px;height:24px}
.rb-b.lg .rb-lb{white-space:normal;text-align:center;line-height:1.15;max-width:64px}
.rb-b .rb-caret{font-size:8px;opacity:.7}
.rb-split{display:inline-flex}
.rb-split.lg{flex-direction:column;align-items:stretch}
.rb-split.lg .rb-b.lg{height:46px}
.rb-split.lg .rb-b.arrow{height:18px;width:100%}
.rb-split:not(.lg) .rb-b:first-child{padding-right:3px}
.rb-split:not(.lg) .rb-b.arrow{min-width:14px;padding:0 2px}
.rb-in{height:26px;border:1px solid var(--line-2);background:var(--surface);color:var(--text);font:inherit;font-size:12px;padding:0 6px;min-width:0}
.rb-sel{height:26px;border:1px solid var(--line-2);background:var(--surface);color:var(--text);font:inherit;font-size:12px;padding:0 2px;min-width:0}
.rb-sw{display:block;height:3px;width:16px;margin-top:1px;background:var(--rbc,#c62828)}
.rb-cb{display:flex;flex-direction:column;align-items:center;line-height:1}
.rb-gal{display:flex;gap:3px;align-items:stretch}
.rb-gt{border:1px solid var(--line-2);background:var(--surface);cursor:pointer;padding:4px 8px;min-width:62px;font:inherit;color:var(--text);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
.rb-gt:hover{border-color:var(--accent)}
.rb-gt.on{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.rb-gt small{font-size:10px;color:var(--text-3)}
.rb-gt .pv{display:block;width:50px;height:30px;border:1px solid var(--line-2);position:relative;overflow:hidden}
.rb-pop{position:fixed;z-index:60;background:var(--surface);border:1px solid var(--line-2);box-shadow:var(--shadow,0 6px 24px rgba(0,0,0,.2));padding:8px;font-size:12px;max-height:80vh;overflow:auto}
.rb-pal{display:grid;grid-template-columns:repeat(10,20px);gap:2px}
.rb-pal i{display:block;width:20px;height:20px;border:1px solid rgba(0,0,0,.18);cursor:pointer}
.rb-pal i:hover{outline:2px solid var(--accent);outline-offset:1px}
.rb-pl{margin:6px 0 4px;color:var(--text-2);font-size:11px}
.rb-pb{display:block;width:100%;text-align:left;border:0;background:transparent;padding:4px 6px;font:inherit;color:var(--text);cursor:pointer}
.rb-pb:hover{background:var(--hover)}
.rb-tg{display:grid;gap:2px}
.rb-tg i{display:block;width:17px;height:17px;border:1px solid var(--line-2);background:var(--surface)}
.rb-tg i.h{background:var(--sel);border-color:var(--accent)}
.rb-sym{display:grid;grid-template-columns:repeat(10,28px);gap:1px}
.rb-sym button{width:28px;height:28px;border:1px solid transparent;background:transparent;font-size:15px;cursor:pointer;color:var(--text)}
.rb-sym button:hover{background:var(--hover);border-color:var(--line-2)}
.rb-size{width:54px}
.view-docs.rb-on .toolbar.fmt{display:none!important}
.view-sheets.rb-on .toolbar>:is([data-f],[data-al],[data-fill],[data-nf],[data-sort],[data-chart],[data-rows],[data-freeze],[data-sfind],[data-sum],[data-data]){display:none!important}
.view-sheets.rb-on .toolbar>.sep{display:none!important}
.view-slides.rb-on .toolbar>[data-add]{display:none!important}
.view-sheets .rb-nohead thead,.view-sheets .rb-nohead th.rh{display:none}
.view-slides.rb-nothumbs .deck-thumbs{display:none}
.view-slides.rb-noinsp .deck-insp{display:none}
.view-slides.rb-sorter .deck-stage,.view-slides.rb-sorter .deck-insp{display:none}
.view-slides.rb-sorter .deck-thumbs{width:auto;flex:1;display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px;border-right:0;align-content:start}
.view-slides.rb-sorter .thumb{width:auto}
.slide.rb-a-left h1,.slide.rb-a-left h2,.slide.rb-a-left .sb{text-align:left}
.slide.rb-a-center h1,.slide.rb-a-center h2,.slide.rb-a-center .sb,.slide.rb-a-center .sq-by{text-align:center}
.slide.rb-a-right h1,.slide.rb-a-right h2,.slide.rb-a-right .sb,.slide.rb-a-right .sq-by{text-align:right}
.slide.rb-s-80 h1,.slide.rb-s-80 h2,.slide.rb-s-80 .sb{zoom:.8}
.slide.rb-s-90 h1,.slide.rb-s-90 h2,.slide.rb-s-90 .sb{zoom:.9}
.slide.rb-s-110 h1,.slide.rb-s-110 h2,.slide.rb-s-110 .sb{zoom:1.1}
.slide.rb-s-125 h1,.slide.rb-s-125 h2,.slide.rb-s-125 .sb{zoom:1.25}
.slide.rb-s-150 h1,.slide.rb-s-150 h2,.slide.rb-s-150 .sb{zoom:1.5}
@media (max-width:700px){.rb-tab{padding:7px 9px}.rb-body{min-height:0}}
@media print{.rb{display:none!important}}
`;
  const style = document.createElement('style');
  style.setAttribute('data-ribbon', '');
  style.textContent = CSS;
  document.head.appendChild(style);

  /* ---------------------------------------------------------------- number formats (Sheets) */
  if (!F.__rbFormat) {
    F.__rbFormat = true;
    const f0 = F.format;
    const cur = () => (K.pref ? K.pref('sheetsCurrency') : '$');
    const loc = (x, d) => x.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
    F.format = function (v, fmt) {
      if (typeof v === 'number' && typeof fmt === 'string' && fmt) {
        const [k, n] = fmt.split(':'); const d = n === undefined ? 2 : +n;
        if (k === 'dec') return loc(v, d);
        if (k === 'curd') return (v < 0 ? '-' : '') + cur() + loc(Math.abs(v), d);
        if (k === 'pctd') return loc(v * 100, d) + '%';
        if (k === 'acct') return v < 0 ? '(' + cur() + loc(-v, d) + ')' : cur() + ' ' + loc(v, d);
        if (k === 'sci') return v.toExponential(d);
        if (k === 'ldate') return new Date(Date.UTC(1899, 11, 30) + Math.round(v * 86400000)).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
        if (k === 'time') { const s = Math.round((v - Math.floor(v)) * 86400); return pad2(Math.floor(s / 3600) % 24) + ':' + pad2(Math.floor(s / 60) % 60) + ':' + pad2(s % 60); }
      }
      return f0.call(F, v, fmt);
    };
  }

  /* ---------------------------------------------------------------- popups and palettes */
  let pop = null;
  const closePop = () => { if (pop) { pop.el.remove(); document.removeEventListener('mousedown', pop.away, true); pop = null; } };
  const popup = (anchor, node) => {
    UI.closeMenu(); closePop();
    const el = U.h('<div class="rb-pop"></div>');
    el.appendChild(node);
    el.addEventListener('mousedown', (e) => { if (!e.target.closest('input,select,textarea')) e.preventDefault(); });
    document.body.appendChild(el);
    const r = anchor.getBoundingClientRect();
    el.style.left = Math.max(4, Math.min(r.left, innerWidth - el.offsetWidth - 4)) + 'px';
    el.style.top = (r.bottom + 2 + el.offsetHeight > innerHeight ? Math.max(4, r.top - el.offsetHeight - 2) : r.bottom + 2) + 'px';
    const away = (e) => { if (!el.contains(e.target) && !anchor.contains(e.target)) closePop(); };
    document.addEventListener('mousedown', away, true);
    pop = { el, away };
    return el;
  };
  const hex2 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (h, t, to) => '#' + hex2(h).map((c) => Math.round(c + (to - c) * t).toString(16).padStart(2, '0')).join('');
  const PALETTE = (() => {
    const grey = ['#000000', '#434343', '#666666', '#999999', '#b7b7b7', '#cccccc', '#d9d9d9', '#efefef', '#f3f3f3', '#ffffff'];
    const vivid = ['#980000', '#ff0000', '#ff9900', '#ffff00', '#00a550', '#00bcd4', '#4a86e8', '#0000ff', '#9900ff', '#e91e8c'];
    return grey.concat(vivid, vivid.map((c) => mix(c, 0.8, 255)), vivid.map((c) => mix(c, 0.6, 255)), vivid.map((c) => mix(c, 0.4, 255)), vivid.map((c) => mix(c, 0.25, 0)));
  })();
  const colorPop = (anchor, opts, pick) => {
    const n = U.h('<div><button class="rb-pb" data-none>' + esc(opts.none || 'No colour') + '</button><div class="rb-pal"></div><div class="rb-pl">Custom</div><div style="display:flex;gap:6px;align-items:center"><input type="color" value="#2f5bea" style="width:36px;height:26px;padding:0"><button class="rb-pb" data-more style="width:auto">More colours…</button></div></div>');
    const pal = n.querySelector('.rb-pal');
    PALETTE.forEach((c) => pal.appendChild(U.h('<i data-c="' + c + '" title="' + c + '" style="background:' + c + '"></i>')));
    n.addEventListener('click', (e) => {
      const i = e.target.closest('[data-c]');
      if (i) { closePop(); pick(i.dataset.c); return; }
      if (e.target.closest('[data-none]')) { closePop(); pick(''); }
      if (e.target.closest('[data-more]')) n.querySelector('input[type=color]').click();
    });
    n.querySelector('input[type=color]').addEventListener('change', (e) => { closePop(); pick(e.target.value); });
    popup(anchor, n);
  };
  const SYMBOLS = '© ® ™ § ¶ † ‡ • … ° ± × ÷ ≈ ≠ ≤ ≥ ∞ √ ∑ ∏ π Ω µ ∂ ∆ ← ↑ → ↓ ↔ ⇒ ⇔ ✓ ✗ ★ ☆ ♥ ♦ ♣ ♠ € £ ¥ ¢ ‰ ¼ ½ ¾ ² ³ α β γ δ θ λ σ φ ψ ω « » “ ” ‘ ’ – —'.split(' ');
  const symbolPop = (anchor, pick) => {
    const n = U.h('<div class="rb-sym">' + SYMBOLS.map((s) => '<button data-s="' + s + '">' + s + '</button>').join('') + '</div>');
    n.addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (b) { closePop(); pick(b.dataset.s); } });
    popup(anchor, n);
  };
  const gridPop = (anchor, rows, cols, pick) => {
    const n = U.h('<div><div class="rb-tg" style="grid-template-columns:repeat(' + cols + ',17px)"></div><div class="rb-pl" data-l>Insert table</div></div>');
    const g = n.querySelector('.rb-tg');
    for (let r = 1; r <= rows; r++) for (let c = 1; c <= cols; c++) g.appendChild(U.h('<i data-r="' + r + '" data-c="' + c + '"></i>'));
    g.addEventListener('mouseover', (e) => { const i = e.target.closest('i'); if (!i) return; const R = +i.dataset.r, C = +i.dataset.c; qa('i', g).forEach((x) => x.classList.toggle('h', +x.dataset.r <= R && +x.dataset.c <= C)); n.querySelector('[data-l]').textContent = C + ' × ' + R + ' table'; });
    g.addEventListener('click', (e) => { const i = e.target.closest('i'); if (i) { closePop(); pick(+i.dataset.r, +i.dataset.c); } });
    popup(anchor, n);
  };

  /* viaMenu: run an item of an existing editor menu (menus are built and closed synchronously) */
  const viaMenu = (btn, rx) => {
    if (typeof btn === 'string') btn = q(btn);
    if (!btn) return false;
    btn.click();
    const m = UI._menu;
    if (!m) return false;
    const it = qa('.menu-item', m).find((b) => rx.test(b.textContent));
    if (it) { it.click(); return true; }
    UI.closeMenu();
    return false;
  };
  const click = (sel) => { const b = q(sel); if (b) { b.click(); return true; } return false; };
  const undo = () => { if (K.shell && K.shell.undo) K.shell.undo(); };
  const redo = () => { if (K.shell && K.shell.redo) K.shell.redo(); };
  const pf = (n) => () => { const f = K.power && K.power.features.find((x) => x.n === n); if (f) f.open(); else toast('That Power feature is not loaded', { error: true }); };

  /* ---------------------------------------------------------------- item builders */
  const b = (label, ico, run, o) => Object.assign({ t: 'b', label, ico, run }, o);
  const L = (label, ico, run, o) => b(label, ico, run, Object.assign({ lg: true }, o));
  const m = (label, ico, items, o) => Object.assign({ t: 'm', label, ico, items }, o);
  const split = (label, ico, run, items, o) => Object.assign({ t: 'sp', label, ico, run, items }, o);
  const sel = (title, opts, get, set, o) => Object.assign({ t: 's', title, opts, get, set }, o);
  const clr = (label, glyph, key, run, o) => Object.assign({ t: 'c', label, glyph, key, run }, o);
  const stack = (...items) => ({ t: 'col', items });
  const row = (...items) => ({ t: 'row', items });
  const gal = (items, o) => Object.assign({ t: 'g', items }, o);
  const grp = (label, ...items) => ({ label, items });
  const SEP = '-';

  /* ---------------------------------------------------------------- renderer */
  const iconHtml = (ico) => (!ico ? '' : /^[a-z]+$/.test(ico) && ico.length > 1 && K.icon(ico) ? K.icon(ico) : ico);
  function build(def, host) {
    const key = def.key;
    const upds = [];
    const ctx = { refresh: () => upds.forEach((f) => { try { f(); } catch (e) { /* ignore */ } }), host };
    const el = U.h('<div class="rb" data-rb="' + key + '"><div class="rb-tabs" role="tablist"></div><div class="rb-body"></div></div>');
    const tabs = el.querySelector('.rb-tabs'), body = el.querySelector('.rb-body');
    el.addEventListener('mousedown', (e) => { if (!e.target.closest('input,select,textarea')) e.preventDefault(); });

    const mkItem = (it) => {
      if (it.t === 'col' || it.t === 'row') { const n = U.h('<div class="rb-' + it.t + '"></div>'); it.items.forEach((x) => n.appendChild(mkItem(x))); return n; }
      if (it.t === 'g') {
        const n = U.h('<div class="rb-gal"></div>');
        const draw = () => {
          const cur = it.cur ? it.cur() : null;
          n.innerHTML = '';
          it.items.forEach((g) => {
            const t = U.h('<button class="rb-gt" title="' + esc(g.title || g.label) + '"><span class="pv" style="' + esc(g.pv || '') + '">' + (g.pvHtml || '') + '</span><small>' + esc(g.label) + '</small></button>');
            if (cur != null && String(cur) === String(g.id)) t.classList.add('on');
            t.onclick = () => { g.run(); ctx.refresh(); };
            n.appendChild(t);
          });
        };
        draw(); upds.push(draw);
        return n;
      }
      if (it.t === 'i') {
        const w = U.h('<input class="rb-in" type="search" title="' + esc(it.title || it.label || '') + '" placeholder="' + esc(it.ph || '') + '" style="width:' + (it.w || 150) + 'px">');
        w.addEventListener('input', () => it.set(w.value));
        w.addEventListener('keydown', (e) => { if (e.key === 'Enter' && it.enter) it.enter(w.value); });
        upds.push(() => { if (document.activeElement === w) return; const v = it.get ? it.get() : ''; if (v != null && w.value !== String(v)) w.value = v; });
        return w;
      }
      if (it.t === 's') {
        const s = U.h('<select class="rb-sel" title="' + esc(it.title) + '" style="' + (it.w ? 'width:' + it.w + 'px' : '') + '"></select>');
        const opts = typeof it.opts === 'function' ? it.opts() : it.opts;
        s.innerHTML = opts.map((o) => { const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '">' + esc(l) + '</option>'; }).join('');
        s.addEventListener('change', () => { it.set(s.value); ctx.refresh(); });
        upds.push(() => { if (document.activeElement === s) return; if (it.dyn) { const o2 = typeof it.opts === 'function' ? it.opts() : it.opts; const h = o2.map((o) => { const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '">' + esc(l) + '</option>'; }).join(''); if (s._h !== h) { s._h = h; s.innerHTML = h; } } const v = it.get ? it.get() : null; if (v == null) { s.selectedIndex = -1; return; } const has = qa('option', s).some((o) => o.value === String(v)); if (!has && v !== '') s.appendChild(U.h('<option value="' + esc(v) + '">' + esc(v) + '</option>')); if (has || v !== '') s.value = String(v); else s.selectedIndex = -1; });
        return s;
      }
      if (it.t === 'c') {
        const wrap = U.h('<span class="rb-split' + (it.lg ? ' lg' : '') + '"></span>');
        let last = LS.get('color.' + it.key, it.def || '');
        const main = U.h('<button class="rb-b' + (it.lg ? ' lg' : '') + '" title="' + esc(it.label) + '"><span class="rb-cb"><span style="font-weight:700;font-size:14px">' + it.glyph + '</span><span class="rb-sw"></span></span></button>');
        const paint = () => main.querySelector('.rb-sw').style.setProperty('--rbc', last || 'transparent');
        const arrow = U.h('<button class="rb-b arrow" title="' + esc(it.label) + ' options"><span class="rb-caret">▼</span></button>');
        paint();
        main.onclick = () => { if (last) it.run(last); else toast('Pick a colour from the arrow first', { ms: 1400 }); };
        arrow.onclick = () => colorPop(arrow, { none: it.none }, (c) => { if (c) { last = c; LS.set('color.' + it.key, c); paint(); } it.run(c); ctx.refresh(); });
        wrap.append(main, arrow);
        return wrap;
      }
      /* buttons: simple, menu and split */
      const lg = !!it.lg;
      const lab = it.text || it.label;
      const inner = (it.ico ? '<span class="rb-ic">' + iconHtml(it.ico) + '</span>' : '') + (lg || it.text ? '<span class="rb-lb">' + esc(lab) + '</span>' : '');
      const mkBtn = (cls, html, title) => U.h('<button class="rb-b ' + cls + '" title="' + esc(title || it.title || it.label) + '">' + html + '</button>');
      const items = () => (typeof it.items === 'function' ? it.items() : it.items || []);
      const showMenu = (anchor) => UI.menu(anchor, items().map((x) => (x === SEP ? '-' : x)));
      let btn;
      if (it.t === 'sp') {
        const w = U.h('<span class="rb-split' + (lg ? ' lg' : '') + '"></span>');
        const main = mkBtn(lg ? 'lg' : '', inner), arrow = mkBtn('arrow', '<span class="rb-caret">▼</span>', it.label + ' options');
        main.onclick = () => { it.run(main); ctx.refresh(); }; arrow.onclick = () => showMenu(arrow);
        w.append(main, arrow); btn = main;
        if (it.on) upds.push(() => main.classList.toggle('on', !!it.on()));
        return w;
      }
      btn = mkBtn(lg ? 'lg' : '', inner + (it.t === 'm' ? '<span class="rb-caret">▼</span>' : ''));
      btn.onclick = () => { if (it.t === 'm') showMenu(btn); else { it.run(btn); ctx.refresh(); } };
      if (it.on) upds.push(() => btn.classList.toggle('on', !!it.on()));
      if (it.dis) upds.push(() => { btn.disabled = !!it.dis(); });
      return btn;
    };

    const tabDefs = def.tabs;
    let active = LS.get('tab.' + key, 'home');
    if (!tabDefs.some((t) => t.id === active)) active = 'home';
    const fileBtn = U.h('<button class="rb-tab file" role="tab">File</button>');
    fileBtn.onclick = () => UI.menu(fileBtn, def.file());
    tabs.appendChild(fileBtn);
    const tabEls = {};
    tabDefs.forEach((t) => {
      const e = U.h('<button class="rb-tab" role="tab" data-tab="' + t.id + '">' + esc(t.label) + '</button>');
      e.onclick = () => { if (el.classList.contains('collapsed')) { el.classList.remove('collapsed'); LS.set('collapsed', false); } show(t.id); };
      e.ondblclick = () => { const c = el.classList.toggle('collapsed'); LS.set('collapsed', c); };
      tabs.appendChild(e); tabEls[t.id] = e;
    });
    tabs.appendChild(U.h('<span class="rb-fill"></span>'));
    const qa2 = U.h('<span class="rb-qa"></span>');
    const mkq = (title, html, fn) => { const x = U.h('<button class="rb-b" title="' + esc(title) + '">' + html + '</button>'); x.onclick = fn; qa2.appendChild(x); };
    mkq('Undo (Ctrl+Z)', '↶', () => (def.undo ? def.undo() : undo()));
    mkq('Redo (Ctrl+Shift+Z)', '↷', () => (def.redo ? def.redo() : redo()));
    const col = U.h('<button class="rb-b" title="Collapse or expand the ribbon"><span class="rb-caret" style="font-size:10px">▲</span></button>');
    col.onclick = () => { const c = el.classList.toggle('collapsed'); LS.set('collapsed', c); col.firstChild.textContent = c ? '▼' : '▲'; col.title = c ? 'Show tools' : 'Hide tools'; };
    qa2.appendChild(col);
    tabs.appendChild(qa2);
    if (LS.get('collapsed', false)) { el.classList.add('collapsed'); col.firstChild.textContent = '▼'; }

    function show(id) {
      active = id; LS.set('tab.' + key, id);
      Object.keys(tabEls).forEach((k) => { tabEls[k].classList.toggle('on', k === id); tabEls[k].setAttribute('aria-selected', k === id); });
      upds.length = 0;
      body.innerHTML = '';
      const t = tabDefs.find((x) => x.id === id);
      (typeof t.groups === 'function' ? t.groups() : t.groups).forEach((g) => {
        const gn = U.h('<div class="rb-grp"><div class="rb-gi"></div><div class="rb-gl">' + esc(g.label) + '</div></div>');
        g.items.forEach((it) => gn.querySelector('.rb-gi').appendChild(mkItem(it)));
        body.appendChild(gn);
      });
      ctx.refresh();
    }
    el._show = show; el._ctx = ctx;
    show(active);
    return el;
  }

  /* ---------------------------------------------------------------- mounting */
  const mount = () => {
    Object.keys(RB.defs).forEach((key) => {
      const def = RB.defs[key], v = view(key);
      if (def.gen) return;
      const t = v && q('.title-inp', v);
      const bar = t && t.closest('.toolbar');
      if (!bar || (bar.nextElementSibling && bar.nextElementSibling.matches('.rb'))) return;
      if (v.querySelector('.rb')) return;
      const el = build(def, v);
      bar.after(el);
      v.classList.add('rb-on');
      if (def.onMount) def.onMount(v, el);
    });
  };
  let queued = false;
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; try { mount(); Object.keys(RB.defs).forEach((k) => RB.defs[k].tick && RB.defs[k].tick()); } catch (e) { console.warn('ribbon', e); } }); } };
  new MutationObserver(queue).observe(document.getElementById('view') || document.body, { childList: true, subtree: true });
  document.addEventListener('selectionchange', () => rafq(refreshAll));
  document.addEventListener('input', () => rafq(refreshAll), true);
  document.addEventListener('click', () => rafq(refreshAll), true);
  function refreshAll() { qa('.rb').forEach((e) => e._ctx && e._ctx.refresh()); }
  RB.refresh = refreshAll;
  RB.api = { b, L, m, split, sel, clr, stack, row, gal, grp, SEP, build, viaMenu, popup, closePop, colorPop, LS, q, qa, iconHtml };

  /* ================================================================= DOCS */
  const D = {
    ed: () => q('.view-docs .doc-editor'),
    saved: null,
    restore() { const e = D.ed(); if (!e) return false; e.focus(); if (D.saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(D.saved); } return true; },
    exec(c, v) { if (!D.restore()) return; try { document.execCommand(c, false, v); } catch (e) { /* ignore */ } },
    css(c, v) { if (!D.restore()) return; try { document.execCommand('styleWithCSS', false, true); document.execCommand(c, false, v); document.execCommand('styleWithCSS', false, false); } catch (e) { /* ignore */ } },
    fire() { const e = D.ed(); if (e) e.dispatchEvent(new Event('input', { bubbles: true })); },
    legacy(cmd) { const x = q('.view-docs [data-cmd="' + cmd + '"]'); if (x) x.click(); },
    st(c) { try { return document.queryCommandState(c); } catch (e) { return false; } },
    anchor() { const s = getSelection(); if (!s.rangeCount) return null; const n = s.anchorNode; const e = D.ed(); if (!n || !e || !e.contains(n)) return null; return n.nodeType === 1 ? n : n.parentElement; },
    block() { const a = D.anchor(); return a ? a.closest('h1,h2,h3,h4,blockquote,pre,li,p,div') : null; },
    blocks() {
      const e = D.ed(), r = D.saved; if (!e || !r) return [];
      const out = qa('p,h1,h2,h3,h4,li,blockquote,pre', e).filter((n) => { try { return r.intersectsNode(n); } catch (x) { return false; } });
      if (!out.length) { const bl = D.block(); return bl && bl !== e ? [bl] : []; }
      return out.filter((n) => !(n.tagName === 'LI' && qa('li', n).some((c) => out.includes(c))));
    },
    css1(prop, val) { const bl = D.blocks(); if (!bl.length) return toast('Click in a paragraph first', { ms: 1400 }); bl.forEach((n) => { n.style[prop] = val; }); D.fire(); },
    px(prop, delta) { const bl = D.blocks(); if (!bl.length) return toast('Click in a paragraph first', { ms: 1400 }); bl.forEach((n) => { const v = parseFloat(n.style[prop]) || 0; n.style[prop] = Math.max(0, v + delta) + 'px'; }); D.fire(); },
    size(px) {
      if (!D.restore()) return;
      try { document.execCommand('styleWithCSS', false, false); document.execCommand('fontSize', false, '7'); } catch (e) { /* ignore */ }
      D.fixFonts(); D.fire();
    },
    fixFonts() {
      const e = D.ed(); if (!e) return;
      const made = qa('font[size="7"]', e).map((f) => { const sp = document.createElement('span'); sp.style.fontSize = (D.pending || 16) + 'px'; while (f.firstChild) sp.appendChild(f.firstChild); f.replaceWith(sp); return sp; });
      if (made.length) { const r = document.createRange(); r.setStartBefore(made[0]); r.setEndAfter(made[made.length - 1]); const s = getSelection(); s.removeAllRanges(); s.addRange(r); D.saved = r.cloneRange(); }
    },
    setSize(px) { D.pending = px; D.size(px); },
    cs() { const a = D.anchor(); return a ? getComputedStyle(a) : null; },
    layout() { return Object.assign({ width: 760, pad: 40, cols: 1, zoom: 100 }, LS.get('docs.layout', {})); },
    applyLayout() {
      if (!LS.get('docs.layout', null)) return;
      const L0 = D.layout(), p = q('.view-docs .doc-page'), e = D.ed(); if (!p || !e) return;
      p.style.maxWidth = L0.width ? L0.width + 'px' : 'none'; p.style.paddingLeft = p.style.paddingRight = L0.pad + 'px';
      p.style.zoom = L0.zoom === 100 ? '' : String(L0.zoom / 100);
      e.style.columnCount = L0.cols > 1 ? String(L0.cols) : ''; e.style.columnGap = L0.cols > 1 ? '32px' : '';
    },
    setLayout(o) { LS.set('docs.layout', Object.assign(D.layout(), o)); D.applyLayout(); },
    changeCase(fn) { D.restore(); const t = getSelection().toString(); if (!t) return toast('Select some text first', { ms: 1400 }); document.execCommand('insertText', false, fn(t)); },
    insertHtml(h) { D.restore(); document.execCommand('insertHTML', false, h); },
    tableHtml(r, c) { let h = '<table>'; for (let i = 0; i < r; i++) { h += '<tr>'; for (let j = 0; j < c; j++) h += i === 0 ? '<th><br></th>' : '<td><br></td>'; h += '</tr>'; } return h + '</table><p><br></p>'; }
  };
  document.addEventListener('selectionchange', () => { const e = D.ed(), s = getSelection(); if (e && s.rangeCount && e.contains(s.anchorNode)) D.saved = s.getRangeAt(0).cloneRange(); });
  document.addEventListener('input', (e) => { if (e.target && e.target.classList && e.target.classList.contains('doc-editor') && D.pending) D.fixFonts(); }, true);

  const FONTS = ['Arial', 'Calibri', 'Cambria', 'Comic Sans MS', 'Consolas', 'Courier New', 'Garamond', 'Georgia', 'Helvetica', 'Segoe UI', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'];
  const GENERIC = { 'Courier New': 'monospace', Consolas: 'monospace', Georgia: 'serif', Cambria: 'serif', Garamond: 'serif', 'Times New Roman': 'serif' };
  const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72];
  const STY = [['p', 'Normal', 'font-size:12px'], ['h1', 'Heading 1', 'font-size:17px;font-weight:700'], ['h2', 'Heading 2', 'font-size:15px;font-weight:700'], ['h3', 'Heading 3', 'font-size:13px;font-weight:700'], ['blockquote', 'Quote', 'font-style:italic;color:var(--text-2)'], ['pre', 'Code', 'font-family:monospace;font-size:11px']];
  const tag = (n) => ({ run: () => { D.exec('formatBlock', '<' + n + '>'); D.fire(); } });
  const fmtBtn = (label, html, cmd, o) => b(label, html, () => { D.exec(cmd); D.fire(); }, Object.assign({ on: () => D.st(cmd) }, o));

  RB.defs.docs = {
    key: 'docs',
    undo: () => { D.restore(); document.execCommand('undo'); },
    redo: () => { D.restore(); document.execCommand('redo'); },
    onMount: () => D.applyLayout(),
    tick: () => { const p = q('.view-docs .doc-page'); if (p && !p.style.maxWidth) D.applyLayout(); },
    file: () => [
      { label: 'Save version', icon: 'save', run: () => viaMenu('.view-docs [data-more]', /^Save version/) },
      { label: 'Version history…', icon: 'clock', run: () => viaMenu('.view-docs [data-more]', /Version history/) },
      { label: 'Document statistics', icon: 'chart', run: () => viaMenu('.view-docs [data-more]', /Document statistics/) },
      { label: 'Set word goal…', icon: 'target', run: () => viaMenu('.view-docs [data-more]', /word goal/) },
      '-',
      { label: 'Import a file…', icon: 'upload', run: () => click('.view-docs [data-pimp]') },
      { label: 'Export as Word (.docx)', icon: 'download', run: () => viaMenu('.view-docs [data-more]', /\.docx/) },
      { label: 'Export as PDF', icon: 'download', run: () => viaMenu('.view-docs [data-more]', /Export as PDF/) },
      { label: 'Export as HTML', icon: 'download', run: () => viaMenu('.view-docs [data-more]', /Export as HTML/) },
      { label: 'Export as Markdown', icon: 'download', run: () => viaMenu('.view-docs [data-more]', /Export as Markdown/) },
      { label: 'Export as plain text', icon: 'download', run: () => viaMenu('.view-docs [data-more]', /plain text/) },
      '-',
      { label: 'Save as template…', icon: 'copy', run: () => viaMenu('.view-docs [data-more]', /Save as template/) },
      { label: 'Copy as Markdown', icon: 'copy', run: () => viaMenu('.view-docs [data-more]', /^Copy as Markdown/) },
      { label: 'Print…', icon: 'print', run: () => click('.view-docs [data-print]') }
    ],
    tabs: [
      {
        id: 'home', label: 'Home', groups: () => [
          grp('Clipboard',
            L('Paste', '📋', async () => { try { const t = await navigator.clipboard.readText(); D.restore(); document.execCommand('insertText', false, t); } catch (e) { toast('Press Ctrl+V to paste (the browser blocks the button)', { ms: 2500 }); } }),
            stack(b('Cut', '✂', () => { D.restore(); document.execCommand('cut'); }, { text: 'Cut' }), b('Copy', '⧉', () => { D.restore(); document.execCommand('copy'); }, { text: 'Copy' }), b('Clear formatting', '⨯', () => { D.exec('removeFormat'); D.fire(); }, { text: 'Clear' }))),
          grp('Font',
            stack(
              row(sel('Font', FONTS, () => { const c = D.cs(); return c ? c.fontFamily.split(',')[0].replace(/["']/g, '').trim() : ''; }, (v) => { D.css('fontName', v + (GENERIC[v] ? ', ' + GENERIC[v] : ', sans-serif')); D.fire(); }, { w: 130 }),
                sel('Size', SIZES.map(String), () => { const c = D.cs(); return c ? String(Math.round(parseFloat(c.fontSize))) : ''; }, (v) => D.setSize(+v), { w: 54 }),
                b('Grow font', 'A▲', () => { const c = D.cs(); D.setSize(Math.min(96, Math.round((c ? parseFloat(c.fontSize) : 16) + 2))); }),
                b('Shrink font', 'A▼', () => { const c = D.cs(); D.setSize(Math.max(6, Math.round((c ? parseFloat(c.fontSize) : 16) - 2))); }),
                m('Change case', 'Aa', () => [['UPPER CASE', (x) => x.toUpperCase()], ['lower case', (x) => x.toLowerCase()], ['Title Case', (x) => x.toLowerCase().replace(/(^|[\s(\-"])(\p{L})/gu, (mm, a, c) => a + c.toUpperCase())], ['Sentence case', (x) => x.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (mm, a, c) => a + c.toUpperCase())]].map(([n, f]) => ({ label: n, run: () => { D.changeCase(f); D.fire(); } })), { title: 'Change case' })),
              row(fmtBtn('Bold (Ctrl+B)', '<b>B</b>', 'bold'), fmtBtn('Italic (Ctrl+I)', '<i>I</i>', 'italic'), fmtBtn('Underline (Ctrl+U)', '<u>U</u>', 'underline'), fmtBtn('Strikethrough', '<s>S</s>', 'strikeThrough'),
                fmtBtn('Subscript', 'x<sub>2</sub>', 'subscript'), fmtBtn('Superscript', 'x<sup>2</sup>', 'superscript'),
                clr('Highlight colour', '<span style="background:#ffeb3b;padding:0 2px">ab</span>', 'docs.hi', (c) => { D.css('hiliteColor', c || 'transparent'); D.fire(); }, { def: '#ffeb3b', none: 'No highlight' }),
                clr('Font colour', 'A', 'docs.fc', (c) => { if (c) D.exec('foreColor', c); else D.exec('removeFormat'); D.fire(); }, { def: '#c62828', none: 'Automatic' })))),
          grp('Paragraph',
            stack(
              row(fmtBtn('Bullets', '•≡', 'insertUnorderedList'), fmtBtn('Numbering', '1.', 'insertOrderedList'), b('Checklist', '☑', () => D.legacy('checklist')), b('Decrease indent', '⇤', () => { D.exec('outdent'); D.fire(); }), b('Increase indent', '⇥', () => { D.exec('indent'); D.fire(); })),
              row(fmtBtn('Align left', '⯇', 'justifyLeft'), fmtBtn('Center', '≡', 'justifyCenter'), fmtBtn('Align right', '⯈', 'justifyRight'), fmtBtn('Justify', '☰', 'justifyFull'),
                m('Line spacing', '↕', () => ['1.0', '1.15', '1.5', '2.0', '2.5', '3.0'].map((v) => ({ label: v, run: () => D.css1('lineHeight', v) })).concat(['-', { label: 'Add space before paragraph', run: () => D.px('marginTop', 8) }, { label: 'Add space after paragraph', run: () => D.px('marginBottom', 8) }, { label: 'Remove paragraph spacing', run: () => { D.css1('marginTop', '0'); D.css1('marginBottom', '0'); } }]), { title: 'Line and paragraph spacing' })))),
          grp('Styles', gal(STY.map(([t, l, st]) => ({ id: t, label: l, pv: '', pvHtml: '<span style="' + st + ';padding:3px;display:block;white-space:nowrap">Aa</span>', run: () => { D.exec('formatBlock', '<' + t + '>'); D.fire(); } })), { cur: () => { const bl = D.block(); return bl ? (['H1', 'H2', 'H3', 'BLOCKQUOTE', 'PRE'].includes(bl.tagName) ? bl.tagName.toLowerCase() : 'p') : 'p'; } })),
          grp('Editing', L('Find & Replace', 'search', () => click('.view-docs [data-find]')), stack(b('Select all', '▣', () => { D.restore(); document.execCommand('selectAll'); }, { text: 'Select all' })))
        ]
      },
      {
        id: 'insert', label: 'Insert', groups: () => [
          grp('Pages', L('Page break', '⤓', () => { D.insertHtml('<hr class="page-break" style="border:0;border-top:2px dashed var(--line-2);page-break-after:always;break-after:page"><p><br></p>'); D.fire(); }), L('Divider', '—', () => D.legacy('hr'))),
          grp('Tables', split('Table', 'table', () => D.legacy('table'), () => [{ label: 'Table… (choose rows and columns)', icon: 'table', run: () => D.legacy('table') }, { label: 'Quick 2 × 2', run: () => { D.insertHtml(D.tableHtml(2, 2)); D.fire(); } }, { label: 'Quick 3 × 3', run: () => { D.insertHtml(D.tableHtml(3, 3)); D.fire(); } }, { label: 'Quick 5 × 4', run: () => { D.insertHtml(D.tableHtml(5, 4)); D.fire(); } }], { lg: true }), L('Table grid', '▦', null, { run: () => { const a = q('.rb [title="Table grid"]'); gridPop(a, 8, 10, (r, c) => { D.insertHtml(D.tableHtml(r, c)); D.fire(); }); } })),
          grp('Illustrations', L('Picture', 'image', () => D.legacy('image'))),
          grp('Links', L('Link', 'link', () => D.legacy('link')), L('Table of contents', 'list', () => D.legacy('toc'))),
          grp('Text', L('Callout', '❗', () => D.legacy('callout')), L('Date', 'calendar', () => D.legacy('date')), L('Inline code', 'code', () => D.legacy('code')),
            L('Symbol', 'Ω', null, { run: () => symbolPop(q('.rb [title="Symbol"]'), (s) => { D.restore(); document.execCommand('insertText', false, s); }) })),
          grp('More', L('Plus tools', 'apps', () => click('.view-docs [data-pluse]')))
        ]
      },
      {
        id: 'layout', label: 'Layout', groups: () => [
          grp('Page setup',
            m('Width', '↔', () => [['Narrow', 600], ['Normal', 760], ['Wide', 960], ['Full width', 0]].map(([n, w]) => ({ label: n + (w ? ' (' + w + ' px)' : ''), run: () => D.setLayout({ width: w }) })), { lg: true, ico: '↔' }),
            m('Margins', '▭', () => [['Narrow', 16], ['Normal', 40], ['Wide', 80]].map(([n, p]) => ({ label: n, run: () => D.setLayout({ pad: p }) })), { lg: true, ico: '▭' }),
            m('Columns', '▥', () => [1, 2, 3].map((n) => ({ label: n === 1 ? 'One' : n === 2 ? 'Two' : 'Three', run: () => D.setLayout({ cols: n }) })), { lg: true, ico: '▥' })),
          grp('Paragraph',
            stack(row(b('Indent left +', '⇥', () => D.px('marginLeft', 24), { text: 'Indent' }), b('Indent left −', '⇤', () => D.px('marginLeft', -24), { text: 'Outdent' })),
              row(b('Space before +', '↥', () => D.px('marginTop', 6), { text: 'Before +' }), b('Space after +', '↧', () => D.px('marginBottom', 6), { text: 'After +' })),
              row(b('Reset spacing and indent', '⟲', () => { D.css1('marginTop', ''); D.css1('marginBottom', ''); D.css1('marginLeft', ''); D.css1('lineHeight', ''); }, { text: 'Reset' })))),
          grp('Arrange', L('Print', 'print', () => click('.view-docs [data-print]')))
        ]
      },
      {
        id: 'review', label: 'Review', groups: () => [
          grp('Proofing',
            L('Spelling', '✓', () => { const e = D.ed(); e.spellcheck = !e.spellcheck; e.blur(); e.focus(); toast('Spell check ' + (e.spellcheck ? 'on' : 'off'), { ms: 1200 }); }, { on: () => !!(D.ed() && D.ed().spellcheck) }),
            L('Word count', 'chart', () => viaMenu('.view-docs [data-more]', /Document statistics/))),
          grp('Find', L('Find & Replace', 'search', () => click('.view-docs [data-find]'))),
          grp('History', L('Save version', 'save', () => viaMenu('.view-docs [data-more]', /^Save version/)), L('Version history', 'clock', () => viaMenu('.view-docs [data-more]', /Version history/)))
        ]
      },
      {
        id: 'view', label: 'View', groups: () => [
          grp('Views', L('Outline', 'list', () => click('.view-docs [data-outline]'), { on: () => { const o = q('.view-docs .doc-outline'); return !!o && !o.hidden; } }), L('Focus', 'expand', () => click('.view-docs [data-focus]'))),
          grp('Zoom',
            m('Zoom', '🔍', () => [50, 75, 90, 100, 125, 150, 200].map((z) => ({ label: z + '%', run: () => D.setLayout({ zoom: z }) })), { lg: true, ico: '🔍' }),
            stack(b('Zoom in', '+', () => D.setLayout({ zoom: Math.min(300, D.layout().zoom + 10) }), { text: 'Zoom in' }), b('Zoom out', '−', () => D.setLayout({ zoom: Math.max(30, D.layout().zoom - 10) }), { text: 'Zoom out' }), b('100%', '1:1', () => D.setLayout({ zoom: 100 }), { text: '100%' }))),
          grp('Show', L('Status bar', '▁', () => { const c = q('.view-docs [data-count]'); if (c) c.hidden = !c.hidden; }, { on: () => { const c = q('.view-docs [data-count]'); return !!c && !c.hidden; } }))
        ]
      }
    ]
  };

  /* ================================================================= SHEETS */
  const SH = {
    id: () => K.shell.route && K.shell.route.id,
    s: () => K.db.get('sheets', SH.id()),
    wrap: () => q('.view-sheets .grid-wrap'),
    sel() {
      const tds = qa('.view-sheets td.sel');
      if (!tds.length) return { r0: 0, c0: 0, r1: 0, c1: 0, cr: 0, cc: 0 };
      let r0 = 1e9, r1 = -1, c0 = 1e9, c1 = -1;
      tds.forEach((t) => { const r = +t.dataset.r, c = +t.dataset.c; r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, c); c1 = Math.max(c1, c); });
      const cur = q('.view-sheets td.cur');
      return { r0, r1, c0, c1, cr: cur ? +cur.dataset.r : r0, cc: cur ? +cur.dataset.c : c0 };
    },
    cur() { const g = SH.sel(), s = SH.s(); return (s && s.fmt && s.fmt[F.addr(g.cr, g.cc)]) || {}; },
    each(fn) { const g = SH.sel(); let n = 0; for (let r = g.r0; r <= g.r1 && n < 60000; r++) for (let c = g.c0; c <= g.c1; c++, n++) fn(r, c, g); },
    patch(fn, label) {
      const s = SH.s(); if (!s) return;
      const fmt = Object.assign({}, s.fmt);
      SH.each((r, c, g) => {
        const a = F.addr(r, c), cur = fmt[a] || {}, p = fn(cur, r, c, g);
        if (p == null) return;
        const nx = Object.assign({}, cur, p);
        Object.keys(nx).forEach((k) => { if (!nx[k]) delete nx[k]; });
        if (Object.keys(nx).length) fmt[a] = nx; else delete fmt[a];
      });
      K.db.update('sheets', SH.id(), { fmt }, { silent: true, label: label || 'Format' });
      K.shell.render();
    },
    toggle(key) { const on = !SH.cur()[key]; SH.patch(() => ({ [key]: on }), 'Format'); },
    key(k, o) { const w = SH.wrap(); if (!w) return; w.focus(); w.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o || {}))); },
    typeFormula(text) {
      SH.key('=');
      const inp = q('.view-sheets td.editing input');
      if (!inp) return;
      inp.value = text; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.focus(); inp.setSelectionRange(text.length, text.length);
    },
    autoFn(fn) {
      const s = SH.s(), g = SH.sel(), ev = F.evaluator(s.cells), cells = Object.assign({}, s.cells), isNum = (r, c) => r >= 0 && c >= 0 && typeof ev.get(F.addr(r, c)) === 'number';
      if (g.r0 === g.r1 && g.c0 === g.c1) {
        let r = g.r0 - 1; while (isNum(r, g.c0)) r--;
        if (r !== g.r0 - 1) cells[F.addr(g.r0, g.c0)] = '=' + fn + '(' + F.addr(r + 1, g.c0) + ':' + F.addr(g.r0 - 1, g.c0) + ')';
        else { let c = g.c0 - 1; while (isNum(g.r0, c)) c--; if (c === g.c0 - 1) return toast('No numbers directly above or to the left of this cell'); cells[F.addr(g.r0, g.c0)] = '=' + fn + '(' + F.addr(g.r0, c + 1) + ':' + F.addr(g.r0, g.c0 - 1) + ')'; }
      } else {
        if (g.r1 + 1 >= s.rows) return toast('No room below the selection');
        for (let c = g.c0; c <= g.c1; c++) cells[F.addr(g.r1 + 1, c)] = '=' + fn + '(' + F.addr(g.r0, c) + ':' + F.addr(g.r1, c) + ')';
      }
      K.db.update('sheets', SH.id(), { cells }, { silent: true, label: 'AutoSum' });
      K.shell.render();
    },
    border(kind) {
      const g = SH.sel();
      SH.patch((cur, r, c) => {
        const set = new Set((cur.bd || '').split(''));
        const edge = { t: r === g.r0, b: r === g.r1, l: c === g.c0, r: c === g.c1 };
        const add = (ls, w) => ls.forEach((l) => { set.delete(l.toLowerCase()); set.delete(l.toUpperCase()); set.add(w ? l.toUpperCase() : l); });
        if (kind === 'none') { set.clear(); }
        else if (kind === 'all') add(['t', 'b', 'l', 'r']);
        else if (kind === 'outside' || kind === 'thick') add(['t', 'b', 'l', 'r'].filter((x) => edge[x]), kind === 'thick');
        else if (kind === 'bottom') { if (edge.b) add(['b']); }
        else if (kind === 'top') { if (edge.t) add(['t']); }
        else if (kind === 'left') { if (edge.l) add(['l']); }
        else if (kind === 'right') { if (edge.r) add(['r']); }
        else if (kind === 'thickbottom') { if (edge.b) add(['b'], true); }
        return { bd: Array.from(set).join('') };
      }, 'Borders');
    },
    nfStep(dir) {
      const cur = SH.cur().nf || '';
      const [k, n] = cur.split(':');
      const base = { '': ['dec', null], num0: ['dec', 0], num2: ['dec', 2], cur: ['curd', 2], pct: ['pctd', 0], dec: ['dec', +n], curd: ['curd', +n], pctd: ['pctd', +n], acct: ['acct', +n], sci: ['sci', +n] }[k];
      if (!base) return;
      let d = base[1];
      if (d == null) { const s = SH.s(), v = F.evaluator(s.cells).get(F.addr(SH.sel().cr, SH.sel().cc)); const m1 = typeof v === 'number' ? String(v).split('.')[1] : ''; d = m1 ? Math.min(m1.length, 6) : 0; }
      d = Math.max(0, Math.min(10, d + dir));
      SH.patch(() => ({ nf: base[0] + ':' + d }), 'Number format');
    },
    decorate() {
      const v = view('sheets'), s = SH.s(), w = v && q('.grid-wrap', v);
      if (!w || !s) return;
      Object.entries(s.fmt || {}).forEach(([a, f]) => {
        if (!(f.ff || f.fs || f.fc || f.u || f.st || f.wr || f.bd || f.ind || f.va)) return;
        const p = F.parseAddr(a); if (!p) return;
        const td = w.querySelector('td[data-r="' + p.r + '"][data-c="' + p.c + '"]');
        if (!td || td.classList.contains('editing')) return;
        const sy = td.style;
        if (f.fc) sy.color = f.fc;
        if (f.fs) sy.fontSize = f.fs + 'px';
        if (f.ff) sy.fontFamily = f.ff;
        if (f.u || f.st) sy.textDecoration = (f.u ? 'underline ' : '') + (f.st ? 'line-through' : '');
        if (f.wr) { sy.whiteSpace = 'normal'; sy.overflowWrap = 'anywhere'; sy.lineHeight = '1.25'; }
        if (f.ind) sy.paddingLeft = (6 + f.ind * 12) + 'px';
        if (f.va) sy.verticalAlign = f.va;
        if (f.bd) f.bd.split('').forEach((l) => { const side = { t: 'Top', b: 'Bottom', l: 'Left', r: 'Right' }[l.toLowerCase()]; if (side) sy['border' + side] = (l === l.toUpperCase() ? '2px' : '1px') + ' solid var(--text)'; });
      });
    },
    view() { return Object.assign({ grid: K.pref('sheetsGridlines') !== false, heads: true, fbar: true, sbar: K.pref('sheetsShowStats') !== false, zoom: 100 }, LS.get('sheets.view', {})); },
    setView(o) { LS.set('sheets.view', Object.assign(SH.view(), o)); SH.applyView(); },
    applyView() {
      if (!LS.get('sheets.view', null)) return;
      const v = view('sheets'); if (!v) return; const V = SH.view(), w = q('.grid-wrap', v); if (!w) return;
      const t = q('table.grid', w);
      if (t) { t.classList.toggle('nolines', !V.grid); t.style.zoom = V.zoom === 100 ? '' : String(V.zoom / 100); }
      w.classList.toggle('rb-nohead', !V.heads);
      const fb = q('.sheet-bar', v); if (fb) fb.hidden = !V.fbar;
      const sb = q('.sheet-foot', v); if (sb) sb.hidden = !V.sbar;
    },
    painter: null
  };
  let gridObs = null, gridEl = null;
  const watchGrid = () => {
    const w = SH.wrap();
    if (!w || w === gridEl) return;
    if (gridObs) gridObs.disconnect();
    gridEl = w;
    gridObs = new MutationObserver(() => rafq(() => { SH.decorate(); SH.applyView(); }));
    gridObs.observe(w, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    SH.decorate(); SH.applyView();
  };
  document.addEventListener('mouseup', () => {
    if (!SH.painter || !view('sheets')) return;
    setTimeout(() => { const p = SH.painter; if (!p) return; SH.painter = null; SH.patch(() => Object.assign({ b: false, it: false, al: '', nf: '', bg: '', fc: '', fs: 0, ff: '', u: false, st: false, wr: false, bd: '', ind: 0, va: '' }, p), 'Format painter'); }, 0);
  });

  const NF = [['', 'General'], ['dec:2', 'Number'], ['curd:2', 'Currency'], ['acct:2', 'Accounting'], ['date', 'Short date'], ['ldate', 'Long date'], ['time', 'Time'], ['pctd:2', 'Percentage'], ['sci:2', 'Scientific']];
  const nfBase = (nf) => { const [k, n] = String(nf || '').split(':'); if (k === 'num0') return 'dec:2'; if (k === 'num2') return 'dec:2'; if (k === 'cur') return 'curd:2'; if (k === 'pct') return 'pctd:2'; return nf && n === undefined ? nf : (nf ? k + ':2' : ''); };
  const CSTYLES = [
    ['Normal', { bg: '', fc: '', b: false, it: false, fs: 0, bd: '' }, 'background:#fff;color:#222'],
    ['Good', { bg: '#c6efce', fc: '#006100' }, 'background:#c6efce;color:#006100'],
    ['Bad', { bg: '#ffc7ce', fc: '#9c0006' }, 'background:#ffc7ce;color:#9c0006'],
    ['Neutral', { bg: '#ffeb9c', fc: '#9c5700' }, 'background:#ffeb9c;color:#9c5700'],
    ['Input', { bg: '#ffffcc', fc: '#3f3f76', bd: 'tblr' }, 'background:#ffffcc;color:#3f3f76;border:1px solid #888'],
    ['Calculation', { bg: '#f2f2f2', fc: '#c55a11', b: true }, 'background:#f2f2f2;color:#c55a11;font-weight:700'],
    ['Heading', { b: true, fs: 15, bd: 'B' }, 'font-weight:700;border-bottom:2px solid #333'],
    ['Title', { b: true, fs: 20 }, 'font-weight:700;font-size:14px'],
    ['Total', { b: true, bd: 'tB' }, 'font-weight:700;border-top:1px solid #333;border-bottom:2px solid #333']
  ];
  const TSTYLES = [['Blue', '#2f5bea', '#eaf0ff'], ['Green', '#2b8a3e', '#e6f4ea'], ['Grey', '#495057', '#f1f3f5'], ['Orange', '#d9480f', '#fff0e6']];
  const FN_LIB = {
    Financial: ['PMT', 'PV', 'FV', 'NPV', 'IRR', 'RATE', 'NPER', 'IPMT', 'PPMT', 'SLN'],
    Logical: ['IF', 'IFS', 'AND', 'OR', 'NOT', 'IFERROR', 'IFNA', 'SWITCH', 'XOR'],
    Text: ['CONCAT', 'TEXTJOIN', 'LEFT', 'RIGHT', 'MID', 'LEN', 'TRIM', 'UPPER', 'LOWER', 'PROPER', 'SUBSTITUTE', 'TEXT', 'FIND', 'SEARCH'],
    'Date & Time': ['TODAY', 'NOW', 'DATE', 'YEAR', 'MONTH', 'DAY', 'EDATE', 'EOMONTH', 'NETWORKDAYS', 'WORKDAY', 'DATEDIF', 'WEEKDAY'],
    Lookup: ['VLOOKUP', 'HLOOKUP', 'XLOOKUP', 'INDEX', 'MATCH', 'XMATCH', 'OFFSET', 'INDIRECT', 'FILTER', 'SORT', 'UNIQUE'],
    'Math & Trig': ['SUM', 'SUMIF', 'SUMIFS', 'SUMPRODUCT', 'ROUND', 'ROUNDUP', 'ROUNDDOWN', 'ABS', 'MOD', 'POWER', 'SQRT', 'CEILING', 'FLOOR', 'RAND', 'RANDBETWEEN'],
    Statistical: ['AVERAGE', 'AVERAGEIF', 'COUNT', 'COUNTA', 'COUNTIF', 'COUNTIFS', 'MAX', 'MIN', 'MEDIAN', 'STDEV', 'PERCENTILE', 'RANK', 'CORREL', 'FORECAST']
  };
  const fnMenu = (names) => names.filter((n) => F.FN[n] || F.LAZY[n] || ['IF', 'IFERROR', 'ISERROR'].includes(n)).map((n) => ({ label: n, run: () => SH.typeFormula('=' + n + '(') }));
  const SELOPT = { sort: (re) => () => viaMenu('.view-sheets [data-sort]', re) };

  RB.defs.sheets = {
    key: 'sheets',
    onMount: () => { watchGrid(); },
    tick: () => { watchGrid(); },
    file: () => [
      { label: 'Import a file…', icon: 'upload', run: () => click('.view-sheets [data-pimp]') },
      { label: 'Export as Excel (.xlsx)', icon: 'download', run: () => viaMenu('.view-sheets [data-more]', /\.xlsx/) },
      { label: 'Export as PDF', icon: 'download', run: () => viaMenu('.view-sheets [data-more]', /Export as PDF/) },
      { label: 'Export CSV (values)', icon: 'download', run: () => viaMenu('.view-sheets [data-more]', /CSV \(values\)/) },
      { label: 'Export CSV (raw formulas)', icon: 'download', run: () => viaMenu('.view-sheets [data-more]', /raw formulas/) },
      '-',
      { label: 'Function reference', icon: 'hash', run: () => viaMenu('.view-sheets [data-more]', /Function reference/) },
      { label: 'Sheets Power features…', icon: 'apps', run: () => click('.view-sheets [data-pwpower]') }
    ],
    tabs: [
      {
        id: 'home', label: 'Home', groups: () => [
          grp('Clipboard',
            L('Paste', '📋', async () => {
              try { const t = await navigator.clipboard.readText(); const s = SH.s(), g = SH.sel(), cells = Object.assign({}, s.cells); U.csvParse(t.replace(/\r?\n$/, ''), '\t').forEach((rw, i) => rw.forEach((v, j) => { const r = g.r0 + i, c = g.c0 + j; if (r < s.rows && c < s.cols) { if (v === '') delete cells[F.addr(r, c)]; else cells[F.addr(r, c)] = v; } })); K.db.update('sheets', SH.id(), { cells }, { silent: true, label: 'Paste' }); K.shell.render(); }
              catch (e) { toast('Click a cell and press Ctrl+V (the browser blocks the button)', { ms: 2500 }); }
            }),
            stack(b('Cut', '✂', () => { const w = SH.wrap(); if (w) { w.focus(); document.execCommand('cut'); } }, { text: 'Cut' }), b('Copy', '⧉', () => { const w = SH.wrap(); if (w) { w.focus(); if (!document.execCommand('copy')) { const g = SH.sel(), ev = F.evaluator(SH.s().cells), rows = []; for (let r = g.r0; r <= g.r1; r++) { const rw = []; for (let c = g.c0; c <= g.c1; c++) rw.push(F.format(ev.get(F.addr(r, c)))); rows.push(rw.join('\t')); } if (navigator.clipboard) navigator.clipboard.writeText(rows.join('\n')); } } }, { text: 'Copy' }),
              b('Format painter', '🖌', () => { SH.painter = Object.assign({}, SH.cur()); toast('Now select the cells to format', { ms: 2000 }); }, { text: 'Painter', on: () => !!SH.painter }))),
          grp('Font',
            stack(
              row(sel('Font', FONTS, () => SH.cur().ff ? SH.cur().ff.split(',')[0].replace(/["']/g, '') : '', (v) => SH.patch(() => ({ ff: v }), 'Font'), { w: 120 }),
                sel('Size', SIZES.map(String), () => String(SH.cur().fs || 13), (v) => SH.patch(() => ({ fs: +v }), 'Font size'), { w: 52 }),
                b('Grow font', 'A▲', () => SH.patch((cur) => ({ fs: Math.min(72, (cur.fs || 13) + 1) }), 'Font size')), b('Shrink font', 'A▼', () => SH.patch((cur) => ({ fs: Math.max(6, (cur.fs || 13) - 1) }), 'Font size'))),
              row(b('Bold (Ctrl+B)', '<b>B</b>', () => click('.view-sheets [data-f="b"]'), { on: () => !!SH.cur().b }), b('Italic (Ctrl+I)', '<i>I</i>', () => click('.view-sheets [data-f="it"]'), { on: () => !!SH.cur().it }),
                b('Underline', '<u>U</u>', () => SH.toggle('u'), { on: () => !!SH.cur().u }), b('Strikethrough', '<s>S</s>', () => SH.toggle('st'), { on: () => !!SH.cur().st }),
                m('Borders', '▦', () => [['Bottom border', 'bottom'], ['Top border', 'top'], ['Left border', 'left'], ['Right border', 'right'], ['All borders', 'all'], ['Outside borders', 'outside'], ['Thick outside borders', 'thick'], ['Thick bottom border', 'thickbottom'], ['No border', 'none']].map(([n, k]) => ({ label: n, run: () => SH.border(k) })), { title: 'Borders' }),
                clr('Fill colour', '<span style="background:#ffeb3b;padding:0 3px">▒</span>', 'sheets.bg', (c) => SH.patch(() => ({ bg: c }), 'Fill'), { def: '#ffeb3b', none: 'No fill' }),
                clr('Font colour', 'A', 'sheets.fc', (c) => SH.patch(() => ({ fc: c }), 'Font colour'), { def: '#c62828', none: 'Automatic' })))),
          grp('Alignment',
            stack(
              row(b('Top align', '⤒', () => SH.patch(() => ({ va: 'top' })), { on: () => SH.cur().va === 'top' }), b('Middle align', '↕', () => SH.patch(() => ({ va: 'middle' })), { on: () => SH.cur().va === 'middle' }), b('Bottom align', '⤓', () => SH.patch(() => ({ va: 'bottom' })), { on: () => SH.cur().va === 'bottom' }),
                b('Wrap text', '↵', () => SH.toggle('wr'), { text: 'Wrap', on: () => !!SH.cur().wr })),
              row(b('Align left', '⯇', () => click('.view-sheets [data-al="al"]'), { on: () => SH.cur().al === 'al' }), b('Center', '≡', () => click('.view-sheets [data-al="ac"]'), { on: () => SH.cur().al === 'ac' }), b('Align right', '⯈', () => click('.view-sheets [data-al="ar"]'), { on: () => SH.cur().al === 'ar' }),
                b('Decrease indent', '⇤', () => SH.patch((cur) => ({ ind: Math.max(0, (cur.ind || 0) - 1), al: cur.al || 'al' }))), b('Increase indent', '⇥', () => SH.patch((cur) => ({ ind: Math.min(10, (cur.ind || 0) + 1), al: cur.al || 'al' }))))),
          ),
          grp('Number',
            stack(
              row(sel('Number format', NF, () => nfBase(SH.cur().nf), (v) => SH.patch(() => ({ nf: v }), 'Number format'), { w: 112 })),
              row(b('Currency', '$', () => SH.patch(() => ({ nf: 'curd:2' }), 'Number format')), b('Percent', '%', () => SH.patch(() => ({ nf: 'pctd:0' }), 'Number format')), b('Comma style', ',', () => SH.patch(() => ({ nf: 'dec:2' }), 'Number format')),
                b('Increase decimals', '.0→', () => SH.nfStep(1)), b('Decrease decimals', '←.0', () => SH.nfStep(-1))))),
          grp('Styles',
            m('Conditional formatting', '🎨', () => [{ label: 'New rule…', run: () => viaMenu('.view-sheets [data-data]', /^Conditional formatting/) }, { label: 'Clear all rules', run: () => viaMenu('.view-sheets [data-data]', /^Clear conditional/) }, '-', { label: 'Highlight by comparison or history (Power #15)', run: pf(15) }], { lg: true, ico: '🎨' }),
            m('Format as table', '▤', () => TSTYLES.map(([n, hd, band]) => ({ label: n + ' table', run: () => { const g0 = SH.sel(), s = SH.s(); let g = g0; if (g0.r0 === g0.r1 && g0.c0 === g0.c1) { let r1 = 0, c1 = 0; Object.keys(s.cells).forEach((a) => { const p = F.parseAddr(a); if (p) { r1 = Math.max(r1, p.r); c1 = Math.max(c1, p.c); } }); g = { r0: 0, c0: 0, r1, c1 }; } const fmt = Object.assign({}, s.fmt); for (let r = g.r0; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) { const a = F.addr(r, c), cur = Object.assign({}, fmt[a]); if (r === g.r0) { cur.bg = hd; cur.fc = '#ffffff'; cur.b = true; } else { cur.bg = (r - g.r0) % 2 ? band : ''; delete cur.fc; } if (!cur.bg) delete cur.bg; fmt[a] = cur; } K.db.update('sheets', SH.id(), { fmt }, { silent: true, label: 'Format as table' }); K.shell.render(); } })), { lg: true, ico: '▤' }),
            m('Cell styles', '▭', () => CSTYLES.map(([n, p]) => ({ label: n, run: () => SH.patch(() => Object.assign({ b: false, fs: 0, bd: '' }, { bg: '', fc: '' }, p), 'Cell style') })), { lg: true, ico: '▭' })),
          grp('Cells',
            stack(m('Insert', '＋', () => [{ label: 'Insert row above', run: () => viaMenu('.view-sheets [data-rows]', /Insert row/) }, { label: 'Insert column left', run: () => viaMenu('.view-sheets [data-rows]', /Insert column/) }, '-', { label: 'Add 50 rows', run: () => viaMenu('.view-sheets [data-rows]', /Add 50/) }, { label: 'Add 5 columns', run: () => viaMenu('.view-sheets [data-rows]', /Add 5 col/) }], { text: 'Insert', ico: '＋' }),
              m('Delete', '－', () => [{ label: 'Delete selected rows', run: () => viaMenu('.view-sheets [data-rows]', /Delete selected rows/) }, { label: 'Delete selected columns', run: () => viaMenu('.view-sheets [data-rows]', /Delete selected col/) }], { text: 'Delete', ico: '－' }),
              m('Format', '▥', () => [{ label: 'Column width…', run: async () => { const v = await UI.prompt('Column width in pixels', '110', { title: 'Column width', ok: 'Set' }); const w = Math.round(+v); if (!v || !(w >= 30)) return; const s = SH.s(), g = SH.sel(), colW = Object.assign({}, s.colW); for (let c = g.c0; c <= g.c1; c++) colW[c] = Math.min(600, w); K.db.update('sheets', SH.id(), { colW }, { silent: true, label: 'Column width' }); K.shell.render(); } }, { label: 'Auto-fit column widths', run: () => viaMenu('.view-sheets [data-data]', /Auto-fit/) }], { text: 'Format', ico: '▥' }))),
          grp('Editing',
            split('AutoSum', 'Σ', () => SH.autoFn('SUM'), ['SUM', 'AVERAGE', 'COUNT', 'MAX', 'MIN'].map((f) => ({ label: f === 'SUM' ? 'Sum' : f[0] + f.slice(1).toLowerCase(), run: () => SH.autoFn(f) })), { lg: true }),
            stack(m('Fill', '⬇', () => [{ label: 'Down (Ctrl+D)', run: () => SH.key('d', { ctrlKey: true }) }, { label: 'Right (Ctrl+R)', run: () => SH.key('r', { ctrlKey: true }) }, { label: 'Series…', run: () => viaMenu('.view-sheets [data-data]', /Fill series/) }], { text: 'Fill', ico: '⬇' }),
              m('Clear', '⌫', () => [{ label: 'Clear all', run: () => { SH.key('Delete'); SH.patch(() => ({ b: false, it: false, al: '', nf: '', bg: '', fc: '', fs: 0, ff: '', u: false, st: false, wr: false, bd: '', ind: 0, va: '' }), 'Clear all'); } }, { label: 'Clear formats', run: () => SH.patch(() => ({ b: false, it: false, al: '', nf: '', bg: '', fc: '', fs: 0, ff: '', u: false, st: false, wr: false, bd: '', ind: 0, va: '' }), 'Clear formats') }, { label: 'Clear contents (Delete)', run: () => SH.key('Delete') }], { text: 'Clear', ico: '⌫' })),
            stack(m('Sort & Filter', '⇅', () => [{ label: 'Sort A → Z', run: SELOPT.sort(/A → Z/) }, { label: 'Sort Z → A', run: SELOPT.sort(/Z → A/) }], { text: 'Sort', ico: '⇅' }), b('Find & Select', '🔍', () => click('.view-sheets [data-sfind]'), { text: 'Find' }), b('Replace', '⇄', () => viaMenu('.view-sheets [data-data]', /Find and replace/), { text: 'Replace' })))
        ]
      },
      {
        id: 'insert', label: 'Insert', groups: () => [
          grp('Tables', L('PivotTable', '▦', () => click('.view-sheets [data-pivot]')), L('Pivot tools', 'PT+', () => click('.view-sheets [data-pivotplus]'))),
          grp('Tabs', L('New tab', 'plus', () => click('.view-sheets [data-tab-add]'))),
          grp('Charts', L('Chart', 'chart', () => click('.view-sheets [data-chart]'))),
          grp('Cells', L('Insert row', '＋', () => viaMenu('.view-sheets [data-rows]', /Insert row/)), L('Insert column', '▥', () => viaMenu('.view-sheets [data-rows]', /Insert column/))),
          grp('Text', L('Note', '🗒', () => viaMenu('.view-sheets [data-data]', /Note on this cell/)), L('Date', 'calendar', () => SH.key(';', { ctrlKey: true })),
            L('Symbol', 'Ω', null, { run: () => symbolPop(q('.rb [title="Symbol"]'), (s) => { SH.key('='); const i = q('.view-sheets td.editing input'); if (i) { i.value = s; i.dispatchEvent(new Event('input', { bubbles: true })); } }) })),
          grp('Functions', L('Function', 'fx', () => click('.view-sheets [data-fnbrowser]')))
        ]
      },
      {
        id: 'formulas', label: 'Formulas', groups: () => [
          grp('Function library', L('Insert function', 'fx', () => click('.view-sheets [data-fnbrowser]')), split('AutoSum', 'Σ', () => SH.autoFn('SUM'), ['SUM', 'AVERAGE', 'COUNT', 'MAX', 'MIN'].map((f) => ({ label: f, run: () => SH.autoFn(f) })), { lg: true }),
            stack(m('Financial', '💲', () => fnMenu(FN_LIB.Financial), { text: 'Financial', ico: '💲' }), m('Logical', '⊻', () => fnMenu(FN_LIB.Logical), { text: 'Logical', ico: '⊻' }), m('Text', 'Aa', () => fnMenu(FN_LIB.Text), { text: 'Text', ico: 'Aa' })),
            stack(m('Date & Time', '📅', () => fnMenu(FN_LIB['Date & Time']), { text: 'Date & Time', ico: '📅' }), m('Lookup', '🔎', () => fnMenu(FN_LIB.Lookup), { text: 'Lookup', ico: '🔎' }), m('Math & Trig', '∑', () => fnMenu(FN_LIB['Math & Trig']), { text: 'Math & Trig', ico: '∑' })),
            stack(m('Statistical', '📊', () => fnMenu(FN_LIB.Statistical), { text: 'Statistical', ico: '📊' }))),
          grp('Formula auditing', stack(b('Explain formula', '💬', pf(3), { text: 'Explain' }), b('Trace lineage', '⇢', pf(7), { text: 'Lineage' }), b('Formula linter', '✔', pf(21), { text: 'Linter' })), stack(b('What-if probe', '❓', pf(22), { text: 'What-if probe' }), b('Hard-coded numbers', '№', pf(17), { text: 'Constants' }), b('Search by meaning', '🔍', pf(24), { text: 'Search' }))),
          grp('Calculation', L('Calculate now', 'refresh', () => K.shell.render()), L('Unit tests', '✔', pf(5)))
        ]
      },
      {
        id: 'data', label: 'Data', groups: () => [
          grp('Get data', L('Import file', 'upload', () => click('.view-sheets [data-pimp]'))),
          grp('Sort & filter', L('Sort A → Z', 'sort', SELOPT.sort(/A → Z/)), L('Sort Z → A', 'sort', SELOPT.sort(/Z → A/))),
          grp('Data tools',
            stack(b('Remove duplicates', '⧉', () => viaMenu('.view-sheets [data-data]', /Remove duplicate/), { text: 'Remove duplicates' }), b('Text to columns', '▥', () => viaMenu('.view-sheets [data-data]', /Split text/), { text: 'Text to columns' }), b('Transpose', '⇄', () => viaMenu('.view-sheets [data-data]', /Transpose/), { text: 'Transpose' })),
            stack(b('Fill series', '⬇', () => viaMenu('.view-sheets [data-data]', /Fill series/), { text: 'Fill series' }), b('Fuzzy duplicates', '≈', pf(10), { text: 'Fuzzy duplicates' }), b('Merge by key', '⋈', pf(30), { text: 'Merge by key' })),
            m('Clean text', '🧹', () => [['Trim spaces', /^Trim/], ['UPPER CASE', /^UPPER/], ['lower case', /^lower/], ['Proper Case', /^Proper/]].map(([n, re]) => ({ label: n, run: () => viaMenu('.view-sheets [data-data]', re) })), { lg: true, ico: '🧹' })),
          grp('Forecast', L('Scenarios', '⚖', pf(18)), L('Forecast', '📈', pf(32)), L('Statistics', 'σ', pf(12))),
          grp('Data quality', L('Quality score', '✔', pf(28)), L('Relational keys', '🔗', pf(6)), L('Sensitive data', '🔒', pf(36)))
        ]
      },
      {
        id: 'view', label: 'View', groups: () => [
          grp('Window', L('Freeze first row', 'pin', () => click('.view-sheets [data-freeze]'), { on: () => { const x = q('.view-sheets [data-freeze]'); return !!x && x.classList.contains('on'); } })),
          grp('Show',
            stack(b('Gridlines', '▦', () => SH.setView({ grid: !SH.view().grid }), { text: 'Gridlines', on: () => SH.view().grid }), b('Headings', '№', () => SH.setView({ heads: !SH.view().heads }), { text: 'Headings', on: () => SH.view().heads }),
              b('Formula bar', 'fx', () => SH.setView({ fbar: !SH.view().fbar }), { text: 'Formula bar', on: () => SH.view().fbar }), b('Status bar', '▁', () => SH.setView({ sbar: !SH.view().sbar }), { text: 'Status bar', on: () => SH.view().sbar }))),
          grp('Zoom', m('Zoom', '🔍', () => [50, 75, 90, 100, 125, 150, 200].map((z) => ({ label: z + '%', run: () => SH.setView({ zoom: z }) })), { lg: true, ico: '🔍' }), stack(b('Zoom in', '+', () => SH.setView({ zoom: Math.min(300, SH.view().zoom + 10) }), { text: 'Zoom in' }), b('Zoom out', '−', () => SH.setView({ zoom: Math.max(30, SH.view().zoom - 10) }), { text: 'Zoom out' }), b('100%', '1:1', () => SH.setView({ zoom: 100 }), { text: '100%' }))),
          grp('Power', L('Power features', 'PW', () => click('.view-sheets [data-pwpower]')), L('History', '🕘', pf(16)))
        ]
      }
    ]
  };

  /* ================================================================= SLIDES */
  const SL = {
    id: () => K.shell.route && K.shell.route.id,
    deck: () => K.db.get('decks', SL.id()),
    insp: () => q('.view-slides .deck-insp'),
    idx() { const t = q('.view-slides .deck-thumbs .thumb.on'); return t ? +t.dataset.i : 0; },
    cur() { const d = SL.deck(); return d ? d.slides[SL.idx()] : null; },
    set(name, val, evt) {
      const i = SL.insp(); const el = i && i.querySelector('[name="' + name + '"]'); if (!el) return false;
      if (el.type === 'checkbox') el.checked = !!val; else el.value = val;
      el.dispatchEvent(new Event(evt || (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'color' || el.type === 'hidden' ? 'change' : 'input'), { bubbles: true }));
      return true;
    },
    addLayout(re) { viaMenu('.view-slides [data-add]', re); },
    ta: null,
    curTA() { if (SL.ta && document.body.contains(SL.ta)) return SL.ta; const i = SL.insp(); return i && i.querySelector('textarea[name="body"]'); },
    fire(ta) { ta.dispatchEvent(new Event('input', { bubbles: true })); },
    wrap(l, r) {
      const ta = SL.curTA(); if (!ta) return; ta.focus();
      const a = ta.selectionStart, e = ta.selectionEnd, v = ta.value, s = v.slice(a, e);
      if (s.length >= l.length + r.length && s.startsWith(l) && s.endsWith(r)) ta.setRangeText(s.slice(l.length, s.length - r.length), a, e, 'select');
      else if (v.slice(a - l.length, a) === l && v.slice(e, e + r.length) === r) ta.setRangeText(s, a - l.length, e + r.length, 'select');
      else ta.setRangeText(l + (s || 'text') + r, a, e, 'select');
      SL.fire(ta);
    },
    lines(fn) {
      const ta = SL.curTA(); if (!ta) return; ta.focus();
      const v = ta.value; let a = v.lastIndexOf('\n', ta.selectionStart - 1) + 1, e = v.indexOf('\n', ta.selectionEnd); if (e < 0) e = v.length;
      const out = fn(v.slice(a, e).split('\n')).join('\n');
      ta.setRangeText(out, a, e, 'select'); SL.fire(ta);
    },
    prefix(p) { SL.lines((ls) => { const all = ls.every((l) => l.startsWith(p)); return ls.map((l) => (all ? l.slice(p.length) : p + l.replace(/^(\s*)([-*+]|\d+[.)])\s+/, '$1'))); }); },
    numbered() { SL.lines((ls) => { const all = ls.every((l) => /^\s*\d+[.)]\s/.test(l)); return ls.map((l, i) => (all ? l.replace(/^(\s*)\d+[.)]\s+/, '$1') : (i + 1) + '. ' + l.replace(/^(\s*)([-*+]|\d+[.)])\s+/, '$1'))); }); },
    insertText(t) { const ta = SL.curTA(); if (!ta) return; ta.focus(); ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end'); SL.fire(ta); },
    slideProp(k, v) { const d = SL.deck(); if (!d) return; const slides = U.clone(d.slides), i = SL.idx(); if (!slides[i]) return; if (v) slides[i][k] = v; else delete slides[i][k]; K.db.update('decks', d.id, { slides }, { silent: true, label: 'Slide format' }); K.shell.render(); },
    check() {
      const d = SL.deck(); if (!d) return;
      const wc = (s) => ((s.body || '') + ' ' + (s.body2 || '')).replace(/!\[[^\]]*\]\([^)]*\)/g, '').match(/\S+/g) || [];
      const rows = [];
      d.slides.forEach((s, i) => {
        const w = wc(s).length, bl = ((s.body || '') + '\n' + (s.body2 || '')).split('\n').filter((l) => /^\s*[-*+]\s/.test(l)).length, tips = [];
        if (!(s.title || '').trim() && s.layout !== 'blank') tips.push('no title');
        if (w > 70) tips.push(w + ' words');
        if (bl > 7) tips.push(bl + ' bullets');
        if ((s.title || '').length > 60) tips.push('long title');
        if (!(s.notes || '').trim() && s.layout !== 'title') tips.push('no speaker notes');
        if (/!\[\]\(/.test((s.body || '') + (s.body2 || ''))) tips.push('image without description');
        if (tips.length) rows.push('<tr><td>' + (i + 1) + '</td><td>' + esc(s.title || '(untitled)') + '</td><td>' + esc(tips.join(', ')) + '</td></tr>');
      });
      UI.modal({ title: 'Check presentation', wide: true, body: rows.length ? '<table class="tbl" style="width:100%"><tr><th>#</th><th>Slide</th><th>Suggestions</th></tr>' + rows.join('') + '</table>' : '<p>No problems found.</p>', actions: [{ label: 'Close', primary: true }] });
    },
    view() { return Object.assign({ thumbs: true, insp: true, sorter: false }, LS.get('slides.view', {})); },
    setView(o) { LS.set('slides.view', Object.assign(SL.view(), o)); SL.applyView(); },
    applyView() { const v = view('slides'); if (!v) return; const V = SL.view(); v.classList.toggle('rb-nothumbs', !V.thumbs); v.classList.toggle('rb-noinsp', !V.insp); v.classList.toggle('rb-sorter', !!V.sorter); }
  };
  document.addEventListener('focusin', (e) => { if (e.target.matches && e.target.matches('.view-slides .deck-insp textarea')) SL.ta = e.target; });
  if (!K.__rbSlide && K.renderSlide) {
    K.__rbSlide = true;
    const rs = K.renderSlide;
    K.renderSlide = function (sl, deck, i, n) {
      let h = rs.call(this, sl, deck, i, n);
      if (sl && (sl.al || sl.fz)) h = h.replace(/^<div class="([^"]*)"/, (mm, c) => '<div class="' + c + (/^(left|center|right)$/.test(sl.al || '') ? ' rb-a-' + sl.al : '') + ([80, 90, 110, 125, 150].includes(+sl.fz) ? ' rb-s-' + +sl.fz : '') + '"');
      return h;
    };
  }
  const SLAYOUTS = [['Title', /^Title$/, 'T'], ['Title and content', /Title and content/, '≡'], ['Two columns', /Two columns/, '▥'], ['Section header', /Section header/, '§'], ['Blank / statement', /Blank/, '▭'], ['Quote', /^Quote/, '❝']];
  const STHEMES = [['light', 'Light', 'background:#fff;color:#16181d'], ['dark', 'Dark', 'background:#16181d;color:#fff'], ['accent', 'Accent', 'background:#2f5bea;color:#fff'], ['paper', 'Paper', 'background:#f4ecd8;color:#3b2f1e']];
  const STRANS = [['none', 'None'], ['fade', 'Fade'], ['slide', 'Slide in'], ['zoom', 'Zoom']];
  const SACCENTS = ['#2f5bea', '#0f9d76', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#4b5563'];
  const BGOPTS = [['', 'Theme default'], ['#ffffff', 'White'], ['#111318', 'Black'], ['#14213d', 'Navy'], ['#f4ecd8', 'Sand'], ['#e8f0ff', 'Ice blue'], ['#eaf6ee', 'Mint']];
  const deckVal = (k, d) => () => { const x = SL.deck(); return x ? x[k] || d : d; };

  RB.defs.slides = {
    key: 'slides',
    onMount: () => SL.applyView(),
    file: () => [
      { label: 'Present from start', icon: 'play', run: () => viaMenu('.view-slides [data-more]', /Present from start/) },
      '-',
      { label: 'Import a file…', icon: 'upload', run: () => click('.view-slides [data-pimp]') },
      { label: 'Export as PowerPoint (.pptx)', icon: 'download', run: () => viaMenu('.view-slides [data-more]', /\.pptx/) },
      { label: 'Export as PDF', icon: 'download', run: () => viaMenu('.view-slides [data-more]', /Export as PDF/) },
      { label: 'Export standalone HTML', icon: 'download', run: () => viaMenu('.view-slides [data-more]', /standalone HTML/) },
      { label: 'Export outline (Markdown)', icon: 'download', run: () => viaMenu('.view-slides [data-more]', /outline/) },
      { label: 'Export speaker notes (.txt)', icon: 'download', run: () => viaMenu('.view-slides [data-more]', /speaker notes/) }
    ],
    tabs: [
      {
        id: 'home', label: 'Home', groups: () => [
          grp('Clipboard',
            L('Paste', '📋', async () => { try { const t = await navigator.clipboard.readText(); SL.insertText(t); } catch (e) { toast('Press Ctrl+V to paste (the browser blocks the button)', { ms: 2500 }); } }),
            stack(b('Cut', '✂', () => { const ta = SL.curTA(); if (ta) { ta.focus(); document.execCommand('cut'); } }, { text: 'Cut' }), b('Copy', '⧉', () => { const ta = SL.curTA(); if (ta) { ta.focus(); document.execCommand('copy'); } }, { text: 'Copy' }))),
          grp('Slides',
            split('New slide', 'plus', () => SL.addLayout(/Title and content/), SLAYOUTS.map(([n, re]) => ({ label: n, run: () => SL.addLayout(re) })), { lg: true }),
            m('Layout', '▥', () => SLAYOUTS.map(([n, re, g], i) => ({ label: n, run: () => SL.set('layout', ['title', 'content', 'two', 'section', 'blank', 'quote'][i]) })), { lg: true, ico: '▥' }),
            stack(b('Duplicate slide', 'copy', () => click('.view-slides [data-dup]'), { text: 'Duplicate' }), b('Delete slide', 'trash', () => click('.view-slides [data-del]'), { text: 'Delete' }),
              row(b('Move up', 'up', () => click('.view-slides [data-mv="-1"]')), b('Move down', 'down', () => click('.view-slides [data-mv="1"]'))))),
          grp('Font',
            stack(
              row(b('Bold (Ctrl+B)', '<b>B</b>', () => SL.wrap('**', '**')), b('Italic', '<i>I</i>', () => SL.wrap('*', '*')), b('Strikethrough', '<s>S</s>', () => SL.wrap('~~', '~~')), b('Highlight', '<span style="background:#ffeb3b">H</span>', () => SL.wrap('==', '==')), b('Code', '‹›', () => SL.wrap('`', '`'))),
              row(b('Larger text on this slide', 'A▲', () => { const cur = +(SL.cur() || {}).fz || 100, nx = { 100: 110, 110: 125, 125: 150, 90: 100, 80: 90 }[cur]; if (nx) SL.slideProp('fz', nx === 100 ? '' : nx); }), b('Smaller text on this slide', 'A▼', () => { const cur = +(SL.cur() || {}).fz || 100, nx = { 100: 90, 90: 80, 110: 100, 125: 110, 150: 125 }[cur]; if (nx) SL.slideProp('fz', nx === 100 ? '' : nx); }),
                b('Clear formatting', '⨯', () => { const ta = SL.curTA(); if (!ta) return; ta.focus(); const a = ta.selectionStart, e = ta.selectionEnd; const s = ta.value.slice(a, e).replace(/(\*\*|__|~~|==|`|\*)/g, ''); ta.setRangeText(s, a, e, 'select'); SL.fire(ta); })))),
          grp('Paragraph',
            stack(row(b('Bullets', '•≡', () => SL.prefix('- ')), b('Numbering', '1.', () => SL.numbered()), b('Decrease indent', '⇤', () => SL.lines((ls) => ls.map((l) => l.replace(/^ {1,2}/, '')))), b('Increase indent', '⇥', () => SL.lines((ls) => ls.map((l) => '  ' + l)))),
              row(b('Align left', '⯇', () => SL.slideProp('al', 'left'), { on: () => (SL.cur() || {}).al === 'left' }), b('Center', '≡', () => SL.slideProp('al', 'center'), { on: () => (SL.cur() || {}).al === 'center' }), b('Align right', '⯈', () => SL.slideProp('al', 'right'), { on: () => (SL.cur() || {}).al === 'right' }), b('Reset alignment', '⟲', () => SL.slideProp('al', ''))))),
          grp('Editing', L('Replace', 'search', () => viaMenu('.view-slides [data-more]', /Find and replace/)))
        ]
      },
      {
        id: 'insert', label: 'Insert', groups: () => [
          grp('Slides', split('New slide', 'plus', () => SL.addLayout(/Title and content/), SLAYOUTS.map(([n, re]) => ({ label: n, run: () => SL.addLayout(re) })), { lg: true })),
          grp('Images', L('Picture', 'image', () => click('.view-slides [data-img]'))),
          grp('Tables', L('Table', 'table', null, { run: () => gridPop(q('.rb [title="Table"]'), 6, 6, (r, c) => { const head = '| ' + Array.from({ length: c }, (x, i) => 'Column ' + (i + 1)).join(' | ') + ' |\n| ' + Array(c).fill('---').join(' | ') + ' |\n'; const rows = Array.from({ length: r - 1 }, () => '| ' + Array(c).fill(' ').join(' | ') + ' |').join('\n'); SL.insertText('\n' + head + rows + '\n'); }) })),
          grp('Links', L('Link', 'link', async () => { const u = await UI.prompt('Web address', 'https://', { title: 'Insert link' }); if (u) SL.wrap('[', '](' + u + ')'); })),
          grp('Text', L('Quote', '❝', () => SL.prefix('> ')), L('Code block', 'code', () => SL.wrap('\n```\n', '\n```\n')), L('Divider', '—', () => SL.insertText('\n---\n')), L('Date', 'calendar', () => SL.insertText(U.fmtDay(U.today()))),
            L('Symbol', 'Ω', null, { run: () => symbolPop(q('.rb [title="Symbol"]'), (s) => SL.insertText(s)) })),
          grp('More', L('Plus tools', 'apps', () => click('.view-slides [data-pluse]')))
        ]
      },
      {
        id: 'design', label: 'Design', groups: () => [
          grp('Themes', gal(STHEMES.map(([v, l, st]) => ({ id: v, label: l, pv: st, pvHtml: '<b style="font-size:10px;padding:3px;display:block">Aa</b>', run: () => SL.set('theme', v) })), { cur: deckVal('theme', 'light') })),
          grp('Variants', gal(SACCENTS.map((c) => ({ id: c, label: '', title: 'Accent ' + c, pv: 'background:' + c + ';width:24px;height:24px', run: () => SL.set('accent', c) })), { cur: deckVal('accent', '#2f5bea') })),
          grp('Background', m('Slide background', '🎨', () => BGOPTS.map(([v, l]) => ({ label: l, run: () => SL.set('bg', v) })), { lg: true, ico: '🎨' })),
          grp('Customize', clr('Accent colour', 'A', 'slides.acc', (c) => { if (c) SL.set('accent', c); }, { def: '#2f5bea', none: 'Keep current' }))
        ]
      },
      {
        id: 'transitions', label: 'Transitions', groups: () => [
          grp('Transition to this slide', gal(STRANS.map(([v, l]) => ({ id: v, label: l, pv: 'background:linear-gradient(90deg,var(--surface-2),var(--accent))', run: () => SL.set('transition', v) })), { cur: deckVal('transition', 'none') })),
          grp('Preview', L('Preview', 'play', () => { if (K.apps.slides._presentCurrent) K.apps.slides._presentCurrent(); })),
          grp('Timing', L('Talk length', '⏱', async () => { const v = await UI.prompt('Talk length in minutes (0 = count up)', String((SL.deck() || {}).minutes || 0), { title: 'Talk length', ok: 'Set' }); if (v !== null) SL.set('minutes', Math.max(0, +v || 0)); }))
        ]
      },
      {
        id: 'show', label: 'Slide Show', groups: () => [
          grp('Start slide show', L('From beginning', 'play', () => { const d = SL.deck(); if (d) K.apps.slides.present(d, 0); }), L('From current slide', 'play', () => { if (K.apps.slides._presentCurrent) K.apps.slides._presentCurrent(); })),
          grp('Set up', L('Hide slide', 'eye', () => { const s = SL.cur(); SL.set('hidden', !(s && s.hidden)); }, { on: () => !!(SL.cur() || {}).hidden }), L('Show hidden', 'eye', () => viaMenu('.view-slides [data-more]', /Show all hidden/))),
          grp('Presenter', L('Talk length', '⏱', async () => { const v = await UI.prompt('Talk length in minutes (0 = count up)', String((SL.deck() || {}).minutes || 0), { title: 'Talk length', ok: 'Set' }); if (v !== null) SL.set('minutes', Math.max(0, +v || 0)); }))
        ]
      },
      {
        id: 'review', label: 'Review', groups: () => [
          grp('Proofing', L('Check deck', '✓', () => SL.check()), L('Replace', 'search', () => viaMenu('.view-slides [data-more]', /Find and replace/))),
          grp('Notes', L('Speaker notes', '🗒', () => { const t = SL.insp() && SL.insp().querySelector('textarea[name="notes"]'); if (t) { t.scrollIntoView({ block: 'center' }); t.focus(); } }), L('Export notes', 'download', () => viaMenu('.view-slides [data-more]', /speaker notes/)))
        ]
      },
      {
        id: 'view', label: 'View', groups: () => [
          grp('Presentation views', L('Slide sorter', 'board', () => SL.setView({ sorter: !SL.view().sorter }), { on: () => SL.view().sorter }), L('Normal', 'slides', () => SL.setView({ sorter: false }), { on: () => !SL.view().sorter })),
          grp('Show', stack(b('Thumbnails', '▤', () => SL.setView({ thumbs: !SL.view().thumbs }), { text: 'Thumbnails', on: () => SL.view().thumbs }), b('Editor panel', '▥', () => SL.setView({ insp: !SL.view().insp }), { text: 'Editor panel', on: () => SL.view().insp })),
          ),
          grp('Present', L('Present', 'play', () => click('.view-slides [data-present]')))
        ]
      }
    ]
  };
  queue();
})();

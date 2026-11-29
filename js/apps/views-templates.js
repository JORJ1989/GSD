/* View types and the template gallery.
   1. K.views: ten ways to show a collection of items: List, Compact list, Details table, Cards, Gallery, Thumbnails,
      Carousel, Board (grouped columns), Timeline (grouped by month) and A to Z (grouped by first letter).
      Every view shows real links, so the right-click menus work on each item in every view.
   2. A "View" button in the top bar of every app that has a collection (the 187 record apps, plus Docs, Sheets, Slides,
      Calendar, Tasks, Notes, Projects, Contacts, Bookmarks and Files). The choice is remembered for each app.
   3. A template gallery at the top of the default page of Docs, Sheets and Slides: every template as a picture you can
      see, with search, category filter, the same ten views and one click to start. Previews are drawn when they scroll
      into view, so opening the page stays quick.
   Load after templates-*.js and context-menus.js, before main.js. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, gx = K.gx, S = K.shell, esc = U.esc;
  const warn = (what, e) => { try { console.warn('views-templates: ' + what, e); } catch (x) { /* ignore */ } };
  const TYPES = [['list', 'List', 'list'], ['compact', 'Compact list', 'menu'], ['details', 'Details table', 'table'], ['cards', 'Cards', 'copy'], ['gallery', 'Gallery', 'eye'], ['thumbs', 'Thumbnails', 'apps'], ['carousel', 'Carousel', 'play'], ['board', 'Board', 'tasks'], ['timeline', 'Timeline', 'clock'], ['az', 'A to Z', 'sort']];
  const ago = (t) => { try { return t ? U.ago(t) : ''; } catch (e) { return ''; } };
  const hue = (s) => { let h = 0; String(s).split('').forEach((c) => { h = (h * 31 + c.charCodeAt(0)) % 360; }); return h; };
  const initials = (s) => String(s || '?').replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';

  /* ---------- styles ---------- */
  const st = document.createElement('style'); st.setAttribute('data-views', '');
  st.textContent = `
.vw-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 10px}
.vw-bar input[type=search],.vw-bar input[type=text]{min-width:180px}
.vw-wrap{display:block}
.vw-list,.vw-compact{display:flex;flex-direction:column;border:1px solid var(--line);background:var(--surface)}
.vw-it{display:flex;gap:12px;align-items:center;color:var(--text);text-decoration:none;cursor:pointer;min-width:0;position:relative}
.vw-it:hover{background:var(--sel)}
.vw-it:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.vw-list .vw-it{padding:9px 14px;border-bottom:1px solid var(--line)}
.vw-list .vw-it:last-child,.vw-compact .vw-it:last-child{border-bottom:0}
.vw-compact .vw-it{padding:3px 12px;border-bottom:1px solid var(--line);font-size:13px}
.vw-tx{display:flex;flex-direction:column;min-width:0;flex:1}
.vw-tx b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vw-tx span{color:var(--text-2);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vw-tx em{font-style:normal;color:var(--text-3);font-size:11px}
.vw-compact .vw-tx{flex-direction:row;gap:10px;align-items:baseline}
.vw-meta{color:var(--text-3);font-size:12px;white-space:nowrap}
.vw-det{width:100%;border-collapse:collapse;background:var(--surface);border:1px solid var(--line)}
.vw-det th,.vw-det td{padding:7px 12px;text-align:left;border-bottom:1px solid var(--line);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:320px}
.vw-det th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--text-2)}
.vw-det tr:hover td{background:var(--sel)}
.vw-det a{color:var(--text);text-decoration:none;font-weight:600}
.vw-grid{display:grid;gap:12px}
.vw-cards{grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}
.vw-gallery{grid-template-columns:repeat(auto-fill,minmax(340px,1fr))}
.vw-thumbs{grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}
.vw-card{flex-direction:column;align-items:stretch;gap:8px;padding:10px;background:var(--surface);border:1px solid var(--line)}
.vw-card:hover{border-color:var(--accent)}
.vw-gallery .vw-card{padding:12px}
.vw-thumbs .vw-card{padding:6px;gap:5px}
.vw-thumbs .vw-tx span,.vw-thumbs .vw-tx em{display:none}
.vw-thumbs .vw-tx b{font-size:12px}
.vw-th{position:relative;overflow:hidden;background:var(--bg,#f4f5f7);border:1px solid var(--line);flex:none;display:grid;place-items:center;aspect-ratio:4/3;width:100%}
.vw-gallery .vw-th{aspect-ratio:16/10}
.vw-list .vw-th,.vw-compact .vw-th{width:44px;aspect-ratio:1;font-size:14px}
.vw-compact .vw-th{display:none}
.vw-th .vw-ini{font-weight:700;font-size:1.4em;color:#fff;width:100%;height:100%;display:grid;place-items:center}
.vw-sc{position:absolute;left:0;top:0;transform-origin:0 0;background:#fff;color:#16181d;pointer-events:none;overflow:hidden;text-align:left}
.vw-doc{padding:48px 56px;font:15px/1.5 system-ui,sans-serif}
.vw-doc h1{font-size:30px}.vw-doc h2{font-size:22px}.vw-doc h3{font-size:18px}
.vw-pv,.vw-fav{position:absolute;top:8px;width:28px;height:28px;display:grid;place-items:center;padding:0;border:1px solid var(--line);background:color-mix(in srgb,var(--surface) 92%,transparent);color:var(--text-2);cursor:pointer;z-index:2;border-radius:999px;box-shadow:0 1px 3px rgba(0,0,0,.12);opacity:0;transition:opacity .12s,transform .12s;font-size:15px;line-height:1}
.vw-pv{right:8px}.vw-pv svg{width:15px;height:15px}
.vw-fav{left:8px}
.vw-fav.on{opacity:1;color:#e0a100}
.vw-pv:hover,.vw-fav:hover{color:var(--accent);transform:scale(1.08)}
.vw-it:hover .vw-pv,.vw-it:focus-within .vw-pv,.vw-it:hover .vw-fav,.vw-it:focus-within .vw-fav{opacity:1}
.vw-list .vw-pv,.vw-list .vw-fav,.vw-compact .vw-pv,.vw-compact .vw-fav{position:static;opacity:.55;flex:none;box-shadow:none}
.vw-list .vw-fav.on,.vw-compact .vw-fav.on{opacity:1}
.vw-compact .vw-pv,.vw-compact .vw-fav{width:22px;height:22px;font-size:12px}
@media (hover:none){.vw-pv,.vw-fav{opacity:1}}
.vw-blank{font-size:2.4em;font-weight:300;color:var(--accent);background:var(--surface);width:100%;height:100%;display:grid;place-items:center}
.vw-car{display:flex;align-items:center;gap:6px}
.vw-car-track{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-behavior:smooth;padding:4px 2px 10px;flex:1}
.vw-car-track .vw-card{flex:0 0 min(300px,80%);scroll-snap-align:start}
.vw-car button{flex:none}
.vw-board{display:flex;gap:12px;overflow-x:auto;align-items:flex-start;padding-bottom:8px}
.vw-col{flex:0 0 250px;background:var(--surface);border:1px solid var(--line);display:flex;flex-direction:column;max-height:70vh}
.vw-col>h4{margin:0;padding:8px 12px;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--text-2);display:flex;justify-content:space-between;border-bottom:1px solid var(--line)}
.vw-col>div{overflow:auto;padding:8px;display:flex;flex-direction:column;gap:8px}
.vw-grp{margin:0 0 16px}
.vw-grp>h4{margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--text-2)}
.vw-empty{padding:24px;text-align:center;color:var(--text-3)}
.vw-home{margin:0 0 18px;border:1px solid var(--line);background:var(--surface);padding:14px 16px}
.vw-home>.vw-head{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
.vw-home-ic{width:34px;height:34px;display:grid;place-items:center;background:var(--sel);color:var(--accent);flex:none}
.vw-home-tt{display:flex;flex-direction:column;line-height:1.25}
.vw-home>.vw-head b{font-size:15px}
.vw-home .vw-body{max-height:min(68vh,720px);overflow-y:auto;overflow-x:hidden;padding:4px;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y}
.vw-home .vw-it{cursor:pointer}
.vw-search{display:flex;align-items:center;gap:6px;flex:1 1 220px;max-width:340px;height:32px;padding:0 10px;border:1px solid var(--line-2);background:var(--surface)}
.vw-search:focus-within{border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 18%,transparent)}
.vw-search svg{width:15px;height:15px;color:var(--text-3);flex:none}
.vw-search input{border:0;outline:0;background:none;flex:1;min-width:0;height:100%;color:var(--text)}
.vw-bar select{height:32px}
.vw-hint{margin:8px 2px 0;font-size:12px;color:var(--text-3)}
.vw-home.closed .vw-hint{display:none}
.vw-home-landing{margin:0}
.ld>.vw-home{margin:0}
.vw-home.closed .vw-body,.vw-home.closed .vw-bar{display:none}
.vw-home.closed .vw-head{margin:0}
.vw-pop{min-height:200px}
`;
  document.head.appendChild(st);

  /* ---------- lazy pictures: drawn when they scroll into view ---------- */
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver((es) => es.forEach((e) => { const sc = e.target.firstElementChild; if (sc && sc.classList.contains('vw-sc')) sc.style.transform = 'scale(' + (e.contentRect.width / (+sc.dataset.w || 1)) + ')'; })) : null;
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; io.unobserve(e.target); e.target._fill && e.target._fill(); }), { rootMargin: '200px' }) : null;
  const lazy = (el, fill) => { el._fill = () => { try { fill(el); } catch (e) { warn('thumb', e); el.innerHTML = '<span class="vw-ini" style="background:hsl(0 0% 60%)">?</span>'; } }; if (io) io.observe(el); else el._fill(); };
  const picture = (el, w, h, html) => { el.style.aspectRatio = w + '/' + h; el.innerHTML = '<div class="vw-sc" data-w="' + w + '" style="width:' + w + 'px;height:' + h + 'px">' + html + '</div>'; const sc = el.firstElementChild, k = el.clientWidth || 200; sc.style.transform = 'scale(' + (k / w) + ')'; if (ro) ro.observe(el); };

  /* ---------- the renderer ---------- */
  /* o = { id(it), title(it), sub(it), meta(it), group(it), date(it), href(it) | open(it), thumb(it, el), preview(it), cols: [[label, fn]] } */
  const V = (K.views = { TYPES });
  const defThumb = (o, it, el) => { const t = o.title(it); el.innerHTML = '<span class="vw-ini" style="background:hsl(' + hue(t) + ' 45% 45%)">' + esc(initials(t)) + '</span>'; };
  const node = (it, o, kind) => {
    const link = !!o.href, el = document.createElement(link ? 'a' : 'div');
    el.className = 'vw-it' + (kind ? ' vw-card' : '');
    if (link) el.href = o.href(it); else { el.tabIndex = 0; el.setAttribute('role', 'button'); }
    el.dataset.vwid = String(o.id(it));
    const wantTh = kind || kind === '' || kind === null;
    const sub = o.sub ? o.sub(it) : '', meta = o.meta ? o.meta(it) : '';
    el.innerHTML = (kind !== undefined ? '<div class="vw-th"></div>' : '') + '<div class="vw-tx"><b>' + esc(o.title(it)) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + (meta && kind ? '<em>' + esc(meta) + '</em>' : '') + '</div>' + (kind ? '' : meta ? '<span class="vw-meta">' + esc(meta) + '</span>' : '');
    void wantTh;
    const th = el.querySelector('.vw-th');
    if (th) { if (o.thumb) lazy(th, (x) => o.thumb(it, x)); else defThumb(o, it, th); }
    if (!link && o.open) { const go = () => o.open(it); el.addEventListener('click', go); el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); }
    if (o.decorate) { try { o.decorate(it, el); } catch (e) { warn('decorate', e); } }
    if (o.preview) { const b = document.createElement('button'); b.type = 'button'; b.className = 'vw-pv'; b.innerHTML = K.icon('eye'); b.title = 'Preview'; b.setAttribute('aria-label', 'Preview ' + o.title(it)); b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); o.preview(it); }); el.appendChild(b); }
    return el;
  };
  const groups = (items, keyFn, order) => { const m = new Map(); items.forEach((it) => { const k = keyFn(it) || 'Other'; if (!m.has(k)) m.set(k, []); m.get(k).push(it); }); const ks = Array.from(m.keys()); if (order) ks.sort(order); return ks.map((k) => [k, m.get(k)]); };
  const R = {
    list: (items, o) => { const d = document.createElement('div'); d.className = 'vw-list'; items.forEach((it) => d.appendChild(node(it, o, null))); return d; },
    compact: (items, o) => { const d = document.createElement('div'); d.className = 'vw-compact'; items.forEach((it) => d.appendChild(node(it, o, undefined))); return d; },
    details: (items, o) => {
      const cols = [['Name', (it) => o.title(it)]].concat(o.cols || [['Details', (it) => (o.sub ? o.sub(it) : '')], ['Info', (it) => (o.meta ? o.meta(it) : '')]]);
      const t = document.createElement('table'); t.className = 'vw-det';
      t.innerHTML = '<thead><tr>' + cols.map((c) => '<th>' + esc(c[0]) + '</th>').join('') + '</tr></thead>';
      const tb = document.createElement('tbody');
      items.forEach((it) => { const tr = document.createElement('tr'); tr.dataset.vwid = String(o.id(it)); cols.forEach((c, i) => { const td = document.createElement('td'), v = String(c[1](it) == null ? '' : c[1](it)); if (i === 0) { const a = document.createElement(o.href ? 'a' : 'span'); if (o.href) a.href = o.href(it); else { a.style.cursor = 'pointer'; a.onclick = () => o.open(it); } a.textContent = v; td.appendChild(a); } else td.textContent = v; tr.appendChild(td); }); tb.appendChild(tr); });
      t.appendChild(tb); return t;
    },
    cards: (items, o) => { const d = document.createElement('div'); d.className = 'vw-grid vw-cards'; items.forEach((it) => d.appendChild(node(it, o, 'card'))); return d; },
    gallery: (items, o) => { const d = document.createElement('div'); d.className = 'vw-grid vw-gallery'; items.forEach((it) => d.appendChild(node(it, o, 'card'))); return d; },
    thumbs: (items, o) => { const d = document.createElement('div'); d.className = 'vw-grid vw-thumbs'; items.forEach((it) => d.appendChild(node(it, o, 'card'))); return d; },
    carousel: (items, o) => {
      const w = document.createElement('div'), tr = document.createElement('div'); w.className = 'vw-car'; tr.className = 'vw-car-track';
      items.forEach((it) => tr.appendChild(node(it, o, 'card')));
      const mk = (txt, dir, label) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = txt; b.setAttribute('aria-label', label); b.onclick = () => tr.scrollBy({ left: dir * Math.max(240, tr.clientWidth * 0.8), behavior: 'smooth' }); return b; };
      w.append(mk('‹', -1, 'Previous'), tr, mk('›', 1, 'Next')); return w;
    },
    board: (items, o) => { const d = document.createElement('div'); d.className = 'vw-board'; groups(items, o.group || (() => 'All'), (a, b) => String(a).localeCompare(String(b))).forEach(([g, l]) => { const c = document.createElement('div'); c.className = 'vw-col'; c.innerHTML = '<h4><span>' + esc(g) + '</span><span>' + l.length + '</span></h4>'; const b = document.createElement('div'); l.forEach((it) => b.appendChild(node(it, o, undefined))); c.appendChild(b); d.appendChild(c); }); return d; },
    timeline: (items, o) => { const d = document.createElement('div'); const dk = (it) => { const v = o.date ? String(o.date(it) || '') : ''; return /^\d{4}-\d{2}/.test(v) ? v.slice(0, 7) : 'No date'; }; groups(items, dk, (a, b) => (a === 'No date' ? 1 : b === 'No date' ? -1 : b.localeCompare(a))).forEach(([g, l]) => { const s = document.createElement('div'); s.className = 'vw-grp'; let label = g; if (g !== 'No date') { try { label = new Date(g + '-01T12:00').toLocaleDateString(undefined, { month: 'long', year: 'numeric' }); } catch (e) { /* keep */ } } s.innerHTML = '<h4>' + esc(label) + ' · ' + l.length + '</h4>'; const b = document.createElement('div'); b.className = 'vw-list'; l.forEach((it) => b.appendChild(node(it, o, null))); s.appendChild(b); d.appendChild(s); }); return d; },
    az: (items, o) => { const d = document.createElement('div'); const sorted = items.slice().sort((a, b) => String(o.title(a)).localeCompare(String(o.title(b)))); groups(sorted, (it) => { const c = String(o.title(it)).trim()[0] || '#'; return /\p{L}/u.test(c) ? c.toUpperCase() : '#'; }, (a, b) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b))).forEach(([g, l]) => { const s = document.createElement('div'); s.className = 'vw-grp'; s.innerHTML = '<h4>' + esc(g) + ' · ' + l.length + '</h4>'; const b = document.createElement('div'); b.className = 'vw-list'; l.forEach((it) => b.appendChild(node(it, o, null))); s.appendChild(b); d.appendChild(s); }); return d; }
  };
  V.render = (host, items, o, type) => {
    host.innerHTML = ''; host.classList.add('vw-wrap'); host.dataset.view = type;
    if (!items.length) { host.innerHTML = '<div class="vw-empty">Nothing to show.</div>'; return host; }
    host.appendChild((R[type] || R.list)(items, o)); return host;
  };
  V.menu = (anchor, current, pick, native) => UI.menu(anchor, (native ? [{ label: (current === 'native' ? '✓ ' : '') + 'Original view', icon: 'refresh', run: () => pick('native') }, '-'] : []).concat(TYPES.map(([k, label, icon]) => ({ label: (current === k ? '✓ ' : '') + label, icon, run: () => pick(k) }))));
  V.select = (current) => '<select data-vw-type aria-label="View as">' + TYPES.map(([k, l]) => '<option value="' + k + '"' + (k === current ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>';

  /* ---------- template pictures ---------- */
  const thumbCache = new WeakMap();
  const sheetPic = (t) => {
    const b = t.build(), F = K.formula, ev = F && F.evaluator ? F.evaluator(b.cells) : null, Rn = Math.min(b.used.r + 1, 16), Cn = Math.min(b.used.c + 1, 8);
    let h = '<table style="border-collapse:collapse;font:14px system-ui,sans-serif;margin:16px">';
    for (let r = 0; r < Rn; r++) { h += '<tr>'; for (let c = 0; c < Cn; c++) { const a = F.addr(r, c), f = (b.fmt && b.fmt[a]) || {}, raw = b.cells[a]; let v = raw == null ? '' : raw; if (ev && raw != null) { try { v = F.format(ev.get(a), f.nf); } catch (e) { /* raw */ } } h += '<td style="border:1px solid #d6d9de;padding:4px 10px;min-width:70px;white-space:nowrap;' + (f.b ? 'font-weight:700;' : '') + (f.it ? 'font-style:italic;' : '') + (f.bg ? 'background:' + f.bg + ';' : '') + (f.fc ? 'color:' + f.fc + ';' : '') + (f.al === 'ar' ? 'text-align:right;' : f.al === 'ac' ? 'text-align:center;' : '') + '">' + esc(String(v)) + '</td>'; } h += '</tr>'; }
    return { w: 720, h: 480, html: h + '</table>' };
  };
  const slidePic = (t) => {
    const d = t.deck(), s = d.slides[0] || {}, dark = d.theme === 'dark' || d.theme === 'accent';
    const bg = s.bg || (d.theme === 'dark' ? '#16181d' : d.theme === 'accent' ? d.accent : d.theme === 'paper' ? '#f4ecd8' : '#fff'), fg = s.bg ? (/^#(0|1)/.test(s.bg) ? '#fff' : '#16181d') : dark ? '#fff' : '#16181d';
    return { w: 960, h: 540, html: '<div style="width:100%;height:100%;box-sizing:border-box;padding:56px 64px;background:' + bg + ';color:' + fg + ';font-family:system-ui,sans-serif"><div style="font-size:52px;font-weight:700;line-height:1.15;color:' + (dark || s.bg ? fg : d.accent) + '">' + esc(s.title || t.name) + '</div><div style="white-space:pre-line;margin-top:22px;font-size:26px;line-height:1.4;opacity:.9">' + esc((s.body || '').slice(0, 220)) + '</div><div style="position:absolute;right:28px;bottom:18px;font-size:18px;opacity:.5">' + d.slides.length + ' slides</div></div>' };
  };
  const pictureOf = (kind, t) => {
    if (thumbCache.has(t)) return thumbCache.get(t);
    let p;
    try { p = kind === 'docs' ? { w: 794, h: 600, html: '<div class="vw-doc">' + t.html() + '</div>' } : kind === 'sheets' ? sheetPic(t) : slidePic(t); } catch (e) { warn('template picture ' + t.name, e); p = { w: 400, h: 300, html: '<p style="padding:20px">Preview unavailable</p>' }; }
    thumbCache.set(t, p); return p;
  };

  /* ---------- the template gallery on the default page of Docs, Sheets and Slides ---------- */
  const NOUN = { docs: 'document', sheets: 'spreadsheet', slides: 'presentation' };
  /* State that survives a re-render: the shell redraws the whole view after every save, so the gallery
     keeps its search, category, sort and scroll position here instead of starting again at the top. */
  const HST = {};
  const stOf = (k) => (HST[k] = HST[k] || { q: '', cat: 'All', sort: gx.ls.get('tplhome.sort.' + k, 'default'), scroll: 0 });
  const FAV = 'Favorites', REC = 'Recently used';
  const favs = (k) => gx.ls.get('tpl.fav.' + k, []);
  const recents = (k) => gx.ls.get('tpl.recent.' + k, []);
  const isFav = (k, name) => favs(k).includes(name);
  const toggleFav = (k, name) => { const f = favs(k), i = f.indexOf(name); if (i >= 0) f.splice(i, 1); else f.unshift(name); gx.ls.set('tpl.fav.' + k, f.slice(0, 200)); return i < 0; };
  const noteUsed = (k, name) => { const r = recents(k).filter((n) => n !== name); r.unshift(name); gx.ls.set('tpl.recent.' + k, r.slice(0, 12)); };
  if (K.tpl && K.tpl.create && !K.tpl.create._rec) {
    const c0 = K.tpl.create;
    K.tpl.create = function (kind, t) { const id = c0.apply(this, arguments); try { if (t && t.name) noteUsed(kind, t.name); } catch (e) { /* ignore */ } return id; };
    K.tpl.create._rec = true;
  }
  K.tpl && (K.tpl.favorites = favs, K.tpl.recent = recents, K.tpl.toggleFavorite = toggleFav);

  /* arrow keys move between tiles; Enter or Space opens the focused one */
  const keyNav = (host) => host.addEventListener('keydown', (e) => {
    if (!/^Arrow(Up|Down|Left|Right)$/.test(e.key) && e.key !== 'Home' && e.key !== 'End') return;
    const cur = e.target.closest && e.target.closest('.vw-it'); if (!cur || !host.contains(cur)) return;
    const all = Array.from(host.querySelectorAll('.vw-it')), i = all.indexOf(cur); if (i < 0) return;
    let j = i;
    if (e.key === 'Home') j = 0; else if (e.key === 'End') j = all.length - 1;
    else if (e.key === 'ArrowRight') j = i + 1; else if (e.key === 'ArrowLeft') j = i - 1;
    else {
      const top = cur.getBoundingClientRect().top, left = cur.getBoundingClientRect().left, dir = e.key === 'ArrowDown' ? 1 : -1;
      const rowEls = all.filter((x) => (dir > 0 ? x.getBoundingClientRect().top > top + 4 : x.getBoundingClientRect().top < top - 4));
      if (rowEls.length) { const tgtTop = dir > 0 ? Math.min.apply(null, rowEls.map((x) => x.getBoundingClientRect().top)) : Math.max.apply(null, rowEls.map((x) => x.getBoundingClientRect().top)); const row = rowEls.filter((x) => Math.abs(x.getBoundingClientRect().top - tgtTop) < 4); row.sort((a, b) => Math.abs(a.getBoundingClientRect().left - left) - Math.abs(b.getBoundingClientRect().left - left)); j = all.indexOf(row[0]); }
    }
    j = Math.max(0, Math.min(all.length - 1, j));
    if (j !== i) { e.preventDefault(); all[j].focus(); all[j].scrollIntoView({ block: 'nearest' }); }
  });

  const home = (k, opt) => {
    opt = opt || {};
    const list = (K.tpl && K.tpl[k]) || []; if (!list.length) return null;
    const ST = stOf(k);
    const BLANK = { blank: true, name: 'Blank ' + NOUN[k], desc: 'Start with an empty ' + NOUN[k], cat: 'Blank' };
    const baseCats = Array.from(new Set(list.map((t) => t.cat)));
    const el = document.createElement('section'); el.className = 'vw-home' + (opt.landing ? ' vw-home-landing' : ''); el.setAttribute('aria-label', 'Template gallery'); el.dataset.kind = k;
    let type = gx.ls.get('tplhome.view.' + k, 'thumbs'), closed = opt.landing ? false : gx.ls.get('tplhome.closed.' + k, false);
    const catOptions = () => {
      const f = favs(k).length, r = recents(k).length, n = (c) => list.filter((t) => t.cat === c).length;
      return ['<option value="All">All · ' + list.length + '</option>'].concat(f ? ['<option value="' + FAV + '">★ ' + FAV + ' · ' + f + '</option>'] : [], r ? ['<option value="' + REC + '">' + REC + ' · ' + r + '</option>'] : [], baseCats.map((c) => '<option value="' + esc(c) + '">' + esc(c) + ' · ' + n(c) + '</option>')).join('');
    };
    el.innerHTML = '<div class="vw-head"><span class="vw-home-ic">' + K.icon(k === 'docs' ? 'edit' : k === 'sheets' ? 'table' : 'play') + '</span><div class="vw-home-tt"><b>Start from a template</b><span class="gx-muted" data-n></span></div><span style="flex:1"></span>' +
      '<button class="btn sm" data-rand title="Open a random template">Surprise me</button>' + (opt.landing ? '' : '<button class="btn sm ghost" data-tog></button>') + '</div>' +
      '<div class="vw-bar"><label class="vw-search">' + K.icon('search') + '<input type="search" data-q placeholder="Search ' + list.length + ' templates" aria-label="Search templates"></label><select data-cat aria-label="Category">' + catOptions() + '</select>' + V.select(type) +
      '<select data-sort aria-label="Sort"><option value="default">Gallery order</option><option value="az">A to Z</option><option value="za">Z to A</option></select><button class="btn sm" data-dlg title="Open the full gallery with a large preview">Open gallery</button></div>' +
      '<div class="vw-body" data-host tabindex="-1"></div><p class="vw-hint">Click a template to start. Use the arrow keys and Enter to choose, ☆ to save a favorite.</p>';
    const host = el.querySelector('[data-host]'), qEl = el.querySelector('[data-q]'), cEl = el.querySelector('[data-cat]'), sEl = el.querySelector('[data-sort]');
    qEl.value = ST.q; sEl.value = ST.sort;
    if (!Array.from(cEl.options).some((o) => o.value === ST.cat)) ST.cat = 'All';
    cEl.value = ST.cat;
    const create = (t) => { try { if (t.blank) { const a = K.apps[k]; if (a && a.create) a.create(); else if (K.tpl.blank) K.tpl.blank(k); return; } ST.scroll = 0; K.tpl.create(k, t); UI.toast('Created “' + t.name + '”', { ms: 2200 }); } catch (e) { console.error(e); UI.toast('Could not create it: ' + e.message, { error: true }); } };
    const preview = (t) => {
      const body = document.createElement('div'); body.className = 'vw-pop';
      body.innerHTML = '<p class="gx-muted">' + esc(t.desc || '') + '</p><div class="vw-th vw-th-big" style="aspect-ratio:auto;min-height:320px;display:block"></div>';
      const th = body.querySelector('.vw-th'), p = pictureOf(k, t);
      gx.dlg(t.name, body, [{ label: 'Cancel' }, { label: isFav(k, t.name) ? '★ Favorite' : '☆ Add to favorites', run: () => { toggleFav(k, t.name); refreshCats(); draw(); } }, { label: 'Use this template', primary: true, run: () => create(t) }], { wide: true });
      picture(th, p.w, p.h, p.html); th.style.display = 'block'; const f = () => { th.style.height = Math.round(th.clientWidth * p.h / p.w) + 'px'; }; f(); setTimeout(f, 50);
    };
    const o = { id: (t) => (t.blank ? 'blank' : list.indexOf(t)), title: (t) => t.name, sub: (t) => t.desc || '', meta: (t) => t.cat, group: (t) => t.cat, open: create,
      thumb: (t, th) => { if (t.blank) { th.innerHTML = '<span class="vw-blank">+</span>'; return; } const p = pictureOf(k, t); picture(th, p.w, p.h, p.html); },
      preview: (t) => { if (!t.blank) preview(t); },
      decorate: (t, node) => {
        if (t.blank) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'vw-fav' + (isFav(k, t.name) ? ' on' : '');
        const set = () => { const on = isFav(k, t.name); b.textContent = on ? '★' : '☆'; b.classList.toggle('on', on); b.title = on ? 'Remove from favorites' : 'Add to favorites'; b.setAttribute('aria-label', b.title + ': ' + t.name); };
        set(); b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); const on = toggleFav(k, t.name); set(); refreshCats(); UI.toast(on ? 'Added to favorites' : 'Removed from favorites', { ms: 1200 }); if (ST.cat === FAV) draw(); });
        node.appendChild(b);
      },
      cols: [['Category', (t) => t.cat], ['Description', (t) => t.desc || '']] };
    const refreshCats = () => { const v = cEl.value; cEl.innerHTML = catOptions(); cEl.value = Array.from(cEl.options).some((x) => x.value === v) ? v : 'All'; ST.cat = cEl.value; };
    const rowsNow = () => {
      const s = ST.q.trim().toLowerCase();
      let base = list;
      if (ST.cat === FAV) base = favs(k).map((n) => list.find((t) => t.name === n)).filter(Boolean);
      else if (ST.cat === REC) base = recents(k).map((n) => list.find((t) => t.name === n)).filter(Boolean);
      else if (ST.cat !== 'All') base = list.filter((t) => t.cat === ST.cat);
      let rows = base.filter((t) => !s || (t.name + ' ' + (t.desc || '') + ' ' + t.cat).toLowerCase().includes(s));
      if (ST.sort === 'az') rows = rows.slice().sort((a, b) => a.name.localeCompare(b.name)); else if (ST.sort === 'za') rows = rows.slice().sort((a, b) => b.name.localeCompare(a.name));
      return rows;
    };
    const draw = () => {
      const rows = rowsNow();
      el.querySelector('[data-n]').textContent = rows.length === list.length ? list.length + ' templates' : rows.length + ' of ' + list.length;
      const items = (ST.cat === 'All' && !ST.q.trim() ? [BLANK] : []).concat(rows);
      V.render(host, items, o, type);
      if (!rows.length) host.innerHTML = '<div class="vw-empty">' + (ST.cat === FAV ? 'No favorites yet. Click ☆ on any template to keep it here.' : 'No template matches. Clear the search or choose All.') + '</div>';
    };
    const setClosed = (c) => { closed = c; el.classList.toggle('closed', c); const t = el.querySelector('[data-tog]'); if (t) t.textContent = c ? 'Show templates' : 'Hide'; if (!opt.landing) gx.ls.set('tplhome.closed.' + k, c); };
    qEl.addEventListener('input', () => { ST.q = qEl.value; ST.scroll = 0; draw(); host.scrollTop = 0; });
    qEl.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'Enter') { const f = host.querySelector('.vw-it'); if (f) { e.preventDefault(); if (e.key === 'Enter' && host.querySelectorAll('.vw-it').length <= 2) f.click(); else f.focus(); } } });
    cEl.addEventListener('change', () => { ST.cat = cEl.value; ST.scroll = 0; draw(); host.scrollTop = 0; });
    sEl.addEventListener('change', () => { ST.sort = sEl.value; gx.ls.set('tplhome.sort.' + k, ST.sort); draw(); });
    el.querySelector('[data-vw-type]').addEventListener('change', (e) => { type = e.target.value; gx.ls.set('tplhome.view.' + k, type); draw(); });
    el.querySelector('[data-dlg]').onclick = () => K.tpl.gallery(k);
    el.querySelector('[data-rand]').onclick = () => { const rows = rowsNow(); const pool = rows.length ? rows : list; preview(pool[Math.floor(Math.random() * pool.length)]); };
    const tog = el.querySelector('[data-tog]'); if (tog) tog.onclick = () => setClosed(!closed);
    host.addEventListener('scroll', () => { ST.scroll = host.scrollTop; }, { passive: true });
    keyNav(host);
    setClosed(closed); draw();
    /* put the scroll position back once the element is in the page */
    if (ST.scroll) { const back = () => { if (el.isConnected) host.scrollTop = ST.scroll; }; requestAnimationFrame(back); setTimeout(back, 60); }
    return el;
  };
  V.templateHome = home;

  /* ---------- the View button: any app with a collection ---------- */
  const CORE_COL = { docs: 'docs', sheets: 'sheets', slides: 'decks', calendar: 'events', tasks: 'tasks', notes: 'notes', projects: 'projects', contacts: 'contacts', bookmarks: 'bookmarks', files: 'files' };
  const SKIP = new Set(['id', 'created', 'updated', 'pinned', 'folderId', 'sample', 'tags', 'deleted', 'archived', 'html', 'body', 'slides', 'cells', 'fmt', 'data', 'content', 'prevStatus']);
  const defOf = (k) => (K.rec && K.rec.defs && K.rec.defs[k]) || null;
  const collection = (k) => {
    const d = defOf(k);
    if (d && K.types[d.col]) return { col: d.col, def: d, items: () => { try { return d.api.items(); } catch (e) { return K.db.all(d.col); } } };
    const col = CORE_COL[k]; if (col && K.types[col]) return { col, items: () => K.db.all(col).filter((x) => !x.archived && !(col === 'sheets' && K.book.isTab(x))) };
    return null;
  };
  const describe = (c, items) => {
    const t = K.types[c.col], d = c.def, fields = d && d.fields ? d.fields.filter((f) => !f.calc) : null;
    const keysOf = () => (fields ? fields.map((f) => f.k) : Array.from(items.reduce((s, it) => { Object.keys(it).forEach((k) => { if (!SKIP.has(k) && k[0] !== '_') s.add(k); }); return s; }, new Set())));
    const keys = keysOf(), strs = keys.filter((k) => items.some((it) => typeof it[k] === 'string' && it[k]));
    const dateKey = (d && d.date) || keys.find((k) => items.length && items.filter((it) => /^\d{4}-\d{2}-\d{2}/.test(String(it[k] || ''))).length >= Math.max(1, items.length / 2));
    const catKey = (fields && (fields.find((f) => Array.isArray(f.options) || Array.isArray(f.choices)) || {}).k) || strs.find((k) => k !== dateKey && k !== 'title' && k !== 'name' && new Set(items.map((it) => it[k]).filter(Boolean)).size > 1 && new Set(items.map((it) => it[k]).filter(Boolean)).size <= 12 && items.filter((it) => String(it[k] || '').length <= 24).length === items.length - items.filter((it) => !it[k]).length);
    const tk = (fields && fields[0] && fields[0].k) || (items.some((it) => 'title' in it) ? 'title' : 'name');
    const subKeys = strs.filter((k) => k !== tk && k !== catKey && k !== dateKey && items.some((it) => String(it[k] || '').length < 90)).slice(0, 2);
    const val = (it, k) => { const v = it[k]; return Array.isArray(v) ? v.join(', ') : v == null ? '' : typeof v === 'object' ? '' : String(v); };
    const label = (k) => { const f = fields && fields.find((x) => x.k === k); return (f && f.label) || String(k).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (x) => x.toUpperCase()); };
    const colKeys = [catKey, dateKey].concat(subKeys).filter(Boolean).slice(0, 4);
    return {
      id: (it) => it.id, title: (it) => { try { return t.title(it) || 'Untitled'; } catch (e) { return 'Untitled'; } },
      sub: (it) => subKeys.map((k) => val(it, k)).filter(Boolean).join(' · '),
      meta: (it) => [catKey && val(it, catKey), dateKey && val(it, dateKey).slice(0, 10)].filter(Boolean).join(' · ') || ago(it.updated),
      group: (it) => (catKey && val(it, catKey)) || 'Other', date: (it) => (dateKey && val(it, dateKey)) || '',
      href: (it) => t.href(it.id), cols: colKeys.map((k) => [label(k), (it) => (/^\d{4}-\d{2}-\d{2}/.test(val(it, k)) ? val(it, k).slice(0, 10) : val(it, k))]).concat([['Edited', (it) => ago(it.updated)]])
    };
  };
  const modeOf = (k) => gx.ls.get('view.' + k, 'native');
  const unhide = (view) => view.querySelectorAll('[data-vwhid]').forEach((c) => { c.style.display = c.dataset.vwhid === ' ' ? '' : c.dataset.vwhid; c.removeAttribute('data-vwhid'); });
  const apply = (k, view) => {
    view.querySelectorAll('.vw-host').forEach((h) => h.remove()); unhide(view);
    const mode = modeOf(k), c = collection(k); if (!c || mode === 'native' || !R[mode]) return;
    const items = c.items(), root = view.querySelector('.ra') || view, host = document.createElement('div'); host.className = 'vw-host';
    Array.from(root.children).forEach((ch) => { if (ch.matches && (ch.matches('.ra-bar,.ra-sum') || ch.querySelector('[data-plus]'))) return; ch.setAttribute('data-vwhid', ch.style.display || ' '); ch.style.display = 'none'; });
    const bar = root.querySelector('.ra-sum') || root.querySelector('.ra-bar');
    if (bar && bar.parentNode === root) root.insertBefore(host, bar.nextSibling); else root.insertBefore(host, root.firstChild);
    V.render(host, items, describe(c, items), mode);
  };
  const sync = (k, view, r) => {
    document.querySelectorAll('[data-vwbtn]').forEach((b) => b.remove());
    const c = collection(k); if (!c || (r && r.id && !defOf(k))) return;
    if (r && r.id) return;
    const bar = document.querySelector('.tb-actions'); if (!bar) return;
    const b = U.h('<button class="icon-btn" data-vwbtn title="View as: list, cards, gallery, thumbnails, carousel, board, timeline…">' + K.icon('eye') + '</button>');
    b.onclick = (e) => V.menu(e.currentTarget, modeOf(k), (m) => { gx.ls.set('view.' + k, m); const v = document.getElementById('view'); if (v) apply(k, v); UI.toast(m === 'native' ? 'Original view' : (TYPES.find((x) => x[0] === m) || [0, m])[1] + ' view', { ms: 1200 }); }, true);
    const nw = bar.querySelector('.tb-new'); if (nw) bar.insertBefore(b, nw); else bar.appendChild(b);
    apply(k, view);
  };

  /* Only the real page gets the gallery and the View button. Landing pages draw a scaled, inert copy of an app as a
     preview; a gallery inside that copy could be seen but not clicked or scrolled, so it is left out there. */
  const isMain = (view) => !!view && view.id === 'view' && view.isConnected;
  Object.keys(K.apps).forEach((k) => {
    const app = K.apps[k], r0 = app.render; if (typeof r0 !== 'function') return;
    const tpl = k === 'docs' || k === 'sheets' || k === 'slides';
    app.render = function (view, r) {
      const out = r0.apply(this, arguments);
      const after = () => {
        try {
          if (!isMain(view)) return;
          if (tpl && !(r && r.id) && !view.querySelector('.vw-home')) { const h = home(k); if (h) view.insertBefore(h, view.firstChild); }
          sync(k, view, r);
        } catch (e) { warn(k, e); }
      };
      after();
      if (out && typeof out.then === 'function') out.then(after, () => {}); else setTimeout(() => { if (isMain(view) && tpl && !(r && r.id) && !view.querySelector('.vw-home')) after(); }, 300);
      return out;
    };
  });

  /* Landing pages of Docs, Sheets and Slides: a live gallery you can click and scroll, above the preview. */
  if (K.apps.landing && typeof K.apps.landing.render === 'function') {
    const lr = K.apps.landing.render;
    K.apps.landing.render = function (view, r) {
      const out = lr.apply(this, arguments);
      try {
        const k = r && r.id;
        if ((k === 'docs' || k === 'sheets' || k === 'slides') && isMain(view)) {
          const ld = view.querySelector('.ld'), h = ld && home(k, { landing: true });
          if (h) { const at = ld.querySelector('.ld-cols') || ld.querySelector('.lg'); if (at) ld.insertBefore(h, at); else ld.appendChild(h); }
        }
      } catch (e) { warn('landing gallery', e); }
      return out;
    };
  }

  /* palette commands: choose a view for the current app */
  gx.cmd({ title: 'View as…', icon: 'eye', group: 'General', run: () => { const k = (S.route || {}).app; if (!collection(k)) return UI.toast('This page has no collection to show in other views'); const b = document.querySelector('[data-vwbtn]'); if (b) b.click(); } });
  V.collection = collection; V.apply = apply; V.describe = describe;
})();

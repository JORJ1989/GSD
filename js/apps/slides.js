/* Slides: presentation decks with layouts, themes, speaker notes, presenter mode and standalone HTML export. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc;

  K.type('decks', { label: 'Presentation', icon: 'slides', app: 'slides', title: (d) => d.title, text: (d) => (d.slides || []).map((s) => [s.title, s.body, s.body2, s.notes].join(' ')).join(' ') });

  const LAYOUTS = [{ value: 'title', label: 'Title' }, { value: 'content', label: 'Title and content' }, { value: 'two', label: 'Two columns' }, { value: 'section', label: 'Section header' }, { value: 'blank', label: 'Blank / statement' }, { value: 'quote', label: 'Quote' }];
  const TRANSITIONS = [{ value: 'none', label: 'None' }, { value: 'fade', label: 'Fade' }, { value: 'slide', label: 'Slide in' }, { value: 'zoom', label: 'Zoom' }];
  const BGS = [{ value: '', label: 'Theme default' }, { value: '#ffffff', label: 'White' }, { value: '#111318', label: 'Black' }, { value: '#14213d', label: 'Navy' }, { value: '#f4ecd8', label: 'Sand' }, { value: '#e8f0ff', label: 'Ice blue' }, { value: '#eaf6ee', label: 'Mint' }];
  const darkBg = (c) => { const m = /^#(..)(..)(..)$/.exec(c || ''); if (!m) return false; const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16)); return (r * 299 + g * 587 + b * 114) / 1000 < 128; };
  const wordsOf = (sl) => ((sl.body || '') + ' ' + (sl.body2 || '')).replace(/!\[[^\]]*\]\([^)]*\)/g, '').match(/\S+/g) || [];
  const THEMES = [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'accent', label: 'Accent' }, { value: 'paper', label: 'Paper' }];
  const newSlide = (layout = 'content') => ({ id: U.uid(), layout, title: layout === 'blank' ? '' : layout === 'quote' ? 'Who said it' : 'Slide title', body: layout === 'content' ? '- First point\n- Second point\n- Third point' : layout === 'two' ? '- Left column' : layout === 'quote' ? 'A short, memorable quote.' : '', body2: layout === 'two' ? '- Right column' : '', notes: '' });

  const create = () => {
    const d = K.db.create('decks', { title: 'Untitled presentation', theme: K.pref('slidesTheme'), accent: K.pref('slidesAccent') || '#2f5bea', slides: [{ id: U.uid(), layout: 'title', title: 'Presentation title', body: 'Subtitle or presenter', body2: '', notes: '' }, newSlide(K.pref('slidesLayout'))] }, { label: 'New presentation' });
    location.hash = '#/slides/' + d.id;
    return d;
  };

  const md = (s) => K.md.toHtml(s || '');
  K.renderSlide = (sl, deck, i, n) => {
    const cls = 'slide l-' + sl.layout + ' t-' + (deck.theme || 'light');
    const style = '--sacc:' + esc(deck.accent || '#2f5bea') + (sl.bg ? ';background:' + esc(sl.bg) + ';color:' + (darkBg(sl.bg) ? '#f5f6f8' : '#16181d') : '');
    let inner = '';
    if (sl.layout === 'title' || sl.layout === 'section') inner = '<h1>' + esc(sl.title) + '</h1><div class="sb">' + md(sl.body) + '</div>';
    else if (sl.layout === 'two') inner = '<h2>' + esc(sl.title) + '</h2><div class="cols"><div class="sb">' + md(sl.body) + '</div><div class="sb">' + md(sl.body2) + '</div></div>';
    else if (sl.layout === 'quote') inner = '<div class="sb sq">' + md(sl.body) + '</div>' + (sl.title ? '<div class="sq-by">— ' + esc(sl.title) + '</div>' : '');
    else if (sl.layout === 'blank') inner = (sl.title ? '<h2>' + esc(sl.title) + '</h2>' : '') + '<div class="sb">' + md(sl.body) + '</div>';
    else inner = '<h2>' + esc(sl.title) + '</h2><div class="sb">' + md(sl.body) + '</div>';
    return '<div class="' + cls + '" style="' + style + '">' + inner + (n && i > 0 && K.pref('slidesShowNumbers') ? '<div class="snum">' + (i + 1) + ' / ' + n + '</div>' : '') + '</div>';
  };

  const current = {};

  /* Build a deck from Markdown: '# ' = deck title, '## ' starts a slide, '> ' lines become notes */
  const fromOutline = (mdText, fallbackTitle) => {
    const lines = String(mdText).replace(/\r/g, '').split('\n');
    let title = fallbackTitle || 'Imported presentation';
    const slides = [];
    let cur = null;
    lines.forEach((l) => {
      const h1 = /^#\s+(.+)/.exec(l), h2 = /^##\s+(?:\d+\.\s*)?(.+)/.exec(l);
      if (h1 && !h2) { title = h1[1].trim(); return; }
      if (h2) { cur = { id: U.uid(), layout: 'content', title: h2[1].trim(), body: '', body2: '', notes: '' }; slides.push(cur); return; }
      if (/^---+\s*$/.test(l)) return;
      if (!cur) return;
      const nt = /^>\s?(?:Notes:\s*)?(.*)/.exec(l);
      if (nt) cur.notes += (cur.notes ? '\n' : '') + nt[1];
      else cur.body += (cur.body ? '\n' : '') + l;
    });
    slides.forEach((x) => { x.body = x.body.trim(); if (!x.body) x.layout = 'section'; });
    if (!slides.length) slides.push({ id: U.uid(), layout: 'title', title, body: '', body2: '', notes: '' });
    else slides.unshift({ id: U.uid(), layout: 'title', title, body: '', body2: '', notes: '' });
    return K.db.create('decks', { title, theme: K.pref('slidesTheme'), accent: K.pref('slidesAccent') || '#2f5bea', slides }, { label: 'Import outline' });
  };
  const importOutline = async () => {
    const [f] = await U.pickFiles('.md,.markdown,.txt,text/markdown,text/plain');
    if (!f) return;
    const d = fromOutline(await U.readFile(f), f.name.replace(/\.[^.]+$/, ''));
    location.hash = '#/slides/' + d.id;
    UI.toast('Imported ' + d.slides.length + ' slides');
  };

  function present(deck, start = 0) {
    let order = deck.slides.map((x, j) => j).filter((j) => !deck.slides[j].hidden);
    if (!order.length) order = deck.slides.map((x, j) => j);
    let i = Math.max(0, order.findIndex((j) => j >= start)), notes = K.pref('slidesStartNotes'), typed = '';
    const t0 = Date.now();
    const el = U.h('<div class="present" tabindex="0"><div class="pprog"><i></i></div><div class="pslide"></div><div class="pblack" hidden></div><div class="pnotes" hidden></div><div class="pgrid" hidden></div><div class="plaser" hidden></div><div class="pctl"><span data-t title="Elapsed">0:00</span><span data-n></span><button data-prev title="Previous">' + K.icon('left') + '</button><button data-next title="Next">' + K.icon('right') + '</button><button data-notes title="Notes (N)">N</button><button data-grid title="Overview (G)">G</button><button data-laser title="Laser pointer (L)">L</button><button data-exit title="Exit (Esc)">' + K.icon('close') + '</button></div></div>');
    document.body.appendChild(el);
    const box = el.querySelector('.pslide');
    const fit = () => { const s = Math.min(innerWidth / 960, innerHeight / 540); box.style.transform = 'scale(' + s + ')'; };
    const draw = () => {
      const sl = deck.slides[order[i]];
      box.innerHTML = K.renderSlide(sl, deck, order[i], deck.slides.length);
      const tr = deck.transition || 'none';
      if (tr !== 'none' && !K.pref('reduceMotion') && box.firstChild) box.firstChild.classList.add('tr-' + tr);
      el.querySelector('[data-n]').textContent = (i + 1) + ' / ' + order.length;
      el.querySelector('.pprog i').style.width = ((i + 1) / order.length * 100) + '%';
      const pn = el.querySelector('.pnotes');
      pn.hidden = !notes;
      const nx = order[i + 1] !== undefined ? deck.slides[order[i + 1]] : null;
      pn.innerHTML = (sl.notes ? esc(sl.notes).replace(/\n/g, '<br>') : '<span style="opacity:.5">No notes</span>') + '<div class="pnext"><span>' + (nx ? 'Next: ' + esc(nx.title || 'Slide ' + (i + 2)) : 'Last slide') + '</span>' + (nx ? '<div class="pnext-in">' + K.renderSlide(nx, deck, order[i + 1], 0) + '</div>' : '') + '</div>';
    };
    const go = (d) => { i = U.clamp(i + d, 0, order.length - 1); draw(); };
    const tick = setInterval(() => {
      const s2 = Math.floor((Date.now() - t0) / 1000), tEl = el.querySelector('[data-t]');
      const target = (+deck.minutes || 0) * 60;
      if (target) { const left = target - s2, a = Math.abs(left); tEl.textContent = (left < 0 ? '+' : '') + Math.floor(a / 60) + ':' + U.pad(a % 60) + (left < 0 ? ' over' : ' left'); tEl.classList.toggle('over', left < 0); tEl.classList.toggle('soon', left >= 0 && left < 60); }
      else tEl.textContent = Math.floor(s2 / 60) + ':' + U.pad(s2 % 60);
    }, 1000);
    const grid = el.querySelector('.pgrid'), laser = el.querySelector('.plaser');
    const toggleGrid = () => { grid.hidden = !grid.hidden; if (!grid.hidden) grid.innerHTML = order.map((j, k) => '<button class="pg-t' + (k === i ? ' on' : '') + '" data-gi="' + k + '"><div class="pg-in">' + K.renderSlide(deck.slides[j], deck, j, 0) + '</div><span>' + (k + 1) + '. ' + esc(deck.slides[j].title || '') + '</span></button>').join(''); };
    const toggleLaser = () => { laser.hidden = !laser.hidden; el.classList.toggle('laser-on', !laser.hidden); };
    el.addEventListener('mousemove', (e) => { if (!laser.hidden) { laser.style.left = e.clientX + 'px'; laser.style.top = e.clientY + 'px'; } });
    const exit = () => { clearInterval(tick); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); el.remove(); removeEventListener('resize', fit); document.removeEventListener('keydown', key, true); };
    const key = (e) => {
      const k = e.key;
      if (/^[0-9]$/.test(k)) { typed += k; e.preventDefault(); e.stopPropagation(); return; }
      if (k === 'Enter' && typed) { i = U.clamp(+typed - 1, 0, order.length - 1); typed = ''; draw(); e.preventDefault(); e.stopPropagation(); return; }
      typed = '';
      if (k === 'g' || k === 'G') { toggleGrid(); e.preventDefault(); e.stopPropagation(); return; }
      if (k === 'l' || k === 'L') { toggleLaser(); e.preventDefault(); e.stopPropagation(); return; }
      if (k === 'Escape' && !grid.hidden) { grid.hidden = true; e.preventDefault(); e.stopPropagation(); return; }
      if (k === 'b' || k === 'B' || k === '.') { const bk = el.querySelector('.pblack'); bk.hidden = !bk.hidden; e.preventDefault(); e.stopPropagation(); return; }
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); go(1); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); go(-1); }
      else if (k === 'Home') { i = 0; draw(); } else if (k === 'End') { i = order.length - 1; draw(); }
      else if (k === 'n' || k === 'N') { notes = !notes; draw(); }
      else if (k === 'Escape') { e.preventDefault(); exit(); }
      else return;
      e.stopPropagation();
    };
    document.addEventListener('keydown', key, true);
    el.addEventListener('click', (e) => {
      const gi = e.target.closest('[data-gi]');
      if (gi) { i = +gi.dataset.gi; grid.hidden = true; return draw(); }
      if (!grid.hidden) return;
      if (e.target.closest('[data-grid]')) return toggleGrid();
      if (e.target.closest('[data-laser]')) return toggleLaser();
      if (e.target.closest('[data-prev]')) return go(-1);
      if (e.target.closest('[data-next]')) return go(1);
      if (e.target.closest('[data-notes]')) { notes = !notes; return draw(); }
      if (e.target.closest('[data-exit]')) return exit();
      if (!e.target.closest('.pnotes')) go(1);
    });
    let tx = null;
    el.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
    el.addEventListener('touchend', (e) => { if (tx === null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 40) { go(dx < 0 ? 1 : -1); e.preventDefault(); } tx = null; });
    let mt;
    el.addEventListener('mousemove', () => { el.classList.add('cursor'); clearTimeout(mt); mt = setTimeout(() => el.classList.remove('cursor'), 1500); });
    addEventListener('resize', fit);
    fit(); draw(); el.focus();
    if (el.requestFullscreen && K.pref('slidesFullscreen')) el.requestFullscreen().catch(() => {});
    document.addEventListener('fullscreenchange', function fc() { if (!document.fullscreenElement && document.body.contains(el)) { /* stay in overlay; user may exit with Esc */ } if (!document.body.contains(el)) document.removeEventListener('fullscreenchange', fc); });
  }

  const SLIDE_CSS = () => {
    // Collect slide rules from the loaded stylesheet so exports match the app exactly.
    let css = '';
    for (const sh of Array.from(document.styleSheets)) {
      let rules; try { rules = sh.cssRules; } catch (e) { continue; }
      for (const r of Array.from(rules || [])) if (r.selectorText && /(^|[\s,])\.slide\b/.test(r.selectorText)) css += r.cssText + '\n';
    }
    return css;
  };
  const exportHtml = (deck) => {
    const slides = deck.slides.filter((s) => !s.hidden).map((s, i) => '<section class="wrap" data-notes="' + esc(s.notes || '') + '">' + K.renderSlide(s, deck, i, deck.slides.length) + '</section>').join('');
    const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(deck.title) + '</title><style>*{box-sizing:border-box}html,body{margin:0;height:100%;background:#000;overflow:hidden}:root{--font:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif}.wrap{position:fixed;inset:0;display:none;align-items:center;justify-content:center}.wrap.on{display:flex}.slide{position:relative;width:960px;height:540px;flex:none;transform-origin:center}' + SLIDE_CSS() + '#n{position:fixed;right:14px;bottom:10px;color:#888;font:13px sans-serif}</style></head><body>' + slides + '<div id="n"></div><script>var s=document.querySelectorAll(".wrap"),i=0;function f(){var k=Math.min(innerWidth/960,innerHeight/540);s.forEach(function(w){w.firstChild.style.transform="scale("+k+")"})}function d(){s.forEach(function(w,j){w.classList.toggle("on",j===i)});document.getElementById("n").textContent=(i+1)+" / "+s.length}document.addEventListener("keydown",function(e){if(["ArrowRight","ArrowDown","PageDown"," ","Enter"].indexOf(e.key)>=0)i=Math.min(s.length-1,i+1);else if(["ArrowLeft","ArrowUp","PageUp","Backspace"].indexOf(e.key)>=0)i=Math.max(0,i-1);else if(e.key==="Home")i=0;else if(e.key==="End")i=s.length-1;else return;e.preventDefault();d()});document.addEventListener("click",function(){i=Math.min(s.length-1,i+1);d()});addEventListener("resize",f);f();d();<\/script></body></html>';
    U.download(U.safeName(deck.title) + '.html', html, 'text/html');
  };
  const exportNotes = (deck) => {
    const t = deck.slides.map((s, i) => (i + 1) + '. ' + (s.title || '(untitled)') + (s.hidden ? ' [hidden]' : '') + '\n' + (s.notes ? s.notes.split('\n').map((l) => '   ' + l).join('\n') : '   (no notes)')).join('\n\n');
    U.download(U.safeName(deck.title) + '-speaker-notes.txt', deck.title + ' · speaker notes\n\n' + t + '\n', 'text/plain');
  };
  const exportOutline = (deck) => {
    const t = deck.slides.map((s, i) => '## ' + (i + 1) + '. ' + (s.title || '(untitled)') + '\n\n' + [s.body, s.body2].filter(Boolean).join('\n\n') + (s.notes ? '\n\n> Notes: ' + s.notes.replace(/\n/g, '\n> ') : '')).join('\n\n---\n\n');
    U.download(U.safeName(deck.title) + '.md', '# ' + deck.title + '\n\n' + t + '\n', 'text/markdown');
  };

  function detail(det, d0, ctx) {
    const id = d0.id;
    const D = () => K.db.get('decks', id);
    let deck = U.clone(D());
    let idx = U.clamp(current[id] || 0, 0, deck.slides.length - 1);
    const el = U.h(`<div style="display:flex;flex-direction:column;flex:1;min-height:0">
      <div class="toolbar">
        <input class="title-inp" value="${esc(deck.title)}" aria-label="Title">
        <button class="btn" data-add title="Add slide (Alt+Enter adds ${esc(K.pref('slidesLayout'))})">${K.icon('plus')}Slide</button>
        <button class="btn primary" data-present title="Present (F5)">${K.icon('play')}Present</button>
        <button class="icon-btn" data-more title="More">${K.icon('more')}</button>
      </div>
      <div class="deck"><div class="deck-thumbs"></div><div class="deck-stage"><div class="stage-box"><div class="stage-frame"></div></div></div><div class="deck-insp"></div></div>
    </div>`);
    det.appendChild(el);
    det.appendChild(UI.linksPanel('decks', id));
    const thumbs = el.querySelector('.deck-thumbs'), frame = el.querySelector('.stage-frame'), insp = el.querySelector('.deck-insp');
    const title = el.querySelector('.title-inp');
    title.addEventListener('input', U.debounce(() => { K.db.update('decks', id, { title: title.value }, { silent: true, coalesce: 'title', label: 'Rename' }); deck.title = title.value; ctx.refreshList(); }, 300));

    const save = (label, coalesce) => { K.db.update('decks', id, { slides: deck.slides, theme: deck.theme, accent: deck.accent, transition: deck.transition || 'none', minutes: deck.minutes || 0 }, { silent: true, label, coalesce }); };
    const scaleAll = () => {
      const fw = frame.clientWidth;
      const st = frame.querySelector('.slide');
      if (st) st.style.transform = 'scale(' + fw / 960 + ')';
      U.$$('.thumb-inner', thumbs).forEach((t) => { const s = t.querySelector('.slide'); if (s) s.style.transform = 'scale(' + t.clientWidth / 960 + ')'; });
    };
    const drawThumbs = () => {
      thumbs.innerHTML = deck.slides.map((s, i) => '<div class="thumb' + (i === idx ? ' on' : '') + (s.hidden ? ' hid' : '') + '" data-i="' + i + '" draggable="true" title="Slide ' + (i + 1) + '"><span class="tn">' + (i + 1) + '</span><div class="thumb-inner">' + K.renderSlide(s, deck, i, 0) + '</div></div>').join('');
      scaleAll();
    };
    const drawStage = () => { frame.innerHTML = K.renderSlide(deck.slides[idx], deck, idx, deck.slides.length); scaleAll(); };
    const drawThumb = (i) => { const t = thumbs.querySelector('[data-i="' + i + '"] .thumb-inner'); if (t) { t.innerHTML = K.renderSlide(deck.slides[i], deck, i, 0); scaleAll(); } };
    const slideWarn = (sl) => { const w = wordsOf(sl).length, bl = ((sl.body || '') + '\n' + (sl.body2 || '')).split('\n').filter((l) => /^\s*[-*+]\s/.test(l)).length; const tips = []; if (w > 70) tips.push(w + ' words: consider moving detail to the notes'); if (bl > 7) tips.push(bl + ' bullets: aim for 6 or fewer'); if ((sl.title || '').length > 60) tips.push('Long title: keep it under 60 characters'); return tips.length ? '<div class="slide-warn">' + tips.map(esc).join('<br>') + '</div>' : ''; };
    const drawInsp = () => {
      const s = deck.slides[idx];
      insp.innerHTML = `
        <div class="btn-row"><button class="icon-btn" data-mv="-1" title="Move up">${K.icon('up')}</button><button class="icon-btn" data-mv="1" title="Move down">${K.icon('down')}</button><button class="icon-btn" data-dup title="Duplicate slide">${K.icon('copy')}</button><button class="icon-btn" data-del title="Delete slide">${K.icon('trash')}</button><span class="muted sm" style="margin-left:auto;align-self:center">Slide ${idx + 1} of ${deck.slides.length}</span></div>
        ${UI.fieldHtml({ name: 'layout', label: 'Layout', type: 'select', options: LAYOUTS, value: s.layout, full: true })}
        ${UI.fieldHtml({ name: 'title', label: s.layout === 'quote' ? 'Attribution' : 'Title', value: s.title, full: true })}
        <label class="field full"><span>${s.layout === 'two' ? 'Left column' : s.layout === 'title' || s.layout === 'section' ? 'Subtitle' : 'Body'} <em class="muted" style="font-weight:400">Markdown: - bullets, **bold**, ![](image)</em></span><textarea class="inp" name="body" rows="7">${esc(s.body)}</textarea></label>
        ${s.layout === 'two' ? '<label class="field full"><span>Right column</span><textarea class="inp" name="body2" rows="6">' + esc(s.body2) + '</textarea></label>' : ''}
        <div class="btn-row"><button class="btn sm" data-img>${K.icon('image')}Insert image</button></div>
        <div data-warn>${slideWarn(s)}</div>
        ${UI.fieldHtml({ name: 'bg', label: 'Slide background', type: 'select', options: BGS, value: s.bg || '', full: true })}
        <label class="check full" style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="hidden"${s.hidden ? ' checked' : ''}> Hide this slide when presenting</label>
        <label class="field full"><span>Speaker notes</span><textarea class="inp" name="notes" rows="4">${esc(s.notes)}</textarea></label>
        <hr style="border:0;border-top:1px solid var(--line);width:100%">
        ${UI.fieldHtml({ name: 'theme', label: 'Deck theme', type: 'select', options: THEMES, value: deck.theme, full: true })}
        ${UI.fieldHtml({ name: 'accent', label: 'Accent', type: 'color', value: deck.accent, full: true })}
        ${UI.fieldHtml({ name: 'transition', label: 'Transition', type: 'select', options: TRANSITIONS, value: deck.transition || 'none', full: true })}
        ${UI.fieldHtml({ name: 'minutes', label: 'Talk length in minutes (0 = count up)', type: 'number', value: deck.minutes || 0, full: true })}
        <div class="muted sm">About ${Math.max(1, Math.round(deck.slides.reduce((a, x) => a + (x.hidden ? 0 : wordsOf(x).length + (x.notes || '').split(/\s+/).length), 0) / 130))} min of material${deck.minutes ? ' for a ' + deck.minutes + ' min slot' : ''}</div>`;
      UI.bindSwatches(insp);
      let lastFocus = null;
      insp.addEventListener('focusin', (e) => { if (e.target.name === 'body' || e.target.name === 'body2') lastFocus = e.target; });
      insp.querySelector('[data-img]').onclick = async () => {
        const [f] = await U.pickFiles('image/*');
        if (!f) return;
        if (f.size > 3 * 1048576) return UI.toast('Image larger than 3 MB', { error: true });
        const url = await U.readFile(f, 'dataurl');
        const ta = lastFocus || insp.querySelector('[name=body]');
        const pos = ta.selectionStart ?? ta.value.length;
        ta.value = ta.value.slice(0, pos) + '\n![' + f.name.replace(/[[\]]/g, '') + '](' + url + ')\n' + ta.value.slice(pos);
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      };
    };
    insp.addEventListener('input', (e) => {
      const n = e.target.name;
      if (!['title', 'body', 'body2', 'notes'].includes(n)) return;
      deck.slides[idx][n] = e.target.value;
      if (n !== 'notes') { drawStage(); drawThumb(idx); const wb = insp.querySelector('[data-warn]'); if (wb) wb.innerHTML = slideWarn(deck.slides[idx]); }
      save('Edit slide', 'slide-' + deck.slides[idx].id + n);
    });
    insp.addEventListener('change', (e) => {
      const n = e.target.name;
      if (n === 'layout') { deck.slides[idx].layout = e.target.value; save('Change layout'); drawAll(); }
      if (n === 'theme' || n === 'accent') { deck[n] = e.target.value; save('Deck theme'); drawThumbs(); drawStage(); }
      if (n === 'bg') { if (e.target.value) deck.slides[idx].bg = e.target.value; else delete deck.slides[idx].bg; save('Slide background'); drawStage(); drawThumb(idx); }
      if (n === 'hidden') { deck.slides[idx].hidden = e.target.checked; save(e.target.checked ? 'Hide slide' : 'Show slide'); drawThumbs(); }
      if (n === 'transition') { deck.transition = e.target.value; save('Transition'); }
      if (n === 'minutes') { deck.minutes = Math.max(0, +e.target.value || 0); save('Talk length'); }
    });
    insp.addEventListener('click', (e) => {
      const mv = e.target.closest('[data-mv]');
      if (mv) { const j = idx + +mv.dataset.mv; if (j < 0 || j >= deck.slides.length) return; const [s] = deck.slides.splice(idx, 1); deck.slides.splice(j, 0, s); idx = j; save('Move slide'); drawAll(); }
      if (e.target.closest('[data-dup]')) { const c = U.clone(deck.slides[idx]); c.id = U.uid(); deck.slides.splice(idx + 1, 0, c); idx++; save('Duplicate slide'); drawAll(); }
      if (e.target.closest('[data-del]')) {
        if (deck.slides.length === 1) return UI.toast('A presentation needs at least one slide');
        deck.slides.splice(idx, 1); idx = Math.min(idx, deck.slides.length - 1); save('Delete slide'); drawAll();
        UI.toast('Slide deleted', { action: { label: 'Undo', run: () => K.shell.undo() } });
      }
    });
    const drawAll = () => { current[id] = idx; drawThumbs(); drawStage(); drawInsp(); };
    thumbs.addEventListener('click', (e) => { const t = e.target.closest('[data-i]'); if (t) { idx = +t.dataset.i; drawAll(); } });
    // drag reorder of thumbnails
    let dragFrom = null;
    thumbs.addEventListener('dragstart', (e) => { const t = e.target.closest('[data-i]'); if (t) { dragFrom = +t.dataset.i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(dragFrom)); } });
    thumbs.addEventListener('dragover', (e) => { if (dragFrom !== null) e.preventDefault(); });
    thumbs.addEventListener('drop', (e) => {
      e.preventDefault();
      const t = e.target.closest('[data-i]');
      if (dragFrom === null || !t) return;
      const to = +t.dataset.i;
      if (to !== dragFrom) { const [s] = deck.slides.splice(dragFrom, 1); deck.slides.splice(to, 0, s); idx = to; save('Move slide'); drawAll(); }
      dragFrom = null;
    });
    el.addEventListener('keydown', (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '') || e.ctrlKey || e.metaKey) return;
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); const j = idx + (e.key === 'ArrowUp' ? -1 : 1); if (j < 0 || j >= deck.slides.length) return; const [sl] = deck.slides.splice(idx, 1); deck.slides.splice(j, 0, sl); idx = j; save('Move slide'); drawAll(); }
      else if (!e.altKey && (e.key === 'PageDown' || e.key === 'PageUp')) { e.preventDefault(); idx = U.clamp(idx + (e.key === 'PageDown' ? 1 : -1), 0, deck.slides.length - 1); drawAll(); }
    });
    el.addEventListener('keydown', (e) => { if (e.altKey && e.key === 'Enter') { e.preventDefault(); addSlide(K.pref('slidesLayout')); } });
    const addSlide = (layout) => { deck.slides.splice(idx + 1, 0, newSlide(layout)); idx++; save('Add slide'); drawAll(); };
    el.querySelector('[data-add]').onclick = (e) => UI.menu(e.currentTarget, LAYOUTS.map((l) => ({ label: l.label, icon: 'slides', run: () => addSlide(l.value) })));
    el.querySelector('[data-present]').onclick = () => present(D(), idx);
    el.querySelector('[data-more]').onclick = (e) => UI.menu(e.currentTarget, UI.itemMenu('decks', D(), [
      '-',
      { label: 'Present from start', icon: 'play', run: () => present(D(), 0) },
      { label: 'Export as PowerPoint (.pptx)', icon: 'download', run: () => K.exp.deckPptx(D()) },
      { label: 'Export as PDF', icon: 'download', run: () => K.exp.deckPdf(D()) },
      { label: 'Export standalone HTML', icon: 'download', run: () => exportHtml(D()) },
      { label: 'Export outline (Markdown)', icon: 'download', run: () => exportOutline(D()) },
      { label: 'Export speaker notes (.txt)', icon: 'download', run: () => exportNotes(D()) },
      { label: 'Find and replace in all slides…', icon: 'search', run: async () => {
        const v = await UI.form({ title: 'Find and replace', ok: 'Replace all', fields: [{ name: 'f', label: 'Find', value: '' }, { name: 'r', label: 'Replace with', value: '' }, { name: 'mc', label: 'Match case', type: 'checkbox', value: false }, { name: 'nt', label: 'Include speaker notes', type: 'checkbox', value: true }], validate: (o) => o.f ? '' : 'Enter text to find' });
        if (!v) return;
        const rx = new RegExp(v.f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), v.mc ? 'g' : 'gi'); let n = 0;
        deck.slides.forEach((sl) => ['title', 'body', 'body2'].concat(v.nt ? ['notes'] : []).forEach((k) => { if (sl[k]) sl[k] = sl[k].replace(rx, () => { n++; return v.r; }); }));
        if (!n) return UI.toast('No matches for "' + v.f + '"');
        save('Replace in slides'); drawAll(); UI.toast('Replaced ' + n + ' match' + (n === 1 ? '' : 'es'));
      } },
      { label: 'Insert agenda slide from titles', icon: 'list', run: () => { const l = K.slidesTools.agenda(deck); if (!l) return UI.toast('Add titles to your slides first'); deck.slides.splice(Math.min(1, deck.slides.length), 0, l); idx = Math.min(1, deck.slides.length - 1); save('Add agenda'); drawAll(); } },
      { label: 'Delete empty slides', icon: 'trash', run: () => { const n = K.slidesTools.emptyIds(deck).length; if (!n) return UI.toast('No empty slides'); deck.slides = deck.slides.filter((x) => !K.slidesTools.emptyIds(deck).includes(x.id)); if (!deck.slides.length) deck.slides.push(newSlide('title')); idx = Math.min(idx, deck.slides.length - 1); save('Delete empty slides'); drawAll(); UI.toast('Deleted ' + n + ' empty slide' + (n === 1 ? '' : 's'), { action: { label: 'Undo', run: () => K.shell.undo() } }); } },
      { label: 'Apply this slide’s background to all', icon: 'palette', run: () => { const bg = deck.slides[idx].bg || ''; deck.slides.forEach((x) => { if (bg) x.bg = bg; else delete x.bg; }); save('Background for all slides'); drawAll(); UI.toast('Background applied to ' + deck.slides.length + ' slides'); } },
      { label: 'Estimate talk time from notes', icon: 'clock', run: () => { const t = K.slidesTools.talkMinutes(deck); UI.toast(t.words ? 'About ' + t.minutes + ' min of speaker notes (' + t.words + ' words at 130 words a minute)' : 'No speaker notes to time yet'); } },
      { label: 'Set talk length from notes', icon: 'clock', run: () => { const t = K.slidesTools.talkMinutes(deck); if (!t.words) return UI.toast('No speaker notes to time yet'); deck.minutes = t.minutes; save('Talk length'); drawInsp(); UI.toast('Talk length set to ' + t.minutes + ' min'); } },
      { label: 'Check the deck for problems', icon: 'check', run: () => { const r = K.slidesTools.audit(deck); UI.modal({ title: 'Deck check', body: r.length ? '<ul>' + r.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<p>No problems found.</p>' }); } },
      { label: 'Show all hidden slides', icon: 'eye', run: () => { const n = deck.slides.filter((x) => x.hidden).length; if (!n) return UI.toast('No hidden slides'); deck.slides.forEach((x) => delete x.hidden); save('Show slides'); drawAll(); UI.toast(n + ' slide' + (n === 1 ? '' : 's') + ' shown'); } }
    ]));
    const ro = window.ResizeObserver ? new ResizeObserver(scaleAll) : null;
    if (ro) { ro.observe(frame); ro.observe(thumbs); }
    drawAll();
    K.apps.slides._presentCurrent = () => present(D(), idx);
    return () => { if (ro) ro.disconnect(); K.apps.slides._presentCurrent = null; };
  }

  K.slidesTools = {
    emptyIds: (deck) => deck.slides.filter((x) => !(x.title || '').trim() && !(x.body || '').trim() && !(x.body2 || '').trim() && !(x.notes || '').trim() && x.layout !== 'blank' || (x.layout === 'blank' && !(x.title || '').trim() && !(x.body || '').trim())).map((x) => x.id),
    agenda: (deck) => { const titles = deck.slides.filter((x) => !x.hidden && x.layout !== 'title' && (x.title || '').trim() && !/^agenda$/i.test(x.title.trim())).map((x) => x.title.trim()); if (!titles.length) return null; return { id: U.uid(), layout: 'content', title: 'Agenda', body: titles.slice(0, 8).map((t) => '- ' + t).join('\n'), body2: '', notes: '' }; },
    talkMinutes: (deck) => { const words = deck.slides.reduce((a, x) => a + ((x.notes || '').match(/\S+/g) || []).length, 0); return { words, minutes: words ? Math.max(1, Math.round(words / 130)) : 0 }; },
    audit: (deck) => { const out = []; deck.slides.forEach((x, i) => { const n = i + 1; if (!(x.title || '').trim() && x.layout !== 'blank') out.push('Slide ' + n + ' has no title'); if (((x.body || '').match(/\S+/g) || []).length > 90) out.push('Slide ' + n + ' has more than 90 words — consider splitting it'); if (/^(slide title|first point|click to add)/i.test((x.title || '').trim())) out.push('Slide ' + n + ' still has placeholder text'); }); const nn = deck.slides.filter((x) => !(x.notes || '').trim()).length; if (nn === deck.slides.length && deck.slides.length > 3) out.push('No slide has speaker notes'); if (deck.slides.every((x) => x.hidden)) out.push('Every slide is hidden'); return out; }
  };
  K.register({
    key: 'slides', title: 'Slides', noun: 'Presentation', icon: 'slides', create,
    render(view, r) {
      let cleanup;
      /* decks from imports, old backups or other code may have no slides; give them one title slide instead of failing */
      K.db.all('decks').forEach((d) => { if (!Array.isArray(d.slides) || !d.slides.length) d.slides = [{ id: U.uid(), layout: 'title', title: d.title || '', body: '', body2: '', notes: '' }]; });
      UI.listDetail(view, {
        app: 'slides', col: 'decks', id: r.id, empty: 'No presentations',
        items: () => K.db.all('decks').sort((a, b) => b.updated - a.updated),
        listTools: (box) => { const b = U.h('<button class="icon-btn" title="Import Markdown outline">' + K.icon('upload') + '</button>'); b.onclick = importOutline; box.appendChild(b); },
        row: (d) => '<div class="lr-t">' + (d.pinned ? K.icon('pin') : '') + esc(d.title || 'Untitled') + '</div><div class="lr-s">' + d.slides.length + ' slides' + (d.minutes ? ' · ' + d.minutes + ' min talk' : '') + ' · ' + U.ago(d.updated) + ' ' + UI.tagsHtml(d.tags) + '</div>',
        detail: (det, d, ctx) => { cleanup = detail(det, d, ctx); }
      });
      return () => cleanup && cleanup();
    },
    docTitle: (id) => { const x = K.db.get('decks', id); return x ? x.title || 'Untitled' : ''; },
    commands: [
      { title: 'Import Markdown outline as presentation', icon: 'upload', run: importOutline },
      { title: 'Export speaker notes (.txt)', icon: 'download', when: () => K.shell.route.app === 'slides' && K.db.get('decks', K.shell.route.id), run: () => exportNotes(K.db.get('decks', K.shell.route.id)) },
      { title: 'Export presentation as PowerPoint (.pptx)', icon: 'download', when: () => K.shell.route.app === 'slides' && K.db.get('decks', K.shell.route.id), run: () => K.exp.deckPptx(K.db.get('decks', K.shell.route.id)) },
      { title: 'Export presentation as PDF', icon: 'download', when: () => K.shell.route.app === 'slides' && K.db.get('decks', K.shell.route.id), run: () => K.exp.deckPdf(K.db.get('decks', K.shell.route.id)) }
    ],
    onKey(e) { if (e.key === 'F5' && K.apps.slides._presentCurrent) { e.preventDefault(); K.apps.slides._presentCurrent(); } }
  });
  K.apps.slides.fromOutline = fromOutline;
  K.apps.slides.present = present;
})();

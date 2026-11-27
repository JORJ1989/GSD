/* Global search: every item type, with type filters and highlighted snippets. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc;
  const st = { type: '', sort: 'rel', when: '', sel: -1 };
  const recent = () => K.db.settings.recentSearches || [];
  const remember = (q) => { if (!q || q.length < 2) return; const r = [q].concat(recent().filter((x) => x !== q)).slice(0, 8); K.db.setSetting('recentSearches', r); };

  K.register({
    key: 'search', title: 'Search', icon: 'search', manualRefresh: true,
    render(view, r) {
      const q0 = r.q.get('q') || '';
      const el = U.h(`<div class="page" style="max-width:900px">
        <div class="page-head"><input class="inp" data-q type="search" placeholder="Search all documents, sheets, notes, tasks, events, contacts…" value="${esc(q0)}" style="height:40px;font-size:16px"></div>
        <div class="sr-tools"><div class="tagbar" style="padding:0" data-types></div><span class="grow"></span>
          <select class="inp sm" data-when style="width:auto" aria-label="Modified"><option value="">Any time</option><option value="1">Today</option><option value="7">Past week</option><option value="30">Past month</option><option value="365">Past year</option></select>
          <select class="inp sm" data-sort style="width:auto" aria-label="Sort"><option value="rel">Best match</option><option value="new">Newest</option><option value="az">Title A–Z</option></select></div>
        <div data-res></div>
      </div>`);
      view.appendChild(el);
      const qi = el.querySelector('[data-q]'), res = el.querySelector('[data-res]'), types = el.querySelector('[data-types]');
      document.getElementById('global-search').value = q0;
      const run = () => {
        const q = qi.value.trim();
        st.sel = -1;
        if (!q) { types.innerHTML = ''; res.innerHTML = '<div class="empty">' + K.icon('search', 'xl') + '<p>Type to search across every app. Use #tag to filter by tag.</p>' + (recent().length ? '<div class="lp-sub">Recent searches</div><div class="tagbar" style="justify-content:center">' + recent().map((x) => '<button data-rq="' + esc(x) + '">' + esc(x) + '</button>').join('') + '<button data-rclear>Clear</button></div>' : '') + '</div>'; return; }
        // #tag terms filter by tag; the rest is matched as text
        const tagTerms = (q.match(/#[\w-]+/g) || []).map((t) => t.slice(1).toLowerCase());
        const textQ = q.replace(/#[\w-]+/g, ' ').trim();
        let all;
        if (textQ) all = UI.searchAll(textQ, K.pref('searchLimit'));
        else all = Object.keys(K.types).flatMap((col) => K.db.all(col).map((it) => ({ col, id: it.id, item: it, score: it.updated / 1e14, title: K.types[col].title(it), text: K.types[col].text ? K.types[col].text(it) : '' })));
        if (tagTerms.length) all = all.filter((x) => tagTerms.every((t) => (x.item.tags || []).includes(t)));
        if (st.when) { const lim = Date.now() - (+st.when) * 86400000; all = all.filter((x) => (x.item.updated || 0) >= lim); }
        if (st.sort === 'new') all.sort((a, b) => (b.item.updated || 0) - (a.item.updated || 0));
        else if (st.sort === 'az') all.sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
        all = all.slice(0, K.pref('searchLimit'));
        const counts = {};
        all.forEach((x) => (counts[x.col] = (counts[x.col] || 0) + 1));
        types.innerHTML = '<button data-t="" class="' + (!st.type ? 'on' : '') + '">All ' + all.length + '</button>' + Object.keys(counts).map((c) => '<button data-t="' + c + '" class="' + (st.type === c ? 'on' : '') + '">' + esc(K.types[c].label) + ' ' + counts[c] + '</button>').join('');
        const list = st.type ? all.filter((x) => x.col === st.type) : all;
        if (!list.length) { res.innerHTML = '<div class="empty"><p>No results for “' + esc(q) + '”</p></div>'; return; }
        const groups = {};
        list.forEach((x) => (groups[x.col] = groups[x.col] || []).push(x));
        res.innerHTML = Object.keys(groups).map((c) => '<div class="sr-group"><h3>' + K.icon(K.types[c].icon) + esc(K.types[c].label) + 's</h3>' + groups[c].slice(0, st.type ? 500 : 8).map((x) => {
          const t = K.types[c];
          const text = (x.text || '').replace(/<[^>]+>/g, ' ');
          return '<a class="sr" href="' + t.href(x.id) + '"><b>' + U.snippet(t.title(x.item) || 'Untitled', textQ, 200) + '</b>' + (text ? '<small>' + U.snippet(text, textQ, 160) + '</small>' : '') + ' ' + UI.tagsHtml(x.item.tags) + '</a>';
        }).join('') + (groups[c].length > 8 && !st.type ? '<button class="link-btn sm" data-t="' + c + '" style="margin-top:6px">Show all ' + groups[c].length + '</button>' : '') + '</div>').join('');
      };
      el.querySelector('[data-when]').value = st.when;
      el.querySelector('[data-sort]').value = st.sort;
      el.querySelector('[data-when]').onchange = (e) => { st.when = e.target.value; run(); };
      el.querySelector('[data-sort]').onchange = (e) => { st.sort = e.target.value; run(); };
      const mark = () => { const rows = U.$$('a.sr', res); rows.forEach((a, i) => a.classList.toggle('on', i === st.sel)); if (rows[st.sel]) rows[st.sel].scrollIntoView({ block: 'nearest' }); return rows; };
      qi.addEventListener('keydown', (e) => {
        const rows = U.$$('a.sr', res);
        if (e.key === 'ArrowDown') { e.preventDefault(); st.sel = Math.min(rows.length - 1, st.sel + 1); mark(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); st.sel = Math.max(0, st.sel - 1); mark(); }
        else if (e.key === 'Enter') { remember(qi.value.trim()); if (rows[st.sel]) { e.preventDefault(); location.hash = rows[st.sel].getAttribute('href'); } }
      });
      res.addEventListener('click', (e) => {
        if (e.target.closest('a.sr')) remember(qi.value.trim());
        const rq = e.target.closest('[data-rq]'); if (rq) { qi.value = rq.dataset.rq; run(); }
        if (e.target.closest('[data-rclear]')) { K.db.setSetting('recentSearches', []); run(); }
      });
      qi.addEventListener('input', U.debounce(() => { history.replaceState(null, '', '#/search?q=' + encodeURIComponent(qi.value.trim())); document.getElementById('global-search').value = qi.value; run(); }, 150));
      el.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) { st.type = b.dataset.t; run(); } });
      run();
      setTimeout(() => { qi.focus(); qi.setSelectionRange(qi.value.length, qi.value.length); }, 10);
    }
  });
})();

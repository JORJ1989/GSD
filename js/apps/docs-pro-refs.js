/* GSD Docs Pro: References and typography.
   Citations and a source manager with APA 7, MLA 9, Chicago (author-date and notes), Harvard, IEEE and Vancouver,
   a bibliography that rebuilds itself, BibTeX, RIS and CSL-JSON import and export, and the Citations app as a source;
   a table of authorities with marked citations; master documents with subdocuments; OpenType features (ligatures,
   number forms, stylistic sets, kerning, spacing); and fonts embedded in the document. */
(function () {
  'use strict';
  const DP = K.dp, U = K.util, UI = K.ui, esc = U.esc;
  const RF = (DP.refs = {});
  const ed = () => DP.ed();

  DP.css('dp-refs-css', `
.doc-editor .dp-cite { color: inherit; border-radius: 2px; cursor: pointer; } .doc-editor .dp-cite:hover { background: rgba(47,91,234,.08); }
.doc-editor .dp-bib, .doc-editor .dp-toa { margin: 12px 0; } .doc-editor .dp-bib p.dp-bib-e { padding-left: 2.2em; text-indent: -2.2em; margin: 0 0 6px; }
.doc-editor .dp-bib.num p.dp-bib-e { padding-left: 2.8em; text-indent: -2.8em; }
.doc-editor .dp-toa p.dp-toa-e { display: flex; gap: 6px; margin: 0 0 4px; } .doc-editor .dp-toa p.dp-toa-e > span:first-child { flex: 0 1 auto; } .doc-editor .dp-toa p.dp-toa-e > i { flex: 1; border-bottom: 1px dotted #777; margin-bottom: .35em; }
.doc-editor .dp-ta { background: color-mix(in srgb, #8e24aa 10%, transparent); } @media print { .doc-editor .dp-ta, .doc-editor .dp-cite:hover { background: none; } }
.doc-editor .dp-subdoc { border: 1px solid #c9d0e0; border-radius: 6px; margin: 10px 0; position: relative; }
.doc-editor .dp-subdoc > .sd-bar { display: flex; gap: 6px; align-items: center; padding: 3px 8px; background: #f4f6fb; border-bottom: 1px solid #e1e6f0; font-size: 12px; user-select: none; }
.doc-editor .dp-subdoc > .sd-body { padding: 4px 8px; } .doc-editor .dp-subdoc.collapsed > .sd-body { display: none; }
@media print { .doc-editor .dp-subdoc { border: 0; } .doc-editor .dp-subdoc > .sd-bar { display: none; } .doc-editor .dp-subdoc > .sd-body { padding: 0; } }
.dp-src-list { max-height: 300px; overflow: auto; border: 1px solid var(--line,#ddd); border-radius: 6px; } .dp-src-list > div { padding: 4px 8px; border-bottom: 1px solid var(--line,#eee); cursor: pointer; font-size: 12.5px; } .dp-src-list > div.on { background: color-mix(in srgb, #2f5bea 12%, transparent); }
`);

  /* ======================================================================
     SOURCES
     ====================================================================== */
  RF.TYPES = { book: 'Book', chapter: 'Book section', article: 'Journal article', magazine: 'Magazine or newspaper article', web: 'Web page', report: 'Report', thesis: 'Thesis', conference: 'Conference paper', film: 'Film or video', interview: 'Interview', case: 'Court case', statute: 'Statute', misc: 'Other' };
  RF.list = () => DP.meta('sources', []) || [];
  RF.master = () => DP.get('sources', []) || [];
  RF.saveList = (l) => DP.patch({ sources: l }, 'Sources');
  RF.saveMaster = (l) => DP.set('sources', l);
  RF.get = (id) => RF.list().find((s) => s.id === id) || RF.master().find((s) => s.id === id);
  RF.add = (src, toMaster) => { src.id = src.id || DP.uid('src'); src.tag = src.tag || RF.autoTag(src); const l = RF.list().filter((s) => s.id !== src.id); l.push(src); RF.saveList(l); if (toMaster !== false) { const m = RF.master().filter((s) => s.id !== src.id); m.push(src); RF.saveMaster(m); } return src; };
  RF.autoTag = (s) => { const a = RF.authors(s)[0]; return ((a && (a.last || a.org)) || 'Src').replace(/[^\p{L}\p{N}]/gu, '').slice(0, 12) + (s.year || '') + Math.random().toString(36).slice(2, 4); };
  /* authors: "Last, First; Last, First" or "First Last and First Last"; a name with no comma and several words in {braces} or an entry ending with * is an organisation */
  RF.authors = (s, key) => {
    const v = s[key || 'authors']; if (!v) return [];
    if (Array.isArray(v)) return v.map((a) => (typeof a === 'string' ? RF.parseName(a) : a));
    const parts = String(v).includes(';') ? String(v).split(';') : String(v).split(/\s+and\s+|\s*&\s*/);
    return parts.map((p) => RF.parseName(p)).filter((a) => a.last || a.org);
  };
  RF.parseName = (p) => { p = String(p).trim(); if (!p) return {}; if (/^\{.*\}$|\*$/.test(p)) return { org: p.replace(/^\{|\}$|\*$/g, '').trim() }; if (p.includes(',')) { const [l, f] = p.split(','); return { last: l.trim(), first: (f || '').trim() }; } const w = p.split(/\s+/); if (w.length === 1) return { last: w[0], first: '' }; const particles = /^(van|von|de|der|den|da|di|du|la|le|del|dos|ten|ter|bin|al)$/i; let k = w.length - 1; while (k > 1 && particles.test(w[k - 1])) k--; return { first: w.slice(0, k).join(' '), last: w.slice(k).join(' ') }; };
  const ini = (first, dots = true, space = true) => String(first || '').split(/[\s-]+/).filter(Boolean).map((n) => n[0].toUpperCase() + (dots ? '.' : '')).join(space ? ' ' : '');
  const it = (t) => (t ? '<i>' + esc(t) + '</i>' : '');
  const e = (t) => esc(t || '');
  const endDot = (s) => (s && !/[.?!]$/.test(s.replace(/<[^>]+>/g, '')) ? s + '.' : s);
  const pagesEn = (p) => String(p || '').replace(/\s*-+\s*/g, '–');
  const doiUrl = (s) => (s.doi ? 'https://doi.org/' + String(s.doi).replace(/^https?:\/\/(dx\.)?doi\.org\//, '') : s.url || '');
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const titleCase = (t) => String(t || '').replace(/\b([a-z])([a-z]*)/g, (m, a, b, off) => (off > 0 && /^(a|an|the|and|but|or|for|nor|on|at|to|from|by|of|in|with|as)$/.test(a + b) ? m : a.toUpperCase() + b));

  /* ======================================================================
     STYLES
     ====================================================================== */
  const nameLF = (a) => (a.org ? a.org : a.last + (a.first ? ', ' + a.first : ''));
  const nameFL = (a) => (a.org ? a.org : (a.first ? a.first + ' ' : '') + a.last);
  const join = (list, sep, last) => (list.length <= 1 ? list.join('') : list.length === 2 ? list[0] + last + list[1] : list.slice(0, -1).join(sep) + sep.trim() + last + list[list.length - 1]);
  RF.STYLES = {
    apa: {
      name: 'APA 7th', kind: 'author-date', bibTitle: 'References',
      authorsBib: (as) => { const f = as.map((a) => (a.org ? a.org : a.last + (a.first ? ', ' + ini(a.first) : ''))); if (f.length > 20) return f.slice(0, 19).join(', ') + ', … ' + f[f.length - 1]; return f.length === 1 ? f[0] : f.slice(0, -1).join(', ') + ', & ' + f[f.length - 1]; },
      inText: (as, year, page) => { const n = as.map((a) => a.org || a.last); const who = n.length === 0 ? '' : n.length === 1 ? n[0] : n.length === 2 ? n[0] + ' & ' + n[1] : n[0] + ' et al.'; return [who, year || 'n.d.'].filter(Boolean).join(', ') + (page ? ', ' + (/[-–,]/.test(page) ? 'pp. ' : 'p. ') + pagesEn(page) : ''); },
      wrap: (parts) => '(' + parts.join('; ') + ')',
      entry: (s, as, year) => {
        const au = this_.apa.authorsBib(as); const date = s.type === 'web' || s.type === 'magazine' ? '(' + (year || 'n.d.') + (s.month ? ', ' + (MONTHS[+s.month - 1] || s.month) + (s.day ? ' ' + s.day : '') : '') + ').' : '(' + (year || 'n.d.') + ').';
        const link = doiUrl(s); const head = (au ? endDot(e(au)) + ' ' : '') + date + ' ';
        switch (s.type) {
          case 'article': case 'magazine': return head + endDot(e(s.title)) + ' ' + it(s.container) + (s.volume ? ', ' + it(s.volume) : '') + (s.issue ? '(' + e(s.issue) + ')' : '') + (s.pages ? ', ' + e(pagesEn(s.pages)) : '') + '.' + (link ? ' ' + e(link) : '');
          case 'chapter': { const ed2 = RF.authors(s, 'editors'); return head + endDot(e(s.title)) + ' In ' + (ed2.length ? e(ed2.map((a) => (a.org ? a.org : ini(a.first) + ' ' + a.last)).join(', ')) + ' (Ed' + (ed2.length > 1 ? 's' : '') + '.), ' : '') + it(s.container) + (s.pages ? ' (pp. ' + e(pagesEn(s.pages)) + ')' : '') + '. ' + endDot(e(s.publisher)) + (link ? ' ' + e(link) : ''); }
          case 'web': return head + it(s.title) + '. ' + (s.container ? endDot(e(s.container)) + ' ' : '') + e(s.url || link);
          case 'report': case 'thesis': return head + it(s.title) + (s.number ? ' (' + e(s.number) + ')' : '') + (s.type === 'thesis' ? ' [' + e(s.genre || 'Doctoral dissertation') + (s.publisher ? ', ' + e(s.publisher) : '') + ']' : '') + '. ' + (s.type !== 'thesis' && s.publisher ? endDot(e(s.publisher)) + ' ' : '') + e(link);
          default: return head + it(s.title) + (s.edition && s.edition !== '1' ? ' (' + e(ordinalEd(s.edition)) + ' ed.)' : '') + '. ' + (s.publisher ? endDot(e(s.publisher)) : '') + (link ? ' ' + e(link) : '');
        }
      },
    },
    mla: {
      name: 'MLA 9th', kind: 'author-page', bibTitle: 'Works Cited',
      authorsBib: (as) => (as.length === 0 ? '' : as.length === 1 ? nameLF(as[0]) : as.length === 2 ? nameLF(as[0]) + ', and ' + nameFL(as[1]) : nameLF(as[0]) + ', et al'),
      inText: (as, year, page) => { const n = as.map((a) => a.org || a.last); const who = n.length === 0 ? '' : n.length === 1 ? n[0] : n.length === 2 ? n[0] + ' and ' + n[1] : n[0] + ' et al.'; return [who, page ? pagesEn(page) : ''].filter(Boolean).join(' '); },
      wrap: (parts) => '(' + parts.join('; ') + ')',
      entry: (s, as, year) => {
        const au = this_.mla.authorsBib(as); const head = au ? endDot(e(au)) + ' ' : '';
        switch (s.type) {
          case 'article': case 'magazine': return head + '“' + endDot(e(titleCase(s.title))) + '” ' + it(s.container) + (s.volume ? ', vol. ' + e(s.volume) : '') + (s.issue ? ', no. ' + e(s.issue) : '') + (year ? ', ' + e(year) : '') + (s.pages ? ', pp. ' + e(pagesEn(s.pages)) : '') + '.' + (s.doi ? ' https://doi.org/' + e(s.doi) + '.' : '');
          case 'chapter': return head + '“' + endDot(e(titleCase(s.title))) + '” ' + it(s.container) + (RF.authors(s, 'editors').length ? ', edited by ' + e(join(RF.authors(s, 'editors').map(nameFL), ', ', ' and ')) : '') + ', ' + e(s.publisher) + ', ' + e(year) + (s.pages ? ', pp. ' + e(pagesEn(s.pages)) : '') + '.';
          case 'web': return head + '“' + endDot(e(titleCase(s.title))) + '” ' + (s.container ? it(s.container) + ', ' : '') + (year ? e((s.day ? s.day + ' ' : '') + (s.month ? (MONTHS[+s.month - 1] || s.month).slice(0, 3) + '. ' : '') + year) + ', ' : '') + e(String(s.url || '').replace(/^https?:\/\//, '')) + '.' + (s.accessed ? ' Accessed ' + e(s.accessed) + '.' : '');
          default: return head + it(titleCase(s.title)) + '. ' + (s.edition && s.edition !== '1' ? e(ordinalEd(s.edition)) + ' ed., ' : '') + (s.publisher ? e(s.publisher) + ', ' : '') + e(year || '') + '.';
        }
      },
    },
    chicago: {
      name: 'Chicago 17th (author-date)', kind: 'author-date', bibTitle: 'References',
      authorsBib: (as) => (as.length === 0 ? '' : as.length === 1 ? nameLF(as[0]) : as.length > 10 ? as.slice(0, 7).map((a, i) => (i ? nameFL(a) : nameLF(a))).join(', ') + ', et al' : join(as.map((a, i) => (i ? nameFL(a) : nameLF(a))), ', ', ', and ')),
      inText: (as, year, page) => { const n = as.map((a) => a.org || a.last); const who = n.length === 0 ? '' : n.length === 1 ? n[0] : n.length === 2 ? n[0] + ' and ' + n[1] : n.length === 3 ? n[0] + ', ' + n[1] + ', and ' + n[2] : n[0] + ' et al.'; return [who, year || 'n.d.'].filter(Boolean).join(' ') + (page ? ', ' + pagesEn(page) : ''); },
      wrap: (parts) => '(' + parts.join('; ') + ')',
      entry: (s, as, year) => { const au = this_.chicago.authorsBib(as); const head = (au ? endDot(e(au)) + ' ' : '') + e(year || 'n.d.') + '. '; return head + chicagoBody(s); },
    },
    chicagoNotes: {
      name: 'Chicago 17th (notes and bibliography)', kind: 'note', bibTitle: 'Bibliography',
      authorsBib: (as) => RF.STYLES.chicago.authorsBib(as),
      note: (s, as, year, page, short) => { const n = as.map(nameFL); const who = n.length === 0 ? '' : n.length <= 3 ? join(n, ', ', n.length === 2 ? ' and ' : ', and ') : n[0] + ' et al.'; if (short) { const ln = as.length ? (as.length <= 3 ? join(as.map((a) => a.org || a.last), ', ', as.length === 2 ? ' and ' : ', and ') : (as[0].org || as[0].last) + ' et al.') : ''; const st = String(s.title || '').split(/[:.?]/)[0].split(/\s+/).slice(0, 4).join(' '); return [ln, /article|chapter|web|magazine/.test(s.type) ? '“' + e(st) + ',”' : it(st)].filter(Boolean).join(', ').replace(/,”$/, '”') + (page ? ', ' + e(pagesEn(page)) : '') + '.'; } if (/article|magazine/.test(s.type)) return (who ? e(who) + ', ' : '') + '“' + e(s.title) + ',” ' + it(s.container) + (s.volume ? ' ' + e(s.volume) : '') + (s.issue ? ', no. ' + e(s.issue) : '') + ' (' + e(year || 'n.d.') + ')' + (page ? ': ' + e(pagesEn(page)) : s.pages ? ': ' + e(pagesEn(s.pages)) : '') + '.'; if (s.type === 'web') return (who ? e(who) + ', ' : '') + '“' + e(s.title) + ',” ' + (s.container ? e(s.container) + ', ' : '') + e(s.url || '') + '.'; return (who ? e(who) + ', ' : '') + it(s.title) + ' (' + [s.place, s.publisher].filter(Boolean).map(e).join(': ') + (s.place || s.publisher ? ', ' : '') + e(year || 'n.d.') + ')' + (page ? ', ' + e(pagesEn(page)) : '') + '.'; },
      entry: (s, as, year) => { const au = RF.STYLES.chicago.authorsBib(as); const head = au ? endDot(e(au)) + ' ' : ''; if (/article|magazine/.test(s.type)) return head + '“' + endDot(e(s.title)) + '” ' + it(s.container) + (s.volume ? ' ' + e(s.volume) : '') + (s.issue ? ', no. ' + e(s.issue) : '') + ' (' + e(year || 'n.d.') + ')' + (s.pages ? ': ' + e(pagesEn(s.pages)) : '') + '.' + (s.doi ? ' https://doi.org/' + e(s.doi) + '.' : ''); if (s.type === 'web') return head + '“' + endDot(e(s.title)) + '” ' + (s.container ? endDot(e(s.container)) + ' ' : '') + endDot(e(s.url || '')); return head + it(s.title) + '. ' + [s.place, s.publisher].filter(Boolean).map(e).join(': ') + (s.place || s.publisher ? ', ' : '') + e(year || 'n.d.') + '.'; },
    },
    harvard: {
      name: 'Harvard', kind: 'author-date', bibTitle: 'Reference list',
      authorsBib: (as) => join(as.map((a) => (a.org ? a.org : a.last + (a.first ? ', ' + ini(a.first, true, false) : ''))), ', ', ' and '),
      inText: (as, year, page) => { const n = as.map((a) => a.org || a.last); const who = n.length === 0 ? '' : n.length === 1 ? n[0] : n.length <= 3 ? join(n, ', ', ' and ') : n[0] + ' et al.'; return [who, year || 'n.d.'].filter(Boolean).join(', ') + (page ? ', p. ' + pagesEn(page) : ''); },
      wrap: (parts) => '(' + parts.join('; ') + ')',
      entry: (s, as, year) => { const au = this_.harvard.authorsBib(as); const head = (au ? e(au) + ' ' : '') + '(' + e(year || 'n.d.') + ') '; if (/article|magazine/.test(s.type)) return head + '‘' + e(s.title) + '’, ' + it(s.container) + (s.volume ? ', ' + e(s.volume) : '') + (s.issue ? '(' + e(s.issue) + ')' : '') + (s.pages ? ', pp. ' + e(pagesEn(s.pages)) : '') + '.' + (s.doi ? ' doi:' + e(s.doi) + '.' : ''); if (s.type === 'web') return head + it(s.title) + '. ' + 'Available at: ' + e(s.url || '') + (s.accessed ? ' (Accessed: ' + e(s.accessed) + ')' : '') + '.'; return head + it(s.title) + '. ' + (s.edition && s.edition !== '1' ? e(ordinalEd(s.edition)) + ' edn. ' : '') + [s.place, s.publisher].filter(Boolean).map(e).join(': ') + '.'; },
    },
    ieee: {
      name: 'IEEE', kind: 'numeric', bibTitle: 'References', numFmt: (n) => '[' + n + ']',
      authorsBib: (as) => (as.length > 6 ? (as[0].org || ini(as[0].first) + ' ' + as[0].last) + ' et al.' : join(as.map((a) => (a.org ? a.org : ini(a.first) + ' ' + a.last)), ', ', as.length > 2 ? ', and ' : ' and ')),
      inText: (n, page) => n + (page ? ', p. ' + pagesEn(page) : ''), wrap: (parts) => '[' + parts.join('], [') + ']',
      entry: (s, as, year) => { const au = this_.ieee.authorsBib(as); const head = au ? e(au) + ', ' : ''; if (/article|magazine/.test(s.type)) return head + '“' + e(s.title) + ',” ' + it(s.container) + (s.volume ? ', vol. ' + e(s.volume) : '') + (s.issue ? ', no. ' + e(s.issue) : '') + (s.pages ? ', pp. ' + e(pagesEn(s.pages)) : '') + (year ? ', ' + e(year) : '') + '.' + (s.doi ? ' doi: ' + e(s.doi) + '.' : ''); if (s.type === 'conference') return head + '“' + e(s.title) + ',” in ' + it(s.container) + (s.place ? ', ' + e(s.place) : '') + (year ? ', ' + e(year) : '') + (s.pages ? ', pp. ' + e(pagesEn(s.pages)) : '') + '.'; if (s.type === 'web') return head + '“' + e(s.title) + '.” ' + (s.container ? e(s.container) + '. ' : '') + e(s.url || '') + (s.accessed ? ' (accessed ' + e(s.accessed) + ').' : ''); return head + it(s.title) + (s.edition && s.edition !== '1' ? ', ' + e(ordinalEd(s.edition)) + ' ed' : '') + '. ' + [s.place, s.publisher].filter(Boolean).map(e).join(': ') + (year ? ', ' + e(year) : '') + '.'; },
    },
    vancouver: {
      name: 'Vancouver', kind: 'numeric', bibTitle: 'References', numFmt: (n) => n + '.',
      authorsBib: (as) => (as.length > 6 ? as.slice(0, 6) : as).map((a) => (a.org ? a.org : a.last + ' ' + ini(a.first, false, false))).join(', ') + (as.length > 6 ? ', et al' : ''),
      inText: (n, page) => n + (page ? ' p' + pagesEn(page) : ''), wrap: (parts) => '(' + parts.join(', ') + ')',
      entry: (s, as, year) => { const au = this_.vancouver.authorsBib(as); const head = au ? e(au) + '. ' : ''; if (/article|magazine/.test(s.type)) return head + endDot(e(s.title)) + ' ' + e(s.container) + '. ' + e(year || '') + (s.volume ? ';' + e(s.volume) : '') + (s.issue ? '(' + e(s.issue) + ')' : '') + (s.pages ? ':' + e(pagesEn(s.pages)) : '') + '.'; if (s.type === 'web') return head + e(s.title) + ' [Internet]. ' + (s.container ? e(s.container) + '; ' : '') + e(year || '') + (s.accessed ? ' [cited ' + e(s.accessed) + ']' : '') + '. Available from: ' + e(s.url || ''); return head + endDot(e(s.title)) + ' ' + (s.edition && s.edition !== '1' ? e(ordinalEd(s.edition)) + ' ed. ' : '') + [s.place, s.publisher].filter(Boolean).map(e).join(': ') + '; ' + e(year || '') + '.'; },
    },
  };
  const this_ = RF.STYLES;
  function ordinalEd(n) { const v = parseInt(n, 10); if (isNaN(v)) return n; const s = ['th', 'st', 'nd', 'rd'], m = v % 100; return v + (s[(m - 20) % 10] || s[m] || s[0]); }
  function chicagoBody(s) { if (/article|magazine/.test(s.type)) return '“' + endDot(e(s.title)) + '” ' + it(s.container) + (s.volume ? ' ' + e(s.volume) : '') + (s.issue ? ' (' + e(s.issue) + ')' : '') + (s.pages ? ': ' + e(pagesEn(s.pages)) : '') + '.' + (s.doi ? ' https://doi.org/' + e(s.doi) + '.' : ''); if (s.type === 'chapter') return '“' + endDot(e(s.title)) + '” In ' + it(s.container) + (RF.authors(s, 'editors').length ? ', edited by ' + e(join(RF.authors(s, 'editors').map(nameFL), ', ', ' and ')) : '') + (s.pages ? ', ' + e(pagesEn(s.pages)) : '') + '. ' + [s.place, s.publisher].filter(Boolean).map(e).join(': ') + '.'; if (s.type === 'web') return '“' + endDot(e(s.title)) + '” ' + (s.container ? endDot(e(s.container)) + ' ' : '') + endDot(e(s.url || '')); return it(s.title) + '. ' + [s.place, s.publisher].filter(Boolean).map(e).join(': ') + '.'; }
  RF.style = () => RF.STYLES[DP.meta('citeStyle', 'apa')] || RF.STYLES.apa;

  /* year suffixes (2020a, 2020b) for the same author and year in author-date styles */
  RF.years = (sources) => {
    const groups = {}; sources.forEach((s) => { const k = RF.authors(s).map((a) => a.org || a.last).join('|').toLowerCase() + '#' + (s.year || ''); (groups[k] = groups[k] || []).push(s); });
    const y = {}; Object.values(groups).forEach((g) => { if (g.length < 2) { g.forEach((s) => { y[s.id] = s.year || ''; }); return; } g.slice().sort((a, b) => String(a.title).localeCompare(String(b.title))).forEach((s, i) => { y[s.id] = (s.year || 'n.d.') + (s.year ? '' : '-') + String.fromCharCode(97 + i); }); });
    return y;
  };
  /* ======================================================================
     CITATIONS AND BIBLIOGRAPHY
     ====================================================================== */
  RF.citeData = (el) => DP.jsonAttr(el, 'data-cite', { ids: [] });
  RF.citeMarkup = (d) => '<span class="dp-cite" contenteditable="false" data-cite="' + esc(JSON.stringify(d)) + '">(' + esc(d.ids.map((id) => (RF.get(id) || {}).tag || '?').join('; ')) + ')</span>';
  RF.update = () => {
    const e2 = ed(); if (!e2) return; const st = RF.style(); const key = DP.meta('citeStyle', 'apa');
    const cites = Array.from(e2.querySelectorAll('.dp-cite')).filter((c) => !c.closest('.dp-bib'));
    const used = []; cites.forEach((c) => RF.citeData(c).ids.forEach((id) => { if (!used.includes(id) && RF.get(id)) used.push(id); }));
    const sources = used.map(RF.get).filter(Boolean); const years = RF.years(sources);
    const num = {}; used.forEach((id, i) => { num[id] = i + 1; });
    const seen = {};
    cites.forEach((c) => {
      const d = RF.citeData(c); const parts = d.ids.map((id, k) => { const s = RF.get(id); if (!s) return '?' + id; const as = d.noAuthor ? [] : RF.authors(s); const page = k === d.ids.length - 1 ? d.page : (d.pages || {})[id]; if (st.kind === 'numeric') return st.inText(num[id], page); if (st.kind === 'note') { const first = !seen[id]; seen[id] = 1; return st.note(s, RF.authors(s), years[id] || s.year, page, !first); } return st.inText(as, d.noYear ? '' : years[id] || s.year, page); });
      let txt; if (st.kind === 'note') { c.innerHTML = parts.join('; '); return; }
      txt = d.ids.every((id) => !RF.get(id)) ? '(Source missing)' : st.wrap(parts.map((p) => p.replace(/<[^>]+>/g, '')));
      if (d.prefix) txt = txt.replace(/^([([])/, '$1' + d.prefix + ' '); if (d.suffix) txt = txt.replace(/([)\]])$/, ', ' + d.suffix + '$1');
      if (c.textContent !== txt) c.textContent = txt;
    });
    /* bibliographies */
    e2.querySelectorAll('.dp-bib').forEach((b) => {
      const o = DP.jsonAttr(b, 'data-bib', {}); const all = o.all ? RF.list() : sources;
      let list = all.slice(); const yy = RF.years(list);
      if (st.kind !== 'numeric') list.sort((a, b2) => { const ka = (RF.authors(a)[0] || {}); const kb = (RF.authors(b2)[0] || {}); return String(ka.last || ka.org || a.title).localeCompare(String(kb.last || kb.org || b2.title)) || String(yy[a.id]).localeCompare(String(yy[b2.id])); });
      else list.sort((a, b2) => (num[a.id] || 1e9) - (num[b2.id] || 1e9));
      b.classList.toggle('num', st.kind === 'numeric');
      const title = o.title || st.bibTitle;
      b.innerHTML = (o.noTitle ? '' : '<h2>' + esc(title) + '</h2>') + (list.length ? list.map((s, i) => '<p class="dp-bib-e" data-src="' + esc(s.id) + '">' + (st.kind === 'numeric' ? '<span style="display:inline-block;min-width:2.8em;text-indent:0">' + esc(st.numFmt(num[s.id] || i + 1)) + '</span>' : '') + st.entry(s, RF.authors(s), yy[s.id] || s.year) + '</p>').join('') : '<p class="dp-muted">There are no sources in the current document.</p>');
    });
    void key;
  };
  RF.insertCitation = async (preset) => {
    const list = RF.list();
    let d = preset;
    if (!d) {
      if (!list.length) { const s = await RF.editSource(); if (!s) return; d = { ids: [s.id] }; }
      else {
        const r = await DP.form('Insert citation', [{ name: 'id', label: 'Source', type: 'select', value: list[list.length - 1].id, options: list.map((s) => ({ value: s.id, label: RF.label(s) })).concat([{ value: '__new', label: '＋ Add new source…' }, { value: '__ph', label: '＋ Add new placeholder…' }]) }, { name: 'more', label: 'Also cite (optional)', type: 'select', value: '', options: [{ value: '', label: '(none)' }].concat(list.map((s) => ({ value: s.id, label: RF.label(s) }))) }, { name: 'page', label: 'Pages (optional)', type: 'text', value: '' }, { name: 'prefix', label: 'Prefix, e.g. “see” (optional)', type: 'text', value: '' }, { name: 'noAuthor', label: 'Suppress author', type: 'checkbox', value: false }, { name: 'noYear', label: 'Suppress year', type: 'checkbox', value: false }], 'Insert');
        if (!r) return;
        let id = r.id; if (id === '__new') { const s = await RF.editSource(); if (!s) return; id = s.id; } else if (id === '__ph') { const t = await UI.prompt('Placeholder name', 'Placeholder' + (list.length + 1)); if (!t) return; id = RF.add({ type: 'misc', tag: t, title: t, placeholder: true }, false).id; }
        d = { ids: [id].concat(r.more && r.more !== id ? [r.more] : []), page: r.page.trim(), prefix: r.prefix.trim(), noAuthor: r.noAuthor, noYear: r.noYear };
      }
    }
    const st = RF.style(); DP.restore();
    if (st.kind === 'note') { RF.footnote(RF.citeMarkup(d)); }
    else if (DP.obj && DP.obj.put) DP.obj.put(RF.citeMarkup(d) + '\u00a0'); else DP.insertHtml(RF.citeMarkup(d) + '&nbsp;');
    RF.update(); DP.fire();
  };
  /* a footnote in the document's existing footnote format */
  RF.footnote = (innerHtml) => {
    const e2 = ed(); let b = e2.querySelector('.docw-footnotes'); if (!b) { b = document.createElement('div'); b.className = 'docw-footnotes'; b.setAttribute('style', 'border-top:1px solid #999;margin-top:2em;padding-top:6px;font-size:.85em'); b.innerHTML = '<p style="font-weight:700;margin:0 0 4px">Notes</p>'; e2.appendChild(b); }
    const n = b.querySelectorAll('p.docw-note').length + 1;
    const ref = '<sup class="docw-ref" data-note="footnote' + n + '"><a href="#footnote-' + n + '">' + n + '</a></sup>';
    if (DP.obj && DP.obj.put) DP.obj.put(ref); else DP.insertHtml(ref);
    const p = document.createElement('p'); p.className = 'docw-note'; p.id = 'footnote-' + n; p.setAttribute('style', 'margin:0 0 3px'); p.innerHTML = '<sup>' + n + '</sup> ' + innerHtml; b.appendChild(p);
  };
  RF.label = (s) => { const a = RF.authors(s)[0]; return (s.placeholder ? '[placeholder] ' : '') + ((a && (a.last || a.org)) || '') + (s.year ? ' (' + s.year + ')' : '') + ' — ' + String(s.title || s.tag || '').slice(0, 60); };
  RF.insertBib = async (kind) => { const st = RF.style(); void st; const o = kind === 'all' ? { all: true } : kind === 'works' ? { title: 'Works Cited' } : kind === 'refs' ? { title: 'References' } : {}; DP.restore(); const html = '<div class="dp-bib" contenteditable="false" data-bib="' + esc(JSON.stringify(o)) + '"></div><p><br></p>'; if (DP.obj && DP.obj.put) DP.obj.put(html); else DP.insertHtml(html); RF.update(); DP.fire(); };
  RF.setStyle = async () => { const r = await DP.form('Citation style', [{ name: 's', label: 'Style', type: 'select', value: DP.meta('citeStyle', 'apa'), options: Object.keys(RF.STYLES).map((k) => ({ value: k, label: RF.STYLES[k].name })) }], 'Apply'); if (!r) return; DP.patch({ citeStyle: r.s }, 'Citation style'); RF.update(); DP.fire(); UI.toast('Citations now use ' + RF.STYLES[r.s].name + (RF.STYLES[r.s].kind === 'note' ? '. New citations become footnotes.' : '')); };
  RF.toText = () => { const e2 = ed(); const n = e2.querySelectorAll('.dp-cite,.dp-bib').length; if (!n) return UI.toast('No citations to convert'); e2.querySelectorAll('.dp-bib').forEach((b) => { b.removeAttribute('contenteditable'); b.classList.remove('dp-bib'); b.removeAttribute('data-bib'); }); e2.querySelectorAll('.dp-cite').forEach((c) => c.replaceWith(...Array.from(c.childNodes))); DP.fire(); UI.toast('Citations and bibliography are now plain text'); };

  /* ---------- source editor ---------- */
  RF.FIELDS = (t) => {
    const f = [['authors', 'Authors (Last, First; Last, First — wrap an organisation in { })'], ['title', 'Title'], ['year', 'Year']];
    if (/article|magazine/.test(t)) f.push(['container', t === 'article' ? 'Journal name' : 'Periodical title'], ['volume', 'Volume'], ['issue', 'Issue'], ['pages', 'Pages'], ['month', 'Month (number)'], ['day', 'Day'], ['doi', 'DOI'], ['url', 'URL']);
    else if (t === 'chapter') f.push(['container', 'Book title'], ['editors', 'Editors'], ['pages', 'Pages'], ['publisher', 'Publisher'], ['place', 'City'], ['doi', 'DOI']);
    else if (t === 'web') f.push(['container', 'Name of web site'], ['url', 'URL'], ['month', 'Month (number)'], ['day', 'Day'], ['accessed', 'Date accessed']);
    else if (t === 'conference') f.push(['container', 'Conference or proceedings'], ['place', 'City'], ['pages', 'Pages'], ['publisher', 'Publisher'], ['doi', 'DOI']);
    else if (t === 'thesis') f.push(['genre', 'Thesis type (Doctoral dissertation, Master’s thesis)'], ['publisher', 'Institution'], ['place', 'City'], ['url', 'URL']);
    else if (t === 'report') f.push(['number', 'Report number'], ['publisher', 'Publisher or institution'], ['place', 'City'], ['url', 'URL']);
    else if (t === 'case') f.push(['container', 'Reporter'], ['volume', 'Volume'], ['pages', 'First page'], ['publisher', 'Court']);
    else if (t === 'statute') f.push(['container', 'Code'], ['number', 'Section']);
    else f.push(['edition', 'Edition'], ['publisher', 'Publisher'], ['place', 'City'], ['doi', 'DOI'], ['url', 'URL']);
    f.push(['tag', 'Tag name']); return f;
  };
  RF.editSource = async (src) => {
    let s = Object.assign({ type: 'book' }, src || {});
    if (!src) { const t = await DP.form('New source', [{ name: 'type', label: 'Type of source', type: 'select', value: 'book', options: Object.keys(RF.TYPES).map((k) => ({ value: k, label: RF.TYPES[k] })) }], 'Next'); if (!t) return null; s.type = t.type; }
    const r = await DP.form((src ? 'Edit ' : 'Create ') + RF.TYPES[s.type].toLowerCase(), RF.FIELDS(s.type).map(([k, l]) => ({ name: k, label: l, type: 'text', value: Array.isArray(s[k]) ? s[k].map(nameLF).join('; ') : s[k] || '' })).concat([{ name: '_master', label: 'Also save in my master list', type: 'checkbox', value: true }]), src ? 'Save' : 'Create');
    if (!r) return null; const toMaster = r._master; delete r._master; Object.assign(s, r); delete s.placeholder;
    const saved = RF.add(s, toMaster); RF.update(); DP.fire(); return saved;
  };

  /* ---------- import and export ---------- */
  const TEX = { '\\"a': 'ä', '\\"o': 'ö', '\\"u': 'ü', '\\"A': 'Ä', '\\"O': 'Ö', '\\"U': 'Ü', "\\'e": 'é', "\\'a": 'á', "\\'i": 'í', "\\'o": 'ó', "\\'u": 'ú', '\\`e': 'è', '\\`a': 'à', '\\^e': 'ê', '\\^o': 'ô', '\\~n': 'ñ', '\\c c': 'ç', '\\c{c}': 'ç', '\\ss': 'ß', '\\o': 'ø', '\\aa': 'å', '\\&': '&', '\\%': '%', '\\_': '_', '--': '–' };
  const untex = (v) => { let s = String(v); s = s.replace(/\{\\(["'`^~])\{?([a-zA-Z])\}?\}/g, (m, a, b) => TEX['\\' + a + b] || b).replace(/\\(["'`^~])\{?([a-zA-Z])\}?/g, (m, a, b) => TEX['\\' + a + b] || b); Object.keys(TEX).forEach((k) => { s = s.split(k).join(TEX[k]); }); return s.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim(); };
  RF.parseBibtex = (text) => {
    const out = []; const re = /@(\w+)\s*\{\s*([^,\s]*)\s*,/g; let m;
    while ((m = re.exec(text))) {
      const type = m[1].toLowerCase(); if (/^(comment|string|preamble)$/.test(type)) continue;
      let i = re.lastIndex, depth = 1; const start = i; while (i < text.length && depth > 0) { if (text[i] === '{') depth++; else if (text[i] === '}') depth--; i++; }
      const body = text.slice(start, i - 1); const f = {}; let j = 0;
      while (j < body.length) {
        const km = /\s*,?\s*([\w-]+)\s*=\s*/y; km.lastIndex = j; const kk = km.exec(body); if (!kk) break; j = km.lastIndex; let val = '';
        if (body[j] === '{') { let d2 = 0; const s0 = j; do { if (body[j] === '{') d2++; else if (body[j] === '}') d2--; j++; } while (j < body.length && d2 > 0); val = body.slice(s0 + 1, j - 1); }
        else if (body[j] === '"') { const s0 = ++j; while (j < body.length && !(body[j] === '"' && body[j - 1] !== '\\')) j++; val = body.slice(s0, j); j++; }
        else { const s0 = j; while (j < body.length && body[j] !== ',') j++; val = body.slice(s0, j).trim(); }
        f[kk[1].toLowerCase()] = val;
      }
      const map = { article: 'article', book: 'book', inbook: 'chapter', incollection: 'chapter', inproceedings: 'conference', conference: 'conference', techreport: 'report', phdthesis: 'thesis', mastersthesis: 'thesis', online: 'web', misc: f.url || f.howpublished ? 'web' : 'misc', manual: 'report' };
      const nameList = (v) => String(v || '').split(/\s+and\s+/).map((p) => { const b = /^\{[^{}]*\}$/.test(p.trim()); return b ? '{' + untex(p.trim().slice(1, -1)) + '}' : untex(p); }).filter(Boolean).join('; ');
      out.push({ type: map[type] || 'misc', tag: m[2], authors: f.author ? nameList(f.author) : '', editors: f.editor ? nameList(f.editor) : '', title: untex(f.title || ''), year: untex(f.year || (f.date || '').slice(0, 4)), container: untex(f.journal || f.journaltitle || f.booktitle || f.series || ''), volume: untex(f.volume || ''), issue: untex(f.number || f.issue || ''), pages: untex(f.pages || ''), publisher: untex(f.publisher || f.school || f.institution || f.organization || ''), place: untex(f.address || f.location || ''), edition: untex(f.edition || ''), doi: untex(f.doi || ''), url: untex(f.url || ''), month: f.month ? String(MONTHS.findIndex((x) => x.toLowerCase().startsWith(untex(f.month).toLowerCase().slice(0, 3))) + 1 || untex(f.month)) : '', genre: type === 'mastersthesis' ? 'Master’s thesis' : type === 'phdthesis' ? 'Doctoral dissertation' : '' });
    }
    return out;
  };
  RF.parseRis = (text) => {
    const out = []; let cur = null; const TY = { JOUR: 'article', JFULL: 'article', MGZN: 'magazine', NEWS: 'magazine', BOOK: 'book', CHAP: 'chapter', ELEC: 'web', WEB: 'web', RPRT: 'report', THES: 'thesis', CONF: 'conference', CPAPER: 'conference', CASE: 'case', STAT: 'statute', VIDEO: 'film', MPCT: 'film' };
    String(text).split(/\r?\n/).forEach((l) => { const m = /^([A-Z][A-Z0-9])  -\s?(.*)$/.exec(l); if (!m) return; const [, k, v] = m;
      if (k === 'TY') { cur = { type: TY[v.trim()] || 'misc', authors: [], editors: [] }; return; } if (!cur) return; if (k === 'ER') { cur.authors = cur.authors.join('; '); cur.editors = cur.editors.join('; '); out.push(cur); cur = null; return; }
      if (/^(AU|A1)$/.test(k)) cur.authors.push(v.trim()); else if (/^(A2|ED)$/.test(k) && cur.type === 'chapter') cur.editors.push(v.trim()); else if (/^(TI|T1)$/.test(k)) cur.title = v.trim(); else if (/^(JO|JF|T2|BT|JA)$/.test(k) && !cur.container) cur.container = v.trim(); else if (/^(PY|Y1|DA)$/.test(k) && !cur.year) cur.year = (v.match(/\d{4}/) || [''])[0]; else if (k === 'VL') cur.volume = v.trim(); else if (k === 'IS') cur.issue = v.trim(); else if (k === 'SP') cur.pages = v.trim(); else if (k === 'EP') cur.pages = (cur.pages || '') + '–' + v.trim(); else if (k === 'PB') cur.publisher = v.trim(); else if (k === 'CY') cur.place = v.trim(); else if (k === 'DO') cur.doi = v.trim(); else if (k === 'UR' && !cur.url) cur.url = v.trim(); else if (k === 'ET') cur.edition = v.trim(); });
    return out;
  };
  RF.parseCsl = (text) => { const arr = JSON.parse(text); const TY = { 'article-journal': 'article', 'article-magazine': 'magazine', 'article-newspaper': 'magazine', book: 'book', chapter: 'chapter', webpage: 'web', report: 'report', thesis: 'thesis', 'paper-conference': 'conference', legal_case: 'case', legislation: 'statute', motion_picture: 'film', interview: 'interview' }; return (Array.isArray(arr) ? arr : [arr]).map((x) => ({ type: TY[x.type] || 'misc', tag: x.id || '', authors: (x.author || []).map((a) => (a.literal ? '{' + a.literal + '}' : (a.family || '') + (a.given ? ', ' + a.given : ''))).join('; '), editors: (x.editor || []).map((a) => (a.family || '') + (a.given ? ', ' + a.given : '')).join('; '), title: x.title || '', year: String(((x.issued || {})['date-parts'] || [[]])[0][0] || ''), month: String(((x.issued || {})['date-parts'] || [[]])[0][1] || ''), container: x['container-title'] || '', volume: x.volume || '', issue: x.issue || '', pages: x.page || '', publisher: x.publisher || '', place: x['publisher-place'] || '', doi: x.DOI || '', url: x.URL || '', edition: x.edition || '' })); };
  RF.toBibtex = (list) => list.map((s) => { const t = { article: 'article', book: 'book', chapter: 'incollection', conference: 'inproceedings', report: 'techreport', thesis: /master/i.test(s.genre || '') ? 'mastersthesis' : 'phdthesis', web: 'online' }[s.type] || 'misc'; const f = [['author', RF.authors(s).map((a) => (a.org ? '{' + a.org + '}' : a.last + (a.first ? ', ' + a.first : ''))).join(' and ')], ['editor', RF.authors(s, 'editors').map((a) => a.last + (a.first ? ', ' + a.first : '')).join(' and ')], ['title', s.title], ['year', s.year], [t === 'article' ? 'journal' : 'booktitle', s.container], ['volume', s.volume], ['number', s.issue], ['pages', String(s.pages || '').replace(/–/g, '--')], [t === 'phdthesis' || t === 'mastersthesis' ? 'school' : 'publisher', s.publisher], ['address', s.place], ['edition', s.edition], ['doi', s.doi], ['url', s.url]].filter((x) => x[1]); return '@' + t + '{' + (s.tag || s.id) + ',\n' + f.map(([k, v]) => '  ' + k + ' = {' + v + '}').join(',\n') + '\n}'; }).join('\n\n') + '\n';
  RF.toRis = (list) => list.map((s) => { const TY = { article: 'JOUR', magazine: 'MGZN', book: 'BOOK', chapter: 'CHAP', web: 'ELEC', report: 'RPRT', thesis: 'THES', conference: 'CONF', case: 'CASE', statute: 'STAT', film: 'VIDEO' }[s.type] || 'GEN'; const l = ['TY  - ' + TY]; RF.authors(s).forEach((a) => l.push('AU  - ' + (a.org || a.last + (a.first ? ', ' + a.first : '')))); [['TI', s.title], ['PY', s.year], ['JO', s.container], ['VL', s.volume], ['IS', s.issue], ['SP', String(s.pages || '').split(/[–-]/)[0]], ['EP', String(s.pages || '').split(/[–-]/)[1]], ['PB', s.publisher], ['CY', s.place], ['DO', s.doi], ['UR', s.url]].forEach(([k, v]) => { if (v) l.push(k + '  - ' + v); }); l.push('ER  - '); return l.join('\r\n'); }).join('\r\n\r\n') + '\r\n';
  RF.importFile = async () => {
    const f = await DP.pickFile('.bib,.bibtex,.ris,.json,.txt'); if (!f) return; const t = await f.text(); let list = [];
    try { if (/\.ris$/i.test(f.name) || /^TY  - /m.test(t)) list = RF.parseRis(t); else if (/^\s*[[{]/.test(t)) list = RF.parseCsl(t); else list = RF.parseBibtex(t); } catch (er) { return UI.toast('Could not read that file: ' + er.message, { error: true }); }
    if (!list.length) return UI.toast('No sources found in that file');
    list.forEach((s) => RF.add(s)); RF.update(); UI.toast(list.length + ' source' + (list.length > 1 ? 's' : '') + ' imported'); DP.refreshPane('sources');
  };
  RF.fromCitationsApp = () => { const items = (K.db.all('citations') || []).filter((x) => !x.trashed); if (!items.length) return UI.toast('No sources in the Citations app'); const TY = { Book: 'book', Article: 'article', Website: 'web', Report: 'report', Thesis: 'thesis' }; let n = 0; items.forEach((x) => { const id = 'cit-' + x.id; if (RF.list().some((s) => s.id === id)) return; RF.add({ id, type: TY[x.kind] || 'misc', authors: x.authors || '', title: x.title || '', year: x.year || '', container: x.container || '', publisher: x.publisher || '', volume: x.volume || '', issue: x.issue || '', pages: x.pages || '', doi: x.doi || '', url: x.url || '' }); n++; }); RF.update(); UI.toast(n + ' source' + (n === 1 ? '' : 's') + ' added from the Citations app'); DP.refreshPane('sources'); };
  RF.exportFile = async () => { const l = RF.list(); if (!l.length) return UI.toast('No sources in this document'); const r = await DP.form('Export sources', [{ name: 'f', label: 'Format', type: 'select', value: 'bib', options: [{ value: 'bib', label: 'BibTeX (.bib)' }, { value: 'ris', label: 'RIS (.ris)' }] }], 'Export'); if (!r) return; const name = DP.safeName((DP.doc() || {}).title || 'sources'); if (r.f === 'bib') DP.download(name + '.bib', RF.toBibtex(l), 'text/plain'); else DP.download(name + '.ris', RF.toRis(l), 'application/x-research-info-systems'); };
  /* ---------- source manager pane ---------- */
  RF.pane = () => DP.pane('sources', 'Sources', (b) => {
    const btn = (l, f, p) => { const x = U.h('<button class="btn sm' + (p ? ' primary' : '') + '">' + esc(l) + '</button>'); x.onclick = f; return x; };
    const top = U.h('<div class="dp-sugg"></div>'); top.append(U.h('<span class="dp-muted">Style: <b>' + esc(RF.style().name) + '</b></span>'), btn('Change…', RF.setStyle)); b.appendChild(top);
    const g = U.h('<div class="dp-sugg"></div>'); g.append(btn('New source…', () => RF.editSource().then(() => DP.refreshPane('sources')), true), btn('Insert citation…', () => RF.insertCitation()), btn('Bibliography', () => RF.insertBib()), btn('Import…', RF.importFile), btn('From Citations app', RF.fromCitationsApp), btn('Export…', RF.exportFile)); b.appendChild(g);
    const cur = RF.list(), master = RF.master(); const curIds = new Set(cur.map((s) => s.id));
    const cited = new Set(); ed().querySelectorAll('.dp-cite').forEach((c) => RF.citeData(c).ids.forEach((id) => cited.add(id)));
    const list = (title, arr, isCur) => {
      b.appendChild(U.h('<div style="font-weight:600;margin:10px 0 4px">' + esc(title) + ' (' + arr.length + ')</div>'));
      const box = U.h('<div class="dp-src-list"></div>');
      arr.forEach((s) => { const row = U.h('<div>' + (isCur && cited.has(s.id) ? '✓ ' : '') + esc(RF.label(s)) + '</div>'); row.onclick = () => UI.menu(row, [isCur ? { label: 'Cite here', run: () => RF.insertCitation({ ids: [s.id] }) } : null, { label: 'Edit…', run: () => RF.editSource(s).then(() => DP.refreshPane('sources')) }, isCur ? { label: 'Copy to master list', run: () => { RF.saveMaster(RF.master().filter((x) => x.id !== s.id).concat([s])); DP.refreshPane('sources'); } } : { label: curIds.has(s.id) ? 'Already in this document' : 'Copy to this document', run: () => { if (!curIds.has(s.id)) { RF.saveList(RF.list().concat([s])); DP.refreshPane('sources'); } } }, { label: 'Delete', run: async () => { if (isCur && cited.has(s.id)) return UI.toast('This source is cited. Remove the citations first.'); if (await UI.confirm('Delete this source from the ' + (isCur ? 'document' : 'master list') + '?', { ok: 'Delete' })) { if (isCur) RF.saveList(RF.list().filter((x) => x.id !== s.id)); else RF.saveMaster(RF.master().filter((x) => x.id !== s.id)); DP.refreshPane('sources'); } } }].filter(Boolean)); box.appendChild(row); });
      if (!arr.length) box.appendChild(U.h('<div class="dp-muted" style="cursor:default">None</div>'));
      b.appendChild(box);
    };
    list('Current list (this document)', cur, true); list('Master list (all documents)', master, false);
    b.appendChild(U.h('<p class="dp-muted">✓ marks sources cited in the document. Click a citation in the text to change its pages or remove it.</p>'));
  });
  RF.editCitation = async (c) => { const d = RF.citeData(c); const r = await DP.form('Edit citation', [{ name: 'page', label: 'Pages', type: 'text', value: d.page || '' }, { name: 'prefix', label: 'Prefix', type: 'text', value: d.prefix || '' }, { name: 'suffix', label: 'Suffix', type: 'text', value: d.suffix || '' }, { name: 'noAuthor', label: 'Suppress author', type: 'checkbox', value: !!d.noAuthor }, { name: 'noYear', label: 'Suppress year', type: 'checkbox', value: !!d.noYear }], 'Update', ); if (!r) return; DP.setJson(c, 'data-cite', Object.assign(d, r)); RF.update(); DP.fire(); };

  /* ======================================================================
     TABLE OF AUTHORITIES
     ====================================================================== */
  const TA = (RF.toa = {});
  TA.CATS = ['Cases', 'Statutes', 'Other Authorities', 'Rules', 'Treatises', 'Regulations', 'Constitutional Provisions'];
  TA.mark = async () => {
    DP.restore(); const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return UI.toast('Select the citation text first');
    const txt = s.toString().trim();
    const r = await DP.form('Mark citation', [{ name: 'long', label: 'Long citation', type: 'textarea', rows: 2, value: txt }, { name: 'short', label: 'Short citation', type: 'text', value: txt.split(/,|\sv\.\s/)[0].trim() }, { name: 'cat', label: 'Category', type: 'select', value: 'Cases', options: TA.CATS }, { name: 'all', label: 'Mark all matches of the short citation too', type: 'checkbox', value: true }], 'Mark'); if (!r) return;
    const data = { cat: r.cat, long: r.long.trim(), short: r.short.trim() };
    const wrap = (range) => { const sp = document.createElement('span'); sp.className = 'dp-ta'; DP.setJson(sp, 'data-ta', data); try { range.surroundContents(sp); } catch (er) { sp.appendChild(range.extractContents()); range.insertNode(sp); } };
    const range = s.getRangeAt(0); wrap(range);
    let n = 1;
    if (r.all) { for (const key of [data.long, data.short].filter(Boolean)) { const re = new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'); DP.textNodes(ed()).forEach((tn) => { if (tn.parentElement.closest('.dp-ta,.dp-toa')) return; re.lastIndex = 0; const m = re.exec(tn.data); if (!m) return; const rr = document.createRange(); rr.setStart(tn, m.index); rr.setEnd(tn, m.index + m[0].length); wrap(rr); n++; }); } }
    DP.fire(); UI.toast(n + ' citation' + (n > 1 ? 's' : '') + ' marked');
  };
  TA.insert = async () => { const r = await DP.form('Table of authorities', [{ name: 'cat', label: 'Category', type: 'select', value: 'All', options: ['All'].concat(TA.CATS) }, { name: 'passim', label: 'Use “passim” for five or more pages', type: 'checkbox', value: true }], 'Insert'); if (!r) return; DP.restore(); const html = '<div class="dp-toa" contenteditable="false" data-toa="' + esc(JSON.stringify(r)) + '"></div><p><br></p>'; if (DP.obj && DP.obj.put) DP.obj.put(html); else DP.insertHtml(html); TA.update(); DP.fire(); };
  TA.update = () => {
    const e2 = ed(); if (!e2) return; const marks = Array.from(e2.querySelectorAll('.dp-ta'));
    const byLong = {}; marks.forEach((m) => { const d = DP.jsonAttr(m, 'data-ta', null); if (!d) return; const k = d.cat + '|' + d.long; const p = DP.fields && DP.fields.pageOf ? DP.fields.pageOf(m) : null; const pg = p ? p.num || p.i + 1 : 1; (byLong[k] = byLong[k] || { d, pages: new Set() }).pages.add(pg); });
    e2.querySelectorAll('.dp-toa').forEach((t) => {
      const o = DP.jsonAttr(t, 'data-toa', { cat: 'All', passim: true });
      const cats = o.cat === 'All' ? TA.CATS : [o.cat]; let h = '';
      cats.forEach((c) => { const items = Object.values(byLong).filter((x) => x.d.cat === c).sort((a, b) => a.d.long.localeCompare(b.d.long)); if (!items.length) return; h += '<h3>' + esc(c) + '</h3>' + items.map((x) => { const pages = Array.from(x.pages).sort((a, b) => a - b); return '<p class="dp-toa-e"><span>' + esc(x.d.long) + '</span><i></i><span>' + (o.passim && pages.length >= 5 ? 'passim' : pages.join(', ')) + '</span></p>'; }).join(''); });
      t.innerHTML = h || '<p class="dp-muted">No marked citations. Select a citation and choose Mark citation.</p>';
    });
  };

  /* ======================================================================
     MASTER DOCUMENTS
     ====================================================================== */
  const MD = (RF.masterDoc = {});
  MD.render = () => { const e2 = ed(); if (!e2) return; e2.querySelectorAll('.dp-subdoc').forEach((b) => { const d = K.db.get('docs', b.dataset.subdoc); const title = d ? d.title || 'Untitled' : 'Missing document'; b.setAttribute('contenteditable', 'false'); let bar = b.querySelector(':scope > .sd-bar'); if (!bar) { bar = U.h('<div class="sd-bar" data-dpt="1"></div>'); b.insertBefore(bar, b.firstChild); } bar.innerHTML = '<b>📄 ' + esc(title) + '</b><span style="flex:1"></span><a href="#" data-a="toggle">' + (b.classList.contains('collapsed') ? 'Expand' : 'Collapse') + '</a> · <a href="#" data-a="open">Open</a> · <a href="#" data-a="unlink">Unlink</a> · <a href="#" data-a="remove">Remove</a>'; let body = b.querySelector(':scope > .sd-body'); if (!body) { body = U.h('<div class="sd-body" data-dpt="1"></div>'); b.appendChild(body); } const html = d ? U.sanitizeHtml(d.html || '') : '<p class="dp-muted">This subdocument was deleted.</p>'; if (body.innerHTML !== html) body.innerHTML = html; }); };
  MD.expandHtml = (html) => { const box = document.createElement('div'); box.innerHTML = html; box.querySelectorAll('.dp-subdoc').forEach((b) => { const d = K.db.get('docs', b.dataset.subdoc); const w = document.createElement('div'); w.innerHTML = d ? MD.expandHtml(U.sanitizeHtml(d.html || '')) : ''; b.replaceWith(...Array.from(w.childNodes)); }); return box.innerHTML; };
  MD.insertExisting = async () => { const docs = K.db.all('docs').filter((d) => !d.trashed && d.id !== DP.id()); if (!docs.length) return UI.toast('There are no other documents'); const r = await DP.form('Insert subdocument', [{ name: 'id', label: 'Document', type: 'select', value: docs[0].id, options: docs.map((d) => ({ value: d.id, label: d.title || 'Untitled' })) }], 'Insert'); if (!r) return; MD.place(r.id); };
  MD.place = (id) => { DP.restore(); const html = '<div class="dp-subdoc" data-subdoc="' + esc(id) + '" contenteditable="false"></div><p><br></p>'; if (DP.obj && DP.obj.put) DP.obj.put(html); else DP.insertHtml(html); MD.render(); DP.fire(); };
  /* create: the selected heading and everything under it (up to the next heading of the same level) becomes a new document */
  MD.create = async () => {
    DP.restore(); const s = getSelection(); const e2 = ed(); let top = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement); while (top && top.parentElement !== e2) top = top.parentElement;
    if (!top || !/^H[1-6]$/.test(top.tagName)) return UI.toast('Put the cursor in a heading. The heading and its section become the subdocument.');
    const lvl = +top.tagName[1]; const nodes = [top]; let n = top.nextElementSibling; while (n && !(/^H[1-6]$/.test(n.tagName) && +n.tagName[1] <= lvl) && !n.classList.contains('dp-subdoc')) { nodes.push(n); n = n.nextElementSibling; }
    const html = nodes.map((x) => x.outerHTML).join('');
    const d = DP.doc(); const nd = K.db.create('docs', { title: top.textContent.trim() || 'Subdocument', html: DP.clean(html), text: '', layout: d.layout, folder: d.folder });
    const box = document.createElement('div'); box.className = 'dp-subdoc'; box.dataset.subdoc = nd.id; box.setAttribute('contenteditable', 'false');
    top.before(box); nodes.forEach((x) => x.remove()); MD.render(); DP.fire(); UI.toast('“' + nd.title + '” is now a subdocument');
  };
  MD.unlink = (b) => { const d = K.db.get('docs', b.dataset.subdoc); const w = document.createElement('div'); w.innerHTML = d ? U.sanitizeHtml(d.html || '') : ''; b.replaceWith(...Array.from(w.childNodes)); DP.fire(); };
  MD.toggleAll = (collapse) => { ed().querySelectorAll('.dp-subdoc').forEach((b) => b.classList.toggle('collapsed', collapse)); MD.render(); DP.fire(); };
  /* a master document is printed and exported with its subdocuments in place */
  DP.stripper((box) => { box.querySelectorAll('.dp-subdoc').forEach((b) => { b.innerHTML = ''; }); });

  /* ======================================================================
     OPENTYPE FEATURES AND CHARACTER SPACING
     ====================================================================== */
  const OT = (RF.ot = {});
  OT.dialog = async () => {
    DP.restore(); const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return UI.toast('Select some text first');
    const a = s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement; const cs = getComputedStyle(a);
    const sets = Array.from({ length: 20 }, (_, i) => 'ss' + String(i + 1).padStart(2, '0'));
    const r = await DP.form('Font: advanced', [
      { name: 'spacing', label: 'Character spacing (pt, negative condenses)', type: 'number', value: parseFloat(cs.letterSpacing) ? (parseFloat(cs.letterSpacing) * 0.75).toFixed(1) : 0 },
      { name: 'pos', label: 'Position (pt, raise or lower)', type: 'number', value: 0 },
      { name: 'stretch', label: 'Scale (width)', type: 'select', value: '100%', options: ['50%', '62.5%', '75%', '87.5%', '100%', '112.5%', '125%', '150%', '200%'] },
      { name: 'kern', label: 'Kerning for fonts', type: 'select', value: cs.fontKerning === 'none' ? 'none' : 'normal', options: [{ value: 'normal', label: 'On' }, { value: 'none', label: 'Off' }] },
      { name: 'lig', label: 'Ligatures', type: 'select', value: 'standard', options: [{ value: 'none', label: 'None' }, { value: 'standard', label: 'Standard only' }, { value: 'contextual', label: 'Standard and contextual' }, { value: 'historical', label: 'Historical and discretionary' }, { value: 'all', label: 'All' }] },
      { name: 'numsp', label: 'Number spacing', type: 'select', value: 'default', options: [{ value: 'default', label: 'Default' }, { value: 'proportional-nums', label: 'Proportional' }, { value: 'tabular-nums', label: 'Tabular' }] },
      { name: 'numform', label: 'Number forms', type: 'select', value: 'default', options: [{ value: 'default', label: 'Default' }, { value: 'lining-nums', label: 'Lining' }, { value: 'oldstyle-nums', label: 'Old-style' }] },
      { name: 'frac', label: 'Fractions and ordinals', type: 'select', value: 'default', options: [{ value: 'default', label: 'Default' }, { value: 'diagonal-fractions', label: 'Diagonal fractions' }, { value: 'ordinal', label: 'Ordinals' }, { value: 'slashed-zero', label: 'Slashed zero' }] },
      { name: 'ss', label: 'Stylistic set', type: 'select', value: '', options: [{ value: '', label: 'Default' }].concat(sets) },
      { name: 'swash', label: 'Contextual alternates and swashes', type: 'checkbox', value: false },
      { name: 'caps', label: 'Capitals', type: 'select', value: 'normal', options: [{ value: 'normal', label: 'Normal' }, { value: 'small-caps', label: 'Small caps' }, { value: 'all-small-caps', label: 'All small caps' }, { value: 'petite-caps', label: 'Petite caps' }, { value: 'titling-caps', label: 'Titling caps' }] },
    ], 'Apply');
    if (!r) return;
    const st = []; const sp = +r.spacing || 0; if (sp) st.push('letter-spacing:' + sp + 'pt'); const pos = +r.pos || 0; if (pos) st.push('position:relative;top:' + -pos + 'pt');
    if (r.stretch !== '100%') st.push('font-stretch:' + r.stretch);
    st.push('font-kerning:' + r.kern);
    const lig = { none: 'none', standard: 'common-ligatures no-contextual', contextual: 'common-ligatures contextual', historical: 'common-ligatures discretionary-ligatures historical-ligatures', all: 'common-ligatures discretionary-ligatures historical-ligatures contextual' }[r.lig]; if (r.lig !== 'standard') st.push('font-variant-ligatures:' + lig);
    const num = [r.numsp, r.numform, r.frac].filter((x) => x !== 'default'); if (num.length) st.push('font-variant-numeric:' + num.join(' '));
    if (r.caps !== 'normal') st.push('font-variant-caps:' + r.caps);
    const feats = []; if (r.ss) feats.push('"' + r.ss + '" 1'); if (r.swash) feats.push('"swsh" 1', '"calt" 1'); if (feats.length) st.push('font-feature-settings:' + feats.join(', '));
    const range = s.getRangeAt(0); const span = document.createElement('span'); span.setAttribute('style', st.join(';')); span.appendChild(range.extractContents()); range.insertNode(span);
    const nr = document.createRange(); nr.selectNodeContents(span); s.removeAllRanges(); s.addRange(nr); DP.fire();
  };

  /* ======================================================================
     EMBEDDED FONTS
     ====================================================================== */
  const FN = (RF.fonts = {});
  FN.list = () => DP.meta('fonts', []) || [];
  FN.apply = () => { const fonts = FN.list(); const css = fonts.map((f) => '@font-face { font-family: "' + String(f.family).replace(/["\\]/g, '') + '"; src: url(' + f.data + '); font-weight: ' + (f.weight || 'normal') + '; font-style: ' + (f.style || 'normal') + '; font-display: swap; }').join('\n'); DP.css('dp-doc-fonts', css); };
  FN.familyOf = async (buf) => { /* read the family name from the font's name table (TTF/OTF only) */ try { const dv = new DataView(buf); const n = dv.getUint16(4); for (let i = 0; i < n; i++) { const o = 12 + i * 16; const tag = String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3)); if (tag !== 'name') continue; const off = dv.getUint32(o + 8); const count = dv.getUint16(off + 2), so = off + dv.getUint16(off + 4); let best = ''; for (let k = 0; k < count; k++) { const r = off + 6 + k * 12; const pid = dv.getUint16(r), nid = dv.getUint16(r + 6), len = dv.getUint16(r + 8), ro = dv.getUint16(r + 10); if (nid !== 1 && nid !== 16) continue; let s = ''; if (pid === 3 || pid === 0) for (let j = 0; j < len; j += 2) s += String.fromCharCode(dv.getUint16(so + ro + j)); else for (let j = 0; j < len; j++) s += String.fromCharCode(dv.getUint8(so + ro + j)); if (nid === 16 || !best) best = s; } return best; } } catch (e) { /* ignore */ } return ''; };
  FN.add = async (file) => {
    if (file.size > 8 * 1024 * 1024) return UI.toast('Font files over 8 MB are too large to embed');
    const buf = await file.arrayBuffer(); let family = /\.(ttf|otf)$/i.test(file.name) ? await FN.familyOf(buf) : '';
    const r = await DP.form('Embed font', [{ name: 'family', label: 'Font name to use in the document', type: 'text', value: family || file.name.replace(/\.\w+$/, '').replace(/[-_](Regular|Bold|Italic|Light|Medium)$/i, '') }, { name: 'weight', label: 'Weight', type: 'select', value: /bold/i.test(file.name) ? '700' : '400', options: ['100', '200', '300', '400', '500', '600', '700', '800', '900'] }, { name: 'style', label: 'Style', type: 'select', value: /italic|oblique/i.test(file.name) ? 'italic' : 'normal', options: ['normal', 'italic'] }], 'Embed');
    if (!r) return;
    const data = await DP.fileToDataUrl(file); const fonts = FN.list().filter((f) => !(f.family === r.family && String(f.weight) === r.weight && f.style === r.style));
    fonts.push({ family: r.family.trim(), weight: r.weight, style: r.style, name: file.name, data, size: file.size });
    DP.patch({ fonts }, 'Embed font'); FN.apply(); UI.toast('“' + r.family + '” is embedded and travels with this document');
  };
  FN.embedFile = async () => { const f = await DP.pickFile('.ttf,.otf,.woff,.woff2'); if (f) FN.add(f); };
  /* fonts installed on this computer, where the browser allows reading them */
  FN.embedLocal = async () => {
    if (!window.queryLocalFonts) return UI.toast('This browser cannot read installed fonts. Choose a font file instead.');
    let fonts; try { fonts = await window.queryLocalFonts(); } catch (e) { return UI.toast('Permission to read fonts was not given'); }
    const used = new Set(); ed().querySelectorAll('[style*="font-family"], font[face]').forEach((n) => String(n.style.fontFamily || n.getAttribute('face') || '').split(',').forEach((x) => used.add(x.trim().replace(/^["']|["']$/g, ''))));
    const fams = Array.from(new Set(fonts.map((f) => f.family))).sort();
    const r = await DP.form('Embed an installed font', [{ name: 'fam', label: 'Font', type: 'select', value: fams.find((f) => used.has(f)) || fams[0], options: fams.map((f) => ({ value: f, label: f + (used.has(f) ? ' (used here)' : '') })) }], 'Embed'); if (!r) return;
    const faces = fonts.filter((f) => f.family === r.fam).slice(0, 4); let n = 0; const list = FN.list().filter((f) => f.family !== r.fam);
    for (const f of faces) { const blob = await f.blob(); if (blob.size > 8 * 1024 * 1024) continue; const st = /italic|oblique/i.test(f.style) ? 'italic' : 'normal'; const w = /bold/i.test(f.style) ? '700' : /light/i.test(f.style) ? '300' : /medium/i.test(f.style) ? '500' : /black|heavy/i.test(f.style) ? '900' : '400'; list.push({ family: r.fam, weight: w, style: st, name: f.fullName, data: await DP.fileToDataUrl(new File([blob], f.postscriptName + '.ttf')), size: blob.size }); n++; }
    DP.patch({ fonts: list }, 'Embed font'); FN.apply(); UI.toast(n + ' face' + (n === 1 ? '' : 's') + ' of “' + r.fam + '” embedded');
  };
  FN.pane = () => DP.pane('fonts', 'Embedded fonts', (b) => {
    const btn = (l, f) => { const x = U.h('<button class="btn sm">' + esc(l) + '</button>'); x.onclick = f; return x; };
    const g = U.h('<div class="dp-sugg"></div>'); g.append(btn('Embed a font file…', FN.embedFile), btn('Embed an installed font…', FN.embedLocal)); b.appendChild(g);
    const l = FN.list(); if (!l.length) b.appendChild(U.h('<p class="dp-muted">No fonts are embedded. Embedded fonts show correctly on any device and in PDF and Word exports.</p>'));
    l.forEach((f, i) => { const row = U.h('<div style="display:flex;gap:6px;align-items:center;margin:6px 0"><span style="flex:1;font-family:&quot;' + esc(f.family) + '&quot;;font-size:18px;font-weight:' + esc(f.weight) + ';font-style:' + esc(f.style) + '">' + esc(f.family) + ' Aa Bb 123</span><span class="dp-muted">' + Math.round((f.size || 0) / 1024) + ' KB</span></div>'); const x = btn('Remove', () => { DP.patch({ fonts: FN.list().filter((_, k) => k !== i) }, 'Remove font'); FN.apply(); DP.refreshPane('fonts'); }); row.appendChild(x); b.appendChild(row); });
  });

  /* ---------- wiring ---------- */
  DP.onEditor((e2) => {
    FN.apply(); MD.render(); setTimeout(() => { RF.update(); TA.update(); }, 50);
    e2.addEventListener('click', (ev) => {
      const c = ev.target.closest('.dp-cite'); if (c && e2.contains(c)) { UI.menu(c, [{ label: 'Edit citation…', run: () => RF.editCitation(c) }, { label: 'Edit source…', run: () => { const s = RF.get(RF.citeData(c).ids[0]); if (s) RF.editSource(s); } }, { label: 'Convert citation to static text', run: () => { c.replaceWith(document.createTextNode(c.textContent)); DP.fire(); } }, { label: 'Remove citation', run: () => { c.remove(); RF.update(); DP.fire(); } }]); return; }
      const a = ev.target.closest('.dp-subdoc .sd-bar a'); if (a) { ev.preventDefault(); const b = a.closest('.dp-subdoc'); const act = a.dataset.a; if (act === 'toggle') { b.classList.toggle('collapsed'); MD.render(); DP.fire(); } else if (act === 'open') location.hash = '#/docs/' + b.dataset.subdoc; else if (act === 'unlink') MD.unlink(b); else if (act === 'remove') { b.remove(); DP.fire(); } }
    });
  });
  /* fields update also refreshes citations, bibliographies and tables of authorities */
  if (DP.fields) { const up = DP.fields.update; DP.fields.update = async (list, opts) => { RF.update(); TA.update(); return up(list, opts); }; }

  DP.cat('refs', 'Citations and references', 'quote');
  DP.feature('refs', 'Insert citation…', 'quote', () => RF.insertCitation());
  DP.feature('refs', 'Citation style…', 'quote', () => RF.setStyle());
  DP.feature('refs', 'Manage sources', 'books', () => RF.pane());
  DP.feature('refs', 'Insert bibliography', 'books', () => RF.insertBib());
  DP.feature('refs', 'Insert bibliography: all sources', 'books', () => RF.insertBib('all'));
  DP.feature('refs', 'Update citations and bibliography', 'refresh', () => { RF.update(); TA.update(); DP.fire(); UI.toast('Updated'); });
  DP.feature('refs', 'Import sources (BibTeX, RIS, CSL-JSON)…', 'upload', () => RF.importFile());
  DP.feature('refs', 'Add sources from the Citations app', 'download', () => RF.fromCitationsApp());
  DP.feature('refs', 'Export sources…', 'download', () => RF.exportFile());
  DP.feature('refs', 'Convert citations to static text', 'edit', () => RF.toText());
  DP.feature('refs', 'Mark citation (table of authorities)…', 'gavel', () => TA.mark());
  DP.feature('refs', 'Insert table of authorities…', 'gavel', () => TA.insert());
  DP.feature('refs', 'Update table of authorities', 'refresh', () => { TA.update(); DP.fire(); });
  DP.feature('refs', 'Master document: create subdocument from this heading', 'layers', () => MD.create());
  DP.feature('refs', 'Master document: insert subdocument…', 'layers', () => MD.insertExisting());
  DP.feature('refs', 'Master document: expand all subdocuments', 'layers', () => MD.toggleAll(false));
  DP.feature('refs', 'Master document: collapse all subdocuments', 'layers', () => MD.toggleAll(true));
  DP.feature('refs', 'Font: advanced (OpenType, spacing)…', 'sliders', () => OT.dialog());
  DP.feature('refs', 'Embedded fonts', 'sliders', () => FN.pane());
  DP.feature('refs', 'Embed a font file…', 'upload', () => FN.embedFile());
})();

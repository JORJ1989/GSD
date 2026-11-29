/* GSD core utilities. Global namespace: window.K */
(function () {
  'use strict';
  const K = (window.K = window.K || {});
  K.apps = K.apps || {};
  K.types = K.types || {};
  const U = (K.util = {});

  U.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  U.clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  U.esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.h = (html) => {
    const t = document.createElement('template');
    t.innerHTML = String(html).trim();
    return t.content.firstElementChild;
  };
  U.frag = (html) => {
    const t = document.createElement('template');
    t.innerHTML = String(html);
    return t.content;
  };
  U.$ = (sel, root) => (root || document).querySelector(sel);
  U.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  U.debounce = (fn, ms) => {
    let t;
    const d = function (...a) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, a), ms);
    };
    d.flush = () => {};
    return d;
  };
  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  U.pad = (n, l = 2) => String(n).padStart(l, '0');
  U.ymd = (d) => {
    d = d instanceof Date ? d : new Date(d);
    return d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate());
  };
  U.hm = (d) => U.pad(d.getHours()) + ':' + U.pad(d.getMinutes());
  U.parseYmd = (s) => {
    if (!s) return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(s);
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0);
  };
  U.today = () => U.ymd(new Date());
  U.addDays = (d, n) => {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
  };
  U.startOfWeek = (d, weekStart = 1) => {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diff = (x.getDay() - weekStart + 7) % 7;
    x.setDate(x.getDate() - diff);
    return x;
  };
  U.MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  U.DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const pf = (k, d) => (K.pref ? K.pref(k) : d);
  /* Display a stored HH:MM time in the preferred 12/24-hour format */
  U.fmtTime = (t) => {
    if (!t) return '';
    const m = /^(\d{1,2}):(\d{2})/.exec(t instanceof Date ? U.hm(t) : String(t));
    if (!m) return String(t);
    if (pf('timeFormat', '24') !== '12') return U.pad(+m[1]) + ':' + m[2];
    const h = +m[1];
    return ((h % 12) || 12) + ':' + m[2] + (h < 12 ? ' am' : ' pm');
  };
  U.fmtDay = (s) => {
    const d = typeof s === 'string' ? U.parseYmd(s) : s;
    if (!d || isNaN(d)) return '';
    const f = pf('dateFormat', 'friendly');
    if (f === 'iso') return U.ymd(d);
    if (f === 'us') return U.pad(d.getMonth() + 1) + '/' + U.pad(d.getDate()) + '/' + d.getFullYear();
    if (f === 'eu') return U.pad(d.getDate()) + '.' + U.pad(d.getMonth() + 1) + '.' + d.getFullYear();
    return U.DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + U.MONTHS[d.getMonth()].slice(0, 3) + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '');
  };
  U.relDay = (s) => {
    if (!s) return '';
    const d = U.parseYmd(s);
    const t = U.parseYmd(U.today());
    const diff = Math.round((d - t) / 86400000);
    if (!pf('relativeDates', true)) return U.fmtDay(d);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    if (diff === -1) return 'Yesterday';
    if (diff > 1 && diff < 7) return U.DAYS[d.getDay()];
    return U.fmtDay(d);
  };
  U.ago = (ts) => {
    if (!ts) return '';
    const s = (Date.now() - ts) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    if (s < 86400 * 7) return Math.floor(s / 86400) + 'd ago';
    return U.fmtDay(new Date(ts));
  };
  U.fmtBytes = (n) => {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
    return (n / 1073741824).toFixed(2) + ' GB';
  };
  U.download = (name, content, mime = 'text/plain') => {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime + ';charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  U.safeName = (s) => (String(s || 'untitled').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'untitled').slice(0, 80);
  U.readFile = (file, mode = 'text') =>
    new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = () => rej(r.error);
      if (mode === 'dataurl') r.readAsDataURL(file);
      else if (mode === 'buffer') r.readAsArrayBuffer(file);
      else r.readAsText(file);
    });
  U.pickFiles = (accept = '', multiple = false) =>
    new Promise((res) => {
      const i = document.createElement('input');
      i.type = 'file';
      i.accept = accept;
      i.multiple = multiple;
      i.style.display = 'none';
      document.body.appendChild(i);
      i.addEventListener('change', () => {
        res(Array.from(i.files || []));
        i.remove();
      });
      i.click();
    });
  U.blobToDataUrl = (blob) => U.readFile(blob, 'dataurl');
  U.dataUrlToBlob = (url) => {
    const m = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(url || '');
    if (!m) return new Blob([]);
    const mime = m[1] || 'application/octet-stream';
    if (m[2]) {
      const bin = atob(m[3]);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new Blob([arr], { type: mime });
    }
    return new Blob([decodeURIComponent(m[3])], { type: mime });
  };
  U.stripHtml = (html) => {
    if (!html) return '';
    const d = new DOMParser().parseFromString(String(html), 'text/html');
    d.querySelectorAll('style,script').forEach((n) => n.remove());
    d.querySelectorAll('br,p,div,li,h1,h2,h3,h4,h5,h6,tr,blockquote,pre').forEach((n) => n.append(' '));
    return (d.body.textContent || '').replace(/\s+/g, ' ').trim();
  };

  /* HTML sanitizer used for any rich text that enters the app (import, paste, restore). */
  const ALLOWED = new Set('a,b,strong,i,em,u,s,strike,del,ins,p,div,span,br,hr,h1,h2,h3,h4,h5,h6,ul,ol,li,blockquote,pre,code,table,thead,tbody,tfoot,caption,colgroup,col,tr,th,td,img,sub,sup,mark,font,input,label,small,kbd,abbr,cite,q,dl,dt,dd,figure,figcaption,video,audio'.split(','));
  const ATTRS = { a: ['href', 'title'], img: ['src', 'alt', 'width', 'height'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'], col: ['span'], font: ['color'], input: ['type', 'checked'], video: ['src', 'controls', 'width', 'height'], audio: ['src', 'controls'], ol: ['start', 'type', 'reversed'], li: ['value'], '*': ['style', 'class', 'data-checked', 'title', 'dir', 'lang', 'id', 'contenteditable', 'spellcheck'] };
  /* ids may only use the prefixes Docs gives bookmarks, headings, notes, captions and fields, so pasted HTML cannot take over the app's own element ids */
  const SAFE_ID = /^(bm-|h-|footnote-|endnote-|cap-|fn-|en-|cm-|dp-|toc-|ref-|_Toc|_Ref)[\w.:-]{0,120}$/;
  /* data-* attributes are inert; their names are limited to letters, digits and dashes */
  const SAFE_DATA = /^data-[a-z][a-z0-9-]{0,40}$/;
  const safeUrl = (u, img) => {
    u = String(u || '').trim();
    if (/^(https?:|mailto:|tel:|#)/i.test(u)) return u;
    if (img && /^(data:image\/|blob:)/i.test(u)) return u;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) return u; // relative
    return '';
  };
  /* document formatting properties; anything that loads a resource (url()) or escapes the page (position: fixed) is dropped */
  const SAFE_PROP = /^(text-[a-z-]+|font(-[a-z-]+)?|color|background(-color)?|width|height|min-(width|height)|max-(width|height)|margin(-[a-z]+)?|padding(-[a-z]+)?|border(-[a-z-]+)?|outline(-[a-z-]+)?|line-height|letter-spacing|word-spacing|white-space|vertical-align|float|clear|display|position|left|top|right|bottom|z-index|opacity|transform(-origin)?|filter|box-shadow|box-sizing|list-style(-[a-z]+)?|counter-(reset|increment)|direction|unicode-bidi|hyphens|-webkit-hyphens|columns?|column-[a-z-]+|break-[a-z]+|page-break-[a-z]+|orphans|widows|writing-mode|object-(fit|position)|clip-path|shape-(outside|margin|image-threshold)|overflow(-[xy])?|tab-size|-webkit-text-stroke(-[a-z]+)?|mix-blend-mode|border-collapse|border-spacing|table-layout|caption-side|empty-cells|aspect-ratio|resize|user-select|-webkit-user-select|cursor|visibility|font-feature-settings|font-variant(-[a-z]+)?|font-kerning|text-indent|--[a-z0-9-]+)\s*:/i;
  const safeStyle = (s) =>
    String(s || '')
      .split(';')
      .map((x) => x.trim())
      .filter((x) => SAFE_PROP.test(x) && !/url\s*\(|expression|javascript:|behaviou?r|-moz-binding|@import|\\/i.test(x) && !/^position\s*:\s*(fixed|sticky)/i.test(x))
      .join(';');
  U.sanitizeHtml = (html) => {
    const doc = new DOMParser().parseFromString('<body>' + String(html || '') + '</body>', 'text/html');
    const walk = (node) => {
      Array.from(node.childNodes).forEach((ch) => {
        if (ch.nodeType === 8) return ch.remove();
        if (ch.nodeType !== 1) return;
        const tag = ch.tagName.toLowerCase();
        if (['script', 'style', 'iframe', 'object', 'embed', 'link', 'meta', 'svg', 'math', 'form', 'button', 'select', 'textarea', 'noscript', 'template', 'head', 'title'].includes(tag)) return ch.remove();
        if (!ALLOWED.has(tag)) {
          walk(ch);
          ch.replaceWith(...Array.from(ch.childNodes));
          return;
        }
        if (tag === 'input' && ch.getAttribute('type') !== 'checkbox') return ch.remove();
        Array.from(ch.attributes).forEach((a) => {
          const n = a.name.toLowerCase();
          const ok = (ATTRS[tag] || []).includes(n) || ATTRS['*'].includes(n) || SAFE_DATA.test(n);
          if (!ok) return ch.removeAttribute(a.name);
          if (n === 'id' && !SAFE_ID.test(a.value)) return ch.removeAttribute(a.name);
          if (n === 'contenteditable' && a.value !== 'false' && a.value !== 'true') return ch.removeAttribute(a.name);
          if (n === 'href') {
            const v = safeUrl(a.value, false);
            v ? ch.setAttribute('href', v) : ch.removeAttribute('href');
          } else if (n === 'src') {
            const v = (tag === 'video' || tag === 'audio') ? (/^(data:(video|audio)\/|blob:)/i.test(a.value.trim()) ? a.value.trim() : '') : safeUrl(a.value, true);
            v ? ch.setAttribute('src', v) : ch.removeAttribute('src');
          } else if (n === 'style') {
            const v = safeStyle(a.value);
            v ? ch.setAttribute('style', v) : ch.removeAttribute('style');
          }
        });
        if (tag === 'a') {
          ch.setAttribute('target', '_blank');
          ch.setAttribute('rel', 'noopener noreferrer');
        }
        walk(ch);
      });
    };
    walk(doc.body);
    return doc.body.innerHTML;
  };

  /* CSV (RFC 4180) */
  U.csvParse = (text, delim) => {
    text = String(text || '').replace(/^\uFEFF/, '');
    if (!delim) {
      const first = text.split(/\r?\n/)[0] || '';
      delim = (first.match(/\t/g) || []).length > (first.match(/,/g) || []).length ? '\t' : (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
    }
    const rows = [];
    let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') { f += '"'; i++; } else q = false;
        } else f += c;
      } else if (c === '"' && f === '') q = true;
      else if (c === delim) { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(f); rows.push(row); row = []; f = '';
      } else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  };
  U.csvStringify = (rows, delim = ',') =>
    rows
      .map((r) => r.map((v) => {
        v = v == null ? '' : String(v);
        return /[",\r\n;\t]/.test(v) || /^\s|\s$/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      }).join(delim))
      .join('\r\n');

  U.fuzzy = (q, text) => {
    // returns score > 0 if all query terms are present
    if (!q) return 1;
    text = String(text || '').toLowerCase();
    let score = 0;
    for (const term of q.toLowerCase().split(/\s+/).filter(Boolean)) {
      const i = text.indexOf(term);
      if (i < 0) return 0;
      score += i === 0 ? 3 : /\W/.test(text[i - 1] || ' ') ? 2 : 1;
    }
    return score;
  };
  U.snippet = (text, q, len = 120) => {
    text = String(text || '');
    const term = (q || '').toLowerCase().split(/\s+/).filter(Boolean)[0];
    let i = term ? text.toLowerCase().indexOf(term) : 0;
    if (i < 0) i = 0;
    const start = Math.max(0, i - 40);
    let s = (start > 0 ? '…' : '') + text.slice(start, start + len) + (start + len < text.length ? '…' : '');
    s = U.esc(s);
    if (term && (!K.pref || K.pref('searchHighlight'))) s = s.replace(new RegExp('(' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[&<>"']/g, (c) => U.esc(c)) + ')', 'ig'), '<mark>$1</mark>');
    return s;
  };
  U.isTyping = (el) => {
    el = el || document.activeElement;
    if (!el) return false;
    const t = el.tagName;
    return t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || el.isContentEditable;
  };
  U.isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  U.colorList = ['#2f5bea', '#0f9d76', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#4b5563'];
})();

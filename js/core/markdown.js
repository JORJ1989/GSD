/* Minimal, safe Markdown <-> HTML conversion (no external libraries). */
(function () {
  'use strict';
  const U = K.util;
  const esc = U.esc;

  function inline(s, opts) {
    // s is raw text; escape first, then apply formatting on escaped text
    const codes = [];
    s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
    s = esc(s);
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => {
      src = src.replace(/&amp;/g, '&');
      if (!/^(data:image\/|blob:|https?:)/i.test(src)) return alt;
      return '<img alt="' + alt + '" src="' + esc(src) + '">';
    });
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, href) => {
      href = href.replace(/&amp;/g, '&');
      if (!/^(https?:|mailto:|tel:|#)/i.test(href)) return t;
      return '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + t + '</a>';
    });
    s = s.replace(/\[\[([^\]]+)\]\]/g, (_, t) => (opts && opts.wiki ? opts.wiki(t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")) : '<span class="wiki">' + t + '</span>'));
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>').replace(/(^|[^\w_])_([^_\s][^_]*)_(?!\w)/g, '$1<em>$2</em>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>').replace(/==([^=]+)==/g, '<mark>$1</mark>');
    s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => '<code>' + esc(codes[+i]) + '</code>');
    return s;
  }

  function toHtml(md, opts) {
    const lines = String(md || '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let i = 0;
    const isList = (l) => /^\s*([-*+]|\d+[.)])\s+/.test(l);
    while (i < lines.length) {
      const line = lines[i];
      if (/^```/.test(line)) {
        const buf = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
        i++;
        out.push('<pre><code>' + esc(buf.join('\n')) + '</code></pre>');
        continue;
      }
      let m;
      if ((m = /^(#{1,6})\s+(.*)$/.exec(line))) {
        const n = m[1].length;
        out.push('<h' + n + '>' + inline(m[2], opts) + '</h' + n + '>');
        i++;
        continue;
      }
      if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(line)) { out.push('<hr>'); i++; continue; }
      if (/^>\s?/.test(line)) {
        const buf = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
        out.push('<blockquote>' + toHtml(buf.join('\n'), opts) + '</blockquote>');
        continue;
      }
      if (/^\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\|?\s*:?-{2,}/.test(lines[i + 1])) {
        const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        const head = cells(line);
        i += 2;
        let h = '<table><thead><tr>' + head.map((c) => '<th>' + inline(c, opts) + '</th>').join('') + '</tr></thead><tbody>';
        while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) {
          h += '<tr>' + cells(lines[i]).map((c) => '<td>' + inline(c, opts) + '</td>').join('') + '</tr>';
          i++;
        }
        out.push(h + '</tbody></table>');
        continue;
      }
      if (isList(line)) {
        const ordered = /^\s*\d+[.)]/.test(line);
        const tag = ordered ? 'ol' : 'ul';
        let h = '<' + tag + '>';
        while (i < lines.length && isList(lines[i]) && /^\s*\d+[.)]/.test(lines[i]) === ordered) {
          let t = lines[i].replace(/^\s*([-*+]|\d+[.)])\s+/, '');
          const tm = /^\[( |x|X)\]\s+(.*)$/.exec(t);
          if (tm) h += '<li class="check' + (tm[1] !== ' ' ? ' done' : '') + '"><input type="checkbox" disabled' + (tm[1] !== ' ' ? ' checked' : '') + '> ' + inline(tm[2], opts) + '</li>';
          else h += '<li>' + inline(t, opts) + '</li>';
          i++;
        }
        out.push(h + '</' + tag + '>');
        continue;
      }
      if (!line.trim()) { i++; continue; }
      const buf = [];
      while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*([-*+]|\d+[.)])\s+)/.test(lines[i]) && !/^\|.*\|\s*$/.test(lines[i])) buf.push(lines[i++]);
      if (!buf.length) { buf.push(lines[i++]); }
      out.push('<p>' + buf.map((b) => inline(b, opts)).join('<br>') + '</p>');
    }
    return out.join('\n');
  }

  function fromHtml(html) {
    const doc = new DOMParser().parseFromString('<body>' + (html || '') + '</body>', 'text/html');
    const walk = (node, ctx) => {
      let s = '';
      node.childNodes.forEach((n) => {
        if (n.nodeType === 3) { s += n.textContent.replace(/\s+/g, ' '); return; }
        if (n.nodeType !== 1) return;
        const t = n.tagName.toLowerCase();
        const inner = () => walk(n, ctx);
        switch (t) {
          case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6':
            s += '\n\n' + '#'.repeat(+t[1]) + ' ' + inner().trim() + '\n\n'; break;
          case 'p': case 'div': s += '\n\n' + inner().trim() + '\n\n'; break;
          case 'br': s += '\n'; break;
          case 'hr': s += '\n\n---\n\n'; break;
          case 'strong': case 'b': { const x = inner(); s += x.trim() ? '**' + x + '**' : x; break; }
          case 'em': case 'i': { const x = inner(); s += x.trim() ? '*' + x + '*' : x; break; }
          case 's': case 'del': case 'strike': s += '~~' + inner() + '~~'; break;
          case 'code': s += '`' + n.textContent + '`'; break;
          case 'pre': s += '\n\n```\n' + n.textContent.replace(/\n$/, '') + '\n```\n\n'; break;
          case 'a': s += '[' + inner() + '](' + (n.getAttribute('href') || '') + ')'; break;
          case 'img': s += '![' + (n.getAttribute('alt') || '') + '](' + (n.getAttribute('src') || '') + ')'; break;
          case 'blockquote': s += '\n\n' + inner().trim().split('\n').map((l) => '> ' + l).join('\n') + '\n\n'; break;
          case 'ul': case 'ol': {
            let k = 1;
            s += '\n\n';
            n.childNodes.forEach((li) => {
              if (li.nodeType !== 1) return;
              const cb = li.querySelector('input[type=checkbox]');
              const prefix = t === 'ol' ? k++ + '. ' : '- ';
              const check = cb || li.classList.contains('check') || li.hasAttribute('data-checked') ? (cb ? (cb.checked || cb.hasAttribute('checked')) : li.dataset.checked === 'true') ? '[x] ' : '[ ] ' : '';
              s += prefix + check + walk(li, ctx).trim().replace(/\n+/g, ' ') + '\n';
            });
            s += '\n';
            break;
          }
          case 'table': {
            const rows = Array.from(n.querySelectorAll('tr')).map((tr) => Array.from(tr.children).map((c) => walk(c, ctx).trim().replace(/\|/g, '\\|').replace(/\n/g, ' ')));
            if (rows.length) {
              s += '\n\n| ' + rows[0].join(' | ') + ' |\n|' + rows[0].map(() => ' --- ').join('|') + '|\n';
              rows.slice(1).forEach((r) => (s += '| ' + r.join(' | ') + ' |\n'));
              s += '\n';
            }
            break;
          }
          case 'input': break;
          default: s += inner();
        }
      });
      return s;
    };
    return walk(doc.body, {}).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  K.md = { toHtml, fromHtml, inline };
})();

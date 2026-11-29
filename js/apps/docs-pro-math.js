/* GSD Docs Pro: equations.
   An equation editor that takes LaTeX (and a few plain shortcuts like a/b, sqrt(x), x^2), shows a live
   preview, offers structure and symbol palettes, and inserts the equation as styled HTML with its source
   kept in data-tex, so it stays editable. The same parse tree is turned into Office Math (OMML) for .docx
   export and MathML for .odt export. Display equations can be numbered. */
(function () {
  'use strict';
  const DP = K.dp, U = K.util, UI = K.ui, esc = U.esc;
  const M = (DP.math = {});

  DP.css('dp-math-css', `
.eq { font-family: 'Cambria Math', 'STIX Two Math', 'Latin Modern Math', 'Times New Roman', serif; white-space: nowrap; display: inline-block; vertical-align: middle; line-height: 1.2; padding: 0 2px; }
.eq-d { display: flex; justify-content: center; align-items: center; margin: 10px 0; position: relative; }
.eq-d .eq { font-size: 1.15em; }
.eq-d .eq-no { position: absolute; right: 0; font-family: inherit; }
.eq i { font-style: italic; } .eq .op { padding: 0 .22em; } .eq .pu { padding-right: .18em; }
.eq .fr { display: inline-flex; flex-direction: column; vertical-align: middle; text-align: center; margin: 0 .1em; }
.eq .fr > span { display: block; padding: 0 .15em; } .eq .fr > .fn { border-bottom: .06em solid currentColor; }
.eq .fr.sm { font-size: .8em; }
.eq .sq { display: inline-flex; align-items: stretch; } .eq .sq > .rs { font-size: 1.1em; align-self: center; } .eq .sq > .rb { border-top: .06em solid currentColor; padding: .08em .1em 0; }
.eq .sq > .ri { font-size: .6em; align-self: flex-start; margin-right: -.4em; }
.eq .ss { display: inline-flex; flex-direction: column; vertical-align: middle; font-size: .72em; line-height: 1.05; margin-left: .05em; }
.eq sup, .eq sub { font-size: .72em; }
.eq .lo { display: inline-flex; flex-direction: column; align-items: center; vertical-align: middle; margin: 0 .15em; }
.eq .lo > .bg { font-size: 1.6em; line-height: 1; } .eq .lo > .lim { font-size: .68em; line-height: 1.1; }
.eq .fe { display: inline-flex; align-items: center; } .eq .fe > .fl { font-size: 1.3em; transform: scaleY(1.35); padding: 0 .05em; }
.eq .mx { display: inline-grid; vertical-align: middle; column-gap: .9em; row-gap: .15em; text-align: center; padding: 0 .2em; }
.eq .ac { display: inline-flex; flex-direction: column; align-items: center; vertical-align: bottom; line-height: .9; } .eq .ac > .am { font-size: .8em; height: .5em; }
.eq .ol { border-top: .06em solid currentColor; } .eq .ul { border-bottom: .06em solid currentColor; }
.eq .tx { font-style: normal; font-family: inherit; }
.doc-editor .eq[data-tex] { cursor: pointer; border-radius: 3px; } .doc-editor .eq[data-tex]:hover { background: rgba(47,91,234,.08); }
.dp-eq-pal { display: flex; flex-wrap: wrap; gap: 3px; margin: 4px 0; } .dp-eq-pal button { min-width: 30px; height: 28px; border: 1px solid var(--line,#ddd); background: var(--surface,#fff); border-radius: 4px; cursor: pointer; font-family: 'Cambria Math', serif; font-size: 15px; padding: 0 5px; }
.dp-eq-pal button:hover { border-color: #2f5bea; }
.dp-eq-prev { min-height: 64px; border: 1px solid var(--line,#ddd); border-radius: 6px; display: flex; align-items: center; justify-content: center; padding: 10px; font-size: 20px; background: #fff; color: #111; }
`);

  /* ---------- symbol tables ---------- */
  const SYM = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ϵ', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ', rho: 'ρ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ', phi: 'ϕ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
    infty: '∞', partial: '∂', nabla: '∇', hbar: 'ℏ', ell: 'ℓ', Re: 'ℜ', Im: 'ℑ', aleph: 'ℵ', emptyset: '∅', forall: '∀', exists: '∃', neg: '¬', prime: '′', degree: '°', angle: '∠', triangle: '△', ldots: '…', cdots: '⋯', vdots: '⋮', ddots: '⋱', dots: '…',
    mathbb_R: 'ℝ', mathbb_N: 'ℕ', mathbb_Z: 'ℤ', mathbb_Q: 'ℚ', mathbb_C: 'ℂ',
  };
  const OPS = {
    pm: '±', mp: '∓', times: '×', div: '÷', cdot: '⋅', ast: '∗', star: '⋆', circ: '∘', bullet: '∙', oplus: '⊕', otimes: '⊗', cap: '∩', cup: '∪', setminus: '∖', wedge: '∧', vee: '∨', land: '∧', lor: '∨',
    leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', approx: '≈', equiv: '≡', sim: '∼', simeq: '≃', cong: '≅', propto: '∝', ll: '≪', gg: '≫', in: '∈', notin: '∉', ni: '∋', subset: '⊂', supset: '⊃', subseteq: '⊆', supseteq: '⊇', perp: '⊥', parallel: '∥', mid: '∣',
    to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔', Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', implies: '⟹', iff: '⟺', mapsto: '↦', uparrow: '↑', downarrow: '↓', therefore: '∴', because: '∵',
  };
  const BIG = { sum: '∑', prod: '∏', coprod: '∐', int: '∫', iint: '∬', iiint: '∭', oint: '∮', bigcup: '⋃', bigcap: '⋂', bigoplus: '⨁', bigotimes: '⨂' };
  const FUNCS = 'sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh log ln lg exp lim max min sup inf det dim gcd deg arg ker Pr mod'.split(' ');
  const ACC = { hat: '^', widehat: '^', bar: '¯', overline: '¯', vec: '→', overrightarrow: '→', dot: '˙', ddot: '¨', tilde: '~', widetilde: '~', underline: '_' };
  const FENCE = { '(': '(', ')': ')', '[': '[', ']': ']', '\\{': '{', '\\}': '}', '{': '{', '}': '}', '|': '|', '\\|': '‖', '.': '', '\\langle': '⟨', '\\rangle': '⟩', '\\lfloor': '⌊', '\\rfloor': '⌋', '\\lceil': '⌈', '\\rceil': '⌉', langle: '⟨', rangle: '⟩', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', lvert: '|', rvert: '|' };
  M.SYM = SYM; M.OPS = OPS; M.BIG = BIG;

  /* ---------- plain shortcuts → LaTeX ---------- */
  M.fromPlain = (s) => {
    let t = String(s);
    t = t.replace(/sqrt\(([^()]*)\)/g, '\\sqrt{$1}');
    t = t.replace(/\(([^()]+)\)\s*\/\s*\(([^()]+)\)/g, '\\frac{$1}{$2}');
    t = t.replace(/(^|[^\\\w}])([A-Za-z0-9.]+)\s*\/\s*([A-Za-z0-9.]+)/g, '$1\\frac{$2}{$3}');
    t = t.replace(/<=/g, '\\leq ').replace(/>=/g, '\\geq ').replace(/!=/g, '\\neq ').replace(/->/g, '\\to ').replace(/\+-/g, '\\pm ');
    return t;
  };

  /* ---------- tokenizer and parser ---------- */
  const tokenize = (src) => {
    const out = []; let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (c === '\\') { const m = /^\\([A-Za-z]+|.)/.exec(src.slice(i)); out.push({ k: 'cmd', v: m[1] }); i += m[0].length; }
      else if (/\s/.test(c)) { i++; out.push({ k: 'sp' }); }
      else if (/[0-9.]/.test(c)) { const m = /^[0-9]*\.?[0-9]+|^[0-9]+\.?/.exec(src.slice(i)); out.push({ k: 'num', v: m[0] }); i += m[0].length; }
      else if (/[A-Za-z]/.test(c)) { out.push({ k: 'id', v: c }); i++; }
      else { out.push({ k: 'ch', v: c }); i++; }
    }
    return out;
  };
  M.parse = (src) => {
    const toks = tokenize(String(src || '')); let p = 0;
    const peek = () => { while (toks[p] && toks[p].k === 'sp') p++; return toks[p]; };
    const next = () => { const t = peek(); p++; return t; };
    const group = () => { const t = peek(); if (!t) return { t: 'row', c: [] }; if (t.k === 'ch' && t.v === '{') { next(); const r = row(['}']); next(); return r; } return atom(); };
    const fenceTok = () => { const t = next(); if (!t) return ''; if (t.k === 'cmd') return FENCE['\\' + t.v] != null ? FENCE['\\' + t.v] : FENCE[t.v] != null ? FENCE[t.v] : t.v; return FENCE[t.v] != null ? FENCE[t.v] : t.v; };
    const textArg = () => { const t = peek(); if (t && t.k === 'ch' && t.v === '{') { next(); let depth = 1, s = ''; while (p < toks.length) { const k = toks[p++]; if (k.k === 'ch' && k.v === '{') depth++; if (k.k === 'ch' && k.v === '}' && --depth === 0) break; s += k.k === 'sp' ? ' ' : k.k === 'cmd' ? '\\' + k.v : k.v; } return s; } const k = next(); return k ? k.v : ''; };
    const scripts = (base) => {
      let sub = null, sup = null;
      for (;;) { const t = peek(); if (!t || t.k !== 'ch') break; if (t.v === '_' && !sub) { next(); sub = group(); } else if (t.v === '^' && !sup) { next(); sup = group(); } else if (t.v === "'" ) { next(); sup = sup ? { t: 'row', c: [sup, { t: 'id', v: '′', up: 1 }] } : { t: 'id', v: '′', up: 1 }; } else break; }
      if (!sub && !sup) return base;
      if (base.t === 'big' || (base.t === 'fn' && base.lim)) { base.sub = sub; base.sup = sup; return base; }
      return { t: 'ss', b: base, sub, sup };
    };
    const atom = () => {
      const t = next(); if (!t) return null;
      if (t.k === 'num') return { t: 'num', v: t.v };
      if (t.k === 'id') return { t: 'id', v: t.v };
      if (t.k === 'ch') {
        if (t.v === '{') { const r = row(['}']); next(); return r; }
        if ('+-=<>*/:,;!'.includes(t.v)) return { t: 'op', v: t.v === '-' ? '−' : t.v === '*' ? '∗' : t.v, p: ',;!'.includes(t.v) };
        return { t: 'ch', v: t.v };
      }
      const v = t.v;
      if (v === 'frac' || v === 'dfrac' || v === 'tfrac' || v === 'cfrac') return { t: 'frac', n: group(), d: group(), sm: v === 'tfrac' };
      if (v === 'binom') return { t: 'fence', l: '(', r: ')', c: { t: 'frac', n: group(), d: group(), nobar: 1 } };
      if (v === 'sqrt') { let idx = null; const q = peek(); if (q && q.k === 'ch' && q.v === '[') { next(); idx = row([']']); next(); } return { t: 'sqrt', c: group(), idx }; }
      if (v === 'left') { const l = fenceTok(); const c = row(['\\right']); next(); const r = fenceTok(); return { t: 'fence', l, r, c }; }
      if (v === 'text' || v === 'mathrm' || v === 'textrm' || v === 'operatorname') return { t: v === 'operatorname' ? 'fn' : 'text', v: textArg() };
      if (v === 'mathbf' || v === 'boldsymbol') return { t: 'style', s: 'b', c: group() };
      if (v === 'mathit') return { t: 'style', s: 'i', c: group() };
      if (v === 'mathbb') { const a = textArg(); return { t: 'id', v: SYM['mathbb_' + a] || a, up: 1 }; }
      if (v === 'mathcal' || v === 'mathscr') { const a = textArg(); return { t: 'id', v: a.replace(/[A-Z]/g, (c) => String.fromCodePoint(0x1d49c + c.charCodeAt(0) - 65)), up: 1 }; }
      if (ACC[v]) return { t: 'acc', a: v, c: group() };
      if (v === 'begin') { const env = textArg(); const rows = [[]]; let cell = []; for (;;) { const q = peek(); if (!q) break; if (q.k === 'cmd' && q.v === 'end') { next(); textArg(); break; } if (q.k === 'ch' && q.v === '&') { next(); rows[rows.length - 1].push({ t: 'row', c: cell }); cell = []; continue; } if (q.k === 'cmd' && q.v === '\\') { next(); rows[rows.length - 1].push({ t: 'row', c: cell }); cell = []; rows.push([]); continue; } const a = scripts(atom()); if (a) cell.push(a); } rows[rows.length - 1].push({ t: 'row', c: cell }); if (rows.length > 1 && rows[rows.length - 1].length === 1 && !rows[rows.length - 1][0].c.length) rows.pop(); const br = { pmatrix: ['(', ')'], bmatrix: ['[', ']'], Bmatrix: ['{', '}'], vmatrix: ['|', '|'], Vmatrix: ['‖', '‖'], cases: ['{', ''] }[env]; const mx = { t: 'mx', rows, env }; return br ? { t: 'fence', l: br[0], r: br[1], c: mx } : mx; }
      if (BIG[v]) return { t: 'big', v: BIG[v], name: v };
      if (FUNCS.includes(v)) return { t: 'fn', v, lim: /^(lim|max|min|sup|inf|det|gcd|Pr)$/.test(v) };
      if (OPS[v]) return { t: 'op', v: OPS[v] };
      if (SYM[v]) return { t: 'id', v: SYM[v], up: /^[A-Z]|infty|partial|nabla|emptyset|forall|exists|neg|dots|ldots|cdots|vdots|ddots|prime|degree|angle|triangle/.test(v) ? 1 : 0 };
      if (v === ',' || v === ';' || v === ':' || v === ' ' || v === 'quad' || v === 'qquad' || v === '!') return { t: 'sp', w: { ',': 0.17, ':': 0.22, ';': 0.28, ' ': 0.25, quad: 1, qquad: 2, '!': -0.17 }[v] };
      if (v === '{' || v === '}' || v === '%' || v === '$' || v === '#' || v === '&' || v === '_') return { t: 'ch', v };
      if (v === '\\') return { t: 'sp', w: 0 };
      return { t: 'text', v: '\\' + v };
    };
    const row = (stops) => {
      const c = [];
      for (;;) {
        const t = peek(); if (!t) break;
        if (stops && ((t.k === 'ch' && stops.includes(t.v)) || (t.k === 'cmd' && stops.includes('\\' + t.v)))) break;
        if (t.k === 'ch' && t.v === '}' ) { next(); continue; }
        if (t.k === 'cmd' && t.v === 'right') break;
        const a = atom(); if (!a) break; c.push(scripts(a));
      }
      /* \over style infix is not supported; a lone / stays an operator */
      return { t: 'row', c };
    };
    return row(null);
  };

  /* ---------- HTML rendering ---------- */
  const H = (n) => {
    if (!n) return '';
    switch (n.t) {
      case 'row': return n.c.map(H).join('');
      case 'num': return esc(n.v);
      case 'id': return n.up ? esc(n.v) : '<i>' + esc(n.v) + '</i>';
      case 'ch': return esc(n.v);
      case 'op': return n.p ? '<span class="pu">' + esc(n.v) + '</span>' : '<span class="op">' + esc(n.v) + '</span>';
      case 'text': return '<span class="tx">' + esc(n.v) + '</span>';
      case 'fn': return '<span class="tx">' + esc(n.v) + '</span>' + (n.sub || n.sup ? '' : '&#8202;');
      case 'sp': return n.w > 0 ? '<span style="display:inline-block;width:' + n.w + 'em"></span>' : n.w < 0 ? '<span style="margin-left:' + n.w + 'em"></span>' : '';
      case 'style': return n.s === 'b' ? '<b>' + H(n.c) + '</b>' : '<i>' + H(n.c) + '</i>';
      case 'frac': return '<span class="fr' + (n.sm ? ' sm' : '') + '"><span class="' + (n.nobar ? '' : 'fn') + '">' + H(n.n) + '</span><span>' + H(n.d) + '</span></span>';
      case 'sqrt': return '<span class="sq">' + (n.idx ? '<span class="ri">' + H(n.idx) + '</span>' : '') + '<span class="rs">√</span><span class="rb">' + H(n.c) + '</span></span>';
      case 'ss': { const base = H(n.b); if (n.sub && n.sup) return base + '<span class="ss"><span>' + H(n.sup) + '</span><span>' + H(n.sub) + '</span></span>'; return base + (n.sup ? '<sup>' + H(n.sup) + '</sup>' : '<sub>' + H(n.sub) + '</sub>'); }
      case 'big': return '<span class="lo">' + (n.sup ? '<span class="lim">' + H(n.sup) + '</span>' : '') + '<span class="bg">' + n.v + '</span>' + (n.sub ? '<span class="lim">' + H(n.sub) + '</span>' : '') + '</span>';
      case 'fence': return '<span class="fe"><span class="fl">' + esc(n.l) + '</span>' + H(n.c) + '<span class="fl">' + esc(n.r) + '</span></span>';
      case 'mx': { const cols = Math.max(...n.rows.map((r) => r.length)); return '<span class="mx" style="grid-template-columns:repeat(' + cols + ',auto)' + (n.env === 'cases' ? ';text-align:left' : '') + '">' + n.rows.map((r) => r.map((c) => '<span>' + H(c) + '</span>').join('') + '<span></span>'.repeat(cols - r.length)).join('') + '</span>'; }
      case 'acc': return n.a === 'overline' || n.a === 'bar' && n.c.c && n.c.c.length > 1 ? '<span class="ol">' + H(n.c) + '</span>' : n.a === 'underline' ? '<span class="ul">' + H(n.c) + '</span>' : '<span class="ac"><span class="am">' + ACC[n.a] + '</span><span>' + H(n.c) + '</span></span>';
      default: return '';
    }
  };
  /* fn with limits renders like a big operator */
  const fixFn = (n) => { if (!n || typeof n !== 'object') return n; if (n.t === 'fn' && (n.sub || n.sup)) return { t: 'lo2', v: n.v, sub: n.sub, sup: n.sup }; for (const k of ['c', 'n', 'd', 'b', 'sub', 'sup', 'idx']) if (n[k]) n[k] = Array.isArray(n[k]) ? n[k].map(fixFn) : fixFn(n[k]); if (n.rows) n.rows = n.rows.map((r) => r.map(fixFn)); return n; };
  const H2 = (n) => (n && n.t === 'lo2' ? '<span class="lo"><span class="tx">' + esc(n.v) + '</span>' + (n.sub ? '<span class="lim">' + H(n.sub) + '</span>' : '') + '</span>' : H(n));
  M.html = (tex) => { const tree = fixFn(M.parse(tex)); return '<span class="eq-in">' + render(tree) + '</span>'; };
  const render = (n) => { if (!n) return ''; if (n.t === 'lo2') return H2(n); if (n.t === 'row') return n.c.map(render).join(''); if (n.t === 'ss') { const b = render(n.b); if (n.sub && n.sup) return b + '<span class="ss"><span>' + render(n.sup) + '</span><span>' + render(n.sub) + '</span></span>'; return b + (n.sup ? '<sup>' + render(n.sup) + '</sup>' : '<sub>' + render(n.sub) + '</sub>'); } if (n.t === 'frac') return '<span class="fr' + (n.sm ? ' sm' : '') + '"><span class="' + (n.nobar ? '' : 'fn') + '">' + render(n.n) + '</span><span>' + render(n.d) + '</span></span>'; if (n.t === 'sqrt') return '<span class="sq">' + (n.idx ? '<span class="ri">' + render(n.idx) + '</span>' : '') + '<span class="rs">√</span><span class="rb">' + render(n.c) + '</span></span>'; if (n.t === 'fence') return '<span class="fe"><span class="fl">' + esc(n.l) + '</span>' + render(n.c) + '<span class="fl">' + esc(n.r) + '</span></span>'; if (n.t === 'big') return '<span class="lo">' + (n.sup ? '<span class="lim">' + render(n.sup) + '</span>' : '') + '<span class="bg">' + n.v + '</span>' + (n.sub ? '<span class="lim">' + render(n.sub) + '</span>' : '') + '</span>'; if (n.t === 'style') return n.s === 'b' ? '<b>' + render(n.c) + '</b>' : '<i>' + render(n.c) + '</i>'; if (n.t === 'mx') { const cols = Math.max(...n.rows.map((r) => r.length)); return '<span class="mx" style="grid-template-columns:repeat(' + cols + ',auto)' + (n.env === 'cases' ? ';text-align:left' : '') + '">' + n.rows.map((r) => r.map((c) => '<span>' + render(c) + '</span>').join('') + '<span></span>'.repeat(cols - r.length)).join('') + '</span>'; } if (n.t === 'acc') return n.a === 'overline' ? '<span class="ol">' + render(n.c) + '</span>' : n.a === 'underline' ? '<span class="ul">' + render(n.c) + '</span>' : '<span class="ac"><span class="am">' + ACC[n.a] + '</span><span>' + render(n.c) + '</span></span>'; return H(n); };
  /* linear text form, for alt text and plain-text export */
  M.text = (tex) => { const L = (n) => { if (!n) return ''; switch (n.t) { case 'row': return n.c.map(L).join(''); case 'frac': return '(' + L(n.n) + ')/(' + L(n.d) + ')'; case 'sqrt': return (n.idx ? '(' + L(n.idx) + ')' : '') + '√(' + L(n.c) + ')'; case 'ss': return L(n.b) + (n.sub ? '_' + wrapL(n.sub) : '') + (n.sup ? '^' + wrapL(n.sup) : ''); case 'big': case 'lo2': return (n.v || '') + (n.sub ? '_' + wrapL(n.sub) : '') + (n.sup ? '^' + wrapL(n.sup) : '') + ' '; case 'fence': return n.l + L(n.c) + n.r; case 'mx': return n.rows.map((r) => r.map(L).join(' & ')).join('; '); case 'acc': return L(n.c) + ACC[n.a]; case 'style': return L(n.c); case 'op': return n.p ? n.v + ' ' : ' ' + n.v + ' '; case 'fn': return n.v + ' '; case 'sp': return n.w > 0.5 ? ' ' : ''; default: return n.v || ''; } }; const wrapL = (n) => { const s = L(n); return s.length > 1 ? '(' + s + ')' : s; }; return L(fixFn(M.parse(tex))).replace(/\s+/g, ' ').trim(); };

  /* ---------- Office Math (OMML) for .docx ---------- */
  const xe = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const mr = (t, plain) => '<m:r>' + (plain ? '<m:rPr><m:sty m:val="p"/></m:rPr>' : '') + '<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/></w:rPr><m:t xml:space="preserve">' + xe(t) + '</m:t></m:r>';
  const O = (n) => {
    if (!n) return '';
    switch (n.t) {
      case 'row': return n.c.map(O).join('');
      case 'num': case 'ch': return mr(n.v);
      case 'id': return mr(n.v, n.up);
      case 'op': return mr(n.v);
      case 'text': return mr(n.v, true);
      case 'fn': return mr(n.v, true);
      case 'sp': return n.w > 0 ? mr(n.w >= 1 ? ' ' : ' ') : '';
      case 'style': return O(n.c);
      case 'frac': return '<m:f>' + (n.nobar ? '<m:fPr><m:type m:val="noBar"/></m:fPr>' : n.sm ? '<m:fPr><m:type m:val="lin"/></m:fPr>' : '') + '<m:num>' + O(n.n) + '</m:num><m:den>' + O(n.d) + '</m:den></m:f>';
      case 'sqrt': return '<m:rad>' + (n.idx ? '' : '<m:radPr><m:degHide m:val="1"/></m:radPr>') + '<m:deg>' + (n.idx ? O(n.idx) : '') + '</m:deg><m:e>' + O(n.c) + '</m:e></m:rad>';
      case 'ss': return n.sub && n.sup ? '<m:sSubSup><m:e>' + O(n.b) + '</m:e><m:sub>' + O(n.sub) + '</m:sub><m:sup>' + O(n.sup) + '</m:sup></m:sSubSup>' : n.sup ? '<m:sSup><m:e>' + O(n.b) + '</m:e><m:sup>' + O(n.sup) + '</m:sup></m:sSup>' : '<m:sSub><m:e>' + O(n.b) + '</m:e><m:sub>' + O(n.sub) + '</m:sub></m:sSub>';
      case 'big': return '<m:nary><m:naryPr><m:chr m:val="' + n.v + '"/>' + (/int/.test(n.name) ? '<m:limLoc m:val="subSup"/>' : '<m:limLoc m:val="undOvr"/>') + (n.sub ? '' : '<m:subHide m:val="1"/>') + (n.sup ? '' : '<m:supHide m:val="1"/>') + '</m:naryPr><m:sub>' + O(n.sub) + '</m:sub><m:sup>' + O(n.sup) + '</m:sup><m:e></m:e></m:nary>';
      case 'lo2': return '<m:func><m:fName><m:limLow><m:e>' + mr(n.v, true) + '</m:e><m:lim>' + O(n.sub) + '</m:lim></m:limLow></m:fName><m:e></m:e></m:func>';
      case 'fence': return '<m:d><m:dPr><m:begChr m:val="' + xe(n.l) + '"/><m:endChr m:val="' + xe(n.r) + '"/></m:dPr><m:e>' + O(n.c) + '</m:e></m:d>';
      case 'mx': return '<m:m>' + n.rows.map((r) => '<m:mr>' + r.map((c) => '<m:e>' + O(c) + '</m:e>').join('') + '</m:mr>').join('') + '</m:m>';
      case 'acc': return n.a === 'overline' || n.a === 'underline' ? '<m:bar><m:barPr><m:pos m:val="' + (n.a === 'overline' ? 'top' : 'bot') + '"/></m:barPr><m:e>' + O(n.c) + '</m:e></m:bar>' : '<m:acc><m:accPr><m:chr m:val="' + { hat: '̂', widehat: '̂', bar: '̅', vec: '⃗', overrightarrow: '⃗', dot: '̇', ddot: '̈', tilde: '̃', widetilde: '̃' }[n.a] + '"/></m:accPr><m:e>' + O(n.c) + '</m:e></m:acc>';
      default: return '';
    }
  };
  M.omml = (tex) => '<m:oMath>' + O(fixFn(M.parse(tex))) + '</m:oMath>';

  /* ---------- MathML for .odt and HTML export ---------- */
  const ML = (n) => {
    if (!n) return '<mrow/>';
    switch (n.t) {
      case 'row': return '<mrow>' + n.c.map(ML).join('') + '</mrow>';
      case 'num': return '<mn>' + xe(n.v) + '</mn>';
      case 'id': return n.up ? '<mi mathvariant="normal">' + xe(n.v) + '</mi>' : '<mi>' + xe(n.v) + '</mi>';
      case 'ch': case 'op': return '<mo>' + xe(n.v) + '</mo>';
      case 'text': return '<mtext>' + xe(n.v) + '</mtext>';
      case 'fn': return '<mi>' + xe(n.v) + '</mi>';
      case 'sp': return n.w > 0 ? '<mspace width="' + n.w + 'em"/>' : '';
      case 'style': return '<mstyle mathvariant="' + (n.s === 'b' ? 'bold' : 'italic') + '">' + ML(n.c) + '</mstyle>';
      case 'frac': return '<mfrac' + (n.nobar ? ' linethickness="0"' : '') + '>' + ML(n.n) + ML(n.d) + '</mfrac>';
      case 'sqrt': return n.idx ? '<mroot>' + ML(n.c) + ML(n.idx) + '</mroot>' : '<msqrt>' + ML(n.c) + '</msqrt>';
      case 'ss': return n.sub && n.sup ? '<msubsup>' + ML(n.b) + ML(n.sub) + ML(n.sup) + '</msubsup>' : n.sup ? '<msup>' + ML(n.b) + ML(n.sup) + '</msup>' : '<msub>' + ML(n.b) + ML(n.sub) + '</msub>';
      case 'big': { const o = '<mo largeop="true">' + n.v + '</mo>'; const lim = /int/.test(n.name) ? ['msubsup', 'msub', 'msup'] : ['munderover', 'munder', 'mover']; return n.sub && n.sup ? '<' + lim[0] + '>' + o + ML(n.sub) + ML(n.sup) + '</' + lim[0] + '>' : n.sub ? '<' + lim[1] + '>' + o + ML(n.sub) + '</' + lim[1] + '>' : n.sup ? '<' + lim[2] + '>' + o + ML(n.sup) + '</' + lim[2] + '>' : o; }
      case 'lo2': return '<munder><mi>' + xe(n.v) + '</mi>' + ML(n.sub) + '</munder>';
      case 'fence': return '<mrow><mo fence="true">' + xe(n.l) + '</mo>' + ML(n.c) + '<mo fence="true">' + xe(n.r) + '</mo></mrow>';
      case 'mx': return '<mtable>' + n.rows.map((r) => '<mtr>' + r.map((c) => '<mtd>' + ML(c) + '</mtd>').join('') + '</mtr>').join('') + '</mtable>';
      case 'acc': return n.a === 'underline' ? '<munder>' + ML(n.c) + '<mo>_</mo></munder>' : '<mover accent="true">' + ML(n.c) + '<mo>' + { hat: '^', widehat: '^', bar: '¯', overline: '¯', vec: '→', overrightarrow: '→', dot: '˙', ddot: '¨', tilde: '~', widetilde: '~' }[n.a] + '</mo></mover>';
      default: return '';
    }
  };
  M.mathml = (tex, display) => '<math xmlns="http://www.w3.org/1998/Math/MathML"' + (display ? ' display="block"' : '') + '>' + ML(fixFn(M.parse(tex))) + '</math>';

  /* ---------- markup in the document ---------- */
  M.markup = (tex, display, numbered) => {
    const inner = '<span class="eq" contenteditable="false" data-tex="' + esc(tex) + '"' + (display ? ' data-display="1"' : '') + ' title="' + esc(M.text(tex)) + '">' + M.html(tex) + '</span>';
    return display ? '<div class="eq-d"' + (numbered ? ' data-eqno="1"' : '') + '>' + inner + (numbered ? '<span class="eq-no" contenteditable="false">(#)</span>' : '') + '</div>' : inner;
  };
  M.renumber = () => { const e = DP.ed(); if (!e) return; let n = 0; e.querySelectorAll('.eq-d[data-eqno]').forEach((d) => { n++; d.id = d.id || 'eqn-' + n; let s = d.querySelector('.eq-no'); if (!s) { s = U.h('<span class="eq-no" contenteditable="false"></span>'); d.appendChild(s); } s.textContent = '(' + n + ')'; }); };
  /* the rendered spans are rebuilt from data-tex whenever a document opens, so stored HTML can stay small and safe */
  M.refreshAll = () => { const e = DP.ed(); if (!e) return; e.querySelectorAll('.eq[data-tex]').forEach((q) => { const h = M.html(q.dataset.tex); if (q.innerHTML !== h) q.innerHTML = h; q.setAttribute('contenteditable', 'false'); }); M.renumber(); };

  /* ---------- the editor ---------- */
  const STRUCT = [['Fraction', '\\frac{a}{b}'], ['Script', 'x^{2}'], ['Subscript', 'x_{i}'], ['Both', 'x_{i}^{2}'], ['Root', '\\sqrt{x}'], ['nth root', '\\sqrt[n]{x}'], ['Sum', '\\sum_{i=1}^{n}'], ['Integral', '\\int_{a}^{b}'], ['Product', '\\prod_{i=1}^{n}'], ['Limit', '\\lim_{x \\to \\infty}'], ['Brackets', '\\left( x \\right)'], ['Matrix 2×2', '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}'], ['Cases', 'f(x) = \\begin{cases} 1 & x > 0 \\\\ 0 & x \\leq 0 \\end{cases}'], ['Accent', '\\hat{x}'], ['Vector', '\\vec{v}'], ['Bar', '\\overline{x}'], ['Function', '\\sin\\theta'], ['Text', '\\text{if }']];
  const PRESETS = [['Area of a circle', 'A = \\pi r^{2}'], ['Quadratic formula', 'x = \\frac{-b \\pm \\sqrt{b^{2} - 4ac}}{2a}'], ['Pythagorean theorem', 'a^{2} + b^{2} = c^{2}'], ['Binomial theorem', '(x + a)^{n} = \\sum_{k=0}^{n} \\binom{n}{k} x^{k} a^{n-k}'], ['Expansion of a sum', '(1 + x)^{n} = 1 + \\frac{nx}{1!} + \\frac{n(n-1)x^{2}}{2!} + \\cdots'], ['Fourier series', 'f(x) = a_{0} + \\sum_{n=1}^{\\infty} \\left( a_{n} \\cos \\frac{n\\pi x}{L} + b_{n} \\sin \\frac{n\\pi x}{L} \\right)'], ['Taylor expansion', 'e^{x} = 1 + \\frac{x}{1!} + \\frac{x^{2}}{2!} + \\frac{x^{3}}{3!} + \\cdots'], ['Trig identity', '\\sin^{2}\\alpha + \\cos^{2}\\alpha = 1'], ['Normal distribution', 'f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}} e^{-\\frac{1}{2}\\left(\\frac{x-\\mu}{\\sigma}\\right)^{2}}'], ['Euler identity', 'e^{i\\pi} + 1 = 0']];
  const GROUPS = { 'Basic maths': ['pm', 'mp', 'times', 'div', 'cdot', 'neq', 'approx', 'equiv', 'leq', 'geq', 'll', 'gg', 'propto', 'infty', 'partial', 'nabla', 'circ', 'degree', 'prime'], 'Greek': ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta', 'lambda', 'mu', 'nu', 'xi', 'pi', 'rho', 'sigma', 'tau', 'phi', 'chi', 'psi', 'omega', 'Gamma', 'Delta', 'Theta', 'Lambda', 'Pi', 'Sigma', 'Phi', 'Psi', 'Omega'], 'Sets and logic': ['in', 'notin', 'subset', 'subseteq', 'supset', 'cup', 'cap', 'setminus', 'emptyset', 'forall', 'exists', 'neg', 'wedge', 'vee', 'therefore', 'because'], 'Arrows': ['to', 'leftarrow', 'leftrightarrow', 'Rightarrow', 'Leftarrow', 'Leftrightarrow', 'mapsto', 'uparrow', 'downarrow'], 'Dots': ['ldots', 'cdots', 'vdots', 'ddots'] };
  M.editor = (tex, opts = {}) => new Promise((resolve) => {
    const body = U.h('<div style="width:680px"><div class="dp-sugg"><label>Equation <select class="inp" data-pre><option value="">Insert a common equation…</option>' + PRESETS.map((p, i) => '<option value="' + i + '">' + esc(p[0]) + '</option>').join('') + '</select></label><label><input type="checkbox" data-disp' + (opts.display !== false ? ' checked' : '') + '> On its own line</label><label><input type="checkbox" data-num' + (opts.numbered ? ' checked' : '') + '> Numbered</label></div><div class="dp-eq-pal" data-st></div><div style="display:flex;gap:6px;align-items:center;margin:4px 0"><select class="inp" data-grp>' + Object.keys(GROUPS).map((g) => '<option>' + g + '</option>').join('') + '</select><div class="dp-eq-pal" data-sym style="flex:1"></div></div><textarea class="inp" rows="3" style="width:100%;font-family:ui-monospace,monospace" spellcheck="false" placeholder="LaTeX, e.g. \\frac{a}{b}, or plain: (a+b)/(c), sqrt(x), x^2"></textarea><div class="dp-muted" style="margin:4px 0">Type LaTeX or simple text (a/b, sqrt(x), x^2, <=, ->). The preview updates as you type.</div><div class="dp-eq-prev"></div></div>');
    const ta = body.querySelector('textarea'), prev = body.querySelector('.dp-eq-prev');
    ta.value = tex || '';
    const ins = (s) => { const a = ta.selectionStart, b = ta.selectionEnd; const sel = ta.value.slice(a, b); let t = s; if (sel && /\{[a-z]\}/.test(s)) t = s.replace(/\{[a-z]\}/, '{' + sel + '}'); ta.value = ta.value.slice(0, a) + t + ta.value.slice(b); ta.focus(); const m = /\{[a-z]\}/.exec(t); const pos = a + (m && !sel ? m.index + 1 : t.length); ta.setSelectionRange(pos, m && !sel ? pos + 1 : pos); upd(); };
    STRUCT.forEach(([l, s]) => { const b = U.h('<button type="button" title="' + esc(s) + '"></button>'); b.innerHTML = '<span class="eq" style="font-size:13px">' + M.html(s) + '</span>'; b.setAttribute('aria-label', l); b.onclick = () => ins(s + ' '); body.querySelector('[data-st]').appendChild(b); });
    const grp = body.querySelector('[data-grp]'), sym = body.querySelector('[data-sym]');
    const drawSym = () => { sym.innerHTML = ''; GROUPS[grp.value].forEach((k) => { const b = U.h('<button type="button" title="\\' + k + '">' + (SYM[k] || OPS[k]) + '</button>'); b.onclick = () => ins('\\' + k + ' '); sym.appendChild(b); }); };
    grp.onchange = drawSym; drawSym();
    body.querySelector('[data-pre]').onchange = (ev) => { const p = PRESETS[+ev.target.value]; if (p) { ta.value = p[1]; upd(); } ev.target.value = ''; };
    const upd = () => { const t = M.fromPlain(ta.value); prev.innerHTML = ta.value.trim() ? '<span class="eq">' + M.html(t) + '</span>' : '<span class="dp-muted">Preview</span>'; };
    ta.oninput = upd; upd(); setTimeout(() => ta.focus(), 50);
    DP.dlg(opts.edit ? 'Edit equation' : 'Insert equation', body, [opts.edit ? { label: 'Delete', value: 'del' } : null, { label: 'Cancel', value: false }, { label: opts.edit ? 'Update' : 'Insert', primary: true, value: true }].filter(Boolean)).then((ok) => {
      if (ok === 'del') return resolve({ del: true });
      if (!ok || !ta.value.trim()) return resolve(null);
      resolve({ tex: M.fromPlain(ta.value.trim()), display: body.querySelector('[data-disp]').checked, numbered: body.querySelector('[data-num]').checked });
    });
  });
  M.insert = async (tex, opts) => {
    const r = tex ? Object.assign({ tex, display: false }, opts) : await M.editor('', { display: true }); if (!r) return;
    DP.restore();
    const html = M.markup(r.tex, r.display, r.numbered);
    if (DP.obj && DP.obj.put) DP.obj.put(r.display ? html : html + ' '); else DP.insertHtml(html + '&nbsp;');
    M.renumber(); DP.fire();
  };
  M.edit = async (q) => {
    const d = q.closest('.eq-d');
    const r = await M.editor(q.dataset.tex, { edit: true, display: !!d, numbered: !!(d && d.dataset.eqno) }); if (!r) return;
    if (r.del) { (d || q).remove(); M.renumber(); DP.fire(); return; }
    const n = U.h(M.markup(r.tex, r.display, r.numbered));
    (d || q).replaceWith(n); M.renumber(); DP.fire();
  };
  /* convert the selected text (LaTeX or plain) into an equation */
  M.convertSelection = () => { const s = getSelection(); const t = s.toString().trim(); if (!t) return UI.toast('Select the text of an equation first'); const tex = M.fromPlain(t.replace(/^\$+|\$+$/g, '')); DP.save && DP.save(); s.deleteFromDocument(); M.insert(tex, { display: /^\$\$/.test(t) }); };
  /* convert every $...$ and $$...$$ in the document */
  M.convertDollars = () => {
    const e = DP.ed(); let n = 0;
    DP.textNodes(e).forEach((tn) => {
      if (tn.parentElement.closest('.eq,code,pre')) return;
      const re = /\$\$([^$]+)\$\$|\$([^$\n]+)\$/g; let m; const parts = []; let last = 0;
      while ((m = re.exec(tn.data))) { parts.push(document.createTextNode(tn.data.slice(last, m.index))); parts.push(U.h(M.markup(m[1] || m[2], !!m[1]))); last = re.lastIndex; n++; }
      if (!parts.length) return; parts.push(document.createTextNode(tn.data.slice(last)));
      const f = document.createDocumentFragment(); parts.forEach((x) => f.appendChild(x)); tn.replaceWith(f);
    });
    M.renumber(); DP.fire(); UI.toast(n ? n + ' equation' + (n > 1 ? 's' : '') + ' converted' : 'No $…$ equations found');
  };

  DP.onEditor((e) => {
    M.refreshAll();
    e.addEventListener('click', (ev) => { const q = ev.target.closest('.eq[data-tex]'); if (q && e.contains(q) && ev.detail === 2) { ev.preventDefault(); M.edit(q); } });
    e.addEventListener('dblclick', (ev) => { const q = ev.target.closest('.eq[data-tex]'); if (q && e.contains(q)) { ev.preventDefault(); ev.stopPropagation(); } }, true);
  });
  DP.key('alt+=', () => M.insert());

  DP.cat('math', 'Equations', 'sigma');
  DP.feature('math', 'Insert equation… (Alt+=)', 'sigma', () => M.insert());
  DP.feature('math', 'Convert selected text to an equation', 'sigma', () => M.convertSelection());
  DP.feature('math', 'Convert all $…$ LaTeX in the document', 'sigma', () => M.convertDollars());
  DP.feature('math', 'Renumber equations', 'hash', () => { M.renumber(); DP.fire(); });
  DP.feature('math', 'Ink equation (handwriting)', 'pen', () => DP.dlg('Ink equation', U.h('<div style="max-width:460px"><p>Recognising handwritten maths needs a recognition model that GSD does not include, and GSD never sends your writing to a server.</p><p>Use <b>Insert equation</b> and type it, or draw it as ink with <b>Draw with ink</b>.</p></div>')));
})();

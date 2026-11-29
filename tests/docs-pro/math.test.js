const H=require('./harness');
(async()=>{const T=await H.open();const {p,ok,newDoc,caretIn,html}=T;
await newDoc('<p>Before $x^2+y^2=r^2$ and $$\\frac{a}{b}$$ after.</p><p>Here</p>','Math');
const parse=await p.evaluate(()=>{const M=K.dp.math;return {h:M.html('x = \\frac{-b \\pm \\sqrt{b^{2} - 4ac}}{2a}'),t:M.text('\\sum_{i=1}^{n} i^2'),o:M.omml('\\frac{1}{2}+\\sqrt[3]{x}+\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}'),m:M.mathml('\\int_0^1 x\\,dx',true),p:M.fromPlain('(a+b)/(c) + sqrt(x) <= 3')};});
ok('quadratic renders fraction and root',/class="fr"/.test(parse.h)&&/class="sq"/.test(parse.h)&&/±/.test(parse.h),parse.h.slice(0,120));
ok('linear text',parse.t==='∑_(i = 1)^n i^2',parse.t);
ok('OMML: fraction, radical with degree, matrix in brackets',/<m:f>/.test(parse.o)&&/<m:rad><m:deg>/.test(parse.o)&&/<m:d><m:dPr><m:begChr m:val="\("/.test(parse.o)&&/<m:m><m:mr>/.test(parse.o),parse.o.slice(0,200));
ok('MathML integral',/<msubsup><mo largeop="true">∫/.test(parse.m)&&/display="block"/.test(parse.m));
ok('plain shortcuts',parse.p.includes('\\frac{a+b}{c}')&&parse.p.includes('\\sqrt{x}')&&parse.p.includes('\\leq'),parse.p);
await p.evaluate(()=>K.dp.math.convertDollars());
let h=await html();ok('$…$ converted to equations',(h.match(/class="eq"/g)||[]).length===2&&/class="eq-d"/.test(h)&&!/\$/.test(h));
await caretIn('p','Here',4);
await p.evaluate(()=>K.dp.math.insert('E=mc^2',{display:true,numbered:true}));
await p.evaluate(()=>K.dp.math.insert('a+b',{display:true,numbered:true}));
h=await html();ok('numbered equations',/\(1\)/.test(h)&&/\(2\)/.test(h));
const san=await p.evaluate(()=>K.util.sanitizeHtml(K.dp.ed().innerHTML));ok('equations survive the sanitizer',/data-tex="E=mc\^2"/.test(san)&&/data-eqno/.test(san));
// editor UI
await p.keyboard.press('Alt+=');await p.waitForTimeout(300);
const dlg=await p.evaluate(()=>!!document.querySelector('.dp-eq-prev'));ok('Alt+= opens the editor',dlg);
if(dlg){await p.fill('.dp-eq-prev ~ textarea, .modal textarea, textarea[placeholder^="LaTeX"]','sqrt(x)/2');await p.waitForTimeout(100);ok('live preview',await p.evaluate(()=>/class="sq"/.test(document.querySelector('.dp-eq-prev').innerHTML)));await p.keyboard.press('Escape');}
await p.screenshot({path:require('os').tmpdir()+'/docspro-math.png'});
await T.done();})();

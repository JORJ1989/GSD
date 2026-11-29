const H=require('./harness');const fs=require('fs');const {execSync}=require('child_process');
(async()=>{const T=await H.open();const {p,ok,newDoc}=T;
const font='data:font/ttf;base64,'+fs.readFileSync('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf').toString('base64');
await newDoc('<h1>PDF Title</h1><p>Plain text with <a href="https://example.com">a link</a> and <a href="#sec2">jump</a>.</p><p style="font-family:\'Embedded Serif\';font-weight:700">Embedded font words</p><p>Ελληνικά Кириллица 漢字 العربية עברית</p><p style="background:#ffeb3b">Highlighted</p><table><tr><td>Cell A</td><td>Cell B</td></tr></table><h2 id="sec2">Second</h2><p>End 😀</p>','PDF test');
await p.evaluate((f)=>{K.dp.patch({fonts:[{family:'Embedded Serif',weight:'700',style:'normal',data:f,size:1}],layout:{size:'A4',margins:[96,96,96,96],watermark:'DRAFT'}});K.dp.refs.fonts.apply();},font);
await p.waitForTimeout(600);
const b64=await p.evaluate(async()=>{const blob=await K.dp.pdfx.pdf(K.dp.doc(),{});const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s);});
fs.writeFileSync('/tmp/out.pdf',Buffer.from(b64,'base64'));
let q='';try{q=execSync('qpdf --check /tmp/out.pdf 2>&1').toString();}catch(e){q=e.stdout.toString();}
ok('qpdf finds no errors',/No syntax or stream encoding errors/.test(q),q.slice(0,400));
const txt=execSync('pdftotext -layout /tmp/out.pdf - 2>&1').toString();
ok('text is extractable',/PDF Title/.test(txt)&&/Plain text with a link and jump/.test(txt)&&/Embedded font words/.test(txt)&&/Cell A/.test(txt),txt.slice(0,500));
ok('other scripts extractable',/Ελληνικά/.test(txt)&&/Кириллица/.test(txt)&&/漢字/.test(txt)&&/العربية|ةيبرعلا/.test(txt),txt);
const fonts=execSync('pdffonts /tmp/out.pdf 2>&1').toString();
ok('embedded font is a real CID font',/DejaVuSerif-Bold\s+CID TrueType\s+Identity-H\s+yes/.test(fonts),fonts);
ok('other fonts as Type 3 glyphs',/Type 3/.test(fonts));
const raw=fs.readFileSync('/tmp/out.pdf','latin1');
ok('links and bookmarks',/\/URI \(https:\/\/example.com\)/.test(raw)&&/\/Dest \[/.test(raw)&&/\/Outlines/.test(raw));
let png='';try{execSync('pdftoppm -r 60 -f 1 -l 1 -png /tmp/out.pdf /tmp/pdfpage');png='ok';}catch(e){png=e.message;}
ok('renders',png==='ok',png);
// ODT and XPS
const odt=await p.evaluate(async()=>{const b=await K.dp.pdfx.odt(K.dp.doc());const u=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s);});
fs.writeFileSync('/tmp/out.odt',Buffer.from(odt,'base64'));
let lo='';try{execSync('cd /tmp && rm -f out.txt && timeout 120 soffice --headless --convert-to txt:Text out.odt >/dev/null 2>&1');lo=fs.readFileSync('/tmp/out.txt','utf8');}catch(e){lo='ERR '+e.message;}
ok('LibreOffice opens the ODT',/PDF Title/.test(lo)&&/Cell A/.test(lo)&&/Embedded font words/.test(lo),lo.slice(0,300));
const xps=await p.evaluate(async()=>{const b=await K.dp.pdfx.xps(K.dp.doc(),{dpi:96});return b.size;});
ok('XPS made',xps>5000,xps);
await T.done();})();

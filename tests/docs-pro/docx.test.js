const H=require('./harness');const fs=require('fs');const {execSync}=require('child_process');
(async()=>{const T=await H.open();const {p,ok,newDoc}=T;
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAEklEQVR42mP8z8DwnwEJMDKgAQBMJQMA0Z7l5wAAAABJRU5ErkJggg==';
const html=`<h1>Report</h1><p style="text-align:center">Centered <b>bold</b> <i>ital</i> <span style="color:#c62828;font-size:20px;font-family:Georgia">red</span> <mark>hi</mark> <a href="https://example.com">link</a> H<sub>2</sub>O x<sup>2</sup></p>
<ul><li>One<ul><li>Nested</li></ul></li><li>Two</li></ul><ol start="3"><li>Three</li><li>Four</li></ol>
<table><tr><th>A</th><th>B</th><th>C</th></tr><tr><td colspan="2">wide</td><td rowspan="2">tall</td></tr><tr><td>x</td><td>y</td></tr></table>
<p>Pic <img src="${png}" width="40" height="40" alt="dot"> and note<sup class="docw-ref" data-note="footnote1"><a href="#footnote-1">1</a></sup>.</p>
<p>Tracked <ins class="tc-ins" data-a="Ann" data-t="1700000000000" data-tc="c1">added</ins> <del class="tc-del" data-a="Bob" data-t="1700000000000" data-tc="c2">gone</del> and <span class="cm" data-cm="cm1">commented</span>.</p>
<p>Field <span class="dp-fld" contenteditable="false" data-field="DATE \\@ &quot;yyyy&quot;">2024</span> eq <span class="eq" data-tex="\\frac{a}{b}+x^{2}">a/b</span> cc <span class="cc cc-drop" data-cc='{"type":"drop","title":"Pick","tag":"pk","items":["Red","Blue"],"value":"Blue"}' contenteditable="false">Blue</span> <span class="cc cc-check" data-cc='{"type":"check","checked":true}' contenteditable="false">☒</span></p>
<div class="tbx fl-obj" data-tb="t1" data-wrap="square" style="border:1px solid #555;background:#fff;width:200px;height:80px;float:left"><p>In a box</p></div><p>After box</p>
<hr class="docw-sb" data-sid="s2" style="break-after:page"><h2>Landscape part</h2><p>Second section <a class="docw-bm" id="mark" data-bm="mark"></a></p>
<div class="docw-footnotes"><p>Footnotes</p><p class="docw-note" id="footnote-1"><sup>1</sup> The footnote text.</p></div>`;
await newDoc(html,'Docx test');
await p.evaluate(()=>{K.dp.patch({comments:[{id:'cm1',a:'Cara',t:1700000000000,text:'Check this',replies:[{a:'Dan',t:1700000001000,text:'Done'}],done:true}],layout:{size:'A4',orient:'portrait',margins:[96,96,96,96],watermark:'DRAFT',pageColor:'#fffbe6'},sections:{main:{h:{odd:'<p>Head <span data-field="PAGE"></span></p>'},diffFirst:true},s2:{orient:'landscape',h:{odd:'<p>Land head</p>'}}}});});
const b64=await p.evaluate(async()=>{const d=K.dp.doc();const blob=await K.dp.docx.write(d);const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s);});
fs.writeFileSync('/tmp/out.docx',Buffer.from(b64,'base64'));ok('docx written',b64.length>2000);
// python-docx check
let py='';try{py=execSync(`python3 -c "
import docx,sys
d=docx.Document('/tmp/out.docx')
print('PARAS',len(d.paragraphs));print('TABLES',len(d.tables));print('SECTIONS',len(d.sections),d.sections[1].orientation)
print('TEXT','|'.join(p.text for p in d.paragraphs[:4]))
print('H1',d.paragraphs[0].style.name)
"`).toString();}catch(e){py='ERR '+e.message;}
ok('python-docx opens it',/PARAS/.test(py)&&/TABLES 1/.test(py)&&/SECTIONS 2 WD_ORIENTATION.LANDSCAPE|SECTIONS 2 LANDSCAPE/.test(py)&&/H1 Heading 1/.test(py),py);
let lo='';try{execSync('cd /tmp && rm -f out.txt && timeout 120 soffice --headless --convert-to txt:Text out.docx >/dev/null 2>&1');lo=fs.readFileSync('/tmp/out.txt','utf8');}catch(e){lo='ERR '+e.message;}
ok('LibreOffice reads text, list, table, note',/Centered bold ital red hi link H2O x2/.test(lo)&&/Nested/.test(lo)&&/wide/.test(lo),lo.slice(0,600));
// round trip through our reader
const r=await p.evaluate(async(b)=>{const bin=atob(b);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const r=await K.dp.docx.read(u.buffer,'x');return r;},b64);
const h=r.html;
ok('heading + formatting back',/<h1[^>]*>Report<\/h1>/.test(h)&&/<b>bold<\/b>/.test(h)&&/<i>ital<\/i>/.test(h)&&/color:#C62828/i.test(h)&&/Georgia/.test(h)&&/<mark>hi<\/mark>/.test(h)&&/href="https:\/\/example.com"/.test(h)&&/<sub>2<\/sub>/.test(h),h.slice(0,700));
ok('lists back (nested, start)',/<ul><li>One<ul><li>Nested<\/li><\/ul><\/li><li>Two<\/li><\/ul>/.test(h)&&/<ol start="3"><li>Three<\/li><li>Four<\/li><\/ol>/.test(h),h.match(/<[uo]l[\s\S]*?<\/[uo]l>(<\/li><li>Two<\/li><\/ul>)?/g));
ok('table merges back',/colspan="2"/.test(h)&&/rowspan="2"/.test(h)&&/<th[^>]*>A<\/th>/.test(h));
ok('picture back',/<img src="data:image\/png/.test(h)&&/width="40"/.test(h));
ok('footnote back',/docw-ref[^>]*data-note="footnote1"/.test(h)&&/docw-note[\s\S]*The footnote text/.test(h));
ok('tracked changes back',/<ins class="tc-ins" data-a="Ann"[^>]*>added<\/ins>/.test(h)&&/<del class="tc-del" data-a="Bob"[^>]*>gone<\/del>/.test(h));
ok('comment with reply and resolved',r.comments.length===1&&r.comments[0].a==='Cara'&&r.comments[0].replies.length===1&&r.comments[0].done===true&&/class="cm" data-cm="[^"]+">commented/.test(h),r.comments);
ok('field back',/class="dp-fld"[^>]*data-field="DATE \\@ &quot;yyyy&quot;"[^>]*>2024</.test(h),h.match(/dp-fld[^<]*</));
ok('equation back as LaTeX',/class="eq[^"]*" data-tex="\\frac\{a\}\{b\}\+x\^\{?2\}?"/.test(h)||/data-tex="\\frac\{a\}\{b\}\+x\^2"/.test(h),(h.match(/data-tex="[^"]*"/)||[])[0]);
ok('content controls back',/cc cc-drop[^>]*&quot;items&quot;:\[&quot;Red&quot;,&quot;Blue&quot;\]/.test(h)&&/cc cc-check/.test(h),(h.match(/class="cc[^>]*>/g)||[]).join(' '));
ok('text box back',/class="tbx[^>]*>[\s\S]*In a box/.test(h));
ok('section break + landscape + headers',/docw-sb/.test(h)&&r.order.length===2&&r.sections[r.order[1]].orient==='landscape'&&/Land head/.test(r.sections[r.order[1]].h.odd)&&/data-field="PAGE"/.test(r.sections.main.h.odd)&&r.sections.main.diffFirst===true,JSON.stringify(r.sections).slice(0,400));
ok('watermark and page colour',r.layout.watermark==='DRAFT'&&/fffbe6/i.test(r.layout.pageColor),r.layout);
ok('bookmark back',/data-bm="mark"/.test(h));
// import through the app path
const made=await p.evaluate(async(b)=>{const bin=atob(b);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const f=new File([u],'Round.docx');const r=await K.imp.read(f,'docs');const it=K.imp.create('docs',r)[0];return {c:(it.comments||[]).length,l:!!it.layout,s:Object.keys(it.sections||{}).length,html:/tc-ins/.test(it.html)&&/class="cm"/.test(it.html)&&/dp-fld/.test(it.html)};},b64);
ok('import keeps comments, layout, sections and markup',made.c===1&&made.l&&made.s===2&&made.html,made);
await T.done();})();

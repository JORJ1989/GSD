const H=require('./harness');
(async()=>{const T=await H.open();const {p,ok,newDoc,caretIn,html}=T;
await newDoc('<h1>Paper</h1><p>Claim one. Claim two.</p><p>End</p>','Refs');
const bib=`@article{lov43, author = {Lovelace, Ada and Babbage, Charles}, title = {Notes on the {Analytical} Engine}, journal = {Scientific Memoirs}, volume = {3}, number = {2}, pages = {666--731}, year = {1843}, doi = {10.1000/xyz}}
@book{tur50, author = {Alan M. Turing}, title = {Computing Machinery}, publisher = {Mind Press}, address = {Oxford}, year = 1950, edition = {2}}
@online{w3, author = {{World Wide Web Consortium}}, title = {HTML Standard}, url = {https://html.spec.whatwg.org}, year = {2024}}`;
const parsed=await p.evaluate((b)=>K.dp.refs.parseBibtex(b),bib);
ok('BibTeX parsed (authors, braces, en dash)',parsed.length===3&&parsed[0].authors==='Lovelace, Ada; Babbage, Charles'&&parsed[0].title==='Notes on the Analytical Engine'&&parsed[0].pages==='666–731'&&parsed[2].authors==='{World Wide Web Consortium}'&&parsed[1].year==='1950',parsed);
const ris=await p.evaluate(()=>K.dp.refs.parseRis('TY  - JOUR\r\nAU  - Hopper, Grace\r\nTI  - Compilers\r\nJO  - ACM\r\nPY  - 1952\r\nSP  - 1\r\nEP  - 9\r\nER  - \r\n'));ok('RIS parsed',ris[0].authors==='Hopper, Grace'&&ris[0].pages==='1–9'&&ris[0].type==='article');
await p.evaluate((b)=>{const R=K.dp.refs;R.parseBibtex(b).forEach(s=>R.add(Object.assign(s,{id:s.tag})));},bib);
await caretIn('p','one',3);await p.waitForTimeout(50);
await p.evaluate(()=>K.dp.refs.insertCitation({ids:['lov43'],page:'670'}));
await caretIn('p','two',3);await p.waitForTimeout(50);
await p.evaluate(()=>K.dp.refs.insertCitation({ids:['tur50','w3']}));
await caretIn('p:last-of-type','End',3);await p.waitForTimeout(50);
await p.evaluate(()=>K.dp.refs.insertBib());
let h=await html();const txt=await p.evaluate(()=>K.dp.ed().innerText);
ok('APA in-text citations',/\(Lovelace & Babbage, 1843, p\. 670\)/.test(txt)&&/\(Turing, 1950; World Wide Web Consortium, 2024\)/.test(txt),txt);
ok('APA reference list sorted with italics and DOI',/References/.test(txt)&&/Lovelace, A\., & Babbage, C\. \(1843\)\. Notes on the Analytical Engine\. Scientific Memoirs, 3\(2\), 666–731\. https:\/\/doi\.org\/10\.1000\/xyz/.test(txt)&&txt.indexOf('Lovelace, A.')<txt.indexOf('Turing, A. M.')&&/<i>Scientific Memoirs<\/i>/.test(h),txt.slice(txt.indexOf('References')));
const styles={mla:/\(Lovelace and Babbage 670\)/,chicago:/\(Lovelace and Babbage 1843, 670\)/,harvard:/\(Lovelace and Babbage, 1843, p\. 670\)/,ieee:/\[1, p\. 670\]/,vancouver:/\(1 p670\)/};
for(const [k,re] of Object.entries(styles)){await p.evaluate((k)=>{K.dp.patch({citeStyle:k});K.dp.refs.update();},k);const t=await p.evaluate(()=>K.dp.ed().innerText);ok('style '+k,re.test(t),t.slice(0,160));}
const ieeeBib=await p.evaluate(()=>{K.dp.patch({citeStyle:'ieee'});K.dp.refs.update();return K.dp.ed().querySelector('.dp-bib').innerText;});ok('IEEE numbered in citation order',/\[1\]\s*A\. Lovelace and C\. Babbage, “Notes on the Analytical Engine,” Scientific Memoirs, vol\. 3, no\. 2, pp\. 666–731, 1843\./.test(ieeeBib)&&ieeeBib.indexOf('[2]')<ieeeBib.indexOf('Turing')+5,ieeeBib);
const mlaBib=await p.evaluate(()=>{K.dp.patch({citeStyle:'mla'});K.dp.refs.update();return K.dp.ed().querySelector('.dp-bib').innerText;});ok('MLA works cited',/Works Cited/.test(mlaBib)&&/Lovelace, Ada, and Charles Babbage\. “Notes on the Analytical Engine\.” Scientific Memoirs, vol\. 3, no\. 2, 1843, pp\. 666–731\./.test(mlaBib),mlaBib);
// same author same year → a/b
const yy=await p.evaluate(()=>{const R=K.dp.refs;return R.years([{id:'a',authors:'Smith, J',year:'2020',title:'Beta'},{id:'b',authors:'Smith, J',year:'2020',title:'Alpha'}]);});ok('year suffixes',yy.a==='2020b'&&yy.b==='2020a',yy);
// chicago notes -> footnote
await p.evaluate(()=>{K.dp.patch({citeStyle:'chicagoNotes'});});await caretIn('p','one',0);await p.waitForTimeout(50);
await p.evaluate(()=>K.dp.refs.insertCitation({ids:['tur50'],page:'12'}));
const fn=await p.evaluate(()=>{const n=K.dp.ed().querySelector('.docw-footnotes');return n?n.innerText:'';});ok('Chicago notes become footnotes',/1\s*Turing, Computing Machinery, 12\./.test(fn),fn);
// bibtex export round trip
const rt=await p.evaluate(()=>{const R=K.dp.refs;return R.parseBibtex(R.toBibtex(R.list())).length;});ok('BibTeX export round trip',rt===3);
// TOA
await newDoc('<p>See Brown v. Board of Education, 347 U.S. 483 (1954). Later Brown v. Board again.</p><p>X</p>','TOA');
await p.evaluate(()=>{const e=K.dp.ed();const t=e.querySelector('p').firstChild;const r=document.createRange();r.setStart(t,4);r.setEnd(t,4+'Brown v. Board of Education, 347 U.S. 483 (1954)'.length);const s=getSelection();s.removeAllRanges();s.addRange(r);K.dp.range=r.cloneRange();});
await p.evaluate(()=>{const f=K.ui.form;K.ui.form=async()=>({long:'Brown v. Board of Education, 347 U.S. 483 (1954)',short:'Brown v. Board',cat:'Cases',all:true});return K.dp.refs.toa.mark().finally(()=>{K.ui.form=f;});});
ok('citations marked (long and short)',await p.evaluate(()=>K.dp.ed().querySelectorAll('.dp-ta').length===2));
await caretIn('p:last-of-type','X',1);await p.waitForTimeout(50);
await p.evaluate(()=>{const f=K.ui.form;K.ui.form=async()=>({cat:'All',passim:true});return K.dp.refs.toa.insert().finally(()=>{K.ui.form=f;});});
ok('table of authorities',await p.evaluate(()=>/Cases\s*Brown v\. Board of Education, 347 U\.S\. 483 \(1954\)\s*1/.test(K.dp.ed().querySelector('.dp-toa').innerText)));
// master document
const sub=await p.evaluate(()=>K.db.create('docs',{title:'Chapter 1',html:'<h2>Chapter 1</h2><p>Body of chapter one.</p>',text:''}).id);
await newDoc('<h1>Book</h1><p>Intro</p>','Master');await caretIn('p','Intro',5);await p.waitForTimeout(50);
await p.evaluate((id)=>K.dp.refs.masterDoc.place(id),sub);
ok('subdocument shown expanded',await p.evaluate(()=>/Body of chapter one/.test(K.dp.ed().innerText)));
ok('subdocument content not duplicated in storage',await p.evaluate(()=>{const c=K.dp.clean(K.dp.ed().innerHTML);return /data-subdoc/.test(c)&&!/Body of chapter one/.test(c);}));
ok('expand for export',await p.evaluate(()=>/Body of chapter one/.test(K.dp.refs.masterDoc.expandHtml(K.dp.clean(K.dp.ed().innerHTML)))));
await p.evaluate(()=>K.db.create('docs',{title:'x',html:'',text:''}));
// opentype
await p.evaluate(()=>{const e=K.dp.ed();const t=e.querySelector('h1').firstChild;const r=document.createRange();r.selectNodeContents(t);const s=getSelection();s.removeAllRanges();s.addRange(r);K.dp.range=r.cloneRange();});
await p.evaluate(()=>{const f=K.ui.form;K.ui.form=async()=>({spacing:2,pos:0,stretch:'100%',kern:'normal',lig:'all',numsp:'tabular-nums',numform:'oldstyle-nums',frac:'default',ss:'ss02',swash:false,caps:'small-caps'});return K.dp.refs.ot.dialog().finally(()=>{K.ui.form=f;});});
const ot=await p.evaluate(()=>K.util.sanitizeHtml(K.dp.ed().querySelector('h1').innerHTML));ok('OpenType features applied and kept',/letter-spacing: ?2pt/.test(ot)&&/font-variant-numeric: ?tabular-nums oldstyle-nums/.test(ot)&&/font-feature-settings: ?(&quot;|")ss02(&quot;|") 1/.test(ot)&&/small-caps/.test(ot),ot);
// font name table
const fam=await p.evaluate(async()=>{const name='Test Sans';const enc=[];for(const c of name)enc.push(0,c.charCodeAt(0));const nameTbl=new Uint8Array(6+12+enc.length);const dv=new DataView(nameTbl.buffer);dv.setUint16(2,1);dv.setUint16(4,18);dv.setUint16(6,3);dv.setUint16(12,1);dv.setUint16(14,enc.length);dv.setUint16(16,0);nameTbl.set(enc,18);const font=new Uint8Array(12+16+nameTbl.length);const fv=new DataView(font.buffer);fv.setUint16(4,1);font.set([110,97,109,101],12);fv.setUint32(20,28);fv.setUint32(24,nameTbl.length);font.set(nameTbl,28);return K.dp.refs.fonts.familyOf(font.buffer);});
ok('font family read from the name table',fam==='Test Sans',fam);
await T.done();})();

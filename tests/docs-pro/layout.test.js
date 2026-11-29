const H=require('./harness');
(async()=>{const T=await H.open();const {p,ok,newDoc,caretIn,html}=T;
const para=(n)=>'<p>'+('Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. ').repeat(n)+'</p>';
let body='<h1>Report</h1>';for(let i=0;i<14;i++)body+=para(3)+(i==5?'<h2>Section heading</h2>':'');
body+=para(40);
await newDoc(body,'Paged');await p.waitForTimeout(600);
let info=await p.evaluate(()=>({n:K.dp.layout.pages().length,view:K.dp.layout.view(),pl:!!document.querySelector('.doc-page[data-pl]'),pg:document.querySelectorAll('.dp-pages .dp-pg').length}));
ok('print layout on with several pages',info.pl&&info.n>=3&&info.pg===info.n,info);
// no block content in the dead zone between pages
const bad=await p.evaluate(()=>{const ed=document.querySelector('.view-docs .doc-editor');const eT=ed.getBoundingClientRect().top;const P=K.dp.layout.pages();const out=[];const rs=[];const w=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT);let tn;while((tn=w.nextNode())){if(!tn.data.trim())continue;const r=document.createRange();r.selectNodeContents(tn);rs.push(...r.getClientRects());}rs.forEach(x=>{if(!x.height)return;const t=x.top-eT,b=x.bottom-eT;const pg=P.find(pp=>t>=pp.top-1&&t<pp.top+pp.h+28);if(!pg){out.push(['nopage',t]);return;}if(t<pg.top+pg.dm.mt-1||b>pg.top+pg.h-pg.dm.mb+1)out.push([Math.round(t),Math.round(b),pg.i]);});return out;});
ok('no text lines in page margins or between pages',bad.length===0,bad.slice(0,6));
ok('long paragraph split by line (spacer added)',await p.evaluate(()=>document.querySelectorAll('.view-docs span.dp-gap').length>=1));
await p.waitForTimeout(500);const saved=await p.evaluate(()=>K.dp.doc().html);ok('spacers are not saved',!/dp-gap|data-dpt/.test(saved));
// heading kept with next
const hk=await p.evaluate(()=>{const h=document.querySelector('.view-docs .doc-editor h2');const n=h.nextElementSibling;const eT=document.querySelector('.view-docs .doc-editor').getBoundingClientRect().top;const P=K.dp.layout.pages();const pg=(el)=>{const t=el.getBoundingClientRect().top-eT;return P.findIndex(pp=>t>=pp.top-1&&t<pp.top+pp.h);};return [pg(h),pg(n)];});ok('heading on the same page as the next paragraph',hk[0]===hk[1],hk);
// typing re-paginates
const before=await p.evaluate(()=>K.dp.layout.pages().length);
await caretIn('h1','Report',6);await p.keyboard.press('Enter');for(let i=0;i<12;i++){await p.keyboard.type('Line '+i);await p.keyboard.press('Enter');}
await p.waitForTimeout(700);const after=await p.evaluate(()=>K.dp.layout.pages().length);ok('typing adds pages as you type',after>=before,[before,after]);
// header/footer + page numbers
await p.evaluate(()=>K.dp.layout.pageNumbers('bottom','center','of'));await p.waitForTimeout(400);
const ft=await p.evaluate(()=>Array.from(document.querySelectorAll('.dp-pages .dp-pg .hf.ft')).map(x=>x.textContent.trim()));ok('page X of Y in footers',ft[0]==='Page 1 of '+ft.length&&ft[1]==='Page 2 of '+ft.length,ft.slice(0,3));
await p.evaluate(()=>{const s=Object.assign({},K.dp.layout.sections());s.main=Object.assign({},s.main||{},{diffFirst:true,h:{odd:'<p>Odd header</p>',first:'<p>Title page</p>'}});K.dp.patch({sections:s});K.dp.layout.run();});
const hd=await p.evaluate(()=>Array.from(document.querySelectorAll('.dp-pages .dp-pg .hf.hd')).map(x=>x.textContent.trim()));ok('different first page header',hd[0]==='Title page'&&hd[1]==='Odd header',hd.slice(0,3));
// edit header by double click
const pos=await p.evaluate(()=>{document.querySelectorAll('.dp-pages .dp-pg')[1].scrollIntoView({block:'start'});const r=document.querySelectorAll('.dp-pages .dp-pg')[1].getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+40};});
await p.mouse.dblclick(pos.x,pos.y);await p.waitForTimeout(200);
ok('double-click opens header editing',await p.evaluate(()=>!!document.querySelector('.dp-hfed')));
await p.keyboard.type(' edited');await p.keyboard.press('Escape');await p.waitForTimeout(600);
const hd2=await p.evaluate(()=>K.dp.layout.sections().main.h.odd);ok('header edit saved',/Odd header(&nbsp;| )edited/.test(hd2),hd2);
// footnotes at page bottom
await newDoc('<p>Text with a note<sup class="docw-ref" data-note="footnote1"><a href="#footnote-1">1</a></sup> here.</p><div class="docw-footnotes"><p class="docw-note" id="footnote-1"><sup>1</sup> The footnote text.</p></div>','Notes');await p.waitForTimeout(500);
ok('footnote shown at the bottom of its page',await p.evaluate(()=>/The footnote text/.test(document.querySelector('.dp-pages .dp-pg .fn').textContent)));
// sections with landscape page
await newDoc('<p>Portrait page.</p><hr class="docw-sb" data-sid="sland" style="break-after:page"><p>Landscape page.</p>','Sections');
await p.evaluate(()=>{const s={sland:{orient:'landscape'}};K.dp.patch({sections:s});K.dp.layout.run();});
const secs=await p.evaluate(()=>K.dp.layout.pages().map(x=>[x.w,x.h,x.sid]));ok('section break makes a landscape page',secs.length===2&&secs[1][0]>secs[1][1]&&secs[0][0]<secs[0][1],secs);
const lp=await p.evaluate(()=>{const ps=document.querySelectorAll('.view-docs .doc-editor > p');const eT=document.querySelector('.view-docs .doc-editor').getBoundingClientRect().top;const P=K.dp.layout.pages();return ps[1].getBoundingClientRect().top-eT>=P[1].top;});ok('text after the break starts on the new page',lp);
// views
await p.evaluate(()=>K.dp.layout.setView('draft'));ok('draft view',await p.evaluate(()=>document.querySelector('.doc-page').classList.contains('dp-draft')&&!document.querySelector('.dp-pages')));
await p.evaluate(()=>K.dp.layout.setView('web'));ok('web view',await p.evaluate(()=>document.querySelector('.doc-page').classList.contains('dp-web')));
await p.evaluate(()=>K.dp.layout.setView('print'));
await p.evaluate(()=>K.dp.layout.split());ok('split window',await p.evaluate(()=>/Landscape/.test(document.querySelector('.dp-split').textContent)));await p.evaluate(()=>K.dp.layout.split());
// print building: booklet
await newDoc(body,'Booklet');await p.waitForTimeout(600);
const pr=await p.evaluate(async()=>{const r=await K.dp.layout.print({preview:true,perSheet:2,booklet:'all'});const sheets=r.querySelectorAll('.ps').length;const n=K.dp.layout.pages().length;return {sheets,n,txt:r.querySelectorAll('.pp').length};});
ok('booklet imposition',pr.sheets===Math.ceil(pr.n/4)*2&&pr.txt===pr.n,pr);
const one=await p.evaluate(async()=>{const r=await K.dp.layout.print({preview:true,range:'2-3'});return [r.querySelectorAll('.ps').length,r.querySelector('.pp').textContent.length>50];});ok('range printing',one[0]===2&&one[1],one);
await p.evaluate(()=>{document.getElementById('dp-print-root').innerHTML='';});
await p.screenshot({path:require('os').tmpdir()+'/docspro-layout.png'});
await T.done();})();

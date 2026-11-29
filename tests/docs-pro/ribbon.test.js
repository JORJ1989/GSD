const H=require('./harness');
(async()=>{const T=await H.open();const {p,ok,newDoc}=T;
await newDoc('<h1>T</h1><p>Hello world text</p>','Ribbon');
await p.waitForTimeout(400);
const miss=await p.evaluate(()=>K.dp.ribbon.missing());
ok('every ribbon button finds its feature',miss.length===0,miss.join(' | '));
const tabs=await p.evaluate(()=>Array.from(document.querySelectorAll('.view-docs .rb-tab[data-tab]')).map(t=>t.textContent));
ok('new tabs shown',['References','Mailings','Draw','Developer'].every(t=>tabs.includes(t)),tabs.join(','));
const errs=[];
for(const id of ['home','insert','layout','refs','mail','review','view','draw','dev']){
  const r=await p.evaluate((id)=>{const t=document.querySelector('.view-docs .rb-tab[data-tab="'+id+'"]');if(!t)return 'no tab';t.click();return document.querySelectorAll('.view-docs .rb-body .rb-grp').length;},id);
  if(typeof r!=='number'||r<2)errs.push(id+':'+r);
}
ok('every tab renders groups',!errs.length,errs.join(','));
// Track changes button toggles
await p.evaluate(()=>{document.querySelector('.view-docs .rb-tab[data-tab="review"]').click();});
const on=await p.evaluate(()=>{const btn=Array.from(document.querySelectorAll('.view-docs .rb-body button')).find(x=>/Track changes/.test(x.title||x.textContent));btn.click();return K.dp.tc.on();});
ok('Track changes button turns tracking on',on===true);
const v=await p.evaluate(()=>{const btn=Array.from(document.querySelectorAll('.view-docs .rb-body button')).find(x=>/No markup/.test(x.textContent));btn.click();return K.dp.tc.view();});
ok('markup view button',v==='none',v);
const fileItems=await p.evaluate(()=>K.ribbon.defs.docs.file().map(x=>x&&x.label).filter(Boolean));
ok('File menu has new exports',['Export as Word (.docx)','Export as PDF (any font)…','Export as OpenDocument (.odt)','Export as XPS'].every(l=>fileItems.includes(l)),fileItems.join(' | '));
// open a dialog via ribbon (Insert citation needs sources; use Page setup)
await p.evaluate(()=>{document.querySelector('.view-docs .rb-tab[data-tab="refs"]').click();const btn=Array.from(document.querySelectorAll('.view-docs .rb-body button')).find(x=>/Manage sources/.test(x.title||x.textContent));btn.click();});
await p.waitForTimeout(300);
ok('Manage sources opens its pane',await p.evaluate(()=>!!document.querySelector('[data-pane="sources"], .dp-pane')),'');
await T.done();})();

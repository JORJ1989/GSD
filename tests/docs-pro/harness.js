// Docs Pro test harness: opens GSD in headless Chrome with a fresh document.
// Run a suite with: node tests/docs-pro/<name>.test.js (set CHROME_PATH to use an installed Chrome).
// docx, doc and pdf also use LibreOffice (soffice), python-docx, qpdf and poppler (pdftotext, pdffonts, pdftoppm) to check the files with outside tools.
const path=require('path');const {chromium}=require('playwright');
exports.open=async(opts={})=>{
  const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-fake-ui-for-media-stream']});
  const ctx=await b.newContext({viewport:{width:1400,height:950},acceptDownloads:true});
  const p=await ctx.newPage();const errs=[];
  p.on('pageerror',e=>errs.push('pageerror: '+e.message));
  p.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.text()))errs.push('console: '+m.text())});
  p.on('dialog',d=>d.dismiss());
  await p.goto('file://'+path.resolve(opts.dir||path.join(__dirname,'..','..'),'index.html'));await p.waitForTimeout(1200);
  await p.evaluate(()=>{for(let i=0;i<5;i++)K.ui.closeTop();document.querySelectorAll('.gx-ov').forEach(x=>{const b=Array.from(x.querySelectorAll('button')).find(b=>/skip/i.test(b.textContent));b?b.click():x.remove();});});
  await p.evaluate(()=>{new MutationObserver(()=>document.querySelectorAll('.gx-ov').forEach(x=>x.remove())).observe(document.body,{childList:true,subtree:true});});
  const newDoc=async(html,title)=>{await p.evaluate(([h,t])=>{const d=K.db.create('docs',{title:t||'Test',html:h,text:''});location.hash='#/docs/'+d.id;},[html,title]);await p.waitForTimeout(700);await p.evaluate(()=>{for(let i=0;i<5;i++)K.ui.closeTop();document.querySelectorAll('.gx-ov').forEach(x=>x.remove());});};
  const results=[];const ok=(n,c,extra)=>{results.push([n,!!c]);console.log((c?'PASS ':'FAIL ')+n+(extra!==undefined?' :: '+(typeof extra==='string'?extra:JSON.stringify(extra)):''));};
  const caretIn=async(sel,text,off)=>p.evaluate(([sel,text,off])=>{const ed=document.querySelector('.view-docs .doc-editor');const el=ed.querySelector(sel);const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){const i=n.data.indexOf(text);if(i>=0){const r=document.createRange();r.setStart(n,i+off);r.collapse(true);ed.focus();const s=getSelection();s.removeAllRanges();s.addRange(r);return true;}}return false;},[sel,text,off]);
  const select=async(sel,text)=>p.evaluate(([sel,text])=>{const ed=document.querySelector('.view-docs .doc-editor');const el=ed.querySelector(sel);const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){const i=n.data.indexOf(text);if(i>=0){const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+text.length);ed.focus();const s=getSelection();s.removeAllRanges();s.addRange(r);return true;}}return false;},[sel,text]);
  const html=()=>p.evaluate(()=>document.querySelector('.view-docs .doc-editor').innerHTML);
  const done=async()=>{ok('no page errors',errs.length===0,errs.slice(0,5).join(' | '));await b.close();const f=results.filter(r=>!r[1]).length;console.log('\n'+(results.length-f)+'/'+results.length+' passed');process.exitCode=f?1:0;};
  return {b,p,errs,newDoc,ok,caretIn,select,html,done,ctx};
};

const H=require('./harness');
(async()=>{const T=await H.open();const {p,ok,newDoc,caretIn,select,html}=T;
await newDoc('<p>The quick brown fox jumps.</p><p>Second paragraph here.</p>');
// track changes typing
await p.evaluate(()=>K.dp.tc.setOn(true));await p.waitForTimeout(200);
await caretIn('p','quick',5);await p.keyboard.type(' red');await p.waitForTimeout(100);
let h=await html();ok('typing is tracked as one insertion',/<ins class="tc-ins"[^>]*>(&nbsp;| )red<\/ins>/.test(h),h.slice(0,200));
await caretIn('p','fox',3);await p.keyboard.press('Backspace');await p.keyboard.press('Backspace');await p.waitForTimeout(100);
h=await html();ok('backspace marks deletion',/f<del class="tc-del"[^>]*>ox<\/del>/.test(h),h.slice(0,260));
// backspace inside own insertion truly deletes
await caretIn('ins','red',3);await p.keyboard.press('Backspace');await p.waitForTimeout(80);
h=await html();ok('backspace in own insertion removes text',/>(&nbsp;| )re<\/ins>/.test(h),h.slice(0,200));
// selection + type = replace tracked
await select('p:nth-child(2)','Second');await p.keyboard.type('First');await p.waitForTimeout(80);
h=await html();ok('replacing selected text marks deletion and insertion',/<del[^>]*>Second<\/del>/.test(h)&&/<ins[^>]*>First<\/ins>/.test(h),h.slice(200,520));
// bold tracked
await select('p:nth-child(2)','paragraph');await p.keyboard.press('Control+b');await p.waitForTimeout(80);
h=await html();ok('formatting with Ctrl+B is tracked',/tc-fmt/.test(h),h.slice(200,700));
const n=await p.evaluate(()=>K.dp.tc.list().length);ok('change list counts',n>=4,n);
// reject all → original text
await p.evaluate(()=>K.dp.tc.resolveAll(false));await p.waitForTimeout(100);
const txt=await p.evaluate(()=>document.querySelector('.view-docs .doc-editor').innerText.replace(/\s+/g,' ').trim());
ok('reject all restores the original',txt==='The quick brown fox jumps. Second paragraph here.',txt);
// accept flow
await caretIn('p','jumps',5);await p.keyboard.type(' high');await p.evaluate(()=>K.dp.tc.resolveAll(true));
h=await html();ok('accept all keeps the text without marks',/jumps(&nbsp;| )high/.test(h)&&!/tc-ins/.test(h),h.slice(0,200));
// saved html has no transient attrs, and doc saved
await p.waitForTimeout(500);const saved=await p.evaluate(()=>K.dp.doc().html);ok('document saved',/high/.test(saved));
// view modes
await p.evaluate(()=>K.dp.tc.setView('simple'));ok('simple markup class',await p.evaluate(()=>document.querySelector('.doc-editor').classList.contains('tc-simple')));
await p.evaluate(()=>K.dp.tc.setView('all'));
// pane renders
await p.evaluate(()=>K.dp.tc.pane());ok('reviewing pane opens',await p.evaluate(()=>!!document.querySelector('.dp-pane[data-pane=changes]')));
// comments
await p.evaluate(()=>K.dp.tc.setOn(false));
await select('p','quick');await p.evaluate(()=>K.dp.cm.add('Is this @You right?'));await p.waitForTimeout(150);
h=await html();ok('comment anchor inserted',/<span class="cm[^"]*" data-cm="cm/.test(h));
let cms=await p.evaluate(()=>K.dp.cm.all());ok('comment stored',cms.length===1&&cms[0].text.includes('right'),cms);
await p.evaluate(()=>{const c=K.dp.cm.all()[0];K.dp.cm.edit(c.id,null,x=>{x.replies=[{id:'r1',a:'Ana',t:new Date().toISOString(),text:'Yes'}];});});
await p.evaluate(()=>{const c=K.dp.cm.all()[0];K.dp.cm.edit(c.id,null,x=>{x.done=true;});});
cms=await p.evaluate(()=>K.dp.cm.all());ok('reply and resolve',cms[0].replies.length===1&&cms[0].done);
ok('comments pane shows thread',await p.evaluate(()=>{const p=document.querySelector('.dp-pane[data-pane=comments] .dp-card');return !!p&&/Yes/.test(p.textContent);}));
// old-style comment conversion
await newDoc('<p>Hello <span class="doc-comment" title="old note" style="background-color:#ffe8a3">world</span></p>');
cms=await p.evaluate(()=>K.dp.cm.all());ok('old inline notes become comments',cms.length===1&&cms[0].text==='old note',cms);
// compare
const cmp=await p.evaluate(()=>K.dp.compareHtml('<p>The cat sat on the mat.</p><p>Gone para.</p><p>Same.</p>','<p>The black cat sat on a mat.</p><p>Same.</p><p>New one.</p>','Bob'));
ok('compare marks word changes',/<ins[^>]*>black /.test(cmp.html)||/<ins[^>]*>black<\/ins>/.test(cmp.html),cmp.html);
ok('compare marks deleted and inserted paragraphs',/<del[^>]*>Gone para\.<\/del>/.test(cmp.html)&&/<ins[^>]*>New one\.<\/ins>/.test(cmp.html));
const cmpText=await p.evaluate((h)=>{const b=document.createElement('div');b.innerHTML=h;b.querySelectorAll('del').forEach(n=>n.remove());return b.textContent;},cmp.html);
ok('compare: accepting gives the revised text',cmpText==='The black cat sat on a mat.Same.New one.',cmpText);
const rej=await p.evaluate((h)=>{const b=document.createElement('div');b.innerHTML=h;b.querySelectorAll('ins').forEach(n=>n.remove());return b.textContent;},cmp.html);
ok('compare: rejecting gives the original text',rej==='The cat sat on the mat.Gone para.Same.',rej);
// combine
const comb=await p.evaluate(()=>K.dp.combineHtml('<p>Alpha beta gamma.</p><p>Delta.</p>',[{html:'<p>Alpha BETA gamma.</p><p>Delta.</p>',author:'A'},{html:'<p>Alpha beta gamma delta.</p><p>Delta.</p><p>Extra.</p>',author:'B'}]));
const acc=await p.evaluate((h)=>{const b=document.createElement('div');b.innerHTML=h;b.querySelectorAll('del').forEach(n=>n.remove());return b.textContent;},comb);
ok('combine merges both reviewers',acc==='Alpha BETA gamma delta.Delta.Extra.',acc+' || '+comb);
ok('combine keeps authors',/data-a="A"/.test(comb)&&/data-a="B"/.test(comb));
// encryption
await newDoc('<p>Top secret plan.</p>','Secret');
await p.evaluate(()=>{const s=K.ui.form;K.ui.form=async()=>({a:'pass1234',b:'pass1234'});return K.dp.enc.set().finally(()=>{K.ui.form=s;});});await p.waitForTimeout(600);
let d=await p.evaluate(()=>K.dp.doc());ok('encrypted: no plain text stored',d.html===''&&d.text===''&&d.enc&&d.enc.ct&&!JSON.stringify(d).includes('Top secret'),{html:d.html,enc:!!d.enc});
await caretIn('p','plan',4);await p.keyboard.type(' B');await p.waitForTimeout(1200);
d=await p.evaluate(()=>K.dp.doc());ok('edits stay encrypted',d.html===''&&!JSON.stringify(d).includes('plan B'));
// decrypt with fresh state
const dec=await p.evaluate(async()=>{const d=K.dp.doc();return (await K.dp.enc.open(d.enc,'pass1234')).html;});ok('decrypts with the password',/plan(&nbsp;| )B/.test(dec),dec);
const bad=await p.evaluate(async()=>{try{await K.dp.enc.open(K.dp.doc().enc,'nope');return 'opened';}catch(e){return 'refused';}});ok('wrong password refused',bad==='refused');
// restrict editing: read-only with exception
await newDoc('<p>Locked text and free text.</p>','Restricted');
await select('p','free');await p.evaluate(()=>K.dp.rx.exception());
await p.evaluate(()=>{const s=K.ui.form;K.ui.form=async()=>({mode:'readonly',a:'',b:''});return K.dp.rx.start().finally(()=>{K.ui.form=s;});});await p.waitForTimeout(200);
await caretIn('p','Locked',2);await p.keyboard.type('ZZ');await caretIn('.rx-ok','free',2);await p.keyboard.type('YY');await p.waitForTimeout(100);
h=await html();ok('restricted: protected text unchanged, exception editable',!/ZZ/.test(h)&&/frYYee/.test(h),h);
await p.evaluate(()=>K.dp.rx.stop());
// signatures
await newDoc('<p>Contract body.</p>','Contract');
await p.evaluate(async()=>{const f=K.ui.form,m=K.ui.modal;K.ui.form=async()=>({name:'Test Signer',title:'CEO',email:''});K.ui.modal=async(o)=>{if(/^Sign as/.test(o.title))return true;return m(o);};try{await K.dp.sig.sign(null);}finally{K.ui.form=f;K.ui.modal=m;}});await p.waitForTimeout(300);
d=await p.evaluate(()=>K.dp.doc());ok('signature stored and doc final',(d.signatures||[]).length===1&&d.final);
let v=await p.evaluate(async()=>K.dp.sig.verify(K.dp.doc(),K.dp.doc().signatures[0]));ok('signature verifies',v.ok&&v.trusted,v);
await p.evaluate(()=>{const ed=document.querySelector('.view-docs .doc-editor');ed.innerHTML=ed.innerHTML.replace('Contract','Changed');});
v=await p.evaluate(async()=>K.dp.sig.verify(K.dp.doc(),K.dp.doc().signatures[0]));ok('signature invalid after a change',!v.ok);
await T.done();})();

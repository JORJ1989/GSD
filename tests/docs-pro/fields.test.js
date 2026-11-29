const H=require('./harness');
(async()=>{const T=await H.open();const {p,ok,newDoc,caretIn,html}=T;
await newDoc('<p>Intro <a id="bm-price" class="docw-bm" data-bm="price"></a>42 dollars</p><table><tbody><tr><td>10</td><td>x</td></tr><tr><td>20</td><td>y</td></tr><tr><td id="sumcell"></td><td>z</td></tr></tbody></table><p>End</p>','Fields');
const r=await p.evaluate(async()=>{const F=K.dp.fields;const ev=(c,n)=>F.evaluate(c,n,{vars:{},seq:{}});return {
 date:await ev('DATE \\@ "yyyy-MM-dd"'),roman:await ev('= 14 \\* ROMAN'),card:await ev('= 21 \\* CardText'),ord:await ev('= 3 \\* Ordinal'),num:await ev('= 1234.5 \\# "$#,##0.00"'),
 iff:await ev('IF 5 > 3 "big" "small"'),ifw:await ev('IF "Smith" = "S*" "yes" "no"'),nested:await ev('IF { = 2 + 2 } = 4 "four" "other"'),
 sum:await ev('= SUM(ABOVE)',document.getElementById('sumcell')),ref:await ev('REF price'),bmexpr:await ev('= price * 2'),q:await ev('QUOTE "Hi there" \\* Upper'),
 err:await ev('= 2 +* 3'),sym:await ev('SYMBOL 9733')};});
ok('date picture',/^\d{4}-\d\d-\d\d$/.test(r.date),r.date);ok('roman, card text, ordinal',r.roman==='XIV'&&r.card==='twenty-one'&&r.ord==='3rd',r);
ok('numeric picture',r.num==='$1,234.50',r.num);ok('IF numeric, wildcard and nested',r.iff==='big'&&r.ifw==='yes'&&r.nested==='four',r);
ok('= SUM(ABOVE) in a table',r.sum==='30',r.sum);ok('REF and bookmark in formula',r.ref==='42 dollars'&&r.bmexpr==='84',[r.ref,r.bmexpr]);ok('QUOTE with Upper, SYMBOL',r.q==='HI THERE'&&r.sym==='★');ok('syntax errors reported',/Syntax Error/.test(r.err),r.err);
await caretIn('p:last-of-type','End',3);await p.waitForTimeout(50);
await p.evaluate(async()=>{const F=K.dp.fields;await F.insertCode('SEQ Figure');await F.insertCode('SEQ Figure');await F.insertCode('SEQ Figure');});
let h=await html();ok('SEQ numbers in order',/data-field="SEQ Figure">1<.*>2<.*>3</.test(h),h.slice(-400));
await p.evaluate(async()=>{await K.dp.fields.insertCode('NUMPAGES');});
await p.evaluate(()=>K.dp.fields.toggleCodes());ok('Alt+F9 shows codes',await p.evaluate(()=>getComputedStyle(document.querySelector('.view-docs .dp-fld'),'::before').content.includes('SEQ')));await p.evaluate(()=>K.dp.fields.toggleCodes());
await p.evaluate(()=>{const f=document.querySelectorAll('.view-docs .dp-fld')[0];f.textContent='9';f.setAttribute('data-lock','1');});
await p.evaluate(()=>K.dp.fields.update(null,{quiet:true}));ok('locked field kept, others updated',await p.evaluate(()=>{const f=document.querySelectorAll('.view-docs .dp-fld');return f[0].textContent==='9'&&f[1].textContent==='2';}));
// content controls
await caretIn('p:last-of-type','End',0);await p.waitForTimeout(50);
await p.evaluate(async()=>{const C=K.dp.cc;await C.insert('text',{title:'Name',tag:'name',ph:'Your name'});await C.insert('check',{tag:'agree'});await C.insert('drop',{tag:'colour',items:['Red','Blue']});await C.insert('date',{tag:'when',fmt:'d MMMM yyyy'});});
await p.click('.view-docs .cc-text');await p.keyboard.type('Ada');await p.waitForTimeout(100);
await p.click('.view-docs .cc-check');
await p.evaluate(()=>{K.dp.cc.setValue(document.querySelector('.view-docs .cc-drop'),'Blue');K.dp.cc.setValue(document.querySelector('.view-docs .cc-date'),'2026-03-05');});
const data=await p.evaluate(()=>K.dp.cc.data());ok('form data collected',data.name==='Ada'&&data.agree===true&&data.colour==='Blue'&&data.when==='2026-03-05',data);
ok('date shown in its format',await p.evaluate(()=>document.querySelector('.view-docs .cc-date').textContent==='5 March 2026'));
await p.evaluate(async()=>{await K.dp.cc.insert('rep',{tag:'items'});});await p.click('.view-docs .cc-add');ok('repeating section adds items',await p.evaluate(()=>document.querySelectorAll('.view-docs .cc-rep > .cc-item').length===2));
ok('add-item button is not saved',await p.evaluate(()=>!/cc-add/.test(K.dp.clean(K.dp.ed().innerHTML))));
const san=await p.evaluate(()=>K.util.sanitizeHtml(K.dp.ed().innerHTML));ok('fields and controls survive the sanitizer',/data-cc=/.test(san)&&/data-field="SEQ Figure"/.test(san)&&/data-lock/.test(san));
// forms protection: typing outside a control is refused
await p.evaluate(()=>K.dp.cc.fillMode());await caretIn('p:last-of-type','End',1);await p.waitForTimeout(50);await p.keyboard.type('Q');ok('forms protection blocks text outside controls',!/EQnd|EnQd/.test(await html()));await p.evaluate(()=>K.dp.cc.fillMode());
// macros
await newDoc('<p>Start</p>','Macros');
const mres=await p.evaluate(async()=>{const M=K.dp.macro;const st=await M.run('goto end\nenter\ntype "Hello world"\nset n = 2 + 3\ntype " n=$n"\nreplace "world" with "there" all\nset c = 0\nfor each paragraph matching /there/ {\n  set c = c + 1\n}\nif c = 1 {\n  type "!"\n} else {\n  type "?"\n}\nrepeat 2 {\n  type "."\n}');return [st.vars.n,st.vars.c,K.dp.ed().innerText];});
ok('macro language: type, variables, replace, loops, if',mres[0]===5&&mres[1]===1&&/Hello there n=5!\.\./.test(mres[2]),mres);
const merr=await p.evaluate(async()=>{try{await K.dp.macro.run('repeat 2 {\n  bogus\n}');return 'none';}catch(e){return e.message;}});ok('macro errors name the line',/Line 2/.test(merr),merr);
const pe=await p.evaluate(()=>{try{K.dp.macro.parse('if found "x" {\n type "a"\n');return 'ok';}catch(e){return e.message;}});ok('unclosed block detected',/Missing }/.test(pe));
const runcmd=await p.evaluate(async()=>{await K.dp.macro.run('run "Show field codes"');const on=K.dp.ed().classList.contains('dp-codes');K.dp.fields.toggleCodes();return on;});ok('macro runs a Plus menu command',runcmd);
// recorder
await caretIn('p:last-of-type','End',3);await p.waitForTimeout(50);
await p.evaluate(()=>K.dp.macro.rec.start());await p.keyboard.type('abc');await p.keyboard.press('Enter');await p.keyboard.press('Control+b');await p.keyboard.type('X');
const lines=await p.evaluate(()=>{const l=K.dp.macro.rec.lines.slice();K.dp.macro.rec.on=false;K.dp.dp&&0;return l;});
ok('recorder captures typing, Enter and formatting',lines.includes('type "abc"')&&lines.includes('enter')&&lines.includes('bold')&&lines.includes('type "X"'),lines);
await p.evaluate(()=>K.dp.banner('rec',null));
// add-in
await p.evaluate(()=>{K.dp.set('addins',[{name:'T',on:true,macros:[{name:'Shout',src:'type "HEY"'}],snippets:[]}]);});
ok('add-in macros listed',await p.evaluate(()=>!!K.dp.macro.find('Shout')));
await T.done();})();

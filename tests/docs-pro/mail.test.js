const H=require('./harness');
(async()=>{const T=await H.open();const {p,ok,newDoc,caretIn,html}=T;
await newDoc('<p>Letter</p><p>End</p>','Mail');
await p.evaluate(()=>{K.dp.mail.setList(['FirstName','LastName','Company','Address','City','PostalCode','Email','Amount'],[
 {FirstName:'Ada',LastName:'Lovelace',Company:'Engines Ltd',Address:'1 Main St',City:'London',PostalCode:'N1 1AA',Email:'ada@example.com',Amount:'120'},
 {FirstName:'Alan',LastName:'Turing',Company:'',Address:'2 Park Rd',City:'Manchester',PostalCode:'M1 2BB',Email:'alan@example.com',Amount:'40'},
 {FirstName:'Grace',LastName:'Hopper',Company:'Navy',Address:'3 Bay Ave',City:'Arlington',PostalCode:'22201',Email:'not-an-email',Amount:'300'},
 {FirstName:'Ada',LastName:'Lovelace',Company:'Engines Ltd',Address:'1 Main St',City:'London',PostalCode:'N1 1AA',Email:'ada@example.com',Amount:'120'}],'test');});
ok('recipient list saved',await p.evaluate(()=>K.dp.mail.rows().length===4));
await p.evaluate(()=>K.dp.mail.dedupe());ok('duplicates left out',await p.evaluate(()=>K.dp.mail.rows().length===3));
await caretIn('p:last-of-type','End',0);await p.waitForTimeout(50);
await p.evaluate(async()=>{const ML=K.dp.mail,F=K.dp.fields;await F.insertCode('ADDRESSBLOCK');await F.insertCode('GREETINGLINE');await F.insertCode('MERGEFIELD FirstName');await F.insertCode('IF { MERGEFIELD Amount } > 100 "VIP" "regular"');await F.insertCode('MERGEREC');});
let h=await html();ok('merge fields show names when not previewing',/«FirstName»/.test(h)&&/«AddressBlock»/.test(h),h.slice(0,300));
await p.evaluate(()=>K.dp.mail.go(1));h=await html();ok('preview shows the second recipient',/Alan/.test(h)&&/Dear Alan,/.test(h)&&/regular/.test(h)&&/2 Park Rd/.test(h),h.slice(0,500));
await p.evaluate(()=>K.dp.mail.preview(false));
const outs=await p.evaluate(async()=>(await K.dp.mail.build()).map(o=>o.html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')));
ok('three merged letters',outs.length===3&&/Ada Lovelace Engines Ltd 1 Main St London N1 1AA/.test(outs[0])&&/VIP/.test(outs[0])&&/Dear Grace,/.test(outs[2]),outs);
// filter
await p.evaluate(()=>{const ML=K.dp.mail;const st=ML.state();st.filters=[{f:'City',op:'eq',v:'london'}];ML.save(st);});ok('filter',await p.evaluate(()=>K.dp.mail.rows().length===1));
await p.evaluate(()=>{const ML=K.dp.mail;const st=ML.state();st.filters=[{f:'Amount',op:'gt',v:'100'}];st.sort={f:'Amount',desc:true};ML.save(st);});ok('numeric filter and sort',await p.evaluate(()=>K.dp.mail.rows().map(r=>r.FirstName).join()==='Grace,Ada'));
await p.evaluate(()=>{const ML=K.dp.mail;const st=ML.state();st.filters=[];st.sort=null;ML.save(st);});
// skipif
await p.evaluate(async()=>{await K.dp.fields.insertCode('SKIPIF { MERGEFIELD City } = "Manchester"');});
ok('SKIPIF leaves out a record',await p.evaluate(async()=>(await K.dp.mail.build()).length===2));
// eml
const eml=await p.evaluate(()=>K.dp.mail.eml({to:'ada@example.com',subject:'Hello Ada é',html:'<p>Hi</p>'}));ok('e-mail message format',/^MIME-Version: 1.0/.test(eml)&&/To: ada@example.com/.test(eml)&&/Subject: =\?UTF-8\?B\?/.test(eml)&&/X-Unsent: 1/.test(eml));
// vcf
const v=await p.evaluate(()=>K.dp.mail.parseVcf('BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Jo Bloggs\r\nN:Bloggs;Jo;;;\r\nORG:Acme\r\nEMAIL;TYPE=work:jo@acme.test\r\nADR;TYPE=work:;;5 High St;Leeds;;LS1 4AP;UK\r\nEND:VCARD\r\n'));ok('vCard parsed',v.length===1&&v[0].Email==='jo@acme.test'&&v[0].City==='Leeds'&&v[0].LastName==='Bloggs',v);
// labels sheet html
const lab=await p.evaluate(()=>{const L=K.dp.mail.LABELS['Avery L7160 (21 per sheet, A4)'];const h=K.dp.mail.labelHtml(L,Array(21).fill('<p>x</p>'));const d=document.createElement('div');d.innerHTML=h;return [d.querySelectorAll('tr').length,d.querySelectorAll('td').length];});ok('label sheet 3×7 with gutters',lab[0]===7&&lab[1]===35,lab);
// label merge: NEXT consumes records
await newDoc('<p>x</p>','Labels src');
await p.evaluate(()=>{K.dp.mail.setList(['Name'],[{Name:'A'},{Name:'B'},{Name:'C'},{Name:'D'},{Name:'E'}],'t');const e=K.dp.ed();const F=K.dp.fields;e.innerHTML='<table><tr><td>'+F.markup('MERGEFIELD Name','')+'</td><td>'+F.markup('NEXT','')+F.markup('MERGEFIELD Name','')+'</td></tr></table>';});
const lm=await p.evaluate(async()=>(await K.dp.mail.build()).map(o=>o.html.replace(/<[^>]+>/g,'|').replace(/\|+/g,'|')));ok('NEXT fills a sheet with several records',lm.length===3&&lm[0]==='|A|B|'&&lm[2]==='|E|',lm);
// envelope into new doc
await p.evaluate(()=>{const f=K.ui.form;K.ui.form=async()=>({to:'Ada Lovelace\n1 Main St',merge:false,from:'Me\nHere',omit:false,size:'Envelope_DL',left:90,top:30,fs:12,where:'new'});return K.dp.mail.envelope().finally(()=>{K.ui.form=f;});});
await p.waitForTimeout(900);
ok('envelope document with DL size',await p.evaluate(()=>{const d=K.dp.doc();return /Envelope/.test(d.title)&&d.layout.customSize[0]===220&&/Ada Lovelace/.test(d.html);}));
await p.evaluate(()=>K.dp.mail.pane());await p.screenshot({path:require('os').tmpdir()+'/docspro-mail.png'});
await T.done();})();

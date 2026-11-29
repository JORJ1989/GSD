const H=require('./harness');const fs=require('fs');
(async()=>{const T=await H.open();const {p,ok}=T;
const b64=fs.readFileSync(require('path').join(__dirname,'fixtures','sample.doc')).toString('base64');
const r=await p.evaluate(async(b)=>{const bin=atob(b);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const f=new File([u],'Old.doc');return K.imp.read(f,'docs');},b64);
ok('.doc text read',/Centered bold ital red hi link H2O x2/.test(r.html)&&/Second section/.test(r.html),r.html.slice(0,500));
ok('.doc table read',/<table>[\s\S]*wide[\s\S]*tall[\s\S]*<\/table>/.test(r.html),(r.html.match(/<table>[\s\S]*?<\/table>/)||[''])[0]);
ok('.doc field codes hidden',!/DATE \\@/.test(r.html));
// embedded fonts round trip: use a tiny valid-looking TTF header
const fr=await p.evaluate(async()=>{const D=K.dp.docx;const g=D.guid();const bytes=new Uint8Array(64).map((_,i)=>i);const ob=D.obfuscate(bytes,g);const back=D.obfuscate(ob,g);return {changed:ob[0]!==0||ob[5]!==5,same:back.every((v,i)=>v===i),tail:ob[40]===40};});
ok('font obfuscation is reversible and only touches 32 bytes',fr.changed&&fr.same&&fr.tail,fr);
await T.done();})();

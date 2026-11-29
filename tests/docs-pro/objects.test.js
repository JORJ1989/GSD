const H=require('./harness');
(async()=>{const T=await H.open();const {p,ok,newDoc,caretIn,html}=T;
await newDoc('<p>First paragraph of text that goes on for a while so that wrapping can be seen around objects in the document.</p><p>Second.</p>','Objects');
await caretIn('p','First',0);
// text box
await p.evaluate(()=>K.dp.obj.tb.insert({text:'Box one'}));
let h=await html();ok('text box inserted, floats with square wrap',/class="tbx fl-obj"[^>]*data-wrap="square"/.test(h)&&/float: ?left/.test(h),h.slice(0,300));
// linked text boxes flow
await p.evaluate(()=>{const ed=document.querySelector('.view-docs .doc-editor');const a=ed.querySelector('.tbx');a.style.height='60px';a.innerHTML='<p>'+'word '.repeat(80)+'</p>';const b=K.dp.obj.tb.insert({text:''});b.innerHTML='';a.dataset.tbNext=b.dataset.tb;K.dp.obj.tb.flow(a);});
const fl=await p.evaluate(()=>{const b=document.querySelectorAll('.view-docs .tbx');return [b[0].scrollHeight<=b[0].clientHeight+1,b[1].textContent.trim().length>0,(b[0].textContent+b[1].textContent).split(/\s+/).filter(Boolean).length];});
ok('linked text boxes: overflow flows into the next box',fl[0]&&fl[1]&&fl[2]===80,fl);
// wrap modes
await p.evaluate(async()=>{const b=document.querySelector('.view-docs .tbx');await K.dp.obj.setWrap(b,'front');});
ok('in front of text = absolute',await p.evaluate(()=>{const b=document.querySelector('.view-docs .tbx');return b.style.position==='absolute'&&b.style.zIndex==='5';}));
await p.evaluate(async()=>{const b=document.querySelector('.view-docs .tbx');await K.dp.obj.setWrap(b,'behind');});ok('behind text',await p.evaluate(()=>document.querySelector('.view-docs .tbx').style.zIndex==='-1'));
// shapes
await caretIn('p','Second',0);await p.evaluate(()=>K.dp.obj.shape.insert('star5',{text:'Hi'}));
h=await html();ok('shape inserted as an SVG picture with settings',/data-shape="[^"]*star5/.test(h)&&/src="data:image\/svg\+xml/.test(h));
await p.evaluate(async()=>{const s=document.querySelector('.view-docs img[data-shape]');const f=K.ui.form;K.ui.form=async()=>({fill:'#ff0000',stroke:'none',sw:0,dash:'',text:'Changed',color:'#000',fs:20,align:'middle',bold:true,grad:false,shadow:true,opacity:1,t:'hexagon'});try{await K.dp.obj.shape.edit(s);}finally{K.ui.form=f;}});
h=await html();ok('shape edited',/hexagon/.test(h)&&/Changed/.test(decodeURIComponent((h.match(/src="(data:image\/svg[^"]+)"/)||[])[1]||'')));
const tight=await p.evaluate(async()=>{const s=document.querySelector('.view-docs img[data-shape]');await K.dp.obj.setWrap(s,'tight');return s.style.shapeOutside;});ok('tight wrap uses the picture outline',/polygon/.test(tight),tight.slice(0,60));
// SmartArt and chart
await p.evaluate(async()=>{const f=K.ui.form;K.ui.form=async(o)=>({layout:'hierarchy',text:'Boss\n  A\n  B',pal:'Office',mono:false});try{await K.dp.obj.smart.insert('hierarchy');}finally{K.ui.form=f;}});
ok('SmartArt org chart',await p.evaluate(()=>{const i=document.querySelector('.view-docs img[data-smart]');return !!i&&/Boss/.test(decodeURIComponent(i.src));}));
await p.evaluate(()=>{const m=K.ui.modal;K.ui.modal=async()=>true;return K.dp.obj.chart.insert('column').finally(()=>{K.ui.modal=m;});});
ok('chart inserted with data',await p.evaluate(()=>{const i=document.querySelector('.view-docs img[data-chart]');return !!i&&/Category 1/.test(decodeURIComponent(i.src))&&/<rect/.test(decodeURIComponent(i.src));}));
for(const t of ['bar','line','area','pie','doughnut','scatter','stacked','combo']){const s=await p.evaluate((t)=>K.dp.obj.chart.svg({type:t,data:K.dp.obj.chart.SAMPLE,title:'T',labels:true},400,260),t);if(!/<svg/.test(s)||/NaN/.test(s)){ok('chart type '+t,false,s.slice(0,200));}}
ok('all chart types render without NaN',true);
// linked sheet range + chart link
const sid=await p.evaluate(()=>K.db.create('sheets',{title:'Sales',cells:{A1:'Month',B1:'Units',A2:'Jan',B2:'10',A3:'Feb',B3:'=B2*2'},rows:20,cols:5}).id);
await p.evaluate((sid)=>{K.dp.restore();K.dp.insertHtml(K.dp.obj.linked.tableHtml(K.dp.obj.linked.read({app:'sheets',id:sid,range:'A1:B3'}),{app:'sheets',id:sid,range:'A1:B3'}));},sid);
ok('linked Sheet range shows computed values',/<td[^>]*>20<\/td>/.test(await html()));
await p.evaluate((sid)=>{const s=K.db.get('sheets',sid);K.db.update('sheets',sid,{cells:Object.assign({},s.cells,{B2:'50'})},{silent:true});K.dp.obj.linked.refreshAll();},sid);
ok('linked range updates when the sheet changes',/<td[^>]*>100<\/td>/.test(await html()));
// pictures: background removal and compress
const png=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=200;c.height=120;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,200,120);g.fillStyle='#d00';g.beginPath();g.arc(100,60,40,0,7);g.fill();return c.toDataURL('image/png');});
await p.evaluate((png)=>{K.dp.restore();K.dp.insertHtml('<img id="h-pic" src="'+png+'" style="width:200px">');},png);
await p.evaluate(async()=>{const m=K.ui.modal;K.ui.modal=async()=>true;try{await K.dp.obj.pic.removeBg(document.getElementById('h-pic'));}finally{K.ui.modal=m;}});
const alpha=await p.evaluate(()=>new Promise(r=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);r([g.getImageData(2,2,1,1).data[3],g.getImageData(100,60,1,1).data[3]]);};i.src=document.getElementById('h-pic').src;}));
ok('background removed, subject kept',alpha[0]===0&&alpha[1]===255,alpha);
const big=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=2400;c.height=1600;const g=c.getContext('2d');for(let i=0;i<4000;i++){g.fillStyle='hsl('+(i%360)+',70%,50%)';g.fillRect(Math.random()*2400,Math.random()*1600,30,30);}return c.toDataURL('image/png');});
await p.evaluate((u)=>{K.dp.restore();K.dp.insertHtml('<img id="h-big" src="'+u+'" style="width:300px">');},big);
const sz=await p.evaluate(async()=>{const i=document.getElementById('h-big');const a=i.src.length;const f=K.ui.form;K.ui.form=async()=>({ppi:'150',q:'0.82',drop:false});try{await K.dp.obj.pic.compress(i);}finally{K.ui.form=f;}return [a,i.src.length];});
ok('compress makes the picture smaller',sz[1]<sz[0]/2,sz);
// ink
await p.evaluate(()=>K.dp.obj.ink.start());
const lr=await p.evaluate(()=>{const r=document.querySelector('.dp-ink-layer').getBoundingClientRect();return {x:r.left+100,y:r.top+80};});
await p.mouse.move(lr.x,lr.y);await p.mouse.down();for(let i=1;i<=20;i++)await p.mouse.move(lr.x+i*6,lr.y+Math.sin(i/3)*20);await p.mouse.up();
await p.evaluate(()=>K.dp.obj.ink.finish());
console.log('INK',await p.evaluate(()=>{const i=document.querySelector('.view-docs img.dp-ink');return i?i.outerHTML.slice(0,200):'none';}));ok('ink becomes a drawing in front of the text',await p.evaluate(()=>{const i=document.querySelector('.view-docs img.dp-ink');if(!i||!(i.style.position==='absolute'))return false;return !!i&&i.style.position==='absolute'&&JSON.parse(i.dataset.ink).s.length===1;}));
const rec=await p.evaluate(()=>{const pts=[];for(let a=0;a<=Math.PI*2+0.1;a+=0.2)pts.push([100+60*Math.cos(a),100+40*Math.sin(a)]);const e=K.dp.obj.ink.recognise({p:pts,c:'#000',w:2,o:1});const r=[[0,0],[100,0],[100,60],[0,60],[0,0]];const rp=[];for(let i=0;i<4;i++)for(let k=0;k<10;k++)rp.push([r[i][0]+(r[i+1][0]-r[i][0])*k/10,r[i][1]+(r[i+1][1]-r[i][1])*k/10]);rp.push([0,1]);return [e,K.dp.obj.ink.recognise({p:rp,c:'#000',w:2,o:1})];});
ok('ink to shape: ellipse and rectangle',/<ellipse/.test(rec[0])&&/<rect/.test(rec[1]),rec);
// 3D parse
const m3=await p.evaluate(()=>{const obj='v 0 0 0\nv 1 0 0\nv 0 1 0\nv 0 0 1\nf 1 2 3\nf 1 2 4\nf 1 3 4\nf 2 3 4\n';const m=K.dp.obj.m3d.parse(new TextEncoder().encode(obj).buffer,'t.obj');return m.P.length;});ok('3D OBJ parsed',m3===36,m3);
// save and reload keeps objects
await p.waitForTimeout(600);
const saved=await p.evaluate(()=>{const d=K.dp.doc();return d.html;});
const back=await p.evaluate((h)=>K.util.sanitizeHtml(h),saved);
console.log(['shape','chart','smart','ink','link','tb-next'].map(k=>k+':'+new RegExp('data-'+k+'=').test(back)).join(' '),/position: ?absolute/.test(back));ok('objects survive the sanitizer',/data-shape=/.test(back)&&/data-chart=/.test(back)&&/data-smart=/.test(back)&&/data-ink=/.test(back)&&/data-link=/.test(back)&&/data-tb-next=/.test(back)&&/position: ?absolute/.test(back));
// selection frame
await p.evaluate(()=>K.dp.obj.select(document.querySelector('.view-docs img[data-shape]')));ok('selection frame with handles',await p.evaluate(()=>document.querySelectorAll('.dp-sel .h').length===8));
await p.screenshot({path:require('os').tmpdir()+'/docspro-objects.png'});
await T.done();})();

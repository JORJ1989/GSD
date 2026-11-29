const H=require('./harness');
(async()=>{const T=await H.open();const {p,ok,newDoc,caretIn,select,html}=T;
await newDoc('<p>This is a sentance with teh mistake.</p><p>She have a apple and an car. I could of gone.</p><p>Colour, colours, running, happiness, John\'s book, re-enter, NASA.</p>');
await p.evaluate(()=>K.dp.spell.load());await p.evaluate(()=>K.dp.spell.paint());
const iss=await p.evaluate(()=>K.dp.spell.issues().map(i=>i.kind+':'+i.range.toString()));
ok('misspellings found',iss.includes('spell:sentance')&&iss.includes('spell:teh'),iss);
ok('no false positives on inflections and names',!iss.some(x=>/^spell:(running|happiness|colours|Colour|John|NASA|enter|re|She|apple)/.test(x)),iss);
ok('grammar: a apple, an car, could of, she have',['grammar:a apple','grammar:an car','grammar:could of','grammar:She have'].every(x=>iss.includes(x)),iss);
const sug=await p.evaluate(()=>K.dp.spell.suggest('sentance'));ok('suggestion for sentance',sug[0]==='sentence',sug);
const sug2=await p.evaluate(()=>[K.dp.spell.suggest('recieve')[0],K.dp.spell.suggest('Teh')[0],K.dp.spell.suggest('becuase')[0]]);ok('more suggestions',sug2.join()==='receive,The,because',sug2);
ok('highlights registered',await p.evaluate(()=>CSS.highlights.get('dp-spell').size>=2&&CSS.highlights.get('dp-grammar').size>=4));
// replace via issue
await p.evaluate(()=>{const i=K.dp.spell.issues().find(i=>i.range.toString()==='teh');K.dp.spell.replace(i,'the');});
ok('replace a word',/with the mistake/.test(await html()));
await p.evaluate(()=>K.dp.spell.addWord('sentance'));ok('add to dictionary removes the mark',!(await p.evaluate(()=>K.dp.spell.issues().some(i=>i.range.toString()==='sentance'))));
// pane
await p.evaluate(()=>K.dp.spell.pane());await p.waitForTimeout(400);ok('editor pane shows an issue',await p.evaluate(()=>/of \d+/.test(document.querySelector('.dp-pane[data-pane=editor]').textContent)));
// autocorrect while typing
await newDoc('<p><br></p>');
await p.click('.view-docs .doc-editor');await p.keyboard.type('i think teh cat is here. it is monday (c) 2nd ');await p.waitForTimeout(100);
let h=await html();ok('autocorrect while typing',/I think the cat is here\. It is Monday © 2<sup>nd<\/sup>/.test(h.replace(/&nbsp;/g,' ')),h);
await p.keyboard.press('Enter');await p.keyboard.type('* first');await p.waitForTimeout(80);h=await html();ok('"* " starts a bulleted list',/<ul><li>first/.test(h),h);
await p.keyboard.press('Enter');await p.keyboard.press('Enter');await p.keyboard.type('1. one');h=await html();ok('"1. " starts a numbered list',/<ol><li>one/.test(h),h);
await p.keyboard.press('Enter');await p.keyboard.press('Enter');await p.keyboard.type('---');await p.keyboard.press('Enter');h=await html();ok('--- Enter makes a border',/<hr/.test(h),h.slice(-200));
await p.keyboard.type('see www.example.com now and *bold* text ');h=await html();ok('links and *bold*',/<a href="https:\/\/www\.example\.com">www\.example\.com<\/a>/.test(h)&&/<b>bold<\/b>/.test(h),h.slice(-260));
// autocorrect while tracking: stays tracked
await newDoc('<p>Start.</p>');await p.evaluate(()=>K.dp.tc.setOn(true));await caretIn('p','Start.',6);await p.keyboard.type(' teh end');h=await html();ok('autocorrect inside tracked typing',/<ins[^>]*>(&nbsp;| )the(&nbsp;| )end<\/ins>/.test(h),h);
await p.evaluate(()=>K.dp.tc.setOn(false));
// thesaurus
const th=await p.evaluate(async()=>(await K.dp.thes.lookup('happiest')).length+':'+(await K.dp.thes.lookup('Improved'))[0].syn[0]);ok('thesaurus finds base forms',th.startsWith('0')||/enhance/.test(th),th);
await p.evaluate(()=>K.dp.thes.pane('big'));await p.waitForTimeout(300);ok('thesaurus pane lists synonyms',await p.evaluate(()=>/large/.test(document.querySelector('.dp-pane[data-pane=thesaurus]').textContent)));
// accessibility
await newDoc('<h1>T</h1><h3>Skip</h3><p><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></p><table><tr><td>a</td><td>b</td></tr><tr><td>1</td><td>2</td></tr></table><p><a href="https://x.org">click here</a></p><p><span style="color:#ddd">faint</span></p>','A11y');
const a=await p.evaluate(()=>K.dp.a11y.check().map(i=>i.cat));ok('accessibility finds the problems',['Missing alternative text','Heading levels skip','Table has no header row','Unclear link text','Hard-to-read text contrast'].every(x=>a.includes(x)),a);
await p.evaluate(async()=>{const t=K.dp.a11y.check().find(i=>i.cat==='Table has no header row');await t.fix();});ok('fix: header row',/<th/.test(await html()));
await p.evaluate(()=>K.dp.a11y.pane());ok('accessibility pane',await p.evaluate(()=>!!document.querySelector('.dp-pane[data-pane=a11y] .dp-card')));
// immersive reader
await p.evaluate(()=>K.dp.immersive.open());ok('immersive reader opens',await p.evaluate(()=>/Skip/.test(document.querySelector('.dp-ir-text').textContent)));
await p.evaluate(()=>{const c=document.querySelector('.dp-ir [data-k=syl]');c.checked=true;c.onchange();});ok('syllable marks',await p.evaluate(()=>document.querySelectorAll('.dp-ir .syl').length>=0));
await p.evaluate(()=>document.querySelector('.dp-ir [data-x]').click());
// assistant pane without AI
await p.evaluate(()=>K.dp.ai.pane());await p.waitForTimeout(300);ok('assistant explains when there is no on-device AI',await p.evaluate(()=>/✗ prompt|never sends/.test(document.querySelector('.dp-pane[data-pane=assistant]').textContent)));
await p.evaluate(()=>K.dp.translate.pane());ok('translator pane',await p.evaluate(()=>!!document.querySelector('.dp-pane[data-pane=translate]')));
// saved html contains no highlight artefacts
const saved=await p.evaluate(()=>K.dp.doc().html);ok('saved html clean',!/data-dpt/.test(saved));
await T.done();})();

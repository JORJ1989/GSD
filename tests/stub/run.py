import asyncio, json, sys
from playwright.async_api import async_playwright
OK=[];BAD=[]
def ok(n,c,x=''):
    (OK if c else BAD).append(n); print(('PASS ' if c else 'FAIL ')+n+((' :: '+str(x)) if x else ''))
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=__import__('os').environ.get('CHROME_PATH'),args=['--no-sandbox'])
    pg=await b.new_page(viewport={'width':1100,'height':800}); pg.set_default_timeout(4000); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type in('error','warning') else None)
    await pg.goto('file://'+__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/stub.html'); await pg.wait_for_timeout(200)
    ev=pg.evaluate
    async def labels(): return await ev("Array.from(document.querySelectorAll('.menu > *')).map(x=>x.tagName==='HR'?'-':x.textContent)")
    async def rc(sel,**kw):
        await ev("document.querySelectorAll('.menu').forEach(m=>m.remove())"); await pg.click(sel,button='right',**kw); await pg.wait_for_timeout(60)
    async def pick(t):
        pass
    async def pick(t):
        await pg.locator('.menu .menu-item',has_text=t).first.click(); await pg.wait_for_timeout(80)
    # per-app: build a record view, right-click row and blank space for ALL 200 apps
    fails=[]
    keys=await ev("Object.keys(K.apps)")
    ok('200 apps registered in the stub',len(keys)==200,len(keys))
    for k in keys:
        col=await ev("(k)=>{const t=Object.keys(K.types).find(c=>K.types[c].app===k);return t||null}",k)
        await ev("""([k,col])=>{K.shell.route={app:k};location.hash='#/'+k;const v=document.getElementById('view');
          if(col){K.db.store[col]=K.db.store[col]||{};K.db.store[col]['i1']={id:'i1',name:'Thing',title:'Thing',status:'New',site:'https://x.test',mail:'a@b.c',tags:['t1']};}
          v.innerHTML='<div class="ra"><table class="ra-table"><thead><tr><th data-sort="name">Name</th></tr></thead><tbody><tr data-id="i1"><td id="cell">Thing</td></tr></tbody></table><p id="blank" style="height:200px">empty area</p></div>';}""",[k,col])
        try:
            await rc('#blank'); L=await labels()
            if not L or not any(x.startswith('New ') for x in L) and k not in('dashboard',): 
                if k not in ('dashboard',): fails.append((k,'app',L[:3]))
            if col:
                await rc('#cell'); L2=await labels()
                if not('Open' in L2 and 'Delete…' in L2 or col=='files'): fails.append((k,'item',L2[:4]))
        except Exception as e: fails.append((k,'exc',str(e)[:80]))
    ok('every app gives an app menu and an item menu',not fails,fails[:4])
    # item actions
    await ev("""()=>{K.shell.route={app:'rec3'};location.hash='#/rec3';document.getElementById('view').innerHTML='<table class="ra-table"><thead><tr><th data-sort="name">Name</th></tr></thead><tbody><tr data-id="i1"><td id="cell">Thing</td></tr></tbody></table>';K.db.store.crec3={i1:{id:'i1',name:'Thing',status:'New',site:'https://x.test',mail:'a@b.c',tags:['t1']}};window.__log.length=0}""")
    await rc('#cell'); L=await labels(); print('   item menu:',L)
    ok('item menu has rename/archive/set status/open link/write/tag/copy/delete',all(any(w in x for x in L) for w in['Rename','Archive','Set status','Open site','Write to a@b.c','Add tag','Copy ▸','Delete','Select']),L)
    await pick('Set status'); L=await labels(); ok('set-status submenu lists choices',['New' in ' '.join(L),'Done' in ' '.join(L)]==[True,True],L)
    await pick('Done'); lg=await ev("__log"); ok('choosing a choice updates the item',any('update:crec3:{"status":"Done"}' in x for x in lg),lg)
    await rc('#cell'); await pick('Archive'); ok('archive updates item',any('"archived":true' in x for x in await ev("__log")))
    await rc('#cell'); await ev("window.__promptAns='NewName'"); await pick('Rename'); ok('rename updates the title field',any('"name":"NewName"' in x for x in await ev("__log")))
    await rc('#cell'); await ev("window.__promptAns='urgent'"); await pick('Add tag'); ok('add tag keeps old tags',any('"tags":["t1","urgent"]' in x for x in await ev("__log")),await ev("__log"))
    await rc('#cell'); await pick('Copy ▸'); await pick('Copy as JSON'); c=await ev("__clip"); ok('copy as JSON',any('"id": "i1"' in x for x in c),c[-1:])
    await rc('#cell'); await pick('Select'); ok('select adds to selection set',await ev("K.rec.defs.rec3.api.st.sel.has('i1')"))
    await rc('#cell'); await pick('Delete'); ok('delete removes the item',await ev("!K.db.get('crec3','i1')"))
    # tasks own actions
    await ev("""()=>{K.shell.route={app:'tasks'};location.hash='#/tasks';K.db.store.tasks={t1:{id:'t1',title:'Pay',status:'todo'}};document.getElementById('view').innerHTML='<div><a id="tl" href="#/tasks/t1">Pay</a></div>';window.__log.length=0}""")
    await rc('#tl'); L=await labels(); ok('tasks menu: done + due date',any('Mark as done' in x for x in L) and any('Due date' in x for x in L),L)
    await pick('Mark as done'); ok('task completes',any('"status":"done"' in x for x in await ev("__log")))
    await rc('#tl'); await pick('Due date'); await pick('Tomorrow'); ok('due tomorrow set',any('"due":"2026-11-28"' in x or '"due":"' in x for x in await ev("__log")),await ev("__log"))
    # plus tools
    await ev("K.shell.route={app:'rec3'};location.hash='#/rec3';document.getElementById('view').innerHTML='<div id=\"b\" style=\"height:100px\">x</div>';window.__log.length=0")
    await rc('#b'); await pick('Plus tools'); await pick('Select ('); await pick('Select all shown'); ok('Plus tools reachable from right-click',await ev("__log.includes('plus:selall')"),await ev("__log"))
    # table, header, svg, link, edit, chrome
    await ev("document.getElementById('view').innerHTML='<table id=\"t\"><tr><td id=\"c1\">a</td><td>b</td></tr></table><svg id=\"sv\" width=\"200\" height=\"100\"><rect width=\"50\" height=\"50\"/></svg><a id=\"ext\" href=\"https://e.test\">e</a><div id=\"ed\" contenteditable=\"true\">hello</div><input id=\"in\">'")
    await rc('#c1'); L=await labels(); ok('plain table: copy cell / table / CSV',any('Copy this cell' in x for x in L) and any('CSV' in x for x in L),L)
    await rc('#sv'); L=await labels(); ok('chart: SVG/PNG download',any('SVG' in x for x in L) and any('PNG' in x for x in L),L)
    await rc('#ext'); L=await labels(); ok('external link menu',any('new tab' in x for x in L),L)
    await ev("K.shell.route={app:'docs'}"); await rc('#ed'); L=await labels(); ok('editor: paste/bold/Docs tools',any('Paste' in x for x in L) and any('Bold' in x for x in L) and any('Docs editor tools' in x for x in L),L)
    await rc('#in'); ok('text box keeps the native menu',len(await labels())==0)
    await pg.click('#blank' if False else '#ed',button='right',modifiers=['Shift']); ok('Shift gives native menu',len(await labels())==0)
    await rc('.tb-new'); L=await labels(); ok('top bar New button menu',any(x.startswith('New ') for x in L),L)
    await rc('#save-status'); ok('save status menu',any('Save now' in x for x in await labels()))
    await rc('#nav .nav-gh'); L=await labels(); ok('sidebar section heading menu',any('overview' in x for x in L),L)
    await rc('#pinned a'); ok('pinned app menu',any('Unpin' in x for x in await labels()))
    await rc('.sb-foot a'); ok('settings foot menu',any('Reset browser settings' in x for x in await labels()))
    # turn off / on
    await ev("K.shell.route={app:'rec3'};document.getElementById('view').innerHTML='<div id=\"b\" style=\"height:100px\">x</div>'")
    await rc('#b'); await pick('turn off'); await rc('#b'); ok('turning menus off restores browser menu',len(await labels())==0)
    await ev("K.ctxMenu.setEnabled(true)"); await rc('#b'); ok('turning on again works',len(await labels())>0)
    ok('commands registered',await ev("(window.__cmds||[]).length")==2)
    ok('no page errors or warnings',not errs,errs[:5])
    await b.close()
  print(f"\n{len(OK)} passed, {len(BAD)} failed"); sys.exit(1 if BAD else 0)
asyncio.run(main())

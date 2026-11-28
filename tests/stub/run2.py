import asyncio,sys
from playwright.async_api import async_playwright
OK=[];BAD=[]
def ok(n,c,x=''):
    (OK if c else BAD).append(n); print(('PASS ' if c else 'FAIL ')+n+((' :: '+str(x)) if x else ''))
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=__import__('os').environ.get('CHROME_PATH'),args=['--no-sandbox'])
    pg=await b.new_page(viewport={'width':1200,'height':900}); pg.set_default_timeout(4000); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type in('error','warning') else None)
    await pg.goto('file://'+__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/stub2.html'); ev=pg.evaluate
    async def go(k,id=None):
        await ev("([k,id])=>{K.shell.route={app:k,id};const v=document.getElementById('view');K.apps[k].render(v,K.shell.route)}",[k,id]); await pg.wait_for_timeout(350)
    for k,n in [('docs',30),('sheets',30),('slides',30)]:
        await go(k)
        ok(k+': gallery shown on default page with blank + all templates', await ev("document.querySelectorAll('.vw-home .vw-it').length")==n+1, await ev("document.querySelectorAll('.vw-home .vw-it').length"))
        ok(k+': native list still there',await ev("!!document.querySelector('.native-list')"))
        await pg.wait_for_timeout(200)
        pics=await ev("document.querySelectorAll('.vw-home .vw-sc').length"); ok(k+': previews drawn lazily (some, not all)',0<pics<=n,pics)
    await go('docs',None)
    types=await ev("Array.from(document.querySelectorAll('[data-vw-type] option')).map(o=>o.value)"); ok('10 view types',len(types)==10,types)
    for t in types:
        await ev("(t)=>{const s=document.querySelector('[data-vw-type]');s.value=t;s.dispatchEvent(new Event('change'))}",t)
        n=await ev("document.querySelectorAll('.vw-home .vw-it,.vw-home .vw-det tbody tr').length")
        ok('docs gallery view '+t+' renders items',n>=30,n)
    await ev("(()=>{const s=document.querySelector('[data-vw-type]');s.value='gallery';s.dispatchEvent(new Event('change'))})()")
    # search + category
    await pg.fill('.vw-home [data-q]','tpl 1'); n=await ev("document.querySelectorAll('.vw-home .vw-it').length"); ok('search filters',0<n<31,n)
    await pg.fill('.vw-home [data-q]',''); await pg.select_option('.vw-home [data-cat]','School'); n=await ev("document.querySelectorAll('.vw-home .vw-it').length"); ok('category filters',n==10,n)
    await pg.select_option('.vw-home [data-cat]','All')
    await ev("__log.length=0"); await pg.click('.vw-home .vw-it:nth-child(2)',position={'x':5,'y':5}); ok('click creates from the template',any(x.startswith('tpl-create:docs:') for x in await ev("__log")),await ev("__log"))
    await ev("__log.length=0"); await pg.click('.vw-home .vw-it:nth-child(1)'); ok('blank card uses app create',await ev("__log.includes('create-ui:docs')"))
    await pg.hover('.vw-home .vw-it:nth-child(3)'); await pg.click('.vw-home .vw-it:nth-child(3) .vw-pv'); ok('preview opens dialog with Use button',await ev("!!document.querySelector('.gx-ov') && document.querySelector('.gx-ov .vw-sc')!==null"))
    await ev("__log.length=0"); await pg.click('.gx-ov button:has-text(\"Use this template\")'); ok('preview Use creates',any(x.startswith('tpl-create') for x in await ev("__log")))
    await pg.click('.vw-home [data-tog]'); ok('hide collapses',await ev("document.querySelector('.vw-home').classList.contains('closed')"))
    await go('docs'); ok('collapsed choice remembered',await ev("document.querySelector('.vw-home').classList.contains('closed')"))
    await go('docs','abc'); ok('no gallery when a document is open',await ev("!document.querySelector('.vw-home')"))
    # View button for a record app
    await go('rec3'); ok('View button in top bar',await ev("!!document.querySelector('[data-vwbtn]')"))
    for t in [x for x in types]:
        await ev("(t)=>{localStorage.setItem('gsd.gx.view.rec3',JSON.stringify(t));K.views.apply('rec3',document.getElementById('view'))}",t)
        n=await ev("document.querySelectorAll('.vw-host [data-vwid]').length"); ok('rec3 view '+t+' shows 3 items',n==3,n)
    ok('bar kept, table hidden',await ev("document.querySelector('.ra-bar').style.display!=='none' && document.querySelector('.ra-table').style.display==='none'"))
    await ev("localStorage.setItem('gsd.gx.view.rec3','\"native\"');K.views.apply('rec3',document.getElementById('view'))"); ok('native view restored',await ev("document.querySelector('.ra-table').style.display!=='none' && !document.querySelector('.vw-host')"))
    await ev("localStorage.setItem('gsd.gx.view.rec3','\"cards\"');K.views.apply('rec3',document.getElementById('view'))")
    await pg.click('.vw-host [data-vwid=a]',button='right'); await pg.wait_for_timeout(80); L=await ev("Array.from(document.querySelectorAll('.menu > *')).map(x=>x.textContent)"); ok('item right-click menu works inside a view',any('Rename' in x for x in L),L[:4])
    await ev("localStorage.setItem('gsd.gx.view.rec3','\"board\"');K.views.apply('rec3',document.getElementById('view'))"); ok('board groups by status',await ev("document.querySelectorAll('.vw-col').length")==2)
    await ev("localStorage.setItem('gsd.gx.view.rec3','\"timeline\"');K.views.apply('rec3',document.getElementById('view'))"); ok('timeline groups by month',await ev("document.querySelectorAll('.vw-grp').length")==3,await ev("document.querySelectorAll('.vw-grp').length"))
    await go('tasks'); ok('core app tasks gets View button',await ev("!!document.querySelector('[data-vwbtn]')"))
    ok('no page errors or warnings',not errs,errs[:5])
    await b.close()
  print(f"\n{len(OK)} passed, {len(BAD)} failed"); sys.exit(1 if BAD else 0)
asyncio.run(main())

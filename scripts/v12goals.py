import asyncio, json
from playwright.async_api import async_playwright
BASE='http://localhost:8801/'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2)
        async def route(r):
            if r.request.url.startswith(BASE): return await r.continue_()
            await r.abort()
        await ctx.route('**/*',route)
        # legacy single-choice profile must migrate
        await ctx.add_init_script("try{localStorage.setItem('xray.ob.seen','1'); if(!localStorage.getItem('seeded')){localStorage.setItem('seeded','1'); localStorage.setItem('xray.profile.v1', JSON.stringify({allergies:[],sens:[],goals:[],goal:'muscle',customAllergies:[],customSens:[],done:true}))}}catch(e){}")
        pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(BASE+'?nostats=1'); await pg.wait_for_timeout(1200)
        key=await pg.evaluate("XRayProfile.KEY"); print('key',key)
        print('migrated',await pg.evaluate("JSON.stringify([XRayProfile.get().focus, XRayProfile.effective()])"))
        await pg.click('#profileOpen'); await pg.wait_for_timeout(400)
        print('pressed',await pg.evaluate("[...document.querySelectorAll('#profileSheet [data-group=goal] .tgl')].map(b=>b.dataset.id+':'+b.getAttribute('aria-pressed'))"))
        await pg.click('#profileSheet [data-group=goal] .tgl[data-id=weight]'); await pg.click('#profileSheet [data-group=goal] .tgl[data-id=pregnancy]')
        print('after',await pg.evaluate("[...document.querySelectorAll('#profileSheet [data-group=goal] .tgl')].map(b=>b.dataset.id+':'+b.getAttribute('aria-pressed'))"))
        await pg.click('#profileDone'); await pg.wait_for_timeout(300)
        print('saved',await pg.evaluate("JSON.parse(localStorage.getItem(XRayProfile.KEY)).focus"))
        await pg.screenshot(path='/tmp/goals-home.png')
        await pg.evaluate("window.__xray.lookup('0038000138416')"); await pg.wait_for_function("document.getElementById('result').classList.contains('active')"); await pg.wait_for_timeout(2500)
        print('cards',await pg.evaluate("[...document.querySelectorAll('#goalCards .goalcard')].map(c=>c.querySelector('.kicker').textContent+' '+c.querySelector('.gnum').textContent)"))
        print('line',await pg.evaluate("document.getElementById('goalLine').textContent"))
        print('detail',await pg.evaluate("document.querySelectorAll('#goalDetail h4').length"))
        print('swapH',await pg.evaluate("[document.getElementById('swapH').textContent,document.getElementById('swapSub').textContent,document.getElementById('swapCard').hidden]"))
        await pg.evaluate("document.getElementById('goalCards').scrollIntoView({block:'start'})"); await pg.wait_for_timeout(500); await pg.screenshot(path='/tmp/goals-result.png')
        # story builds
        print('story',await pg.evaluate("(()=>{try{window.__xray.storyCanvas();return 'ok'}catch(e){return String(e)}})()"))
        print('errs',errs)
        await b.close()
asyncio.run(main())

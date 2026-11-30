"""v12.2 scanner test in Playwright WebKit (iPhone emulation) with a fake camera stream. usage: v12fix.py [OUTDIR] [BASE]"""
import asyncio, sys, os
from playwright.async_api import async_playwright
OUT=(sys.argv[1] if len(sys.argv)>1 else '/workspace/ingredient-xray/samples/v12-fix').rstrip('/')+'/'; os.makedirs(OUT,exist_ok=True)
BASE=sys.argv[2] if len(sys.argv)>2 else 'http://localhost:8801/'
FAKE_CAM = """
(() => {
  const c = document.createElement('canvas'); c.width = 640; c.height = 480; const x = c.getContext('2d');
  let t = 0; const draw = () => { t++; const g = x.createLinearGradient(0,0,640,480); g.addColorStop(0,'#3b4a3a'); g.addColorStop(1,'#d9d2c0'); x.fillStyle = g; x.fillRect(0,0,640,480);
    x.fillStyle = '#fff'; x.fillRect(180,160,280,160); x.fillStyle = '#111'; for (let i=0;i<40;i++) x.fillRect(200+i*6.2, 180, (i%3)+1.5, 110); x.fillStyle='#ffffff'; x.fillRect(0,0,640,40); requestAnimationFrame(draw); };
  draw();
  const stream = c.captureStream(15);
  navigator.mediaDevices.getUserMedia = async () => stream;
})();
(() => { const p = HTMLVideoElement.prototype.play; HTMLVideoElement.prototype.play = function () { const r = p.apply(this, arguments); Promise.resolve(r).catch(e => console.log('PLAYERR ' + e.name)); return r; }; })();
"""
async def main():
    async with async_playwright() as p:
        dev=p.devices['iPhone 13']
        b=await p.webkit.launch()
        for scheme in ['light','dark']:
            for attempt in range(6):
                ctx=await b.new_context(**dev, color_scheme=scheme)
                await ctx.add_init_script("localStorage.setItem('xray.ob.seen','1')")
                await ctx.add_init_script(FAKE_CAM)
                pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
                await pg.goto(BASE+'?nostats=1'); await pg.wait_for_timeout(1500)
                await pg.click('#scanBtn'); await pg.wait_for_timeout(2500)
                if not await pg.evaluate("document.getElementById('scanner').hidden"): break
                await ctx.close()
            await pg.screenshot(path=f'{OUT}{scheme}-scanner.png')
            info=await pg.evaluate("""(()=>{const out={};for(const id of ['stopBtn']){const e=document.getElementById(id);const cs=getComputedStyle(e);out[id]=[cs.color,cs.backgroundColor,e.getBoundingClientRect().width|0]}
              const l=document.querySelector('.roundbtn.photo')||document.querySelector('.roundbtn.wide');const cs=getComputedStyle(l);out.photo=[cs.color,cs.backgroundColor,l.innerText];out.video=[document.getElementById('video').videoWidth,document.getElementById('scanner').hidden];out.theme=document.documentElement.dataset.theme;out.status=document.getElementById('status').innerText;out.modes=!!document.querySelector('.modes');out.typeBtn=!!document.getElementById('scanType');return out})()""")
            print(scheme,info,'errors',errs)
            # pixel check: dark ink inside the buttons
            await ctx.close()
        await b.close()
asyncio.run(main())

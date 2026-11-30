"""v12 contrast audit: WCAG ratio for every visible text node on each screen, light + dark. usage: v12audit.py"""
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE='http://localhost:8801/'
CODE=sys.argv[1] if len(sys.argv)>1 else '0024100191345'
JS = r"""
(() => {
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const root = parse(getComputedStyle(document.documentElement).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
  const bodyBg = parse(getComputedStyle(document.body).backgroundColor);
  const page = bodyBg && bodyBg.a > 0 ? over(bodyBg, over(root, { r: 255, g: 255, b: 255, a: 1 })) : over(root, { r: 255, g: 255, b: 255, a: 1 });
  function bgOf(el) {
    const chain = []; for (let e = el; e && e.nodeType === 1; e = e.parentElement) chain.push(e);
    let bgs = [page], bad = false;
    for (let i = chain.length - 1; i >= 0; i--) {
      const cs = getComputedStyle(chain[i]); const bi = cs.backgroundImage;
      if (bi && bi !== 'none') {
        if (/gradient/.test(bi) && !/url\(/.test(bi)) { const cols = (bi.match(/rgba?\([^)]+\)/g) || []).map(parse).filter(Boolean); if (cols.length) { bgs = cols.map(c => over(c, bgs[0])); continue; } }
        bad = true;
      }
      const c = parse(cs.backgroundColor); if (c && c.a > 0) bgs = bgs.map(b => over(c, b));
    }
    return { bgs, bg: bgs[0], bad };
  }
  const out = [], seen = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode; if (!t.textContent.trim() || !/[A-Za-z0-9]/.test(t.textContent)) continue;
    const el = t.parentElement; if (!el || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'OPTION'].includes(el.tagName)) continue;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    let hid = false; for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || e.hidden) { hid = true; break; } }
    if (hid) continue;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const range = document.createRange(); range.selectNodeContents(t); const rr = range.getBoundingClientRect();
    if (rr.width < 2 || rr.bottom < 0 || rr.top > innerHeight || rr.right < 0 || rr.left > innerWidth) continue;
    const { bgs, bg: _b, bad } = bgOf(el); if (bad) continue;
    let fg = parse(cs.color); let op = 1; for (let e = el; e; e = e.parentElement) op *= parseFloat(getComputedStyle(e).opacity);
    fg = { r: fg.r, g: fg.g, b: fg.b, a: fg.a * op };
    const size = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight) >= 600, large = size >= 24 || (size >= 18.66 && bold);
    let R = 99, bg = bgs[0]; for (const b of bgs) { const f2 = over(fg, b); const r = ratio(f2, b); if (r < R) { R = r; bg = b; } }
    const need = large ? 3 : 4.5;
    if (R < need) { const key = (el.className || el.tagName) + '|' + t.textContent.trim().slice(0, 24); if (seen.has(key)) continue; seen.add(key); out.push({ path: (function(){let s=[],e=el;for(let i=0;i<4&&e;i++,e=e.parentElement)s.push(e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.className&&typeof e.className==='string'?'.'+e.className.split(' ')[0]:''));return s.join('<')})(), t: t.textContent.trim().slice(0, 40), cls: el.tagName + '.' + String(el.className).slice(0, 30), R: +R.toFixed(2), need, fg: `rgb(${fg.r | 0},${fg.g | 0},${fg.b | 0})@${fg.a.toFixed(2)}`, bg: `rgb(${bg.r | 0},${bg.g | 0},${bg.b | 0})` }); }
  }
  return out;
})()
"""
SCANJS = r"""(() => { const parse=c=>{const m=c.match(/rgba?\(([^)]+)\)/);const p=m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}};
 const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b)};
 const out=[]; document.querySelectorAll('#scanner button, #scanner label, #scanner .roundbtn, #scanner .bigscan').forEach(e=>{const cs=getComputedStyle(e); if(cs.display==='none')return; const fg=parse(getComputedStyle(e).webkitTextFillColor||cs.color), bg=parse(cs.backgroundColor); if(bg.a<0.5) return; const a=lum(fg),b=lum(bg); out.push({id:e.id||e.className, fg:cs.color, bg:cs.backgroundColor, R:+((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2)})}); return out;})()"""
async def main():
    total=0
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        for scheme in (sys.argv[2].split(',') if len(sys.argv)>2 else ['light','dark']):
            ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,color_scheme=scheme)
            async def route(r):
                if r.request.url.startswith(BASE): return await r.continue_()
                await r.abort()
            await ctx.route('**/*',route)
            pg=await ctx.new_page(); errs=[]
            pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto(BASE+'?nostats=1'); await pg.wait_for_timeout(1200)
            await pg.evaluate("localStorage.setItem('xray.ob.seen','1')")
            async def audit(name, setup=None):
                if setup: await pg.evaluate(setup)
                await pg.wait_for_timeout(700)
                res=await pg.evaluate(JS)
                print(f'[{scheme}] {name}: {len(res)} issue(s)')
                for x in res: print('   ',x)
                return len(res)
            global_total=0
            global_total+=await audit('home')
            global_total+=await audit('home-scrolled', "window.scrollTo(0,700)")
            global_total+=await audit('home-bottom', "window.scrollTo(0,99999)")
            await pg.evaluate("window.scrollTo(0,0)")
            # populate history/fav/pantry with a few products (bundled so offline works)
            for c in [CODE,'0038000138416','0016000275287']:
                await pg.evaluate(f"window.__xray.lookup('{c}')")
                try: await pg.wait_for_function("document.getElementById('result').classList.contains('active') && document.getElementById('navTitle').textContent.length>0",timeout=8000)
                except Exception: pass
                await pg.wait_for_timeout(1800)
                if c==CODE:
                    await pg.click('#favBtn'); await pg.click('#pantryBtn')
                    global_total+=await audit('result-top',"window.scrollTo(0,0)")
                    for i,y in enumerate([450,900,1350,1800,2250,2700]):
                        global_total+=await audit(f'result-scroll{i+1}',f"window.scrollTo(0,{y})")
                    await pg.evaluate("document.getElementById('details').open=true")
                    for i,y in enumerate([2500,3000,3500,4000]):
                        global_total+=await audit(f'result-details{i+1}',f"window.scrollTo(0,{y})")
                    await pg.evaluate("window.scrollTo(0,0)"); await pg.click('#ingChips .ingchip'); 
                    global_total+=await audit('ingredient-sheet')
                    await pg.keyboard.press('Escape')
                await pg.click('#backBtn'); await pg.wait_for_timeout(300)
            for t in ['history','favorites','pantry']:
                await pg.click(f'.tab[data-tab={t}]'); global_total+=await audit('list-'+t)
            await pg.click('#listEdit'); global_total+=await audit('list-pantry-edit')
            await pg.click('#listEdit')
            # empty state
            await pg.evaluate("localStorage.setItem('xray.fav.v1','[]')"); await pg.click('.tab[data-tab=home]'); await pg.click('.tab[data-tab=favorites]'); global_total+=await audit('list-empty')
            await pg.click('.tab[data-tab=home]')
            for sh in ['aboutSheet','profileSheet','foodSheet','labelSheet','howSheet']:
                global_total+=await audit(sh,f"window.__xray.closeSheet();window.__xray.openSheet('{sh}')")
                await pg.evaluate("window.__xray.closeSheet()")
            # all goals selected: goal cards, goal line, swaps
            await pg.evaluate("XRayProfile.save(Object.assign(XRayProfile.get(),{focus:['longevity','muscle','weight','pregnancy']}))")
            await pg.evaluate("window.__xray.lookup('0038000138416')"); await pg.wait_for_timeout(2500)
            for i,y in enumerate([0,500,1000,1500,2000,2600]): global_total+=await audit(f'result-allgoals{i+1}',f"window.scrollTo(0,{y})")
            await pg.click('#backBtn'); await pg.wait_for_timeout(300)
            # scanner overlay (camera area is video, so check the controls by computed colour vs their own background)
            await pg.evaluate("document.getElementById('scanner').hidden=false")
            await pg.wait_for_timeout(1200)
            sc=await pg.evaluate(SCANJS)
            print(f'[{scheme}] scanner controls', sc)
            global_total+=sum(1 for v in sc if v['R']<4.5)
            await pg.evaluate("document.getElementById('scanner').hidden=true")
            # onboarding
            await pg.evaluate("window.__xray.startOnboarding && window.__xray.startOnboarding()")
            global_total+=await audit('onboarding')
            print(f'[{scheme}] TOTAL {global_total}, errors {errs}')
            total+=global_total
            await ctx.close()
        await b.close()
    print('GRAND TOTAL',total)
asyncio.run(main())

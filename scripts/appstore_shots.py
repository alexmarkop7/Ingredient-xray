#!/usr/bin/env python3
"""Regenerates appstore/screenshots/* from the built web bundle (serve www/ on :8801 first: `cd www && python3 -m http.server 8801`).
Needs: pip install playwright pillow ; a Chrome/Chromium. Raw captures are real app screens; framed ones add a caption on a brand background."""
import os, sys, io
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'appstore/screenshots'); BASE = 'http://localhost:8801/'
SIZES = {'6.7-inch-1290x2796': (430, 932), '6.5-inch-1284x2778': (428, 926)}
CAPS = [('Scan any barcode', 'See what\u2019s really inside'), ('A see-through X-ray', 'of every ingredient, by weight'), ('What\u2019s in it, yes or no', 'Added sugar, seed oils, additives'),
        ('Find a cleaner swap', 'Better options at a glance'), ('Your goals, your allergies', 'Pick any mix. Saved on your device'), ('80+ foods, offline', 'Real brands from your store'),
        ('Know every ingredient', 'Tap one for a plain-English note'), ('Your scan history', 'Favorites and pantry too, all on-device'), ('Dark mode', 'Easy on the eyes, day or night'), ('Find it near you', 'Search Target, Walmart, Amazon and more')]
CHROME = '/usr/bin/google-chrome'
FRAME = '''<html><style>@font-face{font-family:Fredoka;src:url(file://%(font)s);font-weight:300 700}
html,body{margin:0;width:%(W)dpx;height:%(H)dpx;overflow:hidden;font-family:Fredoka}
body{background:linear-gradient(180deg,#FFD43F 0%%,#FFE58A 52%%,#FFF6E3 100%%)}
h1{position:absolute;left:0;right:0;top:%(t1)dpx;margin:0;text-align:center;font:700 %(f1)dpx/1.05 Fredoka;color:#241F1C;letter-spacing:-1px}
p{position:absolute;left:0;right:0;top:%(t2)dpx;margin:0;text-align:center;font:500 %(f2)dpx Fredoka;color:#5b4a2c}
.ph{position:absolute;left:%(x)dpx;top:%(y)dpx;width:%(w)dpx;border-radius:%(r)dpx;overflow:hidden;box-shadow:0 0 0 %(bw)dpx #241F1C,0 40px 80px rgba(36,31,28,.28)}
.ph img{display:block;width:100%%}</style><body><h1>%(c1)s</h1><p>%(c2)s</p><div class="ph"><img src="data:image/png;base64,%(b64)s"></div></body></html>'''
def frame(pw_page, raw_png, W, H, cap):
    import base64
    w = int(W * 0.86); x = (W - w) // 2
    d = dict(font=os.path.join(ROOT, 'fredoka.woff2'), W=W, H=H, t1=int(H * 0.045), f1=int(W * 0.085), t2=int(H * 0.045 + W * 0.105), f2=int(W * 0.045), x=x, y=int(H * 0.165), w=w, r=int(W * 0.07), bw=max(6, int(W * 0.007)),
             c1=cap[0], c2=cap[1], b64=base64.b64encode(raw_png).decode())
    open('/tmp/frame.html', 'w').write(FRAME % d)
    pw_page.set_viewport_size({'width': W, 'height': H}); pw_page.goto('file:///tmp/frame.html'); pw_page.wait_for_timeout(500)
    return pw_page.screenshot()
with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--allow-file-access-from-files'])
    fr = br.new_context(device_scale_factor=1).new_page()
    for name, (cw, ch) in SIZES.items():
        ctx = br.new_context(viewport={'width': cw, 'height': ch}, device_scale_factor=3, is_mobile=True, has_touch=True)
        ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith('http://localhost:8801') else r.abort())
        pg = ctx.new_page()
        pg.add_init_script("localStorage.setItem('xray.ob.seen','1');localStorage.setItem('xray.setup.skip','1');localStorage.setItem('xray.install.skip','1')")
        shots = []
        def snap(): pg.wait_for_timeout(1400); shots.append(pg.screenshot())
        pg.goto(BASE + '?nostats=1'); pg.wait_for_timeout(1500); snap()                                   # 1 home
        pg.goto(BASE + '?code=0038000138416&nostats=1'); pg.wait_for_selector('#result.active'); snap()   # 2 result
        pg.evaluate("document.getElementById('checkCard').scrollIntoView({block:'start'})"); pg.evaluate("window.scrollBy(0,-84)"); snap()  # 3 checklist
        pg.goto(BASE + '?code=0024100191345&nostats=1'); pg.wait_for_selector('#result.active'); pg.wait_for_timeout(800)  # 4 swaps (Lay's)
        pg.evaluate("(document.getElementById('swapCard')&&!document.getElementById('swapCard').hidden?document.getElementById('swapCard'):document.getElementById('simCard')).scrollIntoView({block:'start'})"); pg.evaluate("window.scrollBy(0,-84)"); snap()
        pg.goto(BASE + '?nostats=1'); pg.wait_for_timeout(1000); pg.click('#profileOpen'); pg.wait_for_timeout(500)
        for t in ['Peanuts', 'Milk', 'Build muscle', 'Lose weight']:
            try: pg.locator('#profileSheet .tgl', has_text=t).first.click()
            except Exception as e: print('allergy click', t, e)
        snap()                                                                                           # 5 allergies
        pg.keyboard.press('Escape'); pg.reload(); pg.wait_for_timeout(1200); pg.evaluate("document.getElementById('home').scrollTo(0,0);window.scrollTo(0,0)")
        pg.evaluate("[...document.querySelectorAll('h2,h3')].find(h=>/All X-rays/.test(h.textContent)).scrollIntoView({block:'start'})"); pg.evaluate("window.scrollBy(0,-20)"); snap()  # 6 library
        pg.goto(BASE + '?code=0024100191345&nostats=1'); pg.wait_for_selector('#result.active'); pg.wait_for_timeout(900)
        pg.evaluate("window.__xray.openIngredient('Soy lecithin')"); snap(); pg.keyboard.press('Escape')                       # 7 glossary
        for c in ['0016000275287', '0037600105064', '0009800895007']:
            pg.goto(BASE + '?code=' + c + '&nostats=1'); pg.wait_for_selector('#result.active'); pg.wait_for_timeout(1200); pg.click('#favBtn')
        pg.goto(BASE + '?nostats=1'); pg.wait_for_timeout(900); pg.evaluate("window.__xray.showList('history')"); snap()          # 8 history
        pg.evaluate("localStorage.setItem('xray.theme','dark')"); pg.goto(BASE + '?code=0038000138416&nostats=1'); pg.wait_for_selector('#result.active'); snap()  # 9 dark
        pg.goto(BASE + '?code=0024100191345&nostats=1'); pg.wait_for_selector('#result.active'); pg.wait_for_timeout(900)
        pg.evaluate("localStorage.removeItem('xray.theme'); document.documentElement.setAttribute('data-theme','light')"); pg.reload(); pg.wait_for_selector('#result.active'); pg.wait_for_timeout(900)
        pg.evaluate("document.getElementById('findCard').scrollIntoView({block:'center'})"); snap()                               # 10 find it at
        W, H = (1290, 2796) if name.startswith('6.7') else (1284, 2778)
        for i, (raw, cap) in enumerate(zip(shots, CAPS), 1):
            im = Image.open(io.BytesIO(raw)).convert('RGB'); assert im.size == (W, H), (im.size, W, H)
            im.save(os.path.join(OUT, 'raw-no-captions', f'{i:02d}-{name.split("-")[0]}in.png'), optimize=True)
            Image.open(io.BytesIO(frame(fr, raw, W, H, cap))).convert('RGB').save(os.path.join(OUT, name, f'{i:02d}.png'), optimize=True)
        print(name, 'done', len(shots))
        ctx.close()
    br.close()

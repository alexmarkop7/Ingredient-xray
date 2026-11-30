#!/usr/bin/env python3
"""Bundle Open Food Facts records + front photos for every library item so the app's library works offline.
Writes web/lib/products.json ({normalized code: product}) and web/lib/photo/<key>.jpg (400px)."""
import json, os, re, time, urllib.request, io
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(R, 'web')
src = open(os.path.join(W, 'app.js')).read()
FIELDS = re.search(r"const OFF_FIELDS = '([^']+)'", src).group(1)
UA = 'XRayEats/1.0 (App Store build; contact: see privacy.html)'
lib = json.load(open(os.path.join(W, 'lib/lib.json')))
os.makedirs(os.path.join(W, 'lib/photo'), exist_ok=True)
out = {}
def get(url, tries=4):
    for i in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=30).read()
        except Exception as e:
            time.sleep(2 + 3 * i)
    return None
for k, e in lib.items():
    for code in e.get('codes', []):
        d = None
        for c in dict.fromkeys([code, code.lstrip('0'), '0' + code]):
            b = get(f'https://world.openfoodfacts.org/api/v2/product/{c}.json?fields={FIELDS}')
            if b:
                j = json.loads(b)
                if j.get('status') == 1 and j.get('product'): d = j['product']; d['code'] = code; break
        if not d: print('MISSING', k, code); continue
        iu = d.get('image_front_url') or d.get('image_url') or d.get('image_front_small_url')
        if iu:
            for u in (iu.replace('.400.jpg', '.full.jpg'), iu):
                b = get(u)
                if b:
                    try:
                        im = Image.open(io.BytesIO(b)).convert('RGB'); im.thumbnail((600, 600))
                        im.save(os.path.join(W, f'lib/photo/{k}.jpg'), quality=82, optimize=True)
                        d['image_front_url'] = f'lib/photo/{k}.jpg'; d.pop('image_url', None); d.pop('image_front_small_url', None); break
                    except Exception as ex: print('img', k, ex)
        out[re.sub(r'^0+', '', code)] = d
        print('ok', k, code, d.get('product_name'), flush=True)
        time.sleep(0.7)
json.dump(out, open(os.path.join(W, 'lib/products.json'), 'w'), separators=(',', ':'))
print(len(out), 'products', os.path.getsize(os.path.join(W, 'lib/products.json')) // 1024, 'KB')

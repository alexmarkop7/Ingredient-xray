#!/usr/bin/env python3
"""Download every swap/similar thumbnail referenced by web/lib/swaps.json into web/lib/swapimg/ and rewrite the URLs to local files (offline swaps)."""
import json, os, hashlib, io, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); W = os.path.join(R, 'web')
P = os.path.join(W, 'lib/swaps.json'); s = json.load(open(P))
os.makedirs(os.path.join(W, 'lib/swapimg'), exist_ok=True)
urls = set()
def walk(o, fn):
    if isinstance(o, dict):
        for k, v in list(o.items()):
            if k == 'img' and isinstance(v, str) and v.startswith('http'): fn(o, k, v)
            else: walk(v, fn)
    elif isinstance(o, list):
        for x in o: walk(x, fn)
walk(s, lambda o, k, v: urls.add(v))
def name(u): return 'lib/swapimg/' + hashlib.md5(u.encode()).hexdigest()[:12] + '.jpg'
def get(u):
    f = os.path.join(W, name(u))
    if os.path.exists(f): return u, True
    for i in range(3):
        try:
            b = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'XRayEats/1.0'}), timeout=25).read()
            im = Image.open(io.BytesIO(b)).convert('RGB'); im.thumbnail((200, 200)); im.save(f, quality=72, optimize=True); return u, True
        except Exception as e: pass
    return u, False
with ThreadPoolExecutor(6) as ex: ok = dict(ex.map(get, sorted(urls)))
def rw(o, k, v):
    if ok.get(v): o[k] = name(v)
    else: o[k] = ''
walk(s, rw)
json.dump(s, open(P, 'w'), separators=(',', ':'), ensure_ascii=False)
print(sum(ok.values()), 'of', len(ok), 'saved')

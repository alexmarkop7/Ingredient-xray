#!/usr/bin/env python3
"""usage: setphoto.py <lib key> <OFF image id>   — replace a bundled product photo (lib/photo/<key>.jpg) with another Open Food Facts image of that product."""
import sys, json, io, os, urllib.request
from PIL import Image
k, name = sys.argv[1], sys.argv[2]
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); W = os.path.join(R, 'web')
alts = json.load(open('/tmp/altimgs.json'))[k]; u = dict(alts)[name]
for cand in (u.replace('.400.jpg', '.full.jpg'), u):
    try:
        b = urllib.request.urlopen(urllib.request.Request(cand, headers={'User-Agent': 'XRayEats/1.0'}), timeout=30).read()
        im = Image.open(io.BytesIO(b)).convert('RGB'); im.thumbnail((600, 600)); im.save(os.path.join(W, f'lib/photo/{k}.jpg'), quality=84, optimize=True); print('ok', k, name, im.size); break
    except Exception as e: print('fail', cand, e)

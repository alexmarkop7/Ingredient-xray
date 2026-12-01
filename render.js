/* X-Ray Eats poster renderer (v10 "Playful Round" type): photoreal see-through container (1080x1350 canvas), result hero crop, 9:16 story card. */
(function (root) {
  'use strict';
  const W = 1080, H = 1350, FLOOR = 1118;
  const TEX = 'tex/', TV = '?v=4';
  const FRED = "Fredoka, 'Nunito', 'Varela Round', -apple-system, Helvetica, Arial, sans-serif";
  const ANTON = FRED, SANS = FRED;   // v10: one rounded family everywhere
  const INK = '#26211C', CREAM = '#FFF8EA', YEL = '#FFD23F';
  // v10 palette: the score bands' system colors → darker text tones + soft bubble fills that read on cream
  const TONES = { '#30d158': ['#187741', '#DDF4E5'], '#a3d930': ['#42780F', '#EAF6D2'], '#ffd60a': ['#886200', '#FFF0B8'], '#ff9f0a': ['#A34C07', '#FFE4CC'], '#ff453a': ['#B33426', '#FFDCD6'], '#ffb340': ['#945800', '#FFEBC9'] };
  function tone(c) { const t = TONES[String(c || '').toLowerCase()]; return t ? { c: t[0], s: t[1] } : { c: '#A39886', s: '#F7EEDB' }; }
  root.XRayTone = tone;
  const UP = new Set(['BBQ', 'PB', 'TJ', 'USDA']);
  function sentence(t) { t = String(t || '').trim(); if (t !== t.toUpperCase()) return t; return t.toLowerCase().replace(/\b[a-z]+\b/g, w => UP.has(w.toUpperCase()) ? w.toUpperCase() : w).replace(/^\W*\w/, c => c.toUpperCase()); }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function wrap(ctx, text, maxW, maxLines) {
    const words = String(text).split(/\s+/); const lines = []; let cur = '';
    for (const wd of words) { const t = cur ? cur + ' ' + wd : wd; if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = wd; } }
    if (cur) lines.push(cur);
    if (lines.length > maxLines) { const keep = lines.slice(0, maxLines); let last = keep[maxLines - 1]; while (ctx.measureText(last + '…').width > maxW && last.length > 1) last = last.slice(0, -1); keep[maxLines - 1] = last + '…'; return keep; }
    return lines;
  }
  function rand(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------- materials: each ingredient maps to a photographic texture ----------
  // k = tile size relative to container width; liquid = flat surface; a = opacity; tint/mul = colour tweaks
  const MAT = {
    syrup: { img: 'bubbles', liquid: true, clear: true, k: 1.5, tint: 'rgba(0,0,0,0)', amber: ['rgba(214,150,52,0.55)', 'rgba(160,96,24,0.62)'], scr: 'rgba(255,196,96,0.20)', bub: 0.12, glow: 'rgba(255,226,160,0.30)', caustic: 'rgba(255,214,120,0.45)' },
    honey: { img: 'honey', liquid: true, a: 0.92, k: 1.3, gloss: 1 },
    molasses: { img: 'honey', liquid: true, a: 1, k: 1.3, mul: '#4a2410', gloss: 1 },
    caramel: { img: 'cola', liquid: true, a: 1, k: 1.2, mul: '#8a5a3a' },
    oil: { img: 'oil', liquid: true, a: 0.93, k: 1.3, gloss: 1 },
    water: { img: 'bubbles', liquid: true, clear: true, k: 0.9, tint: 'rgba(170,205,235,0.10)', bub: 0.75, glow: 'rgba(200,230,255,0.10)' },
    clear: { img: 'bubbles', liquid: true, clear: true, k: 1.2, tint: 'rgba(238,232,190,0.09)', bub: 0.22 },
    cola: { img: 'cola', liquid: true, a: 1, k: 1.0 },
    juice: { img: 'honey', liquid: true, a: 0.9, k: 1.3, mul: '#ffb347', gloss: 1 },
    milk: { img: 'milk', liquid: true, a: 1, k: 1.2 },
    tomato: { img: 'tomato', k: 1.0 }, sugar: { img: 'sugar', k: 0.75 }, salt: { img: 'salt', k: 0.6 },
    potato: { img: 'potato', k: 0.95 }, cornflour: { img: 'cornflour', k: 0.8 }, starch: { img: 'starch', k: 0.9 },
    flour: { img: 'flour', k: 0.9 }, rice: { img: 'rice', k: 0.8 }, oats: { img: 'oats', k: 0.75 },
    cocoa: { img: 'cocoa', k: 0.9 }, chocolate: { img: 'chocolate', k: 0.7 }, hazelnut: { img: 'hazelnut', k: 0.62 },
    peanut: { img: 'peanut', k: 0.62 }, almond: { img: 'almond', k: 0.62 }, milkpowder: { img: 'milkpowder', k: 0.85 },
    fat: { img: 'fat', k: 1.0 }, spice: { img: 'spice', k: 0.65 }, other: { img: 'other', k: 0.7 },
    fruit: { img: 'fruit', k: 0.8 }, veg: { img: 'veg', k: 0.7 }, fiber: { img: 'fiber', k: 0.75 }, protein: { img: 'protein', k: 0.8 },
  };
  const MAP = [
    [/high[- ]fructose|glucose[- ]fructose|fructose[- ]glucose|corn syrup|glucose syrup|rice syrup|tapioca syrup|invert|isoglucose|sirop|syrup/i, 'syrup'],
    [/molasses|treacle|melasse/i, 'molasses'], [/honey|miel|honig|agave|maple/i, 'honey'], [/caramel colou?r|e150/i, 'caramel'],
    [/carbonated water|sparkling water|soda water|eau gaz/i, 'water'], [/^water$|\bwater\b|\beau\b|\bagua\b|\bwasser\b/i, 'water'],
    [/vinegar|vinaigre|essig|vinagre|aceto|lemon juice|lime juice|acid|acide/i, 'clear'],
    [/juice|\bjus\b|\bsaft\b|zumo|nectar/i, 'juice'], [/\bmilk\b(?!.*(powder|solids|chocolate))|lait(?! en poudre)|\bcream\b/i, 'milk'],
    [/palm|shortening|butter|margarine|lard|tallow|\bfat\b|cocoa butter|shea/i, 'fat'],
    [/\boil\b|huile|\böl\b|aceite|olio|healthy fats|olive fat/i, 'oil'],
    [/tomato|tomate/i, 'tomato'], [/potato|pomme de terre|kartoffel/i, 'potato'],
    [/corn ?flour|cornmeal|maize|masa|\bcorn\b(?!.*(starch|syrup))|polenta/i, 'cornflour'],
    [/starch|amidon|stärke|almidón|maltodextrin|dextrin|e14\d\d|carbs/i, 'starch'], [/rice|\briz\b|reis|arroz/i, 'rice'],
    [/oat|avoine|hafer|avena|granola|muesli/i, 'oats'], [/flour|farine|mehl|harina|semolina|wheat|barley|rye|spelt|bran/i, 'flour'],
    [/cocoa|cacao|kakao/i, 'cocoa'], [/chocolate|chocolat/i, 'chocolate'], [/hazelnut|noisette|haselnu|avellana|nocciol/i, 'hazelnut'],
    [/peanut|arachide|erdnuss|cacahuete/i, 'peanut'], [/almond|amande|mandel|cashew|pecan|walnut|pistachio|macadamia|\bnuts?\b|seeds?\b|sesame/i, 'almond'],
    [/milk|whey|lactose|lactos|casein|dairy|yog(h)?urt|cheese|lait|milch|leche/i, 'milkpowder'],
    [/sugars?\b|sucrose|dextrose|fructose|glucose|cane|azucar|sucre|zucker|sweetener|aspartame|sucralose|stevia|acesulfame/i, 'sugar'],
    [/salt|\bsel\b|salz|\bsal\b|sodium|minerals?/i, 'salt'],
    [/fiber|fibre|inulin|cellulose/i, 'fiber'], [/protein|soy|soja|pea |egg|meat|chicken|beef|pork|fish|tofu/i, 'protein'],
    [/berr|apple|banana|strawberr|raspberr|blueberr|cherr|grape|mango|peach|pear|orange|fruit|raisin|date|fig|plum|pineapple|lemon|citrus|puree|purée/i, 'fruit'],
    [/broccoli|spinach|kale|carrot|onion|vegetable|pepper(?!.*black)|celery|cabbage|lettuce|bean|pea\b|lentil|herb|basil|parsley/i, 'veg'],
    [/spice|épice|gewürz|especia|pepper|paprika|cinnamon|oregano|cumin|turmeric|garlic|mustard|flavou?r|arôme|aroma|smoke|vanill|yeast|extract|seasoning/i, 'spice'],
  ];
  const FALLBACK = { syrup: 'syrup', oil: 'oil', powder: 'flour', grain: 'sugar', bubbles: 'water', clear: 'clear', mixed: 'other', solid: 'other' };
  function matFor(g, product) {
    if (g.isRest) return 'other';
    const n = String(g.name || '');
    if (product && product._whole) {
      if (/^water/i.test(n)) return 'water';
      if (/fiber/i.test(n)) return product._food && /fruit|berr/i.test(product._food.tag || '') ? 'fruit' : (/(leafy|veg|crucifer|green)/i.test((product._food && product._food.tag) || '') ? 'veg' : 'fiber');
      if (/sugar/i.test(n)) return 'sugar';
    }
    for (const [re, m] of MAP) if (re.test(n)) {
      if (m === 'milk' && !/(^| )en:(beverages|drinks|milks|dairy-drinks|plant-based-milks|milk-drinks|non-alcoholic-beverages)( |$)/.test(((product && product.categories_tags) || []).join(' '))) return 'milkpowder';
      return m;
    }
    return FALLBACK[g.tex] || 'other';
  }

  // ---------- asset loading (lazy) ----------
  const cache = {}; let shellsP = null; let SHELLS = null;
  function loadImg(src) {
    if (!cache[src]) cache[src] = new Promise(res => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }).then(i => { cache[src].img = i; return i; });
    return cache[src];
  }
  const got = src => cache[src] && cache[src].img;
  function shellFor(c) { return { squeeze: 'squeeze', bottle: 'bottle', can: 'can', jar: 'jar', box: 'box', bag: 'bag', tub: 'tub', tube: 'tube' }[c] || 'jar'; }
  // ---------- photo library: pre-made studio images for popular products ----------
  const LIBV = '?v=5.0'; let libP = null, LIB = null, LIBIDX = null;
  const normCode = c => String(c || '').replace(/\D/g, '').replace(/^0+/, '');
  function loadLib() {
    if (!libP) libP = fetch('lib/lib.json?v=11.0').then(r => r.json()).then(j => {
      LIB = j; LIBIDX = {}; Object.keys(j).forEach(k => { j[k].key = k; (j[k].codes || []).forEach(c => { LIBIDX[normCode(c)] = j[k]; }); (j[k].foods || []).forEach(f => { LIBIDX['food:' + f] = j[k]; }); }); return j;
    }).catch(() => (LIB = {}, LIBIDX = {}, {}));
    return libP;
  }
  async function libFor(code) { await loadLib(); if (/^food:/.test(code || '')) return LIBIDX[code] || null; return (code && LIBIDX[normCode(code)]) || null; }
  const libSrc = e => 'lib/' + e.key + '.webp' + LIBV + '.' + (e.v || 1);
  const ICON = 'icons/icon-192.png?v=10';
  async function prepare(opt) {
    loadImg(ICON);
    if (opt.lib === undefined) opt.lib = (opt.product && !opt.product._fromLabel) ? await libFor(opt.product.code) : null;
    if (opt.lib && !opt.lib.fb) { const [im] = await Promise.all([loadImg(libSrc(opt.lib)), loadImg(ICON)]); if (im) return; opt.lib = null; }
    await loadImg(ICON);
    if (!shellsP) shellsP = fetch(TEX + 'shells.json' + TV).then(r => r.json()).then(j => (SHELLS = j)).catch(() => (SHELLS = {}));
    await shellsP;
    const groups = mainGroups(opt.result.groups, opt.product._whole ? 1.5 : 3);
    const need = new Set(groups.map(g => MAT[matFor(g, opt.product)].img));
    groups.forEach(g => { const m = MAT[matFor(g, opt.product)]; if (m.bub) need.add('bubbles'); });
    const sh = shellFor(opt.container);
    await Promise.all([loadImg(TEX + 'shell-' + sh + '.webp' + TV)].concat([...need].map(n => loadImg(TEX + n + '.webp' + TV))));
    if (opt.image && opt.image.width && opt.image._cut === undefined) { try { opt.image._cut = cutout(opt.image); } catch (e) { opt.image._cut = null; } }
  }
  // mirrored tile so patterns repeat without seams
  const tiles = {};
  function tile(name) {
    if (tiles[name]) return tiles[name];
    const im = got(TEX + name + '.webp' + TV); if (!im) return null;
    const c = document.createElement('canvas'); c.width = c.height = 512; c.getContext('2d').drawImage(im, 0, 0, 512, 512);
    return (tiles[name] = c);
  }

  // ---------- product photo: lift it off a plain white background ----------
  function cutout(img) {
    const M = 640, sc = Math.min(1, M / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * sc)), h = Math.max(1, Math.round(img.height * sc));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.drawImage(img, 0, 0, w, h);
    let d; try { d = x.getImageData(0, 0, w, h); } catch (e) { return null; }
    const p = d.data, N = w * h;
    let light = 0, br = 0, bg = 0, bb = 0, n = 0;
    const border = [];
    for (let i = 0; i < w; i++) border.push(i, (h - 1) * w + i);
    for (let j = 0; j < h; j++) border.push(j * w, j * w + w - 1);
    border.forEach(k => { const r = p[k * 4], g = p[k * 4 + 1], b = p[k * 4 + 2]; if (r > 205 && g > 205 && b > 205 && Math.max(r, g, b) - Math.min(r, g, b) < 28) { light++; br += r; bg += g; bb += b; n++; } });
    if (light / border.length < 0.6) return null;
    br /= n; bg /= n; bb /= n;
    const mask = new Uint8Array(N), stack = [];
    const near = k => { const r = p[k * 4] - br, g = p[k * 4 + 1] - bg, b = p[k * 4 + 2] - bb; return r * r + g * g + b * b < 34 * 34 * 3 && p[k * 4] > 180; };
    border.forEach(k => { if (!mask[k] && near(k)) { mask[k] = 1; stack.push(k); } });
    while (stack.length) {
      const k = stack.pop(), xx = k % w, yy = (k - xx) / w;
      const nb = [xx > 0 ? k - 1 : -1, xx < w - 1 ? k + 1 : -1, yy > 0 ? k - w : -1, yy < h - 1 ? k + w : -1];
      for (const q of nb) if (q >= 0 && !mask[q] && near(q)) { mask[q] = 1; stack.push(q); }
    }
    let removed = 0; for (let k = 0; k < N; k++) removed += mask[k];
    const f = removed / N; if (f < 0.08 || f > 0.88) return null;
    // feathered alpha (3x3 box blur of the mask)
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      let s = 0, cnt = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = xx + dx, Y = yy + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) { s += mask[Y * w + X]; cnt++; } }
      p[(yy * w + xx) * 4 + 3] = Math.round(255 * (1 - s / cnt));
    }
    x.putImageData(d, 0, 0);
    // trim to content
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (p[(yy * w + xx) * 4 + 3] > 40) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
    if (x1 <= x0 || y1 <= y0) return null;
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
    o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    return o;
  }

  // ---------- scene ----------
  function backdrop(ctx, R) {
    let g = ctx.createLinearGradient(0, 0, 0, FLOOR);
    g.addColorStop(0, '#202022'); g.addColorStop(0.55, '#2b2b2d'); g.addColorStop(1, '#303032');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, FLOOR);
    g = ctx.createRadialGradient(W * 0.55, 640, 40, W * 0.55, 640, 720);
    g.addColorStop(0, 'rgba(255,255,255,0.07)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, FLOOR);
    // floor: matte dark surface that falls off toward the viewer
    g = ctx.createLinearGradient(0, FLOOR - 30, 0, H);
    g.addColorStop(0, '#2e2e30'); g.addColorStop(0.08, '#262628'); g.addColorStop(0.5, '#1a1a1b'); g.addColorStop(1, '#0e0e0f');
    ctx.fillStyle = g; ctx.fillRect(0, FLOOR - 30, W, H - FLOOR + 30);
    g = ctx.createLinearGradient(0, FLOOR - 70, 0, FLOOR + 10);
    g.addColorStop(0, 'rgba(48,48,50,0)'); g.addColorStop(1, 'rgba(48,48,50,0.0)'); ctx.fillStyle = g; ctx.fillRect(0, FLOOR - 70, W, 80);
    // grain
    for (let i = 0; i < 9000; i++) { const y = R() * H; ctx.fillStyle = R() < .5 ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.06)'; ctx.fillRect(R() * W, y, 1.6, 1.6); }
    const v = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.35, W / 2, H * 0.5, H * 0.85);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }
  function floorShadow(ctx, cx, w) {
    ctx.save(); ctx.translate(cx, FLOOR + 2); ctx.scale(1, 0.12);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, w * 0.62); g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.6, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, w * 0.62, 0, 6.2832); ctx.fill(); ctx.restore();
  }

  function geometry(container) {
    const key = shellFor(container), S = (SHELLS && SHELLS[key]) || null;
    if (!S) return null;
    const s = Math.min(780 / S.h, 410 / S.w), cw = S.w * s, ch = S.h * s;
    const cx = Math.min(736 - cw / 2, Math.max(330 + cw / 2, 565));
    const x0 = cx - cw / 2, y0 = FLOOR + 6 - ch;
    const P = S.prof.map(([y, l, r]) => [y0 + y * s, x0 + l * s, x0 + r * s]);
    const fillTop = y0 + S.fillTop * s, bottom = P[P.length - 1][0];
    const at = y => { if (y <= P[0][0]) return [P[0][1], P[0][2]]; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const t = (y - P[i - 1][0]) / Math.max(1e-6, P[i][0] - P[i - 1][0]); return [P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t, P[i - 1][2] + (P[i][2] - P[i - 1][2]) * t]; } const q = P[P.length - 1]; return [q[1], q[2]]; };
    return { key, s, cw, ch, cx, x0, y0, P, fillTop, bottom, at, img: got(TEX + 'shell-' + key + '.webp' + TV) };
  }
  function interiorPath(ctx, G) {
    ctx.beginPath(); G.P.forEach(([y, l], i) => i ? ctx.lineTo(l, y) : ctx.moveTo(l, y));
    for (let i = G.P.length - 1; i >= 0; i--) ctx.lineTo(G.P[i][2], G.P[i][0]); ctx.closePath();
  }
  // y of each boundary so each layer's volume (area in this side view) matches its share
  function cuts(G, shares) {
    const N = 500, A = [0], dy = (G.bottom - G.fillTop) / N;
    for (let i = 1; i <= N; i++) { const [l, r] = G.at(G.bottom - dy * i); A.push(A[i - 1] + Math.max(0, r - l)); }
    const out = [G.bottom]; let cum = 0;
    shares.forEach(sh => { cum += sh; const target = A[N] * Math.min(1, cum); let k = 0; while (k < N && A[k] < target) k++; out.push(G.bottom - dy * k); });
    return out;
  }
  function fillMaterial(ctx, m, G, yTop, yBot, R, lb) {
    const T = tile(m.img), k = (m.k || 1) * G.cw / 512;
    const xL = G.x0 - 4, xR = G.x0 + G.cw + 4;
    const pat = name => { const t = tile(name); return t ? ctx.createPattern(t, 'repeat') : null; };
    const paint = (name, alpha, op, scale) => {
      const p = pat(name); if (!p) return;
      ctx.save(); ctx.globalAlpha = alpha; if (op) ctx.globalCompositeOperation = op;
      const ox = xL + R() * 300, oy = yTop - R() * 300; ctx.translate(ox, oy); ctx.scale(scale, scale);
      ctx.fillStyle = p; ctx.fillRect(-(ox - xL) / scale - 2, -(oy - yTop) / scale - 2, (xR - xL) / scale + 4, (yBot - yTop + 12) / scale + 4); ctx.restore();
    };
    if (m.clear) {
      ctx.fillStyle = m.tint; ctx.fillRect(xL, yTop, xR - xL, yBot - yTop + 10);
      if (m.amber) { const ag = ctx.createLinearGradient(0, yTop, 0, lb); ag.addColorStop(0, m.amber[0]); ag.addColorStop(1, m.amber[1]); ctx.fillStyle = ag; ctx.fillRect(xL, yTop, xR - xL, yBot - yTop + 10);
        ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = m.scr; ctx.fillRect(xL, yTop, xR - xL, yBot - yTop + 10); ctx.restore(); }
      if (m.glow) { const gg = ctx.createLinearGradient(xL, 0, xR, 0); gg.addColorStop(0, 'rgba(0,0,0,0)'); gg.addColorStop(0.35, m.glow); gg.addColorStop(0.6, 'rgba(0,0,0,0)'); ctx.fillStyle = gg; ctx.fillRect(xL, yTop, xR - xL, yBot - yTop + 10); }
      paint('bubbles', m.bub, 'screen', (m.k || 1) * 0.7 * G.cw / 512);
      if (m.caustic) { const cg = ctx.createLinearGradient(0, lb - 34, 0, lb); cg.addColorStop(0, 'rgba(0,0,0,0)'); cg.addColorStop(1, m.caustic); ctx.fillStyle = cg; ctx.fillRect(xL, lb - 34, xR - xL, 34); }
      return;
    }
    if (!T) { ctx.fillStyle = '#777'; ctx.fillRect(xL, yTop, xR - xL, yBot - yTop + 10); return; }
    paint(m.img, m.a || 1, null, k);
    if (m.mul) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = m.mul; ctx.fillRect(xL, yTop, xR - xL, yBot - yTop + 10); ctx.restore(); }
    if (m.bub) paint('bubbles', m.bub, 'screen', 0.8 * G.cw / 512);
  }
  function edgeFn(m, h, seed) {
    const R = rand(seed * 7919 + 13);
    if (m.liquid) return () => 0;
    const A = Math.max(1.5, Math.min(m.k > 0.85 ? 6 : 4, h * 0.09)) * (m.k < 0.66 ? 1.6 : 1);
    const ph = [R() * 6.28, R() * 6.28, R() * 6.28], f = [0.021 + R() * 0.01, 0.055 + R() * 0.02, 0.13 + R() * 0.05];
    return x => A * (0.55 * Math.sin(x * f[0] + ph[0]) + 0.3 * Math.sin(x * f[1] + ph[1]) + 0.15 * Math.sin(x * f[2] + ph[2]));
  }

  function drawContents(ctx, G, groups, product, R) {
    const bottomUp = groups.slice().reverse();
    const fillH = G.bottom - G.fillTop;
    const MIN = Math.max(56, Math.min(76, fillH / (groups.length * 1.8)));
    let kb = 0, cy, vis;
    for (let it = 0; it < 80; it++) {
      vis = bottomUp.map(g => Math.max(g.est, kb)); const sum = vis.reduce((a, v) => a + v, 0); vis = vis.map(v => v / sum);
      cy = cuts(G, vis); const minH = Math.min(...bottomUp.map((_, i) => cy[i] - cy[i + 1]));
      if (minH >= MIN - 0.5 || kb > 80) break; kb += 0.75;
    }
    const layers = bottomUp.map((g, i) => ({ g, m: MAT[matFor(g, product)], yBot: cy[i], yTop: cy[i + 1], i }));
    ctx.save(); interiorPath(ctx, G); ctx.clip();
    // faint inner back wall so empty glass reads as glass
    const xl = G.x0, xr = G.x0 + G.cw;
    // draw from the top layer down; each lower layer paints over its own region with an organic top edge
    for (let j = layers.length - 1; j >= 0; j--) {
      const L = layers[j], h = L.yBot - L.yTop, e = edgeFn(L.m, h, j + 1);
      L.edge = e;
      ctx.save(); ctx.beginPath(); ctx.moveTo(xl - 4, G.bottom + 20);
      for (let x = xl - 4; x <= xr + 4; x += 3) ctx.lineTo(x, L.yTop + e(x));
      ctx.lineTo(xr + 4, G.bottom + 20); ctx.closePath(); ctx.clip();
      fillMaterial(ctx, L.m, G, L.yTop - 8, G.bottom + 10, R, L.yBot);
      // gentle top-lit shading inside this layer
      const sg = ctx.createLinearGradient(0, L.yTop - 6, 0, L.yBot);
      sg.addColorStop(0, L.m.liquid ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.06)'); sg.addColorStop(0.35, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.20)');
      ctx.fillStyle = sg; ctx.fillRect(xl - 4, L.yTop - 8, G.cw + 8, h + 8);
      ctx.restore();
      // boundary: contact shadow on the layer above + a lit rim (meniscus for liquids)
      if (j < layers.length - 1) {
        const up = layers[j + 1];
        const cg = ctx.createLinearGradient(0, L.yTop - 12, 0, L.yTop + 2);
        cg.addColorStop(0, 'rgba(0,0,0,0)'); cg.addColorStop(1, up.m.clear ? 'rgba(0,0,0,0.10)' : 'rgba(0,0,0,0.28)');
        ctx.save(); ctx.beginPath(); ctx.moveTo(xl - 4, L.yTop - 14); for (let x = xl - 4; x <= xr + 4; x += 3) ctx.lineTo(x, L.yTop + e(x)); ctx.lineTo(xr + 4, L.yTop - 14); ctx.closePath(); ctx.clip();
        ctx.fillStyle = cg; ctx.fillRect(xl - 4, L.yTop - 14, G.cw + 8, 18); ctx.restore();
      }
      ctx.save(); ctx.beginPath();
      for (let x = xl - 4; x <= xr + 4; x += 3) { const y = L.yTop + e(x); x === xl - 4 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.strokeStyle = L.m.liquid ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.16)'; ctx.lineWidth = L.m.liquid ? 2 : 1.4; ctx.stroke();
      if (L.m.liquid) { ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 7; ctx.stroke(); }
      ctx.restore();
    }
    // cylindrical depth: contents darken toward the walls, brighter in the middle
    const dg = ctx.createLinearGradient(xl, 0, xr, 0);
    dg.addColorStop(0, 'rgba(0,0,0,0.62)'); dg.addColorStop(0.1, 'rgba(0,0,0,0.30)'); dg.addColorStop(0.3, 'rgba(0,0,0,0.04)');
    dg.addColorStop(0.55, 'rgba(0,0,0,0)'); dg.addColorStop(0.8, 'rgba(0,0,0,0.12)'); dg.addColorStop(0.93, 'rgba(0,0,0,0.38)'); dg.addColorStop(1, 'rgba(0,0,0,0.66)');
    ctx.fillStyle = dg; ctx.fillRect(xl, layers[layers.length - 1].yTop - 12, G.cw, G.bottom - layers[layers.length - 1].yTop + 24);
    // soft key light from upper-left
    const kg = ctx.createLinearGradient(xl, 0, xr, 0);
    kg.addColorStop(0.12, 'rgba(255,255,255,0)'); kg.addColorStop(0.22, 'rgba(255,255,255,0.09)'); kg.addColorStop(0.34, 'rgba(255,255,255,0)');
    ctx.fillStyle = kg; ctx.fillRect(xl, layers[layers.length - 1].yTop, G.cw, G.bottom - layers[layers.length - 1].yTop);
    // bottom: glass base thickness tints the lowest few px
    const bg = ctx.createLinearGradient(0, G.bottom - 14, 0, G.bottom);
    bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(1, 'rgba(0,0,0,0.35)'); ctx.fillStyle = bg; ctx.fillRect(xl, G.bottom - 14, G.cw, 14);
    ctx.restore();
    return layers;
  }

  function drawProduct(ctx, opt, G) {
    const product = opt.product, img = opt.image;
    const right = G.x0 - 34, left = 40, avail = right - left, pcx = left + avail / 2;
    const maxH = Math.min(G.ch * 0.98, 700), maxW = Math.min(avail, 330);
    if (product._emoji) {
      const sz = Math.min(280, maxW);
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = `${sz}px 'Apple Color Emoji','Noto Color Emoji','Segoe UI Emoji', sans-serif`;
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18; ctx.fillText(product._emoji, pcx, FLOOR - 8); ctx.restore();
      floorShadow(ctx, pcx, sz * 0.8); return;
    }
    if (img && img.width) {
      const src = img._cut || img, ar = src.width / src.height;
      let ph = maxH, pw = ph * ar; if (pw > maxW) { pw = maxW; ph = pw / ar; }
      const x = pcx - pw / 2, y = FLOOR + 4 - ph;
      floorShadow(ctx, pcx, pw);
      if (img._cut) {
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10; ctx.drawImage(src, x, y, pw, ph); ctx.restore();
        // studio light falloff on the product
        ctx.save(); ctx.globalCompositeOperation = 'source-atop';
        ctx.restore();
      } else {
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 36; ctx.shadowOffsetY = 14; roundRect(ctx, x, y, pw, ph, 16); ctx.fillStyle = '#222'; ctx.fill(); ctx.restore();
        ctx.save(); roundRect(ctx, x, y, pw, ph, 16); ctx.clip(); ctx.drawImage(src, x, y, pw, ph); ctx.restore();
        ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 2; roundRect(ctx, x, y, pw, ph, 16); ctx.stroke();
      }
      return;
    }
    const w = Math.min(260, maxW), h = Math.min(380, maxH), x = pcx - w / 2, y = FLOOR - h;
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; roundRect(ctx, x, y, w, h, 16); ctx.fill();
    ctx.fillStyle = '#a0a0a6'; ctx.font = `700 26px ${SANS}`; ctx.textAlign = 'center';
    wrap(ctx, (product.product_name || 'Product'), w - 36, 4).forEach((l, i) => ctx.fillText(l, pcx, y + h / 2 - 30 + i * 34));
  }

  function drawLabels(ctx, G, layers, S) {
    S = S || 1;
    const LX = G.x0 + G.cw + 44, LW = W - LX - 34;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    layers.forEach(L => {
      const gp = L.g, y = (L.yTop + L.yBot) / 2, band = L.yBot - L.yTop - 4;
      const [, r] = G.at(y), edgeX = r - 12;
      const name = shortName(gp.name);
      if (ctx.canvas._hits) { ctx.canvas._hits.push({ x0: G.x0, x1: W, y0: L.yTop, y1: L.yBot, name: gp.name, members: gp.members || null }); }
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(edgeX, y); ctx.lineTo(LX - 14, y); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(edgeX, y, 4.5, 0, 6.283); ctx.fill();
      let pf = Math.min(74, Math.max(30, band * 0.52)) * S, nf = Math.max(22, Math.min(32, pf * 0.46)) * S;
      ctx.font = `500 ${nf}px ${SANS}`; const nl = wrap(ctx, name, LW, band > pf + nf * 2.7 ? 2 : 1);
      const need2 = pf * 0.95 + nl.length * nf * 1.12 + 4;
      if (band >= need2 && band >= 88) {
        const top = y - need2 / 2;
        ctx.fillStyle = YEL; ctx.font = `600 ${pf}px ${ANTON}`; ctx.fillText(gp.label, LX, top + pf * 0.48);
        ctx.fillStyle = '#ffffff'; ctx.font = `500 ${nf}px ${SANS}`;
        nl.forEach((l, i) => ctx.fillText(l, LX, top + pf * 0.95 + 4 + nf * 0.56 + i * nf * 1.12));
      } else {
        let fs = Math.max(26, Math.min(42, band * 0.66)) * S;
        const fit = () => { ctx.font = `600 ${fs}px ${ANTON}`; const a = ctx.measureText(gp.label + '  ').width; ctx.font = `500 ${fs * 0.7}px ${SANS}`; return a + ctx.measureText(name).width; };
        while (fit() > LW && fs > 22) fs -= 1;
        ctx.font = `600 ${fs}px ${ANTON}`; ctx.fillStyle = YEL; ctx.fillText(gp.label, LX, y + 1);
        const pw = ctx.measureText(gp.label + '  ').width;
        ctx.font = `500 ${fs * 0.7}px ${SANS}`; let nm = name;
        while (ctx.measureText(nm).width > LW - pw && nm.length > 3) nm = nm.slice(0, -2).trim() + '…';
        ctx.fillStyle = '#ffffff'; ctx.fillText(nm, LX + pw, y + 2);
      }
    });
    ctx.textBaseline = 'alphabetic';
  }

  /** draw(canvas, {product, result, image, headline, container, subtitle}) — call prepare(opt) first */
  function draw(canvas, opt) {
    const { product, result } = opt;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d'); canvas._hits = [];
    if (opt.lib && got(libSrc(opt.lib))) { canvas._bounds = drawLib(ctx, opt); return canvas; }
    const R = rand(1234567);
    backdrop(ctx, R);
    // headline
    if (!opt.noHeadline) headline(ctx, opt.headline, opt.subtitle, 172);

    const G = geometry(opt.container);
    const groups = mainGroups(result.groups, product._whole ? 1.5 : 3);
    if (!G) return canvas;
    drawProduct(ctx, opt, G);
    floorShadow(ctx, G.cx, G.cw * 0.95);
    const layers = drawContents(ctx, G, groups, product, R);
    if (G.img) { ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.drawImage(G.img, G.x0, G.y0, G.cw, G.ch); ctx.restore(); }
    drawLabels(ctx, G, layers, opt.noHeadline ? 1.2 : 1.08);
    canvas._G = G;

    if (!opt.noFooter) footer(ctx, product);
    return canvas;
  }

  // the X-Ray Eats lockup (Scan Bite icon + wordmark), centred on cx, icon height h
  function lockup(ctx, cx, cy, h, color, align) {
    const icon = got(ICON); ctx.save(); ctx.font = `600 ${Math.round(h * 0.66)}px ${FRED}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const tw = ctx.measureText('X-Ray Eats').width, gap = h * 0.26, tot = h + gap + tw, x0 = align === 'left' ? cx : cx - tot / 2;
    if (icon) ctx.drawImage(icon, x0, cy - h / 2, h, h); else { ctx.fillStyle = YEL; roundRect(ctx, x0, cy - h / 2, h, h, h * 0.22); ctx.fill(); }
    ctx.fillStyle = color || '#ffffff'; ctx.fillText('X-Ray Eats', x0 + h + gap, cy + h * 0.03); ctx.restore();
    return tot;
  }
  function footer(ctx, product) {
    const fy = 1258;
    ctx.save(); ctx.globalAlpha = 1; lockup(ctx, W / 2, fy, 58, '#ffffff'); ctx.restore();
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.font = `400 22px ${SANS}`; ctx.fillStyle = 'rgba(255,255,255,0.55)';
    const src = product._whole ? 'Typical composition · USDA' : product._rough ? 'Rough estimate · source data may be incomplete · Open Food Facts' : product._fromLabel ? 'Estimate from your label · not medical advice' : 'Estimate · not medical advice · Open Food Facts';
    ctx.fillText(src, W / 2, 1322);
  }

  function headline(ctx, text, sub, y) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#ffffff'; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    let fs = 96; const hl = sentence(text || "What's inside.");
    do { ctx.font = `600 ${fs}px ${FRED}`; fs -= 4; } while (ctx.measureText(hl).width > 980 && fs > 40);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 14; ctx.fillText(hl, W / 2, y); ctx.restore();
    ctx.font = `500 30px ${FRED}`; ctx.fillStyle = YEL;
    ctx.fillText(sentence(sub || 'Estimated share by weight'), W / 2, y + 58);
  }
  function drawLib(ctx, opt) {
    const e = opt.lib, im = got(libSrc(e));
    ctx.drawImage(im, 0, 0, W, H);
    // gentle top fade so the headline always reads
    let g = ctx.createLinearGradient(0, 0, 0, 360); g.addColorStop(0, 'rgba(10,10,11,0.55)'); g.addColorStop(1, 'rgba(10,10,11,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 360);
    const ty = Math.max(172, Math.min(e.top - 170, 400));
    if (!opt.noHeadline) headline(ctx, e.title || opt.headline, opt.subtitle, ty);
    // labels: block per layer, de-overlapped, short elbow leaders from a dot on the glass
    const gx1 = e.gx[1], LX = gx1 + 46, LW = W - LX - 26;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    const n = e.labels.length, big = opt.noHeadline ? 1.24 : 1.1, PF = (n > 4 ? 54 : 62) * big, NF = Math.round(25 * big), LH = NF * 1.16;
    const blocks = e.labels.map((l, i) => {
      const [y0, y1] = e.layers[i]; ctx.font = `500 ${NF}px ${SANS}`;
      const lines = wrap(ctx, String(l[1]), LW, 3);
      const h = PF * 0.86 + 8 + lines.length * LH;
      return { pct: l[0], lines, h, mid: (y0 + y1) / 2, want: (y0 + y1) / 2 };
    });
    // place: each block centred on its layer, pushed apart (gap 14) and kept inside [ty+110, H-120]
    const gap = 14, lo = opt.noHeadline ? Math.min(ty + 110, e.top - 20) : ty + 110, hi = H - 112;
    blocks.forEach(b => { b.c = b.want; });
    for (let it = 0; it < 60; it++) {
      for (let i = 1; i < n; i++) { const a = blocks[i - 1], b = blocks[i]; const need = a.h / 2 + b.h / 2 + gap; const d = b.c - a.c; if (d < need) { const p = (need - d) / 2; a.c -= p; b.c += p; } }
      blocks.forEach(b => { b.c = Math.max(lo + b.h / 2, Math.min(hi - b.h / 2, b.c)); });
    }
    blocks.forEach((b, i) => {
      if (ctx.canvas._hits) { const lay = e.layers[i]; ctx.canvas._hits.push({ x0: e.gx[0], x1: W, y0: Math.min(lay[0], b.c - b.h / 2), y1: Math.max(lay[1], b.c + b.h / 2), name: String(e.labels[i][1]) }); }
      const top = b.c - b.h / 2, ly = top + PF * 0.42, dotX = gx1 - 30;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(dotX, b.mid); ctx.lineTo(gx1 + 10, b.mid); ctx.lineTo(LX - 12, ly); ctx.lineTo(LX - 12, ly - 0.01); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(LX - 12, ly - PF * 0.36); ctx.lineTo(LX - 12, ly + PF * 0.36); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(dotX, b.mid, 5, 0, 6.283); ctx.fill();
      ctx.fillStyle = YEL; ctx.font = `600 ${PF}px ${ANTON}`; ctx.fillText(b.pct, LX, top + PF * 0.86);
      ctx.fillStyle = '#ffffff'; ctx.font = `500 ${NF}px ${SANS}`;
      b.lines.forEach((t, k) => ctx.fillText(t, LX, top + PF * 0.86 + 8 + NF * 0.95 + k * LH));
    });
    if (!opt.noFooter) footer(ctx, opt.product);
    return { top: Math.min(...blocks.map(b => b.c - b.h / 2)), bottom: Math.max(...blocks.map(b => b.c + b.h / 2)) };
  }

  // keep the main ingredients (≥3%, max 4), merge the rest into "Other"
  function mainGroups(groups, minShare) {
    minShare = minShare || 3;
    const all = [];
    groups.forEach(g => { if (g.isRest || /\+ more$/.test(g.name)) all.push(Object.assign({}, g, { _rest: true })); else all.push(g); });
    const keep = all.filter(g => !g._rest && g.est >= minShare).slice(0, 4);
    const rest = all.filter(g => !keep.includes(g));
    const out = keep.map(g => Object.assign({}, g));
    const restSum = rest.reduce((a, g) => a + g.est, 0);
    if (rest.length && restSum >= 0.5) {
      out.push({ name: rest.length === 1 && !rest[0]._rest ? rest[0].name : 'Other', est: restSum, color: rest.length === 1 ? rest[0].color : '#6b5a4e', tex: 'mixed', isRest: true });
    }
    const floors = out.map(g => Math.floor(g.est)); let left = Math.round(out.reduce((a, g) => a + g.est, 0)) - floors.reduce((a, v) => a + v, 0);
    out.map((g, i) => [g.est - floors[i], i]).sort((x, y) => y[0] - x[0]).forEach(([, i]) => { if (left > 0) { floors[i]++; left--; } });
    out.forEach((g, i) => { g.label = floors[i] < 1 ? '<1%' : floors[i] + '%'; });
    return out;
  }
  const SHORT = [[/(degerminated )?(yellow )?corn ?(flour|meal)/i, 'Corn flour'], [/dried potato(es)?|potato flakes|dehydrated potato(es)?/i, 'Dried potatoes'], [/^potatoes?$/i, 'Potatoes'], [/hazelnuts?/i, 'Hazelnuts'], [/high[- ]fructose corn syrup|glucose[- ]fructose syrup/i, 'Corn syrup'], [/carbonated water/i, 'Water'], [/distilled (white )?vinegar/i, 'Vinegar'], [/modified (food |corn )?starch/i, 'Starch'],
    [/tomato (paste|concentrate|puree)/i, 'Tomato'], [/skim(med)? milk( powder)?/i, 'Milk powder'], [/(fat-)?reduced (fat )?cocoa|cocoa powder/i, 'Cocoa'], [/vegetable oil|palm oil/i, m => m[0].replace(/^\w/, c => c.toUpperCase())],
    [/natural flavou?rs?/i, 'Flavors'], [/caramel colou?r/i, 'Caramel color'], [/starch & other carbs/i, 'Carbs'], [/natural sugars/i, 'Sugars'], [/vitamins, minerals.*|minerals.*more/i, 'Minerals'], [/healthy fats/i, 'Fats']];
  function shortName(n) {
    n = String(n || '').replace(/\s*\([^)]*\)/g, '').replace(/\s*\[[^\]]*\]/g, '').trim();
    for (const [re, rep] of SHORT) { const m = n.match(re); if (m) return typeof rep === 'function' ? rep(m) : rep; }
    n = n.replace(/\b(organic|natural|distilled|concentrated|refined|pure|fresh|dried|dehydrated|enriched)\b\s*/gi, '').trim();
    const w = n.split(/\s+/); if (w.length > 3) n = w.slice(0, 3).join(' ');
    return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();
  }


  function ring(ctx, x, y, r, lw, score, color) {
    ctx.lineCap = 'round'; ctx.lineWidth = lw;
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    const a0 = -Math.PI / 2, a1 = a0 + Math.PI * 2 * Math.max(0.01, score / 100);
    ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = 30; ctx.strokeStyle = color; ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.stroke(); ctx.restore();
  }
  /** result-screen hero: the poster scene without headline/footer, cropped to the product + labels */
  function drawHero(canvas, opt, aspect) {
    const tmp = document.createElement('canvas'); draw(tmp, Object.assign({}, opt, { noFooter: true, noHeadline: true }));
    let y0, y1, keep = null;
    if (tmp._bounds && opt.lib) {
      const e = opt.lib, lay = e.layers, bt = tmp._bounds;
      y0 = Math.min(e.top - 80, lay[0][0] - 60, bt.top - 40); y1 = Math.max(lay[lay.length - 1][1] + 70, bt.bottom + 34); keep = [Math.min(e.top - 30, bt.top - 12), Math.max(bt.bottom + 16, lay[lay.length - 1][1] + 16)];
    } else if (tmp._G) {
      const G = tmp._G; y0 = Math.min(G.y0, FLOOR - 640) - 50; y1 = FLOOR + 70;
    } else { y0 = 240; y1 = 1200; }
    y0 = Math.max(0, Math.round(y0)); y1 = Math.min(H, Math.round(y1));
    if (y1 - y0 < 640) { const c = (y0 + y1) / 2; y0 = Math.max(0, Math.round(c - 320)); y1 = Math.min(H, y0 + 640); }
    if (aspect) {   // fixed aspect (cards, thumbs, OG): grow or trim the window around its centre, inside the poster
      const want = Math.min(H, Math.round(W / aspect)), cur = y1 - y0;
      y0 = Math.round(want < cur ? y0 + (cur - want) * 0.3 : y0 - (want - cur) / 2); y1 = y0 + want;
      if (keep && keep[1] - keep[0] + 20 > want) {   // labels taller than the frame: shrink the scene to fit, pad the sides with the backdrop
        const need = keep[1] - keep[0] + 20, sy = Math.max(0, keep[0] - 10), k = want / need, dw = Math.round(W * k);
        canvas.width = W; canvas.height = want; canvas._hits = []; const c = canvas.getContext('2d');
        const px = tmp.getContext('2d').getImageData(4, Math.min(H - 1, sy + 10), 1, Math.min(need, H - sy) - 20).data; let r = 0, g = 0, b = 0, n = px.length / 4;
        for (let i = 0; i < px.length; i += 4) { r += px[i]; g += px[i + 1]; b += px[i + 2]; }
        c.fillStyle = `rgb(${r / n | 0},${g / n | 0},${b / n | 0})`; c.fillRect(0, 0, W, want);
        const ox = Math.round((W - dw) / 2), bg = c.fillStyle; c.drawImage(tmp, 0, sy, W, Math.min(need, H - sy), ox, 0, dw, Math.round(Math.min(need, H - sy) * k));
        [[ox, ox + 40], [ox + dw, ox + dw - 40]].forEach(([a0, a1]) => { const gr = c.createLinearGradient(a0, 0, a1, 0); gr.addColorStop(0, bg); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(Math.min(a0, a1) - 1, 0, 42, want); });
        return canvas;
      }
      if (keep) y0 = Math.round(Math.min(keep[0], Math.max(keep[1] - want, y0))), y1 = y0 + want; if (y0 < 0) { y1 -= y0; y0 = 0; } if (y1 > H) { y0 -= y1 - H; y1 = H; }
    }
    canvas.width = W; canvas.height = y1 - y0;
    canvas.getContext('2d').drawImage(tmp, 0, y0, W, y1 - y0, 0, 0, W, y1 - y0);
    canvas._hits = (tmp._hits || []).map(h => Object.assign({}, h, { y0: h.y0 - y0, y1: h.y1 - y0 }));
    return canvas;
  }
  function ring(ctx, x, y, r, lw, score, color, track) {
    ctx.lineCap = 'round'; ctx.lineWidth = lw;
    ctx.strokeStyle = track || 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    if (score == null) return;
    const a0 = -Math.PI / 2, a1 = a0 + Math.PI * 2 * Math.max(0.01, score / 100);
    ctx.strokeStyle = color; ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.stroke();
  }
  /** 9:16 story card, Playful Round: cream, lockup, product, two equal score bubbles, the X-ray, chips, link */
  function drawStory(canvas, opt) {
    const SW = 1080, SH = 1920; canvas.width = SW; canvas.height = SH;
    const ctx = canvas.getContext('2d'); const sc = opt.score, mac = sc.macros || {};
    ctx.fillStyle = CREAM; ctx.fillRect(0, 0, SW, SH);
    // soft bubbles in the corners
    ctx.fillStyle = 'rgba(255,210,63,0.20)'; ctx.beginPath(); ctx.arc(SW + 40, 120, 260, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(-60, SH - 140, 220, 0, 6.283); ctx.fill();
    lockup(ctx, 70, 128, 84, INK, 'left');
    // title + fact
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = INK;
    let fs = 82; const t = String(opt.title || opt.product.product_name || 'This food');
    do { ctx.font = `600 ${fs}px ${FRED}`; fs -= 2; } while (wrap(ctx, t, 940, 2).length > 1 && ctx.measureText(t).width > 940 * 1.9 && fs > 52);
    const tl = wrap(ctx, t, 940, 2); tl.forEach((ln, i) => ctx.fillText(ln, 70, 290 + i * (fs + 8)));
    let y = 290 + (tl.length - 1) * (fs + 8);
    if (opt.fact) { ctx.font = `400 40px ${FRED}`; ctx.fillStyle = '#6F655A'; const fl = wrap(ctx, opt.fact, 940, 2); fl.forEach((ln, i) => ctx.fillText(ln, 70, y + 70 + i * 52)); y += 70 + (fl.length - 1) * 52; }
    // two equal bubbles
    const by = y + 50, bw = 455, bh = 330, gap = 30;
    const bubble = (x, num, label, band, color) => {
      const T = tone(color); ctx.fillStyle = T.s; roundRect(ctx, x, by, bw, bh, 80); ctx.fill();
      ring(ctx, x + bw / 2, by + 140, 96, 30, num, T.c, 'rgba(255,255,255,0.85)');
      ctx.textAlign = 'center'; ctx.fillStyle = T.c; ctx.font = `600 ${num != null && num >= 100 ? 88 : 104}px ${FRED}`; ctx.textBaseline = 'middle'; ctx.fillText(num == null ? '–' : String(num), x + bw / 2, by + 146);
      ctx.textBaseline = 'alphabetic'; ctx.fillStyle = INK; ctx.font = `600 44px ${FRED}`; ctx.fillText(label, x + bw / 2, by + 290 - 16);
      ctx.fillStyle = T.c; ctx.font = `500 32px ${FRED}`; ctx.fillText(band || '', x + bw / 2, by + 314);
    };
    bubble(70, sc.score, 'Longevity', sc.band.name, sc.band.color);
    if (mac.ok) bubble(70 + bw + gap, mac.score, 'Macros', mac.band.name, mac.band.color); else bubble(70 + bw + gap, null, 'Macros', 'Incomplete', null);
    y = by + bh;
    if (opt.goalPill) {
      ctx.font = `500 34px ${FRED}`; ctx.textAlign = 'center'; const T = tone(opt.goalPill.color), gw = ctx.measureText(opt.goalPill.text).width + 70, gy = y + 34;
      ctx.fillStyle = T.s; roundRect(ctx, SW / 2 - gw / 2, gy, gw, 66, 33); ctx.fill(); ctx.fillStyle = T.c; ctx.fillText(opt.goalPill.text, SW / 2, gy + 45); y = gy + 66;
    }
    // the X-ray, in a dark rounded card, fit into what's left above the chips
    const hc = drawHero(document.createElement('canvas'), opt);
    const top = y + 40, maxH = SH - 300 - top; let pw = 940, ph = pw * hc.height / hc.width; if (ph > maxH) { ph = maxH; pw = ph * hc.width / hc.height; }
    const px = (SW - pw) / 2;
    ctx.save(); roundRect(ctx, 70, top, 940, ph, 70); ctx.clip(); ctx.fillStyle = '#17171a'; ctx.fillRect(70, top, 940, ph); ctx.drawImage(hc, px, top, pw, ph); ctx.restore();
    // chips (macro chips, else the top longevity reasons)
    const chips = (mac.ok && mac.chips && mac.chips.length ? mac.chips.slice(0, 4).map(c => ({ text: c.label, kind: c.kind })) : (sc.reasons || []).filter(r => r.chip).slice(0, 3).map(r => ({ text: r.chip, kind: r.pts > 0 ? 'up' : 'down' })));
    ctx.font = `500 34px ${FRED}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const cw2 = chips.map(r => ctx.measureText(r.text).width + 56), cg = 14;
    let x = SW / 2 - (cw2.reduce((a, v) => a + v, 0) + cg * Math.max(0, chips.length - 1)) / 2; const yC = top + ph + 78;
    chips.forEach((r, i) => {
      const T = r.kind === 'up' ? ['#DDF4E5', '#157a40'] : r.kind === 'amb' ? ['#FFEBC9', '#a35f00'] : ['#FFDCD6', '#b8301f'];
      ctx.fillStyle = T[0]; roundRect(ctx, x, yC - 33, cw2[i], 66, 33); ctx.fill(); ctx.fillStyle = T[1]; ctx.fillText(r.text, x + cw2[i] / 2, yC + 1); x += cw2[i] + cg;
    });
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#A39886'; ctx.font = `400 28px ${FRED}`; ctx.fillText(opt.product && opt.product._rough ? 'Rough estimate · source data may be incomplete' : 'Estimate · not medical advice', SW / 2, SH - 104);
    ctx.fillStyle = INK; ctx.font = `600 34px ${FRED}`; ctx.fillText(opt.url || 'alexmarkop7.github.io/Ingredient-xray', SW / 2, SH - 56);
    return canvas;
  }
  root.XRayRender = { draw, drawStory, drawHero, prepare, ring, lockup, tone, mainGroups, shortName, matFor, W, H, loadLib, libFor, libSrc, get LIB() { return LIB; } };
})(typeof self !== 'undefined' ? self : this);

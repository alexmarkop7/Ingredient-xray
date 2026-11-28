/* Label mode: in-browser OCR (Tesseract.js, bundled locally) + parsers for ingredient lists and nutrition panels. */
(function (root) {
  'use strict';
  let workerP = null;
  function baseUrl() { return new URL('.', (typeof location !== 'undefined' ? location.href : 'http://localhost/')).href; }
  // Tesseract (about 70 KB of JS plus a 10 MB language file) is fetched only when the label option is used.
  let tessP = null;
  function loadTesseract() {
    if (typeof Tesseract !== 'undefined') return Promise.resolve();
    if (!tessP) tessP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'tesseract.min.js'; s.async = true; s.onload = res; s.onerror = () => { tessP = null; rej(new Error('Could not load the label reader')); }; document.head.appendChild(s); });
    return tessP;
  }
  function getWorker(onProgress) {
    if (!workerP) {
      const base = baseUrl();
      workerP = loadTesseract().then(() => Tesseract.createWorker('eng', 1, {
        workerPath: base + 'worker.min.js',
        corePath: base,                 // picks tesseract-core-simd-lstm.wasm.js or tesseract-core-lstm.wasm.js
        langPath: base.replace(/\/$/, ''), // fetches eng.traineddata.gz from the same folder
        gzip: true,
        cacheMethod: 'none',
        logger: m => { if (root.__ocrProgress) root.__ocrProgress(m); },
      })).catch(e => { workerP = null; throw e; });
    }
    return workerP;
  }

  // Grayscale + contrast stretch + upscale small photos so Tesseract sees ~2000px wide text.
  async function preprocess(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const maxSide = Math.max(img.naturalWidth, img.naturalHeight);
      const sc = Math.max(0.3, Math.min(2.5, 2200 / maxSide));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * sc); c.height = Math.round(img.naturalHeight * sc);
      const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const d = ctx.getImageData(0, 0, c.width, c.height), px = d.data;
      const hist = new Uint32Array(256);
      for (let i = 0; i < px.length; i += 4) { const g = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) | 0; px[i] = g; hist[g]++; }
      const total = px.length / 4; let lo = 0, hi = 255, acc = 0;
      for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > total * 0.01) { lo = v; break; } }
      acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > total * 0.01) { hi = v; break; } }
      const span = Math.max(30, hi - lo);
      // light-on-dark labels: invert so text is dark
      let mean = 0; for (let v = 0; v < 256; v++) mean += v * hist[v]; mean /= total;
      const inv = mean < 110;
      for (let i = 0; i < px.length; i += 4) { let g = Math.max(0, Math.min(255, (px[i] - lo) * 255 / span)); if (inv) g = 255 - g; px[i] = px[i + 1] = px[i + 2] = g; }
      ctx.putImageData(d, 0, 0);
      // second variant: adaptive (local-mean) threshold, which copes better with glare and curved bottles
      const W = c.width, H = c.height, ii = new Float64Array((W + 1) * (H + 1));
      for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += px[(y * W + x) * 4]; ii[(y + 1) * (W + 1) + x + 1] = ii[y * (W + 1) + x + 1] + row; } }
      const r = Math.max(8, Math.round(Math.max(W, H) / 90)), b = document.createElement('canvas'); b.width = W; b.height = H;
      const bctx = b.getContext('2d'), bd = bctx.createImageData(W, H), bp = bd.data;
      for (let y = 0; y < H; y++) {
        const y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1);
        for (let x = 0; x < W; x++) {
          const x0 = Math.max(0, x - r), x1 = Math.min(W, x + r + 1);
          const sum = ii[y1 * (W + 1) + x1] - ii[y0 * (W + 1) + x1] - ii[y1 * (W + 1) + x0] + ii[y0 * (W + 1) + x0];
          const mean = sum / ((y1 - y0) * (x1 - x0)), i = (y * W + x) * 4;
          const v = px[i] < mean * 0.88 ? 0 : 255; bp[i] = bp[i + 1] = bp[i + 2] = v; bp[i + 3] = 255;
        }
      }
      bctx.putImageData(bd, 0, 0);
      return { canvas: c, binary: b, image: img };
    } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }

  async function ocr(file, onPass) {
    const w = await getWorker();
    const { canvas, binary, image } = await preprocess(file);
    if (onPass) onPass(0);
    const r1 = await w.recognize(canvas);
    if (onPass) onPass(1);
    const r2 = await w.recognize(binary);
    return { texts: [r1.data.text || '', r2.data.text || ''], text: (r1.data.text || '') + '\n\n' + (r2.data.text || ''), confidence: Math.max(r1.data.confidence, r2.data.confidence), image };
  }

  // ---------- OCR clean-up: snap words to a vocabulary of common ingredient words ----------
  const VOCAB = ('high fructose corn syrup distilled vinegar tomato paste modified starch contains less than of salt pineapple juice concentrate natural smoke flavor flavors ' +
    'flavour flavouring flavourings spice spices caramel color colour molasses sodium benzoate preservative garlic mustard flour sugar tamarind celery seed dried ' +
    'water carbonated phosphoric citric acid caffeine aspartame potassium sucralose acesulfame palm oil hazelnuts hazelnut skim milk cocoa lecithin emulsifier ' +
    'vanillin artificial soy soybean canola sunflower vegetable cottonseed rapeseed olive coconut butter cream whey powder nonfat lactose cheese cultures enzymes ' +
    'enriched wheat bleached unbleached whole grain oats rice niacin reduced iron thiamine mononitrate riboflavin folic dextrose maltodextrin glucose cane brown ' +
    'invert honey maple agave fruit apple grape lemon lime orange strawberry raspberry banana mango peach cherry juice concentrated puree tomatoes onion onions ' +
    'paprika pepper black red chili cumin oregano basil turmeric extract extracts herb herbs yeast autolyzed baking soda leavening ammonium bicarbonate calcium ' +
    'carbonate phosphate monocalcium pyrophosphate sorbate sorbic ascorbic tocopherols mixed rosemary xanthan guar gum pectin carrageenan cellulose gelatin ' +
    'egg eggs yolk yolks chicken beef pork turkey broth stock monosodium glutamate disodium inosinate guanylate potato potatoes dehydrated flakes crisps corn ' +
    'cornstarch tapioca semolina durum rye barley malt syrup solids hydrogenated partially interesterified mono diglycerides polysorbate propylene glycol ' +
    'annatto beta carotene yellow blue titanium dioxide less following each sweetener stevia leaf erythritol sorbitol maltitol vitamin vitamins mineral minerals ' +
    'ketchup sauce per bold allergens total solids peanuts peanut almonds almond cashews pecans walnuts sesame seeds chocolate liquor dutch processed alkali sea kosher iodized spirit herbs and or').split(/\s+/);
  const VSET = new Set(VOCAB);
  function lev(a, b) {
    const m = a.length, n = b.length; if (Math.abs(m - n) > 3) return 99;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
    return prev[n];
  }
  function snapWord(w) {
    const lw = w.toLowerCase();
    if (lw.length < 4 || VSET.has(lw) || /\d/.test(lw)) return { w, known: VSET.has(lw) || /\d/.test(lw) || lw.length < 4 };
    let best = null, bd = 99;
    for (const v of VOCAB) { const d = lev(lw, v); if (d < bd) { bd = d; best = v; } }
    const tol = lw.length <= 5 ? 1 : Math.ceil(lw.length * 0.25);
    if (best && bd <= tol) { const out = w === w.toUpperCase() ? best.toUpperCase() : best; return { w: out, known: true }; }
    return { w, known: false };
  }
  function correctIngredients(text) {
    let known = 0, total = 0;
    const out = text.replace(/[A-Za-z][A-Za-z'!]*[A-Za-z]|[A-Za-z]/g, tok => { const t = tok.replace(/!/g, 'I'); const r = snapWord(t); total++; if (r.known) known++; return r.w; });
    return { text: out, score: total ? known / total : 0 };
  }

  // ---------- parsing ----------
  function fixOcr(t) {
    return t.replace(/\r/g, '')
      .replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"').replace(/[|]/g, 'I')
      .replace(/(\w)-\n(\w)/g, '$1$2');
  }
  function extractIngredients(text) {
    const t = fixOcr(text);
    const re = /(?:[il1|]?n)?gr[eé]d[il1]ents?\s*[:;.,]?\s*/gi;
    let best = null, mm;
    while ((mm = re.exec(t))) {
      const seg = t.slice(mm.index + mm[0].length, mm.index + mm[0].length + 400);
      const score = (seg.match(/,/g) || []).length + (/[:]/.test(mm[0]) ? 2 : 0) - (/^\s*in\s+bold/i.test(seg) ? 10 : 0);
      if (!best || score > best.score) best = { m: mm, score, idx: mm.index + mm[0].length };
    }
    let rest, viaKeyword = true;
    if (best && best.score >= 1) rest = t.slice(best.idx);
    else {
      // no readable "Ingredients:" header: take the line block with the most commas and known ingredient words
      viaKeyword = false;
      const lines = t.split('\n'); let bestL = null;
      for (let i = 0; i < lines.length; i++) {
        const blk = lines.slice(i, i + 4).join(' ');
        const commas = (blk.match(/,/g) || []).length, words = blk.match(/[A-Za-z]{3,}/g) || [];
        const known = words.filter(w => VSET.has(w.toLowerCase())).length;
        const sc = commas + known * 0.5;
        if (commas >= 3 && (!bestL || sc > bestL.sc)) bestL = { i, sc };
      }
      if (!bestL) return { text: '', found: false };
      rest = lines.slice(bestL.i).join('\n');
      // drop leading junk before the first recognisable ingredient word
      const mw = rest.match(/[A-Za-z]{3,}/g) || [];
      const first = mw.find(w => snapWord(w).known && w.length >= 4);
      if (first) rest = rest.slice(rest.indexOf(first));
    }
    const stops = [/\n\s*\n/, /\.\s*\*/, /\bfor allergens\b/i, /\btotal solids\b/i, /\bdist(?:ributed|\.)\b/i, /\bcontains\s+(?:tree nuts|milk|soy|wheat|egg)/i, /\bcontains\s*:/i, /\ballergen/i, /\bmay contain\b/i, /\bdistributed by\b/i, /\bmanufactured (by|for)\b/i, /\bnutrition facts\b/i, /\bkeep refrigerated\b/i, /\brefrigerate after\b/i, /\bproduced in a facility\b/i, /\bwww\./i, /\bmade in\b/i, /\bstore in\b/i, /\bbest (by|before)\b/i];
    let end = rest.length;
    for (const re of stops) { const s = rest.search(re); if (s > 10 && s < end) end = s; }
    let ing = rest.slice(0, end).replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim();
    ing = ing.replace(/(less than|than)\s*(\d)9\s*%/gi, '$1 $2%').replace(/(\d)9\s*%\s*or less/gi, '$1% or less');
    ing = ing.replace(/\s*[.;]\s*(contains\s+(less than\s+\d+%|\d+%\s+or less))/i, ', $1');
    // OCR often reads commas as periods: "PALM OIL. HAZELNUTS" -> comma when the next word is an ingredient word
    ing = ing.replace(/\.\s+([A-Za-z]{3,})/g, (m0, w) => snapWord(w).known && w.length >= 3 ? ', ' + w : m0);
    // stop at the first sentence that is not ingredient-like
    { const cut = ing.search(/\.\s+[A-Za-z]/); if (cut > 20) ing = ing.slice(0, cut); }
    // remove stray 1-2 letter OCR fragments at item ends ("SYRUP D ;")
    let items = ing.split(',').map(x => x.replace(/(\s+[A-Za-z]{1,2}[;:.]*|\s*[;:]+)+\s*$/, '').replace(/^\s*[;:.\-]+/, '').trim()).filter(Boolean);
    // keep only what follows symbol junk (e.g. other-language text OCR'd as garbage)
    items = items.map(x => { const k = Math.max(x.lastIndexOf('©'), x.lastIndexOf('®'), x.lastIndexOf('¥'), x.lastIndexOf('?')); return k >= 0 && k < x.length - 3 ? x.slice(k + 1).trim() : x; });
    const junk = x => /\d+\s*(mg|mcg)\b|_{3,}|\d+\s*%\s*$/i.test(x) && !/less than|or less/i.test(x);
    while (items.length && junk(items[0])) items.shift();
    const corp = items.findIndex(x => /\b(inc|llc|ltd|corp|u\.?s\.?a)\b/i.test(x));
    if (corp > 0) items = items.slice(0, corp);
    if (items.length) { // drop leading non-words like "C50)" before the first real word of the first item
      const m0 = items[0].match(/^(?:\S*[^A-Za-z\s]\S*\s+)+(?=[A-Za-z]{3,})/); if (m0) items[0] = items[0].slice(m0[0].length);
    }
    ing = items.join(', ');
    ing = ing.replace(/\.\s*\*\s*[a-z ]+\.?\s*$/i, '').replace(/\s*\*\s*(?=[,.]|$)/g, '').replace(/,\s*\*\s*/g, ', ');
    ing = ing.replace(/\s*,\s*,/g, ',').replace(/[.\s]+$/, '').replace(/\s+([,.)])/g, '$1');
    const c = correctIngredients(ing);
    return { text: c.text, found: true, score: c.score - (viaKeyword ? 0 : 0.15) };
  }
  function num(s) { if (s == null) return null; const v = parseFloat(String(s).replace(',', '.')); return isFinite(v) ? v : null; }
  function grab(t, re) { const m = t.match(re); return m ? num(m[1]) : null; }
  function extractNutrition(text) {
    let t = fixOcr(text).replace(/\n/g, ' \n ');
    // common OCR slips: "Og" -> "0g", "l0g" -> "10g", "2g" read as "29" left alone
    t = t.replace(/(\d)\s?[yq¢](?=[\s,.;)%|]|$)/g, '$1g').replace(/\b[oO](?=\s?m?g\b)/g, '0').replace(/([a-z])(\d)/gi, '$1 $2')
      .replace(/t[o0]tal\s*[cgo]arb/gi, 'Total Carb').replace(/pr[o0]te[il1]n/gi, 'Protein').replace(/s[o0]d[il1]um/gi, 'Sodium').replace(/sug[ae]rs?/gi, 'Sugars');
    t = t.replace(/(\d)[lI](\d)?(?=\s?m?g\b)/g, (m0, a, b) => a + '1' + (b || ''));
    t = t.replace(/(\b(?:fat|carb\w*|sugars|fiber|fibre|protein)\s*\d+(?:\.\d)?)9(?=\s+\d+\s*%)/gi, '$1g');
    t = t.replace(/(\s)[oO](\s?m?g\b)/g, '$10$2').replace(/(\d)[oO](\s?m?g\b)/g, '$10$2').replace(/(\s)[lI](\d)/g, '$11$2');
    const per100 = /per\s*100\s*(g|ml)|pour\s*100|\/\s*100\s*g/i.test(t) && !/serving size/i.test(t);
    const N = {};
    N.servingG = per100 ? 100 : (grab(t, /serv(?:ing|\.)?\s*size[\s\S]{0,40}?\(\s*(\d+(?:[.,]\d+)?)\s*(?:g|ml)\s*\)/i) ?? grab(t, /serv(?:ing|\.)?\s*size[^\n]{0,30}?(\d+(?:[.,]\d+)?)\s*(?:g|ml)\b/i));
    if (N.servingG == null && !per100) N.servingG = grab(t, /\(\s*(\d{1,3}(?:[.,]\d)?)\s*g\s*\)/i) ?? grab(t, /size[\s\S]{0,30}?\(\s*(\d{1,2})9\s*\)/i);
    N.fat = grab(t, /total\s*fat\s*(\d+(?:[.,]\d+)?)\s*g/i) ?? grab(t, /\bfat\s*(\d+(?:[.,]\d+)?)\s*g/i);
    N.satFat = grab(t, /sat(?:urated|\.)?\s*fat\s*(\d+(?:[.,]\d+)?)\s*g/i) ?? grab(t, /saturates\s*(\d+(?:[.,]\d+)?)\s*g/i);
    N.sodiumMg = grab(t, /sodium\s*(\d+(?:[.,]\d+)?)\s*mg/i);
    if (N.sodiumMg == null) { const sg = grab(t, /sodium\s*(\d+(?:[.,]\d+)?)\s*g\b/i); if (sg != null) N.sodiumMg = sg * 1000; }
    N.saltG = grab(t, /\bsalt\s*(\d+(?:[.,]\d+)?)\s*g/i);
    N.carbs = grab(t, /total\s*carb[a-z.]*\s*(\d+(?:[.,]\d+)?)\s*g/i) ?? grab(t, /carbohydrates?\s*(\d+(?:[.,]\d+)?)\s*g/i);
    N.fiber = grab(t, /(?:dietary\s*)?fib(?:er|re)\s*(\d+(?:[.,]\d+)?)\s*g/i);
    N.sugars = grab(t, /total\s*sugars?\s*(\d+(?:[.,]\d+)?)\s*g/i) ?? grab(t, /(?:of which\s*)?sugars\s*(\d+(?:[.,]\d+)?)\s*g/i);
    N.addedSugars = grab(t, /incl(?:udes?|\.)?\s*(\d+(?:[.,]\d+)?)\s*g\s*(?:of\s*)?added/i) ?? grab(t, /added\s*sugars?\s*(\d+(?:[.,]\d+)?)\s*g/i);
    N.protein = grab(t, /protein\s*(\d+(?:[.,]\d+)?)\s*g/i);
    N.basis = per100 ? '100g' : 'serving';
    const found = ['fat', 'carbs', 'sugars', 'protein', 'sodiumMg', 'saltG'].filter(k => N[k] != null).length;
    return { values: N, found };
  }
  function guessName(text) {
    const t = fixOcr(text).replace(/ingr[eé]dients?[\s\S]*?(\n\s*\n|$)/gi, ' ');
    const kw = [[/barbe?cue|bbq/i, 'BBQ sauce'], [/ketchup/i, 'Ketchup'], [/hazelnut spread|nutella/i, 'Hazelnut spread'], [/potato crisps|chips/i, 'Chips'], [/cola|soda/i, 'Soda'], [/mayonnaise/i, 'Mayo'], [/peanut butter/i, 'Peanut butter'], [/dressing/i, 'Dressing'], [/cereal/i, 'Cereal'], [/syrup/i, 'Syrup']];
    for (const [re, n] of kw) if (re.test(t)) return n;
    return '';
  }
  function toProduct(form) {
    const n = form.nutrition, s = n.basis === '100g' ? 1 : (n.servingG > 0 ? 100 / n.servingG : null);
    const nm = {};
    const put = (k, v) => { if (v != null && s != null && isFinite(v)) nm[k] = +(v * s).toFixed(3); };
    put('fat_100g', n.fat); put('saturated-fat_100g', n.satFat); put('carbohydrates_100g', n.carbs); put('sugars_100g', n.sugars);
    put('added-sugars_100g', n.addedSugars); put('proteins_100g', n.protein); put('fiber_100g', n.fiber);
    if (n.saltG != null) put('salt_100g', n.saltG); else if (n.sodiumMg != null) put('salt_100g', n.sodiumMg / 1000 * 2.5);
    const cat = categoryFor(form.name + ' ' + form.ingredients);
    return {
      code: 'label', product_name: form.name || 'This product', brands: '', lang: 'en',
      ingredients_text: form.ingredients, ingredients_text_en: form.ingredients,
      nutriments: nm, categories_tags: cat ? [cat] : [], packaging_tags: [], _fromLabel: true, _userName: !!form.name,
    };
  }
  function categoryFor(s) {
    const map = [[/barbe?cue|bbq/i, 'en:barbecue-sauces'], [/ketchup/i, 'en:ketchup'], [/hazelnut|nutella/i, 'en:hazelnut-spreads'], [/chip|crisp/i, 'en:chips'],
      [/cola\b|soda|soft drink/i, 'en:sodas'], [/mayo/i, 'en:mayonnaise'], [/peanut butter/i, 'en:peanut-butters'], [/dressing|ranch/i, 'en:salad-dressings'],
      [/cereal/i, 'en:breakfast-cereals'], [/cookie|biscuit/i, 'en:cookies'], [/syrup/i, 'en:syrups'], [/jam|jelly|preserve/i, 'en:jams'], [/yogurt/i, 'en:yogurts'], [/sauce/i, 'en:sauces']];
    for (const [re, c] of map) if (re.test(s)) return c;
    return null;
  }
  function bestIngredients(texts) {
    let best = { text: '', found: false, score: -1 };
    for (const t of texts) { const r = extractIngredients(t); if (r.found && (r.score + (r.text.match(/,/g) || []).length * 0.01) > best.score) best = r; }
    return best.found ? best : { text: '', found: false };
  }
  function mergeNutrition(texts) {
    const parsed = texts.map(t => extractNutrition(t));
    const keys = ['servingG', 'fat', 'satFat', 'sodiumMg', 'saltG', 'carbs', 'fiber', 'sugars', 'addedSugars', 'protein'];
    const values = { basis: parsed.some(p => p.values.basis === '100g') ? '100g' : 'serving' };
    for (const k of keys) {
      const vals = parsed.map(p => p.values[k]).filter(v => v != null);
      // prefer a value seen in more than one pass, else the first one
      values[k] = vals.find((v, i) => vals.indexOf(v) !== i) ?? (vals.length ? vals[0] : null);
    }
    if (values.basis === '100g') values.servingG = 100;
    const found = ['fat', 'carbs', 'sugars', 'protein', 'sodiumMg', 'saltG'].filter(k => values[k] != null).length;
    return { values, found };
  }
  const api = { bestIngredients, mergeNutrition, correctIngredients, ocr, getWorker, extractIngredients, extractNutrition, guessName, toProduct, categoryFor, preprocess };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.XRayLabel = api;
})(typeof self !== 'undefined' ? self : this);

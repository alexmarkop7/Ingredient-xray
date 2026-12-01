/* X-Ray Eats estimator.
 * Turns an Open Food Facts product into estimated weight shares per ingredient.
 * Method: label order (descending weight) + stated % + "contains less than 2%" caps
 * define the feasible set; nutrition facts (sugar, fat, salt, protein, dry matter)
 * weight it via rough per-ingredient composition. An MCMC sampler over that set
 * gives a mean estimate and a 10th–90th percentile range per ingredient.
 */
(function (root) {
  'use strict';

  // ---- ingredient knowledge (rough composition per gram of ingredient) ----
  // s=sugars, f=fat, p=protein, na=salt, d=dry matter (non-water fraction)
  const K = [
    { re: /high[- ]fructose|glucose[- ]fructose|fructose[- ]glucose|isoglucose/, s: .76, d: .77, color: 'rgba(242,232,196,0.72)', tex: 'syrup', name: 'High fructose corn syrup' },
    { re: /corn syrup|glucose syrup|sirop de glucose|glukosesirup|jarabe de glucosa|rice syrup|tapioca syrup/, s: .4, d: .8, color: 'rgba(236,222,170,0.6)', tex: 'syrup' },
    { re: /invert/, s: .72, d: .75, color: 'rgba(236,214,150,0.6)', tex: 'syrup' },
    { re: /\bhoney\b|\bmiel\b|\bhonig\b/, s: .82, d: .83, color: 'rgba(214,150,30,0.85)', tex: 'syrup' },
    { re: /molasses|treacle|melasse/, s: .55, d: .75, color: '#3a1c0c', tex: 'syrup' },
    { re: /maple syrup|agave/, s: .68, d: .7, color: 'rgba(190,110,30,0.8)', tex: 'syrup' },
    { re: /caramel colou?r|e150|caramel$/, d: .5, max: 1.5, color: '#3b1a0b' },
    { re: /cocoa butter|beurre de cacao/, f: 1, d: 1, color: '#efe2c3' },
    { re: /chocolate|chocolat/, s: .5, f: .3, p: .06, d: .99, color: '#4a2a17', tex: 'grain' },
    { re: /cocoa|cacao|kakao/, f: .11, p: .2, s: .01, d: .95, color: '#3b2416', tex: 'powder' },
    { re: /\bsugar|sucrose|dextrose|\bfructose|cane juice|azucar|azúcar|sucre|zucker|zucchero|suiker|\bglucose\b|lactose/, s: 1, d: 1, color: 'rgba(250,248,240,0.92)', tex: 'grain', name: null },
    { re: /aspartame|sucralose|acesulfame|stevia|steviol|saccharin|e95[0-9]|e960|e961|cyclamate/, d: 1, max: 0.15, color: 'rgba(255,255,255,0.9)', tex: 'powder' },
    { re: /carbonated water|sparkling water|agua carbonatada|eau gazéifiée|kohlensäure/, d: 0, color: 'rgba(160,205,240,0.18)', tex: 'bubbles', water: true },
    { re: /\bwater\b|\beau\b|\bagua\b|\bwasser\b|\bacqua\b/, d: 0, color: 'rgba(160,205,240,0.18)', tex: 'clear', water: true },
    { re: /vinegar|vinaigre|essig|vinagre|aceto/, d: .05, color: 'rgba(240,228,160,0.5)', tex: 'clear' },
    { re: /tomato (paste|concentrate|purée|puree)|tomato-concentrate|tomato-paste|concentré de tomate|tomatenmark/, s: .13, p: .04, d: .27, color: '#a8231a' },
    { re: /tomato|tomate/, s: .05, p: .01, d: .1, color: '#c0392b' },
    { re: /butter(?!milk)|beurre|ghee/, f: .81, p: .01, d: .84, color: '#f3d36b' },
    { re: /\boil\b|palm|huile|\böl\b|aceite|olio|shortening|\bfat\b|lard|tallow|margarine/, f: 1, d: 1, color: 'rgba(226,178,36,0.82)', tex: 'oil' },
    { re: /hazelnut|noisette|haselnu|avellana|nocciol/, f: .61, p: .15, s: .04, d: .95, color: '#8b5a2b', tex: 'grain' },
    { re: /peanut|arachide|erdnuss|cacahuete/, f: .49, p: .26, s: .05, d: .98, color: '#b07a3a', tex: 'grain' },
    { re: /almond|amande|mandel|cashew|pecan|walnut|pistachio|\bnuts?\b/, f: .5, p: .2, s: .05, d: .96, color: '#a8743f', tex: 'grain' },
    { re: /whey|lactos[eé]rum|molke|suero/, s: .7, p: .12, d: .96, color: '#f4efe0', tex: 'powder' },
    { re: /(milk|lait|milch|leche|latte).*(powder|poudre|pulver|polvo|polvere|solids)|milk powder|skimmed-milk-powder|skim milk|skimmed milk/, s: .5, p: .35, f: .01, d: .96, color: '#f1ead8', tex: 'powder' },
    { re: /\bcream\b|crème|sahne/, f: .35, p: .02, s: .03, d: .42, color: '#fbf6ea' },
    { re: /\bmilk\b|\blait\b|\bmilch\b|\bleche\b/, s: .05, p: .034, f: .02, d: .11, color: '#fbf8f0' },
    { re: /cheese|fromage|käse|queso/, f: .3, p: .25, na: .02, d: .6, color: '#f5c542' },
    { re: /\begg|\boeuf|\bei\b|huevo/, f: .1, p: .13, d: .25, color: '#f6d860' },
    { re: /\bsalt\b|\bsel\b|\bsalz\b|\bsal\b|\bsale\b|sodium chloride|sea-salt/, na: 1, d: 1, color: 'rgba(255,255,255,0.95)', tex: 'grain' },
    { re: /soy sauce|sauce soja/, na: .15, p: .08, d: .3, color: '#2b160b' },
    { re: /starch|amidon|stärke|almidón|amido|maltodextrin|e14[0-9][0-9]/, d: .9, color: '#f3f0e7', tex: 'powder' },
    { re: /flour|farine|mehl|harina|farina|semolina/, p: .1, s: .01, f: .015, d: .88, color: '#e8dbbd', tex: 'powder' },
    { re: /oat|avoine|hafer|avena/, p: .13, f: .07, s: .01, d: .9, color: '#d8c49a', tex: 'grain' },
    { re: /rice|\briz\b|\breis\b|\barroz\b/, p: .07, d: .88, color: '#efe9da', tex: 'grain' },
    { re: /(dried|dehydrated|flakes|powder).*potato|potato.*(flakes|dehydrated|dried)/, p: .08, d: .92, color: '#e2c88f', tex: 'powder' },
    { re: /potato|pomme de terre|kartoffel|patata/, p: .02, d: .2, color: '#e5c07b' },
    { re: /juice concentrate|concentrated .*juice|concentrate.*juice|jus concentr/, s: .4, d: .45, color: 'rgba(240,150,40,0.75)', tex: 'syrup' },
    { re: /juice|\bjus\b|\bsaft\b|\bzumo\b|\bsucco\b/, s: .1, d: .11, color: 'rgba(245,165,60,0.6)', tex: 'clear' },
    { re: /apple|mango|strawberr|raspberr|peach|banana|pineapple|orange|grape|cherr|fruit|pomme|fraise/, s: .1, d: .15, color: '#e2574c' },
    { re: /lecithin|lécithine|lecitina|e322|emulsifier|émulsifiant|emulgator|mono- and diglycerides|e471/, f: .9, d: 1, max: 1, color: '#d9b24c' },
    { re: /phosphoric|e338|citric|e330|malic|lactic|acid|acide|säure|ácido|acidulant/, d: .8, max: 1.5, color: 'rgba(230,240,200,0.6)', tex: 'clear' },
    { re: /caffeine|caféine|koffein|cafeína/, d: 1, max: 0.05, color: '#ffffff' },
    { re: /benzoate|sorbate|preservative|conservateur|e2[0-9][0-9]/, d: 1, max: 0.3, color: '#ffffff' },
    { re: /gum|gomme|pectin|carrageenan|e41[0-9]|e40[0-9]|e44[0-9]/, d: 1, max: 1.5, color: '#eeeeee', tex: 'powder' },
    { re: /yeast|levure|hefe/, p: .1, d: .3, color: '#d9c08a' },
    { re: /chicken|pork|beef|turkey|meat|poulet|porc|boeuf/, p: .19, f: .1, na: .005, d: .32, color: '#c9786a' },
    { re: /vanillin|vanilline|vainillina/, d: 1, max: 0.3, color: '#f3ead2', tex: 'powder' },
    { re: /celery seed|celery-seed/, d: .95, max: 0.5, color: '#8a7a4a', tex: 'powder' },
    { re: /flavou?r|arôme|aroma|smoke/, d: .9, max: 1.5, color: '#b08a55', tex: 'clear' },
    { re: /garlic|\bail\b|knoblauch|\bajo\b|mustard flour|mustard seed|\bmustard\b/, d: .9, max: 3, color: '#cdb56f', tex: 'powder' },
    { re: /spice|épice|gewürz|especia|pepper|paprika|cinnamon|herb|oregano|basil|cumin|turmeric/, d: .9, max: 3, color: '#9c5b2e', tex: 'powder' },
    { re: /onion|oignon|zwiebel|cebolla/, d: .3, color: '#e9dfc3' },
  ];
  const E = {
    e150a: 'Caramel color', e150b: 'Caramel color', e150c: 'Caramel color', e150d: 'Caramel color', e338: 'Phosphoric acid',
    e330: 'Citric acid', e211: 'Sodium benzoate', e212: 'Potassium benzoate', e202: 'Potassium sorbate', e322: 'Lecithin',
    e322i: 'Soy lecithin', e951: 'Aspartame', e950: 'Acesulfame K', e955: 'Sucralose', e960: 'Steviol glycosides', e471: 'Mono- & diglycerides',
    e415: 'Xanthan gum', e412: 'Guar gum', e440: 'Pectin', e300: 'Vitamin C', e621: 'MSG', e500: 'Baking soda', e503: 'Ammonium carbonate',
    e290: 'Carbon dioxide', e160a: 'Beta-carotene', e129: 'Red 40', e102: 'Yellow 5', e110: 'Yellow 6', e133: 'Blue 1', e170: 'Calcium carbonate',
    e1422: 'Modified starch', e1442: 'Modified starch', e252: 'Potassium nitrate', e250: 'Sodium nitrite', e260: 'Acetic acid', e270: 'Lactic acid',
    e296: 'Malic acid', e331: 'Sodium citrate', e339: 'Sodium phosphate', e407: 'Carrageenan', e420: 'Sorbitol', e476: 'PGPR',
  };
  const PALETTE = ['#d8a03a', '#c2553f', '#7a9e5a', '#5b8fb9', '#a46cb1', '#cf7d3a', '#6aa6a0', '#b8a05c'];

  function norm(s) { return (s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, ''); }
  function knowledge(id, text) {
    const key = norm((id || '').replace(/^[a-z]{2}:/, '').replace(/-/g, ' ')) + ' | ' + norm(text);
    for (const k of K) if (k.re.test(key)) return k;
    return null;
  }
  function titleCase(s) {
    s = s.toLowerCase();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function cleanText(t) {
    return (t || '')
      .replace(/^[\s*]+|[\s*]+$/g, '')
      .replace(/^(and |&\s*)/i, '')
      .replace(/^(contains )?(less than|2% or less of|\d+% or less of)\s*\d*\s*%?\s*(of)?\s*(each of )?(the following)?:?\s*/i, '')
      .replace(/^(contains|ingredients?)\s*:\s*/i, '')
      .replace(/^(emulsifiers?|preservatives?|colou?rs?|colou?ring|acidity regulators?|acids?|thickeners?|stabili[sz]ers?|antioxidants?|sweeteners?|raising agents?|leavening)\s*:\s*/i, '')
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/\s*\[[^\]]*\]?\s*/g, ' ')
      .replace(/\s+as (a |an )?(emulsifier|preservative|thickener|stabilizer)/i, '')
      .replace(/\s*:.*/, '')
      .replace(/[*_.]+$/g, '')
      .replace(/\s+/g, ' ').trim();
  }
  function displayName(ing, productLang) {
    const id = ing.id || '';
    const eid = id.replace(/^en:/, '');
    if (E[eid]) return E[eid];
    const inTax = /^en:[a-z0-9-]+$/.test(id) && ing.is_in_taxonomy !== 0;
    const txt = cleanText(ing.text);
    if (productLang && productLang !== 'en' && inTax) return titleCase(eid.replace(/-/g, ' '));
    if (txt) return titleCase(txt);
    return titleCase(eid.replace(/-/g, ' '));
  }

  // ---- text parsing fallback (no structured ingredients) ----
  function splitTopLevel(text) {
    const out = []; let depth = 0, cur = '';
    for (const ch of text) {
      if ('([{'.includes(ch)) depth++;
      if (')]}'.includes(ch)) depth = Math.max(0, depth - 1);
      if ((ch === ',' || ch === ';') && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur);
    return out.map(s => s.trim()).filter(s => s && s.length < 200);
  }
  function parseText(text) {
    return splitTopLevel(text.replace(/\.\s*$/, '')).map(s => {
      const lessThan = /less than|or less/i.test(s);
      // only a % that belongs to this ingredient (not one inside its sub-ingredient list)
      const top = s.replace(/\(([^()]*)\)/g, (mm, inner) => /^\s*\d+(?:[.,]\d+)?\s*%\s*$/.test(inner) ? ' ' + inner + ' ' : ' ');
      const m = top.match(/(\d+(?:[.,]\d+)?)\s*%/);
      const pct = m && !lessThan ? parseFloat(m[1].replace(',', '.')) : null;
      const txt = (lessThan || pct == null) ? s : s.replace(/\(\s*\d+(?:[.,]\d+)?\s*%\s*\)|\d+(?:[.,]\d+)?\s*%/, '');
      return { text: txt.replace(/^[\s*]+|[\s*]+$/g, '').trim(), percent: pct, id: '' };
    });
  }
  function capIndex(text, count) {
    if (!text) return null;
    const m = text.match(/(contains\s+)?(less than\s+(\d+(?:\.\d+)?)\s*%|(\d+(?:\.\d+)?)\s*%\s+or less)/i);
    if (!m) return null;
    const before = text.slice(0, m.index);
    let depth = 0, commas = 0;
    for (const ch of before) {
      if ('([{'.includes(ch)) depth++;
      if (')]}'.includes(ch)) depth = Math.max(0, depth - 1);
      if ((ch === ',' || ch === ';') && depth === 0) commas++;
    }
    const cap = parseFloat(m[3] || m[4]);
    if (!(cap > 0 && cap <= 5) || commas >= count) return null;
    return { index: commas, cap };
  }

  // ---- seeded RNG ----
  function rng(seed) {
    let a = seed >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  // ---- data hygiene ----
  // Open Food Facts is crowd-edited: negative, impossible or non-numeric nutrient values do turn up. Drop them
  // (in place, so the scorers downstream see the same clean numbers) instead of letting them move the score.
  const ENERGY = /^energy/;
  function cleanNutriments(product) {
    const nm = product && product.nutriments; if (!nm || typeof nm !== 'object') { if (product) product.nutriments = {}; return []; }
    const dropped = [];
    for (const k of Object.keys(nm)) {
      if (!/_(100g|serving)$/.test(k)) continue;
      let v = nm[k];
      if (typeof v === 'string') v = v.trim() === '' ? NaN : parseFloat(v.replace(',', '.'));
      if (typeof v !== 'number') continue;
      const per100Mass = /_100g$/.test(k) && !ENERGY.test(k);
      const kcal = ENERGY.test(k) && /kcal/.test(k);
      if (!isFinite(v) || v < 0 || (per100Mass && v > 100) || (kcal && /_100g$/.test(k) && v > 950)) { delete nm[k]; dropped.push(k); }
      else nm[k] = v;
    }
    return dropped;
  }

  // ---- core estimator ----
  function estimate(product, opts) {
    opts = opts || {};
    product = product || {};
    const badNutr = cleanNutriments(product);
    const lang = product.lang || product.lc || 'en';
    let raw = Array.isArray(product.ingredients) ? product.ingredients.filter(x => x && typeof x === 'object' && (x.id || x.text)) : null;
    if (raw && !raw.length) raw = null;
    const text = product.ingredients_text_en || product.ingredients_text || '';
    const warnings = [];
    if (!raw && text) raw = parseText(text);
    if (!raw || !raw.length) return { ok: false, reason: 'no-ingredients' };
    if (lang !== 'en' && !product.ingredients_text_en) warnings.push('Ingredient list is not in English; names were translated where Open Food Facts recognizes them.');
    if (badNutr.length) warnings.push('Some nutrition values on Open Food Facts were impossible (negative or over 100 g per 100 g) and were left out.');

    // merge exact duplicates of empty text; keep order
    const items = raw.map((ing, i) => {
      const k = knowledge(ing.id, ing.text);
      let pct = (typeof ing.percent === 'number' && ing.percent > 0 && ing.percent <= 100) ? ing.percent : null;
      if (pct == null && typeof ing.percent === 'string' && /^\d/.test(ing.percent)) pct = parseFloat(ing.percent);
      return {
        idx: i, id: ing.id || '', text: ing.text || '', name: displayName(ing, lang), fixed: pct,
        k: k || { d: .9 }, known: !!k,
        color: (k && k.color) || PALETTE[i % PALETTE.length], tex: (k && k.tex) || 'solid',
        offEstimate: typeof ing.percent_estimate === 'number' ? ing.percent_estimate : null,
      };
    });
    const n = items.length;
    let fixedSum = items.reduce((a, it) => a + (it.fixed || 0), 0);
    if (fixedSum > 100.5) { items.forEach(it => it.fixed = null); fixedSum = 0; warnings.push('Stated percentages were inconsistent and were ignored.'); }
    else if (fixedSum > 0) {
      // Labels list ingredients by weight, heaviest first, so a stated % also sets a floor for everything listed before it.
      // (Ingredients under 2% may legally appear in any order.) If the floors can't fit in 100%, or every ingredient is
      // stated and the total isn't ~100%, the percentages were mis-read (often a parsing slip on OFF): ignore them.
      let laterMax = 0, floorSum = 0, outOfOrder = false;
      for (let i = n - 1; i >= 0; i--) {
        const f = items[i].fixed;
        if (f != null) { if (laterMax > 2 && f + 0.5 < laterMax) outOfOrder = true; floorSum += f; laterMax = Math.max(laterMax, f); }
        else floorSum += laterMax > 2 ? laterMax : 0;
      }
      const allFixed = items.every(it => it.fixed != null);
      if (outOfOrder || floorSum > 100.5 || (allFixed && Math.abs(fixedSum - 100) > 1.5)) {
        items.forEach(it => it.fixed = null); fixedSum = 0;
        warnings.push("The stated percentages don't fit the ingredient order, so they were ignored and the mix was estimated.");
      }
    }

    const capInfo = capIndex(product.ingredients_text_en || product.ingredients_text || '', n);
    const ub = items.map((it, i) => it.fixed != null ? it.fixed : (capInfo && i >= capInfo.index ? capInfo.cap : 100));
    const lb = items.map(it => it.fixed != null ? it.fixed : 0);
    // typical-use caps for additives/flavourings (only from the 3rd ingredient on), never below a later stated %
    const ubNoCaps = ub.slice();
    const capFrom = items[0] && items[0].k.water ? 1 : 2;
    for (let i = capFrom; i < n; i++) {
      const it = items[i];
      if (it.fixed == null && it.k.max != null) {
        let laterFixed = 0; for (let j = i + 1; j < n; j++) if (items[j].fixed != null) laterFixed = Math.max(laterFixed, items[j].fixed);
        ub[i] = Math.min(ub[i], Math.max(it.k.max, laterFixed));
      }
    }
    { // drop caps if they make 100% unreachable (running max bound under ordering)
      let run = 100, tot = 0; for (let i = 0; i < n; i++) { run = Math.min(run, ub[i]); tot += run; }
      if (tot < 100) for (let i = 0; i < n; i++) ub[i] = ubNoCaps[i];
    }

    // nutrition targets per 100 g
    const nm = product.nutriments || {};
    const g = k => (typeof nm[k] === 'number' && isFinite(nm[k])) ? nm[k] : (nm[k] != null && !isNaN(parseFloat(nm[k])) ? parseFloat(nm[k]) : null);
    const sug = g('sugars_100g'), fat = g('fat_100g'), salt = g('salt_100g'), prot = g('proteins_100g'), carb = g('carbohydrates_100g'), fib = g('fiber_100g');
    const T = [];
    if (sug != null) T.push({ key: 's', t: sug, sd: 0.06 * sug + 1, label: 'sugars' });
    if (fat != null) T.push({ key: 'f', t: fat, sd: 0.06 * fat + 1, label: 'fat' });
    if (salt != null) T.push({ key: 'na', t: salt, sd: 0.15 * salt + 0.15, label: 'salt' });
    if (prot != null) T.push({ key: 'p', t: prot, sd: 0.15 * prot + 1.2, label: 'protein' });
    if (carb != null && fat != null && prot != null) {
      const dm = carb + fat + prot + (salt || 0) + (fib || 0);
      T.push({ key: 'd', t: dm, sd: 0.12 * dm + 2.5, label: 'dry matter' });
    }
    const hasNutrition = T.length >= 2;
    const coef = T.map(tt => items.map(it => (it.k[tt.key] || 0)));

    // ---- feasibility helpers ----
    const free = items.map(it => it.fixed == null);
    const orderOK = (p, i) => {
      // check i against neighbours (skip pairs where both fixed)
      if (i > 0 && (free[i] || free[i - 1]) && p[i] > p[i - 1] + 1e-9) return false;
      if (i < n - 1 && (free[i] || free[i + 1]) && p[i + 1] > p[i] + 1e-9) return false;
      return p[i] >= lb[i] - 1e-9 && p[i] <= ub[i] + 1e-9;
    };
    // initial point: decaying shape projected onto constraints
    let p = items.map((it, i) => it.fixed != null ? it.fixed : Math.pow(0.62, i));
    for (let rep = 0; rep < 400; rep++) {
      // isotonic (non-increasing) via PAV on whole vector
      const blocks = [];
      for (let i = 0; i < n; i++) {
        blocks.push({ s: p[i], c: 1, start: i });
        while (blocks.length > 1 && blocks[blocks.length - 1].s / blocks[blocks.length - 1].c > blocks[blocks.length - 2].s / blocks[blocks.length - 2].c) {
          const b = blocks.pop(); blocks[blocks.length - 1].s += b.s; blocks[blocks.length - 1].c += b.c;
        }
      }
      let i = 0; for (const b of blocks) for (let j = 0; j < b.c; j++) p[i++] = b.s / b.c;
      for (let j = 0; j < n; j++) p[j] = Math.min(ub[j], Math.max(lb[j], p[j]));
      const fsum = p.reduce((a, v, j) => a + (free[j] ? v : 0), 0);
      const target = 100 - fixedSum;
      const nfree = free.filter(Boolean).length;
      if (!nfree) break;
      if (fsum > 0) for (let j = 0; j < n; j++) if (free[j]) p[j] *= target / fsum;
      const tot = p.reduce((a, v) => a + v, 0);
      if (Math.abs(tot - 100) < 1e-6 && p.every((v, j) => orderOK(p, j))) break;
    }
    let feasible = p.every((v, j) => orderOK(p, j)) && Math.abs(p.reduce((a, v) => a + v, 0) - 100) < 0.5;
    if (!feasible) warnings.push('Label percentages conflict with ingredient order; estimate is rough.');

    const loglik = q => {
      let L = 0;
      for (let t = 0; t < T.length; t++) {
        let s = 0; const c = coef[t];
        for (let j = 0; j < n; j++) s += c[j] * q[j];
        const r = (s - T[t].t) / T[t].sd; L -= 0.5 * r * r;
      }
      return L;
    };

    // ---- MCMC over the ordered simplex ----
    const R = rng(hash(product.code || product.product_name || 'x'));
    const freeIdx = items.map((it, i) => i).filter(i => free[i]);
    const steps = opts.steps || 60000, burn = Math.floor(steps * 0.3), thin = 10;
    const samples = [];
    let cur = p.slice(), curL = loglik(cur), acc = 0;
    if (freeIdx.length >= 2) {
      for (let st = 0; st < steps; st++) {
        const a = freeIdx[Math.floor(R() * freeIdx.length)];
        let b = freeIdx[Math.floor(R() * freeIdx.length)];
        if (a === b) { if (st >= burn && st % thin === 0) samples.push(cur.slice()); continue; }
        const scale = [0.03, 0.3, 1.5, 6][Math.floor(R() * 4)];
        const d = (R() * 2 - 1) * scale;
        const pa = cur[a], pb = cur[b];
        cur[a] = pa + d; cur[b] = pb - d;
        let ok = cur[a] >= 0 && cur[b] >= 0 && orderOK(cur, a) && orderOK(cur, b);
        if (ok) {
          const nL = loglik(cur);
          if (Math.log(R()) < nL - curL) { curL = nL; acc++; } else ok = false;
        }
        if (!ok) { cur[a] = pa; cur[b] = pb; }
        if (st >= burn && st % thin === 0) samples.push(cur.slice());
      }
    } else samples.push(cur.slice());

    const mean = items.map((_, j) => samples.reduce((a, s) => a + s[j], 0) / samples.length);
    const pctl = (arr, q) => { const s = arr.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.floor(q * (s.length - 1))))]; };
    items.forEach((it, j) => {
      it.est = mean[j];
      const col = samples.map(s => s[j]);
      it.lo = pctl(col, 0.1); it.hi = pctl(col, 0.9);
    });

    // fit check
    const fit = T.map((tt, t) => { const s = coef[t].reduce((a, c, j) => a + c * mean[j], 0); return { label: tt.label, target: tt.t, model: s, z: (s - tt.t) / tt.sd }; });
    if (hasNutrition && fit.some(f => Math.abs(f.z) > 2.2)) warnings.push("The ingredient list and nutrition facts on Open Food Facts don't fully agree, so this product's data may be incomplete.");
    if (n <= 2 && hasNutrition && fit.some(f => Math.abs(f.z) > 1.5)) warnings.push('Only ' + n + ' ingredients are listed on Open Food Facts; the list may be truncated.');

    // ---- grouping for display ----
    const maxLayers = opts.maxLayers || 5, minShare = opts.minShare || 3;
    const shown = [], rest = [];
    items.forEach(it => { if (shown.length < maxLayers && it.est >= minShare) shown.push(it); else rest.push(it); });
    const groups = [];
    shown.forEach(it => {   // an ingredient listed twice (two doughs, say) is one band: "Flour 20%", not "Flour 13%" + "Flour 7%"
      const dup = groups.find(g0 => g0.name.toLowerCase() === it.name.toLowerCase());
      if (dup) { dup.est += it.est; dup.lo += it.lo; dup.hi += it.hi; dup.members.push(it.idx); }
      else groups.push({ name: it.name, est: it.est, lo: it.lo, hi: it.hi, color: it.color, tex: it.tex, members: [it.idx], fixed: it.fixed != null });
    });
    if (rest.length) {
      const idxs = rest.map(it => it.idx);
      const sums = samples.map(s => idxs.reduce((a, j) => a + s[j], 0));
      const est = idxs.reduce((a, j) => a + mean[j], 0);
      const short = nm => nm.split(/\s+/).slice(0, 2).join(' ').replace(/[,;]$/, '');
      const names = rest.slice(0, 3).map(it => short(it.name));
      groups.push({
        name: rest.length === 1 ? rest[0].name : names.join(', ') + (rest.length > 3 ? ' + more' : ''),
        est, lo: pctl(sums, 0.1), hi: pctl(sums, 0.9), color: rest.length === 1 ? rest[0].color : '#7d4a2e', tex: rest.length === 1 ? rest[0].tex : 'mixed',
        members: idxs, isRest: rest.length > 1, count: rest.length,
      });
    }
    // integer labels via largest remainder
    const floors = groups.map(g2 => Math.floor(g2.est));
    let left = 100 - floors.reduce((a, v) => a + v, 0);
    groups.map((g2, i) => [g2.est - floors[i], i]).sort((x, y) => y[0] - x[0]).forEach(([, i]) => { if (left > 0) { floors[i]++; left--; } });
    groups.forEach((g2, i) => { g2.label = floors[i] < 1 ? '<1%' : floors[i] + '%'; g2.int = floors[i]; });

    // ---- confidence ----
    const totalW = groups.reduce((a, g2) => a + g2.est, 0) || 1;
    const relWidth = groups.reduce((a, g2) => a + g2.est * ((g2.hi - g2.lo) / Math.max(g2.est, 2)), 0) / totalW;
    const fixedShare = items.reduce((a, it) => a + (it.fixed || 0), 0);
    let score = relWidth;
    if (!hasNutrition) score += 0.5;
    if (fixedShare > 50) score -= 0.15;
    if (warnings.some(w => /agree|truncated|conflict/.test(w))) score += 0.35;
    const unknownShare = items.reduce((a, it) => a + (it.known ? 0 : it.est), 0);
    if (unknownShare > 25) score += 0.25;
    if (unknownShare > 50) { score += 0.4; warnings.push("We don't recognize most of these ingredients, so this breakdown and score are a rough guess."); }
    const confidence = score < 0.28 ? 'High' : score < 0.65 ? 'Medium' : 'Low';
    // share images use this to say the data looks incomplete instead of presenting a shaky breakdown as fact
    try { product._rough = warnings.some(w => /agree|truncated|recognize|fit the ingredient order|conflict/.test(w)); } catch (e) {}

    return {
      ok: true, items, groups, confidence, confidenceScore: score, warnings, fit, hasNutrition,
      cap: capInfo, samples: samples.length, accept: acc / Math.max(1, steps), lang, unknownShare,
    };
  }

  // ---- presentation helpers ----
  const CATS = [
    [/barbecue-sauces|bbq/, 'BBQ SAUCE'], [/ketchup/, 'KETCHUP'], [/mayonnaise/, 'MAYO'], [/salad-dressings|ranch/, 'DRESSING'],
    [/hot-sauces/, 'HOT SAUCE'], [/mustards/, 'MUSTARD'], [/colas/, 'SODA'], [/sodas|soft-drinks|carbonated-drinks/, 'SODA'],
    [/energy-drinks/, 'ENERGY DRINK'], [/iced-teas/, 'ICED TEA'], [/fruit-juices|juices/, 'JUICE'], [/coffee-creamers|creamers/, 'CREAMER'],
    [/hazelnut-spreads|cocoa-and-hazelnuts-spreads|chocolate-spreads/, 'HAZELNUT SPREAD'], [/peanut-butters/, 'PEANUT BUTTER'],
    [/jams|fruit-preserves/, 'JAM'], [/syrups|pancake/, 'SYRUP'], [/honeys/, 'HONEY'], [/crisps|chips/, 'CHIPS'],
    [/breakfast-cereals|cereals/, 'CEREAL'], [/biscuits|cookies/, 'COOKIES'], [/crackers/, 'CRACKERS'], [/yogurts/, 'YOGURT'],
    [/ice-creams/, 'ICE CREAM'], [/candies|confectioneries/, 'CANDY'], [/chocolates/, 'CHOCOLATE'], [/breads/, 'BREAD'],
    [/pasta-sauces|tomato-sauces/, 'PASTA SAUCE'], [/sauces/, 'SAUCE'], [/spreads/, 'SPREAD'], [/snacks/, 'A SNACK'], [/beverages|drinks/, 'A DRINK'],
  ];
  function headline(product) {
    const tags = (product.categories_tags || []).slice().reverse();
    for (const [re, label] of CATS) for (const t of tags) if (re.test(t)) return "IT'S ONLY " + label + '.';
    if (product._fromLabel && !product._userName) return "WHAT'S REALLY INSIDE.";
    const nm = (product.generic_name_en || product.generic_name || product.product_name_en || product.product_name || 'FOOD').toUpperCase();
    return "IT'S ONLY " + nm.split(/\s+/).slice(0, 3).join(' ') + '.';
  }
  function containerType(product) {
    const tags = (product.categories_tags || []).join(' ');
    const pk = ((product.packaging_tags || []).join(' ') + ' ' + (product.packaging || '')).toLowerCase();
    const q = (product.quantity || '').toLowerCase();
    const qn = parseFloat(product.product_quantity) || parseFloat(q) || 0;
    const tg = (product.categories_tags || []).join(' ');
    if (/crisps|chips/.test(tg) && (/tube|canister|cylind|can\b|canette|dose/.test(pk) || /pringles|stax|lays-stax/i.test((product.brands || '') + ' ' + (product.product_name || '')))) return 'tube';
    if (/can\b|canette|lata|dose/.test(pk)) return 'can';
    const T = product.categories_tags || [];
    if (T.some(t => /^en:(beverages|drinks|sodas|soft-drinks|carbonated-drinks|colas|waters|juices|fruit-juices|energy-drinks)$/.test(t))) {
      if (/bottle|pet|bouteille/.test(pk)) return 'bottle';
      if (/can|\bx\b|pack|12 ?x|fl ?oz/.test(q) && /(144|72|96|12 ?x|x ?12|cans?)/.test(q)) return 'can';
      if (/ml|cl/.test(q) && qn > 0 && qn <= 355 && !/cl/.test(q)) return 'can';
      return 'bottle';
    }
    if (/jar|pot\b|bocal|glass/.test(pk) || /spreads|jams|honeys|peanut-butters|mayonnaise|pickles/.test(tags)) return 'jar';
    if (/sauces|condiments|ketchup|dressings|syrups|mustards/.test(tags)) return 'squeeze';
    if (/crisps|chips|candies|snacks/.test(tags) && !/biscuits/.test(tags)) return 'bag';
    if (/cereals|biscuits|cookies|crackers|pasta|rice/.test(tags)) return 'box';
    if (/yogurts|ice-creams|creams|cheeses/.test(tags)) return 'tub';
    return 'jar';
  }

  const api = { estimate, cleanNutriments, headline, containerType, displayName, cleanText, parseText, capIndex };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.XRay = api;
})(typeof self !== 'undefined' ? self : this);

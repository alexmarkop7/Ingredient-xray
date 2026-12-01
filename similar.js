/* Similar products + healthier swaps. Candidates come from Open Food Facts (search-a-licious for the
 * category, the product API for full nutrition); every candidate is scored with the same Longevity /
 * goal rubrics as the product you scanned. Nothing here is invented: no OFF data, no suggestion. */
(function (root) {
  'use strict';
  const SAL = 'https://search.openfoodfacts.org/search';
  const PROD = 'https://world.openfoodfacts.org/api/v2/product/';
  const FIELDS = 'code,product_name,product_name_en,brands,quantity,categories_tags,compared_to_category,image_front_url,image_front_small_url,ingredients_text,ingredients_text_en,ingredients,nutriments,ingredients_n,nova_group,additives_tags,labels_tags,allergens_tags,traces_tags,serving_quantity,nutrition_data_per';
  const SFIELDS = 'code,product_name,product_name_en,brands,nova_group,ingredients_n,image_front_small_url,unique_scans_n,nutriscore_grade,countries,quantity';
  const memo = new Map();
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // Open Food Facts rate-limits each device. On a 429 (or a CORS-less failure, which is what a 429 looks like
  // from the browser) back off for a minute instead of retrying, so similar products never starve the main lookup.
  let coolUntil = 0;
  async function getJson(url, tries) {
    let err; for (let a = 0; a < (tries || 2); a++) {
      if (Date.now() < coolUntil) throw new Error('rate limited');
      const ac = typeof AbortController !== 'undefined' ? new AbortController() : null; const tm = ac && setTimeout(() => ac.abort(), 9000);
      try {
        const r = await fetch(url, ac ? { signal: ac.signal, credentials: 'omit' } : { credentials: 'omit' });
        if (r.status === 429) { coolUntil = Date.now() + 60000; throw new Error('rate limited'); }
        if (r.status >= 500) { err = new Error('HTTP ' + r.status); await sleep(600 * (a + 1)); continue; }
        const t = await r.text(); return JSON.parse(t);
      } catch (e) {
        err = e; if (/rate limited/.test(e.message)) throw e;
        if (e && e.name === 'TypeError') { coolUntil = Date.now() + 30000; throw e; } // blocked or offline: don't hammer
        await sleep(500 * (a + 1));
      } finally { if (tm) clearTimeout(tm); }
    }
    throw err || new Error('request failed');
  }
  const titleCase = s => String(s || '').replace(/\s+/g, ' ').trim().replace(/\w\S*/g, w => w.length > 3 && w === w.toUpperCase() ? w[0] + w.slice(1).toLowerCase() : w);
  const brandOf = b => { if (Array.isArray(b)) b = b[0]; b = String(b || '').split(',')[0].replace(/^[a-z]{2}:/, '').replace(/-/g, ' ').trim(); return b && b === b.toLowerCase() ? b.replace(/\b\w/g, c => c.toUpperCase()) : titleCase(b); };
  const normCode = c => String(c || '').replace(/\D/g, '').replace(/^0+/, '');
  const esc = t => String(t).replace(/"/g, '');

  async function search(q, n, sort) {
    const u = `${SAL}?q=${encodeURIComponent(q)}&page_size=${n}&langs=en&fields=${SFIELDS}${sort ? '&sort_by=' + sort : ''}`;
    const j = await getJson(u); return { hits: (j && j.hits) || [], count: (j && j.count) || 0 };
  }
  const US = ' AND countries:"en:united-states"';
  function catChain(product) { return (product.categories_tags || []).filter(t => /^en:/.test(t)).slice().reverse(); }

  // pick the most specific category with a healthy pool (similar) and its next broader parent with a bigger one (swaps)
  async function pools(product) {
    let similar = null, broad = null; const chain = catChain(product);
    const X = product.compared_to_category;
    if (X) { const { count } = await search(`compared_to_category:"${esc(X)}"${US}`, 1); if (count >= 14) similar = { field: 'compared_to_category', tag: X, count }; }
    if (!similar) for (let i = 0; i < Math.min(chain.length, 6); i++) { const { count } = await search(`categories:"${esc(chain[i])}"${US}`, 1); if (count >= 14) { similar = { field: 'categories', tag: chain[i], count }; break; } }
    if (similar && similar.count < 80) {
      const start = Math.max(0, chain.indexOf(similar.tag)) + 1;
      for (let i = start; i < Math.min(chain.length, start + 4); i++) { const { count } = await search(`categories:"${esc(chain[i])}"${US}`, 1); if (count >= Math.max(60, similar.count * 2) && count <= 4000) { broad = { field: 'categories', tag: chain[i], count }; break; } }
    }
    return { similar, broad };
  }
  // only real brands: no unbranded or generic records as examples or swaps
  const realBrand = h => { const b = brandOf(h.brands); return !!b && b.length > 1 && !/^(unknown|generic|no brand|none|n\/?a|store brand|private label|(soft|chewy|crunchy|original|organic|natural|classic|gluten.free|vegan|healthy|protein|snacks?|bars?|cereals?|granola|fresh|simple|pure|real|sweet|salty|plain|whole grain)( (and|&) \w+)?)$/i.test(b) && !/[^\x00-\x7F]{3,}/.test(b); };
  const okName = h => { const n = h.product_name_en || h.product_name; return n && /[A-Za-z]{3}/.test(n) && n.length < 90; };

  // fetch the full product and score it exactly like a scan would
  async function evaluate(code, XRay, XRayScore) {
    const k = normCode(code); if (memo.has(k)) return memo.get(k);
    const pr = (async () => {
      const j = await getJson(PROD + code + '.json?fields=' + FIELDS);
      if (!j || j.status !== 1 || !j.product) return null;
      const p = j.product; p.code = j.code || code;
      const est = XRay.estimate(p); if (!est.ok) return null;
      return metrics(p, XRayScore.score(p, est));
    })().catch(() => null);
    memo.set(k, pr); const v = await pr; if (!v) memo.delete(k); return v;
  }
  function metrics(p, sc) {
    const n = p.nutriments || {};
    const mac = sc.macros || {}; return { code: p.code, name: titleCase(p.product_name_en || p.product_name), brand: brandOf(p.brands), qty: p.quantity || '', img: p.image_front_small_url || p.image_front_url || '', score: sc.score, band: sc.band, muscle: sc.goals.muscle && sc.goals.muscle.score, weight: sc.goals.weight && sc.goals.weight.score, preg: sc.pregLens.level, pregFlags: sc.pregLens.flags.map(f => f.short), chips: sc.reasons.filter(r => r.pts < 0).map(r => r.chip), upChips: sc.reasons.filter(r => r.pts > 0).map(r => r.chip), sugar: n.sugars_100g != null ? +n.sugars_100g : null, sodium: n.salt_100g != null ? +n.salt_100g * 400 : null, protein: n.proteins_100g != null ? +n.proteins_100g : null, fiber: n.fiber_100g != null ? +n.fiber_100g : null, kcal: n['energy-kcal_100g'] != null ? +n['energy-kcal_100g'] : null, nova: p.nova_group || null, sat: n['saturated-fat_100g'] != null ? +n['saturated-fat_100g'] : null, trans: n['trans-fat_100g'] != null ? +n['trans-fat_100g'] : null, carbs: n.carbohydrates_100g != null ? +n.carbohydrates_100g : null, macro: mac.ok ? mac.score : null, mBand: mac.band || null, mChips: (mac.chips || []).slice(0, 3) };
  }
  async function pool(items, fn, conc) {
    const out = new Array(items.length); let i = 0;
    await Promise.all(Array.from({ length: conc || 4 }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
    return out;
  }

  const CHIPNO = { 'Seed oil': 'no seed oils', 'Corn syrup': 'no corn syrup', 'Sweetener': 'no artificial sweeteners', 'Ultra-processed': 'less processed', 'Emulsifiers': 'no emulsifiers', 'Coloring': 'no artificial colors', 'Palm oil': 'no palm oil', 'Preservatives': 'no preservatives', 'Processed meat': 'not processed meat', 'Trans fat': 'no trans fat', 'Flavorings': 'no added flavors', 'Sat. fat': 'less saturated fat', 'Salty': 'less sodium', 'Processed': 'less processed' };
  const goalList = goal => { const g = Array.isArray(goal) ? goal : [goal || 'longevity']; return g.length ? g : ['longevity']; };
  function reason(cur, c, goal) {
    const gl = goalList(goal), out = [], num = (v, d) => v != null ? Math.round(v * (d || 1)) : null;
    // muscle + weight together: protein per calorie is what matters
    if (gl.includes('muscle') && gl.includes('weight') && cur.protein != null && c.protein != null && cur.kcal > 0 && c.kcal > 0) {
      const a = cur.protein / cur.kcal * 100, b = c.protein / c.kcal * 100; if (b - a >= 1) out.push(`+${(b - a).toFixed(1)} g protein per 100 kcal`);
    }
    goal = gl.includes('muscle') ? 'muscle' : gl.includes('weight') ? 'weight' : gl.includes('pregnancy') ? 'pregnancy' : 'longevity';
    if (goal === 'muscle' && cur.protein != null && c.protein != null && c.protein - cur.protein >= 3) out.push(`+${num(c.protein - cur.protein)} g protein/100 g`);
    if ((goal === 'weight' || (gl.includes('weight') && goal === 'muscle')) && cur.kcal != null && c.kcal != null && cur.kcal - c.kcal >= 30) out.push(`−${num(cur.kcal - c.kcal)} kcal/100 g`);
    if (gl.includes('pregnancy') && cur.preg !== 'green' && c.preg === 'green') out.push('no pregnancy flags');
    const gone = cur.chips.filter(x => !c.chips.includes(x));
    if (cur.sugar != null && c.sugar != null && cur.sugar - c.sugar >= 4 && (gone.includes('Added sugar') || cur.sugar - c.sugar >= 6)) out.push(`−${num(cur.sugar - c.sugar)} g sugar`);
    const order = ['Seed oil', 'Corn syrup', 'Sweetener', 'Coloring', 'Emulsifiers', 'Palm oil', 'Preservatives', 'Trans fat', 'Processed meat', 'Ultra-processed', 'Flavorings', 'Salty', 'Sat. fat', 'Processed'];
    for (const k of order) if (gone.includes(k) && CHIPNO[k] && out.length < 3) { if (k === 'Salty' && cur.sodium != null && c.sodium != null) out.push(`−${num(cur.sodium - c.sodium)} mg sodium`); else out.push(CHIPNO[k]); }
    if (c.fiber != null && cur.fiber != null && c.fiber - cur.fiber >= 3 && out.length < 3) out.push(`+${num(c.fiber - cur.fiber)} g fiber`);
    if (c.protein != null && cur.protein != null && c.protein - cur.protein >= 5 && !out.some(x => /protein/.test(x)) && out.length < 3) out.push(`+${num(c.protein - cur.protein)} g protein`);
    if (!out.length) { const up = c.upChips.filter(x => !cur.upChips.includes(x))[0]; if (up) out.push('more ' + up.toLowerCase()); }
    return out.slice(0, 2).join(' · ') || 'cleaner overall';
  }
  // several goals: the average of the per-goal values (a swap has to help the goals together, see partition)
  const goalVal1 = (x, goal) => goal === 'muscle' ? x.muscle : goal === 'weight' ? x.weight : goal === 'pregnancy' ? (x.preg === 'green' ? Math.max(x.score, 60) : x.preg === 'amber' ? 40 : 10) : x.score;

  const goalVal = (x, goal) => {
    const gl = goalList(goal); if (gl.length === 1) return goalVal1(x, gl[0]);
    const v = gl.map(g => goalVal1(x, g)).filter(n => n != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };

  // main entry: returns { similar: [...], swaps: [...], tag }
  async function build(product, cur, goal, deps) {
    const { XRay, XRayScore } = deps; const me = normCode(product.code);
    goal = goal || 'longevity';
    const { similar, broad } = await pools(product);
    if (!similar) return { similar: [], swaps: [], tag: null };
    const seen = new Set([me]); const keyOf = h => (brandOf(h.brands) + '|' + (h.product_name_en || h.product_name || '')).toLowerCase().replace(/[^a-z0-9|]/g, '');
    const seenName = new Set([keyOf({ brands: product.brands, product_name: product.product_name })]);
    const brandCt = {}; const pick = (hits, n, perBrand) => { const r = []; for (const h of hits) { const k = normCode(h.code); if (seen.has(k) || !okName(h) || !(h.ingredients_n > 0) || !realBrand(h)) continue; const nk = keyOf(h); if (seenName.has(nk)) continue; const bk = brandOf(h.brands).toLowerCase(); const lim = perBrand || 2; if (bk && (brandCt[bk + n] || 0) >= lim) continue; brandCt[bk + n] = (brandCt[bk + n] || 0) + 1; seen.add(k); seenName.add(nk); r.push(h); if (r.length >= n) break; } return r; };
    // similar: the most-scanned products in the specific category
    const simHits = pick((await search(`${similar.field}:"${esc(similar.tag)}"${US}`, 40, '-unique_scans_n')).hits, 9, 2);
    // swaps: better-graded candidates, from the specific then the broader category
    const better = ' AND (nutriscore_grade:a OR nutriscore_grade:b OR nutriscore_grade:c) AND NOT nova_group:4';
    const swapSrc = [`${similar.field}:"${esc(similar.tag)}"${US}${better}`]; if (broad && !deps.strict) swapSrc.push(`${broad.field}:"${esc(broad.tag)}"${US}${better}`);
    let swapHits = []; for (const q of swapSrc) { swapHits = swapHits.concat(pick((await search(q, 40, '-unique_scans_n')).hits, 8, 1)); }
    const evalList = async hits => (await pool(hits, h => evaluate(h.code, XRay, XRayScore), 4)).filter(Boolean);
    const [sim, swp] = await Promise.all([evalList(simHits.slice(0, 6)), evalList(swapHits.slice(0, 8))]);
    const swaps = partition(cur, swp, goal);
    const swapCodes = new Set(swaps.map(x => normCode(x.code)));
    const sims = sim.filter(x => !swapCodes.has(normCode(x.code))).slice(0, 6);
    return { similar: sims, swaps, pool: swp, tag: similar.tag, broad: broad && broad.tag };
  }
  // pick the meaningfully better candidates for a goal, best first, each with a short reason
  function partition(cur, pool, goal) {
    const gl = goalList(goal); goal = gl; const curV = goalVal(cur, gl), need = (gl.length === 1 && gl[0] === 'longevity') ? 10 : 8; if (curV == null) return [];
    const seen = new Set(), body = gl.includes('muscle') || gl.includes('weight');
    // a swap must lift the combined value AND not give up more than 6 points on any single goal
    const noLoss = x => gl.every(g => { const a = goalVal1(cur, g), b = goalVal1(x, g); return a == null || b == null || b >= a - 6; });
    return pool.filter(x => goalVal(x, gl) != null && goalVal(x, gl) >= curV + need && x.score >= cur.score - (body ? 14 : 3) && (!gl.includes('pregnancy') || cur.preg === 'green' || x.preg === 'green') && noLoss(x))
      .sort((a, b) => goalVal(b, goal) - goalVal(a, goal) || b.score - a.score)
      .filter(x => { const k = (x.brand || x.name).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 4)
      .map(x => Object.assign({}, x, { why: reason(cur, x, goal), delta: Math.round(goalVal(x, goal) - curV) }));
  }
  const api = { goalList, build, partition, metrics, evaluate, reason, normCode, search, pools, brandOf, titleCase, memo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.XRaySimilar = api;
})(typeof self !== 'undefined' ? self : this);

/* X-Ray Eats ingredient glossary: plain-English notes for ingredients and additives.
   Data: lib/glossary.json (bundled, works offline; built by tools/glossary_src.py). Informational only; not medical advice. */
(function (root) {
  'use strict';
  let G = null, IDX = null, ENUM = null, NOISE = null, FB = null, loading = null, ALIASES = null;
  const QUAL = /^(organic|natural|dried|dry|ground|roasted|raw|fresh|refined|unrefined|unbleached|bleached|enriched|powdered|toasted|pure|real|filtered|pasteurized|cultured|added|artificial|certified|non gmo|nongmo|gluten free|reduced|low|lowfat|nonfat|fat free|extra|virgin|cold pressed|expeller pressed|and|or|of|with|a|the|contains|less than|2% or less of|processed with)\s+/;
  const GENERIC = new Set(['flour', 'oil', 'oils', 'protein', 'water', 'milk', 'cheese', 'seasoning', 'spices', 'spice', 'sauce', 'powder', 'bread', 'fruit', 'juice', 'colors', 'color', 'flavor', 'flavors', 'salt', 'sugar', 'vegetables', 'seeds', 'corn', 'rice', 'wheat', 'whole grain', 'starch', 'cream', 'yogurt', 'cultures', 'nuts', 'minerals', 'vitamins', 'preservatives', 'sweeteners', 'ingredients']);
  function norm(s) {
    return String(s || '').toLowerCase().replace(/[\(\[][^\)\]]*[\)\]]/g, ' ').replace(/[*†‡§"]/g, '').replace(/\b\d+(\.\d+)?\s*%/g, ' ').replace(/[,;:/]+/g, ' ').replace(/[^a-z0-9&'.\- +]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s.\-+]+|[\s.\-+]+$/g, '').trim();
  }
  function build(j) {
    G = j; IDX = new Map(); ALIASES = [];
    j.entries.forEach(e => e.k.forEach(k => { const n = norm(k); if (n && !IDX.has(n)) { IDX.set(n, e); if (n.length >= 4) ALIASES.push(n); } }));
    ALIASES.sort((a, b) => b.length - a.length);
    ENUM = j.enum || {}; NOISE = new RegExp(j.noise, 'i'); FB = (j.fallback || []).map(f => ({ re: new RegExp(f[0], 'i'), t: f[1], w: f[2], y: f[3], c: f[4] }));
  }
  function load() {
    if (G) return Promise.resolve(G);
    if (!loading) loading = fetch('lib/glossary.json?v=12.1').then(r => r.json()).then(j => { build(j); return G; }).catch(e => { loading = null; throw e; });
    return loading;
  }
  const singular = n => n.replace(/ies$/, 'y').replace(/(ch|sh|x|s)es$/, '$1').replace(/s$/, '');
  function isNoise(name) { const n = norm(name); return !n || n.length < 2 || !/[a-z]/.test(n) || (NOISE && NOISE.test(n)) || n.split(' ').length > 9; }
  /** → { entry, how: 'exact'|'partial'|'category'|'unknown'|'noise' } */
  function lookup(name) {
    if (!G) return { how: 'unknown', entry: null };
    if (isNoise(name)) return { how: 'noise', entry: null };
    let n = norm(name), hit;
    const tries = c => IDX.get(c) || IDX.get(singular(c));
    if ((hit = tries(n))) return { how: 'exact', entry: hit };
    const en = n.match(/\be ?(\d{3,4}[a-z]?)\b/);
    if (en && ENUM['e' + en[1]] && (hit = IDX.get(norm(ENUM['e' + en[1]])))) return { how: 'exact', entry: hit };
    let m = n; for (let i = 0; i < 4 && QUAL.test(m); i++) { m = m.replace(QUAL, ''); if ((hit = tries(m))) return { how: 'exact', entry: hit }; }
    const padded = ' ' + n + ' ';
    for (const a of ALIASES) if (!GENERIC.has(a) && (padded.indexOf(' ' + a + ' ') >= 0 || padded.indexOf(' ' + a + 's ') >= 0)) return { how: 'partial', entry: IDX.get(a) };
    for (const f of FB) if (f.re.test(n)) return { how: 'category', entry: { n: name, t: f.t, w: f.w, y: f.y, c: f.c || null, generic: true } };
    return { how: 'unknown', entry: null };
  }
  root.XRayGloss = { load, lookup, norm, get ready() { return !!G; }, get count() { return G ? G.entries.length : 0; }, _build: build };
})(typeof window !== 'undefined' ? window : globalThis);

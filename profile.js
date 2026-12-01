/* Personal profile (localStorage only) + matching of allergies / sensitivities against a product. General aid only. */
(function (root) {
  'use strict';
  const KEY = 'xray.profile.v1';
  const norm = s => (s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  // Matching runs on accent-stripped lower case. English terms plus the common French / Spanish / German / Italian
  // words, because label photos and many imported products have no Open Food Facts allergen tags to fall back on.
  const ALLERGENS = [
    { id: 'peanuts', label: 'Peanuts', short: 'peanuts', emoji: '🥜', tags: ['en:peanuts'], re: /\bpeanut|groundnut|arachis|\barachide|cacahuete|cacahuate|\bmani\b|erdnuss|arachidi/ },
    { id: 'treenuts', label: 'Tree nuts', short: 'tree nuts', emoji: '🌰', tags: ['en:nuts'], re: /\b(almond|hazelnut|walnut|cashew|pecan|pistachio|macadamia|brazil nut|pine nut|praline|marzipan|gianduja|noisette|noix|amande|almendra|avellana|nueces|\bnuez|mandel|haselnuss|walnuss|nocciol|mandorl|pistache|pistacho|anacardo|cajou)/, not: /noix de coco|nuez de coco|nuez moscada|noix de muscade/ },
    { id: 'milk', label: 'Milk / dairy', short: 'dairy', emoji: '🥛', tags: ['en:milk'],
      re: /(\b|butter)milk|\b(milkfat|lactose|whey|casein|caseinates?|creams?|cheeses?|butter(?!nut)|butterfat|buttermilk|yogh?urts?|ghee|lactalbumin|lactoglobulin|skim|paneer|kefir|curds?|quark|ricotta|mozzarella|parmesan|cheddar|custard|lait|lactoserum|fromages?|beurre|creme|leche|suero de leche|quesos?|mantequilla|nata|milch|molke|kase|sahne|butter|latte|formaggio|burro|panna|siero di latte)\b(?! ?(alternative|free|substitute))/,
      not: /(cocoa|shea|peanut|nut|almond|apple|seed|cashew|sunflower) butter|coconut (milk|cream)|cream of tartar|(oat|almond|soy|soya|rice|coconut|cashew|hemp|pea) (milk|drink|cream|yogh?urt|cheese)|(milk|dairy|lactose)[- ]free|free from (milk|dairy)|non[- ]dairy|beurre de cacao|manteca de cacao|kakaobutter|burro di cacao|lait de coco|leche de coco|ice cream cone/ },
    { id: 'eggs', label: 'Eggs', short: 'eggs', emoji: '🥚', tags: ['en:eggs'], re: /\beggs?\b|\begg (white|yolk)|albumen|ovalbumin|mayonnaise|\boeufs?\b|\bhuevos?\b|\beier?\b|\buova\b|\buovo\b|vollei|eigelb|jaune d.oeuf/ },
    { id: 'gluten', label: 'Wheat / gluten', short: 'gluten', emoji: '🌾', tags: ['en:gluten'], re: /\b(wheat|barley|rye|spelt|malt|malted|semolina|durum|farro|kamut|seitan|triticale|couscous|gluten|bulgur|ble|froment|orge|seigle|epeautre|trigo|cebada|centeno|espelta|weizen|gerste|roggen|dinkel|frumento|orzo|segale|farina di grano)\b/, not: /gluten[- ]free|sans gluten|sin gluten|glutenfrei|senza glutine|buckwheat|ble noir/ },
    { id: 'soy', label: 'Soy', short: 'soy', emoji: '🫘', tags: ['en:soybeans'], re: /\b(soy|soya|soybean|tofu|edamame|miso|tempeh|tamari|soja)/ },
    { id: 'fish', label: 'Fish', short: 'fish', emoji: '🐟', tags: ['en:fish'], re: /\b(fish|salmon|tuna|cod|anchov|sardine|mackerel|trout|tilapia|pollock|haddock|halibut|herring|swordfish|bonito|poisson|saumon|thon|pescado|salmon|atun|fisch|lachs|thunfisch|pesce|tonno|acciughe|anchois)/ },
    { id: 'shellfish', label: 'Shellfish', short: 'shellfish', emoji: '🦐', tags: ['en:crustaceans', 'en:molluscs'], re: /\b(shrimp|prawn|crab|lobster|crayfish|clam|mussel|oyster|scallop|squid|octopus|shellfish|krill|crevette|crabe|homard|moule|huitre|gamba|camaron|langostino|cangrejo|mejillon|garnele|krabbe|muschel|gamberi|granchio|cozze)/ },
    { id: 'sesame', label: 'Sesame', short: 'sesame', emoji: '⚪', tags: ['en:sesame-seeds'], re: /\bsesame|\bsesamo|\bsesam\b|tahini|benne/ },
  ];
  const SENS = [
    { id: 'lactose', label: 'Lactose', emoji: '🥛', tags: ['en:milk'], re: /(\b|butter)milk\b|\b(milkfat|lactose|whey|creams?|cheeses?|yogh?urts?|skim|kefir|paneer|ricotta|custard|creme|lait|leche|milch|latte|fromages?|quesos?)\b/, not: /(oat|almond|soy|soya|rice|coconut|cashew|hemp|pea) (milk|drink|cream|yogh?urt)|(lactose|milk|dairy)[- ]free|coconut cream|lait de coco|leche de coco/ },
    { id: 'gluten', label: 'Gluten', emoji: '🌾', tags: ['en:gluten'], re: /\b(wheat|barley|rye|spelt|malt|semolina|durum|gluten|couscous|bulgur)\b/, not: /gluten[- ]free|buckwheat/ },
    { id: 'seedoils', label: 'Seed oils', emoji: '🌻', re: /\b(soybean|soya|corn|cottonseed|canola|rapeseed|sunflower|safflower|grapeseed|rice bran|vegetable)\b[^,()]{0,12}\b(oil|fat)/ },
    { id: 'sweeteners', label: 'Artificial sweeteners', emoji: '🧪', re: /aspartame|sucralose|acesulfame|saccharin|neotame|advantame|cyclamate|\be ?95[0-9]\b/ },
    { id: 'caffeine', label: 'Caffeine', emoji: '☕', re: /caffeine|coffee|espresso|\btea\b|matcha|guarana|yerba|cola\b|cocoa|chocolate|cacao/ },
    { id: 'sugar', label: 'Added sugar', emoji: '🍬', re: /\b(sugar|cane|sucrose|dextrose|corn syrup|glucose syrup|fructose|syrup|honey|molasses|agave)\b/, not: /sugar[- ]free|no added sugar/ },
    { id: 'fodmap', label: 'FODMAP / garlic & onion', emoji: '🧅', re: /\b(garlic|onion|shallot|leek|inulin|chicory root|high[- ]fructose|honey|agave|sorbitol|mannitol|xylitol|maltitol|isomalt|lentil|chickpea|beans?)\b/ },
    { id: 'dyes', label: 'Food dyes', emoji: '🎨', re: /\b(red|yellow|blue|green) ?(no\.? ?)?(40|5|6|1|2|3)\b|allura|tartrazine|sunset yellow|brilliant blue|titanium dioxide|caramel colou?r|artificial colou?r|\be ?1(0[0-9]|1[0-9]|2[0-9]|3[0-3]|50[a-d]|71)\b/ },
  ];
  const GOALS = [
    { id: 'longevity', label: 'Longevity', emoji: '🧬' },
    { id: 'pregnancy', label: 'Trying to conceive / pregnant', emoji: '🤰' },
    { id: 'weight', label: 'Weight', emoji: '⚖️' },
    { id: 'gut', label: 'Gut health', emoji: '🦠' },
  ];
  // Main focus: Longevity is always the big score; the focus adds a smaller second score (or the pregnancy lens).
  const FOCUS = [
    { id: 'longevity', label: 'Longevity', emoji: '🧬', desc: 'The big 0–100 score is always shown. Tick to also weigh it in swaps.' },
    { id: 'muscle', label: 'Build muscle', emoji: '💪', desc: 'Protein per serving and per 100 kcal' },
    { id: 'weight', label: 'Lose weight', emoji: '⚖️', desc: 'Fiber + protein per calorie, low energy density' },
    { id: 'pregnancy', label: 'Pregnancy', emoji: '🤰', desc: 'Safety flags plus folate, iron, choline, DHA' },
  ];
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } }
  // v12.2: goals are multi-select. p.focus = any of longevity / muscle / weight / pregnancy (empty = longevity only).
  // p.goal (first selected) and p.goals (selected ids without longevity) are kept in sync for older code paths.
  const FOCUS_IDS = ['longevity', 'muscle', 'weight', 'pregnancy'];
  function normFocus(p) {
    let f = Array.isArray(p.focus) ? p.focus.filter(x => FOCUS_IDS.includes(x)) : null;
    if (!f) {   // migrate the old single choice (p.goal) and the old goals list
      f = [];
      if (p.goal && p.goal !== 'longevity' && FOCUS_IDS.includes(p.goal)) f.push(p.goal);
      else if (!p.goal || p.goal === 'longevity') { const g = p.goals || []; if (g.includes('pregnancy')) f.push('pregnancy'); else if (g.includes('weight')) f.push('weight'); }
    }
    f = FOCUS_IDS.filter(x => f.includes(x));   // stable order
    return f;
  }
  function effective(p) { p = p || get(); const f = (p.focus || []).slice(); return f.length ? f : ['longevity']; }
  function save(p) { p.focus = normFocus(p); p.goal = effective(p).find(x => x !== 'longevity') || 'longevity'; p.goals = p.focus.filter(x => x !== 'longevity'); try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {} }
  function empty() { return { allergies: [], sens: [], goals: [], goal: 'longevity', customAllergies: [], customSens: [], done: false }; }
  function get() {
    const p = Object.assign(empty(), load() || {});
    p.focus = normFocus(p); p.goal = effective(p).find(x => x !== 'longevity') || 'longevity'; p.goals = p.focus.filter(x => x !== 'longevity');
    return p;
  }
  function hasFlags(p) { p = p || get(); return !!(p.allergies.length || p.sens.length || p.customAllergies.length || p.customSens.length); }
  function wantsPregnancy(p) { p = p || get(); return (p.focus || []).includes('pregnancy'); }

  function check(product, est) {
    const p = get(), out = [];
    const txt = norm([product.ingredients_text_en || product.ingredients_text || '', product._whole ? product.product_name : '', (est && est.items || []).map(i => i.name).join(', ')].join(', '));
    const atags = product.allergens_tags || [], ttags = product.traces_tags || [];
    // "may contain / traces of / made in a facility that..." is a warning, not an ingredient: match it separately (amber)
    const MAY = /(may (also )?contain|traces? of|made (in|on) (a )?(facility|factory|equipment|line|site)|produced in a (facility|factory)|manufactured (in|on)|processed in a facility|peut contenir|traces eventuelles|puede contener|kann (spuren )?.{0,20}enthalten|puo contenere)[^.;]*/g;
    const mayTxt = (txt.match(MAY) || []).join(' . '), mainTxt = txt.replace(MAY, ' ');
    const firstHit = (re, not, src) => {
      if (!re) return null; const base = src == null ? mainTxt : src; const clean = not ? base.replace(new RegExp(not.source, 'g'), ' ') : base; const m = clean.match(re); if (!m) return null;
      // return the whole ingredient segment around the match, e.g. "skim milk powder"
      const a = Math.max(clean.lastIndexOf(',', m.index), clean.lastIndexOf('(', m.index), clean.lastIndexOf(':', m.index)) + 1;
      let b = clean.slice(m.index).search(/[,()\[\];.]/); b = b < 0 ? clean.length : m.index + b;
      let seg = clean.slice(a, b).replace(/\s+/g, ' ').trim(); if (!seg || seg.length > 32) seg = m[0].trim(); return seg;
    };
    const push = (level, text, kind, emoji) => { if (!out.some(o => o.text === text)) out.push({ level, text, kind, emoji }); };
    p.allergies.forEach(id => {
      const a = ALLERGENS.find(x => x.id === id); if (!a) return;
      const hit = firstHit(a.re, a.not), tag = a.tags.some(t => atags.includes(t));
      if (hit || tag) push('red', `Contains ${hit || a.short}`, 'allergy', a.emoji);
      else if (a.tags.some(t => ttags.includes(t)) || firstHit(a.re, a.not, mayTxt) || (a.id === 'treenuts' && /\btree ?nuts?\b|\bnuts\b/.test(mayTxt)) || (a.id === 'shellfish' && /crustacean|mollus/.test(mayTxt))) push('amber', `May contain ${a.short}`, 'allergy', a.emoji);
    });
    p.sens.forEach(id => {
      const s = SENS.find(x => x.id === id); if (!s) return;
      let hit = firstHit(s.re, s.not);
      if (id === 'sugar') { const add = product.nutriments && product.nutriments['added-sugars_100g']; if (product._whole || add === 0) hit = null; }
      if (!hit && s.tags && s.tags.some(t => atags.includes(t))) hit = s.label.toLowerCase();
      if (hit) push('amber', s.label, 'sens', s.emoji);
    });
    // whole words only (plural allowed): "nut" must not flag coconut or nutmeg, "oat" must not flag goat or coated
    const reEsc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const custom = (list, level, kind) => list.forEach(w => { const k = norm(w).trim(); if (k.length < 2) return; const re = new RegExp('(^|[^a-z0-9])' + reEsc(k) + '(s|es)?($|[^a-z0-9])');
      if (re.test(mainTxt)) push(level, (level === 'red' ? 'Contains ' : 'Has ') + k, kind, level === 'red' ? '⛔️' : '⚠️');
      else if (re.test(mayTxt)) push('amber', 'May contain ' + k, kind, '⚠️'); });
    custom(p.customAllergies, 'red', 'allergy'); custom(p.customSens, 'amber', 'sens');
    out.sort((a, b) => (a.level === 'red' ? 0 : 1) - (b.level === 'red' ? 0 : 1));
    return out;
  }
  root.XRayProfile = { ALLERGENS, SENS, GOALS, FOCUS, effective, get, save, empty, hasFlags, wantsPregnancy, check, KEY };
})(typeof self !== 'undefined' ? self : this);

/* Personal profile (localStorage only) + matching of allergies / sensitivities against a product. General aid only. */
(function (root) {
  'use strict';
  const KEY = 'xray.profile.v1';
  const norm = s => (s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  const ALLERGENS = [
    { id: 'peanuts', label: 'Peanuts', short: 'peanuts', emoji: '🥜', tags: ['en:peanuts'], re: /\bpeanut|groundnut|arachis/ },
    { id: 'treenuts', label: 'Tree nuts', short: 'tree nuts', emoji: '🌰', tags: ['en:nuts'], re: /\b(almond|hazelnut|walnut|cashew|pecan|pistachio|macadamia|brazil nut|pine nut|praline|marzipan|gianduja)/ },
    { id: 'milk', label: 'Milk / dairy', short: 'dairy', emoji: '🥛', tags: ['en:milk'], re: /\b(milk|lactose|whey|casein|caseinate|cream|cheese|butter(?!nut)|yogh?urt|ghee|lactalbumin|skim)\b(?! ?(alternative|free))/, not: /(cocoa|shea|peanut|nut|almond|apple|seed) butter|coconut (milk|cream)|cream of tartar|(oat|almond|soy|rice|coconut) milk|milk-free|dairy-free/ },
    { id: 'eggs', label: 'Eggs', short: 'eggs', emoji: '🥚', tags: ['en:eggs'], re: /\beggs?\b|albumen|ovalbumin|egg yolk|mayonnaise/ },
    { id: 'gluten', label: 'Wheat / gluten', short: 'gluten', emoji: '🌾', tags: ['en:gluten'], re: /\b(wheat|barley|rye|spelt|malt|semolina|durum|farro|kamut|seitan|triticale|couscous|gluten|bulgur)\b/, not: /gluten[- ]free|buckwheat/ },
    { id: 'soy', label: 'Soy', short: 'soy', emoji: '🫘', tags: ['en:soybeans'], re: /\b(soy|soya|soybean|tofu|edamame|miso|tempeh|tamari)/ },
    { id: 'fish', label: 'Fish', short: 'fish', emoji: '🐟', tags: ['en:fish'], re: /\b(fish|salmon|tuna|cod|anchov|sardine|mackerel|trout|tilapia|pollock|haddock|halibut|herring|swordfish|bonito)/ },
    { id: 'shellfish', label: 'Shellfish', short: 'shellfish', emoji: '🦐', tags: ['en:crustaceans', 'en:molluscs'], re: /\b(shrimp|prawn|crab|lobster|crayfish|clam|mussel|oyster|scallop|squid|octopus|shellfish|krill)/ },
    { id: 'sesame', label: 'Sesame', short: 'sesame', emoji: '⚪', tags: ['en:sesame-seeds'], re: /\bsesame|tahini|benne/ },
  ];
  const SENS = [
    { id: 'lactose', label: 'Lactose', emoji: '🥛', tags: ['en:milk'], re: /\b(milk|lactose|whey|cream|cheese|yogh?urt|skim)\b/, not: /(oat|almond|soy|rice|coconut) milk|lactose[- ]free|coconut cream/ },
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
    const firstHit = (re, not) => {
      if (!re) return null; const clean = not ? txt.replace(new RegExp(not.source, 'g'), ' ') : txt; const m = clean.match(re); if (!m) return null;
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
      else if (a.tags.some(t => ttags.includes(t)) || new RegExp('may contain[^.]*' + a.re.source).test(txt)) push('amber', `May contain ${a.short}`, 'allergy', a.emoji);
    });
    p.sens.forEach(id => {
      const s = SENS.find(x => x.id === id); if (!s) return;
      let hit = firstHit(s.re, s.not);
      if (id === 'sugar') { const add = product.nutriments && product.nutriments['added-sugars_100g']; if (product._whole || add === 0) hit = null; }
      if (!hit && s.tags && s.tags.some(t => atags.includes(t))) hit = s.label.toLowerCase();
      if (hit) push('amber', s.label, 'sens', s.emoji);
    });
    const custom = (list, level, kind) => list.forEach(w => { const k = norm(w).trim(); if (k.length > 1 && txt.includes(k)) push(level, (level === 'red' ? 'Contains ' : 'Has ') + k, kind, level === 'red' ? '⛔️' : '⚠️'); });
    custom(p.customAllergies, 'red', 'allergy'); custom(p.customSens, 'amber', 'sens');
    out.sort((a, b) => (a.level === 'red' ? 0 : 1) - (b.level === 'red' ? 0 : 1));
    return out;
  }
  root.XRayProfile = { ALLERGENS, SENS, GOALS, FOCUS, effective, get, save, empty, hasFlags, wantsPregnancy, check, KEY };
})(typeof self !== 'undefined' ? self : this);

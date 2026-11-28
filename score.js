/* Longevity Score: a transparent 0–100 estimate built from processing level, sugars, additives, fats,
 * fiber/protein and "longevity staple" ingredients. Every point change is listed as a reason.
 * Not medical advice. See SCORING.md for the rubric and sources. */
(function (root) {
  'use strict';
  const norm = s => (s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');

  // Foods the Don't Die food guide / longevity literature put in the "focus" group
  const STAPLES = /\b(blueberr|raspberr|strawberr|blackberr|berries|broccoli|cauliflower|kale|spinach|arugula|cabbage|brussels|bok choy|collard|chard|lettuce|leafy|lentil|chickpea|garbanzo|black bean|kidney bean|beans?\b|legume|edamame|almond|walnut|hazelnut|macadamia|pistachio|pecan|chia|flax|hemp seed|pumpkin seed|sesame|extra[- ]virgin olive oil|evoo|avocado|salmon|sardine|mackerel|anchov|trout|herring|eggs?\b|kimchi|sauerkraut|kefir|greek yogurt|plain yogurt|unsweetened yogurt|sweet potato|mushroom|shiitake|garlic|onion|leek|tomato|bell pepper|zucchini|eggplant|oats?\b|rolled oats|quinoa|ginger|turmeric|cocoa powder|cacao)/;
  const LIMIT = /\b(white rice|rice\b|pasta|white bread|bread|beef|pork|lamb|steak|bacon|butter|cream|cheese)\b/;
  const SWEETENERS = /aspartame|sucralose|acesulfame|saccharin|neotame|advantame|cyclamate|e95[0-9]|e96[0-9]/;
  const ADDED_SUGAR = /\b(sugar|cane|sucrose|dextrose|glucose|fructose|corn syrup|syrup|honey|molasses|agave|maltose|juice concentrate|concentrated .*juice|invert|caramel(?! colou?r)|treacle|maltodextrin)/;
  const HFCS = /high[- ]fructose|glucose[- ]fructose|fructose[- ]glucose|isoglucose/;
  const HYDRO = /hydrogenated|shortening|e471.*hydro/;
  const SEED_OIL = /\b(soybean|soya|corn|cottonseed|canola|rapeseed|sunflower|safflower|grapeseed|rice bran|vegetable)\b[^,()]{0,12}\boil|\bvegetable fat/;
  const PALM = /\bpalm (oil|kernel|fat)|palmolein/;
  const EMULS = { e466: 'Carboxymethylcellulose', e433: 'Polysorbate 80', e407: 'Carrageenan', e407a: 'Carrageenan', e471: 'Mono- & diglycerides', e472e: 'DATEM', e481: 'Sodium stearoyl lactylate', e415: 'Xanthan gum', e412: 'Guar gum', e322: 'Lecithin', e476: 'PGPR' };
  const EMULS_TXT = /carboxymethyl|cellulose gum|polysorbate|carrageenan|mono-? ?and diglycerides|monoglycerides|datem|stearoyl lactylate|xanthan|guar gum|gellan|cellulose gum|lecithin|pgpr|polyglycerol/;
  const COLORS = /\b(red|yellow|blue|green) ?(no\.? ?)?(40|5|6|1|2|3)\b|allura|tartrazine|sunset yellow|brilliant blue|titanium dioxide|caramel colou?r|e1(0[0-9]|1[0-9]|2[0-9]|3[0-9]|4[0-9]|50[a-d]|71)\b|e150/;
  const NITRITE = /nitrite|nitrate|e24[9]|e25[0-2]|cured|curing/;
  const PRESERV = /benzoate|sorbate|\bbha\b|\bbht\b|tbhq|e21[0-3]|e32[0-1]|e319|e20[0-3]/;
  const ALCOHOL = /\b(alcohol|ethanol|wine|beer|vodka|rum|whiske?y|gin|liqueur|bourbon|tequila|sake|cider|brandy|cognac)\b/;
  const CAFFEINE = /caffeine|coffee|espresso|\btea\b|matcha|guarana|yerba|energy drink|cola\b|cocoa|chocolate/;
  const HIGH_MERCURY = /\b(shark|swordfish|king mackerel|marlin|orange roughy|tilefish|bigeye)\b/;
  const ALBACORE = /albacore|white tuna/;
  const RAW = /unpasteuri[sz]ed|raw milk|lait cru|\bsushi\b|raw fish|sashimi/;
  const DELI = /hot dog|frankfurter|deli|lunch meat|luncheon|salami|bologna|pepperoni|prosciutto|ham\b|sausage/;
  const FOLATE = /\b(spinach|kale|lentils?|chickpeas?|black beans?|(kidney|pinto|navy|white|green|fava|lima) beans?|beans\b|asparagus|broccoli|avocado|folic acid|leafy|edamame)/;
  const OMEGA3_SAFE = /salmon|sardine|anchov|trout|herring|atlantic mackerel|pollock|shrimp/;

  const SOFT_CHEESE = /\b(brie|camembert|feta|queso fresco|queso blanco|blue cheese|roquefort|gorgonzola|stilton|chevre|goat cheese|panela|fresh mozzarella)\b/;
  const PASTEURIZED = /pasteuri[sz]ed/;
  const SPROUTS = /\b(alfalfa|mung|clover|radish|bean) sprouts?\b|\braw sprouts?\b/;
  const LIVER = /\b(liver|pate|liverwurst|braunschweiger|cod liver)\b/;
  const ANIMAL = /\b(egg|eggs|albumen|milk|whey|casein|caseinate|yogh?urt|cheese|cottage|skyr|kefir|chicken|turkey|beef|pork|lamb|steak|ham|bacon|fish|salmon|tuna|sardine|trout|cod|tilapia|shrimp|swordfish|mackerel|herring|anchov|pollock|haddock|halibut|jerky)\b/;
  const SOY_COMPLETE = /\b(soy|soya|soybean|tofu|tempeh|edamame|quinoa)\b/;
  const PLANT_PROT = /\b(pea protein|lentil|chickpea|beans?|peanut|almond|walnut|oat|hemp|seitan|wheat protein|nuts?)\b/;
  const IRON_SRC = /\b(beef|lamb|liver|lentil|chickpea|beans?|spinach|kale|tofu|sardine|clam|oyster|ferrous|reduced iron|iron\b|fortified)\b/;
  const CHOLINE_SRC = /\b(eggs?|beef|salmon|chicken|turkey|cod|shrimp|soy|milk|yogh?urt|broccoli|peanut)\b/;
  const DHA_SRC = /\b(salmon|sardine|anchov|trout|herring|atlantic mackerel|mackerel|dha|algal|algae oil)\b/;

  function classify(product, est) {
    const tags = (product.categories_tags || []).join(' ');
    const items = (est && est.ok ? est.items : []).map(it => ({ name: norm(it.name + ' ' + (it.id || '').replace(/^\w\w:/, '').replace(/-/g, ' ') + ' ' + it.text), share: it.est || 0 }));
    const txt = norm([product.ingredients_text_en || product.ingredients_text || '', product.product_name || '', (product.additives_tags || []).join(' ')].join(' '));
    return { tags, items, txt, beverage: /en:(beverages|sodas|soft-drinks|carbonated-drinks|colas|energy-drinks|iced-teas|juices|fruit-juices|waters|drinks)\b/.test(tags) || !!product._beverage };
  }

  function score(product, est) {
    const C = classify(product, est), reasons = [], preg = [];
    const n = product.nutriments || {};
    const num = k => (n[k] != null && isFinite(+n[k])) ? +n[k] : null;
    const add = (pts, label, detail, kind) => { if (label && Math.abs(pts) >= 0.5) reasons.push({ pts: Math.round(pts), label, detail, kind: kind || (pts > 0 ? 'up' : 'down') }); };
    const shareOf = re => C.items.reduce((a, it) => a + (re.test(it.name) ? it.share : 0), 0);
    const anyIng = re => re.test(C.txt) || C.items.some(it => re.test(it.name));
    const additives = (product.additives_tags || []).map(t => t.replace(/^en:/, ''));

    // ---- 1. processing level (NOVA) → base ----
    let nova = +product.nova_group || null, novaGuessed = false;
    const upfMarkers = anyIng(SWEETENERS) || anyIng(HFCS) || anyIng(EMULS_TXT) || anyIng(/flavou?r|aroma/) || anyIng(/modified (corn |food )?starch|maltodextrin|hydrolys|isolate/) || anyIng(COLORS) || additives.length >= 2;
    const nIng = C.items.length;
    if (product._whole) nova = 1;
    if (!nova) { novaGuessed = true; nova = upfMarkers ? 4 : nIng <= 1 ? 1 : nIng <= 4 ? 3 : 3; }
    // Plain / flavored waters: OFF marks "natural flavors" as NOVA 4, but a zero-calorie water with only water, carbonation, minerals and natural flavor is not the formulation the penalty targets
    let waterNote = false;
    const ingTxt = norm(product.ingredients_text_en || product.ingredients_text || '');
    if (nova === 4 && C.beverage && !product._whole && ingTxt) {
      const kc = num('energy-kcal_100g'), su = num('sugars_100g');
      const left = ingTxt.replace(/\b(carbonated|sparkling|natural|mineral|spring|purified|filtered|alkaline|ionized|still)\b|\bwater\b|\bnatural (flavou?rs?|essences?|fruit flavou?rs?)\b|\b(essence|flavou?rs?|citric acid|sodium|magnesium|calcium|potassium|bicarbonate|minerals?|carbon dioxide|electrolytes|and|with|added)\b|[\s,.;:()\-]+/g, '');
      if (!left && (kc == null || kc <= 2) && (su == null || su <= 0.5) && additives.every(a => /^(e290|e330|e331|e296)$/.test(a))) { nova = /flavou?r|essence/.test(ingTxt) ? 3 : 1; waterNote = true; }
    }
    const isEVOO = /extra[- ]virgin olive oil/.test(C.txt) && nIng <= 2;
    let base = { 1: 72, 2: 55, 3: 50, 4: 35 }[nova] || 50;
    if (isEVOO) base = 72;
    const novaLabel = { 1: 'Whole or minimally processed', 2: 'Culinary ingredient', 3: 'Processed', 4: 'Ultra-processed' }[nova];
    let total = base;
    if (base < 72) add(base - 72, `${novaLabel}${novaGuessed ? ' (est.)' : ''} · NOVA ${nova}`, nova === 4 ? 'Ultra-processed food intake is linked to higher all-cause and heart mortality (BMJ 2024 umbrella review).' : 'Processing level vs. a whole food (NOVA classification).');
    else add(1e-9, '', '');

    // ---- 2. sugars ----
    const sugars = num('sugars_100g'), addedOFF = num('added-sugars_100g');
    let added = addedOFF;
    if (added == null) {
      // estimate added sugar from sweetener ingredients' share × their sugar content
      const sweetShare = C.items.reduce((a, it) => a + (ADDED_SUGAR.test(it.name) && !/fruit\b|apple|berry/.test(it.name) ? it.share * (HFCS.test(it.name) ? 0.76 : /syrup|honey|molasses|concentrate/.test(it.name) ? 0.7 : /maltodextrin/.test(it.name) ? 0.05 : 1) : 0), 0);
      added = C.items.length ? sweetShare : null;
      if (added != null && sugars != null) added = Math.min(added, sugars);
      if (product._whole) added = 0;
    }
    if (added != null && added > 0.5) {
      const pen = C.beverage ? Math.min(48, added * 4.5) : Math.min(42, added * 1.1);
      total -= pen;
      add(-pen, `${C.beverage ? 'Sugary drink' : 'Added sugar'} · ~${added.toFixed(added < 10 ? 1 : 0)} g per 100 ${C.beverage ? 'ml' : 'g'}`, 'Added sugar and sugar-sweetened drinks are the first thing longevity diets cut (AHA: ≤25 g/day for women).');
    }
    if (anyIng(HFCS)) { total -= 5; add(-5, 'High-fructose corn syrup', 'On the "avoid" list of the Don\'t Die food guide.'); }
    if (anyIng(SWEETENERS) || additives.some(a => /^e9(5[0-9]|6[0-9])/.test(a))) { total -= 15; add(-15, 'Artificial sweetener', 'WHO (2023) advises against non-sugar sweeteners for health; avoided in longevity protocols.'); }

    // ---- 3. fats ----
    if (anyIng(HYDRO)) { total -= 20; add(-20, 'Hydrogenated oil (trans fat)', 'Industrial trans fat raises heart risk; FDA removed PHOs from GRAS.'); }
    const seedShare = shareOf(SEED_OIL);
    if (anyIng(SEED_OIL) && !isEVOO) { const p = seedShare > 10 ? 8 : 5; total -= p; add(-p, 'Refined seed oil', 'Avoided by Blueprint-style diets; mainstream bodies (AHA) are more favorable. Small weight.'); }
    if (anyIng(PALM)) { total -= 5; add(-5, 'Palm oil', 'High in saturated fat; AHA prefers non-tropical liquid oils.'); }
    const fat = num('fat_100g'), sat = num('saturated-fat_100g');
    if (sat != null && fat && sat > 5 && sat / fat > 0.4 && !isEVOO) { const p = Math.min(10, sat * 0.6); total -= p; add(-p, `Saturated fat · ${sat.toFixed(0)} g/100 g`, 'Mostly saturated fat; WHO: keep under 10% of calories.'); }

    // ---- 4. additives ----
    const emul = new Set();
    additives.forEach(a => { if (EMULS[a]) emul.add(EMULS[a]); });
    (C.txt.match(new RegExp(EMULS_TXT.source, 'g')) || []).forEach(m => emul.add(m));
    if (emul.size) { const strong = [...emul].some(e => /carboxymethyl|cellulose gum|polysorbate|carrageenan|e466|e433|e407/i.test(e)); const p = Math.min(10, (strong ? 6 : 2) + (emul.size - 1) * 2); total -= p; add(-p, `Emulsifier${emul.size > 1 ? 's' : ''} · ${[...emul].slice(0, 2).map(s => s.replace(/\b\w/g, c => c.toUpperCase())).join(', ')}`, 'Some emulsifiers disrupt gut microbes in controlled human trials (CMC, P80, carrageenan).'); }
    if (anyIng(COLORS)) { total -= 4; add(-4, /caramel/.test(C.txt) ? 'Caramel color' : 'Artificial color', 'Cosmetic additive with no nutritional value; some (caramel III/IV, azo dyes) are under scrutiny.'); }
    if (anyIng(PRESERV)) { total -= 3; add(-3, 'Preservatives', 'Benzoates/BHA/BHT-type preservatives mark industrial formulation.'); }
    if (anyIng(NITRITE) || /processed-meats|sausages|hams|bacons|salamis|hot-dogs/.test(C.tags)) { total -= 20; add(-20, 'Processed meat / nitrites', 'IARC classifies processed meat as Group 1 carcinogen.'); }
    if (anyIng(ALCOHOL) || /en:(alcoholic-beverages|wines|beers|spirits)\b/.test(C.tags) || num('alcohol_100g') > 0.5) { total -= 40; add(-40, 'Alcohol', 'Avoided in longevity protocols; no safe amount in pregnancy.'); }
    if (upfMarkers && nova === 4 && anyIng(/flavou?r|aroma/)) { total -= 2; add(-2, 'Added flavors', 'Flavorings are a hallmark of ultra-processed formulation.'); }

    // ---- 5. salt ----
    const salt = num('salt_100g');
    if (salt != null && salt > 1.25 && !C.beverage) { const p = Math.min(12, (salt - 1.25) * 6 + 4); total -= p; add(-p, `High sodium · ${(salt * 400).toFixed(0)} mg/100 g`, 'High-salt foods raise blood pressure; AHA ideal ≤1,500 mg sodium/day.'); }

    // ---- 6. positives ----
    const fiber = num('fiber_100g'), protein = num('proteins_100g');
    if (fiber != null && fiber >= 1) { const p = Math.min(12, fiber * 1.4); total += p; add(p, `Fiber · ${fiber.toFixed(1)} g/100 g`, 'Fiber from whole foods is linked to lower mortality; feeds the gut microbiome.'); }
    if (protein != null && protein >= 3 && nova <= 3) { const p = Math.min(8, protein * 0.4); total += p; add(p, `Protein · ${protein.toFixed(0)} g/100 g`, 'Adequate protein is a core longevity priority (muscle, metabolic health).'); }
    let stapleShare = product._whole ? (product._staple ? 100 : product._fruit ? 40 : 0) : shareOf(STAPLES);
    if (!product._whole && C.items.length === 1 && STAPLES.test(C.items[0].name)) stapleShare = 100;
    if (isEVOO) stapleShare = 100;
    if (isEVOO) { total += 4; add(4, 'Polyphenol-rich fat', 'EVOO is the core fat in Blueprint-style and Mediterranean diets (PREDIMED).'); }
    if (stapleShare >= 5) { const p = Math.min(18, 18 * Math.min(1, stapleShare / 60)); total += p; add(p, stapleShare >= 60 ? 'Longevity staple food' : 'Contains longevity foods', 'Berries, crucifers, greens, legumes, nuts, EVOO, fatty fish, eggs, fermented foods.'); }
    if ((product._whole && product._limit) || (!product._whole && C.items.length && LIMIT.test(C.items[0].name) && C.items[0].share > 40)) { total -= 10; add(-10, '"Sometimes" food', 'Red meat, refined grains and dairy fat are "limit" foods in the Don\'t Die guide.'); }
    if ((product.labels_tags || []).some(t => /organic/.test(t))) { total += 2; add(2, 'Organic', 'ACOG suggests organic when possible to reduce pesticide exposure.'); }
    if (!upfMarkers && nIng >= 1 && nIng <= 4 && nova <= 3 && !product._whole) { total += 4; add(4, 'Short, clean ingredient list', 'Few ingredients, none of the flagged additives.'); }

    // soft floor: keep very poor foods apart (and in the Avoid band) instead of all reading 1
    const raw = total;
    total = raw < 15 ? 15 * Math.exp((raw - 15) / 30) : raw;
    total = Math.max(1, Math.min(100, Math.round(total)));
    reasons.forEach(r => { r.chip = chipOf(r.label); });
    // ---- pregnancy-minded flags (general info) ----
    const fl = (level, text, src, short) => preg.push({ level, text, src, short: short || text.split(':')[0] });
    if (anyIng(ALCOHOL) || /en:(alcoholic-beverages|wines|beers|spirits)\b/.test(C.tags)) fl('red', 'Contains alcohol: no safe amount in pregnancy', 'ACOG');
    if (anyIng(HIGH_MERCURY)) fl('red', 'High-mercury fish: avoid in pregnancy', 'ACOG');
    else if (anyIng(ALBACORE)) fl('amber', 'Albacore tuna: limit to 6 oz/week', 'ACOG', 'Albacore: limit');
    if (anyIng(RAW)) fl('red', 'Raw / unpasteurized: listeria risk', 'ACOG', 'Raw / unpasteurized');
    if (anyIng(DELI)) fl('amber', 'Deli/hot-dog type meat: heat until steaming', 'ACOG', 'Deli meat: heat it');
    if (/caffeine/.test(C.txt) || /coffees|teas|energy-drinks|colas/.test(C.tags) || (C.beverage && /cola/.test(C.txt))) fl('amber', 'Contains caffeine: keep total under 200 mg/day', 'ACOG', 'Caffeine');
    else if (anyIng(/coffee|espresso|matcha|guarana|cocoa|chocolate/)) fl('amber', 'May contain some caffeine (coffee/tea/cocoa)', 'ACOG', 'Some caffeine');
    if (anyIng(SWEETENERS)) fl('amber', 'Artificial sweetener: ask your provider', 'Johns Hopkins', 'Sweetener');
    if ((added != null && added >= (C.beverage ? 5 : 15))) fl('amber', C.beverage ? 'Sugar-sweetened drink: linked to lower fecundability' : 'High added sugar', C.beverage ? 'Hatch et al. 2018' : 'ACOG', C.beverage ? 'Sugary drink' : 'Added sugar');
    if (anyIng(HYDRO)) fl('red', 'Trans fat: linked to ovulatory infertility', 'Chavarro et al. 2007');
    if (product._whole ? FOLATE.test(norm(product.product_name)) : (anyIng(/folic acid/) || shareOf(FOLATE) >= 30)) fl('green', 'Natural source of folate', 'ACOG');
    if (anyIng(OMEGA3_SAFE) && !anyIng(HIGH_MERCURY)) fl('green', 'Low-mercury omega-3 fish (cook fully)', 'ACOG');
    if (!preg.length) fl('green', 'No common pregnancy flags found', '');

    // ---- more pregnancy flags + nutrient credits (general info) ----
    if (SOFT_CHEESE.test(C.txt) && !PASTEURIZED.test(C.txt) && !anyIng(RAW)) fl('amber', 'Soft cheese: only if pasteurized', 'ACOG', 'Soft cheese');
    if (SPROUTS.test(C.txt)) fl('red', 'Raw sprouts: avoid unless cooked until steaming', 'FDA / ACOG', 'Raw sprouts');
    if (LIVER.test(C.txt)) fl('amber', 'Liver / pâté: very high in vitamin A, so limit it', 'ACOG', 'Liver / vitamin A');
    if (anyIng(/guarana|energy drink/) || /energy-drinks/.test(C.tags)) { const i = preg.findIndex(f => /caffeine/i.test(f.text)); if (i >= 0) preg[i] = { level: 'amber', text: 'High caffeine (energy drink): keep total under 200 mg/day', src: 'ACOG', short: 'High caffeine' }; }
    const nm = product._whole ? norm(product.product_name) : C.txt;
    const strong = re => product._whole ? re.test(nm) : (re.test(C.txt) && (shareOf(re) >= 8 || /folic acid|ferrous|reduced iron|\biron\b|dha|algal/.test(C.txt)));
    const credits = [];
    const cr = (short, text) => { credits.push({ level: 'green', text, src: 'ACOG / NIH', short, credit: true }); };
    if (strong(FOLATE)) cr('Folate', 'Folate source (neural-tube support)');
    if (strong(IRON_SRC)) cr('Iron', 'Iron source (needs rise in pregnancy)');
    if (strong(CHOLINE_SRC)) cr('Choline', 'Choline source (baby brain development)');
    if (strong(DHA_SRC) && !anyIng(HIGH_MERCURY)) cr('DHA', 'DHA / omega-3 source (brain + eye development)');
    const negFlags = preg.filter(f => f.level !== 'green');
    const dedup = preg.filter(f => !(f.level === 'green' && /^Natural source of folate/.test(f.text) && credits.some(c => c.short === 'Folate')));
    preg.length = 0; dedup.forEach(f => preg.push(f)); credits.forEach(c => preg.push(c));
    if (!negFlags.length && !preg.some(f => f.text.startsWith('No common'))) preg.unshift({ level: 'green', text: 'No common pregnancy flags found', src: '', short: 'No flags' });
    const pLevel = negFlags.some(f => f.level === 'red') ? 'red' : negFlags.length ? 'amber' : 'green';
    const pregLens = { level: pLevel, label: pLevel === 'red' ? 'Avoid' : pLevel === 'amber' ? 'Check' : 'Looks OK', flags: negFlags, credits };

    // ---- goal scores: Build muscle + Lose weight (0–100) ----
    const macro = k => { const v = num(k); return v == null ? 0 : v; };
    const hasNutr = num('proteins_100g') != null || num('energy-kcal_100g') != null || num('carbohydrates_100g') != null || num('fat_100g') != null;
    let goals = { muscle: null, weight: null };
    if (hasNutr) {
      const prot = macro('proteins_100g'), carb = macro('carbohydrates_100g'), fatg = macro('fat_100g'), fib = macro('fiber_100g');
      let kcal = num('energy-kcal_100g'); if (kcal == null) { const kj = num('energy_100g'); kcal = kj != null ? kj / 4.184 : prot * 4 + Math.max(0, carb - fib) * 4 + fib * 2 + fatg * 9; }
      const sgn = (product.serving_quantity != null && +product.serving_quantity > 0) ? +product.serving_quantity : null;
      const srv = product._serving || sgn || (C.beverage ? 240 : 100);
      const srvTxt = (product._serving || sgn) ? `${Math.round(srv)} ${C.beverage ? 'ml' : 'g'} serving` : `100 ${C.beverage ? 'ml' : 'g'}`;
      const pps = prot * srv / 100, ppk = kcal >= 10 ? prot / kcal * 100 : (prot > 0.5 ? 20 : 0), fpk = kcal >= 10 ? fib / kcal * 100 : 0;
      const addG = added != null ? added : 0;
      const sweetener = anyIng(SWEETENERS);
      const mk = () => ({ raw: 0, rs: [] });
      const put = (g, pts, label, detail) => { g.raw += pts; if (Math.abs(pts) >= 0.5) g.rs.push({ pts: Math.round(pts), label, detail, kind: pts > 0 ? 'up' : 'down' }); };
      const finish = (g, names, soft) => {
        const sc = Math.max(1, Math.min(100, Math.round(soft && g.raw < 15 ? 15 * Math.exp((g.raw - 15) / 30) : g.raw)));
        g.rs.sort((a, b) => Math.abs(b.pts) - Math.abs(a.pts));
        return { score: sc, band: sc >= 80 ? { name: names[0], color: '#30d158' } : sc >= 60 ? { name: names[1], color: '#a3d930' } : sc >= 40 ? { name: names[2], color: '#ffd60a' } : sc >= 20 ? { name: names[3], color: '#ff9f0a' } : { name: names[4], color: '#ff453a' }, reasons: g.rs, srvTxt, protServing: pps, protPer100kcal: ppk, kcal100: kcal };
      };
      // Build muscle
      const m = mk();
      put(m, Math.min(45, ppk * 4.5), `Protein per calorie · ${ppk.toFixed(1)} g/100 kcal`, 'Lean-mass gains need protein-dense calories; ≥10 g per 100 kcal earns full marks.');
      put(m, Math.min(30, pps * 1.2), `Protein per serving · ${pps.toFixed(0)} g (${srvTxt})`, 'About 20–40 g of protein per meal maximizes muscle protein synthesis (ISSN 2017; Schoenfeld 2018).');
      let animalShare = product._whole ? (ANIMAL.test(norm(product.product_name)) ? 100 : 0) : shareOf(ANIMAL);
      if (!product._whole && !C.items.length && ANIMAL.test(C.txt)) animalShare = 20;
      if (prot >= 5 || pps >= 8) {
        if (animalShare >= 15) put(m, 15, 'Complete, leucine-rich protein', 'Eggs, dairy, meat, fish and whey supply all essential amino acids and the most leucine per gram.');
        else if (animalShare >= 4) put(m, 7, 'Some complete protein', 'Contains dairy / egg / meat protein, which is rich in leucine.');
        else if ((product._whole && SOY_COMPLETE.test(nm)) || shareOf(SOY_COMPLETE) >= 15) put(m, 8, 'Complete plant protein', 'Soy and quinoa contain all essential amino acids.');
        else if ((product._whole && PLANT_PROT.test(nm)) || shareOf(PLANT_PROT) >= 15) put(m, 3, 'Plant protein', 'Lower in leucine; pair sources or eat a bit more of it.');
      }
      if (nova <= 2) put(m, 5, 'Whole or minimally processed', 'Protein from whole foods comes with fewer additives.');
      if (addG > 8) put(m, -Math.min(25, (addG - 5) * (C.beverage ? 2.5 : 0.9)), `Added sugar · ~${addG.toFixed(0)} g/100 ${C.beverage ? 'ml' : 'g'}`, 'Sugar adds calories without helping recovery.');
      if (ppk < 3 && addG > 10) put(m, -10, 'Low protein + high sugar', 'Mostly empty calories for a muscle goal.');
      if (nova === 4) put(m, -6, 'Ultra-processed', 'Protein bars and shakes can still work; whole sources are more reliable.');
      if (anyIng(NITRITE) || /processed-meats|sausages|hams|bacons|salamis|hot-dogs/.test(C.tags)) put(m, -8, 'Processed meat', 'High protein, but processed meat carries cancer-risk flags.');
      if (anyIng(ALCOHOL)) put(m, -15, 'Alcohol', 'Alcohol blunts muscle protein synthesis.');
      goals.muscle = finish(m, ['Great', 'Good', 'Okay', 'Low', 'Poor']);
      // Lose weight
      const w = mk(), zeroCal = C.beverage && kcal <= 4;
      if (zeroCal) put(w, 45, 'Zero-calorie drink', 'No calories means no energy-density cost.');
      else if (C.beverage) put(w, Math.max(0, 40 * (1 - kcal / 50)), `Calories · ${kcal.toFixed(0)} kcal/100 ml`, 'Liquid calories are less filling than food calories.');
      else put(w, 40 * Math.max(0, Math.min(1, (450 - kcal) / 400)), `Calorie density · ${kcal.toFixed(0)} kcal/100 g`, 'Lower energy density (more water + fiber per calorie) is linked to easier weight control (Rolls; Ello-Martin 2007).');
      if (kcal >= 5) {
        put(w, Math.min(25, ppk * 2.5), `Protein per calorie · ${ppk.toFixed(1)} g/100 kcal`, 'Protein is the most satiating macronutrient (Weigle 2005).');
        put(w, Math.min(20, fpk * 5), `Fiber per calorie · ${fpk.toFixed(1)} g/100 kcal`, 'Fiber slows eating and adds fullness; ≥4 g per 100 kcal earns full marks.');
      }
      if (nova <= 2) put(w, 10, 'Whole or minimally processed', 'Minimally processed diets lowered intake by ~500 kcal/day in the NIH ultra-processed food trial (Hall 2019).');
      if (zeroCal && nova <= 3 && !sweetener) put(w, 15, 'Hydration with no calories', 'Water and unsweetened drinks replace liquid calories.');
      if (addG > 3) put(w, -Math.min(C.beverage ? 15 : 25, addG * (C.beverage ? 1.5 : 1)), `Added sugar · ~${addG.toFixed(0)} g/100 ${C.beverage ? 'ml' : 'g'}`, 'Added sugar is calories with little fullness.');
      if (C.beverage && kcal >= 10) put(w, -Math.min(25, kcal * 0.5), 'Liquid calories', 'Sugary drinks are consistently linked to weight gain.');
      if (nova === 4) put(w, -10, 'Ultra-processed', 'Ultra-processed foods drove ~500 kcal/day more eating in a controlled NIH trial.');
      if (sweetener) put(w, -3, 'Artificial sweetener', 'No calories, but WHO (2023) does not recommend them for weight control.');
      goals.weight = finish(w, ['Great', 'Good', 'Okay', 'Dense', 'Very dense'], true);
    }

    reasons.sort((a, b) => Math.abs(b.pts) - Math.abs(a.pts));
    const band = total >= 80 ? { name: 'Thrive', color: '#30d158' } : total >= 60 ? { name: 'Good', color: '#a3d930' } : total >= 40 ? { name: 'Okay', color: '#ffd60a' } : total >= 20 ? { name: 'Limit', color: '#ff9f0a' } : { name: 'Avoid', color: '#ff453a' };
    return {
      score: total, band, base, nova, novaLabel, novaGuessed, reasons,
      up: reasons.filter(r => r.pts > 0).slice(0, 3), down: reasons.filter(r => r.pts < 0).slice(0, 3), pregnancy: preg, pregLens, goals,
    };
  }
  const CHIPS = [[/sugary drink|added sugar/i, 'Added sugar'], [/ultra-processed/i, 'Ultra-processed'], [/^processed|culinary/i, 'Processed'], [/high-fructose/i, 'Corn syrup'], [/sweetener/i, 'Sweetener'],
    [/hydrogenated/i, 'Trans fat'], [/seed oil/i, 'Seed oil'], [/palm/i, 'Palm oil'], [/saturated/i, 'Sat. fat'], [/emulsifier/i, 'Emulsifiers'], [/colou?r/i, 'Coloring'], [/preserv/i, 'Preservatives'],
    [/processed meat/i, 'Processed meat'], [/alcohol/i, 'Alcohol'], [/flavors/i, 'Flavorings'], [/sodium/i, 'Salty'], [/fiber/i, 'Fiber'], [/protein/i, 'Protein'], [/staple|longevity foods/i, 'Longevity food'],
    [/sometimes/i, 'Sometimes food'], [/organic/i, 'Organic'], [/clean/i, 'Clean label'], [/polyphenol/i, 'Polyphenols']];
  function chipOf(l) { for (const [re, c] of CHIPS) if (re.test(l)) return c; return l.split('·')[0].trim(); }
  const api = { score };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.XRayScore = api;
})(typeof self !== 'undefined' ? self : this);

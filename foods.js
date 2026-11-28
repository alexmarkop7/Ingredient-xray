/* Built-in whole foods (approximate USDA FoodData Central values per 100 g, raw unless noted). */
(function (root) {
  'use strict';
  // id, name, emoji, water, protein, fat, sat, carbs(total), fiber, sugars, salt, flags
  const RAW = [
    ['broccoli', 'Broccoli', '🥦', 89.3, 2.8, 0.4, 0.04, 6.6, 2.6, 1.7, 0.08, 'staple veg', 'cruciferous'],
    ['spinach', 'Spinach', '🥬', 91.4, 2.9, 0.4, 0.06, 3.6, 2.2, 0.4, 0.2, 'staple veg', 'leafy green'],
    ['kale', 'Kale', '🥬', 89.6, 2.9, 1.5, 0.18, 4.4, 4.1, 1.0, 0.1, 'staple veg', 'leafy green, cruciferous'],
    ['cauliflower', 'Cauliflower', '🥦', 92.1, 1.9, 0.3, 0.13, 5.0, 2.0, 1.9, 0.08, 'staple veg', 'cruciferous'],
    ['brussels', 'Brussels sprouts', '🥬', 86.0, 3.4, 0.3, 0.06, 9.0, 3.8, 2.2, 0.06, 'staple veg', 'cruciferous'],
    ['blueberries', 'Blueberries', '🫐', 84.2, 0.7, 0.3, 0.03, 14.5, 2.4, 10.0, 0, 'staple fruit', 'berry'],
    ['raspberries', 'Raspberries', '🍓', 85.8, 1.2, 0.7, 0.02, 11.9, 6.5, 4.4, 0, 'staple fruit', 'berry'],
    ['strawberries', 'Strawberries', '🍓', 91.0, 0.7, 0.3, 0.02, 7.7, 2.0, 4.9, 0, 'staple fruit', 'berry'],
    ['avocado', 'Avocado', '🥑', 73.2, 2.0, 14.7, 2.1, 8.5, 6.7, 0.7, 0.02, 'staple fat', 'healthy fat'],
    ['evoo', 'Extra-virgin olive oil', '🫒', 0, 0, 100, 13.8, 0, 0, 0, 0, 'staple oil', 'polyphenols'],
    ['almonds', 'Almonds (plain)', '🌰', 4.4, 21.2, 49.9, 3.8, 21.6, 12.5, 4.4, 0, 'staple nut', 'nut'],
    ['walnuts', 'Walnuts (plain)', '🌰', 4.1, 15.2, 65.2, 6.1, 13.7, 6.7, 2.6, 0, 'staple nut', 'nut, omega-3'],
    ['chia', 'Chia seeds', '🌱', 5.8, 16.5, 30.7, 3.3, 42.1, 34.4, 0, 0.04, 'staple seed', 'seed, omega-3'],
    ['lentils', 'Lentils (cooked)', '🫘', 69.6, 9.0, 0.4, 0.05, 20.1, 7.9, 1.8, 0.01, 'staple legume', 'legume'],
    ['chickpeas', 'Chickpeas (cooked)', '🫘', 60.2, 8.9, 2.6, 0.27, 27.4, 7.6, 4.8, 0.02, 'staple legume', 'legume'],
    ['blackbeans', 'Black beans (cooked)', '🫘', 65.7, 8.9, 0.5, 0.12, 23.7, 8.7, 0.3, 0, 'staple legume', 'legume'],
    ['salmon', 'Wild salmon', '🐟', 68.5, 19.8, 6.3, 1.0, 0, 0, 0, 0.11, 'staple fish', 'fatty fish, omega-3'],
    ['sardines', 'Sardines', '🐟', 59.6, 24.6, 11.5, 1.5, 0, 0, 0, 0.77, 'staple fish', 'fatty fish, omega-3'],
    ['eggs', 'Eggs', '🥚', 76.2, 12.6, 9.5, 3.1, 0.7, 0, 0.4, 0.36, 'staple egg', 'protein'],
    ['yogurt', 'Greek yogurt (plain)', '🥛', 81.3, 10.2, 0.4, 0.12, 3.6, 0, 3.2, 0.09, 'staple ferment', 'fermented'],
    ['kimchi', 'Kimchi', '🥬', 91.0, 1.1, 0.5, 0.07, 2.4, 1.6, 1.1, 1.2, 'staple ferment', 'fermented'],
    ['sweetpotato', 'Sweet potato (baked)', '🍠', 75.8, 2.0, 0.2, 0.05, 20.7, 3.3, 6.5, 0.09, 'staple veg', 'root veg'],
    ['mushrooms', 'Mushrooms', '🍄', 92.5, 3.1, 0.3, 0.05, 3.3, 1.0, 2.0, 0.01, 'staple veg', 'mushroom'],
    ['tomato', 'Tomatoes', '🍅', 94.5, 0.9, 0.2, 0.03, 3.9, 1.2, 2.6, 0.01, 'staple veg', 'lycopene'],
    ['garlic', 'Garlic', '🧄', 58.6, 6.4, 0.5, 0.09, 33.1, 2.1, 1.0, 0.04, 'staple veg', 'allium'],
    ['oats', 'Rolled oats', '🌾', 10.8, 13.2, 6.5, 1.1, 67.7, 10.1, 1.0, 0.01, 'staple grain', 'whole grain'],
    ['quinoa', 'Quinoa (cooked)', '🌾', 71.6, 4.4, 1.9, 0.23, 21.3, 2.8, 0.9, 0.02, 'staple grain', 'whole grain'],
    ['apple', 'Apple', '🍎', 85.6, 0.3, 0.2, 0.03, 13.8, 2.4, 10.4, 0, 'whole fruit', ''],
    ['banana', 'Banana', '🍌', 74.9, 1.1, 0.3, 0.11, 22.8, 2.6, 12.2, 0, 'whole fruit', ''],
    ['darkchoc', 'Cocoa powder (unsweetened)', '🍫', 3.0, 19.6, 13.7, 8.1, 57.9, 37.0, 1.8, 0.05, 'staple cocoa', 'flavanols'],
    ['tuna', 'Albacore tuna', '🐟', 69.3, 23.6, 5.0, 1.3, 0, 0, 0, 0.1, 'staple fish', 'fish'],
    ['swordfish', 'Swordfish', '🐟', 75.6, 19.7, 4.0, 1.1, 0, 0, 0, 0.23, 'whole fish', 'fish'],
    ['rice', 'White rice (cooked)', '🍚', 68.4, 2.7, 0.3, 0.08, 28.2, 0.4, 0.1, 0, 'limit grain', 'refined grain'],
    ['chicken', 'Chicken breast', '🍗', 74.9, 22.5, 2.6, 0.6, 0, 0, 0, 0.13, 'whole meat', 'lean poultry'],
    ['beef', 'Beef steak', '🥩', 64.0, 20.0, 15.0, 6.0, 0, 0, 0, 0.15, 'limit meat', 'red meat'],
  ];
  const SERV = { yogurt: 170, salmon: 140, eggs: 100, chicken: 120, almonds: 28, oats: 40, blueberries: 150, beef: 115, swordfish: 140, sardines: 90, tuna: 100, lentils: 150, chickpeas: 150, blackbeans: 150, quinoa: 150, rice: 150, chia: 28, walnuts: 28, evoo: 14, avocado: 100, kimchi: 60, tofu: 100 };
  const COLORS = { water: 'rgba(140,200,255,0.40)', protein: '#e9a98b', fat: '#e8c547', fiber: '#6fae4a', sugars: '#f6e7b0', starch: '#d9c79a', minerals: '#a8a8b3' };
  const FOODS = RAW.map(r => {
    const [id, name, emoji, water, protein, fat, sat, carbs, fiber, sugars, salt, flags, tag] = r;
    const kcal = Math.round(protein * 4 + fat * 9 + (carbs - fiber) * 4 + fiber * 2);
    return {
      id, name, emoji, tag, water, serving: SERV[id] || 100, staple: /staple/.test(flags), fruit: /whole fruit/.test(flags), limit: /limit/.test(flags),
      nutriments: { 'energy-kcal_100g': kcal, fat_100g: fat, 'saturated-fat_100g': sat, carbohydrates_100g: carbs, sugars_100g: sugars, 'added-sugars_100g': 0, fiber_100g: fiber, proteins_100g: protein, salt_100g: salt, sodium_100g: salt / 2.5, 'trans-fat_100g': 0 },
    };
  });
  function toProduct(f) {
    return {
      code: 'food:' + f.id, product_name: f.name, ingredients_text: f.name, nutriments: f.nutriments, nova_group: 1,
      categories_tags: ['en:whole-foods'], _whole: true, _staple: f.staple, _fruit: f.fruit, _limit: f.limit, _emoji: f.emoji, _food: f, _serving: f.serving,
    };
  }
  // composition "layers" for the bottle: water / carbs / fiber / protein / fat / minerals
  function composition(f) {
    const n = f.nutriments, starch = Math.max(0, n.carbohydrates_100g - n.fiber_100g - n.sugars_100g);
    let parts = [
      { name: 'Water', est: f.water, color: COLORS.water, tex: 'bubbles' },
      { name: f.id === 'evoo' ? 'Olive fat & polyphenols' : /fish|egg|meat|protein/.test(f.tag) || f.limit && f.id === 'beef' ? 'Fat' : 'Healthy fats', est: n.fat_100g, color: COLORS.fat, tex: 'oil' },
      { name: 'Protein', est: n.proteins_100g, color: COLORS.protein, tex: 'mixed' },
      { name: 'Fiber', est: n.fiber_100g, color: COLORS.fiber, tex: 'grain' },
      { name: 'Natural sugars', est: n.sugars_100g, color: COLORS.sugars, tex: 'syrup' },
      { name: 'Starch & other carbs', est: starch, color: COLORS.starch, tex: 'powder' },
    ];
    const known = parts.reduce((a, p) => a + p.est, 0);
    parts.push({ name: 'Vitamins, minerals & more', est: Math.max(0, 100 - known), color: COLORS.minerals, tex: 'powder' });
    parts = parts.filter(p => p.est >= 0.05).sort((a, b) => b.est - a.est);
    // keep ≤5 layers; fold small ones into the minerals/other layer
    const shown = parts.filter(p => p.est >= 1.5).slice(0, 5);
    const rest = parts.filter(p => !shown.includes(p));
    if (rest.length) { const est = rest.reduce((a, p) => a + p.est, 0); shown.push({ name: rest.length === 1 ? rest[0].name : rest.map(p => p.name.split(/[ ,&]/)[0]).slice(0, 3).join(', ').replace(/^(.*)$/, '$1 & more'), est, color: COLORS.minerals, tex: 'powder', isRest: rest.length > 1 }); }
    const floors = shown.map(g => Math.floor(g.est)); let left = 100 - floors.reduce((a, v) => a + v, 0);
    shown.map((g, i) => [g.est - floors[i], i]).sort((x, y) => y[0] - x[0]).forEach(([, i]) => { if (left > 0) { floors[i]++; left--; } });
    shown.forEach((g, i) => { g.label = floors[i] < 1 ? '<1%' : floors[i] + '%'; g.int = floors[i]; g.lo = g.hi = g.est; g.fixed = false; });
    return { ok: true, items: [{ name: f.name, est: 100, text: f.name, id: '', known: true }], groups: shown, confidence: 'High', warnings: [], hasNutrition: true, whole: true };
  }
  function search(q) {
    q = (q || '').toLowerCase().trim(); if (!q) return FOODS;
    return FOODS.filter(f => (f.name + ' ' + f.tag + ' ' + f.id).toLowerCase().includes(q));
  }
  const api = { FOODS, toProduct, composition, search };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.XRayFoods = api;
})(typeof self !== 'undefined' ? self : this);

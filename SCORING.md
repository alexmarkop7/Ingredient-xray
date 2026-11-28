# Longevity Score: rubric and sources

The **Longevity Score** (0–100) is a transparent **estimate** built from public label data (Open Food Facts, a label photo you review, or built-in USDA averages for whole foods). It is inspired by longevity and nutrition research. It is **not medical advice**, and it is **not affiliated with or endorsed by Bryan Johnson**, Blueprint, or anyone cited below. Code: [`score.js`](score.js).

## How the score is built
Every food starts at **72**, the value for a plain whole food. Each adjustment below appears in the app as a reason with its points.

| Factor | Points | Why |
|---|---|---|
| Processing (NOVA) | ultra-processed −37 · processed −22 · culinary ingredient −17 (estimated from ingredients when NOVA is missing) | UPF exposure is associated with higher all-cause mortality (RR≈1.21) and CVD mortality (BMJ 2024) |
| Added sugar | foods −1.1/g per 100 g (max −42) · drinks −4.5/g per 100 ml (max −48) | AHA ≤25 g/day for women. WHO: free sugars <10% of energy. SSBs are linked to mortality. On the Don't Die "avoid" list |
| High-fructose corn syrup | −5 | Don't Die "avoid" list |
| Artificial sweeteners | −15 | WHO 2023 advises against non-sugar sweeteners. Artificially sweetened beverages are linked to mortality in meta-analyses. Avoided in Blueprint |
| Hydrogenated oil / trans fat | −20 | FDA removed PHOs from GRAS. WHO: trans fat <1% of energy |
| Processed meat / nitrites | −20 | IARC Group 1 |
| Alcohol | −40 | Avoided in longevity protocols. ACOG: no safe amount in pregnancy |
| Emulsifiers | up to −10 (CMC, P80 and carrageenan weighted highest) | Human feeding trials show microbiome and barrier effects |
| Artificial or caramel colors | −4 · preservatives −3 · added flavors −2 | Markers of industrial formulation |
| Refined seed oils | −5 / −8 | Don't Die "avoid" list. Mainstream bodies (AHA) are favorable, so the weight is kept small |
| Palm oil | −5 · mostly-saturated fat −0.6/g (max −10) | WHO: saturated fat <10% of energy |
| Sodium | over 500 mg/100 g: −4 to −12 | AHA ideal ≤1,500 mg/day |
| Fiber | +1.4/g per 100 g (max +12) | Whole-food fiber is linked to lower mortality |
| Protein (NOVA ≤3) | +0.4/g per 100 g (max +8) | Attia and others: protein adequacy is central |
| Longevity staples | up to +18 by share | Don't Die "focus" foods: berries, crucifers, leafy greens, legumes, nuts and seeds, EVOO, avocado, fatty fish, eggs, fermented foods, cocoa |
| "Sometimes" foods | −10 | Don't Die "limit" foods: red meat, refined grains, dairy fat |
| Organic | +2 | ACOG suggests organic when possible |

Raw totals below 15 are softened with 15·e^((raw−15)/30) so very poor foods stay in Avoid but remain distinguishable. Then it is clamped to 1–100. Bands: 80+ Thrive, 60–79 Good, 40–59 Okay, 20–39 Limit, under 20 Avoid.

**Calibration checks:**
- Broccoli 94, blueberries 93, EVOO 94, salmon 98, almonds 100.
- Sweet Baby Ray's 4, Coca-Cola 5, Nutella 7.
- Diet Coke 13.

## Pregnancy-minded flags (general information, no effect on score)
Flags cover:
- caffeine (ACOG: under 200 mg/day)
- alcohol (avoid)
- high-mercury fish (shark, swordfish, king mackerel, marlin, orange roughy, tilefish, bigeye tuna)
- albacore (6 oz/week)
- raw or unpasteurized foods (listeria)
- deli meats and hot dogs (heat until steaming)
- artificial sweeteners (ask your provider)
- sugar-sweetened drinks (linked to lower fecundability)
- trans fat (linked to ovulatory infertility)
- folate sources and low-mercury omega-3 fish (positive)

## Personal alerts
Allergies, sensitivities and goals are stored only in the browser (localStorage). Alerts compare them with:
- the ingredient text
- OFF `allergens_tags` and `traces_tags`
- custom words you add

This is a general aid. Always check the label.

## Sources
1. Bryan Johnson, Blueprint protocol and Don't Die food guide: https://protocol.bryanjohnson.com/
2. Lane MM et al. Ultra-processed food exposure and adverse health outcomes: umbrella review. BMJ 2024;384:e077310. https://www.bmj.com/content/384/bmj-2023-077310
3. WHO Healthy diet fact sheet: https://www.who.int/news-room/fact-sheets/detail/healthy-diet
4. WHO guideline on use of non-sugar sweeteners (2023): https://www.who.int/publications/i/item/9789240073616
5. AHA, added sugars: https://www.heart.org/en/healthy-living/healthy-eating/eat-smart/sugar/how-much-sugar-is-too-much
6. IARC Monographs evaluate consumption of red meat and processed meat (2015): https://www.iarc.who.int/wp-content/uploads/2018/07/pr240_E.pdf
7. FDA, trans fat / partially hydrogenated oils: https://www.fda.gov/food/food-additives-petitions/trans-fat
8. Chassaing B et al. Randomized controlled-feeding study of dietary emulsifier carboxymethylcellulose. Gastroenterology 2022. https://doi.org/10.1053/j.gastro.2021.11.006
9. ACOG, Nutrition During Pregnancy FAQ (acog.org/womens-health/faqs/nutrition-during-pregnancy), plus Ask ACOG on caffeine (https://www.acog.org/womens-health/experts-and-stories/ask-acog/how-much-coffee-can-i-drink-while-pregnant) and raw fish (https://www.acog.org/womens-health/experts-and-stories/ask-acog/can-i-eat-sushi-while-im-pregnant). FDA/EPA advice about eating fish: https://www.fda.gov/food/consumers/advice-about-eating-fish
10. Chavarro JE et al. Diet and lifestyle in the prevention of ovulatory disorder infertility. Obstet Gynecol 2007. https://doi.org/10.1097/01.AOG.0000287293.25465.e1 and Chavarro JE et al. Dietary fatty acid intakes and the risk of ovulatory infertility. Am J Clin Nutr 2007;85:231–7. https://doi.org/10.1093/ajcn/85.1.231
11. Hatch EE et al. Intake of sugar-sweetened beverages and fecundability in a North American preconception cohort. Epidemiology 2018. https://pmc.ncbi.nlm.nih.gov/articles/PMC5882510/
12. USDA FoodData Central (whole-food values): https://fdc.nal.usda.gov/
13. Open Food Facts (product data, ODbL): https://world.openfoodfacts.org/

## Photoreal hero library (v5, extended in v6)

22 popular products have a pre-made photoreal "X-ray" image in `lib/` (WebP, ~40–75 KB each), keyed by barcode in `lib/lib.json`. Each one shows the real package on the left and a clear replica of the same package filled with the actual ingredient matter, under studio light. We generated the images with an image model, with no text in the image. Then we corrected each layer's height in post so it matches our estimator's share by weight. The app overlays the percentages and names, so labels are always crisp and never generated. A scan or search that hits one of these barcodes shows the photo. Every other product falls back to the procedural v4 renderer. The layers are an illustration of *our estimate*, not a measurement, and not medical advice.

Library (v6 adds six whole foods keyed as `food:<id>`: Greek yogurt, wild salmon, eggs, blueberries, rolled oats, almonds, so 28 posters in total): Sweet Baby Ray's BBQ, Pringles Original, Nutella, Coca-Cola, Hidden Valley Ranch, Coffee mate French Vanilla, Hellmann's Mayo, Kraft Mac & Cheese, Cheerios, Skippy Natural, Jif Natural, Smucker's Strawberry, Heinz Ketchup, Gatorade Lemon-Lime, Red Bull, Monster, Diet Coke, Doritos Nacho Cheese, Lay's Classic, Oreo, Cheez-It, Ritz.

**Live on-demand version (not built).** The live version would be a small server endpoint, `/xray/<barcode>.webp`. On a cache miss it would:

1. fetch the Open Food Facts front photo,
2. run the estimator,
3. call a hosted image-generation API with the photo as a reference and a layer prompt ordered by weight,
4. apply the same height-correction warp, then
5. store the WebP in a CDN bucket keyed by barcode.

Each image costs about $0.04–0.08 to generate, once per barcode. After that it is served from cache for free, so the cost scales with distinct products, not scans. A moderation and quality check (layer order, no garbled text) should gate what gets cached. This repo ships with no backend and no API key. Everything is static.


## Goals (v6)

The big 0–100 number is always the **Longevity score** described above. At onboarding (and any time in Profile → Goal) the user picks a goal: **Longevity** (default; no second score), **Build muscle**, **Lose weight** or **Pregnancy**. For Build muscle and Lose weight the result shows a smaller second ring under the big one, with its own reasons. Pregnancy is a lens, not a second number. Goal scores use only data we already have (Open Food Facts nutriments, estimated ingredient shares, NOVA). All values are per 100 g (or 100 ml); "per serving" uses the label serving size when OFF has one, else 240 ml for drinks and 100 g for food, or a typical serving for the whole-food library.

### Build muscle (0–100, clamped to 1–100)
| Component | Points |
|---|---|
| Protein per calorie: g protein per 100 kcal × 4.5 | up to +45 (10 g/100 kcal = full) |
| Protein per serving: g × 1.2 | up to +30 (about 25 g = full) |
| Complete, leucine-rich protein (animal or whey share ≥ 15%) | +15 (some dairy/egg/meat +7; soy/quinoa +8; other plant protein +3) |
| Whole or minimally processed (NOVA 1–2) | +5 |
| Added sugar above 8 g/100 g | up to −25 |
| Low protein (<3 g/100 kcal) combined with added sugar > 10 g | −10 |
| Ultra-processed (NOVA 4) | −6 |
| Processed meat / nitrites | −8 |
| Alcohol | −15 |

Result: Greek yogurt, chicken, eggs and salmon land at 83–95. Chips, soda and cookies hit the floor (1). The protein bar scores 75 and whey 83 despite NOVA 4. Sources: ISSN position stand 2017 and Schoenfeld & Aragon 2018 (20–40 g per meal), leucine threshold literature.

### Lose weight (0–100, soft floor)
| Component | Points |
|---|---|
| Calorie density, food: 40 × (450 − kcal)/400, clamped | 0 to +40 |
| Drinks: zero-calorie bonus +45, otherwise 40 × (1 − kcal/50) | 0 to +45 |
| Protein per 100 kcal × 2.5 | up to +25 |
| Fiber per 100 kcal × 5 | up to +20 |
| Whole or minimally processed | +10 |
| Unsweetened zero-calorie drink | +15 |
| Added sugar | up to −25 food, −15 drinks |
| Liquid calories (kcal ≥ 10 per 100 ml) | up to −25 |
| Ultra-processed | −10 |
| Artificial sweetener | −3 |

Below 15 the raw sum is softly compressed (never hard-zero), so granola and chips read as "very dense" rather than a flat 1. Sources: Rolls (energy density), Hall 2019 (NIH ultra-processed trial), Weigle 2005 (protein satiety), WHO 2023 (non-sugar sweeteners).

### Pregnancy lens (no second number)
A traffic light (Looks OK / Check / Avoid) with named flags, plus credits shown as "+" chips.
- **Avoid (red):** alcohol; high-mercury fish (shark, swordfish, king mackerel, marlin, orange roughy, tilefish, bigeye tuna); raw or unpasteurized foods; raw sprouts; trans fat (partially hydrogenated oils).
- **Check (amber):** soft cheese unless pasteurized; deli and hot-dog type meat (heat until steaming); liver, pâté or other high-vitamin-A foods; caffeine (ACOG limit 200 mg/day; energy drinks flagged as high caffeine; coffee/tea/cocoa as "some caffeine"); albacore (6 oz/week); artificial sweeteners; sugar-sweetened drinks and high added sugar.
- **Credits:** folate (leafy greens, lentils and beans, fortified grains), iron, choline (eggs, meat, fish, dairy) and DHA (salmon, sardines, trout, other low-mercury oily fish).

This is general information, an estimate, and not medical advice. Talk to your provider.

### Plain and flavored water (v6 fix)
Open Food Facts marks "natural flavors" as NOVA 4. For a zero-calorie, zero-sugar drink whose ingredients are only water, carbonation, minerals and (optionally) natural flavor, we treat plain mineral water as NOVA 1 and flavored seltzer as NOVA 3. Anything with a sweetener, sugar, color or other additive keeps NOVA 4. So Perrier scores 50 and plain mineral water 76, instead of 33.

## Similar products and healthier swaps (v6)

Every result screen has two cards.
1. **Similar products**: same-category items, each with a score badge, tap to open.
2. **Healthier swaps**: same-category items scoring meaningfully higher. The bar is +10 on Longevity, or +8 on the selected goal's score, and the candidate must not be more than 3 points worse on Longevity (14 for Build muscle or Lose weight, so a high-protein chip can still be offered). Sorted by score, one per brand, with a short reason computed from the data: "no seed oils", "−12 g sugar", "+11 g protein/100 g", "−35 kcal/100 g", "no emulsifiers", "less processed".

All candidates are real Open Food Facts products. Each is fetched and scored by the same estimator and rubric as a scan, so the badge matches what opening it shows. We never invent a product.
- **Packaged library items (22):** the lists are curated at build time (`lib/swaps.json`): brand and keyword searches on OFF, every hit fetched and scored, then junk dropped by hand (seasonal flavors, wrong category, missing nutrition). A few categories have no real better option (barbecue sauce, ranch): the app shows only what actually clears the bar, or nothing.
- **Whole foods:** swaps come from our own whole-food list (e.g. blueberries vs. a pastry).
- **Everything else:** a live Open Food Facts category search (search-a-licious, `compared_to_category`, US products first, with a broad-parent fallback when the category is small). It fails quietly if the network is down. OFF's category tags are crowd-sourced and can be wrong, so live results are noisier than the curated lists.

## Home carousel (v6)

The home screen swipes through the library: the popular packaged foods (Pringles first), mixed with healthier whole foods (Greek yogurt, wild salmon, eggs, blueberries, oats, almonds). Each card shows its Longevity score badge, and tapping opens the full result. Scores are the same estimator output as the result screen.

Longevity scores are estimates from public data. They are not medical advice and not an endorsement by or affiliation with any person or protocol.

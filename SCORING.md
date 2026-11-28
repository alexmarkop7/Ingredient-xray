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

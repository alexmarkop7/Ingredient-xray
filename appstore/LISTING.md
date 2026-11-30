# X-Ray Eats — App Store listing draft

Everything below is copy-paste ready for App Store Connect. Items in **[brackets]** need Alex's confirmation.

## App information

| Field | Value |
|---|---|
| **Name** (max 30) | X-Ray Eats |
| **Subtitle** (max 30) | Scan food. See what's inside. *(29)* |
| **Bundle ID** | `com.xrayeats.app` — **placeholder**. Pick the final one in Xcode/Apple Developer; it cannot be changed after the first upload. |
| **SKU** | `xrayeats-ios-1` (any private string) |
| **Primary category** | Food & Drink |
| **Secondary category** | Lifestyle *(Health & Fitness would work too, but any app listed under Health & Fitness or Medical must answer Apple's "regulated medical device" declaration and gets more review scrutiny; Food & Drink avoids that.)* |
| **Price** | Free |
| **Copyright** | `2026 [Alex Markopoulos / company name]` |
| **Content rights** | Yes, the app uses third-party content (Open Food Facts data under ODbL, attribution in-app). |
| **Support URL** | https://alexmarkop7.github.io/Ingredient-xray/support.html |
| **Privacy Policy URL** | https://alexmarkop7.github.io/Ingredient-xray/privacy.html |
| **Marketing URL** (optional) | https://alexmarkop7.github.io/Ingredient-xray/ |
| **Version** | 1.0 |

> Before submitting: replace the placeholder contact email and publisher name in `privacy.html` and `support.html` (highlighted in yellow on the pages) and delete the yellow "Draft for the owner" box on each.

## Promotional text (max 170, can be changed any time without review)

```
Scan any food barcode and see a see-through X-ray of what's inside, with two 0-100 scores and plain-English reasons. No account. No ads. Works offline for 80+ products.
```

## Keywords (max 100 chars, comma-separated, no spaces after commas)

```
barcode,ingredients,additives,ultra processed,allergy,nutrition,sugar,protein,macros,groceries,label
```
*(Brand names such as Pringles are deliberately left out: Apple rejects metadata that uses other companies' trademarks.)*

## Description (max 4000)

```
Ever wonder what's actually inside the food you buy? X-Ray Eats shows you.

Scan any barcode and get a see-through "X-ray" of the product: a clear replica filled with its ingredients, sized by how much of each is in there. Then get two simple 0-100 scores and a plain-English reason for each.

WHAT YOU GET
• Share by weight. See how much of a product is sugar, oil, flour or the ingredient on the front of the box.
• Longevity score. A 0-100 score that rewards whole foods, fiber and protein, and marks down ultra-processing, added sugar, trans fat, additives and salt.
• Macros score. A second 0-100 for the nutrition profile of one serving, so a protein bar can win on Macros and still lose on Longevity.
• Yes/no checklist. What's in it, at a glance: added sugar, seed oils, artificial sweeteners, emulsifiers, colors and more.
• Allergy and sensitivity flags. Tell the app what to watch for and it flags it in the ingredient list. (Always read the package too.)
• Better swaps. Find similar products with cleaner ingredient lists.
• Ingredient glossary. Tap any ingredient, on the X-ray or in the list, for a plain-English note: what it is, why it's used, and anything worth knowing. 180+ common ingredients and additives, all offline.
• History, favorites and "My pantry". Everything you scan is saved on your phone, newest first. Tap the heart to favorite a product, or add it to your pantry. Swipe to remove.
• Dark mode. Follows your iPhone's setting, or pick Light or Dark in About.
• Find it at. One tap searches for the product at Target, Walmart, Amazon, Instacart or Kroger.
• Photo reader. No barcode handy? Choose a photo of the barcode, or of the ingredient list, and X-Ray Eats reads it on your phone.
• Your goals, combined. Pick any mix of Longevity, Build muscle, Lose weight and Pregnancy. Scores, flags, swaps and highlights follow all of them.
• Works offline for the built-in library of 80+ popular grocery products from stores like Whole Foods, Trader Joe's, Target and Costco.

PRIVATE BY DESIGN
No account. No ads. No tracking. Your allergies, goals, history, favorites and pantry stay on your device. Barcode lookups send only the barcode number to Open Food Facts, the open food database.

HOW IT WORKS
Product data comes from Open Food Facts, a free database built by volunteers, so entries can occasionally be incomplete or out of date. Scores are estimates based on published nutrition and food-processing research. Full method inside the app.

X-Ray Eats is for information only. It is not medical advice and doesn't diagnose, treat or prevent any condition. Always read the product label, and talk to a doctor or dietitian about allergies, pregnancy or health conditions.

Food data © Open Food Facts contributors, available under the ODbL.
```

## What's New (version 1.0)

```
First release. Scan a barcode, see what's really inside.
```

## App Review notes (paste into "Notes" in the Review Information section)

```
X-Ray Eats scans food barcodes (native ML Kit scanner) and shows what's inside a product: an ingredient "X-ray" by weight, a Longevity score, a Macros score, allergy flags and cleaner swaps. No sign-in is needed, so there is no demo account.

To test without a barcode: on the Home screen tap any product in the carousel or "All X-rays" (these work offline), or use the search bar (try "Pringles"). Scan > Choose photo reads a barcode from any photo in the library. For a real scan, point the camera at any packaged food in the US/EU.

The app contains a bundled library of 80+ products plus live lookups against the free Open Food Facts database (attribution and ODbL license shown in the About screen). All allergy/preference data, history, favorites and pantry stay on device (localStorage). Tapping an ingredient opens a bundled plain-English note (offline). The "Find it at" buttons only open a public search page at Target, Walmart, Amazon, Instacart or Kroger in Safari; there are no affiliate codes and no purchases happen in the app. The app is informational only; the disclaimer is shown in onboarding, on every result and in About.
```

## Age rating questionnaire (Apple's 2026 questionnaire) — recommended answers

| Question | Answer |
|---|---|
| Parental controls | No |
| Age assurance | No |
| Unrestricted web access | **No** (links open in Safari; there is no in-app browser) |
| User-generated content | No |
| Messaging and chat | No |
| Advertising | No |
| Social media | No |
| Profanity or crude humor | None |
| Horror/fear themes | None |
| Alcohol, tobacco or drug use/references | None |
| Mature/suggestive themes, sexual content, nudity | None |
| Cartoon/fantasy violence, realistic violence, guns/weapons | None |
| Simulated gambling, contests, loot boxes, gambling | None / No |
| **Medical or treatment information** | **None** (no diagnoses, medication or treatment guidance) |
| **Health or wellness topics** | **Yes** (nutrition/diet-style scores count as "self-care or lifestyle recommendations") |

Expected result: **9+** (the "Health or wellness topics = Yes" answer is the only thing that raises it above 4+). Answer honestly; Apple calculates the rating. If you would rather be 4+, you could answer No to wellness, but the scores are arguably dietary recommendations, so Yes is the safer, accurate answer.

## App Privacy ("nutrition label") answers

Where: App Store Connect > App Privacy. The app has **no accounts, no ads, no third-party SDKs for analytics or advertising, no tracking**, and the iOS build sends no analytics (the anonymous counters are web-only).

**Do you or your third-party partners collect data from this app?** Recommended answer: **Yes**, and declare exactly one type:

| Data type | Collected? | Linked to user? | Used for tracking? | Purpose |
|---|---|---|---|---|
| Search History *(barcodes and food names you look up, sent to Open Food Facts)* | Yes | **No** | **No** | App Functionality |
| Everything else (contact info, health & fitness, financial, location, contacts, user content, browsing history, identifiers, purchases, usage data, diagnostics, sensitive info) | No | | | |

Why declare it: a barcode or search text leaves the phone and goes to a third party (Open Food Facts), which Apple counts as collection even though nothing identifies you. This is the conservative, rejection-proof answer.

*Alternative (more aggressive, still defensible):* answer **"No, we do not collect data from this app"**. Apple's definition of "collect" is about data you or partners retain beyond serving the request. Use this only if you are comfortable that Open Food Facts doesn't count as a retaining partner. If in doubt, use the table above; you can change App Privacy answers at any time without a new build.

Allergies, preferences, scan history, favorites, pantry, appearance choice and photos stay on the device and are **not** "collected" under Apple's definition. Camera: on-device only.

**Export compliance:** the app uses only standard iOS HTTPS. `ITSAppUsesNonExemptEncryption = NO` is already in Info.plist, so Apple will not ask you about encryption each build.

**Regulated medical device declaration** (shown only if the category is Health & Fitness/Medical): No.

## Screenshots

Folder: `appstore/screenshots/`

| Folder | Size | Display |
|---|---|---|
| `6.7-inch-1290x2796/` | 1290 × 2796 | iPhone 6.7"/6.9" (Apple accepts this size for the largest-iPhone slot) |
| `6.5-inch-1284x2778/` | 1284 × 2778 | iPhone 6.5" |
| `raw-no-captions/` | same sizes | Plain app captures if you prefer no marketing frames |

Each set has 10 screenshots (App Store allows up to 10): 01 scan, 02 X-ray, 03 checklist, 04 swaps, 05 allergies, 06 offline library, 07 ingredient glossary, 08 history, 09 dark mode, 10 find it at. Re-generate any time with `python3 scripts/appstore_shots.py` after `npm run build` (see the script header).

The app is iPhone-only (no iPad build), so no iPad screenshots are required.
Apple lets you upload one set and scale it for other sizes; upload the 6.7" set to the largest slot and the 6.5" set to the 6.5" slot if shown.

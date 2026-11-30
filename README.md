# X-Ray Eats

Scan any food and see what's in it by weight, with a 0–100 Longevity Score and a Macros score. It's a static site on GitHub Pages. Rubric: [SCORING.md](SCORING.md). Under each result, a yes/no checklist (HFCS, seed oils, added sugar, sweeteners, dyes, ultra-processed, trans fat, emulsifiers, nitrites, your allergens) is built only from the listed ingredients and the nutrition label.

The repo and URL keep the old name, Ingredient-xray.

## Links

- `?code=<barcode>`, `?food=<id>`, `?p=<library key>` and `#/p/<key>` open a product directly. People arriving from a link skip setup.
- `p/<key>/` holds one static page per library product. Each has its own preview picture (`og/<key>.jpg`, 1200×630) and redirects into the app. Shares from the app use these pages.
- `s=share` (from the Share button), `s=series` (from the daily posts) and `s=link` (default) mark arrivals from a link.

## Product library

`lib/lib.json` lists the real branded products shown on the home screen and in All X-rays (Whole Foods, Trader Joe's, Target, Costco and national brands), each with an Open Food Facts barcode. Entries with a studio picture have a photoreal poster; entries flagged `fb` use the app's standard generic X-ray built from the product's own Open Food Facts record. Entries flagged `hide` (plain whole foods such as yogurt or salmon) keep their picture for Fresh foods results but never appear as examples. Swaps and similar products only suggest products that have a real brand.

## Analytics

`analytics.js` counts six moments and nothing else: `first_open`, `setup_done`, `setup_skipped`, `first_result`, `share_tap` and `shared_link_open`. No cookies, no IDs, nothing about the food or the person. It only adds +1 to a public anonymous counter on the free [Abacus](https://abacus.jasoncameron.dev) counting API, which needs no account. Counting is off on localhost, with `?nostats` and when the browser sends Do Not Track or Global Privacy Control. See the totals at [stats.html](stats.html).

To switch to GoatCounter or Plausible later, change `PROVIDER` at the top of `analytics.js` (both need a free or paid account first).

## Install

`manifest.webmanifest`, `icons/` and `sw.js` make the app installable from the browser. The service worker fetches from the network first and falls back to its cache when offline. After the second scan, the app suggests adding it to the home screen.

## Design

Playful Round style: cream background, a big round yellow Scan button, two equal score bubbles. Type is [Fredoka](https://fonts.google.com/specimen/Fredoka) (SIL Open Font License), self-hosted as `fredoka.woff2` (Latin subset, weights 300–700). App icons, `favicon.*` and `icons/apple-touch-icon.png` come from `icons/icon.svg`. The header wordmark is `icons/lockup.svg`.

---

## v12.2 changes
- **Scanner buttons fixed**: the close and photo buttons used `color: var(--ink)`, which is cream in dark mode, on a white pill, so they rendered blank. They now use a fixed dark ink, an SVG close icon, and `color-scheme: light` on the scanner. Same class of bug fixed for the Scan disc and checklist pills.
- **One way in**: the home screen has only Scan (plus a native-only "Choose a photo" link). Fresh foods, Type code and Label photo were removed from the UI. Photos are read for a barcode first, then fall back to label OCR.
- **Multi-select goals**: Longevity, Build muscle, Lose weight, Pregnancy can be combined (`profile.js` `focus` array, migrated from the old single `goal`). Verdict line, goal cards, swaps (`similar.js`) and the share story use all selected goals. Core scores are unchanged.
- Light-mode score colours darkened to pass WCAG AA. Audit: `tools/v12audit.py` (0 issues light and dark).

## v12.1 features
- **History / Favorites / My pantry**: bottom tab bar, all stored in `localStorage` (`xray.hist.v1`, `xray.fav.v1`, `xray.pantry.v1`). Swipe left or Edit to remove, Clear all.
- **Ingredient glossary**: `lib/glossary.json` (built from `scripts/glossary_src.py`, 180+ entries) + `glossary.js`. Tap an ingredient chip, a row in Details, or a layer/label on the X-ray.
- **Dark mode**: follows the system; About > Appearance has System / Light / Dark (`xray.theme`).
- **Find it at**: `stores.js` is the ONE place to add affiliate parameters (`affiliate` map) and to switch on the disclosure line (`disclose`).

## iOS app (App Store build)

The same web app is packaged as an iPhone app with [Capacitor](https://capacitorjs.com). Everything is bundled inside the app (no remote site), so the built-in library works offline.

```bash
npm install          # also builds www/ (the bundled web files)
npx cap sync ios     # copy www/ into ios/ and install pods (macOS + CocoaPods)
npx cap open ios     # open in Xcode
```

- App id (placeholder, change before first upload): `com.xrayeats.app` — `capacitor.config.json` + Xcode.
- Native barcode scanning: `@capacitor-mlkit/barcode-scanning` (Google ML Kit). Falls back to the web scanner when not running natively.
- Offline library: `lib/products.json` + `lib/photo/` + `lib/swapimg/` (generated from Open Food Facts; ODbL attribution in the in-app About screen).
- Analytics are disabled in the iOS build (`NATIVE_COUNTS` in `analytics.js`).
- Store listing, privacy answers, screenshots and the first-timer submission guide are in [`appstore/`](appstore/SUBMIT-GUIDE.md).
- Legal pages (GitHub Pages): `privacy.html`, `support.html` — contain **placeholders** (support email, publisher name) to replace before submission.

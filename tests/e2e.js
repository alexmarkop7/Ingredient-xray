// End-to-end checks for the audit fixes. Open Food Facts is mocked (the sandbox can't reach it).
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8765/';
const prod = (name, extra) => JSON.stringify({ status: 1, product: Object.assign({ product_name: name, brands: 'Test', lang: 'en',
  ingredients: [{ id: 'en:carbonated-water', text: 'carbonated water' }, { id: 'en:sugar', text: 'sugar' }, { id: 'en:caramel-color', text: 'caramel color' }],
  ingredients_text: 'carbonated water, sugar, caramel color', categories_tags: ['en:beverages', 'en:sodas'],
  nutriments: { 'energy-kcal_100g': 42, sugars_100g: 10.6, fat_100g: 0, salt_100g: 0, proteins_100g: 0, carbohydrates_100g: 10.6 } }, extra || {}) });
let mode = 'ok', offCalls = 0, searchUrls = [];
const results = []; const ok = (name, pass, info) => { results.push({ name, pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (info ? '  [' + info + ']' : '')); };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route('https://world.openfoodfacts.org/**', async route => {
    offCalls++;
    const u = route.request().url();
    if (mode === 'hang') return; // never answer
    if (mode === '429') return route.fulfill({ status: 429, contentType: 'text/html', body: '<html>Too Many Requests</html>' });
    if (mode === 'neterr') return route.abort('failed');
    if (mode === 'nullIng') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 1, product: { product_name: 'Weird', ingredients: [null, { id: 'en:sugar', text: 'sugar' }, { id: 'en:water', text: 'water' }], nutriments: {} } }) });
    if (mode === 'neg') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 1, product: { product_name: 'Neg', ingredients: [{ id: 'en:sugar', text: 'sugar' }, { id: 'en:water', text: 'water' }], nutriments: { sugars_100g: -40, 'energy-kcal_100g': -100 } } }) });
    if (mode === 'slow') { await new Promise(r => setTimeout(r, 1500)); }
    const code = (u.match(/product\/(\d+)/) || [])[1];
    return route.fulfill({ status: 200, contentType: 'application/json', body: prod('Mock ' + code) });
  });
  await ctx.route('https://search.openfoodfacts.org/**', route => { searchUrls.push(route.request().url()); route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ hits: [], count: 0 }) }); });
  await ctx.route('https://images.openfoodfacts.org/**', route => route.abort());
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE); await page.waitForTimeout(800);
  const status = () => page.evaluate(() => { const s = document.getElementById('status'); return s.hidden ? '' : s.textContent; });
  const lookup = c => page.evaluate(c => window.__xray.lookup(c), c);
  const current = () => page.evaluate(() => window.__xray.current && window.__xray.current.p.product_name);

  // 1 hanging network: times out with a friendly message, and the next scan still works
  mode = 'hang'; let t0 = Date.now(); await lookup('5449000000991');
  const s1 = await status(); ok('hang -> times out with friendly message', /taking too long/.test(s1) && Date.now() - t0 < 25000, s1.slice(0, 60) + ' in ' + (Date.now() - t0) + 'ms');
  mode = 'ok'; await lookup('5449000000992'); ok('next lookup works after a hang', /Mock/.test(await current() || ''), await current());

  // 2 rate limit html page
  await page.evaluate(() => window.__xray.closeSheet && window.__xray.closeSheet());
  mode = '429'; await lookup('5449000000993'); const s2 = await status(); ok('429 -> friendly busy message (no raw JSON error)', /busy right now/.test(s2) && !/Unexpected token|JSON/.test(s2), s2.slice(0, 60));
  // 3 network error
  mode = 'neterr'; await lookup('5449000000994'); const s3 = await status(); ok('network error -> friendly message', /Couldn't reach|offline/.test(s3) && !/Failed to fetch/.test(s3), s3.slice(0, 60));
  // 4 null ingredient entry
  mode = 'nullIng'; await lookup('5449000000995'); ok('null ingredient entry renders', (await current()) === 'Weird', await status());
  // 5 negative nutrients
  mode = 'neg'; await lookup('5449000000996');
  const sc5 = await page.evaluate(() => window.__xray.current.sc.score); const rough = await page.evaluate(() => !document.getElementById('roughNote').hidden || window.__xray.current.result.warnings.join('|'));
  ok('negative nutrients do not raise score', sc5 < 30, 'score ' + sc5);
  ok('impossible values produce a warning', /impossible/.test(await page.evaluate(() => window.__xray.current.result.warnings.join('|'))));
  // 6 queued scan: second scan during a slow first one is not dropped
  mode = 'slow'; const a = lookup('5449000000997'); await page.waitForTimeout(200); const b = lookup('5449000000998'); await Promise.all([a, b]); await page.waitForTimeout(2500);
  ok('second scan during a slow first one is not dropped', /998/.test(await current() || ''), await current());
  // 7 letters
  mode = 'ok'; await lookup('abcdefgh'); ok('letters -> numbers-only message', /numbers only/.test(await status()), await status());
  // 8 lazy similar: one product call on open, more only after scrolling
  await page.evaluate(() => { document.querySelector('#simSentinel').scrollIntoView({ block: 'end' }); window.scrollTo(0, 0); document.querySelectorAll('*').forEach(el => { if (el.scrollTop) el.scrollTop = 0; }); });
  offCalls = 0; searchUrls = []; await lookup('5449000000999'); await page.waitForTimeout(1500);
  const before = offCalls + searchUrls.length;
  await page.evaluate(() => document.getElementById('simSentinel').scrollIntoView({ block: 'center' })); await page.waitForTimeout(2500);
  const after = offCalls + searchUrls.length;
  ok('similar products wait for scroll', before <= 2 && after > before, `before scroll ${before} calls, after ${after}`);
  // 9 search syntax
  await page.goto(BASE); await page.waitForTimeout(800); searchUrls = [];
  await page.fill('#q', 'coke AND oreo:'); await page.waitForTimeout(1200);
  const q = searchUrls.map(u => decodeURIComponent(new URL(u).searchParams.get('q'))).pop() || '';
  ok('search query sanitized', q && !/:|\bAND\b/.test(q), JSON.stringify(q));
  await page.evaluate(() => window.__xray.endSearch());
  // 10 dark logo
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  const vis = await page.evaluate(() => [...document.querySelectorAll('.brand img')].map(i => getComputedStyle(i).display + ':' + i.className));
  ok('dark mode shows cream wordmark', vis.includes('block:lk-dark') && vis.includes('none:lk-light'), vis.join(','));
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  const vis2 = await page.evaluate(() => [...document.querySelectorAll('.brand img')].map(i => getComputedStyle(i).display + ':' + i.className));
  ok('light mode shows dark wordmark', vis2.includes('block:lk-light'), vis2.join(','));
  // 11 camera started then closed before permission resolves -> camera ends up off
  await page.evaluate(() => {
    window.__tracks = [];
    window.BarcodeDetector = class { static async getSupportedFormats() { return ['ean_13']; } async detect() { return []; } };
    navigator.mediaDevices.getUserMedia = () => new Promise(res => setTimeout(() => { const c = document.createElement('canvas'); const st = c.captureStream(1); window.__tracks.push(...st.getTracks()); res(st); }, 800));
  });
  await page.evaluate(() => window.__xray.closeSheet && window.__xray.closeSheet());
  await page.evaluate(() => { history.replaceState(null, '', location.pathname); });
  await page.evaluate(() => document.getElementById('scanBtn').click()); await page.waitForTimeout(100);
  await page.keyboard.press('Escape'); await page.waitForTimeout(1500);
  const live = await page.evaluate(() => window.__tracks.map(t => t.readyState));
  ok('camera closed during permission prompt does not stay on', live.length > 0 && live.every(s => s === 'ended'), live.join(','));
  // 12 bad deep link
  await page.goto(BASE + '?p=__proto__'); await page.waitForTimeout(1200);
  ok('?p=__proto__ causes no errors', !errors.some(e => /proto|Cannot read/.test(e)), errors.join(' | ').slice(0, 120));
  ok('no uncaught page errors overall', errors.length === 0, errors.join(' | ').slice(0, 200));
  await browser.close();
  const f = results.filter(r => !r.pass).length; console.log(f ? f + ' FAILED' : 'ALL ' + results.length + ' PASSED'); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });

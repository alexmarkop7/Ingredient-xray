(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  let current = null, controls = null, busy = false, draft = null;
  // ---------- iOS app (Capacitor) ----------
  // Inside the App Store build the web files are bundled in the app (capacitor://localhost), so everything below
  // that is "native only" is gated on NATIVE and the website behaves exactly as before.
  const NATIVE = !!(window.Capacitor && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform());
  if (NATIVE) document.documentElement.classList.add('native');
  let capP = null;
  function nativePlugin(name) {   // capacitor.js (bundled by `npm run build`) turns the native plugin headers into JS proxies
    if (!NATIVE) return Promise.resolve(null);
    if (!capP) capP = new Promise(res => { if (Capacitor.registerPlugin) return res(); const sc = document.createElement('script'); sc.src = 'capacitor.js'; sc.onload = () => res(); sc.onerror = () => res(); document.head.appendChild(sc); });
    return capP.then(() => { try { return window.Capacitor.registerPlugin(name); } catch (e) { return null; } });
  }
  const haptic = (ms) => { try { navigator.vibrate && navigator.vibrate(ms || 8); } catch (e) {} };

  // ---------- toast ----------
  let toastTimer = null;
  function setStatus(msg, err, action) {
    const t = $('status'); clearTimeout(toastTimer);
    if (!msg) { t.hidden = true; return; }
    t.innerHTML = ''; t.classList.toggle('err', !!err);
    if (!err && /…$/.test(msg)) { const s = document.createElement('span'); s.className = 'spinner'; t.appendChild(s); }
    const m = document.createElement('span'); m.textContent = msg; t.appendChild(m);
    if (action) { const b = document.createElement('button'); b.className = 'tbtn'; b.textContent = action.label; b.onclick = () => { setStatus(''); action.fn(); }; t.appendChild(b); }
    t.hidden = false;
    if (err) toastTimer = setTimeout(() => { t.hidden = true; }, action ? 9000 : 6000);
  }
  function toast(msg) { setStatus(msg); toastTimer = setTimeout(() => { $('status').hidden = true; }, 3500); }
  const fontsReady = Promise.all([document.fonts.load('600 60px Fredoka'), document.fonts.load('500 25px Fredoka'), document.fonts.load('400 20px Fredoka')]).catch(() => {});
  // ---------- theme (v12.1): follows the system unless the user picks Light or Dark in About ----------
  const THEME_KEY = 'xray.theme', mqDark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  const themePref = () => { try { return localStorage.getItem(THEME_KEY) || 'system'; } catch (e) { return 'system'; } };
  const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';
  const hexMix = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v * (1 - k) + B[i] * k).toString(16).padStart(2, '0')).join(''); };
  // score colors for dark surfaces: a lighter ink on a deep tint of the same hue
  const tone = c => { const t = XRayTone(c); return isDark() ? { c: hexMix(t.c, '#ffffff', .4), s: hexMix(t.c, '#241F19', .82) } : t; };
  function applyTheme(fromUser) {
    const pref = themePref(), dark = pref === 'dark' || (pref !== 'light' && mqDark && mqDark.matches), was = isDark();
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', dark ? '#17130F' : '#FFF8EA');
    document.querySelectorAll('[data-theme-pref]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themePref === pref)));
    if (dark !== was) {   // score colors are computed in JS, so repaint what is on screen
      renderRecent(); if (typeof renderList === 'function' && $('lists').classList.contains('active')) renderList();
      if (current && $('result').classList.contains('active')) present(current.p, current.result, current.img, Object.assign({}, current.over, { _re: true }));
    }
  }
  if (mqDark) (mqDark.addEventListener ? mqDark.addEventListener('change', () => { if (themePref() === 'system') applyTheme(); }) : mqDark.addListener(() => { if (themePref() === 'system') applyTheme(); }));
  document.querySelectorAll('[data-theme-pref]').forEach(b => b.addEventListener('click', () => { haptic(); try { localStorage.setItem(THEME_KEY, b.dataset.themePref); } catch (e) {} applyTheme(true); }));

  // ---------- views & sheets ----------
  let curView = 'home', cameFrom = { view: 'home' }, listKind = 'history';
  function show(view) {
    if (view === 'result' && curView !== 'result') cameFrom = { view: curView, kind: listKind };
    curView = view; document.body.dataset.view = view;
    ['home', 'lists', 'result'].forEach(v => $(v).classList.toggle('active', v === view));
    document.querySelectorAll('.tab').forEach(t => { const on = view === 'home' ? t.dataset.tab === 'home' : view === 'lists' && t.dataset.tab === listKind; if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
    window.scrollTo(0, 0);
  }
  let openSheetEl = null;
  function openSheet(id) { closeSheet(); haptic(); if (id === 'foodSheet') renderFoods($('foodSearch').value); openSheetEl = $(id); $('scrim').hidden = false; openSheetEl.hidden = false; openSheetEl.scrollTop = 0; }
  function closeSheet() { if (openSheetEl && openSheetEl.id === 'profileSheet' && draft) commitProfile(); if (openSheetEl) openSheetEl.hidden = true; openSheetEl = null; $('scrim').hidden = true; }
  $('scrim').addEventListener('click', closeSheet);
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeSheet));
  // swipe-down to close sheets
  document.querySelectorAll('.sheet').forEach(sh => {
    let y0 = null;
    sh.addEventListener('touchstart', e => { y0 = sh.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
    sh.addEventListener('touchmove', e => { if (y0 == null) return; const dy = e.touches[0].clientY - y0; if (dy > 0) sh.style.transform = `translateY(${dy}px)`; }, { passive: true });
    sh.addEventListener('touchend', e => { if (y0 == null) return; const dy = (e.changedTouches[0].clientY - y0); sh.style.transform = ''; if (dy > 110) closeSheet(); y0 = null; });
  });

  // ---------- barcode helpers ----------
  function validEAN(code) {
    if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
    const d = code.split('').map(Number), check = d.pop();
    let sum = 0; d.reverse().forEach((v, i) => { sum += v * (i % 2 === 0 ? 3 : 1); });
    return (10 - (sum % 10)) % 10 === check;
  }
  // zxing (barcode fallback for browsers without BarcodeDetector) is fetched only when the camera or a photo is used
  let zxP = null;
  function loadZX() {
    if (typeof ZXingBrowser !== 'undefined') return Promise.resolve();
    if (!zxP) zxP = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'zxing-browser.min.js'; sc.async = true; sc.onload = res; sc.onerror = () => { zxP = null; rej(new Error('Could not load the barcode reader')); }; document.head.appendChild(sc); });
    return zxP;
  }
  const FORMATS = () => { const B = ZXingBrowser.BarcodeFormat; return [B.EAN_13, B.UPC_A, B.EAN_8, B.UPC_E]; };
  function zxingReader() { return new ZXingBrowser.BrowserMultiFormatReader(new Map([[2, FORMATS()], [3, true]]), { delayBetweenScanAttempts: 120 }); }
  async function nativeDetector() {
    if (!('BarcodeDetector' in window)) return null;
    try { const fm = await BarcodeDetector.getSupportedFormats(); const want = ['ean_13', 'upc_a', 'ean_8', 'upc_e'].filter(f => fm.includes(f)); return want.length ? new BarcodeDetector({ formats: want }) : null; } catch (e) { return null; }
  }

  // ---------- camera ----------
  // Native barcode scanner (Google ML Kit through @capacitor-mlkit/barcode-scanning). Returns true when it handled the scan,
  // false when it isn't available so the caller can fall back to the web scanner.
  async function nativeScan() {
    const BS = await nativePlugin('BarcodeScanner'); if (!BS) return false;
    try {
      const sup = await BS.isSupported(); if (sup && sup.supported === false) return false;
      let perm = await BS.checkPermissions();
      if (perm.camera !== 'granted' && perm.camera !== 'limited') perm = await BS.requestPermissions();
      if (perm.camera !== 'granted' && perm.camera !== 'limited') { setStatus('Camera access is off. Turn it on in Settings › X-Ray Eats › Camera, or choose a photo instead.', true, { label: 'Choose photo', fn: () => $('fileInput3').click() }); return true; }
    } catch (e) { return false; }
    try {
      const r = await BS.scan({ formats: ['EAN_13', 'UPC_A', 'EAN_8', 'UPC_E'] });
      const b = r && r.barcodes && r.barcodes.find(x => validEAN(String(x.rawValue || x.displayValue || '').replace(/\D/g, '')));
      if (b) onCode(b.rawValue || b.displayValue, 'camera');
      else if (r && r.barcodes && r.barcodes.length) setStatus("That doesn't look like a food barcode. Try again?", true);
    } catch (e) { if (!/cancel/i.test(String(e && (e.message || e)))) setStatus("Couldn't start the scanner. Choose a photo of the barcode instead.", true, { label: 'Choose photo', fn: () => $('fileInput3').click() }); }
    return true;
  }
  async function startScan() {
    haptic();
    if (NATIVE && await nativeScan()) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { setStatus('The camera is not available here. Choose a photo of the barcode instead.', true, { label: 'Choose photo', fn: () => $('fileInput3').click() }); return; }
    setStatus(''); $('scanner').hidden = false;
    const my = ++scanSeq, closed = () => my !== scanSeq || $('scanner').hidden; // the scanner may be closed while the camera is still starting
    const video = $('video');
    const constraints = { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false };
    try {
      const det = await nativeDetector();
      if (det) {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (closed()) { stream.getTracks().forEach(t => t.stop()); return; }
        video.srcObject = stream; await video.play();
        let stopped = false;
        controls = { stop: () => { stopped = true; stream.getTracks().forEach(t => t.stop()); } };
        const loop = async () => { if (stopped) return; try { const r = await det.detect(video); if (r && r[0]) return onCode(r[0].rawValue, 'camera'); } catch (e) {} setTimeout(loop, 150); };
        loop();
      } else {
        await loadZX();
        if (closed()) return;
        const c = await zxingReader().decodeFromConstraints(constraints, video, (res) => { if (res) onCode(res.getText(), 'camera'); });
        if (closed()) { try { c.stop(); } catch (e) {} return; }
        controls = c;
      }
    } catch (e) {
      stopScan();
      if (closed()) return;
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      setStatus((e && e.name === 'NotAllowedError') ? (ios ? 'Camera permission was denied. Allow it in Settings › Safari › Camera, or choose a photo instead.' : 'Camera permission was denied. Allow the camera for this site in your browser settings (the lock icon by the address), or choose a photo instead.') : (e && (e.name === 'NotFoundError' || e.name === 'OverconstrainedError')) ? 'No camera was found. Choose a photo of the barcode instead.' : (e && e.name === 'NotReadableError') ? 'The camera is busy in another app. Close it and try again, or choose a photo.' : "Couldn't start the camera. Choose a photo of the barcode instead.", true, { label: 'Choose photo', fn: () => $('fileInput3').click() });
    }
  }
  let scanSeq = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden && !$('scanner').hidden) stopScan(); }); // never leave the camera on in the background
  function stopScan() {
    scanSeq++;
    try { controls && controls.stop(); } catch (e) {}
    controls = null;
    const v = $('video'); if (v.srcObject) { v.srcObject.getTracks().forEach(t => t.stop()); v.srcObject = null; }
    $('scanner').hidden = true;
  }
  function onCode(raw, src) {
    const code = String(raw).replace(/\D/g, '');
    if (!code) return;
    if (src === 'camera' && !validEAN(code)) return;
    stopScan(); haptic(40);
    $('codeInput').value = code; lookup(code);
  }
  async function decodeFile(file) {
    closeSheet(); stopScan();
    setStatus('Reading barcode from photo…');
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const det = await nativeDetector();
      if (!det) await loadZX().catch(() => {});
      for (const maxSide of [1600, 1100, 800, 2200]) {
        const sc = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * sc); c.height = Math.round(img.naturalHeight * sc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        if (det) { try { const r = await det.detect(c); if (r && r[0]) return onCode(r[0].rawValue, 'photo'); } catch (e) {} }
        if (typeof ZXingBrowser !== 'undefined') try { const r = zxingReader().decodeFromCanvas(c); if (r) return onCode(r.getText(), 'photo'); } catch (e) {}
      }
      // no barcode in the photo: it may be a photo of the ingredient list, so try reading it as a label
      setStatus('No barcode in that photo. Trying to read it as an ingredient label…');
      labelFiles = [file]; $('labelFilesText').textContent = '✓ 1 photo'; $('readLabelBtn').disabled = false;
      openSheet('labelSheet'); readLabel();
    } catch (e) { setStatus("Couldn't read that image.", true); }
    finally { URL.revokeObjectURL(url); }
  }

  // ---------- lookup ----------
  const OFF_FIELDS = 'code,product_name,product_name_en,generic_name,brands,quantity,product_quantity,categories_tags,compared_to_category,packaging_tags,packaging,lang,lc,image_front_url,image_url,image_front_small_url,ingredients,ingredients_text,ingredients_text_en,nutriments,nutrition_data_per,ingredients_n,states_tags,nova_group,additives_tags,labels_tags,ingredients_analysis_tags,allergens_tags,traces_tags,serving_quantity,serving_size,nutrition_data_per';
  // the api/product proxy only exists on the local dev server; on GitHub Pages go straight to Open Food Facts
  let proxyOK = (NATIVE || !/^(localhost|127\.|0\.0\.0\.0|192\.168\.|10\.)/.test(location.hostname)) ? false : null; const cache = new Map();
  // the whole built-in library ships inside the app (lib/products.json), so those products open with no internet at all
  let bundledP = null;
  const normC = c => String(c || '').replace(/\D/g, '').replace(/^0+/, '');
  function bundled(code) {
    if (!bundledP) bundledP = fetch('lib/products.json?v=12.0').then(r => r.ok ? r.json() : {}).catch(() => ({}));
    return bundledP.then(m => m[normC(code)] || null);
  }
  // every network call gets a time limit, so one stalled request can never freeze the scanner
  class NetErr extends Error { constructor(kind, msg) { super(msg || kind); this.kind = kind; } }
  async function fetchT(url, opts, ms) {
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tm = ac ? setTimeout(() => ac.abort(), ms || 9000) : null;
    try { return await fetch(url, Object.assign({}, opts || {}, ac ? { signal: ac.signal } : {})); }
    catch (e) { throw new NetErr(e && e.name === 'AbortError' ? 'timeout' : (navigator.onLine === false ? 'offline' : 'network'), e && e.message); }
    finally { if (tm) clearTimeout(tm); }
  }
  async function fetchOffJson(url) {
    const r = await fetchT(url, { credentials: 'omit' }, 9000);
    if (r.status === 429) throw new NetErr('busy', 'HTTP 429');
    if (r.status === 404) { try { return await r.json(); } catch (e) { return { status: 0 }; } }
    if (!r.ok) throw new NetErr('busy', 'HTTP ' + r.status);
    try { return JSON.parse(await r.text()); } catch (e) { throw new NetErr('busy', 'not JSON'); }
  }
  const NET_MSG = {
    offline: "You're offline. Library items on Home still open; new barcodes need a connection.",
    timeout: 'Open Food Facts is taking too long to answer. Try again in a moment.',
    busy: 'Open Food Facts is busy right now. Wait a few seconds and try again.',
    network: "Couldn't reach Open Food Facts. Check your connection and try again."
  };
  // warm the built-in library in the background so the first scan doesn't wait on it
  window.addEventListener('load', () => { const go = () => bundled(''); if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 1500); });
  async function fetchProduct(code) {
    if (cache.has(code)) return cache.get(code);
    let j = null;
    // don't let a slow download of the library hold up a lookup: give it 2.5 s, then go to Open Food Facts
    const bp = await Promise.race([bundled(code), new Promise(r => setTimeout(() => r(null), 2500))]);
    if (bp) { j = { status: 1, code: bp.code || code, product: JSON.parse(JSON.stringify(bp)) }; cache.set(code, j); return j; }
    if (proxyOK !== false) {
      try {
        const r = await fetchT('api/product/' + code, null, 6000);
        if (r.ok && (r.headers.get('content-type') || '').includes('json')) { proxyOK = true; j = await r.json(); } else proxyOK = false;
      } catch (e) { proxyOK = false; }
    }
    if (!j) {
      const variants = [code]; if (code.length === 12) variants.push('0' + code); if (code.length === 13 && code[0] === '0') variants.push(code.slice(1));
      for (const c of variants) {
        j = await fetchOffJson(`https://world.openfoodfacts.org/api/v2/product/${c}.json?fields=${OFF_FIELDS}`);
        if (j && j.status === 1 && j.product) { j.code = c; break; }
      }
    }
    if (j && j.status === 1) cache.set(code, j);
    return j;
  }
  function loadImage(src, ms) { return new Promise(res => { if (!src) return res(null); const i = new Image(); let done = false; const fin = v => { if (!done) { done = true; res(v); } }; setTimeout(() => { if (!done) { i.src = ''; fin(null); } }, ms || 8000); i.crossOrigin = 'anonymous'; i.onload = () => fin(i); i.onerror = () => fin(null); i.src = src; }); }
  function bestImageUrl(p) { const u = p.image_front_url || p.image_url || p.image_front_small_url; return u ? u.replace(/\.(100|200|400)\.jpg$/, '.full.jpg') : null; }

  let queued = null;
  async function lookup(code) {
    if (busy) { queued = code; return; } // a newer scan wins: run it as soon as the current one finishes
    busy = true; closeSheet();
    const rawCode = String(code);
    code = rawCode.replace(/\D/g, '');
    try {
      if (/[a-z]/i.test(rawCode) && code.length < 6) { setStatus('Barcodes are numbers only. Scan the code, choose a photo, or search by name.', true); return; }
      if (code.length < 6) { setStatus('That code looks too short. UPCs have 12 digits, EANs 13.', true); return; }
      setStatus('Looking up…');
      const j = await fetchProduct(code);
      if (!j || j.status !== 1 || !j.product) {
        setStatus(`${code} isn't in Open Food Facts yet. Choose a photo of its ingredient list instead?`, true, { label: 'Choose photo', fn: () => $('fileInput3').click() }); return;
      }
      const p = j.product; p.code = j.code || code;
      const result = XRay.estimate(p);
      if (!result.ok) { setStatus(`Found “${p.product_name || code}”, but it has no ingredient list yet. Choose a photo of its ingredient list instead?`, true, { label: 'Choose photo', fn: () => $('fileInput3').click() }); return; }
      const iu = bestImageUrl(p); let img = null;
      const srcs = (proxyOK ? ['img?u=' + encodeURIComponent(iu)] : []).concat([iu, iu && iu.replace('.full.jpg', '.400.jpg')]);
      if (iu) for (const src of srcs) { img = await loadImage(src); if (img) break; }
      await present(p, result, img);
      try { history.replaceState(null, '', '?code=' + p.code); } catch (e) {}
    } catch (e) {
      console.error(e);
      const kind = navigator.onLine === false ? 'offline' : (e && e.kind) || null;
      const retry = { label: 'Try again', fn: () => lookup(code) };
      setStatus(kind ? NET_MSG[kind] : "Something went wrong reading this product. Try again, or choose a photo of its ingredient list.", true, kind === 'offline' ? null : retry);
    } finally {
      busy = false;
      if (queued != null) { const q = queued; queued = null; if (String(q).replace(/\D/g, '') !== code || !current) lookup(q); }
    }
  }
  function openFood(id) {
    const f = XRayFoods.FOODS.find(x => x.id === id); if (!f) return;
    closeSheet(); const p = XRayFoods.toProduct(f);
    present(p, XRayFoods.composition(f), null, { headline: `IT'S JUST ${f.name.replace(/\s*\(.*\)/, '').toUpperCase()}.`, container: 'jar', subtitle: 'TYPICAL COMPOSITION BY WEIGHT' });
    try { history.replaceState(null, '', '?food=' + id); } catch (e) {}
  }

  // ---------- ingredient glossary (v12.1) ----------
  const cap = t => String(t || '').replace(/^\s+/, '').replace(/^./, c => c.toUpperCase());
  const gnoise = n => XRayGloss.ready && XRayGloss.lookup(n).how === 'noise';
  function splitIng(name) {
    const seen = new Set(), out = [];
    String(name || '').replace(/\s*\+\s*\d*\s*more\b/ig, '').split(/[,;()\[\]]/).forEach(t => { t = t.trim().replace(/^(and|or|contains|including|includes)\s+/i, '').replace(/[.:]+$/, '').trim(); const k = t.toLowerCase(); if (t.length > 1 && !seen.has(k) && !gnoise(t)) { seen.add(k); out.push(t); } });
    return out;
  }
  let ingStack = [];
  function openIngredient(name, opts) {
    opts = opts || {}; name = String(name || '').trim(); if (!name) return;
    if (!XRayGloss.ready) { XRayGloss.load().then(() => openIngredient(name, opts)).catch(() => { toast('Ingredient notes are unavailable right now'); }); return; }
    haptic(); ingStack = opts.keep ? ingStack : []; ingStack.push({ name, opts }); renderIngSheet();
    if (!openSheetEl || openSheetEl.id !== 'ingSheet') { const keep = ingStack; openSheet('ingSheet'); ingStack = keep; }
    $('ingSheet').scrollTop = 0;
  }
  function gblock(h, t, cls) { const d = document.createElement('div'); d.className = 'gblock' + (cls ? ' ' + cls : ''); const e = document.createElement('h3'); e.textContent = h; const p = document.createElement('p'); p.textContent = t; d.append(e, p); return d; }
  function chipsFor(list) {
    const w = document.createElement('div'); w.className = 'gchips';
    list.forEach(n => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ingchip press'; b.textContent = cap(n); b.addEventListener('click', () => openIngredient(n, { keep: true })); w.appendChild(b); });
    return w;
  }
  function renderIngSheet() {
    const { name, opts } = ingStack[ingStack.length - 1], body = $('ingBody'); body.innerHTML = '';
    const typeEl = $('ingType'); typeEl.hidden = true;
    if (ingStack.length > 1) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chipbtn'; b.textContent = '← Back'; b.style.marginBottom = '10px'; b.addEventListener('click', () => { haptic(); ingStack.pop(); renderIngSheet(); $('ingSheet').scrollTop = 0; }); body.appendChild(b); }
    const parts = opts.members || splitIng(name), head = name.indexOf('(') > 0 ? name.split('(')[0].trim() : '';
    const hl = XRayGloss.ready && head ? XRayGloss.lookup(head) : { how: 'unknown' };
    const headKnown = hl.entry && (hl.how === 'exact' || hl.how === 'partial');
    if (parts.length > 1 && !headKnown && !opts.single) {   // a group (the "Other" layer or a compound ingredient): list what it holds
      $('ingName').textContent = cap(opts.title || shortLabel(name));
      body.appendChild(gblock('What this is', opts.title ? 'A group of smaller ingredients. Tap one to learn about it.' : 'A mixed ingredient made of the parts below. Tap one to learn about it.'));
      body.appendChild(chipsFor(parts)); return;
    }
    const L = XRayGloss.ready ? XRayGloss.lookup(headKnown ? head : (parts.length === 1 ? parts[0] : name)) : { how: 'unknown' }, e = L.entry;
    if (e && (L.how === 'exact' || L.how === 'partial' || L.how === 'category')) {
      $('ingName').textContent = L.how === 'category' ? cap(head || name) : e.n; typeEl.textContent = e.t; typeEl.hidden = false;
      body.appendChild(gblock('What it is', e.w)); body.appendChild(gblock('Why it\u2019s used', e.y));
      if (e.c) body.appendChild(gblock('Worth knowing', e.c, 'note'));
      if (L.how === 'category') { const p = document.createElement('p'); p.className = 'fine'; p.textContent = 'This is a general description for this type of ingredient, not about this exact product.'; body.appendChild(p); }
      else if (L.how === 'partial' && e.n.toLowerCase() !== name.toLowerCase()) { const p = document.createElement('p'); p.className = 'fine'; p.textContent = `Listed on the label as \u201c${shortLabel(name)}\u201d.`; body.appendChild(p); }
      if (headKnown && parts.length > 1) { const rest = parts.filter(x => x.toLowerCase() !== head.toLowerCase()); if (rest.length) { body.appendChild(gblock('Also in this ingredient', 'Tap one to learn about it.')); body.appendChild(chipsFor(rest)); } }
    } else {
      $('ingName').textContent = cap(shortLabel(name));
      body.appendChild(gblock('What it is', 'We don\u2019t have a plain-English note for this one yet.'));
      const p = document.createElement('p'); p.className = 'fine'; p.textContent = 'It may be a brand-specific blend or a less common ingredient. The product\u2019s own label or its Open Food Facts page has more detail.'; body.appendChild(p);
    }
  }
  const shortLabel = t => { t = String(t); return t.length > 70 ? t.slice(0, 67).trim() + '\u2026' : t; };
  function renderIngredients(p, r) {
    const card = $('ingCard'), box = $('ingChips'); box.innerHTML = '';
    const names = []; const seen = new Set();
    if (!(p._whole || r.whole) && r.items) r.items.forEach(it => { const n = String(it.name || '').trim(), k = n.toLowerCase(); if (n && !seen.has(k) && !gnoise(n)) { seen.add(k); names.push(n); } });
    card.hidden = !names.length; if (!names.length) return;
    names.slice(0, 40).forEach(n => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ingchip press'; b.textContent = cap(n); b.addEventListener('click', () => openIngredient(n)); box.appendChild(b); });
  }
  function heroTap(ev) {
    const cv = $('hero'), hits = cv._hits || []; if (!hits.length || !current) return;
    const r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) * cv.width / r.width, y = (ev.clientY - r.top) * cv.height / r.height;
    const h = hits.find(h => x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1); if (!h) return;
    const items = (current.result && current.result.items) || [];
    let members = null;
    if (h.members && h.members.length > 1) members = h.members.map(i => (items.find(it => it.idx === i) || items[i] || {}).name).filter(Boolean);
    if (members && members.length > 1) openIngredient(h.name, { members, title: h.name });
    else if (h.members && h.members.length === 1) { const it = items.find(it => it.idx === h.members[0]) || items[h.members[0]]; openIngredient(it ? it.name : h.name); }
    else openIngredient(h.name);
  }
  $('hero').addEventListener('click', heroTap); $('hero').classList.add('tappable');
  XRayGloss.load().then(() => { if (current && $('result').classList.contains('active')) renderIngredients(current.p, current.result); }).catch(() => {});

  // ---------- "Find it at" (config lives in stores.js) ----------
  function renderStores(p) {
    const card = $('findCard'), row = $('storeRow'); row.innerHTML = '';
    const name = p && !p._whole && !p._fromLabel ? String(p.product_name || '').trim() : '';
    card.hidden = !name; if (!name) return;
    XRayStores.links(name).forEach(l => {
      const a = document.createElement('a'); a.className = 'storebtn press'; a.href = l.href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.dataset.store = l.id;
      a.innerHTML = '<span class="ic"></span><span class="nm"></span><span class="arr">\u2197</span>'; a.querySelector('.ic').textContent = l.mark; a.querySelector('.nm').textContent = l.name;
      a.addEventListener('click', () => haptic()); row.appendChild(a);
    });
    $('storeNote').hidden = !XRayStores.disclose();
  }

  // ---------- present ----------
  const BAND_LINES = { Thrive: 'A longevity staple. Eat freely.', Good: 'A solid everyday choice.', Okay: 'Fine sometimes. Check the flags.', Limit: 'Treat food. Keep portions small.', Avoid: 'Ultra-processed. Best skipped.' };
  async function present(p, result, img, over) {
    over = over || {};
    await fontsReady;
    const sc = XRayScore.score(p, result);
    const headline = over.headline || XRay.headline(p), container = (over.container && over.container !== 'auto') ? over.container : XRay.containerType(p);
    const opt = { product: p, result, image: img, headline, container, subtitle: over.subtitle, score: sc };
    await XRayRender.prepare(opt);
    XRayRender.draw($('poster'), opt);
    current = { p, result, code: p.code, opt, sc, img, over, entry: makeEntry(p, sc, img) };
    // header
    let brand = p.brands && p.brands.split(',')[0].trim();
    if (brand && brand === brand.toUpperCase()) brand = brand.toLowerCase().replace(/(^|[\s-])\S/g, c => c.toUpperCase());
    $('pName').textContent = p.product_name || (p._fromLabel ? 'From your label' : 'Product');
    const mac = sc.macros || {};
    $('pBrand').textContent = p._whole ? ('Whole food · ' + (mac.srvKnown ? Math.round(mac.srv) + ' ' + (mac.unit || 'g') + ' serving' : 'typical serving')) : p._fromLabel ? 'Read from a label photo' : [brand, p.quantity].filter(Boolean).join(' · ') || ('Barcode ' + p.code);
    $('navTitle').textContent = (opt.lib && opt.lib.name) || p.product_name || (p._fromLabel ? 'Your label' : 'Product');
    const th = $('thumb'); th.innerHTML = '';
    if (p._emoji) th.textContent = p._emoji; else if (img) { const i = new Image(); i.src = img.src; i.alt = ''; th.appendChild(i); } else th.textContent = '🧾';
    // longevity + macros rings
    const col = sc.band.color, T = tone(col);
    $('scoreCol').style.setProperty('--tone', T.c); $('scoreCol').style.setProperty('--soft', T.s);
    const prog = $('ringProg'); prog.style.transition = 'none'; prog.style.strokeDashoffset = 590.6;
    $('band').textContent = sc.band.name;
    try { XRayRender.drawHero($('hero'), opt); } catch (e) { console.warn('hero', e); }
    renderMacros(sc);
    $('verdict').textContent = verdictLine(p, result, sc);
    renderWhy(sc, result);
    $('bestSwap').hidden = true;
    // reasons
    const ul = $('reasons'); ul.innerHTML = '';
    const rs = sc.down.concat(sc.up);
    if (!rs.length) rs.push({ pts: 0, label: 'Nothing notable either way', detail: '' });
    rs.forEach(r => {
      const li = document.createElement('li');
      li.innerHTML = `<span class="pts ${r.pts > 0 ? 'up' : 'down'}">${r.pts > 0 ? '+' : ''}${r.pts}</span><div><div class="rlabel"></div><div class="rdetail"></div></div>`;
      li.querySelector('.rlabel').textContent = r.label; li.querySelector('.rdetail').textContent = r.detail;
      ul.appendChild(li);
    });
    const pg = $('preg'); pg.innerHTML = '';
    sc.pregnancy.forEach(f => { const li = document.createElement('li'); li.innerHTML = `<span class="dot ${f.level}"></span><span><span class="t"></span>${f.src ? '<span class="src"></span>' : ''}</span>`; li.querySelector('.t').textContent = f.text; if (f.src) li.querySelector('.src').textContent = '· ' + f.src; pg.appendChild(li); });
    renderPersonal(p, result);
    renderChecklist(p, result, sc);
    renderGoal();
    $('pregCard').hidden = !XRayProfile.wantsPregnancy() || XRayProfile.effective().includes('pregnancy');
    $('details').open = false;
    showDetails(p, result);
    setStatus(''); show('result');
    // animate
    requestAnimationFrame(() => requestAnimationFrame(() => {
      prog.style.transition = ''; prog.style.strokeDashoffset = 590.6 * (1 - sc.score / 100);
      const mp = $('macroProg');
      if (mp && sc.macros && sc.macros.ok) { mp.style.transition = ''; mp.style.strokeDashoffset = 590.6 * (1 - sc.macros.score / 100); }
    }));
    countUp($('scoreNum'), sc.score);
    if (sc.macros && sc.macros.ok) countUp($('macroNum'), sc.macros.score);
    $('roughNote').hidden = !p._rough;
    renderIngredients(p, result); renderStores(p); syncSave(); $('heroHint').hidden = !(($('hero')._hits || []).length);
    if (over._re) { loadSimilar(); return; }
    haptic(20);
    saveRecent(p, sc, img);
    loadSimilar();
    afterResult();
  }
  // ---------- v8: plain verdict + top-3 reasons ----------
  const GTYPE = [['water', /\bwater\b/], ['sugar', /sugar|syrup|honey|dextrose|fructose|glucose|sucrose|molasses|nectar|concentrate/], ['oil', /\boil\b|\boils\b|\bfat\b|butter\b|shortening|lard|margarine/], ['starch', /flour|starch|maltodextrin|semolina|cornmeal|macaroni|pasta|breadcrumb/], ['whole grain', /whole grain|\boats?\b/], ['dairy', /\bmilk|cream|cheese|whey/]];
  const gType = n => { n = n.toLowerCase(); if (/\+ more/.test(n)) return null; for (const [t, re] of GTYPE) if (re.test(n)) return t; return 'other'; };
  // for library items, use the same rounded shares the poster shows, so the sentence and the picture agree
  function groupsFor(r) { const lib = current && current.result === r && current.opt && current.opt.lib; return lib && lib.labels ? lib.labels.map(([pct, name]) => ({ name, est: parseFloat(pct) || 0 })) : (r.groups || []); }
  function verdictLine(p, r, sc) {
    const m = sc.macros || {}, ps = m.perServing || {}, srvWord = m.srvKnown ? 'per serving' : (p._whole ? 'per typical serving' : 'per 100 g');
    const sugarSrv = m.srvKnown ? ps.sugars : (m.per100 || {}).sugars;
    if (p._whole || r.whole) {
      const a = 'A whole food. Nothing added.';
      if (ps.protein >= 10) return `${a} ${Math.round(ps.protein)} g of protein ${srvWord}.`;
      if (ps.fiber >= 3) return `${a} ${Math.round(ps.fiber)} g of fiber ${srvWord}.`;
      return `${a} ${BAND_LINES[sc.band.name] || ''}`.trim();
    }
    const gs = groupsFor(r).filter(g => g && g.est > 0), tot = {};
    gs.forEach(g => { const t = gType(g.name); if (t && t !== 'other') tot[t] = (tot[t] || 0) + g.est; });
    const ts = Object.entries(tot).sort((a, b) => b[1] - a[1]);
    let s1 = '', byType = false;
    const g00 = gs.slice().sort((x, y) => y.est - x.est)[0];
    if (g00 && gType(g00.name) === 'other' && g00.est >= 40 && (!ts[0] || g00.est > ts[0][1])) {
      // the namesake ingredient really is the biggest part (Lay's: potatoes); say so, then the next biggest thing
      const t = ts[0] && ts[0][1] >= 12 ? `${Math.round(ts[0][1])}% is ${ts[0][0]}.` : (BAND_LINES[sc.band.name] || '');
      return `Mostly ${g00.name.toLowerCase()}. ${t}`.trim();
    }
    if (ts[0] && ts[0][1] >= 20) { byType = true; s1 = ts[1] && ts[1][1] >= 12 ? `Mostly ${ts[0][0]} and ${ts[1][0]}.` : `Mostly ${ts[0][0]}.`; }
    else if (gs[0]) s1 = `Mostly ${gs[0].name.toLowerCase()}.`;
    let s2 = '';
    const g0 = gs[0];
    if (byType && g0 && ['other', 'whole grain', 'dairy'].includes(gType(g0.name)) && g0.est < 45 && g0.est >= 15 && !/water/i.test(g0.name)) s2 = `Only ${Math.round(g0.est)}% is ${g0.name.toLowerCase()}.`;
    else if (sugarSrv != null && sugarSrv >= 10) s2 = `${Math.round(sugarSrv)} g of sugar ${m.srvKnown ? 'per serving' : 'per 100 g'}.`;
    else if (ps.protein >= 10 && m.srvKnown) s2 = `${Math.round(ps.protein)} g of protein per serving.`;
    else s2 = BAND_LINES[sc.band.name] || '';
    return [s1, s2].filter(Boolean).join(' ');
  }
  function plainReason(rs, r) {
    let l = rs.label;
    if (/NOVA/.test(l)) return /NOVA 4/.test(l) ? 'Heavily processed' : /NOVA 3/.test(l) ? 'Processed' : 'Lightly processed';
    if (/^Emulsifier/.test(l)) return l.split(' · ')[0];
    if (/^Refined seed oil/.test(l)) { const oil = groupsFor(r).filter(g => gType(g.name) === 'oil').reduce((a, g) => a + g.est, 0); return oil >= 3 ? `${Math.round(oil)}% vegetable oil` : 'Refined seed oil'; }
    if (/^High sodium/.test(l)) return 'High in salt · ' + l.split(' · ')[1];
    return l;
  }
  function macReason(x) { return String(x.label).replace(/ · .*$/, ''); }
  function renderWhy(sc, r) {
    const m = sc.macros, mok = m && m.ok, ul = $('whyList'); ul.innerHTML = '';
    const top = (arr, n) => arr.filter(x => x.label).sort((a, b) => Math.abs(b.pts) - Math.abs(a.pts)).slice(0, n);
    const lrs = top(sc.down.concat(sc.up), 3), mrs = mok ? top(m.reasons || [], 3) : [];
    const add = (x, tag, txt) => { const li = document.createElement('li'); li.className = x.pts > 0 ? 'up' : x.pts < 0 ? 'down' : ''; if (tag) { const t = document.createElement('b'); t.textContent = tag + ' '; li.appendChild(t); } li.appendChild(document.createTextNode(txt)); ul.appendChild(li); };
    const split = mok && Math.abs(sc.score - m.score) >= 25;
    if (split) {
      $('whyH').textContent = 'Why the scores split';
      lrs.slice(0, 2).forEach(x => add(x, 'Longevity', plainReason(x, r)));
      mrs.slice(0, 2).forEach(x => add(x, 'Macros', macReason(x)));
      return;
    }
    const useM = mok && m.score < sc.score;
    $('whyH').textContent = 'Why ' + (useM ? 'Macros ' + m.score : 'Longevity ' + sc.score);
    const rs = useM ? mrs : lrs;
    if (!rs.length) rs.push({ pts: 0, label: 'Nothing notable either way' });
    rs.forEach(x => add(x, '', useM ? macReason(x) : plainReason(x, r)));
  }
  let macBasis = 'srv';
  function fmtMac(v) { if (v == null || !isFinite(v)) return '–'; return Math.abs(v) >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10); }
  function chipEl(c, cls) { const s = document.createElement('span'); s.className = (cls || 'rchip mch') + ' ' + c.kind; s.textContent = c.label; return s; }
  function renderMacros(sc) {
    const m = sc && sc.macros, miss = $('macroMiss'), block = $('macroBlock'), chips = $('macroChips'), det = $('macroDetail'), list = $('macroReasons');
    chips.innerHTML = ''; if (list) list.innerHTML = '';
    const mp = $('macroProg'); mp.style.transition = 'none'; mp.style.strokeDashoffset = 590.6;
    if (!m || !m.ok) {
      $('macroNum').textContent = '–'; $('macroBand').textContent = 'Incomplete';
      { const T = tone('#9a9aa2'); $('macroCol').style.setProperty('--tone', T.c); $('macroCol').style.setProperty('--soft', T.s); }
      miss.hidden = false; block.hidden = true; if (det) det.hidden = true; return;
    }
    miss.hidden = true; block.hidden = false; if (det) det.hidden = false;
    const col = m.band.color, T = tone(col);
    $('macroCol').style.setProperty('--tone', T.c); $('macroCol').style.setProperty('--soft', T.s);
    $('macroBand').textContent = m.band.name;
    m.chips.forEach(c => chips.appendChild(chipEl(c)));
    const split = m.split, bar = $('macSplit');
    if (split) {
      bar.hidden = false; bar.querySelector('.p').style.width = (split.protein * 100).toFixed(1) + '%'; bar.querySelector('.c').style.width = (split.carbs * 100).toFixed(1) + '%'; bar.querySelector('.f').style.width = (split.fat * 100).toFixed(1) + '%';
      const pct = k => Math.round((split[k] || 0) * 100);
      $('macLeg').textContent = 'P ' + pct('protein') + '% · C ' + pct('carbs') + '% · F ' + pct('fat') + '%';
    } else { bar.hidden = true; $('macLeg').textContent = ''; }
    $('mac100').textContent = 'Per 100 ' + (m.unit || 'g');
    $('macSrv').classList.toggle('on', macBasis === 'srv'); $('mac100').classList.toggle('on', macBasis === '100');
    $('macSrv').setAttribute('aria-selected', macBasis === 'srv' ? 'true' : 'false');
    $('mac100').setAttribute('aria-selected', macBasis === '100' ? 'true' : 'false');
    const use = macBasis === '100' ? m.per100 : m.perServing;
    const row = $('macRow'); row.innerHTML = '';
    [['kcal','kcal'],['protein','Prot'],['carbs','Carbs'],['fat','Fat'],['sugars','Sugar'],['fiber','Fiber']].forEach(([k, l]) => {
      const d = document.createElement('div'); d.innerHTML = '<b></b><i></i>'; d.querySelector('b').textContent = fmtMac(use[k]); d.querySelector('i').textContent = l; row.appendChild(d);
    });
    const whole = current && current.p && current.p._whole; const note = macBasis === '100' ? ('Per 100 ' + (m.unit || 'g')) : (((m.srvKnown && !whole) ? 'Label serving' : 'Typical serving') + ' · ' + Math.round(m.srv) + ' ' + (m.unit || 'g'));
    $('macNote').textContent = note;
    if (list) m.reasons.forEach(r => {
      const li = document.createElement('li');
      li.innerHTML = `<span class="pts ${r.pts > 0 ? 'up' : 'down'}">${r.pts > 0 ? '+' : ''}${r.pts}</span><div><div class="rlabel"></div><div class="rdetail"></div></div>`;
      li.querySelector('.rlabel').textContent = r.label; li.querySelector('.rdetail').textContent = r.detail || '';
      list.appendChild(li);
    });
  }
  $('macSrv').addEventListener('click', () => { macBasis = 'srv'; if (current && current.sc) renderMacros(current.sc); });
  $('mac100').addEventListener('click', () => { macBasis = '100'; if (current && current.sc) renderMacros(current.sc); });

  // goal scores (smaller, under the big longevity ring): one card per selected goal
  const GNAME = { muscle: 'Build muscle', weight: 'Lose weight', pregnancy: 'Pregnancy', longevity: 'Longevity' };
  function renderGoal() {
    const goals = XRayProfile.effective(), body = goals.filter(g => g !== 'longevity');
    const wrap = $('goalCards'), det = $('goalDetail'); wrap.innerHTML = ''; det.innerHTML = '';
    renderSwaps(goals); renderGoalLine();
    if (!current || !current.sc || !body.length) { wrap.hidden = true; det.hidden = true; return; }
    wrap.hidden = false; det.hidden = false;
    body.forEach(g => goalCard(g, wrap, det));
  }
  function goalCard(goal, wrap, det) {
    const sc = current.sc, card = $('goalTpl').content.firstElementChild.cloneNode(true); wrap.appendChild(card);
    const ring = card.querySelector('.goalring'), prog = card.querySelector('.prog'), num = card.querySelector('.gnum'), kicker = card.querySelector('.kicker'), bandEl = card.querySelector('.goalband'), chips = card.querySelector('.rchips');
    const h = document.createElement('h4'), list = document.createElement('ul'); list.className = 'reasons'; det.append(h, list);
    const chip = (txt, cls) => { const c = document.createElement('span'); c.className = 'rchip ' + cls; c.textContent = txt; chips.appendChild(c); };
    const addRow = (pts, label, detail, cls) => { const li = document.createElement('li'); li.innerHTML = `<span class="pts ${cls || (pts > 0 ? 'up' : 'down')}"></span><div><div class="rlabel"></div><div class="rdetail"></div></div>`; li.querySelector('.pts').textContent = pts === '' ? '•' : (pts > 0 ? '+' : '') + pts; li.querySelector('.rlabel').textContent = label; li.querySelector('.rdetail').textContent = detail || ''; list.appendChild(li); };
    if (goal === 'pregnancy') {
      const L = sc.pregLens, col = tone(L.level === 'red' ? '#ff453a' : L.level === 'amber' ? '#ffb340' : '#30d158').c;
      ring.classList.add('emoji'); num.textContent = L.level === 'red' ? '⛔' : L.level === 'amber' ? '⚠️' : '✅'; prog.style.strokeDashoffset = 0; ring.style.setProperty('--gc', col);
      kicker.textContent = 'Pregnancy lens'; bandEl.textContent = L.label; bandEl.style.color = col;
      L.flags.slice(0, 3).forEach(f => chip(f.short, f.level === 'red' ? 'down' : 'amb')); L.credits.slice(0, 4).forEach(f => chip('+ ' + f.short, 'cr'));
      if (!L.flags.length && !L.credits.length) chip('No flags found', 'up');
      h.textContent = 'Pregnancy lens · general info';
      L.flags.forEach(f => addRow('', f.text + (f.src ? ' · ' + f.src : ''), '', 'down'));
      L.credits.forEach(f => addRow('+', f.text, '', 'up'));
      if (!L.flags.length && !L.credits.length) addRow('', 'No common pregnancy flags found', 'Not medical advice. Check with your provider.');
      list.querySelectorAll('.pts').forEach(p => { if (p.textContent === '•') p.textContent = '!'; });
      return;
    }
    const g = sc.goals && sc.goals[goal], name = GNAME[goal];
    kicker.textContent = name + ' score';
    if (!g) { num.textContent = '–'; bandEl.textContent = 'No nutrition data'; bandEl.style.color = tone('#9a9aa2').c; h.textContent = name + ' score'; addRow('', 'Not enough nutrition data on this product to score it.', ''); return; }
    ring.style.setProperty('--gc', tone(g.band.color).c); num.textContent = g.score; bandEl.textContent = g.band.name; bandEl.style.color = tone(g.band.color).c;
    requestAnimationFrame(() => requestAnimationFrame(() => { prog.style.strokeDashoffset = 263.9 * (1 - g.score / 100); }));
    g.reasons.slice(0, 2).forEach(r => chip((r.pts > 0 ? '↑ ' : '↓ ') + r.label.split(' · ')[0], r.pts > 0 ? 'up' : 'down'));
    h.textContent = name + ' score · per ' + g.srvTxt;
    g.reasons.forEach(r => addRow(r.pts, r.label, r.detail));
  }
  // one plain sentence about the product for ALL selected goals together (scores are unchanged; this only reads them)
  function goalLineText(sc) {
    const goals = XRayProfile.effective().filter(g => g !== 'longevity'); if (!goals.length || !sc) return '';
    const gm = sc.goals && sc.goals.muscle, gw = sc.goals && sc.goals.weight, bits = [], names = goals.map(g => ({ muscle: 'muscle', weight: 'weight loss', pregnancy: 'pregnancy' }[g])).join(' + ');
    const m = sc.macros && sc.macros.ok ? sc.macros : null, ppk = (gm && gm.protPer100kcal != null) ? gm.protPer100kcal : (gw && gw.protPer100kcal);
    if (goals.includes('muscle') && goals.includes('weight')) {
      if (ppk == null) return `For ${names}: not enough nutrition data to judge protein per calorie.`;
      const t = ppk >= 10 ? 'high' : ppk >= 6 ? 'moderate' : 'low';
      bits.push(`${ppk.toFixed(1)} g protein per 100 kcal is ${t} for muscle + weight loss`);
      if (m && m.perServing && m.perServing.kcal != null) bits.push(`${Math.round(m.perServing.kcal)} kcal and ${Math.round(m.perServing.protein || 0)} g protein per ${m.srvKnown ? 'serving' : Math.round(m.srv) + ' ' + m.unit}`);
    } else if (goals.includes('muscle') && gm) bits.push(`${Math.round(gm.protServing)} g protein per ${gm.srvTxt} (${gm.protPer100kcal.toFixed(1)} g per 100 kcal)`);
    else if (goals.includes('weight') && gw) bits.push(`${Math.round(gw.kcal100)} kcal per 100 ${m ? m.unit : 'g'}${gw.protPer100kcal >= 6 ? ', with decent protein for the calories' : ''}`);
    if (goals.includes('pregnancy')) { const L = sc.pregLens; bits.push(L.level === 'green' ? 'no common pregnancy flags' : L.flags.slice(0, 2).map(f => f.short.toLowerCase()).join(' and ') + ' flagged for pregnancy'); }
    return bits.length ? `For ${names}: ${bits.join('; ')}.` : '';
  }
  function renderGoalLine() { const el = $('goalLine'), t = current && current.sc ? goalLineText(current.sc) : ''; el.textContent = t; el.hidden = !t; }

  // ---------- similar products + healthier swaps ----------
  const FOOD_GROUPS = [['salmon', 'sardines', 'tuna', 'swordfish', 'eggs', 'chicken', 'beef', 'yogurt'], ['blueberries', 'strawberries', 'raspberries', 'apple', 'banana', 'avocado'], ['broccoli', 'spinach', 'kale', 'cauliflower', 'brussels', 'sweetpotato', 'mushrooms', 'tomato', 'garlic', 'kimchi'], ['lentils', 'chickpeas', 'blackbeans', 'quinoa', 'oats', 'rice'], ['almonds', 'walnuts', 'chia', 'evoo', 'darkchoc']];
  let swapsJson = null, simSeq = 0;
  const loadSwapsJson = () => swapsJson || (swapsJson = fetch('lib/swaps.json?v=11.0').then(r => r.json()).catch(() => ({})));
  function sbadge(s) { const [n, c] = bandOf(s), T = tone(c); const b = document.createElement('span'); b.className = 'sbadge'; b.style.setProperty('--c', T.c); b.style.setProperty('--s', T.s); b.innerHTML = '<b></b><i></i>'; b.querySelector('b').textContent = s; b.querySelector('i').textContent = n; return b; }
  function thumbEl(it) {
    const th = document.createElement('span'); th.className = 'th';
    if (it.food) { th.textContent = it.emoji || '🥗'; return th; }
    // no photo: a plain tile with the brand's first letter instead of a shopping cart
    const tile = () => { th.classList.add('tile'); th.textContent = ((it.brand || it.name || '?').trim()[0] || '?').toUpperCase(); };
    if (it.img) { const i = new Image(); i.loading = 'lazy'; i.alt = ''; i.referrerPolicy = 'no-referrer'; i.onerror = () => { i.remove(); tile(); }; i.src = it.img; th.appendChild(i); } else tile();
    return th;
  }
  const openItem = it => { if (it.food) openFood(it.food); else lookup(it.code); };
  function renderSwaps(goal) {
    const d = current && current.simData, sw = $('swapCard'), sm = $('simCard');
    if (!d) return; const goals = goal ? XRaySimilar.goalList(goal) : XRayProfile.effective();
    const one = goals.length === 1 ? goals[0] : null, gv = one === 'muscle' ? 'muscle' : one === 'weight' ? 'weight' : 'longevity';
    // similar row
    const row = $('simRow'); row.innerHTML = '';
    d.similar.forEach(it => { const b = document.createElement('button'); b.type = 'button'; b.className = 'scard press'; b.innerHTML = '<span class="nm"></span><span class="br"></span><span class="mchips"></span>'; const th = thumbEl(it); th.appendChild(sbadge(it.score)); if (it.macro != null) { const n = document.createElement('span'); n.className = 'nbadge-sm'; const [, c] = macroBandPair(it.macro); n.style.setProperty('--c', tone(c).c); n.innerHTML = '<b></b> Macros'; n.querySelector('b').textContent = it.macro; th.appendChild(n); } b.prepend(th); b.querySelector('.nm').textContent = it.name; b.querySelector('.br').textContent = it.brand || ''; (it.mChips || []).slice(0, 2).forEach(c => b.querySelector('.mchips').appendChild(chipEl(c, 'cchip'))); b.addEventListener('click', () => { haptic(); openItem(it); }); row.appendChild(b); });
    sm.hidden = !d.similar.length;
    // swaps
    const list = $('swapList'); list.innerHTML = ''; const swaps = XRaySimilar.partition(d.cur, d.pool, goals);
    $('swapH').textContent = !one ? 'Better for your goals' : one === 'muscle' ? 'Better for building muscle' : one === 'weight' ? 'Better for losing weight' : one === 'pregnancy' ? 'Pregnancy-friendlier swaps' : 'Healthier swaps';
    $('swapSub').textContent = one === 'longevity' ? 'Higher score, same category' : !one ? 'Scored for all of: ' + goals.map(g => GNAME[g]).join(' + ') : 'Scored for your goal';
    swaps.forEach(it => {
      const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.className = 'swap press';
      b.innerHTML = '<span class="tx"><span class="nm"></span><span class="br"></span><span class="why"></span><span class="mchips"></span></span><span class="sc"><span class="dl"></span><span class="gs"></span></span>';
      b.prepend(thumbEl(it)); b.querySelector('.nm').textContent = it.name; b.querySelector('.br').textContent = [it.brand, it.qty].filter(Boolean).join(' · '); b.querySelector('.why').textContent = [...new Set(String(it.why || '').split(' · '))].join(' · ');
      (it.mChips || []).slice(0, 2).forEach(c => b.querySelector('.mchips').appendChild(chipEl(c, 'cchip')));
      if (it.macro != null) { const g = b.querySelector('.gs'); g.textContent = (g.textContent ? g.textContent + ' · ' : '') + 'Macros ' + it.macro; }
      const sc = b.querySelector('.sc'); sc.prepend(sbadge(it.score)); b.querySelector('.dl').textContent = '+' + it.delta + (!one || one === 'longevity' || one === 'pregnancy' ? '' : ' ' + (gv === 'muscle' ? 'muscle' : 'weight'));
      { const parts = []; if (goals.includes('muscle') && it.muscle != null) parts.push('💪 ' + it.muscle); if (goals.includes('weight') && it.weight != null) parts.push('⚖️ ' + it.weight); if (parts.length) b.querySelector('.gs').textContent = parts.join(' · '); }
      b.addEventListener('click', () => { haptic(); openItem(it); }); li.appendChild(b); list.appendChild(li);
    });
    renderBestSwap(swaps[0], one);
    let note = sw.querySelector('.simnote'); if (note) note.remove();
    if (!swaps.length && current.sc && current.sc.score >= 70 && d.ready) { const p = document.createElement('p'); p.className = 'simnote'; p.textContent = 'Already near the top of its category. Nothing meaningfully better to suggest.'; sw.appendChild(p); sw.hidden = false; $('swapSub').textContent = ''; }
    else sw.hidden = !swaps.length;
    let src = sw.querySelector('.simsrc'); if (!src && (swaps.length || d.similar.length)) { src = document.createElement('p'); src.className = 'simsrc'; src.textContent = d.src; sw.appendChild(src); } else if (src) src.textContent = d.src;
  }
  function renderBestSwap(it, one) {
    const b = $('bestSwap'); b.innerHTML = '';
    if (!it) { b.hidden = true; return; }
    b.innerHTML = '<span class="bk">Better pick</span><span class="bmain"><span class="tx"><span class="nm"></span><span class="why"></span></span><span class="sc"><span class="dl"></span></span></span>';
    b.querySelector('.bmain').prepend(thumbEl(it)); b.querySelector('.nm').textContent = it.name + (it.brand && !/whole food/i.test(it.brand) ? ' · ' + it.brand : '');
    b.querySelector('.why').textContent = [...new Set(String(it.why || '').split(' · '))].join(' · ');
    b.querySelector('.sc').prepend(sbadge(it.score)); b.querySelector('.dl').textContent = '+' + it.delta + (!one || one === 'longevity' || one === 'pregnancy' ? '' : ' ' + (one === 'muscle' ? 'muscle' : 'weight'));
    b.onclick = () => { haptic(); openItem(it); };
    b.hidden = false;
  }
  // Live similar/swaps cost ~15 Open Food Facts requests, and OFF rate-limits each device, so they only load
  // once the person scrolls near them. Library and whole-food results use bundled data and load at once.
  let simIO = null;
  function whenNear(el) {
    if (simIO) { simIO.disconnect(); simIO = null; }
    return new Promise(res => {
      if (!el || typeof IntersectionObserver === 'undefined') return res();
      simIO = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { simIO.disconnect(); simIO = null; res(); } }, { rootMargin: '0px 0px 500px 0px' });
      simIO.observe(el);
    });
  }
  async function loadSimilar() {
    const my = ++simSeq, cur = current; $('swapCard').hidden = true; $('simCard').hidden = true; if (simIO) { simIO.disconnect(); simIO = null; } if (!cur) return;
    try {
      const p = cur.p, curM = XRaySimilar.metrics(p, cur.sc); let data = null;
      if (p._whole) {
        const grp = FOOD_GROUPS.find(g => g.includes(p._food.id)) || [];
        const items = grp.filter(id => id !== p._food.id).map(id => { const f = XRayFoods.FOODS.find(x => x.id === id), fp = XRayFoods.toProduct(f); const m = XRaySimilar.metrics(fp, XRayScore.score(fp, XRayFoods.composition(f))); m.food = id; m.emoji = f.emoji; m.name = f.name; m.brand = 'Whole food'; m.qty = ''; return m; });
        data = { cur: curM, similar: items.slice(0, 6), pool: items, ready: true, src: 'Typical composition · USDA FoodData Central' };
      } else {
        const lib = cur.opt && cur.opt.lib; const sj = lib ? await loadSwapsJson() : null; const ent = sj && sj[lib.key];
        if (ent) {
          const items = ent.items.map(x => Object.assign({}, x));
          data = { cur: curM, similar: items.filter(x => x.kind === 'sim').slice(0, 6), pool: items.filter(x => x.kind === 'swap'), ready: true, src: 'Real Open Food Facts products · scored with the same rubric' };
        } else {
          await whenNear($('simSentinel'));
          if (my !== simSeq || current !== cur) return;
          $('simCard').hidden = false; $('simRow').innerHTML = '<p class="simload">Finding similar products…</p>';
          const r = await XRaySimilar.build(p, curM, XRayProfile.effective(), { XRay, XRayScore });
          data = { cur: curM, similar: r.similar, pool: r.pool || [], ready: true, src: 'Real Open Food Facts products in the same category · scored with the same rubric' };
        }
      }
      if (my !== simSeq || current !== cur) return;
      cur.simData = data; renderSwaps();
    } catch (e) { if (my === simSeq) { $('simCard').hidden = true; $('swapCard').hidden = true; } }
  }
  function shade(hex) { const n = parseInt(hex.slice(1), 16); const f = c => Math.max(0, Math.min(255, Math.round(c * 0.78))); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(f).map(v => v.toString(16).padStart(2, '0')).join(''); }
  function countUp(el, to) {
    const t0 = performance.now(), d = 1100;
    const step = t => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function showDetails(p, r) {
    $('warnings').innerHTML = '';
    (r.warnings || []).forEach(w => { const d = document.createElement('div'); d.className = 'warn'; d.textContent = '⚠ ' + w; $('warnings').appendChild(d); });
    const tb = $('table').querySelector('tbody'); tb.innerHTML = '';
    if (r.whole) {
      $('confLine').textContent = 'Typical composition per 100 g from approximate USDA FoodData Central values.';
      r.groups.forEach(g => { const tr = document.createElement('tr'); tr.innerHTML = '<td></td><td></td><td>—</td>'; tr.children[0].textContent = g.name; tr.children[1].textContent = g.est.toFixed(1) + ' g'; tb.appendChild(tr); });
      $('method').textContent = ''; $('offLink').classList.add('hidden'); return;
    }
    const span = r.groups[0] ? ` Top ingredient likely ${Math.round(r.groups[0].lo)}–${Math.round(r.groups[0].hi)}%.` : '';
    $('confLine').textContent = `Confidence: ${r.confidence}.${span} Ranges are the middle 80% of compositions consistent with the label.`;
    r.items.forEach(it => {
      const tr = document.createElement('tr');
      const nm = document.createElement('td'); nm.textContent = it.name; nm.className = 'tapname'; nm.addEventListener('click', () => openIngredient(it.name));
      if (it.fixed != null) { const b = document.createElement('span'); b.className = 'badge'; b.textContent = 'on label'; nm.appendChild(b); }
      const e = document.createElement('td'); e.textContent = it.est < 1 ? '<1%' : it.est.toFixed(it.est < 10 ? 1 : 0) + '%';
      const rg = document.createElement('td'); rg.textContent = it.fixed != null ? '—' : `${it.lo.toFixed(1)}–${it.hi.toFixed(1)}%`;
      tr.append(nm, e, rg); tb.appendChild(tr);
    });
    const fit = (r.fit || []).map(f => `${f.label} ${f.target.toFixed(1)} g (model ${f.model.toFixed(1)})`).join(', ');
    $('method').textContent = `Ingredients are listed heaviest-first, so every estimate respects that order, any % printed on the label, and typical caps for additives. Nutrition facts per 100 g${p._fromLabel ? ' (converted from your label)' : ''}${fit ? ': ' + fit + ',' : ''} pull the estimate toward compositions that match.${r.hasNutrition ? '' : ' Little nutrition data here, so it leans on ingredient order alone.'}`;
    const a = $('offLink'); a.classList.toggle('hidden', !!p._fromLabel); a.href = `https://world.openfoodfacts.org/product/${p.code}`;
  }


  // ---------- v10: yes/no checklist (real ingredient + nutrition data only), tap a row to expand ----------
  const ICK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const IX = '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/></svg>';
  const IQ = '<svg viewBox="0 0 24 24"><path d="M12 6v8M12 18.5v.01" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/></svg>';
  function renderChecklist(p, result, sc) {
    const ul = $('checkList'); ul.innerHTML = '';
    let rows = [];
    try { rows = XRayScore.checklist(p, result, sc); } catch (e) { console.warn('checklist', e); }
    // your allergens (from the profile), using the same matcher as the allergy card
    const prof = XRayProfile.get(), mine = (prof.allergies || []).length + (prof.customAllergies || []).length;
    if (!mine) rows.push({ key: 'allergy', label: 'Your allergens', good: null, value: 'Set up', detail: 'Tell us what you are allergic to and we flag it on every scan.', action: 'Add allergies' });
    else {
      const al = XRayProfile.check(p, result).filter(x => x.kind === 'allergy');
      const red = al.filter(x => x.level === 'red'), amb = al.filter(x => x.level === 'amber');
      const short = t => t.replace(/^(Contains|May contain|Has) /i, '');
      if (red.length) rows.push({ key: 'allergy', label: 'Your allergens', good: false, value: short(red[0].text).replace(/^\w/, c => c.toUpperCase()) + (red.length > 1 ? ' +' + (red.length - 1) : ''), detail: al.map(x => x.text).join(' · ') + '. We check the listed ingredients and allergen tags. Always read the label.', action: 'Edit' });
      else if (amb.length) rows.push({ key: 'allergy', label: 'Your allergens', good: false, value: 'May contain', detail: amb.map(x => x.text).join(' · ') + ' (cross-contact warning on the label).', action: 'Edit' });
      else rows.push({ key: 'allergy', label: 'Your allergens', good: true, value: 'None', detail: 'None of your allergens in the listed ingredients or allergen tags. We can miss things, so always read the label.', action: 'Edit' });
    }
    rows.forEach((r, i) => {
      const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.className = 'ckrow'; b.setAttribute('aria-expanded', 'false');
      const cls = r.good === true ? 'good' : r.good === false ? 'bad' : 'unk';
      b.innerHTML = `<span class="cl"></span><span class="ckpill ${cls}"><i>${r.good === true ? ICK : r.good === false ? IX : IQ}</i><span></span></span><svg class="ckchev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      b.querySelector('.cl').textContent = r.label; b.querySelector('.ckpill span').textContent = r.value;
      const det = document.createElement('div'); det.className = 'ckdet'; det.hidden = true; det.id = 'ck-' + r.key; b.setAttribute('aria-controls', det.id);
      det.textContent = r.detail + ' ';
      if (r.action) { const a = document.createElement('button'); a.type = 'button'; a.className = 'link'; a.textContent = r.action; a.addEventListener('click', e => { e.stopPropagation(); openProfile(); }); det.appendChild(a); }
      b.addEventListener('click', () => { haptic(); const on = det.hidden; det.hidden = !on; b.setAttribute('aria-expanded', on ? 'true' : 'false'); });
      li.appendChild(b); li.appendChild(det); ul.appendChild(li);
    });
    $('checkCard').hidden = !rows.length;
  }
  // ---------- personal alerts ----------
  function renderPersonal(p, result) {
    const card = $('personal'), prof = XRayProfile.get();
    let alerts = XRayProfile.check(p, result);
    const preg = (XRayProfile.get().goals.includes('pregnancy') && current && current.sc) ? current.sc.pregnancy.filter(f => f.level !== 'green').map(f => ({ level: f.level, text: f.short, emoji: '🤰' })) : [];
    const hasCaf = alerts.some(x => /caffeine|cocoa|coffee|tea|cola/i.test(x.text));
    alerts = alerts.concat(preg.filter(x => !(hasCaf && /caffeine/i.test(x.text))));
    card.classList.remove('red', 'amber', 'ok');
    if (!XRayProfile.hasFlags(prof) && !alerts.length) { card.hidden = true; return; }
    card.hidden = false;
    const box = $('pAlerts'); box.innerHTML = '';
    if (!alerts.length) alerts = [{ level: 'green', text: 'None of your flags in the listed ingredients', emoji: '✓' }];
    const red = alerts.some(a => a.level === 'red'), amber = alerts.some(a => a.level === 'amber');
    card.classList.add(red ? 'red' : amber ? 'amber' : 'ok');
    alerts.forEach(a => { const c = document.createElement('span'); c.className = 'alert ' + a.level; c.textContent = (a.emoji ? a.emoji + ' ' : '') + a.text; box.appendChild(c); });
    if (red) haptic([30, 60, 30]);
  }

  // ---------- onboarding & profile ----------
  function chipsInto(root) {
    root.querySelectorAll('[data-group]').forEach(g => {
      const grp = g.dataset.group, src = grp === 'allergies' ? XRayProfile.ALLERGENS : grp === 'sens' ? XRayProfile.SENS : grp === 'goal' ? XRayProfile.FOCUS : XRayProfile.GOALS;
      g.innerHTML = '';
      if (grp === 'goal') {
        const sel = () => (draft.focus && draft.focus.length ? draft.focus : ['longevity']);
        const paint = () => g.querySelectorAll('.tgl').forEach(x => { const v = sel().includes(x.dataset.id); x.setAttribute('aria-pressed', v); x.setAttribute('aria-checked', v); });
        src.forEach(o => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'tgl press'; b.dataset.id = o.id; b.setAttribute('role', 'checkbox');
          b.innerHTML = '<span class="e"></span><span class="tx"><span class="l"></span><span class="d"></span></span><span class="chk"></span>';
          b.querySelector('.e').textContent = o.emoji; b.querySelector('.l').textContent = o.label; b.querySelector('.d').textContent = o.desc;
          b.addEventListener('click', () => {
            haptic(); const cur = (draft.focus || []).slice(), on = !cur.includes(o.id);
            draft.focus = on ? cur.concat(o.id) : cur.filter(x => x !== o.id);
            draft.goal = draft.focus.find(x => x !== 'longevity') || 'longevity'; draft.goals = draft.focus.filter(x => x !== 'longevity'); paint();
          });
          g.appendChild(b);
        });
        paint(); return;
      }
      src.forEach(o => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'tgl press';
        b.innerHTML = '<span class="e"></span><span class="l"></span>'; b.querySelector('.e').textContent = o.emoji; b.querySelector('.l').textContent = o.label;
        b.setAttribute('aria-pressed', draft[grp].includes(o.id));
        b.addEventListener('click', () => { haptic(); const on = !draft[grp].includes(o.id); draft[grp] = on ? draft[grp].concat(o.id) : draft[grp].filter(x => x !== o.id); b.setAttribute('aria-pressed', on); });
        g.appendChild(b);
      });
    });
    root.querySelectorAll('[data-custom]').forEach(f => {
      f.onsubmit = e => { e.preventDefault(); const inp = f.querySelector('input'), v = inp.value.trim(); if (!v) return; const k = f.dataset.custom; if (!draft[k].includes(v)) draft[k] = draft[k].concat(v); inp.value = ''; haptic(); renderCustoms(root); };
    });
    renderCustoms(root);
  }
  function renderCustoms(root) {
    root.querySelectorAll('[data-customs]').forEach(c => {
      const k = c.dataset.customs; c.innerHTML = '';
      draft[k].forEach(v => { const b = document.createElement('button'); b.type = 'button'; b.className = 'custom press'; b.innerHTML = '<span></span><b>✕</b>'; b.firstChild.textContent = v; b.onclick = () => { draft[k] = draft[k].filter(x => x !== v); renderCustoms(root); }; c.appendChild(b); });
    });
  }
  function commitProfile() { if (!draft) draft = XRayProfile.get(); draft.done = true; XRayProfile.save(draft); updateAvatar(); if (current) { renderPersonal(current.p, current.result); renderChecklist(current.p, current.result, current.sc); renderGoal(); $('pregCard').hidden = !XRayProfile.wantsPregnancy() || XRayProfile.get().goal === 'pregnancy'; } }
  function updateAvatar() { const p = XRayProfile.get(); $('avDot').hidden = !(XRayProfile.hasFlags(p) || p.goals.length); }
  function startOnboarding(at) {
    draft = XRayProfile.get(); const ob = $('onboard'); ob.hidden = false; chipsInto(ob);
    const sl = $('slides'), dots = [...$('dots').children], next = $('obNext');
    const idx = () => Math.round(sl.scrollLeft / sl.clientWidth);
    const sync = () => { const i = idx(); dots.forEach((d, j) => d.classList.toggle('on', j === i)); next.textContent = i === 0 ? 'Get started' : i === 3 ? 'Done' : 'Next'; };
    sl.onscroll = () => requestAnimationFrame(sync); sl.scrollLeft = (at || 0) * sl.clientWidth; sync();
    next.onclick = () => { haptic(); const i = idx(); if (i >= 3) finishOnboarding('setup_done'); else sl.scrollTo({ left: (i + 1) * sl.clientWidth, behavior: 'smooth' }); };
  }
  function finishOnboarding(ev) { lsSet('xray.ob.seen', '1'); commitProfile(); $('onboard').hidden = true; if (ev) XRayStats.track(ev); $('setupCard').hidden = true; }
  $('obSkip').addEventListener('click', () => { haptic(); finishOnboarding('setup_skipped'); });
  function openProfile() { draft = XRayProfile.get(); chipsInto($('profileSheet')); openSheet('profileSheet'); }
  $('profileOpen').addEventListener('click', openProfile);
  $('editPrefs').addEventListener('click', openProfile);
  $('profileDone').addEventListener('click', () => { closeSheet(); haptic(20); });

  // ---------- my foods: history, favorites, pantry (all in localStorage on this device) ----------
  const HKEY = 'xray.hist.v1', FKEY = 'xray.fav.v1', PKEY = 'xray.pantry.v1', OLDKEY = 'xray.recent.v2', HMAX = 200;
  const KINDS = {
    history:   { key: HKEY, title: 'History',  emoji: '🕘', empty: 'Nothing here yet', text: 'Every product you scan or open shows up here, newest first.', sub: n => `${n} product${n === 1 ? '' : 's'} you looked at, newest first` },
    favorites: { key: FKEY, title: 'Favorites', emoji: '❤️', empty: 'No favorites yet', text: 'Tap the heart on any result to keep it here.', sub: n => `${n} favorite${n === 1 ? '' : 's'}` },
    pantry:    { key: PKEY, title: 'My pantry', emoji: '🧺', empty: 'Your pantry is empty', text: 'On a result, tap “In my pantry” for things you keep at home.', sub: n => `${n} item${n === 1 ? '' : 's'} at home` }
  };
  function readList(key) { try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function writeList(key, l) { try { localStorage.setItem(key, JSON.stringify(l)); return true; } catch (e) { return false; } }
  function migrateOld() {   // v12.0 kept the last 20 in xray.recent.v2; carry them over once
    try { if (localStorage.getItem(HKEY) != null) return; const old = JSON.parse(localStorage.getItem(OLDKEY) || '[]'); if (!Array.isArray(old) || !old.length) return; writeList(HKEY, old.map(x => Object.assign({}, x, { key: x.food ? 'food:' + x.food : x.label ? labelKey(x.label) : x.code }))); } catch (e) {}
  }
  const labelKey = p => { let h = 5381; const t = String((p && p.product_name) || '') + '|' + String((p && p.ingredients_text) || ''); for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return 'label:' + h.toString(36); };
  const getRecent = () => readList(HKEY);
  function makeEntry(p, sc, img) {
    const m = sc.macros && sc.macros.ok ? sc.macros : null, t = Date.now();
    return { key: p._food ? 'food:' + p._food.id : p._fromLabel ? labelKey(p) : p.code,
      code: p.code, name: p.product_name || 'Label scan', brand: p._whole ? 'Whole food' : (p.brands || '').split(',')[0].trim(),
      score: sc.score, color: sc.band.color, band: sc.band.name, macro: m ? m.score : null, mcolor: m ? m.band.color : null, mband: m ? m.band.name : null,
      emoji: p._emoji || null, thumb: p._fromLabel ? null : (p.image_front_small_url || (/^lib\//.test(p.image_front_url || '') ? p.image_front_url : null) || (img && img.src && /^https/.test(img.src) ? img.src.replace('.full.jpg', '.200.jpg') : null)),
      t, label: p._fromLabel ? p : null, food: p._food ? p._food.id : null };
  }
  function saveRecent(p, sc, img) {
    try {
      const e = current && current.entry ? current.entry : makeEntry(p, sc, img);
      let l = readList(HKEY).filter(x => x.key !== e.key); l.unshift(e); l = l.slice(0, HMAX);
      if (!writeList(HKEY, l)) writeList(HKEY, l.slice(0, 40));
      // keep favorite / pantry snapshots fresh (scores, photo) when the same product is viewed again
      [FKEY, PKEY].forEach(k => { const L = readList(k); if (L.some(x => x.key === e.key)) writeList(k, L.map(x => x.key === e.key ? Object.assign({}, e, { saved: x.saved }) : x)); });
    } catch (err) {}
    renderRecent();
  }
  const inList = (key, k) => readList(key).some(x => x.key === k);
  function toggleSaved(kind) {
    if (!current || !current.entry) return;
    const K = KINDS[kind], e = current.entry; let l = readList(K.key);
    if (l.some(x => x.key === e.key)) { l = l.filter(x => x.key !== e.key); writeList(K.key, l); toast(kind === 'favorites' ? 'Removed from favorites' : 'Removed from your pantry'); }
    else { l.unshift(Object.assign({}, e, { saved: Date.now() })); if (!writeList(K.key, l)) { toast("Couldn't save, this device is out of storage"); return; } toast(kind === 'favorites' ? 'Added to favorites ❤️' : 'Added to your pantry 🧺'); }
    haptic(14); syncSave(); updateTabCounts();
  }
  function syncSave() {
    if (!current || !current.entry) return;
    const f = inList(FKEY, current.entry.key), pa = inList(PKEY, current.entry.key);
    [$('favTop'), $('favBtn')].forEach(b => { b.setAttribute('aria-pressed', String(f)); });
    $('favTop').setAttribute('aria-label', f ? 'Remove from favorites' : 'Add to favorites');
    $('favBtn').querySelector('span').textContent = f ? 'Favorited' : 'Favorite';
    $('pantryBtn').setAttribute('aria-pressed', String(pa)); $('pantryBtn').querySelector('span').textContent = pa ? 'In my pantry' : 'Add to pantry';
  }
  $('favTop').addEventListener('click', () => toggleSaved('favorites')); $('favBtn').addEventListener('click', () => toggleSaved('favorites')); $('pantryBtn').addEventListener('click', () => toggleSaved('pantry'));
  function updateTabCounts() { /* counts are shown in each list's subtitle; the tab bar stays clean */ }
  function ago(t) { const s = (Date.now() - t) / 1000; return s < 60 ? 'Just now' : s < 3600 ? Math.round(s / 60) + 'm ago' : s < 86400 ? Math.round(s / 3600) + 'h ago' : Math.round(s / 86400) + 'd ago'; }
  function openEntry(x) {
    haptic();
    if (x.food) openFood(x.food); else if (x.label) { const r = XRay.estimate(x.label); if (r.ok) present(x.label, r, null); } else lookup(x.code);
  }
  function thumbInto(th, x) {
    th.textContent = '';
    if (x.emoji) th.textContent = x.emoji; else if (x.thumb) { const i = new Image(); i.src = x.thumb; i.alt = ''; i.onerror = () => { i.remove(); th.textContent = x.label ? '🧾' : '🥫'; }; th.appendChild(i); } else th.textContent = x.label ? '🧾' : '🥫';
  }
  function renderRecent() {
    const list = getRecent(), ul = $('recentList'); ul.innerHTML = '';
    $('recentGroup').hidden = !list.length;
    list.slice(0, 10).forEach(x => {
      const li = document.createElement('li'); li.className = 'press';
      li.innerHTML = `<div class="lthumb"></div><div class="ltext"><div class="ltitle"></div><div class="lsc"></div></div>`;
      thumbInto(li.querySelector('.lthumb'), x);
      li.querySelector('.ltitle').textContent = x.name;
      const sc = li.querySelector('.lsc'); sc.textContent = x.score; sc.style.color = tone(x.color).c;
      li.addEventListener('click', () => openEntry(x));
      ul.appendChild(li);
    });
  }
  $('seeAll').addEventListener('click', () => { haptic(); showList('history'); });

  // lists screen
  let editing = false;
  function showList(kind) { listKind = kind; editing = false; renderList(); show('lists'); }
  function sbub(label, score, color) { const T = tone(color), ci = isDark() ? T.c : hexMix(T.c, '#000000', .32); return `<span class="sbub" style="--c:${T.c};--ci:${ci};--s:${T.s}" title="${label}"><b>${score}</b><i>${label}</i></span>`; }
  function renderList() {
    const K = KINDS[listKind], l = readList(K.key), ul = $('myList'); ul.innerHTML = ''; ul.classList.toggle('editing', editing);
    $('listTitle').textContent = K.title; $('listSub').textContent = K.sub(l.length);
    $('listEmpty').hidden = !!l.length; $('emptyEmoji').textContent = K.emoji; $('emptyTitle').textContent = K.empty; $('emptyText').textContent = K.text;
    $('listEdit').hidden = !l.length; $('listEdit').textContent = editing ? 'Done' : 'Edit'; $('listEdit').setAttribute('aria-pressed', String(editing));
    $('listClear').hidden = !(l.length && (editing || listKind === 'history'));
    const sm = $('listSummary');
    if (listKind === 'pantry' && l.length) {
      const avg = Math.round(l.reduce((a, x) => a + (x.score || 0), 0) / l.length), low = l.filter(x => x.score != null && x.score < 40).length;
      sm.hidden = false; sm.innerHTML = `<div class="sbox"><b>${avg}</b><span>Average longevity score</span></div><div class="sbox"><b>${low}</b><span>${low === 1 ? 'item scores' : 'items score'} under 40</span></div>`;
    } else sm.hidden = true;
    l.forEach(x => ul.appendChild(listRow(x, K)));
  }
  function listRow(x, K) {
    const li = document.createElement('li'); li.className = 'mrow';
    const fav = inList(FKEY, x.key), pan = inList(PKEY, x.key);
    li.innerHTML = `<button class="rm" tabindex="-1" aria-label="Remove">Remove</button><div class="fg"><button class="xbtn" aria-label="Remove">×</button><div class="mthumb"></div><div class="mtext"><div class="mname"></div><div class="mmeta"></div></div><div class="mscores"></div></div>`;
    const fg = li.querySelector('.fg'); thumbInto(li.querySelector('.mthumb'), x);
    li.querySelector('.mname').textContent = x.name;
    const when = listKind === 'history' ? ago(x.t) : x.saved ? 'Saved ' + ago(x.saved).toLowerCase() : ago(x.t);
    li.querySelector('.mmeta').textContent = [x.brand, when].filter(Boolean).join(' · ') + (listKind !== 'favorites' && fav ? '  ❤️' : '') + (listKind !== 'pantry' && pan ? '  🧺' : '');
    li.querySelector('.mscores').innerHTML = (x.score != null ? sbub('Score', x.score, x.color) : '') + (x.macro != null ? sbub('Macros', x.macro, x.mcolor) : '');
    const remove = () => { writeList(K.key, readList(K.key).filter(y => y.key !== x.key)); haptic(10); li.style.transition = 'opacity .2s, max-height .25s'; li.style.maxHeight = li.offsetHeight + 'px'; requestAnimationFrame(() => { li.style.opacity = 0; li.style.maxHeight = 0; li.style.marginBottom = 0; }); setTimeout(() => { renderList(); renderRecent(); }, 230); };
    li.querySelector('.rm').addEventListener('click', remove); li.querySelector('.xbtn').addEventListener('click', e => { e.stopPropagation(); remove(); });
    // swipe left to reveal Remove (touch or mouse); a long swipe removes straight away
    let sx = 0, dx = 0, drag = false, moved = false, open = false; const RW = 104;
    fg.addEventListener('pointerdown', e => { if (e.target.closest('.xbtn')) return; sx = e.clientX; dx = 0; drag = true; moved = false; fg.classList.add('drag'); });
    fg.addEventListener('pointermove', e => { if (!drag) return; dx = e.clientX - sx - (open ? RW : 0); if (Math.abs(e.clientX - sx) > 6) { moved = true; try { fg.setPointerCapture(e.pointerId); } catch (er) {} } if (moved) fg.style.transform = `translateX(${Math.max(-RW * 2.2, Math.min(0, dx))}px)`; });
    const end = () => { if (!drag) return; drag = false; fg.classList.remove('drag'); if (!moved) return; if (dx < -RW * 1.9) { fg.style.transform = 'translateX(-110%)'; remove(); } else if (dx < -RW / 2) { open = true; fg.style.transform = `translateX(${-RW}px)`; } else { open = false; fg.style.transform = ''; } };
    fg.addEventListener('pointerup', end); fg.addEventListener('pointercancel', end);
    fg.addEventListener('click', e => { if (moved) { moved = false; return; } if (open) { open = false; fg.style.transform = ''; return; } if (e.target.closest('.xbtn')) return; openEntry(x); });
    return li;
  }
  $('listEdit').addEventListener('click', () => { haptic(); editing = !editing; renderList(); });
  $('listClear').addEventListener('click', () => {
    const K = KINDS[listKind], n = readList(K.key).length; if (!n) return;
    if (!confirm(`Clear all ${n} item${n === 1 ? '' : 's'} from ${K.title}? This can't be undone.`)) return;
    try { localStorage.removeItem(K.key); if (listKind === 'history') localStorage.setItem(HKEY, '[]'); } catch (e) {}
    haptic(14); editing = false; renderList(); renderRecent(); toast(K.title + ' cleared');
  });
  $('emptyGo').addEventListener('click', () => { haptic(); show('home'); });
  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => { haptic(); if (t.dataset.tab === 'home') { show('home'); try { history.replaceState(null, '', location.pathname); } catch (e) {} } else showList(t.dataset.tab); }));
  migrateOld();

  // ---------- whole foods ----------
  function renderFoods(q) {
    const g = $('foodGrid'); g.innerHTML = '';
    XRayFoods.search(q).forEach(f => {
      const sc = XRayScore.score(XRayFoods.toProduct(f), XRayFoods.composition(f));
      const b = document.createElement('button'); b.className = 'food press';
      b.innerHTML = `<span class="em"></span><span class="fn"></span><span class="fs" style="--c:${tone(sc.band.color).c};--s:${tone(sc.band.color).s}">${sc.score}</span>`;
      b.querySelector('.em').textContent = f.emoji; b.querySelector('.fn').textContent = f.name;
      b.addEventListener('click', () => openFood(f.id)); g.appendChild(b);
    });
    if (!g.children.length) g.innerHTML = '<p class="fine">No match yet. Try scanning the package instead.</p>';
  }
  $('foodSearch').addEventListener('input', e => renderFoods(e.target.value));

  // ---------- label mode ----------
  let labelFiles = [], frontFile = null, labelImage = null;
  const ocrBar = $('ocrProgress').firstElementChild;
  let ocrStep = 0, ocrSteps = 1;
  window.__ocrProgress = m => { if (m.status === 'recognizing text') ocrBar.style.width = Math.round(((ocrStep + (m.progress || 0)) / ocrSteps) * 100) + '%'; };
  function fmt(v) { return v == null ? '' : String(+(+v).toFixed(2)); }
  async function readLabel() {
    if (!labelFiles.length) return;
    $('readLabelBtn').disabled = true; $('ocrProgress').classList.remove('hidden'); ocrBar.style.width = '2%';
    setStatus('Loading the text reader…');
    try {
      await XRayLabel.getWorker();
      const texts = []; ocrSteps = labelFiles.length * 2; labelImage = null;
      for (let i = 0; i < labelFiles.length; i++) {
        setStatus(`Reading photo ${i + 1} of ${labelFiles.length}…`);
        const r = await XRayLabel.ocr(labelFiles[i], pass => { ocrStep = i * 2 + pass; });
        texts.push(...r.texts); if (!labelImage) labelImage = r.image;
      }
      ocrBar.style.width = '100%'; fillReview(texts); haptic(20); $('readLabelBtn').hidden = false;
    } catch (e) { console.error(e); setStatus('Could not read the photo. Type the ingredients and numbers below.', true); fillReview(['']); }
    finally { $('readLabelBtn').disabled = false; }
  }
  function fillReview(texts) {
    if (!Array.isArray(texts)) texts = [texts];
    const text = texts.join('\n\n');
    const ing = XRayLabel.bestIngredients(texts), nu = XRayLabel.mergeNutrition(texts), N = nu.values;
    $('rawText').textContent = text.trim() || '(no text found)';
    if (!$('fName').value) $('fName').value = XRayLabel.guessName(text);
    $('fIngredients').value = ing.text;
    $('fBasis').value = N.basis; $('fServing').value = fmt(N.servingG); $('fFat').value = fmt(N.fat); $('fSat').value = fmt(N.satFat);
    $('fSodium').value = fmt(N.sodiumMg != null ? N.sodiumMg : (N.saltG != null ? N.saltG * 400 : null));
    $('fCarbs').value = fmt(N.carbs); $('fSugars').value = fmt(N.sugars); $('fAdded').value = fmt(N.addedSugars); $('fProtein').value = fmt(N.protein); $('fFiber').value = fmt(N.fiber);
    updateHeadline();
    $('reviewPanel').classList.remove('hidden');
    const msgs = [];
    if (!ing.found) msgs.push("no “Ingredients:” list found");
    if (nu.found < 3) msgs.push('only ' + nu.found + ' nutrition values');
    if (N.basis === 'serving' && N.servingG == null && nu.found) msgs.push('serving size missing');
    setStatus(msgs.length ? 'Check: ' + msgs.join(', ') : '', !!msgs.length);
    setTimeout(() => $('reviewPanel').scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }
  let headlineTouched = false;
  function updateHeadline() { if (headlineTouched) return; $('fHeadline').value = XRay.headline(XRayLabel.toProduct(readForm())); }
  function val(id) { const v = $(id).value.trim().replace(',', '.'); return v === '' ? null : (isFinite(+v) ? +v : null); }
  function readForm() {
    return { name: $('fName').value.trim(), ingredients: $('fIngredients').value.trim(),
      nutrition: { basis: $('fBasis').value, servingG: val('fServing'), fat: val('fFat'), satFat: val('fSat'), sodiumMg: val('fSodium'), saltG: null,
        carbs: val('fCarbs'), sugars: val('fSugars'), addedSugars: val('fAdded'), protein: val('fProtein'), fiber: val('fFiber') } };
  }
  async function generateFromLabel() {
    const form = readForm();
    if (!form.ingredients) return setStatus('Add the ingredient list first (heaviest first, comma-separated).', true);
    const p = XRayLabel.toProduct(form);
    const result = XRay.estimate(p);
    if (!result.ok) return setStatus("Couldn't split that list. Separate ingredients with commas.", true);
    let img = labelImage;
    if (frontFile) img = await loadImage(URL.createObjectURL(frontFile));
    closeSheet();
    await present(p, result, img, { headline: $('fHeadline').value.trim() || null, container: $('fContainer').value });
    if (form.nutrition.basis === 'serving' && !form.nutrition.servingG) setStatus('No serving size, so nutrition facts were ignored.', true);
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
  }

  // ---------- share / save ----------
  function fileName(kind) { const n = (current && (current.p.product_name || current.code) || 'product').toString().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); return `xray-eats-${n}-${kind}.png`; }
  function blobOf(canvas) { return new Promise(res => canvas.toBlob(b => res(b), 'image/png')); }
  function storyCanvas() {
    const c = $('story');
    const goals = XRayProfile.effective().filter(g => g !== 'longevity'), sc = current.sc; let goalPill = null;
    if (goals.length) {
      const parts = [], cols = [];
      goals.forEach(g => {
        if (g === 'pregnancy') { parts.push('Pregnancy ' + sc.pregLens.label); cols.push(sc.pregLens.level === 'red' ? 0 : sc.pregLens.level === 'amber' ? 40 : 100); }
        else if (sc.goals && sc.goals[g]) { parts.push((g === 'muscle' ? 'Muscle ' : 'Weight ') + sc.goals[g].score); cols.push(sc.goals[g].score); }
      });
      if (parts.length) {
        const worst = Math.min.apply(null, cols), col = worst >= 80 ? '#30d158' : worst >= 60 ? '#a3d930' : worst >= 40 ? '#ffd60a' : worst >= 20 ? '#ff9f0a' : '#ff453a';
        goalPill = { text: goals.length > 1 ? 'My goals · ' + parts.join(' · ') : (goals[0] === 'pregnancy' ? 'Pregnancy lens · ' + sc.pregLens.label : (goals[0] === 'muscle' ? 'Build muscle ' : 'Lose weight ') + sc.goals[goals[0]].score + ' · ' + sc.goals[goals[0]].band.name), color: col };
      }
    }
    XRayRender.drawStory(c, Object.assign({}, current.opt, { goalPill, title: (current.opt.lib && current.opt.lib.name) || current.p.product_name, fact: verdictLine(current.p, current.result, current.sc), url: SITE.replace(/^https?:\/\//, '').replace(/\/$/, '') }));
    return c;
  }
  async function download(blob, name) { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); }
  // ---------- v8 share: fact + link, native share sheet, copy-link fallback ----------
  const SITE = 'https://alexmarkop7.github.io/Ingredient-xray/';
  function appBase() { return /github\.io$/.test(location.hostname) || !/^https?:/.test(location.protocol) ? SITE : location.origin + location.pathname.replace(/[^/]*$/, ''); }
  function shareUrl(src) {
    const c = current; if (!c) return appBase(); const lib = c.opt && c.opt.lib, b = appBase(), m = 's=' + (src || 'share');
    if (lib) return b + 'p/' + lib.key + '/?' + m;           // static page with its own preview picture
    if (c.p._food) return b + '?food=' + c.p._food.id + '&' + m;
    if (c.p._fromLabel || !c.p.code) return b;               // label photos can't be linked; share the app
    return b + '?code=' + c.p.code + '&' + m;
  }
  function shareText() {
    const c = current, name = ((c.opt && c.opt.lib && c.opt.lib.name) || c.p.product_name || 'This').trim();
    const v = verdictLine(c.p, c.result, c.sc).replace(/^./, ch => ch.toLowerCase());
    const m = c.sc.macros && c.sc.macros.ok ? `, Macros ${c.sc.macros.score}/100` : '';
    return `${name}: ${v} Longevity ${c.sc.score}/100${m}. X-ray your own food on X-Ray Eats 👇`;
  }
  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
    try { const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
  }
  async function share() {
    if (!current) return; haptic(); XRayStats.track('share_tap');
    const url = shareUrl(), text = shareText(), title = 'X-Ray Eats';
    const blob = await blobOf(storyCanvas());
    const file = blob ? new File([blob], fileName('story'), { type: 'image/png' }) : null;
    // many apps drop `url` when files are attached, so the link also rides in the text
    const withFile = file && { files: [file], title, text: text + '\n' + url };
    try {
      if (withFile && navigator.canShare && navigator.canShare(withFile)) { await navigator.share(withFile); return; }
      if (navigator.share) { await navigator.share({ title, text, url }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const ok = await copyText(text + '\n' + url);
    if (blob) download(blob, file.name);
    toast(ok ? 'Link copied. Image saved too, paste both anywhere.' : 'Image saved. Link: ' + url);
  }
  async function copyLink() { if (!current) return; haptic(); XRayStats.track('share_tap'); const ok = await copyText(shareText() + '\n' + shareUrl()); toast(ok ? 'Link copied' : shareUrl()); }
  async function save() { if (!current) return; haptic(); const b = await blobOf($('poster')); if (b) download(b, fileName('poster')); }


  // ---------- search (Open Food Facts by name/brand + whole foods) ----------
  const qEl = $('q'), resEl = $('results'); let qTimer = null, qSeq = 0;
  function brandOf(h) {
    let b = h.brands || []; if (typeof b === 'string') b = b.split(',');
    b = b.map(x => String(x).replace(/^[a-z]{2}:/, '').trim()).filter(Boolean)[0] || '';
    return b.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }
  // the search host reads Lucene-style syntax (field:value, AND, quotes...). Plain words only, so "oreo:" or "coke AND" can't break a search.
  const plainQuery = q => String(q).replace(/[+\-!(){}\[\]^"~*?:\\/&|<>=]+/g, ' ').replace(/\b(AND|OR|NOT|TO)\b/g, m => m.toLowerCase()).replace(/\s+/g, ' ').trim();
  async function offSearch(q) {
    q = plainQuery(q); if (!q) return [];
    const u = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=50&langs=en&fields=code,product_name,product_name_en,brands,image_front_small_url,unique_scans_n,ingredients_n,completeness`;
    // the search host sometimes 302s to an HTML page; retry a few times until JSON comes back
    let j = null, err = null;
    for (let a = 0; a < 3 && !j; a++) {
      if (a) await new Promise(res => setTimeout(res, 450 * a));
      try {
        const r = await fetchT(u, { credentials: 'omit', cache: a ? 'no-store' : 'default' }, 8000);
        if (r.status === 429) throw new NetErr('busy', 'HTTP 429');
        if (!r.ok || r.redirected) throw new Error('HTTP ' + r.status);
        j = JSON.parse(await r.text());
      } catch (e) { err = e; j = null; if (e && (e.kind === 'offline' || e.kind === 'busy')) break; }
    }
    if (!j) throw err || new Error('search failed');
    let all = (j.hits || []).filter(h => h.code && (h.product_name || h.product_name_en));
    const withIng = all.filter(h => h.ingredients_n > 0);
    if (withIng.length >= 4) all = withIng;   // only show products we can actually x-ray
    const hits = all
      .map((h, i) => ({ h, k: i * 0.3 - Math.log2(1 + (h.unique_scans_n || 0)) * 1.1 - (h.image_front_small_url ? 2.5 : 0) - (h.ingredients_n > 0 ? 4 : 0) - (h.completeness || 0) * 3 }))
      .sort((a, b) => a.k - b.k).map(x => x.h);
    const seen = new Set();
    return hits.filter(h => { const key = String(h.product_name || h.product_name_en).toLowerCase().replace(/\W+/g, '') + '|' + brandOf(h).toLowerCase(); if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, 8);
  }
  function row(thumbHTML, title, sub, right, onClick) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'rrow press';
    b.innerHTML = `<span class="rt">${thumbHTML}</span><span class="rx"><span class="r1"></span><span class="r2"></span></span>${right || ''}`;
    b.querySelector('.r1').textContent = title; b.querySelector('.r2').textContent = sub || '';
    b.addEventListener('click', () => { haptic(); onClick(); }); return b;
  }
  function renderResults(q, prods, state) {
    resEl.innerHTML = '';
    const foods = XRayFoods.search(q).slice(0, 3);
    if (foods.length) {
      const h = document.createElement('div'); h.className = 'rsec'; h.textContent = 'WHOLE FOODS'; resEl.appendChild(h);
      foods.forEach(f => { const sc = XRayScore.score(XRayFoods.toProduct(f), XRayFoods.composition(f)); resEl.appendChild(row(`<span class="em">${f.emoji}</span>`, f.name, 'Whole food', `<b class="rs" style="color:${tone(sc.band.color).c}">${sc.score}</b>`, () => { endSearch(); openFood(f.id); })); });
    }
    const h2 = document.createElement('div'); h2.className = 'rsec'; h2.textContent = 'PRODUCTS'; resEl.appendChild(h2);
    if (state === 'loading') { const d = document.createElement('div'); d.className = 'rnote'; d.innerHTML = '<span class="spinner"></span>Searching…'; resEl.appendChild(d); }
    else if (state === 'error') { const d = document.createElement('div'); d.className = 'rnote'; d.textContent = navigator.onLine === false ? "You're offline. Search needs a connection." : "Search didn't answer. Try again in a moment, or scan the barcode."; resEl.appendChild(d); }
    else if (!prods.length) { const d = document.createElement('div'); d.className = 'rnote'; d.textContent = 'No products found. Try the brand name, or scan it.'; resEl.appendChild(d); }
    else prods.forEach(p => {
      const img = p.image_front_small_url ? `<img src="${p.image_front_small_url.replace(/"/g, '')}" alt="" loading="lazy">` : '<span class="em">🧾</span>';
      resEl.appendChild(row(img, p.product_name || p.product_name_en, brandOf(p), '<span class="chev">›</span>', () => { endSearch(); lookup(p.code); }));
    });
    resEl.hidden = false; $('homeMain').hidden = true;
  }
  function endSearch() { clearTimeout(qTimer); qSeq++; qEl.value = ''; qEl.blur(); $('qClear').hidden = true; resEl.hidden = true; resEl.innerHTML = ''; $('homeMain').hidden = false; }
  function runSearch(now) {
    const q = qEl.value.trim(); $('qClear').hidden = !q;
    clearTimeout(qTimer);
    if (q.length < 2) { qSeq++; resEl.hidden = true; $('homeMain').hidden = false; return; }
    if (/^\d{8,14}$/.test(q)) { renderResults(q, [], 'loading'); if (now) { endSearch(); lookup(q); } return; }
    renderResults(q, [], 'loading');
    const my = ++qSeq;
    qTimer = setTimeout(async () => {
      try { const prods = await offSearch(q); if (my === qSeq) renderResults(q, prods, 'ok'); }
      catch (e) { console.warn('search failed', e); if (my === qSeq) renderResults(q, [], 'error'); }
    }, now ? 0 : 380);
  }
  qEl.addEventListener('input', () => runSearch(false));
  $('searchForm').addEventListener('submit', e => { e.preventDefault(); runSearch(true); });
  $('qClear').addEventListener('click', () => { endSearch(); qEl.focus(); });

  // ---------- wiring ----------
  $('scanBtn').addEventListener('click', startScan);
  // ---------- home carousel (v5 photoreal library) + all-X-rays strip ----------
  const CAROUSEL = ['pringles', 'chobani-zero', 'doritos', 'olipop-strawberry-vanilla', 'quest-cookies', 'pepsi', 'siete-nacho', 'nutella', 'oikos-pro', 'cheetos', 'tj-joes-os', 'redbull', 'daves-epic', 'reeses', 'bbq', 'halo-top', 'wonderful-pistachios', 'tj-orange-chicken', 'oreo', 'raos-marinara', 'magic-spoon-cocoa', 'cheerios'];
  function bandOf(s) { return s >= 80 ? ['Thrive', '#30d158'] : s >= 60 ? ['Good', '#a3d930'] : s >= 40 ? ['Okay', '#ffd60a'] : s >= 20 ? ['Limit', '#ff9f0a'] : ['Avoid', '#ff453a']; }
  function macroBandPair(s) { return s >= 80 ? ['Excellent', '#30d158'] : s >= 60 ? ['Good', '#a3d930'] : s >= 40 ? ['Okay', '#ffd60a'] : s >= 20 ? ['Fair', '#ff9f0a'] : ['Poor', '#ff453a']; }
  function openLib(e) { if (e.codes && e.codes[0]) lookup(e.codes[0]); else if (e.foods && e.foods[0]) openFood(e.foods[0]); }
  (function homeCarousel() {
    const strip = $('cstrip'), dotsEl = $('cdots'); let lib = null, touched = false;
    const slides = () => [...strip.querySelectorAll('.cslide')];
    const idxNow = () => { const s = slides(); if (!s.length) return 0; const x = strip.scrollLeft + 1; let best = 0, bd = 1e9; s.forEach((el, i) => { const d = Math.abs(el.offsetLeft - 20 - strip.scrollLeft); if (d < bd) { bd = d; best = i; } }); return best; };
    const syncDots = () => { const i = idxNow(); [...dotsEl.children].forEach((d, j) => d.classList.toggle('on', j === i)); loadNear(i); };
    function loadNear(i) { const s = slides(); [i, i + 1, i + 2].forEach(n => { const m = s[n] && s[n].querySelector('img'); if (m && m.dataset.src) { m.src = m.dataset.src; delete m.dataset.src; } }); }
    const goTo = i => { const s = slides()[i]; if (s) strip.scrollTo({ left: Math.max(0, s.offsetLeft - 20), behavior: 'smooth' }); };
    function wireImg(img) { const ok = () => img.classList.add('ld'); if (img.complete && img.naturalWidth) ok(); else img.addEventListener('load', ok, { once: true }); }
    wireImg(strip.querySelector('img'));
    XRayRender.loadLib().then(j => {
      lib = j || {};
      CAROUSEL.forEach(k => {
        const e = lib[k]; if (!e) return;
        let el = strip.querySelector(`.cslide[data-k="${k}"]`);
        const [bn, bc] = bandOf(e.score != null ? e.score : 0);
        if (!el) {
          el = document.createElement('article'); el.className = 'cslide'; el.dataset.k = k;
          el.innerHTML = '<button type="button" class="cimg press"><img alt="" width="780" height="679" draggable="false"></button><div class="cfoot"><div class="cmeta"><span class="cname"></span><span class="cchips"></span></div><span class="cbadges"><span class="cbadge"><b></b><i>Longevity</i></span><span class="cbadge nbadge"><b></b><i>Macros</i></span></span></div>';
          const im = el.querySelector('img'); im.dataset.src = `lib/hero-${k}.webp?v=11`; wireImg(im);
          el.querySelector('.cimg').setAttribute('aria-label', 'Open the ' + (e.name || k) + ' X-ray');
          el.querySelector('.cname').textContent = e.name || k;
          strip.appendChild(el);
        }
        const badges = el.querySelectorAll('.cbadge');
        badges[0].style.setProperty('--c', tone(bc).c); badges[0].style.setProperty('--s', tone(bc).s); badges[0].querySelector('b').textContent = e.score != null ? e.score : ''; badges[0].querySelector('i').textContent = 'Longevity';
        const nb = badges[1];
        if (e.macro != null) { const [, mc] = macroBandPair(e.macro); nb.hidden = false; nb.style.setProperty('--c', tone(mc).c); nb.style.setProperty('--s', tone(mc).s); nb.querySelector('b').textContent = e.macro; nb.querySelector('i').textContent = 'Macros'; }
        else nb.hidden = true;
        const ch = el.querySelector('.cchips'); ch.innerHTML = '';
        (e.mChips || []).slice(0, 3).forEach(c => { const x = document.createElement('span'); x.className = 'cchip ' + (c.kind || 'up'); x.textContent = c.label; ch.appendChild(x); });
        el.querySelector('.cimg').onclick = () => { if (strip._moved) return; openLib(e); };
      });
      dotsEl.innerHTML = ''; slides().forEach((s, i) => { const d = document.createElement('i'); d.addEventListener('click', () => { touched = true; goTo(i); }); dotsEl.appendChild(d); });
      syncDots();
      // the rest of the library, in the all-X-rays strip
      const list = $('popularList'); list.innerHTML = '';
      CAROUSEL.concat(Object.keys(lib).filter(k => !CAROUSEL.includes(k))).forEach(k => {
        const e = lib[k]; if (!e || e.hide) return; const b = document.createElement('button'); b.className = 'pcard press'; b.type = 'button';
        b.innerHTML = '<img loading="lazy" decoding="async" width="116" height="116" alt="" src="lib/t-' + k + '.webp?v=11"><span></span>';
        b.querySelector('span').textContent = e.name || k; b.addEventListener('click', () => openLib(e)); list.appendChild(b);
      });
      $('popularGroup').hidden = false;
      // a subtle peek of the next card, once, if the user hasn't touched it
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setTimeout(() => {
        if (touched || strip.scrollLeft > 4 || document.hidden || $('homeMain').offsetParent === null) return;
        strip.scrollTo({ left: 64, behavior: 'smooth' }); setTimeout(() => { if (!touched && strip.scrollLeft < 100) strip.scrollTo({ left: 0, behavior: 'smooth' }); }, 1000);
      }, 2400);
    });
    let st = 0; strip.addEventListener('scroll', () => { if (!st) st = requestAnimationFrame(() => { st = 0; syncDots(); }); }, { passive: true });
    ['touchstart', 'wheel', 'keydown'].forEach(ev => strip.addEventListener(ev, () => { touched = true; }, { passive: true }));
    // mouse drag-to-scroll (touch and trackpads scroll natively)
    let down = null;
    strip.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0) return; touched = true; down = { x: e.clientX, l: strip.scrollLeft, id: e.pointerId }; strip._moved = false; });
    strip.addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - down.x; if (!strip._moved && Math.abs(dx) > 6) { strip._moved = true; strip.classList.add('drag'); try { strip.setPointerCapture(down.id); } catch (_) {} } if (strip._moved) strip.scrollLeft = down.l - dx; });
    const endDrag = () => { if (!down) return; const moved = strip._moved; down = null; if (moved) { strip.classList.remove('drag'); goTo(idxNow()); setTimeout(() => { strip._moved = false; }, 60); } };
    strip.addEventListener('pointerup', endDrag); strip.addEventListener('pointercancel', endDrag);
    strip.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { goTo(Math.min(slides().length - 1, idxNow() + 1)); e.preventDefault(); } else if (e.key === 'ArrowLeft') { goTo(Math.max(0, idxNow() - 1)); e.preventDefault(); } });
    $('carousel').addEventListener('click', e => { if (!lib && e.target.closest('.cimg')) lookup('038000138416'); });
  })();
  $('stopBtn').addEventListener('click', stopScan);
  $('howOpen').addEventListener('click', () => openSheet('howSheet'));
  $('howOpen2').addEventListener('click', () => openSheet('howSheet'));
  document.querySelectorAll('[data-about]').forEach(b => b.addEventListener('click', () => openSheet('aboutSheet')));
  $('backBtn').addEventListener('click', () => { haptic(); if (cameFrom.view === 'lists') { listKind = cameFrom.kind || 'history'; renderList(); show('lists'); } else show('home'); try { history.replaceState(null, '', location.pathname); } catch (e) {} });
  $('manualForm').addEventListener('submit', e => { e.preventDefault(); lookup($('codeInput').value); });
  ['fileInput', 'fileInput2', 'fileInput3'].forEach(id => $(id).addEventListener('change', e => { const f = e.target.files[0]; if (f) decodeFile(f); e.target.value = ''; }));
  $('shareBtn').addEventListener('click', share); $('shareTop').addEventListener('click', share); $('copyLink').addEventListener('click', copyLink);
  $('saveBtn').addEventListener('click', save);
  $('labelFiles').addEventListener('change', e => {
    labelFiles = Array.from(e.target.files || []).slice(0, 3);
    $('labelFilesText').textContent = labelFiles.length ? `✓ ${labelFiles.length} photo${labelFiles.length > 1 ? 's' : ''}` : '📸 Take photo';
    $('readLabelBtn').disabled = !labelFiles.length;
    if (labelFiles.length) readLabel();
  });
  $('frontFile').addEventListener('change', e => { frontFile = e.target.files[0] || null; $('frontFileText').textContent = frontFile ? '✓ Front photo' : 'Front photo (optional)'; });
  $('readLabelBtn').addEventListener('click', readLabel);
  $('generateBtn').addEventListener('click', generateFromLabel);
  $('fHeadline').addEventListener('input', () => { headlineTouched = true; });
  ['fName', 'fIngredients'].forEach(id => $(id).addEventListener('input', updateHeadline));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeSheet(); stopScan(); } });

  // ---------- v8: after-result cards (friend / setup / install), scan counter ----------
  const NKEY = 'xray.nres', SKIPKEY = 'xray.setup.skip', IKEY = 'xray.install.skip';
  let entry = null;  // set when the app was opened from a shared link
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
  window.addEventListener('appinstalled', () => { lsSet(IKEY, '1'); $('installCard').hidden = true; });
  function afterResult() {
    XRayStats.track('first_result');
    const n = (+lsGet(NKEY) || 0) + 1; lsSet(NKEY, n);
    const prof = XRayProfile.get();
    const fromFriend = entry === 'share'; entry = null;   // only on the product the friend sent
    $('friendCard').hidden = !fromFriend;
    const wantSetup = !prof.done && !lsGet(SKIPKEY);
    $('setupCard').hidden = !wantSetup; if (wantSetup) renderSetupChips();
    $('installCard').hidden = NATIVE || wantSetup || fromFriend || n < 2 || standalone() || !!lsGet(IKEY);
  }
  let quick = [];
  function renderSetupChips() {
    const box = $('setupChips'); box.innerHTML = ''; quick = XRayProfile.get().allergies.slice();
    ['peanuts', 'milk', 'gluten'].forEach(id => {
      const o = XRayProfile.ALLERGENS.find(a => a.id === id); if (!o) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'qchip press'; b.textContent = o.emoji + ' ' + o.label.replace(' / dairy', '').replace('Wheat / ', '').replace(/^gluten$/, 'Gluten'); b.setAttribute('aria-pressed', quick.includes(id));
      b.onclick = () => { haptic(); const on = !quick.includes(id); quick = on ? quick.concat(id) : quick.filter(x => x !== id); b.setAttribute('aria-pressed', on); };
      box.appendChild(b);
    });
    const more = document.createElement('button'); more.type = 'button'; more.className = 'qchip more press'; more.textContent = 'More…';
    more.onclick = () => { haptic(); const p = XRayProfile.get(); p.allergies = quick; XRayProfile.save(p); startOnboarding(1); };
    box.appendChild(more);
  }
  $('setupSave').addEventListener('click', () => { haptic(20); draft = XRayProfile.get(); draft.allergies = quick; commitProfile(); XRayStats.track('setup_done'); $('setupCard').hidden = true; toast(quick.length ? 'Saved. We will flag these on every scan.' : 'Saved.'); });
  $('setupSkip').addEventListener('click', () => { haptic(); lsSet(SKIPKEY, '1'); XRayStats.track('setup_skipped'); $('setupCard').hidden = true; });
  $('friendScan').addEventListener('click', () => { show('home'); try { history.replaceState(null, '', location.pathname); } catch (e) {} startScan(); });
  $('installSkip').addEventListener('click', () => { lsSet(IKEY, '1'); $('installCard').hidden = true; });
  $('installBtn').addEventListener('click', async () => {
    haptic();
    if (installEvt) { installEvt.prompt(); try { const r = await installEvt.userChoice; if (r && r.outcome === 'accepted') { lsSet(IKEY, '1'); $('installCard').hidden = true; } } catch (e) {} installEvt = null; return; }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const steps = ios ? ['Tap the <b>Share</b> button <span class="sh">⬆︎</span> at the bottom of Safari.', 'Scroll and tap <b>Add to Home Screen</b>.', 'Tap <b>Add</b>. X-Ray Eats now opens from your home screen.']
      : ['Open the browser menu <b>⋮</b>.', 'Tap <b>Add to Home screen</b> or <b>Install app</b>.', 'Confirm. X-Ray Eats now opens from your home screen.'];
    $('a2Steps').innerHTML = steps.map(x => '<li>' + x + '</li>').join('');
    openSheet('a2hsSheet');
  });

  applyTheme(); renderRecent(); updateAvatar();
  const qs = new URLSearchParams(location.search);
  XRayStats.track('first_open');
  // deep links: ?code=, ?food=, ?p=<library key|barcode|food>, #/p/<...>. A shared link never shows setup first.
  let want = null;
  const hp = (location.hash.match(/^#\/?p\/([\w-]+)/) || [])[1], pk = qs.get('p') || hp;
  const libKey = k => XRayRender.loadLib().then(j => (j && Object.prototype.hasOwnProperty.call(j, k)) ? j[k] : null);
  if (qs.get('s')) { entry = 'share'; XRayStats.track('shared_link_open'); }
  if (qs.get('food')) want = () => openFood(qs.get('food'));
  else if (qs.get('code')) want = () => { $('codeInput').value = qs.get('code'); lookup(qs.get('code')); };
  else if (pk) want = async () => { const e = /^\d+$/.test(pk) ? null : await libKey(pk); if (e) openLib(e); else if (/^\d{6,14}$/.test(pk)) lookup(pk); else openFood(pk); };
  if (qs.get('onboard') || (NATIVE && !lsGet('xray.ob.seen') && !qs.get('code') && !qs.get('food'))) startOnboarding();   // the old intro, on request only
  if (qs.get('mode') === 'label') openSheet('labelSheet');
  if (want) want();
  if ('serviceWorker' in navigator && /^https:/.test(location.protocol) && !qs.has('nosw')) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  window.__xray = { openIngredient, showList, endSearch, startOnboarding, shareUrl, shareText, verdictLine, afterResult, openProfile, lookup, openFood, openSheet, closeSheet, present, share, storyCanvas, setMode: m => m === 'label' ? openSheet('labelSheet') : closeSheet(), get current() { return current; } };
})();

(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const statusEl = $('status');
  let current = null, controls = null, busy = false;

  function setStatus(msg, err) {
    if (!msg) { statusEl.classList.add('hidden'); return; }
    statusEl.textContent = msg; statusEl.classList.toggle('err', !!err); statusEl.classList.remove('hidden');
  }
  const fontsReady = Promise.all([
    document.fonts.load('104px Anton'), document.fonts.load('800 25px Inter'), document.fonts.load('500 20px Inter'),
  ]).catch(() => {});

  // ---------- barcode helpers ----------
  function validEAN(code) {
    if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
    const d = code.split('').map(Number), check = d.pop();
    let sum = 0; d.reverse().forEach((v, i) => { sum += v * (i % 2 === 0 ? 3 : 1); });
    return (10 - (sum % 10)) % 10 === check;
  }
  const FORMATS = () => { const B = ZXingBrowser.BarcodeFormat; return [B.EAN_13, B.UPC_A, B.EAN_8, B.UPC_E]; };
  function zxingReader() {
    const hints = new Map([[2, FORMATS()], [3, true]]); // POSSIBLE_FORMATS, TRY_HARDER
    return new ZXingBrowser.BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120 });
  }
  async function nativeDetector() {
    if (!('BarcodeDetector' in window)) return null;
    try {
      const fm = await BarcodeDetector.getSupportedFormats();
      const want = ['ean_13', 'upc_a', 'ean_8', 'upc_e'].filter(f => fm.includes(f));
      return want.length ? new BarcodeDetector({ formats: want }) : null;
    } catch (e) { return null; }
  }

  // ---------- camera scanning ----------
  async function startScan() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('Camera access needs HTTPS and a browser that allows it. Type the barcode or upload a photo instead.', true); return;
    }
    setStatus('');
    $('camWrap').classList.remove('hidden'); $('scanBtn').classList.add('hidden');
    const video = $('video');
    const constraints = { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false };
    try {
      const det = await nativeDetector();
      if (det) {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        video.srcObject = stream; await video.play();
        let stopped = false;
        controls = { stop: () => { stopped = true; stream.getTracks().forEach(t => t.stop()); } };
        const loop = async () => {
          if (stopped) return;
          try { const r = await det.detect(video); if (r && r[0]) return onCode(r[0].rawValue, 'camera'); } catch (e) {}
          setTimeout(loop, 150);
        };
        loop();
      } else {
        const reader = zxingReader();
        controls = await reader.decodeFromConstraints(constraints, video, (res) => { if (res) onCode(res.getText(), 'camera'); });
      }
    } catch (e) {
      stopScan();
      setStatus((e && e.name === 'NotAllowedError') ? 'Camera permission was denied. Allow camera access in Settings › Safari › Camera, or type the barcode.' : 'Could not start the camera: ' + (e.message || e), true);
    }
  }
  function stopScan() {
    try { controls && controls.stop(); } catch (e) {}
    controls = null;
    const v = $('video'); if (v.srcObject) { v.srcObject.getTracks().forEach(t => t.stop()); v.srcObject = null; }
    $('camWrap').classList.add('hidden'); $('scanBtn').classList.remove('hidden');
  }
  function onCode(raw, src) {
    const code = String(raw).replace(/\D/g, '');
    if (!code) return;
    if (src === 'camera' && !validEAN(code)) return; // ignore misreads
    stopScan();
    if (navigator.vibrate) navigator.vibrate(60);
    $('codeInput').value = code;
    lookup(code);
  }

  // ---------- photo decoding ----------
  async function decodeFile(file) {
    setStatus('Reading barcode from photo…');
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const det = await nativeDetector();
      for (const maxSide of [1600, 1100, 800, 2200]) {
        const sc = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * sc); c.height = Math.round(img.naturalHeight * sc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        if (det) { try { const r = await det.detect(c); if (r && r[0]) return onCode(r[0].rawValue, 'photo'); } catch (e) {} }
        try { const r = zxingReader().decodeFromCanvas(c); if (r) return onCode(r.getText(), 'photo'); } catch (e) {}
      }
      setStatus("Couldn't find a barcode in that photo. Try a closer, sharper shot of the stripes, or type the number.", true);
    } catch (e) {
      setStatus("Couldn't read that image file.", true);
    } finally { URL.revokeObjectURL(url); }
  }

  // ---------- lookup + render ----------
  let proxyOK = null; // null = unknown, false = static hosting (GitHub Pages etc.)
  async function fetchProduct(code) {
    if (proxyOK !== false) {
      try {
        const r = await fetch('api/product/' + code);
        if (r.ok && (r.headers.get('content-type') || '').includes('json')) { proxyOK = true; return await r.json(); }
        proxyOK = false;
      } catch (e) { proxyOK = false; }
    }
    // direct fallback (Open Food Facts allows CORS)
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json`);
    const j = await r.json(); if (j.product) j.code = code; return j;
  }
  function loadImage(src) {
    return new Promise((res) => {
      if (!src) return res(null);
      const i = new Image(); i.crossOrigin = 'anonymous';
      i.onload = () => res(i); i.onerror = () => res(null);
      i.src = src;
    });
  }
  function bestImageUrl(p) {
    let u = p.image_front_url || p.image_url || p.image_front_small_url;
    if (!u) return null;
    return u.replace(/\.(100|200|400)\.jpg$/, '.full.jpg');
  }

  async function lookup(code) {
    if (busy) return; busy = true;
    code = String(code).replace(/\D/g, '');
    $('result').classList.add('hidden');
    try {
      if (code.length < 6) { setStatus('That barcode looks too short. UPC codes have 12 digits, EAN codes 13.', true); return; }
      setStatus('Looking up ' + code + ' on Open Food Facts…');
      const j = await fetchProduct(code);
      if (!j || j.status !== 1 || !j.product) {
        setStatus(`Not found: ${code} isn't in Open Food Facts yet. You can still get a breakdown from a photo of the label.`, true);
        showFallback(); return;
      }
      const p = j.product; p.code = j.code || code;
      const result = XRay.estimate(p);
      if (!result.ok) {
        setStatus(`Found “${p.product_name || code}”, but Open Food Facts has no ingredient list for it yet, so there's nothing to estimate. Take a photo of the label instead.`, true);
        showFallback(); return;
      }
      setStatus('Drawing…');
      const iu = bestImageUrl(p);
      // same-origin proxy first; Open Food Facts images also send CORS headers, so direct loads stay untainted
      let img = null;
      const srcs = (proxyOK ? ['img?u=' + encodeURIComponent(iu)] : []).concat([iu, iu && iu.replace('.full.jpg', '.400.jpg')]);
      if (iu) for (const src of srcs) { img = await loadImage(src); if (img) break; }
      await present(p, result, img);
      try { history.replaceState(null, '', '?code=' + p.code); } catch (e) {}
    } catch (e) {
      console.error(e);
      setStatus('Something went wrong looking that up (' + (e.message || e) + '). Check your connection and try again.', true);
    } finally { busy = false; }
  }

  async function present(p, result, img, over) {
    over = over || {};
    await fontsReady;
    const headline = over.headline || XRay.headline(p), container = (over.container && over.container !== 'auto') ? over.container : XRay.containerType(p);
    XRayRender.draw($('poster'), { product: p, result, image: img, headline, container });
    current = { p, result, code: p.code };
    showDetails(p, result);
    setStatus(''); $('fallbackBtn').classList.add('hidden');
    $('result').classList.remove('hidden');
    $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function showFallback() { $('fallbackBtn').classList.remove('hidden'); }

  // ---------- label mode ----------
  let labelFiles = [], frontFile = null, labelImage = null;
  function setMode(m) {
    $('tabBarcode').classList.toggle('active', m === 'barcode'); $('tabLabel').classList.toggle('active', m === 'label');
    $('scanPanel').classList.toggle('hidden', m !== 'barcode'); $('labelPanel').classList.toggle('hidden', m !== 'label');
    if (m !== 'label') $('reviewPanel').classList.add('hidden');
    if (m === 'label') { stopScan(); XRayLabel.getWorker().catch(() => {}); } // warm up OCR
    $('fallbackBtn').classList.add('hidden');
  }
  const ocrBar = $('ocrProgress').firstElementChild;
  let ocrStep = 0, ocrSteps = 1;
  window.__ocrProgress = m => {
    if (m.status === 'recognizing text') ocrBar.style.width = Math.round(((ocrStep + (m.progress || 0)) / ocrSteps) * 100) + '%';
  };
  function fmt(v) { return v == null ? '' : String(+(+v).toFixed(2)); }
  async function readLabel() {
    if (!labelFiles.length) return;
    $('readLabelBtn').disabled = true; $('ocrProgress').classList.remove('hidden'); ocrBar.style.width = '2%';
    setStatus('Loading the text reader (first time takes a few seconds)…');
    try {
      await XRayLabel.getWorker();
      const texts = []; ocrSteps = labelFiles.length * 2; labelImage = null;
      for (let i = 0; i < labelFiles.length; i++) {
        setStatus(`Reading photo ${i + 1} of ${labelFiles.length}…`);
        const r = await XRayLabel.ocr(labelFiles[i], pass => { ocrStep = i * 2 + pass; });
        texts.push(...r.texts); if (!labelImage) labelImage = r.image;
      }
      ocrBar.style.width = '100%';
      fillReview(texts);
      setStatus('');
    } catch (e) {
      console.error(e); setStatus('Could not read the photo: ' + (e.message || e) + '. You can type the ingredients and numbers below.', true);
      fillReview(['']);
    } finally { $('readLabelBtn').disabled = false; }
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
    if (!ing.found) msgs.push("couldn't find an “Ingredients:” list");
    if (nu.found < 3) msgs.push('found only ' + nu.found + ' nutrition values');
    if (N.basis === 'serving' && N.servingG == null && nu.found) msgs.push('serving size (g) is missing');
    if (msgs.length) setStatus('Heads up: ' + msgs.join(', ') + '. Fill in what you can from the label.', true);
    $('reviewPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  let headlineTouched = false;
  function updateHeadline() {
    if (headlineTouched) return;
    const p = XRayLabel.toProduct(readForm());
    $('fHeadline').value = XRay.headline(p);
  }
  function val(id) { const v = $(id).value.trim().replace(',', '.'); return v === '' ? null : (isFinite(+v) ? +v : null); }
  function readForm() {
    return { name: $('fName').value.trim(), ingredients: $('fIngredients').value.trim(),
      nutrition: { basis: $('fBasis').value, servingG: val('fServing'), fat: val('fFat'), satFat: val('fSat'), sodiumMg: val('fSodium'), saltG: null,
        carbs: val('fCarbs'), sugars: val('fSugars'), addedSugars: val('fAdded'), protein: val('fProtein'), fiber: val('fFiber') } };
  }
  async function generateFromLabel() {
    const form = readForm();
    if (!form.ingredients) return setStatus('Add the ingredient list first (copy it from the label, heaviest first).', true);
    if (form.nutrition.basis === 'serving' && !form.nutrition.servingG) setStatus('No serving size, so nutrition facts are ignored and the estimate uses ingredient order only.', true);
    const p = XRayLabel.toProduct(form);
    const result = XRay.estimate(p);
    if (!result.ok) return setStatus("Couldn't split that ingredient list. Make sure ingredients are separated by commas.", true);
    let img = labelImage;
    if (frontFile) { const u = URL.createObjectURL(frontFile); img = await loadImage(u); }
    await present(p, result, img, { headline: $('fHeadline').value.trim() || null, container: $('fContainer').value });
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
  }

  function showDetails(p, r) {
    const conf = r.confidence;
    const span = r.groups[0] ? ` Top ingredient likely ${Math.round(r.groups[0].lo)}–${Math.round(r.groups[0].hi)}%.` : '';
    $('confLine').textContent = `Confidence: ${conf}.${span} Ranges are the middle 80% of compositions consistent with the label.`;
    $('warnings').innerHTML = '';
    r.warnings.forEach(w => { const d = document.createElement('div'); d.className = 'warn'; d.textContent = w; $('warnings').appendChild(d); });
    const tb = $('table').querySelector('tbody'); tb.innerHTML = '';
    r.items.forEach(it => {
      const tr = document.createElement('tr');
      const nm = document.createElement('td'); nm.textContent = it.name;
      if (it.fixed != null) { const b = document.createElement('span'); b.className = 'badge'; b.textContent = 'on label'; nm.appendChild(b); }
      const e = document.createElement('td'); e.textContent = it.est < 1 ? '<1%' : it.est.toFixed(it.est < 10 ? 1 : 0) + '%';
      const rg = document.createElement('td'); rg.textContent = it.fixed != null ? '—' : `${it.lo.toFixed(1)}–${it.hi.toFixed(1)}%`;
      tr.append(nm, e, rg); tb.appendChild(tr);
    });
    const fit = r.fit.map(f => `${f.label} ${f.target.toFixed(1)} g (model ${f.model.toFixed(1)})`).join(', ');
    $('method').textContent = `Method: ingredients are listed heaviest-first, so every estimate respects that order, any % printed on the label, and typical caps for additives and flavorings. Nutrition facts per 100 g${p._fromLabel ? ' (converted from your label)' : ''}${fit ? ' — ' + fit + ' —' : ''} pull the estimate toward compositions that match. ${r.hasNutrition ? '' : 'This product has little nutrition data, so the estimate leans on ingredient order alone.'}`;
    const a = $('offLink'); a.classList.toggle('hidden', !!p._fromLabel); a.href = `https://world.openfoodfacts.org/product/${p.code}`;
  }

  // ---------- share / save ----------
  function fileName() { return `ingredient-xray-${current ? current.code : 'product'}.png`; }
  function toBlob() { return new Promise(res => $('poster').toBlob(b => res(b), 'image/png')); }
  async function save() {
    const blob = await toBlob(); if (!blob) return setStatus('Could not create the image.', true);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = fileName(); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  async function share() {
    const blob = await toBlob(); if (!blob) return setStatus('Could not create the image.', true);
    const file = new File([blob], fileName(), { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Ingredient X-Ray', text: 'Estimated ingredient breakdown (not manufacturer data)' }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    save();
  }

  // ---------- wiring ----------
  $('scanBtn').addEventListener('click', startScan);
  $('stopBtn').addEventListener('click', stopScan);
  $('manualForm').addEventListener('submit', e => { e.preventDefault(); lookup($('codeInput').value); });
  $('fileInput').addEventListener('change', e => { const f = e.target.files[0]; if (f) decodeFile(f); e.target.value = ''; });
  document.querySelectorAll('.examples button').forEach(b => b.addEventListener('click', () => { $('codeInput').value = b.dataset.code; lookup(b.dataset.code); }));
  $('shareBtn').addEventListener('click', share);
  $('saveBtn').addEventListener('click', save);
  $('tabBarcode').addEventListener('click', () => setMode('barcode'));
  $('tabLabel').addEventListener('click', () => setMode('label'));
  $('fallbackBtn').addEventListener('click', () => { setStatus(''); setMode('label'); $('labelPanel').scrollIntoView({ behavior: 'smooth' }); });
  $('labelFiles').addEventListener('change', e => {
    labelFiles = Array.from(e.target.files || []).slice(0, 3);
    $('labelFilesText').textContent = labelFiles.length ? `✅ ${labelFiles.length} photo${labelFiles.length > 1 ? 's' : ''} selected (tap to change)` : '📸 Take or choose label photo(s)';
    $('readLabelBtn').disabled = !labelFiles.length;
    if (labelFiles.length) readLabel();
  });
  $('frontFile').addEventListener('change', e => { frontFile = e.target.files[0] || null; $('frontFileText').textContent = frontFile ? '✅ Front photo added' : 'Optional: front-of-package photo for the poster'; });
  $('readLabelBtn').addEventListener('click', readLabel);
  $('generateBtn').addEventListener('click', generateFromLabel);
  $('fHeadline').addEventListener('input', () => { headlineTouched = true; });
  ['fName', 'fIngredients'].forEach(id => $(id).addEventListener('input', updateHeadline));
  const qp = new URLSearchParams(location.search).get('code');
  if (new URLSearchParams(location.search).get('mode') === 'label') setMode('label');
  if (qp) { $('codeInput').value = qp; lookup(qp); }
  window.__xray = { lookup, setMode, get current() { return current; } };
})();

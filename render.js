/* Ingredient X-Ray poster renderer (1080x1350 canvas). */
(function (root) {
  'use strict';
  const W = 1080, H = 1350, FLOOR = 1050;
  const SHAPES = {
    // profile: [yFrac from bottom, half-width fraction], cap: [yFrom, yTo, hw], fill: top of liquid
    squeeze: { aspect: 0.5, fill: 0.62, profile: [[0, .9], [.025, 1], [.56, 1], [.63, .93], [.72, .6], [.79, .57], [.8, .57]], cap: [.8, 1, .58, 'squeeze'] },
    bottle: { aspect: 0.36, fill: 0.78, profile: [[0, .86], [.025, .96], [.09, 1], [.3, .94], [.36, 1], [.58, .97], [.72, .55], [.84, .31], [.88, .31]], cap: [.88, 1, .34, 'screw'] },
    can: { aspect: 0.56, fill: 0.9, profile: [[0, .82], [.03, 1], [.92, 1], [.97, .86], [1, .85]], cap: null, rim: true },
    jar: { aspect: 0.8, fill: 0.82, profile: [[0, .94], [.025, 1], [.8, 1], [.84, .9], [.86, .9]], cap: [.86, 1, .95, 'lid'] },
    box: { aspect: 0.68, fill: 0.93, profile: [[0, 1], [1, 1]], cap: null, box: true },
    bag: { aspect: 0.72, fill: 0.82, profile: [[0, .9], [.05, 1], [.85, 1], [.93, .92], [.94, .92]], cap: [.94, 1, .92, 'crimp'] },
    tub: { aspect: 1.05, fill: 0.84, profile: [[0, .82], [.02, .86], [.88, 1], [.9, 1]], cap: [.9, 1, 1.03, 'lid'] },
  };

  function hwAt(profile, y) {
    if (y <= profile[0][0]) return profile[0][1];
    for (let i = 1; i < profile.length; i++) {
      const [y1, w1] = profile[i - 1], [y2, w2] = profile[i];
      if (y <= y2) return w1 + (w2 - w1) * (y - y1) / Math.max(1e-6, y2 - y1);
    }
    return profile[profile.length - 1][1];
  }
  function outlinePath(ctx, s, cx, bottom, w, h, inset) {
    const prof = s.profile, top = prof[prof.length - 1][0];
    const steps = 120; ctx.beginPath();
    for (let i = 0; i <= steps; i++) { const yf = top * i / steps; const x = cx - (hwAt(prof, yf) * w / 2 - inset); const y = bottom - inset - yf * (h - 2 * inset); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    for (let i = steps; i >= 0; i--) { const yf = top * i / steps; const x = cx + (hwAt(prof, yf) * w / 2 - inset); const y = bottom - inset - yf * (h - 2 * inset); ctx.lineTo(x, y); }
    ctx.closePath();
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function wrap(ctx, text, maxW, maxLines) {
    const words = text.split(/\s+/); const lines = []; let cur = '';
    for (const wd of words) {
      const t = cur ? cur + ' ' + wd : wd;
      if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = wd; }
    }
    if (cur) lines.push(cur);
    if (lines.length > maxLines) { const keep = lines.slice(0, maxLines); let last = keep[maxLines - 1]; while (ctx.measureText(last + '…').width > maxW && last.length > 1) last = last.slice(0, -1); keep[maxLines - 1] = last + '…'; return keep; }
    return lines;
  }
  function rand(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function texture(ctx, tex, x0, y0, x1, y1, R) {
    const area = (x1 - x0) * (y1 - y0);
    if (tex === 'grain' || tex === 'powder' || tex === 'mixed') {
      const nDots = Math.min(1400, area / (tex === 'powder' ? 40 : 90));
      for (let i = 0; i < nDots; i++) {
        const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0), r = tex === 'powder' ? 0.8 + R() : 1.2 + R() * 2.2;
        ctx.fillStyle = R() < .5 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.18)';
        ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
      }
    } else if (tex === 'bubbles') {
      const nb = Math.min(160, area / 900);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < nb; i++) { const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0), r = 2 + R() * 5; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.stroke(); }
    } else if (tex === 'oil' || tex === 'syrup') {
      const g = ctx.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, 'rgba(255,255,255,0.0)'); g.addColorStop(0.25, 'rgba(255,255,255,0.18)'); g.addColorStop(0.4, 'rgba(255,255,255,0.03)'); g.addColorStop(1, 'rgba(0,0,0,0.12)');
      ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
  }

  function drawCap(ctx, s, cx, bottom, w, h) {
    if (!s.cap) return;
    const [yf0, yf1, hw, kind] = s.cap;
    const y0 = bottom - yf1 * h, y1 = bottom - yf0 * h, cw = hw * w;
    const g = ctx.createLinearGradient(cx - cw / 2, 0, cx + cw / 2, 0);
    g.addColorStop(0, '#cfcfd4'); g.addColorStop(0.3, '#ffffff'); g.addColorStop(0.7, '#f0f0f3'); g.addColorStop(1, '#b9b9bf');
    ctx.fillStyle = g;
    if (kind === 'crimp') {
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(cx - cw / 2, y0, cw, y1 - y0);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
      for (let x = cx - cw / 2; x < cx + cw / 2; x += 10) { ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke(); }
      return;
    }
    roundRect(ctx, cx - cw / 2, y0, cw, y1 - y0, Math.min(10, cw * .08)); ctx.fill();
    if (kind === 'squeeze') {
      ctx.fillStyle = '#1d2a5c'; ctx.fillRect(cx - cw / 2, y0 + 6, cw, (y1 - y0) * 0.09);
      ctx.fillStyle = '#d32f2f'; ctx.fillRect(cx - cw / 2, y1 - (y1 - y0) * 0.11, cw, (y1 - y0) * 0.09);
    } else if (kind === 'screw') {
      ctx.fillStyle = '#c62828'; roundRect(ctx, cx - cw / 2, y0, cw, y1 - y0, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
      for (let x = cx - cw / 2 + 6; x < cx + cw / 2 - 3; x += 7) { ctx.beginPath(); ctx.moveTo(x, y0 + 4); ctx.lineTo(x, y1 - 4); ctx.stroke(); }
    } else if (kind === 'lid') {
      ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 2;
      for (let k = 1; k < 4; k++) { const yy = y0 + (y1 - y0) * k / 4; ctx.beginPath(); ctx.moveTo(cx - cw / 2 + 4, yy); ctx.lineTo(cx + cw / 2 - 4, yy); ctx.stroke(); }
    }
  }

  function drawGlass(ctx, s, cx, bottom, w, h) {
    ctx.save();
    outlinePath(ctx, s, cx, bottom, w, h, 0);
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke();
    ctx.clip();
    const top = s.profile[s.profile.length - 1][0];
    const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.28)'); g.addColorStop(0.08, 'rgba(255,255,255,0.05)'); g.addColorStop(0.2, 'rgba(255,255,255,0.16)');
    g.addColorStop(0.28, 'rgba(255,255,255,0.0)'); g.addColorStop(0.82, 'rgba(255,255,255,0.0)'); g.addColorStop(0.9, 'rgba(255,255,255,0.14)'); g.addColorStop(1, 'rgba(255,255,255,0.3)');
    ctx.fillStyle = g; ctx.fillRect(cx - w / 2, bottom - top * h, w, top * h);
    ctx.restore();
    if (s.rim) {
      const prof = s.profile, topY = bottom - h, hw = prof[prof.length - 1][1] * w / 2;
      ctx.fillStyle = '#d9d9de'; roundRect(ctx, cx - hw - 4, topY - 6, 2 * hw + 8, 12, 6); ctx.fill();
      ctx.fillStyle = '#b5b5bb'; roundRect(ctx, cx - hw * .35, topY - 10, hw * .7, 8, 4); ctx.fill();
    }
    if (s.box) { // folded top flaps
      const topY = bottom - h; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - w / 2, topY); ctx.lineTo(cx - w / 2 + 18, topY - 22); ctx.lineTo(cx + w / 2 - 18, topY - 22); ctx.lineTo(cx + w / 2, topY); ctx.stroke();
    }
    // bottom thickness
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    const bw = hwAt(s.profile, 0.01) * w; roundRect(ctx, cx - bw / 2 + 6, bottom - 10, bw - 12, 8, 4); ctx.fill();
  }

  function layerCuts(s, w, h, shares) {
    // interior area cumulative from bottom; returns y fractions for each boundary
    const N = 600, fill = s.fill, inset = 6, A = [0];
    for (let i = 1; i <= N; i++) { const yf = fill * i / N; A.push(A[i - 1] + Math.max(0, hwAt(s.profile, yf) * w - 2 * inset)); }
    const total = A[N];
    const cuts = [0]; let cum = 0;
    for (const sh of shares) {
      cum += sh; const target = total * Math.min(1, cum);
      let k = 0; while (k < N && A[k] < target) k++;
      cuts.push(fill * k / N);
    }
    return cuts;
  }

  /**
   * draw(canvas, {product, result, image, headline, container})
   */
  function draw(canvas, opt) {
    const { product, result } = opt;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const R = rand(1234567);
    // background
    let g = ctx.createRadialGradient(W / 2, 520, 80, W / 2, 620, 900);
    g.addColorStop(0, '#34343a'); g.addColorStop(0.55, '#1b1b1f'); g.addColorStop(1, '#0b0b0d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // floor
    g = ctx.createLinearGradient(0, FLOOR - 40, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.25, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0.75)');
    ctx.fillStyle = g; ctx.fillRect(0, FLOOR - 40, W, H - FLOOR + 40);
    // subtle noise
    for (let i = 0; i < 5000; i++) { ctx.fillStyle = R() < .5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)'; ctx.fillRect(R() * W, R() * H, 2, 2); }

    // headline
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#ffffff';
    let fs = 104; const hl = opt.headline;
    do { ctx.font = `${fs}px Anton, Impact, 'Arial Narrow Bold', sans-serif`; fs -= 4; } while (ctx.measureText(hl).width > 980 && fs > 40);
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 12; ctx.fillText(hl, W / 2, 170); ctx.shadowBlur = 0;
    ctx.font = '700 30px Inter, -apple-system, Helvetica, Arial, sans-serif'; ctx.fillStyle = '#b9b9c0';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
    ctx.fillText(opt.subtitle || 'ESTIMATED SHARE BY WEIGHT', W / 2, 228);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

    // container geometry
    const s = SHAPES[opt.container] || SHAPES.jar;
    let ch = 640, cw = ch * s.aspect; if (cw > 330) { cw = 330; ch = cw / s.aspect; }
    if (s.aspect > 0.9) { cw = 330; ch = Math.min(640, cw / s.aspect); }
    const cx = 575, bottom = FLOOR;
    // product photo
    const img = opt.image;
    const px1 = 400, pMaxW = 330;
    let pw = pMaxW, ph = ch;
    if (product._emoji) {
      const xx = 60, cxE = xx + 150;
      const eg = ctx.createRadialGradient(cxE, bottom - 260, 10, cxE, bottom - 260, 240);
      eg.addColorStop(0, 'rgba(255,255,255,0.10)'); eg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = eg; ctx.fillRect(xx - 100, bottom - 520, 500, 520);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = "250px 'Apple Color Emoji','Noto Color Emoji','Segoe UI Emoji', sans-serif";
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 20; ctx.fillText(product._emoji, cxE, bottom - 200); ctx.restore();
      ctx.textBaseline = 'alphabetic';
      const sg = ctx.createRadialGradient(cxE, bottom + 6, 4, cxE, bottom + 6, 200);
      sg.addColorStop(0, 'rgba(0,0,0,0.55)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sg; ctx.fillRect(cxE - 300, bottom - 20, 600, 60);
    } else if (img && img.width) {
      const ar = img.width / img.height;
      ph = Math.min(ch, 660); pw = ph * ar; if (pw > pMaxW) { pw = pMaxW; ph = pw / ar; }
      const x = px1 - pw - 10 + (pMaxW - pw) / 2 * 0.0, y = bottom - ph;
      const xx = Math.max(40, (px1 - 10 + 40) / 2 - pw / 2);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
      roundRect(ctx, xx, y, pw, ph, 18); ctx.fillStyle = '#222'; ctx.fill(); ctx.restore();
      ctx.save(); roundRect(ctx, xx, y, pw, ph, 18); ctx.clip(); ctx.drawImage(img, xx, y, pw, ph); ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; roundRect(ctx, xx, y, pw, ph, 18); ctx.stroke();
      // floor reflection shadow
      const sg = ctx.createRadialGradient(xx + pw / 2, bottom + 6, 4, xx + pw / 2, bottom + 6, pw * 0.7);
      sg.addColorStop(0, 'rgba(0,0,0,0.55)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sg; ctx.fillRect(xx - pw, bottom - 20, pw * 3, 60);
    } else {
      const xx = 60; ctx.fillStyle = 'rgba(255,255,255,0.06)'; roundRect(ctx, xx, bottom - 420, 300, 420, 18); ctx.fill();
      ctx.fillStyle = '#9a9aa2'; ctx.font = '700 26px Inter, sans-serif'; ctx.textAlign = 'center';
      wrap(ctx, (product.product_name || 'Product').toUpperCase(), 260, 4).forEach((l, i) => ctx.fillText(l, xx + 150, bottom - 250 + i * 34));
      ctx.font = '500 20px Inter, sans-serif'; ctx.fillText('no photo on Open Food Facts', xx + 150, bottom - 80);
    }

    // shadow under container
    const sg2 = ctx.createRadialGradient(cx, bottom + 4, 4, cx, bottom + 4, cw * 0.75);
    sg2.addColorStop(0, 'rgba(0,0,0,0.6)'); sg2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sg2; ctx.fillRect(cx - cw, bottom - 20, cw * 2, 50);

    // layers (first ingredient on top, like the original graphic)
    const groups = result.groups;
    const vis = groups.map(gp => Math.max(gp.est, 1.6));
    const vsum = vis.reduce((a, v) => a + v, 0);
    const bottomUp = groups.slice().reverse(), visUp = vis.slice().reverse().map(v => v / vsum);
    const cuts = layerCuts(s, cw, ch, visUp);
    ctx.save(); outlinePath(ctx, s, cx, bottom, cw, ch, 6); ctx.clip();
    const yOf = f => bottom - 6 - f * (ch - 12);
    const mids = [];
    bottomUp.forEach((gp, i) => {
      const yTop = yOf(cuts[i + 1]), yBot = yOf(cuts[i]);
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(cx - cw / 2, yTop, cw, yBot - yTop + 0.5);
      ctx.fillStyle = gp.color; ctx.fillRect(cx - cw / 2, yTop, cw, yBot - yTop + 0.5);
      texture(ctx, gp.tex, cx - cw / 2, yTop, cx + cw / 2, yBot, R);
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(cx - cw / 2, yTop, cw, 1.5);
      mids.push({ gp, y: (yTop + yBot) / 2, yf: (cuts[i] + cuts[i + 1]) / 2 });
    });
    // meniscus at the top of the fill
    const yTopFill = yOf(cuts[cuts.length - 1]);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(cx - cw / 2, yTopFill - 1, cw, 2.5);
    ctx.restore();
    drawGlass(ctx, s, cx, bottom, cw, ch);
    drawCap(ctx, s, cx, bottom, cw, ch);

    // labels
    const LX = 790, LW = 270;
    const blocks = mids.slice().reverse().map(m => {
      ctx.font = '800 25px Inter, sans-serif';
      const lines = wrap(ctx, m.gp.name.toUpperCase(), LW, m.gp.isRest ? 4 : 3);
      const showRange = !m.gp.fixed && (m.gp.hi - m.gp.lo) >= 1;
      const hgt = 50 + lines.length * 29 + ((showRange || m.gp.fixed) ? 26 : 0) + 12;
      return { m, lines, showRange, h: hgt, want: m.y - 30 };
    });
    // de-overlap
    const topLimit = 300, botLimit = FLOOR + 40;
    let y = topLimit;
    blocks.forEach(b => { b.y = Math.max(b.want, y); y = b.y + b.h; });
    let over = y - botLimit;
    if (over > 0) for (let i = blocks.length - 1; i >= 0; i--) { const nb = blocks[i]; const lim = i < blocks.length - 1 ? blocks[i + 1].y - nb.h : botLimit - nb.h; nb.y = Math.min(nb.y, lim); }
    blocks.forEach(b => b.y = Math.max(topLimit, b.y));
    ctx.textAlign = 'left';
    blocks.forEach(b => {
      const edgeX = cx + hwAt(s.profile, b.m.yf * s.fill) * cw / 2;
      const ly = b.y + 30;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(edgeX - 4, b.m.y); ctx.lineTo(LX - 34, b.m.y); ctx.lineTo(LX - 34, ly); ctx.lineTo(LX - 12, ly); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(edgeX - 4, b.m.y, 4.5, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#3fc8ff'; ctx.font = '800 46px Inter, sans-serif'; ctx.fillText(b.m.gp.label, LX, ly + 16);
      ctx.fillStyle = '#ffffff'; ctx.font = '800 25px Inter, sans-serif';
      b.lines.forEach((l, i) => ctx.fillText(l, LX, ly + 50 + i * 29));
      if (b.showRange) {
        ctx.fillStyle = '#9fa3ad'; ctx.font = '500 20px Inter, sans-serif';
        ctx.fillText(`likely ${Math.round(b.m.gp.lo)}–${Math.round(b.m.gp.hi)}%`, LX, ly + 50 + b.lines.length * 29 + 2);
      } else if (b.m.gp.fixed) {
        ctx.fillStyle = '#9fa3ad'; ctx.font = '500 20px Inter, sans-serif'; ctx.fillText('stated on label', LX, ly + 50 + b.lines.length * 29 + 2);
      }
    });

    // footer: disclosure + confidence + source
    ctx.textAlign = 'center';
    if (opt.noFooter) return canvas;
    if (product._whole) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(60, 1112, W - 120, 1.5);
      ctx.fillStyle = '#ececf0'; ctx.font = '700 25px Inter, sans-serif';
      ctx.fillText('Typical composition per 100 g. Varies by variety and preparation.', W / 2, 1156);
      ctx.fillStyle = '#85858d'; ctx.font = '500 20px Inter, sans-serif';
      ctx.fillText('data: approximate USDA FoodData Central averages', W / 2, 1199);
    } else {
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(60, 1112, W - 120, 1.5);
    ctx.fillStyle = '#ececf0'; ctx.font = '700 25px Inter, sans-serif';
    ctx.fillText('Estimated from ingredient order and nutrition facts. Not manufacturer data.', W / 2, 1156);
    const conf = result.confidence, cc = conf === 'High' ? '#4cd964' : conf === 'Medium' ? '#ffcc00' : '#ff6b5b';
    ctx.font = '700 23px Inter, sans-serif';
    const ctext = `Confidence: ${conf.toUpperCase()}  ·  "likely" = 80% plausible range`;
    const tw = ctx.measureText(ctext).width;
    ctx.fillStyle = cc; ctx.beginPath(); ctx.arc(W / 2 - tw / 2 - 16, 1191, 8, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#c9c9cf'; ctx.fillText(ctext, W / 2 + 6, 1199);
    ctx.fillStyle = '#85858d'; ctx.font = '500 20px Inter, sans-serif';
    const brand = product.brands && product.brands.split(',')[0].trim();
    const pname = (brand && product.product_name && product.product_name.toLowerCase().includes(brand.toLowerCase())) ? product.product_name : [brand, product.product_name].filter(Boolean).join(' · ');
    const src = product._fromLabel ? `${pname ? pname + '  ·  ' : ''}data: read from a label photo (OCR, reviewed by user)` : `${pname ? pname + '  ·  ' : ''}barcode ${product.code || ''}  ·  data: Open Food Facts (ODbL)`;
    wrap(ctx, src, 960, 2).forEach((l, i) => ctx.fillText(l, W / 2, 1236 + i * 26));
    if (result.warnings && result.warnings.some(w => /agree|truncated|conflict/.test(w))) {
      ctx.fillStyle = '#ffb04d'; ctx.font = '600 19px Inter, sans-serif'; ctx.fillText('⚠ Source data may be incomplete', W / 2, 1290);
    }
    }
    // brand mark
    ctx.font = '800 22px Inter, sans-serif'; const bt = 'INGREDIENT X-RAY'; const bw = ctx.measureText(bt).width + 36;
    ctx.save(); ctx.translate(W / 2, 1318); ctx.transform(1, 0, -0.18, 1, 0, 0);
    ctx.fillStyle = '#ffffff'; roundRect(ctx, -bw / 2, -16, bw, 32, 3); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#111'; ctx.fillText(bt, W / 2, 1326);
    return canvas;
  }

  function ring(ctx, x, y, r, lw, score, color) {
    ctx.lineCap = 'round'; ctx.lineWidth = lw;
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    const a0 = -Math.PI / 2, a1 = a0 + Math.PI * 2 * Math.max(0.01, score / 100);
    ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = 30; ctx.strokeStyle = color; ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.stroke(); ctx.restore();
  }
  /** 9:16 story card: score + layered visual + reasons + disclosure */
  function drawStory(canvas, opt) {
    const SW = 1080, SH = 1920; canvas.width = SW; canvas.height = SH;
    const ctx = canvas.getContext('2d'); const sc = opt.score;
    let g = ctx.createLinearGradient(0, 0, 0, SH); g.addColorStop(0, '#0d0d10'); g.addColorStop(0.5, '#141418'); g.addColorStop(1, '#08080a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, SW, SH);
    g = ctx.createRadialGradient(SW / 2, 330, 20, SW / 2, 330, 620); g.addColorStop(0, sc.band.color + '44'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, SW, 900);
    const SF = "-apple-system, 'SF Pro Display', Inter, system-ui, sans-serif";
    ctx.textAlign = 'center'; ctx.fillStyle = '#8e8e93'; ctx.font = `600 30px ${SF}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ctx.fillText('INGREDIENT X-RAY', SW / 2, 110);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.fillStyle = '#ffffff'; ctx.font = `700 46px ${SF}`;
    const nm = opt.title || opt.product.product_name || 'This product';
    wrap(ctx, nm, 900, 1).forEach(l => ctx.fillText(l, SW / 2, 180));
    // ring
    const cy = 420; ring(ctx, SW / 2, cy, 175, 34, sc.score, sc.band.color);
    ctx.fillStyle = '#fff'; ctx.font = `800 150px ${SF}`; ctx.textBaseline = 'middle'; ctx.fillText(String(sc.score), SW / 2, cy - 4);
    ctx.textBaseline = 'alphabetic'; ctx.font = `600 30px ${SF}`; ctx.fillStyle = '#8e8e93'; ctx.fillText('/ 100', SW / 2, cy + 95);
    ctx.font = `700 40px ${SF}`; ctx.fillStyle = sc.band.color; ctx.fillText(`Longevity Score · ${sc.band.name}`, SW / 2, cy + 255);
    // poster without its footer
    const pc = document.createElement('canvas'); draw(pc, Object.assign({}, opt, { noFooter: true }));
    const top = 700, ph = 840, sw = 1080, sy = 40, sh = 1100;
    const scale = ph / sh, dw = sw * scale;
    ctx.save(); roundRect(ctx, (SW - dw) / 2, top, dw, ph, 40); ctx.clip(); ctx.drawImage(pc, 0, sy, sw, sh, (SW - dw) / 2, top, dw, ph); ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 2; roundRect(ctx, (SW - dw) / 2, top, dw, ph, 40); ctx.stroke();
    // reasons
    let y = top + ph + 78; ctx.textAlign = 'left'; ctx.font = `600 32px ${SF}`;
    const rs = sc.down.slice(0, 2).concat(sc.up.slice(0, sc.down.length >= 2 ? 1 : 3 - sc.down.slice(0, 2).length)).slice(0, 3);
    rs.forEach(r => {
      ctx.fillStyle = r.pts > 0 ? '#30d158' : '#ff453a'; ctx.fillText(r.pts > 0 ? '▲' : '▼', 120, y);
      ctx.fillStyle = '#e5e5ea'; wrap(ctx, r.label, 760, 1).forEach(l => ctx.fillText(l, 170, y));
      ctx.fillStyle = '#8e8e93'; ctx.textAlign = 'right'; ctx.fillText((r.pts > 0 ? '+' : '') + r.pts, SW - 120, y); ctx.textAlign = 'left';
      y += 54;
    });
    ctx.textAlign = 'center'; ctx.fillStyle = '#8e8e93'; ctx.font = `500 23px ${SF}`;
    ['Estimate from public label data, inspired by longevity research.', 'Not medical advice. Not endorsed by Bryan Johnson or any expert.'].forEach((l, i) => ctx.fillText(l, SW / 2, SH - 130 + i * 34));
    ctx.fillStyle = '#ffffff'; ctx.font = `600 26px ${SF}`; ctx.fillText(opt.url || 'alexmarkop7.github.io/Ingredient-xray', SW / 2, SH - 40);
    return canvas;
  }
  root.XRayRender = { draw, drawStory, ring, SHAPES, W, H };
})(typeof self !== 'undefined' ? self : this);

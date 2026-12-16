/* Photobooth · Triawan Bigwanto — kamera, hitung mundur, strip, filter, unduh. Semua di browser. */
(() => {
  const $ = (id) => document.getElementById(id);
  const view = $('view'), vctx = view.getContext('2d', { willReadFrequently: true });
  const out = $('out'), octx = out.getContext('2d', { willReadFrequently: true });
  const video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.setAttribute('playsinline', '');

  const LAYOUTS = {
    single: { W: 1080, H: 1350, slots: [[50, 50, 980, 1110]], cap: 1160 },
    strip:  { W: 600, H: 1560, slots: [[36, 36, 528, 396], [36, 452, 528, 396], [36, 868, 528, 396]], cap: 1264 },
    grid:   { W: 1080, H: 1350, slots: [[44, 44, 487, 584], [549, 44, 487, 584], [44, 646, 487, 584], [549, 646, 487, 584]], cap: 1230 },
    strip4: { W: 600, H: 1960, slots: [[36, 36, 528, 396], [36, 448, 528, 396], [36, 860, 528, 396], [36, 1272, 528, 396]], cap: 1680 },
    polaroid: { W: 1080, H: 1300, slots: [[60, 60, 960, 960]], cap: 1040 },
  };
  const S = { layout: 'strip', filter: 'normal', frame: '#111114', shots: [], round: 1, share: null, stk: [], timer: 3, gap: 0.9, ov: [], art: null, bg: 'asli', bgImg: null, duo: null, stream: null, facing: 'user', busy: false, url: null };

  /* ---------- filter (sama untuk pratinjau dan hasil) ---------- */
  const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
  const FILTERS = {
    normal: null,
    bw: (r, g, b) => { const l = clamp((0.299 * r + 0.587 * g + 0.114 * b - 128) * 1.12 + 128); return [l, l, l]; },
    warm: (r, g, b) => [clamp(r * 1.08 + 12), clamp(g * 1.02 + 5), clamp(b * 0.88)],
    cool: (r, g, b) => [clamp(r * 0.9), clamp(g * 1.0 + 4), clamp(b * 1.1 + 12)],
    vintage: (r, g, b) => {
      const sr = 0.393 * r + 0.769 * g + 0.189 * b, sg = 0.349 * r + 0.686 * g + 0.168 * b, sb = 0.272 * r + 0.534 * g + 0.131 * b;
      return [clamp((r * 0.55 + sr * 0.45) * 0.88 + 22), clamp((g * 0.55 + sg * 0.45) * 0.88 + 18), clamp((b * 0.55 + sb * 0.45) * 0.85 + 20)];
    },
    sepia: (r, g, b) => [clamp(0.393 * r + 0.769 * g + 0.189 * b), clamp(0.349 * r + 0.686 * g + 0.168 * b), clamp(0.272 * r + 0.534 * g + 0.131 * b)],
    fade: (r, g, b) => { const l = 0.299 * r + 0.587 * g + 0.114 * b; return [clamp((l + (r - l) * 0.7) * 0.78 + 46), clamp((l + (g - l) * 0.7) * 0.78 + 44), clamp((l + (b - l) * 0.7) * 0.78 + 50)]; },
    film: (r, g, b) => {
      const c = (v) => { const t = v / 255; return 255 * (t * t * (3 - 2 * t)); }; // kurva S
      return [clamp(c(r) * 0.94 + 14), clamp(c(g) * 0.92 + 16), clamp(c(b) * 0.84 + 12)];
    },
    noir: (r, g, b) => { const l = 0.299 * r + 0.587 * g + 0.114 * b, t = l / 255, v = clamp(255 * (t * t * (3 - 2 * t)) * 1.08 - 6); return [v, v, v]; },
    pink: (r, g, b) => [clamp(r * 1.02 + 26), clamp(g * 0.94 + 10), clamp(b * 1.0 + 24)],
    teal: (r, g, b) => { const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255; return [clamp(r * 1.04 + (l - 0.5) * 34), clamp(g * 1.0 + 2), clamp(b * 1.0 - (l - 0.5) * 46)]; },
    pop: (r, g, b) => { const l = 0.299 * r + 0.587 * g + 0.114 * b; return [clamp(((l + (r - l) * 1.4) - 128) * 1.12 + 128), clamp(((l + (g - l) * 1.4) - 128) * 1.12 + 128), clamp(((l + (b - l) * 1.4) - 128) * 1.12 + 128)]; },
  };
  function applyFilter(ctx, x, y, w, h, key) {
    const f = FILTERS[key || S.filter]; if (!f) return;
    const img = ctx.getImageData(x, y, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const o = f(d[i], d[i + 1], d[i + 2]); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; }
    ctx.putImageData(img, x, y);
  }
  function drawCover(ctx, src, sw, sh, x, y, w, h, mirror) {
    const s = Math.max(w / sw, h / sh), dw = sw * s, dh = sh * s;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    if (mirror) { ctx.translate(x * 2 + w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(src, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
  }

  // foto di slot: cover + zoom + geser (ox/oy -1..1)
  function drawShot(ctx, s, x, y, w, h) {
    const z = s.zoom || 1, k = Math.max(w / s.w, h / s.h) * z, dw = s.w * k, dh = s.h * k;
    const px = x + (w - dw) / 2 + (s.ox || 0) * (dw - w) / 2, py = y + (h - dh) / 2 + (s.oy || 0) * (dh - h) / 2;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.drawImage(s.src, px, py, dw, dh);
    ctx.restore();
  }

  /* ---------- suara ---------- */
  let ac = null;
  function beep(f, dur, vol) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(1e-4, t + dur);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur);
    } catch (e) { /* tanpa suara */ }
  }
  function shutterSound() {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const t = ac.currentTime, n = ac.createBuffer(1, ac.sampleRate * 0.12, ac.sampleRate), d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = n; g.gain.value = 0.25;
      s.connect(g); g.connect(ac.destination); s.start(t);
    } catch (e) { /* tanpa suara */ }
  }

  /* ---------- pratinjau kamera ---------- */
  function sizeView() {
    const L = LAYOUTS[S.layout], [, , w, h] = L.slots[0], k = 720 / w;
    view.width = 720; view.height = Math.round(h * k);
    $('stage').style.setProperty('--ar', w + ' / ' + h);
  }
  const pl = document.createElement('canvas'), plx = pl.getContext('2d');
  const lb1 = document.createElement('canvas'), lb2 = document.createElement('canvas');
  function loop() {
    if (S.stream && video.readyState >= 2) {
      const W = view.width, H = view.height, vw = video.videoWidth, vh = video.videoHeight, mir = S.facing === 'user';
      const mask = S.bg !== 'asli' && window.BgSeg && BgSeg.isReady() ? BgSeg.live(video) : null;
      if (mask) {
        // background
        if (S.bg === 'blur') {
          lb1.width = Math.max(4, vw >> 5); lb1.height = Math.max(4, vh >> 5); lb1.getContext('2d').drawImage(video, 0, 0, lb1.width, lb1.height);
          lb2.width = vw >> 3; lb2.height = vh >> 3; const l2 = lb2.getContext('2d'); l2.imageSmoothingQuality = 'high'; l2.drawImage(lb1, 0, 0, lb2.width, lb2.height);
          drawCover(vctx, lb2, lb2.width, lb2.height, 0, 0, W, H, mir);
        } else fillBg(vctx, S.bg, 0, 0, W, H, null);
        // orang
        pl.width = W; pl.height = H; plx.clearRect(0, 0, W, H);
        drawCover(plx, mask, vw, vh, 0, 0, W, H, mir);
        plx.globalCompositeOperation = 'source-in'; drawCover(plx, video, vw, vh, 0, 0, W, H, mir); plx.globalCompositeOperation = 'source-over';
        vctx.drawImage(pl, 0, 0);
      } else drawCover(vctx, video, vw, vh, 0, 0, W, H, mir);
      applyFilter(vctx, 0, 0, W, H);
    }
    requestAnimationFrame(loop);
  }

  async function startCam() {
    $('err').textContent = '';
    try {
      if (S.stream) S.stream.getTracks().forEach((t) => t.stop());
      S.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: S.facing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      video.srcObject = S.stream; await video.play();
      dispatchEvent(new CustomEvent('booth3d:live', { detail: true }));
      $('start').hidden = true;
      updateUI();
      navigator.mediaDevices.enumerateDevices().then((ds) => { $('bFlip').hidden = ds.filter((d) => d.kind === 'videoinput').length < 2; }).catch(() => {});
    } catch (e) {
      $('err').textContent = 'Kamera tidak bisa dibuka (' + (e.name || 'error') + '). Izinkan akses kamera di browser, atau pakai foto dari galeri.';
    }
  }

  /* ---------- background ---------- */
  function bgOf(s) { return (s && s.bg) || S.bg; }
  function fillBg(ctx, key, x, y, w, h, s) {
    if (key === 'blur' && s) { s.blurC = s.blurC || BgSeg.blurred(s.src, s.w, s.h); drawShot(ctx, Object.assign({}, s, { src: s.blurC, w: s.w, h: s.h }), x, y, w, h); return; }
    if (key === 'upload' && S.bgImg) { drawCover(ctx, S.bgImg, S.bgImg.width, S.bgImg.height, x, y, w, h, false); return; }
    const c = window.BgSeg && BgSeg.preset(key, w, h);
    if (c) ctx.drawImage(c, x, y, w, h); else { ctx.fillStyle = '#888'; ctx.fillRect(x, y, w, h); }
  }
  function ensureCut(s) {
    if (!s || s.cut || s.cutP || !window.BgSeg) return;
    s.cutP = BgSeg.maskOf(s.src, s.w, s.h).then((m) => { s.cut = BgSeg.cutout(s.src, s.w, s.h, m); compose(); })
      .catch(() => { s.cutP = null; $('bgSt').textContent = 'AI background gagal dimuat. Coba lagi.'; });
  }
  function allShots() { return S.shots.concat(S.duo && S.duo.other ? S.duo.other : []); }
  function needCut() { return allShots().some((s) => s && bgOf(s) !== 'asli'); }
  let bgLoading = false;
  function useBg() {
    if (!needCut() && S.bg === 'asli') { $('bgSt').textContent = ''; return; }
    if (!window.BgSeg) return;
    if (!BgSeg.isReady() && !bgLoading) {
      bgLoading = true; $('bgSt').textContent = 'Memuat AI background (sekali saja, ±6 MB)…';
      BgSeg.load().then(() => { bgLoading = false; $('bgSt').textContent = ''; allShots().forEach((s) => s && bgOf(s) !== 'asli' && ensureCut(s)); })
        .catch(() => { bgLoading = false; $('bgSt').textContent = 'AI background gagal dimuat. Cek koneksi lalu coba lagi.'; });
      return;
    }
    if (BgSeg.isReady()) allShots().forEach((s) => s && bgOf(s) !== 'asli' && ensureCut(s));
  }
  // satu foto (dengan/atau tanpa background) ke kotak; clip = area yang boleh digambari orang
  function drawPerson(ctx, s, rx, ry, rw, rh, clip) {
    const key = bgOf(s);
    if (key !== 'asli' && s.cut) {
      ctx.save(); ctx.beginPath(); ctx.rect(clip[0], clip[1], clip[2], clip[3]); ctx.clip();
      drawShotNoClip(ctx, Object.assign({}, s, { src: s.cut }), rx, ry, rw, rh);
      ctx.restore();
    } else drawShot(ctx, s, rx, ry, rw, rh);
  }
  function drawShotNoClip(ctx, s, x, y, w, h) {
    const z = s.zoom || 1, k = Math.max(w / s.w, h / s.h) * z, dw = s.w * k, dh = s.h * k;
    ctx.drawImage(s.src, x + (w - dw) / 2 + (s.ox || 0) * (dw - w) / 2, y + (h - dh) / 2 + (s.oy || 0) * (dh - h) / 2, dw, dh);
  }
  function placeholder(ctx, x, y, w, h, label, dark) {
    ctx.fillStyle = dark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.08)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = dark ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.3)';
    ctx.font = '800 ' + Math.round(Math.min(w, h) * (label.length > 2 ? 0.12 : 0.28)) + 'px Archivo, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2);
  }
  // kotak milikku di slot i (mode berdua: setengah kiri/kanan)
  function myRect(i) {
    const [x, y, w, h] = LAYOUTS[S.layout].slots[i];
    if (!S.duo) return [x, y, w, h];
    return S.duo.role === 'a' ? [x, y, w / 2, h] : [x + w / 2, y, w / 2, h];
  }
  function drawSlot(ctx, i, x, y, w, h, dark) {
    const mine = S.shots[i];
    if (!S.duo) {
      if (!mine) return placeholder(ctx, x, y, w, h, String(i + 1), dark);
      if (bgOf(mine) !== 'asli' && mine.cut) fillBg(ctx, bgOf(mine), x, y, w, h, mine);
      drawPerson(ctx, mine, x, y, w, h, [x, y, w, h]);
      drawStk(ctx, mine, x, y, w, h, [x, y, w, h]);
      applyFilter(ctx, x, y, w, h, mine.filter || S.filter);
      return;
    }
    const other = S.duo.other && S.duo.other[i];
    const L = S.duo.role === 'a' ? mine : other, R = S.duo.role === 'a' ? other : mine;
    const hw = w / 2, key = mine ? bgOf(mine) : S.bg;
    const shared = key !== 'asli' && (!L || L.cut) && (!R || R.cut);
    if (shared) {
      // satu background untuk berdua: kelihatan seperti foto bareng
      fillBg(ctx, key, x, y, w, h, L || R);
      if (L) drawPerson(ctx, Object.assign({}, L, { bg: key }), x, y, hw, h, [x, y, w, h]);
      if (R) drawPerson(ctx, Object.assign({}, R, { bg: key }), x + hw, y, hw, h, [x, y, w, h]);
      if (!L) placeholder(ctx, x, y, hw, h, S.duo.role === 'a' ? String(i + 1) : 'Teman', dark);
      if (!R) placeholder(ctx, x + hw, y, hw, h, S.duo.role === 'b' ? String(i + 1) : 'Teman', dark);
    } else {
      if (L) drawShot(ctx, Object.assign({}, L, { cut: null }), x, y, hw, h); else placeholder(ctx, x, y, hw, h, S.duo.role === 'a' ? String(i + 1) : 'Teman', dark);
      if (R) drawShot(ctx, Object.assign({}, R, { cut: null }), x + hw, y, hw, h); else placeholder(ctx, x + hw, y, hw, h, S.duo.role === 'b' ? String(i + 1) : 'Teman', dark);
    }
    if (L) drawStk(ctx, L, x, y, hw, h, shared ? [x, y, w, h] : [x, y, hw, h]);
    if (R) drawStk(ctx, R, x + hw, y, hw, h, shared ? [x, y, w, h] : [x + hw, y, hw, h]);
    applyFilter(ctx, x, y, w, h, (mine && mine.filter) || S.filter);
  }

  /* ---------- stiker AR ---------- */
  function ensureFaces(s) {
    if (!s || s.faces || s.facesP || !window.Faces) return;
    s.facesP = Faces.detect(s.src, s.w, s.h).then((f) => { s.faces = f; compose(); })
      .catch(() => { s.facesP = null; $('stkSt').textContent = 'AI stiker gagal dimuat. Coba lagi.'; });
  }
  let stkLoading = false;
  function useStk() {
    if (!S.stk.length || !window.Faces) { $('stkSt').textContent = ''; return; }
    if (!Faces.isReady()) {
      if (stkLoading) return; stkLoading = true; $('stkSt').textContent = 'Memuat AI stiker (sekali saja)…';
      Faces.load().then(() => { stkLoading = false; $('stkSt').textContent = ''; allShots().forEach(ensureFaces); compose(); })
        .catch(() => { stkLoading = false; $('stkSt').textContent = 'AI stiker gagal dimuat. Cek koneksi lalu coba lagi.'; });
      return;
    }
    allShots().forEach(ensureFaces);
  }
  // stiker untuk satu foto yang digambar di kotak (rx,ry,rw,rh) dengan zoom/geser yang sama, dipotong ke clip
  function drawStk(ctx, s, rx, ry, rw, rh, clip) {
    if (!S.stk.length || !s || !s.faces || !s.faces.length) return;
    const z = s.zoom || 1, k = Math.max(rw / s.w, rh / s.h) * z, dw = s.w * k, dh = s.h * k;
    const px = rx + (rw - dw) / 2 + (s.ox || 0) * (dw - rw) / 2, py = ry + (rh - dh) / 2 + (s.oy || 0) * (dh - rh) / 2;
    ctx.save(); ctx.beginPath(); ctx.rect(clip[0], clip[1], clip[2], clip[3]); ctx.clip();
    Faces.draw(ctx, s.faces, S.stk, (p) => ({ x: px + p.x * k, y: py + p.y * k }));
    ctx.restore();
  }

  /* ---------- susun hasil ---------- */
  function lum(hex) { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
  function compose() {
    const L = LAYOUTS[S.layout];
    out.width = L.W; out.height = L.H;
    octx.fillStyle = S.frame; octx.fillRect(0, 0, L.W, L.H);
    const art = S.art, dark = lum(S.frame) < 0.55, ink = art && art.ink ? art.ink : dark ? '#ECEAE4' : '#111114';
    L.slots.forEach(([x, y, w, h], i) => drawSlot(octx, i, x, y, w, h, dark));
    if (art) { const im = artImg(art); if (im.complete && im.naturalWidth) octx.drawImage(im, 0, 0, L.W, L.H); }
    const showText = !art || art.text !== false;
    const capH = L.H - L.cap, cx = L.W / 2, cap = showText ? ($('tCap').value || '').trim() : '';
    const sub = showText ? ($('tSub').value || '').trim() : '';
    // QR download (pojok kanan bawah area tulisan)
    let qrW = 0, qrBelow = 0;
    if (S.share && window.QR) {
      const q = QR(0, 'L'); q.addData((location.origin + '/F/' + S.share.code).toUpperCase(), 'Alphanumeric'); q.make(); // huruf kapital = QR lebih renggang
      const n = q.getModuleCount(), maxS = Math.round(Math.min(capH * 0.9, L.W * (L.W < 700 ? 0.27 : 0.16)));
      const cell = Math.max(2, Math.floor(maxS / (n + 6))), pad = cell * 3, size = cell * n + pad * 2; // kotak bulat + zona putih 3 modul
      const below = L.W < 700; // strip: QR di tengah bawah tulisan
      const qx = below ? Math.round((L.W - size) / 2) : L.W - size - Math.round(L.W * 0.025), qy = below ? L.H - size - Math.round(capH * 0.05) : L.cap + Math.round((capH - size) / 2);
      octx.fillStyle = '#fff'; octx.fillRect(qx, qy, size, size); octx.fillStyle = '#000';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) octx.fillRect(qx + pad + c * cell, qy + pad + r * cell, cell, cell);
      if (below) qrBelow = size + Math.round(capH * 0.08); else qrW = size + Math.round(L.W * 0.03) * 2;
    }
    octx.fillStyle = ink; octx.textAlign = 'center'; octx.textBaseline = 'alphabetic';
    if ('fontStretch' in octx) octx.fontStretch = 'condensed';
    const big = Math.round(Math.min((capH - qrBelow) * 0.36, L.W * 0.085));
    let fs = big; octx.font = '900 ' + fs + 'px Archivo, sans-serif';
    const tw = Math.min(L.W * (art ? (art.capW || 0.56) : 0.86), L.W - qrW * 2);
    while (cap && octx.measureText(cap.toUpperCase()).width > tw && fs > 16) { fs -= 2; octx.font = '900 ' + fs + 'px Archivo, sans-serif'; }
    const mid = qrBelow ? L.cap + (capH - qrBelow) * (cap && sub ? 0.5 : 0.6) : L.cap + capH * (cap && sub ? 0.52 : 0.6);
    if (cap) octx.fillText(cap.toUpperCase(), cx, mid);
    if ('fontStretch' in octx) octx.fontStretch = 'normal';
    octx.globalAlpha = 0.65;
    let ss = Math.max(14, Math.round(big * 0.34)); octx.font = '500 ' + ss + 'px Archivo, sans-serif';
    while (sub && octx.measureText(sub).width > (art || qrW ? tw : L.W * 0.9) && ss > 10) { ss -= 1; octx.font = '500 ' + ss + 'px Archivo, sans-serif'; }
    if (sub) octx.fillText(sub, cx, cap ? mid + big * 0.75 : mid);
    octx.globalAlpha = 1;
    drawOverlays(octx);
    refreshDownload();
  }
  /* ---------- mode kiosk ---------- */
  const KIOSK = new URLSearchParams(location.search).get('kiosk') === '1';
  let kTimer = 0, kLeft = 0;
  function kioskReset() {
    clearInterval(kTimer); $('kRes').hidden = true;
    S.shots = []; S.round++; S.ov = []; sel = -1; ovSel = -1;
    S.share = { code: shareCode(), meta: false };
    compose(); updateUI();
  }
  function kioskShow(ok) {
    if (!$('kRes').hidden) return;
    $('kImg').src = S.url || out.toDataURL('image/jpeg', 0.9);
    const c = $('kQr'), x = c.getContext('2d');
    if (ok) {
      const q = QR(0, 'M'); q.addData(shareLink()); q.make();
      const n = q.getModuleCount(), cell = 10, pad = cell * 3; c.width = c.height = n * cell + pad * 2;
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
      for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(pad + k * cell, pad + r * cell, cell, cell);
      $('kSt').textContent = 'Simpan di HP kamu: foto, GIF, semuanya.';
    } else { c.width = c.height = 10; x.clearRect(0, 0, 10, 10); $('kSt').textContent = 'Koneksi lagi lemot, QR belum siap. Minta panitia untuk bantu ya.'; }
    $('kRes').hidden = false; kLeft = 45;
    const tick = () => { $('kCount').textContent = 'Kembali ke awal dalam ' + kLeft + ' detik'; if (kLeft-- <= 0) kioskReset(); };
    clearInterval(kTimer); tick(); kTimer = setInterval(tick, 1000);
  }
  if (KIOSK) {
    document.body.classList.add('kiosk');
    $('kFs').hidden = false;
    $('kFs').addEventListener('click', () => { const d = document.documentElement; (d.requestFullscreen ? d.requestFullscreen() : Promise.resolve()).catch(() => {}); });
    document.addEventListener('fullscreenchange', () => { $('kFs').hidden = !!document.fullscreenElement; });
    $('kDone').addEventListener('click', kioskReset);
    $('kRes').addEventListener('pointerdown', () => { kLeft = Math.max(kLeft, 20); });
    $('qrOn').checked = true;
  }

  /* ---------- QR download ---------- */
  function shareCode() { const a = new Uint8Array(10); crypto.getRandomValues(a); return Array.from(a, (v) => 'abcdefghijkmnpqrstuvwxyz23456789'[v % 32]).join(''); }
  function shareLink() { return location.origin + '/f/' + S.share.code; }
  let shareTimer = 0;
  function shareUpload(stripBlob) {
    if (!S.share) return;
    clearTimeout(shareTimer);
    const sh = S.share;
    $('qrSt').textContent = 'Menyiapkan QR…';
    shareTimer = setTimeout(async () => {
      try {
        const L = await blobUp(), put = (n, b, t) => L.upload('share/' + sh.code + '/' + n, b, { access: 'private', handleUploadUrl: '/api/efek-upload', contentType: t });
        if (!sh.meta) { await put('meta.json', new Blob([JSON.stringify({ v: 1, layout: S.layout })], { type: 'application/json' }), 'application/json'); sh.meta = true; }
        await put('strip.jpg', stripBlob, 'image/jpeg');
        if (need() > 1) { const g = makeGif(); if (g) await put('anim.gif', g, 'image/gif'); }
        if (S.share === sh) $('qrSt').textContent = 'QR siap di-scan. Link berlaku 14 hari.';
        if (KIOSK && S.share === sh && done()) kioskShow(true);
      } catch (e) { if (S.share === sh) $('qrSt').textContent = 'Gagal upload untuk QR. Coba matikan lalu nyalakan lagi.'; if (KIOSK && done()) kioskShow(false); }
    }, 1500);
  }

  /* ---------- versi cetak 4R (1200×1800 = 4×6 inci, 300 dpi) ---------- */
  function printSheet() {
    const L = LAYOUTS[S.layout], W = 1200, H = 1800, c = $('pCv'); c.width = W; c.height = H;
    const x = c.getContext('2d'), bg = S.art ? '#FFFFFF' : frameColor(); // frame gambar: sisa kertas putih
    x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, W, H);
    if (L.W < 700) {
      // strip: dua strip 2×6 inci berdampingan, potong di tengah
      for (let i = 0; i < 2; i++) {
        const k = Math.min(600 / L.W, 1800 / L.H), w = L.W * k, h = L.H * k, ox = i * 600;
        x.fillStyle = bg; x.fillRect(ox, 0, 600, 1800);
        x.drawImage(out, ox + (600 - w) / 2, (1800 - h) / 2, w, h);
      }
      x.strokeStyle = 'rgba(160,160,160,.9)'; x.setLineDash([14, 12]); x.lineWidth = 2; x.beginPath(); x.moveTo(600, 0); x.lineTo(600, 1800); x.stroke();
      $('pInfo').textContent = '2 strip dalam 1 lembar 4R. Potong di garis putus-putus tengah, jadi 2 strip 2×6 inci.';
    } else {
      // 1 foto/grid/polaroid: penuh selebar kertas, sisa atas-bawah diisi warna frame
      const k = Math.min(W / L.W, H / L.H), w = L.W * k, h = L.H * k;
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      x.drawImage(out, (W - w) / 2, (H - h) / 2, w, h);
      $('pInfo').textContent = '1 foto di lembar 4R, tanpa potongan.';
    }
  }
  $('bPrint').addEventListener('click', () => { printSheet(); $('pRes').hidden = false; });
  $('pClose').addEventListener('click', () => { $('pRes').hidden = true; });
  $('pDl').addEventListener('click', () => { $('pCv').toBlob((b) => b && dl(b, 'cetak-4R-' + Date.now() + '.jpg'), 'image/jpeg', 0.95); });

  /* ---------- GIF / video boomerang ---------- */
  let animFrames = null, animDirty = true, animTimer = 0, animIdx = 0, view2 = 'strip';
  function frameColor() {
    const L = LAYOUTS[S.layout], d = octx.getImageData(6, L.H - 6, 1, 1).data;
    return 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')';
  }
  function buildFrames() {
    const L = LAYOUTS[S.layout], n = L.slots.length;
    if (n < 2 || !done()) return null;
    const [, , sw, sh] = L.slots[0], W = 540, m = 22, iw = W - m * 2, ih = Math.round(iw * sh / sw), band = 64, H = m + ih + band;
    const bg = frameColor(), dark = lum('#' + bg.match(/\d+/g).map((v) => (+v).toString(16).padStart(2, '0')).join('')) < 0.55;
    const ink = dark ? '#ECEAE4' : '#111114';
    const cap = ($('tCap').value || '').trim().toUpperCase();
    const frames = [];
    for (let i = 0; i < n; i++) {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      drawSlot(x, i, m, m, iw, ih, dark);
      if (cap) {
        x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
        let fs = 30; x.font = '900 ' + fs + 'px Archivo, sans-serif';
        while (x.measureText(cap).width > W * 0.84 && fs > 12) { fs -= 2; x.font = '900 ' + fs + 'px Archivo, sans-serif'; }
        x.fillText(cap, W / 2, m + ih + band / 2);
      }
      frames.push(c);
    }
    const seq = frames.concat(frames.slice(1, -1).reverse()); // boomerang 1-2-3-2
    return seq;
  }
  function getFrames() { if (animDirty || !animFrames) { animFrames = buildFrames(); animDirty = false; } return animFrames; }
  function tickAnim() {
    clearTimeout(animTimer);
    if (view2 !== 'gif') return;
    const f = getFrames(), a = $('anim');
    if (f && f.length) { animIdx = (animIdx + 1) % f.length; a.width = f[0].width; a.height = f[0].height; a.getContext('2d').drawImage(f[animIdx], 0, 0); }
    animTimer = setTimeout(tickAnim, 500);
  }
  function setView(v) {
    view2 = v;
    $('vTab').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
    $('anim').hidden = v !== 'gif'; $('out').parentElement.hidden = v === 'gif';
    tickAnim();
  }
  function makeGif() {
    const f = getFrames(); if (!f) return null;
    const enc = GifEnc.GIFEncoder(), w = f[0].width, h = f[0].height;
    f.forEach((c) => {
      const d = c.getContext('2d').getImageData(0, 0, w, h).data;
      const pal = GifEnc.quantize(d, 256), idx = GifEnc.applyPalette(d, pal);
      enc.writeFrame(idx, w, h, { palette: pal, delay: 500 });
    });
    enc.finish();
    return new Blob([enc.bytes()], { type: 'image/gif' });
  }
  function pickType() { for (const t of ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']) if (window.MediaRecorder && MediaRecorder.isTypeSupported(t)) return t; return ''; }
  async function makeVideo() {
    const f = getFrames(); if (!f || !window.MediaRecorder) return null;
    const c = document.createElement('canvas'); c.width = f[0].width; c.height = f[0].height; const x = c.getContext('2d');
    x.drawImage(f[0], 0, 0);
    const st = c.captureStream(30), type = pickType(), chunks = [];
    const mr = new MediaRecorder(st, type ? { mimeType: type, videoBitsPerSecond: 4e6 } : { videoBitsPerSecond: 4e6 });
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const stopped = new Promise((r) => (mr.onstop = r));
    mr.start(200);
    for (let loop = 0; loop < 3; loop++) for (const fr of f) { const t0 = performance.now(); while (performance.now() - t0 < 500) { x.drawImage(fr, 0, 0); await wait(33); } }
    mr.stop(); await stopped;
    const mt = (mr.mimeType || type || 'video/webm').split(';')[0];
    return new Blob(chunks, { type: mt });
  }
  function dl(blob, name) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }

  let dlTimer = 0;
  function refreshDownload() {
    animDirty = true;
    clearTimeout(dlTimer);
    if (!done()) return;
    dlTimer = setTimeout(() => out.toBlob((b) => {
      if (!b) return;
      if (S.url) URL.revokeObjectURL(S.url);
      S.url = URL.createObjectURL(b); S.blob = b; sendAfter(b); shareUpload(b);
      $('bSave').href = S.url; $('bSave').download = 'photobooth-' + Date.now() + '.jpg';
    }, 'image/jpeg', 0.92), 120);
  }
  const need = () => LAYOUTS[S.layout].slots.length;
  const done = () => S.shots.filter(Boolean).length >= need();

  function updateUI() {
    const n = Math.min(S.shots.length, need());
    $('prog').textContent = n + '/' + need();
    $('acts').hidden = !done();
    const camOn = !!S.stream;
    $('bShoot').disabled = !camOn || S.busy || done();
    $('bShoot').classList.toggle('busy', S.busy);
    $('shootLbl').textContent = S.busy ? 'Lagi foto…' : done() ? 'Selesai!' : n ? 'Lanjut foto' : 'Mulai foto';
    $('shootSub').textContent = !camOn && !done() ? 'Nyalakan kamera dulu' : S.busy ? 'Lihat ke kamera ya' : done() ? 'Download hasilnya, atau foto ulang' : (need() - n) + ' pose, hitung mundur ' + S.timer + ' detik tiap pose';
    document.querySelectorAll('#cLayout button').forEach((b) => (b.disabled = S.busy));
    renderEdit(); renderDuo();
    $('ovs').hidden = !S.shots.filter(Boolean).length;
    $('stStk').hidden = !S.shots.filter(Boolean).length;
    const multi = need() > 1;
    $('vTab').hidden = !multi || !done(); $('bPrint').hidden = !done() || KIOSK; $('bGif').hidden = !multi || !done(); $('bVid').hidden = !multi || !done() || !window.MediaRecorder;
    if ((!multi || !done()) && view2 === 'gif') setView('strip');
    $('bRetake').disabled = S.busy;
  }

  /* ---------- foto ---------- */
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function capture() {
    const c = document.createElement('canvas'), w = video.videoWidth, h = video.videoHeight;
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    if (S.facing === 'user') { x.translate(w, 0); x.scale(-1, 1); }
    x.drawImage(video, 0, 0, w, h);
    return { src: c, w, h };
  }
  function afterShot(shot, i) {
    if (bgOf(shot) !== 'asli') { useBg(); if (window.BgSeg && BgSeg.isReady()) ensureCut(shot); }
    if (S.stk.length) { useStk(); if (window.Faces && Faces.isReady()) ensureFaces(shot); }
    if (S.duo) duoUpload(shot, i);
  }
  let sendTimer = 0;
  function sendBefore(canvas, i, tag) {
    if (!window.Kirim) return;
    canvas.toBlob((b) => { if (b) Kirim.send('photobooth', 'before', b, { key: 'r' + S.round + '-p' + (i + 1), label: tag || '' }); }, 'image/jpeg', 0.9);
  }
  function sendAfter(b) {
    if (!window.Kirim) return;
    clearTimeout(sendTimer);
    // tunggu sebentar: kalau filter/frame diganti, versi terakhir yang tersimpan (menimpa)
    sendTimer = setTimeout(() => Kirim.send('photobooth', 'after', b, { key: 'r' + S.round, label: 'hasil' }), 2500);
  }
  async function shoot() {
    if (S.busy || !S.stream) return;
    S.busy = true; updateUI();
    while (S.shots.length < need() && S.stream) {
      const i = S.shots.length;
      $('pose').textContent = 'Pose ' + (i + 1) + ' dari ' + need();
      for (let k = S.timer; k >= 1; k--) {
        const c = $('count'); c.textContent = k; c.classList.remove('tick'); void c.offsetWidth; c.classList.add('tick');
        beep(k === 1 ? 880 : 660, 0.12, 0.15); dispatchEvent(new CustomEvent('booth3d:count', { detail: k }));
        await wait(1000);
      }
      $('count').textContent = '';
      const shot = capture(); S.shots.push(shot); afterShot(shot, i); sendBefore(shot.src, i); shutterSound(); dispatchEvent(new CustomEvent('booth3d:flash'));
      const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
      compose(); updateUI();
      await wait(S.gap * 1000);
    }
    $('pose').textContent = '';
    S.busy = false; compose(); updateUI();
    if (done() && innerWidth <= 900) $('out').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ---------- edit per foto ---------- */
  let sel = -1; // -1 = semua
  const FNAMES = { normal: 'Normal' };
  document.querySelectorAll('#cFilter button').forEach((b) => (FNAMES[b.dataset.v] = b.textContent));
  function renderEdit() {
    const L = LAYOUTS[S.layout], n = L.slots.length, has = S.shots.filter(Boolean).length > 0;
    $('edit').hidden = !has || n < 2;
    if (sel >= n || (sel >= 0 && !S.shots[sel])) sel = -1;
    const el = $('cSlot'); el.textContent = '';
    const mk = (v, label) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.textContent = label; b.setAttribute('aria-pressed', String(sel === v)); b.disabled = v >= 0 && !S.shots[v]; el.appendChild(b); };
    mk(-1, 'Semua'); for (let i = 0; i < n; i++) mk(i, 'Foto ' + (i + 1));
    const sh = sel >= 0 ? S.shots[sel] : null;
    $('slotCtl').hidden = !sh;
    if (sh) {
      $('rZoom').value = sh.zoom || 1;
      const sb = $('sSlotBg'); sb.textContent = '';
      [['', 'Ikut semua']].concat(BGLIST.filter((o) => o[0] !== 'upload' || S.bgImg)).forEach(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sb.appendChild(o); });
      sb.value = sh.bg || '';
      const fe = $('cSlotF'); fe.textContent = '';
      [['', 'Ikut semua']].concat(Object.keys(FNAMES).map((k) => [k, FNAMES[k]])).forEach(([v, t]) => {
        const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.textContent = t;
        b.setAttribute('aria-pressed', String((sh.filter || '') === v)); fe.appendChild(b);
      });
    }
    // sorot slot terpilih di atas hasil (tidak ikut ke file)
    const hi = $('slotHi');
    if (sel >= 0) { const [x, y, w, h] = L.slots[sel]; hi.hidden = false; Object.assign(hi.style, { left: x / L.W * 100 + '%', top: y / L.H * 100 + '%', width: w / L.W * 100 + '%', height: h / L.H * 100 + '%' }); }
    else hi.hidden = true;
  }
  function pick(i) { sel = i; renderEdit(); }
  function slotAt(e) {
    const r = out.getBoundingClientRect(), L = LAYOUTS[S.layout];
    const px = (e.clientX - r.left) / r.width * L.W, py = (e.clientY - r.top) / r.height * L.H;
    return L.slots.findIndex(([x, y, w, h]) => px >= x && px <= x + w && py >= y && py <= y + h);
  }
  /* ---------- stiker emoji & teks bebas ---------- */
  let ovSel = -1;
  const OV_FONT = (o) => (o.t === 'text' ? '900 ' : '400 ') + Math.round(o.size) + 'px ' + (o.t === 'text' ? 'Archivo, sans-serif' : '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif');
  function ovBox(o) {
    octx.save(); octx.font = OV_FONT(o); const w = octx.measureText(o.text).width; octx.restore();
    return { w: Math.max(w, o.size * 0.6), h: o.size * 1.05 };
  }
  function drawOverlays(ctx) {
    S.ov.forEach((o) => {
      ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rot * Math.PI / 180);
      ctx.font = OV_FONT(o); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if ('fontStretch' in ctx) ctx.fontStretch = o.t === 'text' ? 'condensed' : 'normal';
      if (o.t === 'text') {
        if (o.outline) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, o.size * 0.14); ctx.strokeStyle = o.color === '#111114' ? '#FFFFFF' : '#111114'; ctx.strokeText(o.text, 0, 0); }
        ctx.fillStyle = o.color;
      }
      ctx.fillText(o.text, 0, 0);
      ctx.restore();
    });
  }
  function ovAt(e) {
    const r = out.getBoundingClientRect(), L = LAYOUTS[S.layout];
    const px = (e.clientX - r.left) / r.width * L.W, py = (e.clientY - r.top) / r.height * L.H;
    for (let i = S.ov.length - 1; i >= 0; i--) {
      const o = S.ov[i], b = ovBox(o), a = -o.rot * Math.PI / 180, dx = px - o.x, dy = py - o.y;
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) <= b.w / 2 + 10 && Math.abs(ly) <= b.h / 2 + 10) return { i, px, py };
    }
    return { i: -1, px, py };
  }
  function renderOv() {
    const o = S.ov[ovSel]; $('ovCtl').hidden = !o;
    $('ovHi').hidden = !o;
    if (!o) return;
    $('ovText').hidden = o.t !== 'text'; $('ovTextL').hidden = o.t !== 'text'; $('ovColors').hidden = o.t !== 'text'; $('ovOutL').hidden = o.t !== 'text';
    if (o.t === 'text') { $('ovText').value = o.text; $('ovOut').checked = !!o.outline; pressAll('#ovColors', o.color); }
    $('ovSize').value = o.size; $('ovRot').value = o.rot;
    const L = LAYOUTS[S.layout], b = ovBox(o), hi = $('ovHi');
    Object.assign(hi.style, { left: (o.x - b.w / 2 - 8) / L.W * 100 + '%', top: (o.y - b.h / 2 - 8) / L.H * 100 + '%', width: (b.w + 16) / L.W * 100 + '%', height: (b.h + 16) / L.H * 100 + '%', transform: 'rotate(' + o.rot + 'deg)' });
  }
  function addOv(o) {
    const L = LAYOUTS[S.layout];
    S.ov.push(Object.assign({ x: L.W / 2, y: L.H * 0.42, rot: o.t === 'text' ? -6 : 0, size: Math.round(L.W * (o.t === 'text' ? 0.09 : 0.14)), color: '#FFFFFF', outline: true }, o));
    ovSel = S.ov.length - 1; sel = -1; renderEdit(); renderOv(); compose();
  }
  const EMOJI = ['❤️', '😍', '🥳', '😎', '✨', '⭐', '🎉', '🎂', '🌸', '🌈', '🔥', '💯', '👑', '🦋', '🍓', '📸', '😂', '🤍', '💙', '🎓'];
  (() => { const el = $('ovEmoji'); EMOJI.forEach((e) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = e; b.dataset.e = e; el.appendChild(b); }); })();
  $('ovEmoji').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { addOv({ t: 'emoji', text: b.dataset.e }); $('ovEmoji').hidden = true; } });
  $('bAddEmoji').addEventListener('click', () => { $('ovEmoji').hidden = !$('ovEmoji').hidden; });
  $('bAddText').addEventListener('click', () => { addOv({ t: 'text', text: 'Teks kamu' }); $('ovText').focus(); $('ovText').select(); });
  $('ovText').addEventListener('input', () => { const o = S.ov[ovSel]; if (o) { o.text = $('ovText').value.slice(0, 40) || ' '; compose(); renderOv(); } });
  $('ovSize').addEventListener('input', () => { const o = S.ov[ovSel]; if (o) { o.size = +$('ovSize').value; compose(); renderOv(); } });
  $('ovRot').addEventListener('input', () => { const o = S.ov[ovSel]; if (o) { o.rot = +$('ovRot').value; compose(); renderOv(); } });
  $('ovOut').addEventListener('change', () => { const o = S.ov[ovSel]; if (o) { o.outline = $('ovOut').checked; compose(); } });
  $('ovColors').addEventListener('click', (e) => { const b = e.target.closest('button'); const o = S.ov[ovSel]; if (b && o) { o.color = b.dataset.v; pressAll('#ovColors', o.color); compose(); } });
  $('bOvDel').addEventListener('click', () => { if (ovSel > -1) { S.ov.splice(ovSel, 1); ovSel = -1; renderOv(); compose(); } });
  $('bOvDone').addEventListener('click', () => { ovSel = -1; renderOv(); });

  let drag = null;
  out.addEventListener('pointerdown', (e) => {
    const hit = ovAt(e);
    if (hit.i > -1) {
      ovSel = hit.i; sel = -1; renderEdit(); renderOv();
      const o = S.ov[hit.i]; drag = { id: e.pointerId, ov: true, dx: o.x - hit.px, dy: o.y - hit.py };
      out.setPointerCapture(e.pointerId); e.preventDefault(); return;
    }
    if (ovSel > -1) { ovSel = -1; renderOv(); }
    const i = slotAt(e); if (i < 0 || !S.shots[i]) return;
    if (i !== sel) { pick(i); return; }
    const r = out.getBoundingClientRect(), L = LAYOUTS[S.layout], [, , w, h] = myRect(i), s = S.shots[i];
    const k = Math.max(w / s.w, h / s.h) * (s.zoom || 1);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: s.ox || 0, oy: s.oy || 0, sx: (s.w * k - w) / 2 / (L.W / r.width), sy: (s.h * k - h) / 2 / (L.H / r.height) };
    out.setPointerCapture(e.pointerId); e.preventDefault();
  });
  out.addEventListener('pointermove', (e) => {
    if (drag && drag.ov && e.pointerId === drag.id) {
      const r = out.getBoundingClientRect(), L = LAYOUTS[S.layout], o = S.ov[ovSel]; if (!o) return;
      o.x = Math.max(0, Math.min(L.W, (e.clientX - r.left) / r.width * L.W + drag.dx)); o.y = Math.max(0, Math.min(L.H, (e.clientY - r.top) / r.height * L.H + drag.dy));
      compose(); renderOv(); return;
    }
    if (!drag || e.pointerId !== drag.id || sel < 0) return;
    const s = S.shots[sel], c = (v) => Math.max(-1, Math.min(1, v));
    s.ox = drag.sx > 0.5 ? c(drag.ox + (e.clientX - drag.x) / drag.sx) : 0;
    s.oy = drag.sy > 0.5 ? c(drag.oy + (e.clientY - drag.y) / drag.sy) : 0;
    compose();
  });
  const endDrag = () => { drag = null; };
  out.addEventListener('pointerup', endDrag); out.addEventListener('pointercancel', endDrag);
  async function retake(i) {
    if (S.busy) return;
    if (!S.stream) { await startCam(); if (!S.stream) return; }
    S.busy = true; updateUI();
    $('stage').scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('pose').textContent = 'Foto ' + (i + 1) + ' diulang';
    for (let k = S.timer; k >= 1; k--) {
      const c = $('count'); c.textContent = k; c.classList.remove('tick'); void c.offsetWidth; c.classList.add('tick');
      beep(k === 1 ? 880 : 660, 0.12, 0.15); dispatchEvent(new CustomEvent('booth3d:count', { detail: k }));
      await wait(1000);
    }
    $('count').textContent = ''; $('pose').textContent = '';
    const shot = capture(), old = S.shots[i]; shot.filter = old && old.filter; shot.bg = old && old.bg; S.shots[i] = shot; afterShot(shot, i);
    sendBefore(shot.src, i, 'ulang'); shutterSound(); dispatchEvent(new CustomEvent('booth3d:flash'));
    const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
    S.busy = false; compose(); updateUI();
    if (innerWidth <= 900) $('out').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ---------- pilihan background ---------- */
  const BGLIST = [['asli', 'Asli'], ['blur', 'Blur'], ['upload', 'Punyamu']].concat(window.BgSeg ? BgSeg.presets.map((p) => [p.key, p.name]) : []);
  function renderBg() {
    const el = $('cBg'); el.textContent = '';
    BGLIST.forEach(([k, name]) => {
      const b = document.createElement(k === 'upload' ? 'label' : 'button');
      if (k !== 'upload') b.type = 'button';
      b.className = 'bgc'; b.dataset.v = k; b.setAttribute('aria-pressed', String(S.bg === k)); b.title = name;
      const c = document.createElement('canvas'); c.width = 54; c.height = 72; const x = c.getContext('2d');
      if (k === 'asli') { x.fillStyle = '#2a2a33'; x.fillRect(0, 0, 54, 72); x.fillStyle = '#9A978F'; x.font = '700 11px Archivo, sans-serif'; x.textAlign = 'center'; x.fillText('ASLI', 27, 40); }
      else if (k === 'blur') { const g = x.createRadialGradient(27, 30, 4, 27, 36, 40); g.addColorStop(0, '#c9d3e8'); g.addColorStop(1, '#55607a'); x.fillStyle = g; x.fillRect(0, 0, 54, 72); x.fillStyle = 'rgba(255,255,255,.55)'; [[12, 18, 9], [42, 26, 7], [20, 56, 8]].forEach(([a, bb, r]) => { x.beginPath(); x.arc(a, bb, r, 0, 7); x.fill(); }); }
      else if (k === 'upload') { if (S.bgImg) drawCover(x, S.bgImg, S.bgImg.width, S.bgImg.height, 0, 0, 54, 72, false); else { x.fillStyle = '#1a1a20'; x.fillRect(0, 0, 54, 72); x.strokeStyle = '#9A978F'; x.setLineDash([3, 3]); x.strokeRect(6, 6, 42, 60); x.fillStyle = '#ECEAE4'; x.font = '700 22px Archivo, sans-serif'; x.textAlign = 'center'; x.fillText('+', 27, 44); } }
      else x.drawImage(BgSeg.preset(k, 54, 72), 0, 0);
      const sp = document.createElement('span'); sp.textContent = name;
      b.appendChild(c); b.appendChild(sp);
      if (k === 'upload') { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true; inp.id = 'fBg'; b.appendChild(inp); }
      el.appendChild(b);
    });
  }
  function setBg(k) {
    S.bg = k;
    $('cBg').querySelectorAll('.bgc').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.v === k)));
    useBg(); compose(); renderEdit();
  }
  $('cBg').addEventListener('click', (e) => {
    const b = e.target.closest('.bgc'); if (!b) return;
    if (b.dataset.v === 'upload') { if (S.bgImg) { setBg('upload'); } return; } // label membuka pemilih file
    setBg(b.dataset.v);
  });
  $('cBg').addEventListener('change', async (e) => {
    if (e.target.id !== 'fBg') return;
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { S.bgImg = await createImageBitmap(f); renderBg(); setBg('upload'); } catch (err) { $('bgSt').textContent = 'Gambar background tidak bisa dibuka.'; }
  });
  $('sSlotBg') && $('sSlotBg').addEventListener('change', () => { if (sel < 0) return; S.shots[sel].bg = $('sSlotBg').value || null; useBg(); compose(); });

  /* ---------- pilihan stiker ---------- */
  function renderStk() {
    const el = $('cStk'); el.textContent = '';
    if (!window.Faces) return;
    Faces.list.forEach((it) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'bgc'; b.dataset.v = it.key; b.title = it.name;
      b.setAttribute('aria-pressed', String(S.stk.includes(it.key)));
      const c = Faces.icon(it.key, 54, 72); const sp = document.createElement('span'); sp.textContent = it.name;
      b.appendChild(c); b.appendChild(sp); el.appendChild(b);
    });
  }
  $('cStk').addEventListener('click', (e) => {
    const b = e.target.closest('.bgc'); if (!b) return;
    const k = b.dataset.v, i = S.stk.indexOf(k);
    if (i > -1) S.stk.splice(i, 1); else S.stk.push(k);
    b.setAttribute('aria-pressed', String(i < 0));
    $('bStkOff').hidden = !S.stk.length;
    useStk(); compose();
  });
  $('bStkOff').addEventListener('click', () => { S.stk = []; renderStk(); $('bStkOff').hidden = true; useStk(); compose(); });

  /* ---------- mode event ---------- */
  function pressAll(sel, v) { document.querySelectorAll(sel + ' [data-v]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.v === v))); }
  async function eventInit() {
    const slug = new URLSearchParams(location.search).get('event') || (location.pathname.match(/^\/e\/([a-z0-9-]{3,24})\/?$/) || [])[1];
    if (!slug || new URLSearchParams(location.search).get('duo')) return;
    try {
      const r = await fetch('/api/event?e=' + encodeURIComponent(slug), { cache: 'no-store' });
      if (!r.ok) throw new Error('nf');
      const ev = await r.json();
      S.event = ev; if (window.Kirim) Kirim.tag = ev.slug;
      $('evName').textContent = ev.name; $('evBanner').hidden = false;
      document.title = ev.name + ' · Photobooth';
      if (LAYOUTS[ev.layout]) { S.layout = ev.layout; pressAll('#cLayout', ev.layout); }
      if (ev.filter && FILTERS[ev.filter] !== undefined) { S.filter = ev.filter; pressAll('#cFilter', ev.filter); }
      if (ev.frame) { S.frame = ev.frame; pressAll('#cFrame', ev.frame); }
      if (typeof ev.cap === 'string') $('tCap').value = ev.cap;
      if (typeof ev.sub === 'string') $('tSub').value = ev.sub;
      if (ev.art) S.evArt = ev.art;
      if (ev.bg && ev.bg !== 'asli') setBg(ev.bg);
      if (ev.stk && ev.stk.length) { S.stk = ev.stk.slice(); renderStk(); $('bStkOff').hidden = false; useStk(); }
      if (ev.qr && !S.share) { $('qrOn').checked = true; S.share = { code: shareCode(), meta: false }; }
      if (ev.lock || ev.lockAll) ['stLayout', 'stFrame'].forEach((id) => $(id).classList.add('locked'));
      if (ev.lockAll) ['stFilter', 'stBg', 'stStk'].forEach((id) => $(id).classList.add('locked'));
      renderArt(); sizeView(); compose(); updateUI();
    } catch (e) { /* event tidak ada: photobooth biasa */ }
  }

  /* ---------- foto berdua lewat link ---------- */
  const DUO_RE = /^[a-z0-9]{10}$/;
  function duoCode() { const a = new Uint8Array(10); crypto.getRandomValues(a); return Array.from(a, (v) => 'abcdefghijkmnpqrstuvwxyz23456789'[v % 32]).join(''); }
  function jpegOf(shot) {
    const m = 1600, k = Math.min(1, m / Math.max(shot.w, shot.h)), c = document.createElement('canvas');
    c.width = Math.round(shot.w * k); c.height = Math.round(shot.h * k); c.getContext('2d').drawImage(shot.src, 0, 0, c.width, c.height);
    return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88));
  }
  let blobLib = null;
  function blobUp() {
    if (blobLib) return blobLib;
    blobLib = new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = '/assets/js/blob-up.js?v=20261215'; sc.onload = () => (window.BlobUp ? ok(window.BlobUp) : no(new Error('lib'))); sc.onerror = () => { blobLib = null; no(new Error('load')); }; document.head.appendChild(sc); });
    return blobLib;
  }
  async function putDuo(name, body, type) {
    const L = await blobUp();
    return L.upload('duo/' + S.duo.code + '/' + name, body, { access: 'private', handleUploadUrl: '/api/efek-upload', contentType: type });
  }
  async function duoUpload(shot, i) {
    if (!S.duo || !S.duo.shared) return;
    try { await putDuo(S.duo.role + '-' + (i + 1) + '.jpg', await jpegOf(shot), 'image/jpeg'); } catch (e) { console.warn('duo', e && e.message); }
  }
  function duoLink() { return location.origin + '/playground/photobooth?duo=' + S.duo.code; }
  function renderDuo() {
    const d = S.duo, box = $('duo');
    $('duoInvite').hidden = !!(d && d.shared) || !done() || (d && d.role === 'b');
    $('duoShare').hidden = !(d && d.shared && d.role === 'a');
    $('duoBanner').hidden = !(d && d.role === 'b');
    if (d && d.shared && d.role === 'a') { $('duoUrl').value = duoLink(); }
    box.hidden = $('duoInvite').hidden && $('duoShare').hidden;
    const g = $('duoGhost');
    if (d && d.role === 'b' && d.other && !done()) { const o = d.other[Math.min(S.shots.length, d.other.length - 1)]; if (o) { g.hidden = false; const x = g.getContext('2d'); g.width = 120; g.height = Math.round(120 * o.h / o.w); x.drawImage(o.src, 0, 0, g.width, g.height); } }
    else g.hidden = true;
  }
  async function duoFetch(code) {
    const r = await fetch('/api/duo?code=' + code, { cache: 'no-store' });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Sesi tidak ditemukan');
    return r.json();
  }
  async function duoImg(code, f) {
    const r = await fetch('/api/duo?code=' + code + '&f=' + f, { cache: 'no-store' });
    if (!r.ok) throw new Error('foto');
    const bmp = await createImageBitmap(await r.blob());
    return { src: bmp, w: bmp.width, h: bmp.height };
  }
  async function loadOther(code, role, files, n) {
    const other = [];
    for (let i = 1; i <= n; i++) { const f = role + '-' + i + '.jpg'; other.push(files.includes(f) ? await duoImg(code, f) : null); }
    return other;
  }
  $('bDuo').addEventListener('click', async () => {
    if (!done()) return;
    const b = $('bDuo'); b.disabled = true; $('duoSt').textContent = 'Menyiapkan link…';
    try {
      S.duo = { code: duoCode(), role: 'a', shared: false, other: null };
      const meta = { v: 1, layout: S.layout, filter: S.filter, frame: S.frame, art: S.art ? S.art.src : null, cap: $('tCap').value, sub: $('tSub').value, bg: S.bg === 'upload' || S.bg === 'blur' ? 'asli' : S.bg };
      await putDuo('meta.json', new Blob([JSON.stringify(meta)], { type: 'application/json' }), 'application/json');
      S.duo.shared = true;
      for (let i = 0; i < S.shots.length; i++) await duoUpload(S.shots[i], i);
      try { localStorage.setItem('duo:' + S.duo.code, 'a'); } catch (e) {}
      history.replaceState(null, '', '?duo=' + S.duo.code);
      $('duoSt').textContent = ''; renderDuo(); compose();
    } catch (e) { S.duo = null; $('duoSt').textContent = 'Gagal bikin link. Coba lagi.'; }
    b.disabled = false;
  });
  $('bDuoCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(duoLink()); $('duoSt').textContent = 'Link disalin.'; } catch (e) { $('duoUrl').select(); } });
  $('bDuoShare').hidden = !navigator.share;
  $('bDuoShare').addEventListener('click', () => navigator.share({ title: 'Foto bareng yuk', text: 'Foto photobooth bareng aku, kamu di sebelah kanan:', url: duoLink() }).catch(() => {}));
  $('bDuoCheck').addEventListener('click', async () => {
    $('duoSt').textContent = 'Cek foto teman…';
    try {
      const j = await duoFetch(S.duo.code), n = need();
      S.duo.other = await loadOther(S.duo.code, 'b', j.files, n);
      const got = S.duo.other.filter(Boolean).length;
      $('duoSt').textContent = got ? 'Foto teman masuk (' + got + '/' + n + ').' : 'Temanmu belum foto. Coba cek lagi nanti.';
      useBg(); compose();
    } catch (e) { $('duoSt').textContent = 'Gagal cek. Coba lagi.'; }
  });
  async function duoInit() {
    const code = new URLSearchParams(location.search).get('duo');
    if (!code || !DUO_RE.test(code)) return;
    let role = 'b'; try { if (localStorage.getItem('duo:' + code) === 'a') role = 'a'; } catch (e) {}
    $('duoBannerT').textContent = 'Memuat sesi…';
    $('duoBanner').hidden = false;
    try {
      const j = await duoFetch(code), m = j.meta || {};
      if (!j.files.includes('a-1.jpg')) throw new Error('Sesi tidak ditemukan');
      if (LAYOUTS[m.layout]) { S.layout = m.layout; document.querySelectorAll('#cLayout button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.v === m.layout))); }
      if (m.filter && FILTERS[m.filter] !== undefined) { S.filter = m.filter; document.querySelectorAll('#cFilter button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.v === m.filter))); }
      if (m.frame) S.frame = m.frame;
      if (typeof m.cap === 'string') $('tCap').value = m.cap;
      if (typeof m.sub === 'string') $('tSub').value = m.sub;
      if (m.bg && m.bg !== 'asli') setBg(m.bg);
      S.duo = { code, role, shared: true, other: null, artSrc: m.art };
      const n = need();
      if (role === 'a') {
        S.shots = (await loadOther(code, 'a', j.files, n)).filter(Boolean);
        S.duo.other = await loadOther(code, 'b', j.files, n);
      } else {
        S.duo.other = await loadOther(code, 'a', j.files, n);
        S.shots = (await loadOther(code, 'b', j.files, n)).filter(Boolean);
        $('duoBannerT').textContent = 'Foto bareng temanmu! Kamu di sebelah kanan. Nyalakan kamera, lalu ikuti ' + n + ' pose temanmu.';
      }
      renderArt(); sizeView(); useBg(); compose(); updateUI();
      if (role === 'a') $('duoBanner').hidden = true;
    } catch (e) {
      $('duoBannerT').textContent = 'Link foto bareng ini tidak ditemukan atau sudah kedaluwarsa. Kamu tetap bisa foto sendiri.';
      S.duo = null; history.replaceState(null, '', location.pathname);
    }
  }

  /* ---------- frame gambar (PNG) ---------- */
  let ART = [];
  const artImgs = {};
  function artImg(f) {
    if (artImgs[f.src]) return artImgs[f.src];
    const im = new Image(); im.onload = () => { if (S.art === f) compose(); };
    im.src = f.url || '/assets/frames/' + f.src; artImgs[f.src] = im; return im;
  }
  function renderArt() {
    const el = $('cArt'); el.textContent = '';
    if (S.duo && S.duo.artSrc && !S.art && ART.length) S.art = ART.find((f) => f.src === S.duo.artSrc) || null;
    if (S.evArt && ART.length && (!S.art || S.art.src !== S.evArt) && !S.evArtDone) { S.art = ART.find((f) => f.src === S.evArt) || S.art; S.evArtDone = true; }
    const list = ART.filter((f) => f.layout === S.layout);
    if (S.art && S.art.layout !== S.layout) S.art = null;
    el.hidden = !list.length;
    list.forEach((f) => {
      const b = document.createElement('button'); b.type = 'button';
      b.setAttribute('aria-pressed', String(S.art === f));
      const th = document.createElement('img'); th.src = f.thumb || '/assets/frames/thumb/' + f.src.replace(/\.png$/, '.jpg'); th.alt = ''; th.loading = 'lazy'; th.decoding = 'async';
      const nm = document.createElement('span'); nm.textContent = f.name;
      b.title = f.name; b.appendChild(th); b.appendChild(nm);
      b.addEventListener('click', () => {
        S.art = f; artImg(f);
        el.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        $('cFrame').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        compose(); b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
      });
      el.appendChild(b);
    });
  }
  Promise.all([
    fetch('/assets/frames/frames.json?v=' + Date.now().toString(36).slice(0, -4)).then((r) => r.json()).catch(() => ({ frames: [] })),
    fetch('/api/frames').then((r) => (r.ok ? r.json() : { frames: [] })).catch(() => ({ frames: [] })),
  ]).then(([a, b]) => {
    // frame custom (upload dari admin) tampil paling depan
    ART = (b.frames || []).concat(a.frames || []).filter((f) => f.src && LAYOUTS[f.layout]);
    if (S.duo && S.duo.artSrc) S.art = ART.find((f) => f.src === S.duo.artSrc) || null;
    if (S.evArt) S.art = ART.find((f) => f.src === S.evArt) || S.art;
    renderArt(); compose();
  });

  /* ---------- kontrol ---------- */
  function chips(id, key, after) {
    const el = $(id);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      el.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
      S[key] = b.dataset.v; after && after();
    });
  }
  chips('cLayout', 'layout', () => { S.ov = []; ovSel = -1; renderOv(); renderArt(); sizeView(); compose(); updateUI(); });
  chips('cFilter', 'filter', compose);
  chips('cTimer', 'timer', () => { S.timer = +S.timer; try { localStorage.setItem('booth:timer', S.timer); } catch (e) {} updateUI(); });
  chips('cGap', 'gap', () => { S.gap = +S.gap; try { localStorage.setItem('booth:gap', S.gap); } catch (e) {} });
  try { const t = +localStorage.getItem('booth:timer'), g = +localStorage.getItem('booth:gap');
    if ([3, 5, 10].includes(t)) { S.timer = t; pressAll('#cTimer', String(t)); }
    if ([0.9, 2, 3.5].includes(g)) { S.gap = g; pressAll('#cGap', String(g)); } } catch (e) {}
  chips('cFrame', 'frame', () => { S.art = null; $('cArt').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false')); compose(); });
  $('tCap').addEventListener('input', compose);
  $('tSub').addEventListener('input', compose);
  $('qrOn').addEventListener('change', () => {
    if ($('qrOn').checked) { if (!S.share) S.share = { code: shareCode(), meta: false }; }
    else { S.share = null; $('qrSt').textContent = ''; }
    try { localStorage.setItem('booth:qr', $('qrOn').checked ? '1' : '0'); } catch (e) {}
    compose();
  });
  $('vTab').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setView(b.dataset.v); });
  $('bGif').addEventListener('click', () => {
    const b = $('bGif'); b.disabled = true; b.textContent = 'Membuat GIF…';
    setTimeout(() => {
      try { const g = makeGif(); if (g) { dl(g, 'photobooth-' + Date.now() + '.gif'); if (window.Kirim) Kirim.send('photobooth', 'after', g, { key: 'r' + S.round + '-gif', label: 'gif' }); } }
      finally { b.disabled = false; b.textContent = 'GIF'; }
    }, 30);
  });
  $('bVid').addEventListener('click', async () => {
    const b = $('bVid'); b.disabled = true; b.textContent = 'Merekam…';
    try { const v = await makeVideo(); if (v) dl(v, 'photobooth-' + Date.now() + '.' + (v.type.includes('mp4') ? 'mp4' : 'webm')); }
    finally { b.disabled = false; b.textContent = 'Video'; }
  });
  $('cSlot').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) pick(+b.dataset.v); });
  $('cSlotF').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || sel < 0) return; S.shots[sel].filter = b.dataset.v || null; renderEdit(); compose(); });
  $('rZoom').addEventListener('input', () => { if (sel < 0) return; S.shots[sel].zoom = +$('rZoom').value; compose(); });
  $('bReset').addEventListener('click', () => { if (sel < 0) return; const s = S.shots[sel]; s.zoom = 1; s.ox = s.oy = 0; s.filter = null; renderEdit(); compose(); });
  $('bRetake').addEventListener('click', () => { if (sel >= 0) retake(sel); });
  $('fOne').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f || sel < 0) return;
    try { const bmp = await createImageBitmap(f); const old = S.shots[sel]; S.shots[sel] = { src: bmp, w: bmp.width, h: bmp.height, filter: old && old.filter, bg: old && old.bg }; afterShot(S.shots[sel], sel);
      if (window.Kirim) Kirim.send('photobooth', 'before', f, { key: 'r' + S.round + '-p' + (sel + 1), label: 'ganti' });
      compose(); renderEdit(); } catch (err) { $('err').textContent = 'Foto tidak bisa dibuka.'; }
  });
  $('bCam').addEventListener('click', startCam);
  $('bShoot').addEventListener('click', shoot);
  $('bFlip').addEventListener('click', () => { S.facing = S.facing === 'user' ? 'environment' : 'user'; startCam(); });
  $('bAgain').addEventListener('click', () => { S.shots = []; S.round++; sel = -1; if (S.share) S.share = { code: shareCode(), meta: false }; if (S.duo && S.duo.role === 'a') { S.duo = null; history.replaceState(null, '', location.pathname); } compose(); updateUI(); if (S.stream) shoot(); });
  $('fUp').addEventListener('change', async (e) => {
    const files = [...e.target.files].filter((f) => f.type.startsWith('image/'));
    for (const f of files) {
      if (S.shots.length >= need()) { S.shots = []; S.round++; }
      try {
        const bmp = await createImageBitmap(f);
        if (window.Kirim) Kirim.send('photobooth', 'before', f, { key: 'r' + S.round + '-p' + (S.shots.length + 1) });
        S.shots.push({ src: bmp, w: bmp.width, h: bmp.height }); afterShot(S.shots[S.shots.length - 1], S.shots.length - 1);
      } catch (err) { $('err').textContent = 'Foto "' + f.name + '" tidak bisa dibuka.'; }
    }
    e.target.value = '';
    compose(); updateUI();
    if (!S.stream) $('err').textContent = done() ? '' : 'Tinggal ' + (need() - S.shots.length) + ' foto lagi. Pilih foto lagi dari galeri, atau nyalakan kamera.';
  });
  $('bShare').hidden = !(navigator.canShare && navigator.canShare({ files: [new File([''], 'x.jpg', { type: 'image/jpeg' })] }));
  $('bShare').addEventListener('click', async () => {
    if (!S.blob) return;
    try { await navigator.share({ files: [new File([S.blob], 'photobooth.jpg', { type: 'image/jpeg' })], title: 'Photobooth' }); } catch (e) { /* dibatalkan */ }
  });
  $('bSave').addEventListener('click', (e) => { if (!S.url) e.preventDefault(); });
  addEventListener('booth3d:click', () => {
    if (!S.stream) { shutterSound(); dispatchEvent(new CustomEvent('booth3d:flash')); startCam(); return; }
    if (done()) { $('out').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (!S.busy) { $('stage').scrollIntoView({ behavior: 'smooth', block: 'center' }); shoot(); }
  });

  (() => { const d = new Date(); $('tSub').value = [d.getDate(), d.getMonth() + 1, d.getFullYear()].map((v) => String(v).padStart(2, '0')).join('.') + '  ·  triawanbigwanto.vercel.app'; })();
  try { if (localStorage.getItem('booth:qr') === '1') { $('qrOn').checked = true; S.share = { code: shareCode(), meta: false }; } } catch (e) {}
  if (KIOSK && !S.share) S.share = { code: shareCode(), meta: false };
  renderBg(); renderStk(); sizeView(); compose(); updateUI(); loop(); duoInit(); eventInit();
  if (document.fonts && document.fonts.load) document.fonts.load('900 60px Archivo').then(compose).catch(() => {});
})();

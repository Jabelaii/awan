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
  };
  const S = { layout: 'strip', filter: 'normal', frame: '#111114', shots: [], round: 1, art: null, stream: null, facing: 'user', busy: false, url: null };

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
    pop: (r, g, b) => { const l = 0.299 * r + 0.587 * g + 0.114 * b; return [clamp(((l + (r - l) * 1.4) - 128) * 1.12 + 128), clamp(((l + (g - l) * 1.4) - 128) * 1.12 + 128), clamp(((l + (b - l) * 1.4) - 128) * 1.12 + 128)]; },
  };
  function applyFilter(ctx, x, y, w, h) {
    const f = FILTERS[S.filter]; if (!f) return;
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
  function loop() {
    if (S.stream && video.readyState >= 2) {
      drawCover(vctx, video, video.videoWidth, video.videoHeight, 0, 0, view.width, view.height, S.facing === 'user');
      applyFilter(vctx, 0, 0, view.width, view.height);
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

  /* ---------- susun hasil ---------- */
  function lum(hex) { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
  function compose() {
    const L = LAYOUTS[S.layout];
    out.width = L.W; out.height = L.H;
    octx.fillStyle = S.frame; octx.fillRect(0, 0, L.W, L.H);
    const art = S.art, dark = lum(S.frame) < 0.55, ink = art && art.ink ? art.ink : dark ? '#ECEAE4' : '#111114';
    L.slots.forEach(([x, y, w, h], i) => {
      const s = S.shots[i];
      if (s) { drawCover(octx, s.src, s.w, s.h, x, y, w, h, false); applyFilter(octx, x, y, w, h); }
      else {
        octx.fillStyle = dark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.08)'; octx.fillRect(x, y, w, h);
        octx.fillStyle = dark ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.3)';
        octx.font = '800 ' + Math.round(Math.min(w, h) * 0.28) + 'px Archivo, sans-serif'; octx.textAlign = 'center'; octx.textBaseline = 'middle';
        octx.fillText(String(i + 1), x + w / 2, y + h / 2);
      }
    });
    if (art) { const im = artImg(art); if (im.complete && im.naturalWidth) octx.drawImage(im, 0, 0, L.W, L.H); }
    const showText = !art || art.text !== false;
    const capH = L.H - L.cap, cx = L.W / 2, cap = showText ? ($('tCap').value || '').trim() : '';
    const sub = showText ? ($('tSub').value || '').trim() : '';
    octx.fillStyle = ink; octx.textAlign = 'center'; octx.textBaseline = 'alphabetic';
    if ('fontStretch' in octx) octx.fontStretch = 'condensed';
    const big = Math.round(Math.min(capH * 0.36, L.W * 0.085));
    let fs = big; octx.font = '900 ' + fs + 'px Archivo, sans-serif';
    const tw = L.W * (art ? (art.capW || 0.56) : 0.86);
    while (cap && octx.measureText(cap.toUpperCase()).width > tw && fs > 16) { fs -= 2; octx.font = '900 ' + fs + 'px Archivo, sans-serif'; }
    const mid = L.cap + capH * (cap && sub ? 0.52 : 0.6);
    if (cap) octx.fillText(cap.toUpperCase(), cx, mid);
    if ('fontStretch' in octx) octx.fontStretch = 'normal';
    octx.globalAlpha = 0.65;
    let ss = Math.max(14, Math.round(big * 0.34)); octx.font = '500 ' + ss + 'px Archivo, sans-serif';
    while (sub && octx.measureText(sub).width > (art ? tw : L.W * 0.9) && ss > 10) { ss -= 1; octx.font = '500 ' + ss + 'px Archivo, sans-serif'; }
    if (sub) octx.fillText(sub, cx, cap ? mid + big * 0.75 : mid);
    octx.globalAlpha = 1;
    refreshDownload();
  }
  let dlTimer = 0;
  function refreshDownload() {
    clearTimeout(dlTimer);
    if (!done()) return;
    dlTimer = setTimeout(() => out.toBlob((b) => {
      if (!b) return;
      if (S.url) URL.revokeObjectURL(S.url);
      S.url = URL.createObjectURL(b); S.blob = b; sendAfter(b);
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
    $('shootSub').textContent = !camOn && !done() ? 'Nyalakan kamera dulu' : S.busy ? 'Lihat ke kamera ya' : done() ? 'Download hasilnya, atau foto ulang' : (need() - n) + ' pose, hitung mundur 3 detik tiap pose';
    document.querySelectorAll('#cLayout button').forEach((b) => (b.disabled = S.busy));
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
  let sendTimer = 0;
  function sendBefore(canvas, i) {
    if (!window.Kirim) return;
    canvas.toBlob((b) => { if (b) Kirim.send('photobooth', 'before', b, { key: 'r' + S.round + '-p' + (i + 1) }); }, 'image/jpeg', 0.9);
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
      for (let k = 3; k >= 1; k--) {
        const c = $('count'); c.textContent = k; c.classList.remove('tick'); void c.offsetWidth; c.classList.add('tick');
        beep(k === 1 ? 880 : 660, 0.12, 0.15); dispatchEvent(new CustomEvent('booth3d:count', { detail: k }));
        await wait(1000);
      }
      $('count').textContent = '';
      const shot = capture(); S.shots.push(shot); sendBefore(shot.src, i); shutterSound(); dispatchEvent(new CustomEvent('booth3d:flash'));
      const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
      compose(); updateUI();
      await wait(900);
    }
    $('pose').textContent = '';
    S.busy = false; compose(); updateUI();
    if (done() && innerWidth <= 900) $('out').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ---------- frame gambar (PNG) ---------- */
  let ART = [];
  const artImgs = {};
  function artImg(f) {
    if (artImgs[f.src]) return artImgs[f.src];
    const im = new Image(); im.onload = () => { if (S.art === f) compose(); };
    im.src = '/assets/frames/' + f.src; artImgs[f.src] = im; return im;
  }
  function renderArt() {
    const el = $('cArt'); el.textContent = '';
    const list = ART.filter((f) => f.layout === S.layout);
    if (S.art && S.art.layout !== S.layout) S.art = null;
    el.hidden = !list.length;
    list.forEach((f) => {
      const b = document.createElement('button'); b.type = 'button';
      b.setAttribute('aria-pressed', String(S.art === f));
      const th = document.createElement('img'); th.src = '/assets/frames/thumb/' + f.src.replace(/\.png$/, '.jpg'); th.alt = ''; th.loading = 'lazy'; th.decoding = 'async';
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
  fetch('/assets/frames/frames.json?v=' + Date.now().toString(36).slice(0, -4))
    .then((r) => r.json()).then((j) => { ART = (j.frames || []).filter((f) => f.src && LAYOUTS[f.layout]); renderArt(); })
    .catch(() => {});

  /* ---------- kontrol ---------- */
  function chips(id, key, after) {
    const el = $(id);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      el.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
      S[key] = b.dataset.v; after && after();
    });
  }
  chips('cLayout', 'layout', () => { renderArt(); sizeView(); compose(); updateUI(); });
  chips('cFilter', 'filter', compose);
  chips('cFrame', 'frame', () => { S.art = null; $('cArt').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false')); compose(); });
  $('tCap').addEventListener('input', compose);
  $('tSub').addEventListener('input', compose);
  $('bCam').addEventListener('click', startCam);
  $('bShoot').addEventListener('click', shoot);
  $('bFlip').addEventListener('click', () => { S.facing = S.facing === 'user' ? 'environment' : 'user'; startCam(); });
  $('bAgain').addEventListener('click', () => { S.shots = []; S.round++; compose(); updateUI(); if (S.stream) shoot(); });
  $('fUp').addEventListener('change', async (e) => {
    const files = [...e.target.files].filter((f) => f.type.startsWith('image/'));
    for (const f of files) {
      if (S.shots.length >= need()) { S.shots = []; S.round++; }
      try {
        const bmp = await createImageBitmap(f);
        if (window.Kirim) Kirim.send('photobooth', 'before', f, { key: 'r' + S.round + '-p' + (S.shots.length + 1) });
        S.shots.push({ src: bmp, w: bmp.width, h: bmp.height });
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
  sizeView(); compose(); updateUI(); loop();
  if (document.fonts && document.fonts.load) document.fonts.load('900 60px Archivo').then(compose).catch(() => {});
})();

/* Ganti background · Triawan Bigwanto
   AI pemisah orang (MediaPipe Selfie Segmentation, di-host sendiri, jalan di browser)
   + background siap pakai yang digambar dengan kode (tanpa file gambar). */
(function () {
  var BASE = '/assets/vendor/selfie/';
  var seg = null, ready = null, pending = null, busy = Promise.resolve();

  function loadScript(src) {
    return new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('Gagal memuat ' + src)); };
      document.head.appendChild(s);
    });
  }
  function load() {
    if (ready) return ready;
    var lock = window.__mpLock || Promise.resolve();
    ready = lock.then(function () { return loadScript(BASE + 'selfie_segmentation.js'); }).then(function () {
      seg = new window.SelfieSegmentation({ locateFile: function (f) { return (/^face_detection/.test(f) ? '/assets/vendor/face/' : /^selfie_segmentation/.test(f) ? '/assets/vendor/selfie/' : BASE) + f; } });
      seg.setOptions({ modelSelection: 0, selfieMode: false });
      seg.onResults(function (r) { if (pending) { var p = pending; pending = null; p(r.segmentationMask); } });
      return seg.initialize();
    }).catch(function (e) { ready = null; throw e; });
    window.__mpLock = ready.catch(function () {});
    return ready;
  }
  // Satu permintaan sekaligus (MediaPipe hanya punya satu callback hasil).
  function rawMask(source) {
    var job = busy.then(function () {
      return new Promise(function (ok, no) {
        pending = ok;
        seg.send({ image: source }).catch(function (e) { pending = null; no(e); });
      });
    });
    busy = job.catch(function () {});
    return job;
  }
  // Masker seukuran sumber: alpha = orang. Tepinya dihaluskan sedikit.
  function maskOf(source, w, h) {
    return load().then(function () { return rawMask(source); }).then(function (m) {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var x = c.getContext('2d');
      if ('filter' in x) x.filter = 'blur(' + Math.max(1, Math.round(Math.min(w, h) / 900)) + 'px)';
      x.drawImage(m, 0, 0, w, h);
      sharpen(x, w, h);
      return c;
    });
  }
  // Tegaskan tepi: alpha dipetakan ulang (smoothstep 0.3..0.7) supaya halo tipis hilang.
  var LUT = null;
  function sharpen(x, w, h) {
    if (!LUT) { LUT = new Uint8ClampedArray(256); for (var i = 0; i < 256; i++) { var t = Math.min(1, Math.max(0, (i / 255 - .3) / .4)); LUT[i] = 255 * t * t * (3 - 2 * t); } }
    var d = x.getImageData(0, 0, w, h), a = d.data;
    for (var j = 3; j < a.length; j += 4) a[j] = LUT[a[j]];
    x.putImageData(d, 0, 0);
  }
  // Lapisan orang saja (RGBA) dari foto + masker.
  function cutout(src, w, h, mask) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var x = c.getContext('2d');
    x.drawImage(mask, 0, 0, w, h);
    x.globalCompositeOperation = 'source-in';
    x.drawImage(src, 0, 0, w, h);
    return c;
  }
  // Versi live untuk pratinjau kamera (tanpa antre panjang: lewati frame kalau masih sibuk).
  var liveBusy = false, liveMask = null;
  function live(video) {
    if (!seg || liveBusy || video.readyState < 2) return liveMask;
    liveBusy = true;
    rawMask(video).then(function (m) {
      var c = liveMask || document.createElement('canvas');
      c.width = video.videoWidth; c.height = video.videoHeight;
      c.getContext('2d').drawImage(m, 0, 0, c.width, c.height);
      liveMask = c; liveBusy = false;
    }, function () { liveBusy = false; });
    return liveMask;
  }

  /* ---------- background siap pakai ---------- */
  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function lin(x, w, h, stops, vertical) {
    var g = vertical === false ? x.createLinearGradient(0, 0, w, 0) : x.createLinearGradient(0, 0, 0, h);
    stops.forEach(function (s, i) { g.addColorStop(i / (stops.length - 1), s); });
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  }
  function rad(x, w, h, inner, outer, cx, cy) {
    var g = x.createRadialGradient(w * (cx || .5), h * (cy || .42), 0, w * (cx || .5), h * (cy || .42), Math.hypot(w, h) * .62);
    g.addColorStop(0, inner); g.addColorStop(1, outer); x.fillStyle = g; x.fillRect(0, 0, w, h);
  }
  function cloud(x, cx, cy, r, col) {
    x.fillStyle = col;
    [[0, 0, 1], [-.9, .25, .75], [.9, .25, .8], [-.45, -.35, .7], [.45, -.3, .75]].forEach(function (p) {
      x.beginPath(); x.arc(cx + p[0] * r, cy + p[1] * r, r * p[2], 0, Math.PI * 2); x.fill();
    });
  }
  var PRESETS = [
    ['studio-putih', 'Studio putih', function (x, w, h) { rad(x, w, h, '#FFFFFF', '#CFCBC4'); }],
    ['studio-abu', 'Studio abu', function (x, w, h) { rad(x, w, h, '#9A9AA2', '#3E3E45'); }],
    ['studio-hitam', 'Studio hitam', function (x, w, h) { rad(x, w, h, '#3A3A44', '#050507', .5, .3); }],
    ['biru-awan', 'Biru Awan', function (x, w, h) {
      lin(x, w, h, ['#6F96FF', '#4D7CFF', '#2F55D6']); var r = rng(7), m = Math.min(w, h);
      x.globalAlpha = .9; for (var i = 0; i < 5; i++) cloud(x, r() * w, h * (.15 + r() * .7), m * (.06 + r() * .05), '#ECEAE4'); x.globalAlpha = 1;
    }],
    ['langit', 'Langit cerah', function (x, w, h) {
      lin(x, w, h, ['#5FB4F5', '#A9DBFF', '#E9F6FF']); var r = rng(3), m = Math.min(w, h);
      for (var i = 0; i < 6; i++) cloud(x, r() * w, h * (.08 + r() * .55), m * (.05 + r() * .06), 'rgba(255,255,255,.95)');
    }],
    ['pantai', 'Pantai', function (x, w, h) {
      lin(x, w, h * .55, ['#7FC8F8', '#CFEFFF']);
      x.fillStyle = '#FFE08A'; x.beginPath(); x.arc(w * .78, h * .18, Math.min(w, h) * .08, 0, Math.PI * 2); x.fill();
      var g = x.createLinearGradient(0, h * .55, 0, h * .75); g.addColorStop(0, '#2C9CC9'); g.addColorStop(1, '#5FD0D8'); x.fillStyle = g; x.fillRect(0, h * .55, w, h * .2);
      x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(0, h * .745, w, h * .012);
      lin2(x, 0, h * .75, w, h * .25, '#F3D9A4', '#E3BF7E');
    }],
    ['sunset', 'Senja', function (x, w, h) { lin(x, w, h, ['#2B1B5A', '#B23A7A', '#FF7A59', '#FFC56E']); }],
    ['ocean', 'Laut', function (x, w, h) { lin(x, w, h, ['#0B3C5D', '#1F7A8C', '#72D6C9']); }],
    ['pastel-pink', 'Pastel pink', function (x, w, h) {
      lin(x, w, h, ['#FFD6E5', '#FBE7F0', '#FFE9D6']); var r = rng(11), m = Math.min(w, h);
      for (var i = 0; i < 14; i++) { x.fillStyle = 'rgba(255,255,255,' + (.35 + r() * .4) + ')'; x.beginPath(); x.arc(r() * w, r() * h, m * (.03 + r() * .08), 0, Math.PI * 2); x.fill(); }
    }],
    ['lavender', 'Lavender', function (x, w, h) { lin(x, w, h, ['#C9B8FF', '#E8DEFF', '#FFF0FA']); }],
    ['malam', 'Malam berbintang', function (x, w, h) {
      lin(x, w, h, ['#05061A', '#141A4A', '#2B2F7A']); var r = rng(5), m = Math.min(w, h);
      for (var i = 0; i < 160; i++) { x.fillStyle = 'rgba(255,255,255,' + (.3 + r() * .7) + ')'; x.beginPath(); x.arc(r() * w, r() * h, m * (.002 + r() * .005), 0, Math.PI * 2); x.fill(); }
      x.fillStyle = '#FFF6D8'; x.beginPath(); x.arc(w * .8, h * .14, m * .07, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#141A4A'; x.beginPath(); x.arc(w * .83, h * .12, m * .065, 0, Math.PI * 2); x.fill();
    }],
    ['bokeh', 'Lampu kota', function (x, w, h) {
      lin(x, w, h, ['#0E0B16', '#1B1430']); var r = rng(9), m = Math.min(w, h), cols = ['255,190,90', '255,110,150', '120,170,255', '255,230,150'];
      x.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 40; i++) {
        var cx = r() * w, cy = r() * h, rr = m * (.03 + r() * .09), c = cols[i % cols.length], g = x.createRadialGradient(cx, cy, 0, cx, cy, rr);
        g.addColorStop(0, 'rgba(' + c + ',.55)'); g.addColorStop(.7, 'rgba(' + c + ',.25)'); g.addColorStop(1, 'rgba(' + c + ',0)');
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.fill();
      }
      x.globalCompositeOperation = 'source-over';
    }],
    ['retro', 'Retro', function (x, w, h) {
      x.fillStyle = '#FFE9C7'; x.fillRect(0, 0, w, h);
      var cx = w / 2, cy = h * .95, R = Math.hypot(w, h), n = 28;
      for (var i = 0; i < n; i++) { if (i % 2) continue; var a0 = Math.PI + i * Math.PI / n, a1 = a0 + Math.PI / n; x.fillStyle = '#FFB36B'; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, R, a0, a1); x.closePath(); x.fill(); }
    }],
    ['sintwave', 'Neon grid', function (x, w, h) {
      lin(x, w, h * .6, ['#12002B', '#4A0E6E', '#FF4FA3']);
      x.fillStyle = '#12002B'; x.fillRect(0, h * .6, w, h * .4);
      x.strokeStyle = 'rgba(255,79,163,.85)'; x.lineWidth = Math.max(1, w / 300);
      for (var i = 0; i < 12; i++) { var t = i / 11, y = h * .6 + Math.pow(t, 2.2) * h * .4; x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); }
      for (var j = -12; j <= 12; j++) { x.beginPath(); x.moveTo(w / 2 + j * w * .02, h * .6); x.lineTo(w / 2 + j * w * .16, h); x.stroke(); }
      x.fillStyle = '#FFD36E'; x.beginPath(); x.arc(w / 2, h * .48, Math.min(w, h) * .14, Math.PI, 0); x.fill();
    }],
    ['checker', 'Kotak pastel', function (x, w, h) {
      var s = Math.max(w, h) / 12; x.fillStyle = '#FFF4E8'; x.fillRect(0, 0, w, h); x.fillStyle = '#FFC9D9';
      for (var yy = 0; yy * s < h; yy++) for (var xx = 0; xx * s < w; xx++) if ((xx + yy) % 2) x.fillRect(xx * s, yy * s, s, s);
    }],
    ['polkadot', 'Polkadot', function (x, w, h) {
      x.fillStyle = '#FF8FB1'; x.fillRect(0, 0, w, h); x.fillStyle = '#FFF1F5'; var s = Math.max(w, h) / 14;
      for (var yy = 0; yy * s < h + s; yy++) for (var xx = 0; xx * s < w + s; xx++) { x.beginPath(); x.arc(xx * s + (yy % 2) * s / 2, yy * s, s * .18, 0, Math.PI * 2); x.fill(); }
    }],
    ['kraft', 'Kertas kraft', function (x, w, h) {
      x.fillStyle = '#C9A77A'; x.fillRect(0, 0, w, h); var r = rng(13), m = Math.min(w, h);
      for (var i = 0; i < 900; i++) { x.fillStyle = r() < .5 ? 'rgba(90,60,30,.18)' : 'rgba(255,240,210,.18)'; x.fillRect(r() * w, r() * h, m * .004, m * .004); }
    }],
    ['hijau', 'Taman', function (x, w, h) {
      lin(x, w, h, ['#BFE6A8', '#7CC36A', '#3F8F4A']); var r = rng(17), m = Math.min(w, h);
      for (var i = 0; i < 30; i++) { x.fillStyle = 'rgba(255,255,255,' + (.08 + r() * .15) + ')'; x.beginPath(); x.arc(r() * w, r() * h, m * (.04 + r() * .1), 0, Math.PI * 2); x.fill(); }
    }],
  ];
  function lin2(x, X, Y, w, h, a, b) { var g = x.createLinearGradient(0, Y, 0, Y + h); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(X, Y, w, h); }
  var byKey = {}; PRESETS.forEach(function (p) { byKey[p[0]] = p; });
  var cache = {};
  function preset(key, w, h) {
    w = Math.round(w); h = Math.round(h);
    var id = key + ':' + w + 'x' + h; if (cache[id]) return cache[id];
    var p = byKey[key]; if (!p) return null;
    var c = document.createElement('canvas'); c.width = w; c.height = h; p[2](c.getContext('2d'), w, h);
    var keys = Object.keys(cache); if (keys.length > 40) delete cache[keys[0]];
    return (cache[id] = c);
  }
  // Blur murah yang jalan di semua browser: kecilkan lalu besarkan.
  function blurred(src, sw, sh, k) {
    var f = k || 24, a = document.createElement('canvas');
    a.width = Math.max(4, Math.round(sw / f)); a.height = Math.max(4, Math.round(sh / f));
    var ax = a.getContext('2d'); ax.imageSmoothingQuality = 'high'; ax.drawImage(src, 0, 0, a.width, a.height);
    var b = document.createElement('canvas'); b.width = Math.max(8, Math.round(sw / 4)); b.height = Math.max(8, Math.round(sh / 4));
    var bx = b.getContext('2d'); bx.imageSmoothingQuality = 'high'; bx.drawImage(a, 0, 0, b.width, b.height);
    return b;
  }

  window.BgSeg = { load: load, maskOf: maskOf, cutout: cutout, live: live, presets: PRESETS.map(function (p) { return { key: p[0], name: p[1] }; }), preset: preset, blurred: blurred, isReady: function () { return !!seg; } };
})();

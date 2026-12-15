/* Stiker AR · Triawan Bigwanto
   Deteksi muka (MediaPipe Face Detection, di-host sendiri, jalan di browser)
   + stiker yang digambar dengan kode, mengikuti posisi & kemiringan muka. */
(function () {
  var BASE = '/assets/vendor/face/';
  var det = null, ready = null, pending = null, busy = Promise.resolve();

  function loadScript(src) {
    return new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('Gagal memuat ' + src)); };
      document.head.appendChild(s);
    });
  }
  function load() {
    if (ready) return ready;
    var lock = window.__mpLock || Promise.resolve();
    ready = lock.then(function () { return loadScript(BASE + 'face_detection.js'); }).then(function () {
      det = new window.FaceDetection({ locateFile: function (f) { return (/^face_detection/.test(f) ? '/assets/vendor/face/' : /^selfie_segmentation/.test(f) ? '/assets/vendor/selfie/' : BASE) + f; } });
      det.setOptions({ model: 'full', minDetectionConfidence: 0.5, selfieMode: false });
      det.onResults(function (r) { if (pending) { var p = pending; pending = null; p(r.detections || []); } });
      return det.initialize();
    }).catch(function (e) { ready = null; throw e; });
    window.__mpLock = ready.catch(function () {});
    return ready;
  }
  function raw(source) {
    var job = busy.then(function () {
      return new Promise(function (ok, no) { pending = ok; det.send({ image: source }).catch(function (e) { pending = null; no(e); }); });
    });
    busy = job.catch(function () {});
    return job;
  }
  // Ubah hasil MediaPipe ke titik piksel. Mata kiri/kanan = kiri/kanan di gambar.
  function toFaces(dets, w, h) {
    return dets.map(function (d) {
      var k = d.landmarks || [], P = function (i) { return k[i] ? { x: k[i].x * w, y: k[i].y * h } : null; };
      var a = P(0), b = P(1); if (!a || !b) return null;
      var eyes = a.x < b.x ? [a, b] : [b, a];
      return { eL: eyes[0], eR: eyes[1], nose: P(2), mouth: P(3) };
    }).filter(Boolean);
  }
  function detect(source, w, h) {
    return load().then(function () { return raw(source); }).then(function (d) { return toFaces(d, w, h); });
  }
  var liveBusy = false, liveFaces = [];
  function live(video) {
    if (!det || liveBusy || video.readyState < 2) return liveFaces;
    liveBusy = true;
    raw(video).then(function (d) { liveFaces = toFaces(d, video.videoWidth, video.videoHeight); liveBusy = false; }, function () { liveBusy = false; });
    return liveFaces;
  }

  /* ---------- stiker (koordinat lokal: tengah mata = 0,0; u = jarak antar mata; +y ke bawah) ---------- */
  function heart(x, cx, cy, s) {
    x.beginPath(); x.moveTo(cx, cy + s * .35);
    x.bezierCurveTo(cx - s * .9, cy - s * .2, cx - s * .45, cy - s * .85, cx, cy - s * .38);
    x.bezierCurveTo(cx + s * .45, cy - s * .85, cx + s * .9, cy - s * .2, cx, cy + s * .35); x.closePath();
  }
  function rr(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
  function star(x, cx, cy, r) { x.beginPath(); for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, rad = i % 2 ? r * .32 : r; x.lineTo(cx + Math.cos(a - Math.PI / 2) * rad, cy + Math.sin(a - Math.PI / 2) * rad); } x.closePath(); }
  var STK = [
    ['kacamata', 'Kacamata', 'eyes', function (x, u) {
      x.fillStyle = '#0d0d10'; x.strokeStyle = '#0d0d10'; x.lineWidth = u * .07;
      rr(x, -u * .98, -u * .26, u * .82, u * .55, u * .2); x.fill(); rr(x, u * .16, -u * .26, u * .82, u * .55, u * .2); x.fill();
      x.beginPath(); x.moveTo(-u * .17, -u * .12); x.quadraticCurveTo(0, -u * .22, u * .17, -u * .12); x.stroke();
      x.fillStyle = 'rgba(255,255,255,.35)'; rr(x, -u * .85, -u * .18, u * .25, u * .1, u * .05); x.fill(); rr(x, u * .29, -u * .18, u * .25, u * .1, u * .05); x.fill();
    }],
    ['hati', 'Kacamata hati', 'eyes', function (x, u) {
      x.fillStyle = '#FF4F8B'; x.strokeStyle = '#C21E5A'; x.lineWidth = u * .05;
      heart(x, -u * .52, 0, u * .78); x.fill(); x.stroke(); heart(x, u * .52, 0, u * .78); x.fill(); x.stroke();
      x.beginPath(); x.moveTo(-u * .12, -u * .1); x.lineTo(u * .12, -u * .1); x.stroke();
    }],
    ['kucing', 'Telinga kucing', 'head', function (x, u) {
      [-1, 1].forEach(function (s) {
        x.fillStyle = '#2B2B33'; x.beginPath(); x.moveTo(s * u * .35, -u * 1.15); x.lineTo(s * u * 1.05, -u * 1.0); x.lineTo(s * u * .85, -u * 1.95); x.closePath(); x.fill();
        x.fillStyle = '#FF9EC0'; x.beginPath(); x.moveTo(s * u * .5, -u * 1.15); x.lineTo(s * u * .92, -u * 1.07); x.lineTo(s * u * .8, -u * 1.65); x.closePath(); x.fill();
      });
      x.strokeStyle = 'rgba(30,30,35,.85)'; x.lineWidth = u * .035; x.lineCap = 'round';
      [-1, 1].forEach(function (s) { [-.12, .02, .16].forEach(function (dy) { x.beginPath(); x.moveTo(s * u * .32, u * (.78 + dy * .4)); x.lineTo(s * u * 1.05, u * (.7 + dy)); x.stroke(); }); });
    }],
    ['kelinci', 'Telinga kelinci', 'head', function (x, u) {
      [-1, 1].forEach(function (s) {
        x.save(); x.translate(s * u * .45, -u * 1.9); x.rotate(s * .18);
        x.fillStyle = '#FFFFFF'; x.strokeStyle = '#E3D6DC'; x.lineWidth = u * .04; x.beginPath(); x.ellipse(0, 0, u * .28, u * .85, 0, 0, Math.PI * 2); x.fill(); x.stroke();
        x.fillStyle = '#FFB3CB'; x.beginPath(); x.ellipse(0, u * .05, u * .14, u * .62, 0, 0, Math.PI * 2); x.fill(); x.restore();
      });
    }],
    ['mahkota', 'Mahkota', 'head', function (x, u) {
      var y = -u * 1.35, w = u * 1.7, h = u * .75;
      var g = x.createLinearGradient(0, y - h, 0, y); g.addColorStop(0, '#FFE680'); g.addColorStop(1, '#E0A800');
      x.fillStyle = g; x.strokeStyle = '#A87800'; x.lineWidth = u * .04;
      x.beginPath(); x.moveTo(-w / 2, y); x.lineTo(-w / 2, y - h * .55); x.lineTo(-w * .27, y - h * .3); x.lineTo(0, y - h); x.lineTo(w * .27, y - h * .3); x.lineTo(w / 2, y - h * .55); x.lineTo(w / 2, y); x.closePath(); x.fill(); x.stroke();
      [['#E63946', 0, y - h * .25], ['#4D7CFF', -w * .3, y - h * .18], ['#2EC4B6', w * .3, y - h * .18]].forEach(function (j) { x.fillStyle = j[0]; x.beginPath(); x.arc(j[1], j[2], u * .09, 0, Math.PI * 2); x.fill(); });
    }],
    ['pesta', 'Topi pesta', 'head', function (x, u) {
      var by = -u * 1.25, ty = -u * 2.55, hw = u * .55;
      x.save(); x.beginPath(); x.moveTo(-hw, by); x.lineTo(0, ty); x.lineTo(hw, by); x.closePath(); x.clip();
      x.fillStyle = '#4D7CFF'; x.fillRect(-hw, ty, hw * 2, by - ty);
      x.fillStyle = '#FFD23F'; for (var i = 0; i < 6; i++) { x.beginPath(); x.moveTo(-hw * 2, by - i * u * .26); x.lineTo(hw * 2, by - i * u * .26 - u * .5); x.lineTo(hw * 2, by - i * u * .26 - u * .62); x.lineTo(-hw * 2, by - i * u * .26 - u * .12); x.fill(); }
      x.restore();
      x.fillStyle = '#FF4F8B'; x.beginPath(); x.arc(0, ty, u * .16, 0, Math.PI * 2); x.fill();
    }],
    ['wisuda', 'Topi wisuda', 'head', function (x, u) {
      var y = -u * 1.35;
      x.fillStyle = '#16161C'; x.beginPath(); x.moveTo(-u * .6, y + u * .05); x.lineTo(-u * .6, y - u * .3); x.lineTo(u * .6, y - u * .3); x.lineTo(u * .6, y + u * .05); x.quadraticCurveTo(0, y + u * .2, -u * .6, y + u * .05); x.fill();
      x.fillStyle = '#22222A'; x.beginPath(); x.moveTo(-u * 1.25, y - u * .35); x.lineTo(0, y - u * .75); x.lineTo(u * 1.25, y - u * .35); x.lineTo(0, y + u * .02); x.closePath(); x.fill();
      x.strokeStyle = '#FFD23F'; x.lineWidth = u * .05; x.beginPath(); x.moveTo(0, y - u * .37); x.lineTo(u * .85, y - u * .25); x.lineTo(u * .85, y + u * .35); x.stroke();
      x.fillStyle = '#FFD23F'; x.fillRect(u * .78, y + u * .3, u * .14, u * .25);
    }],
    ['pita', 'Bando pita', 'head', function (x, u) {
      x.strokeStyle = '#FF6FA5'; x.lineWidth = u * .12; x.beginPath(); x.arc(0, -u * .2, u * 1.15, Math.PI * 1.12, Math.PI * 1.88); x.stroke();
      var cx = u * .5, cy = -u * 1.3; x.fillStyle = '#FF6FA5';
      x.beginPath(); x.moveTo(cx, cy); x.bezierCurveTo(cx - u * .7, cy - u * .55, cx - u * .7, cy + u * .45, cx, cy); x.fill();
      x.beginPath(); x.moveTo(cx, cy); x.bezierCurveTo(cx + u * .7, cy - u * .55, cx + u * .7, cy + u * .45, cx, cy); x.fill();
      x.fillStyle = '#E0457F'; x.beginPath(); x.arc(cx, cy, u * .12, 0, Math.PI * 2); x.fill();
    }],
    ['anjing', 'Anjing', 'face', function (x, u, f) {
      [-1, 1].forEach(function (s) { x.save(); x.translate(s * u * 1.18, -u * 1.0); x.rotate(s * .28); x.fillStyle = '#8B5A3C'; x.beginPath(); x.ellipse(0, u * .6, u * .32, u * .75, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#6E4329'; x.beginPath(); x.ellipse(0, u * .7, u * .18, u * .5, 0, 0, Math.PI * 2); x.fill(); x.restore(); });
      var n = f.nose || { x: 0, y: u * .65 }; x.fillStyle = '#2A1A12'; x.beginPath(); x.ellipse(n.x, n.y, u * .22, u * .15, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.ellipse(n.x - u * .07, n.y - u * .05, u * .06, u * .035, 0, 0, Math.PI * 2); x.fill();
      var m = f.mouth || { x: 0, y: u }; x.fillStyle = '#FF6F91'; x.beginPath(); x.ellipse(m.x, m.y + u * .28, u * .17, u * .24, 0, 0, Math.PI * 2); x.fill();
    }],
    ['kumis', 'Kumis', 'face', function (x, u, f) {
      var n = f.nose || { x: 0, y: u * .65 }, m = f.mouth || { x: 0, y: u }, cx = (n.x + m.x) / 2, cy = n.y + (m.y - n.y) * .55;
      x.fillStyle = '#1B1210';
      [-1, 1].forEach(function (s) { x.beginPath(); x.moveTo(cx, cy - u * .05); x.bezierCurveTo(cx + s * u * .25, cy - u * .2, cx + s * u * .55, cy - u * .12, cx + s * u * .6, cy + u * .02); x.bezierCurveTo(cx + s * u * .68, cy - u * .14, cx + s * u * .5, cy + u * .18, cx, cy + u * .06); x.fill(); });
    }],
    ['blush', 'Blush', 'face', function (x, u) {
      x.fillStyle = 'rgba(255,105,150,.42)';
      [-1, 1].forEach(function (s) { x.beginPath(); x.ellipse(s * u * .72, u * .62, u * .26, u * .15, 0, 0, Math.PI * 2); x.fill(); });
    }],
    ['kilau', 'Kilau', 'head', function (x, u) {
      x.fillStyle = '#FFE66D'; x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = u * .02;
      [[-1.25, -1.2, .22], [1.3, -1.05, .18], [-.9, -1.85, .14], [1.05, -1.85, .26], [1.55, -.2, .12], [-1.6, -.4, .15]].forEach(function (p) { star(x, p[0] * u, p[1] * u, p[2] * u); x.fill(); x.stroke(); });
    }],
  ];
  var byKey = {}; STK.forEach(function (s) { byKey[s[0]] = s; });
  // gambar stiker untuk semua muka; map(p) memetakan titik sumber -> kanvas
  function draw(ctx, faces, keys, map) {
    if (!faces || !faces.length || !keys || !keys.length) return;
    faces.forEach(function (f) {
      var a = map(f.eL), b = map(f.eR); if (a.x > b.x) { var t = a; a = b; b = t; }
      var cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, u = Math.hypot(b.x - a.x, b.y - a.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
      if (u < 4) return;
      var loc = function (p) { if (!p) return null; var q = map(p), dx = q.x - cx, dy = q.y - cy, c = Math.cos(-ang), s = Math.sin(-ang); return { x: dx * c - dy * s, y: dx * s + dy * c }; };
      var lf = { nose: loc(f.nose), mouth: loc(f.mouth) };
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
      keys.forEach(function (k) { var s = byKey[k]; if (s) { ctx.save(); s[3](ctx, u, lf); ctx.restore(); } });
      ctx.restore();
    });
  }
  // ikon kecil untuk tombol pilihan
  function icon(key, w, h) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d');
    x.fillStyle = '#2a2a33'; x.fillRect(0, 0, w, h);
    var u = w * .3, f = { eL: { x: w / 2 - u / 2, y: h * .55 }, eR: { x: w / 2 + u / 2, y: h * .55 }, nose: { x: w / 2, y: h * .55 + u * .65 }, mouth: { x: w / 2, y: h * .55 + u } };
    x.fillStyle = '#E8C9A8'; x.beginPath(); x.ellipse(w / 2, h * .55 + u * .35, u * 1.05, u * 1.3, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#2a2a33'; [f.eL, f.eR].forEach(function (e) { x.beginPath(); x.arc(e.x, e.y, u * .1, 0, Math.PI * 2); x.fill(); });
    draw(x, [f], [key], function (p) { return p; });
    return c;
  }

  window.Faces = { load: load, detect: detect, live: live, draw: draw, icon: icon, list: STK.map(function (s) { return { key: s[0], name: s[1] }; }), isReady: function () { return !!det; } };
})();

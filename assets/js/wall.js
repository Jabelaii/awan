(function () {
  var $ = function (id) { return document.getElementById(id); };
  var qs = new URLSearchParams(location.search);
  var slug = (qs.get('e') || (location.pathname.match(/^\/w\/([a-z0-9-]{3,24})\/?$/) || [])[1] || '').toLowerCase(), key = qs.get('k') || '';
  var photos = [], seen = {}, idx = 0, newUntil = 0, cycleT = 0, first = true;
  function fail(t) { $('err').hidden = false; $('err').textContent = t; $('stage').hidden = true; }
  function qr() {
    var url = location.origin + '/e/' + slug, q = QR(0, 'M'); q.addData(url); q.make();
    var n = q.getModuleCount(), cell = 6, pad = cell * 3, c = $('qr'); c.width = c.height = n * cell + pad * 2;
    var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
    for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(pad + k * cell, pad + r * cell, cell, cell);
    $('joinUrl').textContent = url.replace(/^https?:\/\//, '');
  }
  function show(i, isNew) {
    if (!photos.length) return;
    idx = (i + photos.length) % photos.length;
    var b = $('big'); b.classList.add('in');
    setTimeout(function () { b.src = photos[idx].url; b.onload = function () { b.classList.remove('in'); }; }, isNew ? 50 : 300);
    $('newb').hidden = !(isNew || Date.now() < newUntil) || idx !== 0;
    [].forEach.call($('rail').children, function (im, j) { im.classList.toggle('on', j === idx); });
  }
  function renderRail() {
    var r = $('rail'); r.textContent = '';
    photos.slice(0, 18).forEach(function (p, j) { var im = document.createElement('img'); im.src = p.url; im.alt = ''; im.loading = 'lazy'; im.onclick = function () { show(j); }; r.appendChild(im); });
  }
  function cycle() { clearTimeout(cycleT); cycleT = setTimeout(function () { show(idx + 1); cycle(); }, Date.now() < newUntil ? 12000 : 6000); }
  function poll() {
    fetch('/api/wall?e=' + encodeURIComponent(slug) + '&k=' + encodeURIComponent(key), { cache: 'no-store' })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        if (!x.ok) return fail(x.j.error || 'Gagal memuat');
        $('err').hidden = true; $('name').textContent = x.j.name; document.title = x.j.name + ' · Live wall';
        var list = x.j.photos || [], fresh = list.filter(function (p) { return !seen[p.id]; });
        list.forEach(function (p) { seen[p.id] = 1; });
        // perbarui URL (link sementara) tanpa mengulang urutan
        photos = list;
        $('empty').hidden = !!photos.length; $('stage').hidden = !photos.length;
        if (!photos.length) return;
        renderRail();
        if (first) { first = false; show(0); cycle(); }
        else if (fresh.length) { newUntil = Date.now() + 12000; show(0, true); cycle(); }
      })
      .catch(function () { /* coba lagi di putaran berikutnya */ })
      .then(function () { setTimeout(poll, 6000); });
  }
  if (!/^[a-z0-9-]{3,24}$/.test(slug) || !/^[a-z0-9]{12}$/.test(key)) { fail('Link live wall tidak lengkap. Ambil link dari galeri admin → Event → Live wall.'); return; }
  qr(); poll();
  $('fs').onclick = function () { var d = document.documentElement; (d.requestFullscreen ? d.requestFullscreen() : Promise.resolve()).catch(function () {}); };
  document.addEventListener('fullscreenchange', function () { $('fs').hidden = !!document.fullscreenElement; });
})();

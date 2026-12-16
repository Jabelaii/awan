(function () {
  var $ = function (id) { return document.getElementById(id); };
  var code = (new URLSearchParams(location.search).get('k') || (location.pathname.match(/^\/f\/([a-z0-9]{10})$/i) || [])[1] || '').toLowerCase();
  function fail(t) { $('sub').hidden = true; $('err').hidden = false; $('err').textContent = t; }
  if (!/^[a-z0-9]{10}$/.test(code)) return fail('Link fotonya tidak valid.');
  var base = '/api/share?code=' + code + '&f=';
  fetch('/api/share?code=' + code, { cache: 'no-store' }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
    .then(function (x) {
      if (!x.ok) return fail(x.j.error || 'Foto tidak ditemukan.');
      var files = x.j.files || [], hasGif = files.indexOf('anim.gif') > -1;
      if (files.indexOf('strip.jpg') < 0) return fail('Fotonya masih diunggah. Coba buka lagi sebentar.');
      $('sub').textContent = 'Simpan sebelum link ini kedaluwarsa.';
      $('box').hidden = false;
      $('pic').src = base + 'strip.jpg';
      $('dlStrip').href = base + 'strip.jpg&dl=1';
      if (hasGif) { $('dlGif').hidden = false; $('dlGif').href = base + 'anim.gif&dl=1'; $('tabs').hidden = false; }
      var d = new Date(x.j.expires);
      $('exp').textContent = 'Link berlaku sampai ' + d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) + '.';
      $('tabs').addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        $('tabs').querySelectorAll('button').forEach(function (z) { z.setAttribute('aria-pressed', String(z === b)); });
        $('pic').src = base + (b.dataset.v === 'gif' ? 'anim.gif' : 'strip.jpg');
      });
      if (navigator.share && navigator.canShare) {
        $('share').hidden = false;
        $('share').addEventListener('click', function () {
          fetch(base + 'strip.jpg').then(function (r) { return r.blob(); }).then(function (b) {
            var f = new File([b], 'photobooth.jpg', { type: 'image/jpeg' });
            if (navigator.canShare({ files: [f] })) return navigator.share({ files: [f], title: 'Photobooth' });
            return navigator.share({ url: location.href, title: 'Photobooth' });
          }).catch(function () {});
        });
      }
    }).catch(function () { fail('Gagal memuat. Cek koneksi lalu coba lagi.'); });
})();

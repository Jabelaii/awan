/*! © 2026 Triawan Bigwanto (Awan). */
(function () {
  var clock = document.getElementById('clock');
  function tick() {
    try {
      clock.textContent = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Jakarta', hour12: false });
    } catch (e) {
      clock.textContent = new Date().toTimeString().slice(0, 8);
    }
  }
  if (clock) { tick(); setInterval(tick, 1000); }

  var btn = document.getElementById('copy');
  var mailEl = document.querySelector('.mail'), mail = mailEl ? mailEl.getAttribute('href').replace(/^mailto:/, '') : 'triawanb28@gmail.com';
  if (btn) {
    var t;
    btn.addEventListener('click', function () {
      var done = function () {
        btn.textContent = 'Tersalin ✓';
        clearTimeout(t);
        t = setTimeout(function () { btn.textContent = 'Salin email'; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(mail).then(done, function () { location.href = 'mailto:' + mail; });
      } else {
        location.href = 'mailto:' + mail;
      }
    });
  }

  // Pause videos that are off screen to save battery.
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var v = en.target;
        if (en.isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else v.pause();
      });
    }, { rootMargin: '200px' });
    document.querySelectorAll('video').forEach(function (v) { io.observe(v); });
  }
})();

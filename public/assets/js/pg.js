/*! Playground hero: bintang + orbit interaktif. © 2026 Triawan Bigwanto (Awan). */
(function () {
  var hero = document.getElementById('hero');
  var stars = document.getElementById('pgStars');
  var wrap = document.getElementById('orbitWrap');
  var orbit = document.getElementById('orbit');
  var planet = document.getElementById('planet');
  var spdEl = document.getElementById('spd');
  if (!hero || !orbit) return;

  var seed = 7;
  function r() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
  var frag = document.createDocumentFragment();
  for (var i = 0; i < 80; i++) {
    var s = document.createElement('span');
    var size = (1 + r() * 2.4).toFixed(1);
    if (r() > 0.9) s.className = 'b';
    s.style.cssText = 'left:' + (r() * 100).toFixed(2) + '%;top:' + (r() * 100).toFixed(2) + '%;width:' + size + 'px;height:' + size + 'px;animation-duration:' + (2 + r() * 4).toFixed(1) + 's;animation-delay:' + (r() * 4).toFixed(1) + 's';
    frag.appendChild(s);
  }
  stars.appendChild(frag);

  var reduce = false;
  try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var base = reduce ? 0 : 9, spd = base, ang = 0, prev = performance.now(), mx = 0, my = 0, visible = true;

  function apply() {
    stars.style.transform = 'translate(' + (-mx * 24).toFixed(1) + 'px,' + (-my * 24).toFixed(1) + 'px)';
    wrap.style.transform = 'perspective(1000px) translate(' + (mx * 70).toFixed(1) + 'px,' + (my * 70).toFixed(1) + 'px) rotateX(' + (-my * 28).toFixed(1) + 'deg) rotateY(' + (mx * 28).toFixed(1) + 'deg)';
  }
  hero.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    var b = hero.getBoundingClientRect();
    mx = (e.clientX - b.left) / b.width - 0.5;
    my = (e.clientY - b.top) / b.height - 0.5;
    apply();
  });
  hero.addEventListener('pointerleave', function () { mx = 0; my = 0; apply(); });
  hero.addEventListener('click', function (e) {
    if (e.target.closest('a,button')) return;
    if (base > 0) spd = 260;
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }, { threshold: 0 }).observe(hero);
  }

  var lastShown = -1;
  function loop(now) {
    requestAnimationFrame(loop);
    var dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    if (!visible || document.hidden) return;
    spd += (base - spd) * Math.min(1, dt * 1.4);
    ang = (ang + spd * dt) % 360;
    orbit.style.transform = 'rotate(' + ang.toFixed(2) + 'deg)';
    var glow = Math.round(40 + Math.max(0, spd - base) / 3);
    planet.style.boxShadow = '0 0 ' + glow + 'px ' + Math.round(glow / 5) + 'px rgba(77,124,255,.5)';
    var shown = Math.round(spd);
    if (shown !== lastShown) { lastShown = shown; spdEl.textContent = String(shown).padStart(3, '0'); }
  }
  requestAnimationFrame(loop);
})();

/* Filter "Semua eksperimen" + gulir ke game saat dimainkan. */
(function () {
  var btns = document.querySelectorAll('.pg-filters [data-f]');
  var cards = document.querySelectorAll('.pg-grid .pg-card');
  btns.forEach(function (b) {
    b.addEventListener('click', function () {
      var f = b.dataset.f;
      btns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      cards.forEach(function (c) {
        var tags = (c.dataset.tags || '').split(' ');
        c.hidden = !(f === 'all' || tags.indexOf(f) > -1);
      });
    });
  });
  var gv = document.getElementById('gview');
  document.querySelectorAll('.acard[data-g]').forEach(function (c) {
    c.addEventListener('click', function () {
      setTimeout(function () { if (gv && !gv.hidden) gv.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
    });
  });
  var back = document.getElementById('gBack');
  if (back) back.addEventListener('click', function () {
    setTimeout(function () { var s = document.getElementById('semua'); if (s) s.scrollIntoView({ block: 'start' }); }, 60);
  });
})();

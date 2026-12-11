/*! Marimba Pond. © 2026 Triawan Bigwanto (Awan). */
{
const cv = document.getElementById('pond'), cx = cv.getContext('2d');
const $ = id => document.getElementById(id);
const scales = {
  degung: {name: 'Degung (Sunda)', st: [0, 1, 5, 7, 8]},
  penta:  {name: 'Pentatonik mayor', st: [0, 2, 4, 7, 9]},
  hira:   {name: 'Hirajoshi', st: [0, 2, 3, 7, 8]}
};
const NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
let scale = scales.degung, W = 0, H = 0, dpr = 1;
let ac = null, out, dry, wet, verb, an, freqData;
const ripples = [], flies = [], pads = [], koi = [], barHit = new Float32Array(13);
let bg = null, WT = 0, BAR = {y: 0, h: 0};

function resize() {
  dpr = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize); resize();
for (let i = 0; i < 26; i++) flies.push({x: Math.random(), y: .1 + Math.random() * .5, p: Math.random() * 9, s: .3 + Math.random() * .7});
[[.16,.58,1,1],[.3,.7,.8,0],[.52,.55,.7,1],[.7,.68,1.1,0],[.86,.56,.75,1],[.42,.8,.9,0],[.08,.76,.7,0]].forEach(([x,y,r,f])=>pads.push({x,y,r,f,a:Math.random()*6,b:0}));
for (let i = 0; i < 4; i++) koi.push({x: Math.random(), y: .55 + Math.random() * .25, a: Math.random() * 6, sp: .03 + Math.random() * .02, ph: Math.random() * 9, tx: -1, ty: 0, tt: 0, c: i % 2 ? '#F28C38' : '#F4F1EA'});
function layout() {
  WT = H * .42;
  const nb = document.querySelector('.bar').getBoundingClientRect();
  BAR.h = Math.min(100, H * .13); BAR.y = Math.min(H - BAR.h - 96, nb.top - BAR.h - 18);
  bg = document.createElement('canvas'); bg.width = W * dpr; bg.height = H * dpr;
  const b = bg.getContext('2d'); b.scale(dpr, dpr);
  let g = b.createLinearGradient(0, 0, 0, WT);
  g.addColorStop(0, '#05060B'); g.addColorStop(1, '#141C3A');
  b.fillStyle = g; b.fillRect(0, 0, W, WT);
  for (let i = 0; i < 160; i++) { b.globalAlpha = Math.random() * .8; b.fillStyle = '#ECEAE4'; b.beginPath(); b.arc(Math.random() * W, Math.random() * WT * .9, Math.random() * 1.2, 0, 7); b.fill(); }
  b.globalAlpha = 1;
  const mx = W * .72, my = WT * .42, mr = Math.min(W, H) * .055;
  g = b.createRadialGradient(mx, my, mr * .5, mx, my, mr * 5); g.addColorStop(0, 'rgba(200,215,255,.35)'); g.addColorStop(1, 'rgba(200,215,255,0)');
  b.fillStyle = g; b.fillRect(0, 0, W, WT);
  b.fillStyle = '#E9ECF6'; b.beginPath(); b.arc(mx, my, mr, 0, 7); b.fill();
  b.fillStyle = 'rgba(160,170,200,.25)'; [[-.3,-.2,.22],[.25,.15,.16],[.05,.35,.12]].forEach(([dx,dy,r])=>{b.beginPath();b.arc(mx+dx*mr,my+dy*mr,r*mr,0,7);b.fill()});
  b.fillStyle = '#0B1024'; b.beginPath(); b.moveTo(0, WT);
  for (let x = 0; x <= W; x += 20) b.lineTo(x, WT - 18 - Math.sin(x * .004) * 22 - Math.sin(x * .013) * 8);
  b.lineTo(W, WT); b.fill();
  g = b.createLinearGradient(0, WT, 0, H); g.addColorStop(0, '#101A3A'); g.addColorStop(.5, '#0A1028'); g.addColorStop(1, '#06070D');
  b.fillStyle = g; b.fillRect(0, WT, W, H - WT);
  BAR.mx = mx; BAR.mr = mr;
}
addEventListener('resize', layout); layout();

function impulse(sec) {
  const n = ac.sampleRate * sec, b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  }
  return b;
}
function initAudio() {
  if (ac) return;
  ac = new (window.AudioContext || window.webkitAudioContext)();
  out = ac.createGain(); out.gain.value = .8;
  an = ac.createAnalyser(); an.fftSize = 512; freqData = new Uint8Array(an.frequencyBinCount);
  dry = ac.createGain(); wet = ac.createGain();
  verb = ac.createConvolver(); verb.buffer = impulse(3.2);
  dry.connect(out); wet.connect(verb); verb.connect(out);
  out.connect(an); an.connect(ac.destination);
  setSpace();
}
function setSpace() {
  if (!ac) return;
  const v = $('space').value / 100;
  wet.gain.value = v * .9; dry.gain.value = 1 - v * .35;
}

// Marimba: fundamental + tuned overtone (~4x) + soft mallet tick
function marimba(f, vel) {
  const t = ac.currentTime, g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(.42 * vel, t + .004);
  g.gain.exponentialRampToValueAtTime(.0008, t + 1.6);
  g.connect(dry); g.connect(wet);
  const o1 = ac.createOscillator(); o1.type = 'sine'; o1.frequency.value = f; o1.connect(g);
  const g2 = ac.createGain(); g2.gain.setValueAtTime(.22 * vel, t); g2.gain.exponentialRampToValueAtTime(.0005, t + .35);
  const o2 = ac.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 3.93; o2.connect(g2); g2.connect(g);
  const g3 = ac.createGain(); g3.gain.setValueAtTime(.08 * vel, t); g3.gain.exponentialRampToValueAtTime(.0003, t + .06);
  const o3 = ac.createOscillator(); o3.type = 'triangle'; o3.frequency.value = f * 9.2; o3.connect(g3); g3.connect(g);
  [o1, o2, o3].forEach(o => { o.start(t); o.stop(t + 1.7); });
}

// degree 0..14 across two octaves + a bit
function noteAt(deg) {
  const n = scale.st.length, oct = Math.floor(deg / n), st = scale.st[deg % n] + 12 * oct;
  const midi = 57 + st; // from A3
  return {f: 440 * Math.pow(2, (midi - 69) / 12), name: NAMES[midi % 12] + (Math.floor(midi / 12) - 1), deg};
}
const DEGREES = 13;
function hueFor(deg) { return 215 + (deg / DEGREES) * 120; } // biru → ungu → merah muda lembut

function play(deg, x, y, vel = .9, sound = true, label) {
  if (!ac) return;
  const n = noteAt(deg);
  if (sound) marimba(n.f, vel);
  $('note').textContent = label || n.name;
  y = Math.max(WT + 30, Math.min(BAR.y - 20, y));
  ripples.push({x, y, t: 0, h: hueFor(deg), v: vel, size: .7 + (1 - deg / DEGREES) * .6});
  barHit[deg] = 1;
  let best = null, bd = 1e9;
  for (const k of koi) { const d = Math.hypot(k.x * W - x, k.y * H - y); if (d < bd) { bd = d; best = k; } }
  if (best) { best.tx = x / W; best.ty = y / H; best.tt = 2.5; }
  if (ripples.length > 60) ripples.shift();
}

function playAtPoint(px, py) {
  const deg = Math.max(0, Math.min(DEGREES - 1, Math.floor(px / W * DEGREES)));
  play(deg, px, py, .65 + .35 * (1 - py / H));
}
function barRect(i) {
  const n = DEGREES, gap = 6, total = Math.min(W - 32, 980), bw = (total - gap * (n - 1)) / n, x0 = (W - total) / 2;
  const h = BAR.h * (1 - i / n * .45);
  return {x: x0 + i * (bw + gap), y: BAR.y + (BAR.h - h) / 2, w: bw, h};
}
cv.addEventListener('pointerdown', e => {
  start();
  for (let i = 0; i < DEGREES; i++) { const r = barRect(i); if (e.clientX >= r.x && e.clientX <= r.x + r.w && e.clientY >= r.y - 6 && e.clientY <= r.y + r.h + 6) { play(i, r.x + r.w / 2, BAR.y - 40 - Math.random() * (BAR.y - WT - 120), .85); return; } }
  playAtPoint(e.clientX, e.clientY);
});

const KEYS = 'asdfghjkl';
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('select,input')) return;
  if (e.code === 'Space') { e.preventDefault(); start(); toggleAuto(); return; }
  const i = KEYS.indexOf(e.key.toLowerCase());
  if (i < 0 || e.repeat) return;
  start();
  const deg = Math.round(i * (DEGREES - 1) / (KEYS.length - 1));
  play(deg, (deg + .5) / DEGREES * W, H * (.35 + Math.random() * .3));
});

// generative melody: gentle random walk over the scale
let auto = false, timer = null, walk = 5;
function step() {
  if (!auto) return;
  const ms = 60000 / $('tempo').value;
  if (Math.random() < .82) {
    walk = Math.max(0, Math.min(DEGREES - 1, walk + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
    play(walk, (walk + .5) / DEGREES * W + (Math.random() - .5) * 60, H * (.25 + Math.random() * .5), .55 + Math.random() * .35);
    if (Math.random() < .22) setTimeout(() => auto && play(Math.max(0, walk - 5), (Math.max(0, walk - 5) + .5) / DEGREES * W, H * (.3 + Math.random() * .4), .45), ms / 2);
  }
  timer = setTimeout(step, ms * (Math.random() < .2 ? 2 : 1));
}
function toggleAuto(force) {
  auto = force ?? !auto;
  $('auto').setAttribute('aria-pressed', auto);
  $('auto').textContent = auto ? 'Jeda' : 'Main sendiri';
  clearTimeout(timer);
  if (auto) step();
}
$('auto').addEventListener('click', () => { start(); toggleAuto(); });
$('scale').addEventListener('change', e => { scale = scales[e.target.value]; $('scaleName').textContent = scale.name; });
$('space').addEventListener('input', setSpace);
$('clear').addEventListener('click', () => { ripples.length = 0; toggleAuto(false); $('note').textContent = '–'; });

// ---- video / audio upload: onset + pitch detection ----
const video = $('video');
let vSrc = null, vGain = null, det = null, detBuf = null, mode = 'mar';
let lastRms = 0, lastHit = 0, lastMidi = -1, lastMidiT = 0, frameNo = 0;
function applyMode() {
  if (!vGain) return;
  vGain.gain.value = mode === 'mar' ? 0 : (mode === 'both' ? .55 : 1);
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
}
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { mode = b.dataset.mode; applyMode(); }));
$('file').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  start(); toggleAuto(false);
  if (!vSrc) {
    vSrc = ac.createMediaElementSource(video);
    vGain = ac.createGain();
    det = ac.createAnalyser(); det.fftSize = 2048; detBuf = new Float32Array(det.fftSize);
    vSrc.connect(det); vSrc.connect(vGain); vGain.connect(out);
  }
  if (video.src) URL.revokeObjectURL(video.src);
  video.src = URL.createObjectURL(f);
  $('vid').hidden = false; applyMode();
  video.play().catch(() => {});
  e.target.value = '';
});
$('closeVid').addEventListener('click', () => { video.pause(); $('vid').hidden = true; });

// autocorrelation pitch detector (cukup untuk satu suara: senandung, gitar, suling)
function detectPitch(b, sr) {
  const n = 1024; let rms = 0;
  for (let i = 0; i < n; i++) rms += b[i] * b[i];
  rms = Math.sqrt(rms / n);
  if (rms < .012) return {f: -1, rms};
  const minL = Math.floor(sr / 1000), maxL = Math.floor(sr / 70);
  let best = -1, bestC = 0, c0 = 0;
  for (let i = 0; i < n; i++) c0 += b[i] * b[i];
  const cs = new Float32Array(maxL + 2);
  for (let l = minL; l <= maxL + 1; l++) {
    let c = 0; for (let i = 0; i < n; i++) c += b[i] * b[i + l];
    cs[l] = c / c0;
  }
  for (let l = minL + 1; l <= maxL; l++) {
    if (cs[l] > .5 && cs[l] > cs[l - 1] && cs[l] >= cs[l + 1]) { best = l; bestC = cs[l]; break; }
  }
  if (best < 0) return {f: -1, rms};
  const a = cs[best - 1], m = cs[best], z = cs[best + 1];
  const shift = (a - z) / (2 * (a - 2 * m + z) || 1);
  return {f: sr / (best + shift), rms, clarity: bestC};
}
function nearestDegree(midi) {
  let m = midi; while (m < 57) m += 12; while (m >= 57 + 24) m -= 12;
  let bd = 0, bc = 99;
  for (let d = 0; d < DEGREES; d++) {
    const n = scale.st.length, dm = 57 + scale.st[d % n] + 12 * Math.floor(d / n);
    const c = Math.abs(dm - m); if (c < bc) { bc = c; bd = d; }
  }
  return bd;
}
function listen(now) {
  if (!det || video.paused || video.ended) { $('meter').style.width = '0'; return; }
  if (++frameNo % 2) return;
  det.getFloatTimeDomainData(detBuf);
  const p = detectPitch(detBuf, ac.sampleRate);
  $('meter').style.width = Math.min(100, p.rms * 400) + '%';
  const onset = p.rms > .03 && p.rms > lastRms * 1.45 && now - lastHit > 120;
  let midi = -1, name = '';
  if (p.f > 0) {
    midi = Math.round(69 + 12 * Math.log2(p.f / 440));
    name = NAMES[(midi % 12 + 12) % 12] + (Math.floor(midi / 12) - 1);
    $('detect').textContent = 'Nada terdeteksi: ' + name + ' · ' + Math.round(p.f) + ' Hz';
  }
  const change = midi > 0 && Math.abs(midi - lastMidi) >= 1 && now - lastMidiT > 160;
  if ((onset || change) && (midi > 0 || onset)) {
    const deg = midi > 0 ? nearestDegree(midi) : Math.floor(Math.random() * DEGREES);
    play(deg, (deg + .5) / DEGREES * W + (Math.random() - .5) * 40, H * (.25 + Math.random() * .5),
      Math.min(1, .45 + p.rms * 6), mode !== 'orig', name || undefined);
    lastHit = now;
    if (midi > 0) { lastMidi = midi; lastMidiT = now; }
  }
  lastRms = p.rms * .6 + lastRms * .4;
}

function start() {
  initAudio();
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  $('start').classList.add('gone');
}
$('start').addEventListener('click', () => { start(); toggleAuto(true); });

// drawing
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let prev = performance.now(), glow = 0, T = 0;
function drawPad(p, t) {
  const x = p.x * W, y = p.y * H + Math.sin(t * .8 + p.a) * 2 - p.b * 6, r = Math.min(W, H) * .045 * p.r;
  cx.save(); cx.translate(x, y); cx.scale(1, .45); cx.rotate(p.a + Math.sin(t * .2 + p.a) * .08);
  cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.arc(4, 8, r, .3, Math.PI * 2); cx.lineTo(4, 8); cx.fill();
  cx.fillStyle = '#1F5A3E'; cx.beginPath(); cx.moveTo(0, 0); cx.arc(0, 0, r, .3, Math.PI * 2); cx.closePath(); cx.fill();
  cx.strokeStyle = 'rgba(140,210,160,.35)'; cx.lineWidth = 2; cx.stroke();
  cx.strokeStyle = 'rgba(140,210,160,.18)'; cx.lineWidth = 1;
  for (let k = 1; k < 7; k++) { const an = .3 + k * .85; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(Math.cos(an) * r * .9, Math.sin(an) * r * .9); cx.stroke(); }
  cx.restore();
  if (p.f) {
    const bloom = .55 + p.b * .6;
    cx.save(); cx.translate(x - r * .1, y - 6);
    cx.shadowColor = `rgba(255,170,210,${.4 + p.b})`; cx.shadowBlur = 12 + p.b * 30;
    for (let k = 0; k < 7; k++) {
      const an = -Math.PI / 2 + (k - 3) * .38;
      cx.fillStyle = k % 2 ? '#F7B6CF' : '#FFD6E5';
      cx.beginPath(); cx.ellipse(Math.cos(an) * 7 * bloom, Math.sin(an) * 7 * bloom, 4.5 * bloom, 10 * bloom, an + Math.PI / 2, 0, 7); cx.fill();
    }
    cx.fillStyle = '#FFE38A'; cx.beginPath(); cx.arc(0, -2, 3.2 * bloom, 0, 7); cx.fill();
    cx.restore();
  }
}
function drawKoi(k, t, dt) {
  if (!reduce) {
    if (k.tt > 0) {
      k.tt -= dt;
      const want = Math.atan2(k.ty - k.y, (k.tx - k.x) * W / H);
      let d = want - k.a; d = Math.atan2(Math.sin(d), Math.cos(d)); k.a += d * Math.min(1, dt * 2.5);
    } else {
      k.a += Math.sin(t * .3 + k.ph) * dt * .5;
      if (k.y < .52) k.a += dt * (Math.cos(k.a) > 0 ? 1 : -1) * .8;
      if (k.y * H > BAR.y - 40) k.a -= dt * (Math.cos(k.a) > 0 ? 1 : -1) * .8;
    }
    const sp = k.sp * (k.tt > 0 ? 2.4 : 1);
    k.x += Math.cos(k.a) * sp * dt * H / W; k.y += Math.sin(k.a) * sp * dt;
    if (k.x < -.08) k.x = 1.08; if (k.x > 1.08) k.x = -.08;
    k.y = Math.max(.5, Math.min((BAR.y - 30) / H, k.y));
  }
  const x = k.x * W, y = k.y * H, L = Math.min(W, H) * .05, wig = Math.sin(t * 6 + k.ph) * .35;
  cx.save(); cx.translate(x, y); cx.rotate(k.a); cx.globalAlpha = .82;
  cx.fillStyle = k.c;
  cx.beginPath(); cx.ellipse(0, 0, L * .55, L * .2, 0, 0, 7); cx.fill();
  cx.save(); cx.translate(-L * .5, 0); cx.rotate(wig);
  cx.beginPath(); cx.moveTo(0, 0); cx.quadraticCurveTo(-L * .35, -L * .28, -L * .55, -L * .22); cx.quadraticCurveTo(-L * .4, 0, -L * .55, L * .22); cx.quadraticCurveTo(-L * .35, L * .28, 0, 0); cx.fill();
  cx.restore();
  cx.fillStyle = k.c === '#F4F1EA' ? '#E3562B' : '#F4F1EA';
  cx.beginPath(); cx.ellipse(L * .12, 0, L * .16, L * .11, 0, 0, 7); cx.fill();
  cx.fillStyle = k.c; cx.beginPath(); cx.ellipse(L * .05, -L * .2, L * .14, L * .05, -.6 + wig * .5, 0, 7); cx.ellipse(L * .05, L * .2, L * .14, L * .05, .6 - wig * .5, 0, 7); cx.fill();
  cx.restore(); cx.globalAlpha = 1;
}
function drawBars(t, dt) {
  for (let i = 0; i < DEGREES; i++) {
    barHit[i] = Math.max(0, barHit[i] - dt * 1.6);
    const r = barRect(i), h = barHit[i], press = h * 3;
    cx.fillStyle = '#0C0D14';
    cx.fillRect(r.x + r.w * .3, r.y + r.h, r.w * .4, BAR.h * .5 * (1 - i / DEGREES * .4));
    cx.save();
    if (h > 0) { cx.shadowColor = `hsla(${hueFor(i)},95%,65%,${h})`; cx.shadowBlur = 30 * h; }
    else if (typeof barHover !== 'undefined' && barHover[i] > 0) { cx.shadowColor = `hsla(${hueFor(i)},95%,65%,${barHover[i] * .6})`; cx.shadowBlur = 16; }
    const g = cx.createLinearGradient(r.x, 0, r.x + r.w, 0);
    g.addColorStop(0, '#6E4524'); g.addColorStop(.5, '#A97342'); g.addColorStop(1, '#7A4E2A');
    cx.fillStyle = g; roundRect(r.x, r.y + press, r.w, r.h, 5); cx.fill();
    cx.fillStyle = 'rgba(255,225,180,.18)'; cx.fillRect(r.x + 3, r.y + press + 2, r.w - 6, 3);
    if (h > 0) { cx.fillStyle = `hsla(${hueFor(i)},95%,70%,${h * .55})`; roundRect(r.x, r.y + press, r.w, r.h, 5); cx.fill(); }
    cx.restore();
    cx.fillStyle = 'rgba(20,12,6,.55)';
    cx.beginPath(); cx.arc(r.x + r.w / 2, r.y + press + r.h * .22, 2, 0, 7); cx.arc(r.x + r.w / 2, r.y + press + r.h * .78, 2, 0, 7); cx.fill();
  }
}
function roundRect(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - prev) / 1000); prev = now; T += dt;
  listen(now);
  trackHand(now);
  let level = 0;
  if (an) { an.getByteFrequencyData(freqData); let s = 0; for (let i = 2; i < 60; i++) s += freqData[i]; level = s / (58 * 255); }
  glow += (level - glow) * .08;
  cx.drawImage(bg, 0, 0, W, H);

  // moon reflection on the water
  const mx = BAR.mx, mr = BAR.mr;
  cx.globalCompositeOperation = 'lighter';
  for (let j = 0; j < 26; j++) {
    const y = WT + 8 + j * (BAR.y - WT - 20) / 26, k = 1 - j / 26;
    const w = mr * (1.6 + j * .12) * (.6 + .4 * Math.sin(T * 1.3 + j * 1.7)) * (1 + glow * 2);
    cx.fillStyle = `rgba(205,220,255,${.22 * k + glow * .3 * k})`;
    cx.fillRect(mx - w / 2 + Math.sin(T * 1.1 + j) * 6 * (1 + glow * 4), y, w, 2);
  }
  cx.globalCompositeOperation = 'source-over';

  for (const k of koi) drawKoi(k, T, dt);

  // ripples on the water
  cx.globalCompositeOperation = 'lighter';
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.t += dt * (reduce ? 3 : 1);
    const life = 4.2, k = r.t / life;
    if (k >= 1) { ripples.splice(i, 1); continue; }
    const base = Math.min(W, H) * .32 * r.size;
    for (let j = 0; j < 3; j++) {
      const kk = k - j * .07; if (kk <= 0) continue;
      const rad = base * (1 - Math.pow(1 - kk, 2.4));
      cx.strokeStyle = `hsla(${r.h},90%,${70 - j * 8}%,${(1 - kk) ** 1.6 * r.v * (j ? .4 : .85)})`;
      cx.lineWidth = (j ? 1 : 2) * (1 - kk * .5);
      cx.beginPath(); cx.ellipse(r.x, r.y, rad, rad * .3, 0, 0, 7); cx.stroke();
    }
    for (const p of pads) { const d = Math.hypot(p.x * W - r.x, (p.y * H - r.y) / .3) - base * (1 - Math.pow(1 - k, 2.4)); if (Math.abs(d) < 14) p.b = Math.min(1, p.b + .5 * r.v); }
    const fl = Math.max(0, 1 - k * 5);
    if (fl > 0) {
      const sg = cx.createRadialGradient(r.x, r.y, 0, r.x, r.y, 40);
      sg.addColorStop(0, `hsla(${r.h},95%,75%,${fl * .7})`); sg.addColorStop(1, 'hsla(0,0%,0%,0)');
      cx.fillStyle = sg; cx.beginPath(); cx.arc(r.x, r.y, 40, 0, 7); cx.fill();
    }
  }
  cx.globalCompositeOperation = 'source-over';

  for (const p of pads) { p.b = Math.max(0, p.b - dt * .9); drawPad(p, T); }

  // fireflies
  cx.globalCompositeOperation = 'lighter';
  for (const f of flies) {
    if (!reduce) { f.p += dt * f.s; f.x += Math.cos(f.p * .7) * dt * .006; f.y += Math.sin(f.p) * dt * .004; if (f.x < 0) f.x = 1; if (f.x > 1) f.x = 0; }
    const a = (.3 + .7 * Math.max(0, Math.sin(f.p * 2.3))) * (.6 + glow * 2);
    const x = f.x * W, y = f.y * H;
    const g = cx.createRadialGradient(x, y, 0, x, y, 9); g.addColorStop(0, `rgba(220,255,150,${Math.min(1, a)})`); g.addColorStop(1, 'rgba(220,255,150,0)');
    cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, 9, 0, 7); cx.fill();
  }
  cx.globalCompositeOperation = 'source-over';

  drawBars(T, dt);
  drawHand();
}
requestAnimationFrame(frame);

// ---- gesture tangan (MediaPipe Hand Landmarker, jalan di browser) ----
const MP = '/assets/vendor/mediapipe';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const camV = $('camVideo');
let hands = null, handOn = false, stream = null, lastVT = -1, hand = null;
let poseName = '', poseSince = 0;
const H2 = [0, 1].map(() => ({sx: 0, sy: 0, vy: 0, seen: false, pinch: false, cool: 0, pts: null}));
const barHover = new Float32Array(13);
const BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
function status(t) { $('handStatus').innerHTML = t; }
async function handStart() {
  start();
  $('cam').hidden = false; document.body.classList.add('camon'); status('Menyiapkan kamera…');
  try {
    stream = await navigator.mediaDevices.getUserMedia({video: {width: 640, height: 480, facingMode: 'user'}, audio: false});
  } catch (e) {
    status('Kamera tidak diizinkan. Ketuk & keyboard tetap bisa dipakai.'); handStop(true); return;
  }
  camV.srcObject = stream; await camV.play().catch(() => {});
  if (!hands) {
    status('Memuat model tangan (±8 MB)…');
    try {
      const {FilesetResolver, HandLandmarker} = await import(MP + '/vision_bundle.mjs');
      const fs = await FilesetResolver.forVisionTasks(MP + '/wasm');
      hands = await HandLandmarker.createFromOptions(fs, {
        baseOptions: {modelAssetPath: MODEL, delegate: 'GPU'}, runningMode: 'VIDEO', numHands: 2,
        minHandDetectionConfidence: .6, minTrackingConfidence: .5
      });
    } catch (e) {
      status('Model gagal dimuat. Coba refresh atau pakai Chrome terbaru.'); handStop(true); return;
    }
  }
  handOn = true; $('hand').setAttribute('aria-pressed', 'true'); $('hand').textContent = '✋ Matikan tangan';
  status('Angkat tangan ke depan kamera');
}
function handStop(keepPanel) {
  handOn = false; hand = null; H2.forEach(h => { h.seen = false; h.pts = null; });
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  $('hand').setAttribute('aria-pressed', 'false'); $('hand').textContent = '✋ Pakai tangan';
  if (!keepPanel) { $('cam').hidden = true; document.body.classList.remove('camon'); }
}
$('hand').addEventListener('click', () => handOn ? handStop() : handStart());

const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function fingersUp(l) {
  const wrist = l[0]; let n = 0;
  for (const [tip, pip] of [[8,6],[12,10],[16,14],[20,18]]) if (D(l[tip], wrist) > D(l[pip], wrist) * 1.12) n++;
  return n;
}
// Peta area tengah kamera ke seluruh layar, supaya tangan tidak perlu bergerak jauh.
const span = (v, lo, hi) => Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
let lastTrackT = 0;
function trackHand(now) {
  if (!handOn || !hands || camV.readyState < 2) return;
  if (camV.currentTime === lastVT) return;
  lastVT = camV.currentTime;
  let r; try { r = hands.detectForVideo(camV, now); } catch (e) { return; }
  const dt = Math.max(.016, Math.min(.1, (now - lastTrackT) / 1000)); lastTrackT = now;
  const list = (r && r.landmarks) || [];
  H2.forEach((h, i) => {
    const l = list[i];
    if (!l) { h.seen = false; h.pts = null; return; }
    const map = p => ({x: span(1 - p.x, .15, .85) * W, y: span(p.y, .12, .82) * H});
    h.pts = l.map(map);
    const tip = h.pts[8];
    if (!h.seen) { h.sx = tip.x; h.sy = tip.y; h.vy = 0; h.seen = true; }
    const ny = h.sy + (tip.y - h.sy) * .6;
    h.vy = h.vy * .4 + ((ny - h.sy) / H / dt) * .6;
    h.sx += (tip.x - h.sx) * .6; h.sy = ny;
    const deg = Math.max(0, Math.min(DEGREES - 1, Math.floor(h.sx / W * DEGREES)));
    barHover[deg] = 1;
    // 1) Pukul: telunjuk turun cepat, seperti memukul bilah marimba
    const strike = h.vy > 1.1 && now > h.cool;
    // 2) Cubit: jempol + telunjuk ketemu
    const size = D(l[0], l[9]) || .1, pr = D(l[4], l[8]) / size;
    const pinchNow = !h.pinch && pr < .42 && now > h.cool;
    if (pr < .42) h.pinch = true; else if (pr > .58) h.pinch = false;
    if (strike || pinchNow) {
      play(deg, h.sx, h.sy, Math.min(1, .55 + Math.min(.45, (strike ? h.vy : 1) * .15)));
      h.cool = now + 170;
    }
  });
  const main = list[0];
  if (!main) { hand = null; status('Angkat tangan ke depan kamera'); return; }
  hand = H2[0].pts;
  const up = fingersUp(main), pr0 = D(main[4], main[8]) / (D(main[0], main[9]) || .1);
  const pose = up >= 4 && pr0 > .6 ? 'open' : up === 0 && pr0 > .25 ? 'fist' : '';
  if (pose !== poseName) { poseName = pose; poseSince = now; }
  if (pose && now - poseSince > 900) {
    if (pose === 'open' && !auto) { toggleAuto(true); status('<b>Tangan terbuka</b>: main sendiri'); }
    if (pose === 'fist' && auto) { toggleAuto(false); status('<b>Kepalan</b>: berhenti'); }
    poseSince = now + 1e9;
  }
  if (!pose) status('<b>Pukul ke bawah</b> pakai telunjuk, atau <b>cubit</b>');
}
function drawHand() {
  for (let i = 0; i < DEGREES; i++) barHover[i] = Math.max(0, barHover[i] - .08);
  for (const h of H2) {
    if (!h.pts) continue;
    cx.save(); cx.globalCompositeOperation = 'lighter';
    cx.strokeStyle = 'rgba(77,124,255,.45)'; cx.lineWidth = 2; cx.lineCap = 'round';
    cx.beginPath(); for (const [a, b] of BONES) { cx.moveTo(h.pts[a].x, h.pts[a].y); cx.lineTo(h.pts[b].x, h.pts[b].y); } cx.stroke();
    // kolom nada di bawah kursor
    const deg = Math.max(0, Math.min(DEGREES - 1, Math.floor(h.sx / W * DEGREES))), cw = W / DEGREES;
    const cg = cx.createLinearGradient(0, WT, 0, H);
    cg.addColorStop(0, `hsla(${hueFor(deg)},90%,60%,0)`); cg.addColorStop(1, `hsla(${hueFor(deg)},90%,60%,.12)`);
    cx.fillStyle = cg; cx.fillRect(deg * cw, WT, cw, H - WT);
    const rr = 18 + Math.max(0, h.vy) * 6;
    const g = cx.createRadialGradient(h.sx, h.sy, 0, h.sx, h.sy, rr * 2);
    g.addColorStop(0, `hsla(${hueFor(deg)},95%,75%,.8)`); g.addColorStop(1, 'rgba(77,124,255,0)');
    cx.fillStyle = g; cx.beginPath(); cx.arc(h.sx, h.sy, rr * 2, 0, 7); cx.fill();
    cx.strokeStyle = 'rgba(236,234,228,.8)'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(h.sx, h.sy, 14, 0, 7); cx.stroke();
    cx.restore();
    cx.fillStyle = 'rgba(236,234,228,.85)'; cx.font = '600 12px Archivo, sans-serif'; cx.textAlign = 'center';
    cx.fillText(noteAt(deg).name, h.sx, h.sy - 26);
  }
}
}

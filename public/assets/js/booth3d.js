/* Booth 3D maskot di atas halaman photobooth. Klik = mulai, layar booth = kamera live. */
import * as THREE from '/assets/vendor/three/three.module.js';

const cv = document.getElementById('b3d');
if (cv) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { renderer = null; }
  if (!renderer || !renderer.getContext()) { cv.closest('.b3d').classList.add('off'); }
  else init(renderer);
}

function init(renderer) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  cam.position.set(0, 0.3, 8); cam.lookAt(0, -0.45, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x30283a, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2.5, 3, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0x4d7cff, 1.4); rim.position.set(-3, 1, -2); scene.add(rim);
  const flashLight = new THREE.PointLight(0xffffff, 0, 8); flashLight.position.set(0, 1.4, 1.2); scene.add(flashLight);

  const wood = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.72, metalness: 0 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2730, roughness: 0.5 });
  const rig = new THREE.Group(); scene.add(rig);

  /* badan booth: kotak kayu bersudut bulat */
  const W = 1.5, H = 1.6, D = 0.85, R = 0.16;
  const sh = new THREE.Shape();
  sh.moveTo(-W / 2 + R, -H / 2); sh.lineTo(W / 2 - R, -H / 2); sh.quadraticCurveTo(W / 2, -H / 2, W / 2, -H / 2 + R);
  sh.lineTo(W / 2, H / 2 - R); sh.quadraticCurveTo(W / 2, H / 2, W / 2 - R, H / 2); sh.lineTo(-W / 2 + R, H / 2);
  sh.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - R); sh.lineTo(-W / 2, -H / 2 + R); sh.quadraticCurveTo(-W / 2, -H / 2, -W / 2 + R, -H / 2);
  const bodyG = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3, curveSegments: 10 });
  bodyG.translate(0, 0, -D / 2);
  const box = new THREE.Group(); box.position.y = 0.55; rig.add(box);
  box.add(new THREE.Mesh(bodyG, [wood(0xF0D2A8), wood(0x9A5F3C)]));

  /* muka depan: serat kayu + tulisan */
  const fc = document.createElement('canvas'); fc.width = 512; fc.height = 548;
  const fx = fc.getContext('2d');
  const grd = fx.createLinearGradient(0, 0, 512, 548); grd.addColorStop(0, '#F6DDB6'); grd.addColorStop(1, '#E9C49A');
  fx.fillStyle = grd; fx.fillRect(0, 0, 512, 548);
  fx.strokeStyle = 'rgba(160,100,60,.13)'; fx.lineWidth = 2;
  for (let y = 6; y < 548; y += 11) { fx.beginPath(); fx.moveTo(0, y); for (let x = 0; x <= 512; x += 32) fx.lineTo(x, y + Math.sin(x * 0.02 + y) * 3); fx.stroke(); }
  fx.fillStyle = '#C47E5A'; fx.textAlign = 'center'; fx.font = '700 58px Georgia, serif'; fx.fillText('AWAN', 256, 86);
  fx.font = '600 17px Arial, sans-serif'; fx.fillStyle = 'rgba(150,90,60,.8)'; fx.fillText('P H O T O B O O T H', 256, 116);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.06, H - 0.06), new THREE.MeshStandardMaterial({ map: tex(fc), roughness: 0.75 }));
  face.position.z = D / 2 + 0.045; box.add(face);

  /* lensa */
  const lens = new THREE.Group(); lens.position.set(0, 0.36, D / 2 + 0.05); box.add(lens);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 32), dark); ring.rotation.x = Math.PI / 2; ring.position.z = 0.06; lens.add(ring);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.1, 32), new THREE.MeshStandardMaterial({ color: 0x1a2a55, roughness: 0.08, metalness: 0.6 })); glass.position.z = 0.125; lens.add(glass);
  const glint = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })); glint.position.set(0.035, 0.035, 0.127); lens.add(glint);

  /* layar: idle = pink "klik buat foto", kamera nyala = isi kamera */
  const sc = document.createElement('canvas'); sc.width = 512; sc.height = 320;
  const sx = sc.getContext('2d');
  const screenTex = tex(sc);
  function idleScreen(msg) {
    const g = sx.createLinearGradient(0, 0, 0, 320); g.addColorStop(0, '#FFD9CC'); g.addColorStop(1, '#F7B9A8');
    sx.fillStyle = g; sx.fillRect(0, 0, 512, 320);
    sx.fillStyle = '#C47E5A'; sx.textAlign = 'center'; sx.font = '700 64px Georgia, serif'; sx.fillText(msg || 'SMILE!', 256, 170);
    sx.font = '700 22px Arial, sans-serif'; sx.fillStyle = 'rgba(150,80,60,.75)'; sx.fillText('KLIK BUAT FOTO', 256, 230);
    screenTex.needsUpdate = true;
  }
  idleScreen();
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.72), dark); bezel.position.set(0, -0.2, D / 2 + 0.05); box.add(bezel);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.625), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })); screen.position.set(0, -0.2, D / 2 + 0.056); box.add(screen);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.04), dark); slot.position.set(0, -0.66, D / 2 + 0.05); box.add(slot);

  /* lampu flash di atas */
  const fl = new THREE.Group(); fl.position.set(0, H / 2 + 0.16, 0.05); box.add(fl);
  fl.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.24, 0.3), dark));
  const bulbM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3d6, emissiveIntensity: 0.15, roughness: 0.3 });
  const bulb = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.16), bulbM); bulb.position.z = 0.152; fl.add(bulb);

  /* tripod */
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.1, 32), wood(0x8C5537)); plate.position.y = 0.55 - H / 2 - 0.1; rig.add(plate);
  const topY = plate.position.y - 0.04, groundY = -2.85;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, topY - groundY - 0.35, 12), wood(0x9A5F3C));
  pole.position.y = (topY + groundY + 0.35) / 2; rig.add(pole);
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3 + Math.PI / 2, top = new THREE.Vector3(Math.cos(a) * 0.12, topY, Math.sin(a) * 0.12), foot = new THREE.Vector3(Math.cos(a) * 1.05, groundY, Math.sin(a) * 1.05);
    const len = top.distanceTo(foot), leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, len, 10), wood(0xEFCB98));
    leg.position.copy(top).add(foot).multiplyScalar(0.5); leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), foot.clone().sub(top).normalize()); rig.add(leg);
    const clampP = top.clone().lerp(foot, 0.62), clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.14, 10), wood(0x7A4A31));
    clamp.position.copy(clampP); clamp.quaternion.copy(leg.quaternion); rig.add(clamp);
  }
  /* bayangan lantai */
  const shc = document.createElement('canvas'); shc.width = shc.height = 128;
  const shx = shc.getContext('2d'), rg = shx.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(0,0,0,.55)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  shx.fillStyle = rg; shx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: tex(shc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = groundY - 0.01; scene.add(shadow);

  function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

  /* ukuran */
  function resize() {
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height;
    cam.position.z = r.width / r.height < 0.9 ? 10 : 8; cam.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  /* putar dengan drag, klik = foto */
  let rotY = -0.35, vel = 0, drag = null, tilt = 0;
  const ray = new THREE.Raycaster(), m = new THREE.Vector2();
  cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, x0: e.clientX, y0: e.clientY, t: performance.now() }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => {
    const r = cv.getBoundingClientRect(); m.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    if (drag) { const dx = e.clientX - drag.x; drag.x = e.clientX; rotY += dx * 0.012; vel = dx * 0.012; }
    else { ray.setFromCamera(m, cam); cv.style.cursor = ray.intersectObject(rig, true).length ? 'pointer' : 'grab'; }
  });
  cv.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const moved = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0), quick = performance.now() - drag.t < 450;
    drag = null;
    if (moved < 6 && quick) { ray.setFromCamera(m, cam); if (ray.intersectObject(rig, true).length) dispatchEvent(new CustomEvent('booth3d:click')); }
  });
  cv.addEventListener('pointercancel', () => { drag = null; });

  /* flash */
  let flashT = 9;
  addEventListener('booth3d:flash', () => { flashT = 0; });

  /* layar = kamera live */
  const view = document.getElementById('view');
  let live = false;
  addEventListener('booth3d:live', (e) => {
    live = !!e.detail;
    if (!live) idleScreen();
  });
  addEventListener('booth3d:count', (e) => { if (!live) idleScreen(String(e.detail)); });

  /* render hanya saat terlihat */
  let visible = true;
  if ('IntersectionObserver' in window) new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(cv);
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    if (!visible) return;
    if (!drag) { vel *= 0.94; rotY += vel; if (!reduce) rotY += (Math.sin(t * 0.5) * 0.35 - 0.2 - rotY) * 0.01; }
    rig.rotation.y = rotY;
    tilt += ((reduce ? 0 : Math.sin(t * 0.8) * 0.02) - tilt) * 0.1; rig.rotation.z = tilt;
    flashT += dt;
    const f = Math.max(0, 1 - flashT / 0.35);
    bulbM.emissiveIntensity = 0.15 + f * 6; flashLight.intensity = f * 30;
    if (live && view && view.width) {
      // salin pratinjau (sudah difilter) ke layar booth, potong 16:10
      const vw = view.width, vh = view.height, s = Math.max(512 / vw, 320 / vh);
      sx.drawImage(view, (512 - vw * s) / 2, (320 - vh * s) / 2, vw * s, vh * s);
      screenTex.needsUpdate = true;
    }
    renderer.render(scene, cam);
  });
}

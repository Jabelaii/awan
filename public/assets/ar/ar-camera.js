import * as THREE from '/assets/vendor/three/three.module.js';
import {GLTFLoader} from '/assets/vendor/three/GLTFLoader.js';
import {MeshoptDecoder} from '/assets/vendor/three/meshopt_decoder.module.js';
import {RoomEnvironment} from '/assets/vendor/three/RoomEnvironment.js';

const SLUG = document.body.dataset.slug, NAME = document.body.dataset.name;
const $ = id => document.getElementById(id);
const cam = $('cam'), glc = $('gl');

/* ---------- three.js ---------- */
const renderer = new THREE.WebGLRenderer({canvas:glc, alpha:true, antialias:true, preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera3 = new THREE.PerspectiveCamera(40, 1, 0.01, 100);
camera3.position.set(0, 0.2, 3.2); camera3.lookAt(0, 0, 0);
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(1.5, 3, 2); sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:.1,far:10});
scene.add(sun, new THREE.AmbientLight(0xffffff, .4));

const holder = new THREE.Group();   // user transform
const spinner = new THREE.Group();  // auto spin
holder.add(spinner); scene.add(holder);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(6,6), new THREE.ShadowMaterial({opacity:.35}));
ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; ground.visible = false;
holder.add(ground);

let mixer = null;
const clock = new THREE.Clock();
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
async function fetchModel(){
  const r = await fetch('/assets/ar/models/' + SLUG + '.glb');
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const total = +r.headers.get('content-length') || 0, rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); got += value.length;
    if (total) { $('bar').firstChild.style.width = (100*got/total).toFixed(0) + '%'; $('load').textContent = 'Memuat model 3D… ' + (got/1e6).toFixed(1) + ' / ' + (total/1e6).toFixed(1) + ' MB'; } }
  const buf = new Uint8Array(got); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  return buf.buffer;
}
fetchModel().then(buf => loader.parse(buf, '', gltf => {
  const m = gltf.scene;
  mixer = new THREE.AnimationMixer(m);
  gltf.animations.forEach(a => mixer.clipAction(a).play());
  mixer.update(0);
  m.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const portrait = innerWidth < innerHeight;
  const s = Math.min((portrait ? 1.45 : 2.6) / size.x, (portrait ? 2.3 : 1.7) / size.y);
  m.scale.setScalar(s);
  m.position.set(-c.x*s, -c.y*s, -c.z*s);
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  spinner.add(m);
  ground.position.y = (box.min.y - c.y) * s;
  holder.position.y = 0; base.y = 0;
  $('load').textContent = 'Model siap ✓'; $('bar').firstChild.style.width = '100%';
}, e => { $('load').textContent = 'Gagal memuat model: ' + e.message; })).catch(e => { $('load').textContent = 'Gagal memuat model: ' + e.message; });

const base = {x:0, y:-0.6, s:1, r:0};
function resetPose(){ Object.assign(holder.position,{x:0,y:0,z:0}); holder.scale.setScalar(1); holder.rotation.y = 0; }

function resize(){
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera3.aspect = w / h;
  camera3.fov = w < h ? 55 : 40;
  camera3.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

/* ---------- gestures ---------- */
const pts = new Map(); let last = null;
function unit(){ // world units per pixel at the model depth
  const d = camera3.position.distanceTo(holder.position);
  return 2 * d * Math.tan(THREE.MathUtils.degToRad(camera3.fov/2)) / innerHeight;
}
function gstate(){
  const p = [...pts.values()];
  if (p.length === 1) return {x:p[0].x, y:p[0].y, n:1};
  const [a,b] = p;
  return {x:(a.x+b.x)/2, y:(a.y+b.y)/2, d:Math.hypot(a.x-b.x,a.y-b.y), ang:Math.atan2(b.y-a.y,b.x-a.x), n:2};
}
glc.addEventListener('pointerdown', e => { glc.setPointerCapture(e.pointerId); pts.set(e.pointerId,{x:e.clientX,y:e.clientY,shift:e.shiftKey}); last = gstate(); });
glc.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId)) return;
  pts.set(e.pointerId,{x:e.clientX,y:e.clientY,shift:e.shiftKey});
  const g = gstate(); if (!last || g.n !== last.n) { last = g; return; }
  const u = unit();
  if (g.n === 1) {
    if (e.shiftKey || e.buttons === 2) holder.rotation.y += (g.x - last.x) * 0.01;
    else { holder.position.x += (g.x - last.x) * u; holder.position.y -= (g.y - last.y) * u; }
  } else {
    holder.position.x += (g.x - last.x) * u; holder.position.y -= (g.y - last.y) * u;
    holder.scale.multiplyScalar(THREE.MathUtils.clamp(g.d / last.d, .8, 1.25));
    holder.rotation.y -= (g.ang - last.ang);
  }
  last = g;
});
const up = e => { pts.delete(e.pointerId); last = pts.size ? gstate() : null; };
glc.addEventListener('pointerup', up); glc.addEventListener('pointercancel', up);
glc.addEventListener('contextmenu', e => e.preventDefault());
glc.addEventListener('wheel', e => { e.preventDefault(); holder.scale.multiplyScalar(e.deltaY < 0 ? 1.08 : 1/1.08); }, {passive:false});

/* ---------- buttons ---------- */
let spin = false, facing = 'environment', stream = null;
$('bSpin').onclick = () => { spin = !spin; $('bSpin').classList.toggle('on', spin); };
$('bShadow').onclick = () => { ground.visible = !ground.visible; $('bShadow').classList.toggle('on', ground.visible); };
$('bReset').onclick = () => { resetPose(); spinner.rotation.y = 0; };
$('bFlip').onclick = () => { facing = facing === 'environment' ? 'user' : 'environment'; startCam(); };

async function startCam(){
  $('err').textContent = '';
  try {
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:facing, width:{ideal:1920}, height:{ideal:1080}}, audio:false});
    cam.srcObject = stream; cam.removeAttribute('src');
    cam.classList.toggle('mirror', facing === 'user');
    await cam.play();
    $('start').style.display = 'none';
  } catch (e) {
    $('err').textContent = 'Kamera tidak bisa dibuka (' + e.name + '). Pastikan izin kamera diberikan dan halaman dibuka lewat https:// atau langsung sebagai file di Chrome. Atau pakai video dari galeri.';
  }
}
$('bCam').onclick = startCam;
$('fVid').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  cam.srcObject = null; cam.src = URL.createObjectURL(f); cam.classList.remove('mirror');
  cam.play(); $('start').style.display = 'none'; $('bFlip').style.display = 'none';
};

/* ---------- recording ---------- */
const comp = document.createElement('canvas'), cx = comp.getContext('2d');
let rec = null, chunks = [], t0 = 0, mime = '';
function pickMime(){
  const list = ['video/mp4;codecs=avc1.42E01E','video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
  return list.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
}
function drawComposite(){
  const W = comp.width, H = comp.height;
  const vw = cam.videoWidth, vh = cam.videoHeight;
  cx.fillStyle = '#000'; cx.fillRect(0,0,W,H);
  if (vw && vh) { // object-fit: cover
    const s = Math.max(W/vw, H/vh), dw = vw*s, dh = vh*s;
    cx.save();
    if (cam.classList.contains('mirror')) { cx.translate(W,0); cx.scale(-1,1); }
    cx.drawImage(cam, (W-dw)/2, (H-dh)/2, dw, dh);
    cx.restore();
  }
  cx.drawImage(glc, 0, 0, W, H);
}
function startRec(){
  const r = Math.min(2, 1920 / Math.max(innerWidth, innerHeight) );
  comp.width = Math.round(innerWidth * r / 2) * 2; comp.height = Math.round(innerHeight * r / 2) * 2;
  drawComposite();
  mime = pickMime();
  const s = comp.captureStream(30);
  try { rec = new MediaRecorder(s, mime ? {mimeType:mime, videoBitsPerSecond:10e6} : {videoBitsPerSecond:10e6}); }
  catch (e) { rec = new MediaRecorder(s); }
  chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec.onstop = showResult;
  rec.start(500); t0 = performance.now();
  $('rec').classList.add('live'); $('timer').style.display = 'block'; $('hint').style.display = 'none';
}
function stopRec(){ rec.stop(); $('rec').classList.remove('live'); $('timer').style.display = 'none'; }
$('rec').onclick = () => (rec && rec.state === 'recording') ? stopRec() : startRec();

let blob = null, fileName = '';
function showResult(){
  const type = (rec.mimeType || mime || 'video/webm').split(';')[0];
  blob = new Blob(chunks, {type});
  const ext = type.includes('mp4') ? 'mp4' : 'webm';
  fileName = SLUG + '-ar-' + new Date().toISOString().slice(0,19).replace(/[:T]/g,'-') + '.' + ext;
  const url = URL.createObjectURL(blob);
  $('out').src = url; $('bSave').href = url; $('bSave').download = fileName;
  $('fmt').textContent = ext.toUpperCase() + ' · ' + (blob.size/1e6).toFixed(1) + ' MB · ' + comp.width + '×' + comp.height;
  $('result').style.display = 'flex';
  window.__lastRecording = {size: blob.size, type, w: comp.width, h: comp.height}; window.__blob = blob;
}
$('bAgain').onclick = () => { $('result').style.display = 'none'; $('out').pause(); };
$('bShare').onclick = async () => {
  try { await navigator.share({files:[new File([blob], fileName, {type:blob.type})], title:NAME + ' AR'}); }
  catch (e) { $('fmt').textContent = 'Bagikan tidak didukung di browser ini — pakai "Simpan video".'; }
};

/* ---------- loop ---------- */
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  if (mixer) mixer.update(dt);
  if (spin) spinner.rotation.y += dt * 0.5;
  renderer.render(scene, camera3);
  if (rec && rec.state === 'recording') {
    drawComposite();
    const s = Math.floor((performance.now() - t0) / 1000);
    $('timer').textContent = String(Math.floor(s/60)).padStart(2,'0') + ':' + String(s%60).padStart(2,'0');
  }
});

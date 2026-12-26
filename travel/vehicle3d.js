/* 3D-транспорт для проигрывания маршрутов (three.js).
   Модели собраны из скруглённых форм с физическими материалами: лакированный кузов, стёкла с отражениями,
   хромированные диски, светящиеся фары; освещение «как в студии» и настоящая тень на карте.
   Камера смотрит сверху под углом, модель поворачивается вслед за дорогой. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/three/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';

const SIZE = 132;  // css px холста
const canvas = document.createElement('canvas');
canvas.className = 'v3d';
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
const DPR = Math.min(2.5, window.devicePixelRatio || 1);
renderer.setPixelRatio(DPR);
renderer.setSize(SIZE, SIZE, false);
canvas.style.width = canvas.style.height = SIZE + 'px';
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping || THREE.ACESFilmicToneMapping;  // нейтральная обработка — цвета не выцветают
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.add(new THREE.HemisphereLight(0xffffff, 0x2a3346, 0.55));
const sun = new THREE.DirectionalLight(0xfff3e0, 2.4);
sun.position.set(-6, 14, 5); sun.castShadow = true;
sun.shadow.mapSize.set(768, 768); sun.shadow.radius = 6; sun.shadow.bias = -0.0005;
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 60 });
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.38 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 400);

/* ---------- материалы ---------- */
const paint = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.1, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 0.35, ...o });
const M = {
  white: paint(0xf2f4f7, { metalness: 0.1 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x0f1724, metalness: 0.3, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.6 }),
  tire: new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.85 }),
  rim: new THREE.MeshStandardMaterial({ color: 0xd5dae2, metalness: 0.95, roughness: 0.22 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.6, metalness: 0.2 }),
  grey: paint(0xc9ced8, { metalness: 0.4 }),
  head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3c4, emissiveIntensity: 2.2 }),
  tail: new THREE.MeshStandardMaterial({ color: 0xff2b2b, emissive: 0xff1a1a, emissiveIntensity: 1.6 }),
};
const rbox = (w, h, d, r, m) => { const g = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2) - 1e-3), m); g.castShadow = true; return g; };
const box = (w, h, d, m) => { const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); g.castShadow = true; return g; };
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
function wheel(r, w) {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 28), M.tire); t.rotation.z = Math.PI / 2; t.castShadow = true;
  const h = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, w + 0.02, 20), M.rim); h.rotation.z = Math.PI / 2;
  g.add(t, h); return g;
}
function wheels(grp, r, w, x, y, zs) { zs.forEach(z => [-1, 1].forEach(s => grp.add(at(wheel(r, w), s * x, y, z)))); }

/* ---------- модели (нос смотрит на -Z) ---------- */
function makeBus() {
  const g = new THREE.Group(), L = 11, W = 2.5;
  const body = paint(0xff7a00);
  g.add(at(rbox(W, 2.45, L, 0.38, body), 0, 1.72, 0));
  g.add(at(rbox(W + 0.03, 0.5, L + 0.03, 0.2, M.white), 0, 0.78, 0));
  g.add(at(rbox(W - 0.35, 0.08, L - 1.2, 0.04, M.white), 0, 2.97, 0));
  g.add(at(rbox(W + 0.06, 0.9, L - 2.4, 0.12, M.glass), 0, 2.15, 0.45));
  g.add(at(rbox(W - 0.25, 1.35, 0.14, 0.08, M.glass), 0, 2.0, -L / 2 + 0.02));
  g.add(at(rbox(W - 0.5, 0.7, 0.1, 0.06, M.glass), 0, 2.3, L / 2 - 0.02));
  g.add(at(rbox(1.7, 0.38, 3.2, 0.14, M.grey), 0, 3.08, 0.8));
  [-0.85, 0.85].forEach(x => { g.add(at(box(0.42, 0.18, 0.06, M.head), x, 0.95, -L / 2 - 0.02)); g.add(at(box(0.3, 0.32, 0.06, M.tail), x, 1.1, L / 2 + 0.02)); });
  [-1, 1].forEach(s => g.add(at(box(0.1, 0.32, 0.22, M.dark), s * 1.42, 2.3, -L / 2 + 0.5)));
  wheels(g, 0.52, 0.36, W / 2 - 0.12, 0.52, [-L / 2 + 2, L / 2 - 2.3]);
  return { g, size: 12.5 };
}
function makeCar() {
  const g = new THREE.Group(), L = 4.4, W = 1.86, red = paint(0xe8264f);
  g.add(at(rbox(W, 0.7, L, 0.3, red), 0, 0.62, 0));
  g.add(at(rbox(W - 0.18, 0.66, 2.25, 0.3, M.glass), 0, 1.2, 0.28));
  g.add(at(rbox(W - 0.34, 0.1, 1.6, 0.05, red), 0, 1.53, 0.36));
  g.add(at(rbox(W - 0.1, 0.05, 1.2, 0.02, red), 0, 0.98, -1.45));
  [-0.62, 0.62].forEach(x => { g.add(at(box(0.36, 0.12, 0.05, M.head), x, 0.72, -L / 2 - 0.01)); g.add(at(box(0.36, 0.14, 0.05, M.tail), x, 0.8, L / 2 + 0.01)); });
  wheels(g, 0.36, 0.26, W / 2 - 0.08, 0.36, [-L / 2 + 0.85, L / 2 - 0.85]);
  return { g, size: 6.4 };
}
function makeTrain() {
  const g = new THREE.Group(), W = 3, L = 18;
  g.add(at(rbox(W, 3.3, L, 0.7, M.white), 0, 2.1, 1));
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2), M.white);
  nose.scale.set(1.5, 4.6, 1.62); nose.rotation.x = -Math.PI / 2; nose.position.set(0, 2.08, -L / 2 + 1.05); nose.castShadow = true; g.add(nose);
  const cab = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2.6), M.glass);
  cab.scale.set(1.2, 2.2, 1.0); cab.rotation.x = -Math.PI / 2.4; cab.position.set(0, 2.95, -L / 2 - 0.3); g.add(cab);
  g.add(at(rbox(W + 0.04, 0.42, L - 0.5, 0.18, paint(0x7c5cff)), 0, 1.05, 1.2));
  g.add(at(rbox(W + 0.05, 0.12, L - 0.5, 0.05, paint(0xff5fa2)), 0, 1.38, 1.2));
  g.add(at(rbox(W + 0.06, 0.8, L - 2.5, 0.12, M.glass), 0, 2.55, 1.8));
  g.add(at(box(W - 0.4, 0.5, L - 1, M.dark), 0, 0.3, 1.2));
  [-3, 5].forEach(z => g.add(at(box(0.08, 0.6, 1.6, M.dark), 0, 4.0, z)));
  return { g, size: 21 };
}
function makeFerry() {
  const g = new THREE.Group();
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, -10); hullShape.quadraticCurveTo(3.6, -5, 3.6, 0); hullShape.lineTo(3.6, 8.5); hullShape.quadraticCurveTo(3.6, 9.6, 2.4, 9.6);
  hullShape.lineTo(-2.4, 9.6); hullShape.quadraticCurveTo(-3.6, 9.6, -3.6, 8.5); hullShape.lineTo(-3.6, 0); hullShape.quadraticCurveTo(-3.6, -5, 0, -10);
  const ext = (sh, d, m, y, s = 1) => { const geo = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 3 }); const me = new THREE.Mesh(geo, m); me.rotation.x = Math.PI / 2; me.scale.set(s, s, 1); me.position.y = y + d; me.castShadow = true; return me; };
  g.add(ext(hullShape, 1.8, paint(0x1d3d7a), 0));
  g.add(ext(hullShape, 0.25, paint(0xd8333f), 1.75, 1.002));
  g.add(ext(hullShape, 0.2, M.white, 2.0, 0.9));
  g.add(at(rbox(5.4, 1.7, 9, 0.4, M.white), 0, 3.05, 2.2));
  g.add(at(rbox(5.48, 0.5, 8.2, 0.15, M.glass), 0, 3.15, 2.4));
  g.add(at(rbox(4, 1.1, 4.2, 0.35, M.white), 0, 4.4, 0.6));
  g.add(at(rbox(4.08, 0.4, 1.0, 0.12, M.glass), 0, 4.55, -1.4));
  const fun = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 2, 24), paint(0xff4d4d)); fun.position.set(0, 5.3, 4.6); fun.castShadow = true; g.add(fun);
  g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.35, 24), M.dark), 0, 6.2, 4.6));
  [-1, 1].forEach(s => [0.5, 3.5].forEach(z => { const b = rbox(0.6, 0.5, 1.8, 0.24, paint(0xff9f2e)); g.add(at(b, s * 2.9, 2.6, z)); }));
  return { g, size: 21 };
}
function makePlane() {
  const g = new THREE.Group(), white = M.white, brand = paint(0x7c5cff), accent = paint(0xff5fa2);
  const fus = new THREE.Mesh(new THREE.CapsuleGeometry(1.55, 22, 10, 28), white); fus.rotation.x = Math.PI / 2; fus.position.y = 3; fus.castShadow = true; g.add(fus);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.0, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.4), M.glass);
  nose.scale.set(1.05, 0.6, 1.0); nose.rotation.x = -Math.PI / 2.6; nose.position.set(0, 3.95, -11.6); g.add(nose);
  [-1, 1].forEach(s => g.add(at(box(0.05, 0.28, 17, M.glass), s * 1.53, 3.35, -0.5)));
  const wingSh = new THREE.Shape(); wingSh.moveTo(0, -2.2); wingSh.lineTo(13, 3.6); wingSh.lineTo(13, 5.0); wingSh.lineTo(0, 3.4); wingSh.lineTo(0, -2.2);
  const wingGeo = new THREE.ExtrudeGeometry(wingSh, { depth: 0.32, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 2 });
  [-1, 1].forEach(s => { const w = new THREE.Mesh(wingGeo, M.grey); w.rotation.x = Math.PI / 2; w.scale.x = s; w.position.set(0, 2.55, -0.5); w.castShadow = true; g.add(w);
    const tip = rbox(0.12, 1.2, 1.2, 0.05, accent); g.add(at(tip, s * 13, 3.1, 4.2)); });
  const stabSh = new THREE.Shape(); stabSh.moveTo(0, 0); stabSh.lineTo(5, 2.4); stabSh.lineTo(5, 3.3); stabSh.lineTo(0, 2.6); stabSh.lineTo(0, 0);
  const stabGeo = new THREE.ExtrudeGeometry(stabSh, { depth: 0.22, bevelEnabled: false });
  [-1, 1].forEach(s => { const st = new THREE.Mesh(stabGeo, M.grey); st.rotation.x = Math.PI / 2; st.scale.x = s; st.position.set(0, 3.4, 9.2); st.castShadow = true; g.add(st); });
  const finSh = new THREE.Shape(); finSh.moveTo(0, 0); finSh.lineTo(3.8, 0); finSh.lineTo(5.6, 4.6); finSh.lineTo(3.8, 4.6); finSh.lineTo(0, 0);
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finSh, { depth: 0.3, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08 }), brand);
  fin.rotation.y = -Math.PI / 2; fin.position.set(0.15, 4.2, 7.4); fin.castShadow = true; g.add(fin);
  [-1, 1].forEach(s => {
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.62, 3.0, 24), M.grey); eng.rotation.x = Math.PI / 2; eng.position.set(s * 5.2, 1.85, -1.4); eng.castShadow = true; g.add(eng);
    const intake = new THREE.Mesh(new THREE.CircleGeometry(0.6, 24), M.dark); intake.position.set(s * 5.2, 1.85, -2.92); intake.rotation.y = Math.PI; g.add(intake);
    g.add(at(box(0.25, 0.7, 1.6, M.grey), s * 5.2, 2.35, -0.9));
  });
  return { g, size: 31, lift: 0 };
}
const MAKERS = { bus: makeBus, car: makeCar, train: makeTrain, ferry: makeFerry, plane: makePlane };
const models = {};
let cur = null, curMode = '', lastKey = '';

function show(mode) {
  if (curMode === mode) return;
  if (cur) scene.remove(cur.g);
  cur = models[mode] ||= MAKERS[mode] ? MAKERS[mode]() : null;
  curMode = mode;
  if (!cur) return;
  scene.add(cur.g);
  const dist = cur.size * 3.2, elev = 50 * Math.PI / 180;   // смотрим сверху-спереди под углом
  camera.position.set(0, Math.sin(elev) * dist, Math.cos(elev) * dist);
  camera.lookAt(0, cur.size * 0.08, 0);
}
/* heading — угол на экране по часовой от «вверх», alt — 0..1 высота самолёта */
function set(mode, heading, alt = 0) {
  show(mode);
  if (!cur) return false;
  const key = mode + Math.round(heading * 4) + ':' + Math.round(alt * 50);
  if (key === lastKey) return true;
  lastKey = key;
  cur.g.rotation.y = -heading * Math.PI / 180;
  cur.g.position.y = alt * cur.size * 0.35;
  renderer.render(scene, camera);
  return true;
}
/* Кэш кадров: модель рендерится один раз для каждого угла (шаг 3°) и запоминается картинкой —
   дальше телефону остаётся только показать готовый кадр, без 3D-рендера в каждом кадре анимации. */
const STEP = 3, cache = new Map();
function frame(mode, heading, alt = 0) {
  const b = ((Math.round(heading / STEP) % (360 / STEP)) + 360 / STEP) % (360 / STEP), a = Math.round(alt * 4);
  const key = mode + ':' + b + ':' + a;
  let c = cache.get(key);
  if (!c) {
    if (!set(mode, b * STEP, a / 4)) return null;
    c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
    c.getContext('2d').drawImage(canvas, 0, 0);
    cache.set(key, c);
  }
  return { img: c, rest: heading - b * STEP };
}
let ok = true;
try { renderer.render(scene, camera); } catch (e) { ok = false; }
window.Vehicle3D = { canvas, set, frame, has: m => ok && !!MAKERS[m], size: SIZE };
window.dispatchEvent(new Event('vehicle3d'));

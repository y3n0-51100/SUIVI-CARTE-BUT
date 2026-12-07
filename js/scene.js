// =====================================================================
// Scène 3D : carte BUT flottante, cartes satellites, champ de particules
// Réagit à la souris, au changement d'onglet et à l'enregistrement.
// =====================================================================
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x07070c, 9, 26);
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
camera.position.set(0, 0, 10);

// Environnement pour les reflets métalliques / vernis
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

// ---------- Lumières ----------
scene.add(new THREE.AmbientLight(0xffffff, 0.35));
const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
keyLight.position.set(4, 6, 8);
scene.add(keyLight);
const redLight = new THREE.PointLight(0xed1c24, 40, 20);
redLight.position.set(-4, -2, 4);
scene.add(redLight);

// ---------- Textures de la carte (dessinées sur canvas) ----------
const CW = 1024, CH = 646;
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function makeFront(logoImg) {
  const c = document.createElement("canvas"); c.width = CW; c.height = CH;
  const ctx = c.getContext("2d");
  // Fond rouge dégradé
  const g = ctx.createLinearGradient(0, 0, CW, CH);
  g.addColorStop(0, "#ff3a41"); g.addColorStop(0.5, "#ed1c24"); g.addColorStop(1, "#8e0b10");
  ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH);
  // Vagues décoratives
  ctx.globalAlpha = 0.12; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    for (let x = 0; x <= CW; x += 8) {
      const y = 380 + i * 18 + Math.sin(x / 120 + i * 0.4) * 40;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Halo
  const rg = ctx.createRadialGradient(CW * 0.85, 0, 0, CW * 0.85, 0, 600);
  rg.addColorStop(0, "rgba(255,255,255,0.35)"); rg.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = rg; ctx.fillRect(0, 0, CW, CH);
  // Logo
  if (logoImg) {
    ctx.save(); roundRect(ctx, 64, 56, 150, 150, 18); ctx.clip();
    ctx.drawImage(logoImg, 64, 56, 150, 150); ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = 3; roundRect(ctx, 64, 56, 150, 150, 18); ctx.stroke();
  }
  // Puce
  const chip = ctx.createLinearGradient(80, 290, 200, 380);
  chip.addColorStop(0, "#f8e08e"); chip.addColorStop(0.5, "#c9a43a"); chip.addColorStop(1, "#f3d77a");
  ctx.fillStyle = chip; roundRect(ctx, 80, 280, 130, 98, 16); ctx.fill();
  ctx.strokeStyle = "rgba(80,60,0,0.45)"; ctx.lineWidth = 2;
  [[80, 313, 210, 313], [80, 346, 210, 346], [125, 280, 125, 378], [165, 280, 165, 378]].forEach(([a, b, cc, d]) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(cc, d); ctx.stroke(); });
  // Sans contact
  ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 6; ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(250, 329, 18 + i * 16, -0.8, 0.8); ctx.stroke(); }
  // Textes
  ctx.fillStyle = "#fff";
  ctx.font = "800 64px Sora, sans-serif"; ctx.textAlign = "right"; ctx.fillText("CARTE BUT", CW - 64, 130);
  ctx.font = "400 28px Sora, sans-serif"; ctx.globalAlpha = 0.85; ctx.fillText("Financement · Paiement", CW - 64, 178);
  ctx.globalAlpha = 1; ctx.textAlign = "left";
  ctx.font = "500 54px 'JetBrains Mono', monospace"; ctx.fillText("4970  ••••  ••••  2026", 72, 480);
  ctx.font = "600 26px Sora, sans-serif"; ctx.globalAlpha = 0.8; ctx.fillText("MAGASIN", 72, 560);
  ctx.globalAlpha = 1; ctx.font = "700 36px Sora, sans-serif"; ctx.fillText("CONFLANS", 72, 600);
  ctx.textAlign = "right"; ctx.font = "800 italic 56px Sora, sans-serif"; ctx.fillText("VISA", CW - 64, 596);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function makeBack() {
  const c = document.createElement("canvas"); c.width = CW; c.height = CH;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, CW, CH);
  g.addColorStop(0, "#1a1a22"); g.addColorStop(1, "#0c0c12");
  ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH);
  ctx.fillStyle = "#000"; ctx.fillRect(0, 70, CW, 110);
  ctx.fillStyle = "#eee"; ctx.fillRect(64, 240, 600, 70);
  ctx.fillStyle = "#ed1c24"; ctx.font = "800 120px Sora, sans-serif"; ctx.textAlign = "right"; ctx.fillText("BUT", CW - 64, 580);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- Géométrie de carte arrondie ----------
const W = 3.4, H = 2.14, R = 0.16, D = 0.05;
function cardShape() {
  const s = new THREE.Shape(), x = -W / 2, y = -H / 2;
  s.moveTo(x + R, y); s.lineTo(x + W - R, y); s.quadraticCurveTo(x + W, y, x + W, y + R);
  s.lineTo(x + W, y + H - R); s.quadraticCurveTo(x + W, y + H, x + W - R, y + H);
  s.lineTo(x + R, y + H); s.quadraticCurveTo(x, y + H, x, y + H - R);
  s.lineTo(x, y + R); s.quadraticCurveTo(x, y, x + R, y);
  return s;
}
// Remappe les UV d'une ShapeGeometry dans [0,1]
function normalizeUV(geo) {
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + W / 2) / W, (pos.getY(i) + H / 2) / H);
  uv.needsUpdate = true;
  return geo;
}

const shape = cardShape();
const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: D, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3 });
bodyGeo.translate(0, 0, -D / 2);
const faceGeo = normalizeUV(new THREE.ShapeGeometry(shape, 12));

function buildCard(front, back) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(bodyGeo, new THREE.MeshPhysicalMaterial({ color: 0x7a0a0e, metalness: 0.6, roughness: 0.3 })));
  const mat = (map) => new THREE.MeshPhysicalMaterial({ map, metalness: 0.25, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12 });
  const f = new THREE.Mesh(faceGeo, mat(front)); f.position.z = D / 2 + 0.014; g.add(f);
  const b = new THREE.Mesh(faceGeo, mat(back)); b.position.z = -D / 2 - 0.014; b.rotation.y = Math.PI; g.add(b);
  return g;
}

// ---------- Carte principale + satellites ----------
const backTex = makeBack();
let frontTex = makeFront(null);
const hero = buildCard(frontTex, backTex);
scene.add(hero);

const satellites = [];
for (let i = 0; i < 7; i++) {
  const s = buildCard(frontTex, backTex);
  const sc = 0.22 + Math.random() * 0.22;
  s.scale.setScalar(sc);
  s.userData = {
    radius: 6 + Math.random() * 4, speed: 0.08 + Math.random() * 0.12, phase: (i / 7) * Math.PI * 2,
    yAmp: 1.5 + Math.random() * 2, spin: new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(0.6)
  };
  satellites.push(s); scene.add(s);
}

// Logo chargé → on redessine la face avant de toutes les cartes
const logo = new Image();
logo.onload = () => {
  const nt = makeFront(logo);
  [hero, ...satellites].forEach((c) => { c.children[1].material.map = nt; c.children[1].material.needsUpdate = true; });
  frontTex.dispose(); frontTex = nt;
};
document.fonts?.ready.then(() => { logo.src = "images/logo-but.svg"; });

// ---------- Particules ----------
const N = 1800;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(N * 3), pCol = new Float32Array(N * 3);
const red = new THREE.Color(0xed1c24), white = new THREE.Color(0xffffff);
for (let i = 0; i < N; i++) {
  const r = 6 + Math.random() * 14, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
  pPos.set([r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th) * 0.6, r * Math.cos(ph) - 6], i * 3);
  const col = Math.random() < 0.6 ? red : white;
  pCol.set([col.r, col.g, col.b], i * 3);
}
pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.05, vertexColors: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
scene.add(particles);

// Anneaux lumineux autour de la carte
const rings = new THREE.Group();
for (let i = 0; i < 3; i++) {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.6 + i * 0.55, 0.008, 8, 160),
    new THREE.MeshBasicMaterial({ color: 0xed1c24, transparent: true, opacity: 0.55 - i * 0.14 })
  );
  ring.rotation.x = Math.PI / 2 + (i - 1) * 0.35;
  ring.rotation.y = (i - 1) * 0.25;
  rings.add(ring);
}
scene.add(rings);

// ---------- Interactions ----------
const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener("pointermove", (e) => {
  mouse.tx = (e.clientX / innerWidth) * 2 - 1;
  mouse.ty = (e.clientY / innerHeight) * 2 - 1;
});

// Positions cibles selon l'onglet (la carte se place côté texte en saisie, en fond en analyse)
const layouts = {
  ouverture: { x: -1.7, y: -1.95, z: 0, scale: 0.6 },
  analyse: { x: 6.5, y: 2.5, z: -9, scale: 1.3 }
};
let target = { ...layouts.ouverture };
const cur = { ...target };
window.addEventListener("tab:change", (e) => { target = { ...(layouts[e.detail] || layouts.ouverture) }; burst = 1; });

// Animation de célébration lors d'un enregistrement
let spin = 0, burst = 0;
window.addEventListener("carte:saved", () => { spin = Math.PI * 4; burst = 1.6; });

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  // Sur mobile, la carte reste centrée en haut
  layouts.ouverture = w < 992 ? { x: 0, y: 2.6, z: -3, scale: 0.8 } : { x: -1.7, y: -1.95, z: 0, scale: 0.6 };
}
window.addEventListener("resize", resize); resize();

const clock = new THREE.Clock();
function loop() {
  const t = clock.getElapsedTime();
  mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;

  // Interpolation douce vers la position cible
  for (const k of ["x", "y", "z", "scale"]) cur[k] += (target[k] - cur[k]) * 0.04;
  spin *= 0.95; burst *= 0.96;

  hero.position.set(cur.x + mouse.x * 0.3, cur.y + Math.sin(t * 0.9) * 0.15 - mouse.y * 0.2, cur.z);
  hero.scale.setScalar(cur.scale * (1 + burst * 0.08));
  hero.rotation.set(-0.25 + mouse.y * 0.35 + Math.sin(t * 0.7) * 0.06, 0.45 + mouse.x * 0.6 + Math.sin(t * 0.5) * 0.15 + spin, -0.08 + Math.sin(t * 0.6) * 0.04);
  rings.position.copy(hero.position); rings.scale.setScalar(cur.scale * (1 + burst * 0.4));
  rings.children.forEach((r, i) => { r.rotation.z = t * (0.2 + i * 0.12) * (i % 2 ? -1 : 1); });

  satellites.forEach((s) => {
    const u = s.userData, a = t * u.speed + u.phase;
    s.position.set(Math.cos(a) * u.radius, Math.sin(a * 1.3) * u.yAmp, Math.sin(a) * u.radius - 10);
    s.rotation.x += u.spin.x * 0.01; s.rotation.y += u.spin.y * 0.01; s.rotation.z += u.spin.z * 0.005;
  });

  particles.rotation.y = t * 0.02 + mouse.x * 0.1;
  particles.rotation.x = mouse.y * 0.05;
  particles.material.size = 0.05 + burst * 0.04;
  redLight.intensity = 40 + Math.sin(t * 2) * 10 + burst * 80;

  camera.position.x = mouse.x * 0.4; camera.position.y = -mouse.y * 0.3;
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
loop();

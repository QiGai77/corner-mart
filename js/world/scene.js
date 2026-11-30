// world/scene.js — renderer, scene, camera, materials & mesh helpers, colliders, lights
import * as THREE from 'three';
import { $ } from '../util.js';

export const _tmpN = new THREE.Vector3();
export function rbUv(dir, n, uvAxis, projAxis, radius, sideLength) {
  const totArc = 2 * Math.PI * radius / 4;
  const center = Math.max(sideLength - 2 * radius, 0);
  const halfArc = Math.PI / 4;
  _tmpN.copy(n); _tmpN[projAxis] = 0; _tmpN.normalize();
  const arcUv = 0.5 * totArc / (totArc + center);
  const arcAng = 1.0 - (_tmpN.angleTo(dir) / halfArc);
  if (Math.sign(_tmpN[uvAxis]) === 1) return arcAng * arcUv;
  return center / (totArc + center) + arcUv + arcUv * (1.0 - arcAng);
}
export class RoundedBoxGeometry extends THREE.BoxGeometry {
  constructor(width = 1, height = 1, depth = 1, segments = 2, radius = 0.1) {
    segments = segments * 2 + 1;
    radius = Math.min(width / 2, height / 2, depth / 2, radius);
    super(1, 1, 1, segments, segments, segments);
    if (segments === 1) return;
    const g2 = this.toNonIndexed();
    this.index = null;
    this.attributes.position = g2.attributes.position;
    this.attributes.normal = g2.attributes.normal;
    this.attributes.uv = g2.attributes.uv;
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    const box = new THREE.Vector3(width, height, depth).divideScalar(2).subScalar(radius);
    const pos = this.attributes.position.array, nor = this.attributes.normal.array, uvs = this.attributes.uv.array;
    const faceTris = pos.length / 6;
    const d = new THREE.Vector3();
    const half = 0.5 / segments;
    for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) {
      p.fromArray(pos, i);
      n.copy(p);
      n.x -= Math.sign(n.x) * half; n.y -= Math.sign(n.y) * half; n.z -= Math.sign(n.z) * half;
      n.normalize();
      pos[i] = box.x * Math.sign(p.x) + n.x * radius;
      pos[i + 1] = box.y * Math.sign(p.y) + n.y * radius;
      pos[i + 2] = box.z * Math.sign(p.z) + n.z * radius;
      nor[i] = n.x; nor[i + 1] = n.y; nor[i + 2] = n.z;
      switch (Math.floor(i / faceTris)) {
        case 0: d.set(1, 0, 0); uvs[j] = rbUv(d, n, 'z', 'y', radius, depth); uvs[j + 1] = 1 - rbUv(d, n, 'y', 'z', radius, height); break;
        case 1: d.set(-1, 0, 0); uvs[j] = 1 - rbUv(d, n, 'z', 'y', radius, depth); uvs[j + 1] = 1 - rbUv(d, n, 'y', 'z', radius, height); break;
        case 2: d.set(0, 1, 0); uvs[j] = 1 - rbUv(d, n, 'x', 'z', radius, width); uvs[j + 1] = rbUv(d, n, 'z', 'x', radius, depth); break;
        case 3: d.set(0, -1, 0); uvs[j] = 1 - rbUv(d, n, 'x', 'z', radius, width); uvs[j + 1] = 1 - rbUv(d, n, 'z', 'x', radius, depth); break;
        case 4: d.set(0, 0, 1); uvs[j] = 1 - rbUv(d, n, 'x', 'y', radius, width); uvs[j + 1] = 1 - rbUv(d, n, 'y', 'x', radius, height); break;
        case 5: d.set(0, 0, -1); uvs[j] = rbUv(d, n, 'x', 'y', radius, width); uvs[j + 1] = 1 - rbUv(d, n, 'y', 'x', radius, height); break;
      }
    }
  }
}


// ---------- renderer ----------
export let renderer;
export function isTouchEarly() { return (window.matchMedia && matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window; }
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.03, 100);
export function fitView() {
  const asp = innerWidth / innerHeight; camera.aspect = asp;
  // keep a usable horizontal field of view when a phone is held upright
  camera.fov = asp >= 1 ? 75 : Math.min(98, 2 * Math.atan(Math.tan(31 * Math.PI / 180) / asp) * 180 / Math.PI);
  camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); cctvRect = null;
}
export let cctvRect = null;
export function setCctvRect(v) { cctvRect = v; }

export let grad;
export const mats = {};
export const M = c => mats[c] || (mats[c] = new THREE.MeshToonMaterial({ color: c, gradientMap: grad }));
export const outlineMat = new THREE.MeshBasicMaterial({ color: 0x4a3426, side: THREE.BackSide });
export function outline(m, s = 1.04) { const o = new THREE.Mesh(m.geometry, outlineMat); o.scale.setScalar(s); m.add(o); return m; }
export const RB = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
export function box(w, h, d, c, x, y, z, r = 0.04, parent = scene, shadow = true) {
  const m = new THREE.Mesh(r > 0 ? RB(w, h, d, r) : new THREE.BoxGeometry(w, h, d), M(c));
  m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
export function cyl(rt, rb, h, c, x, y, z, parent = scene, seg = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), M(c));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData = { c, g: c.getContext('2d') };
  if (draw) draw(t.userData.g, c); return t;
}
export function redraw(t, draw) { const { g, c } = t.userData; g.clearRect(0, 0, c.width, c.height); draw(g, c); t.needsUpdate = true; }
export function plane(w, h, tex, x, y, z, ry = 0, basic = true) {
  const mat = basic ? new THREE.MeshBasicMaterial({ map: tex, transparent: true }) : new THREE.MeshToonMaterial({ map: tex, gradientMap: grad });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
}

export const C = { WALL: 0xf6ebd9, MINT: 0x9fd8c2, CORAL: 0xf28c6b, BUTTER: 0xf7d774, WOOD: 0xc98b5a, CREAM: 0xfff4e2, DARK: 0x4a3426 };
export const colliders = [];
export const addCol = (x1, z1, x2, z2) => colliders.push({ x1: Math.min(x1, x2), z1: Math.min(z1, z2), x2: Math.max(x1, x2), z2: Math.max(z1, z2) });
export const pickables = [];
export const hiddenMat = new THREE.MeshBasicMaterial({ visible: false });
export const glowMat = new THREE.MeshBasicMaterial({ color: 0xfff09a, transparent: true, opacity: 0.4, depthWrite: false });
export const badMat = new THREE.MeshBasicMaterial({ color: 0xff7a7a, transparent: true, opacity: 0.25, depthWrite: false });

// ---------- lights ----------
export const hemi = new THREE.HemisphereLight(0xfff4e0, 0xd9c2a5, 1.15);
export const sun = new THREE.DirectionalLight(0xfff0d8, 1.1);
export const lampLights = [];
export const flash = new THREE.SpotLight(0xfff6dd, 0, 14, 0.45, 0.5, 1.2);

// one-time setup, called from main.js in the original start-up order
export function init() {
try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
catch (e) {
  const fc = document.createElement('canvas');
  renderer = { domElement: fc, shadowMap: {}, setPixelRatio() {}, setSize(w, h) { fc.width = w; fc.height = h; }, render() {} };
  const note = document.createElement('div');
  note.textContent = '此浏览器无法启用 WebGL，3D 画面无法显示。';
  note.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:99;background:#fff8ec;color:#4a3426;padding:8px 14px;border-radius:12px;font-size:14px;pointer-events:none';
  document.body.appendChild(note);
}
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouchEarly() ? 1.75 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
$('game').appendChild(renderer.domElement);
scene.background = new THREE.Color(0xf3e3cc);
scene.fog = new THREE.Fog(0xf3e3cc, 20, 45);
camera.rotation.order = 'YXZ';
scene.add(camera);
addEventListener('resize', fitView);
addEventListener('orientationchange', () => setTimeout(fitView, 250));
if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (Math.abs(visualViewport.height - innerHeight) < 2) fitView(); });
fitView();
  grad = (() => { const t = new THREE.DataTexture(new Uint8Array([120, 195, 255]), 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
 scene.add(hemi);
sun.position.set(5, 12, 6);
 sun.target.position.set(0, 0, -1.5);
 scene.add(sun, sun.target);
sun.castShadow = true;
 sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 30 });
 sun.shadow.bias = -0.0005;
 sun.shadow.radius = 4;
for (const [x, z] of [[-3.5, 3], [3, 3], [-1, -1.5], [5, -1.5], [-6, -7.5], [4, -7.5]]) {
  const pl = new THREE.PointLight(0xffd29a, 6, 9, 1.6); pl.position.set(x, 2.8, z); scene.add(pl); lampLights.push(pl);
  cyl(0.01, 0.01, 0.5, 0x6b5443, x, 3.15, z, scene, 6).castShadow = false;
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.28, 18, 1, true), new THREE.MeshToonMaterial({ color: C.CORAL, gradientMap: grad, side: THREE.DoubleSide }));
  shade.position.set(x, 2.85, z); scene.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff1c8 })); bulb.position.set(x, 2.73, z); scene.add(bulb);
}
 camera.add(flash);
 camera.add(flash.target);
 flash.position.set(0.2, -0.2, 0);
 flash.target.position.set(0, 0, -5);
}

import { bi } from '../ui/language.js';
// world/store.js — the store: shell, shelves & slots, fridge, checkout, storeroom, boxes, opening stock
import * as THREE from 'three';
import { tween } from '../fx.js';
import { expOf, refreshLook, v4Init } from '../goods.js';
import { P, makeItem } from '../products.js';
import { RV } from '../rival.js';
import { G } from '../state.js';
import { V, fmt, rnd } from '../util.js';
import { C, M, RB, addCol, box, canvasTex, colliders, cyl, grad, hiddenMat, outline, pickables, plane, redraw, scene } from './scene.js';

// ---------- store shell ----------
export let floorTex;
export let floorMat;
export let floor;
export let ceil;
export function wall(x1, z1, x2, z2, c = C.WALL) {
  const w = Math.abs(x2 - x1) || 0.2, d = Math.abs(z2 - z1) || 0.2;
  box(w, 3.4, d, c, (x1 + x2) / 2, 1.7, (z1 + z2) / 2, 0, scene, false);
  box(w + 0.02, 0.32, d + 0.02, C.MINT, (x1 + x2) / 2, 0.16, (z1 + z2) / 2, 0, scene, false);
  box(w + 0.02, 0.12, d + 0.02, C.CORAL, (x1 + x2) / 2, 2.4, (z1 + z2) / 2, 0, scene, false);
  addCol(x1 - 0.1, z1 - 0.1, x2 + 0.1, z2 + 0.1);
}
export const windowMat = new THREE.MeshBasicMaterial({ color: 0xcfefff, transparent: true, opacity: 0.9 });
export function front(x1, x2) {
  const w = x2 - x1, cx = (x1 + x2) / 2;
  box(w, 0.9, 0.25, C.WALL, cx, 0.45, 6.5, 0, scene, false);
  box(w, 0.5, 0.25, C.MINT, cx, 3.15, 6.5, 0, scene, false);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.0), windowMat); g.position.set(cx, 1.9, 6.45); g.rotation.y = Math.PI; scene.add(g);
  for (let x = x1; x <= x2 + 0.01; x += w / Math.max(1, Math.round(w / 2))) box(0.1, 2.1, 0.12, 0xffffff, x, 1.95, 6.42, 0.02, scene, false);
  addCol(x1, 6.3, x2, 6.8);
}
export const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.6), new THREE.MeshBasicMaterial({ color: 0xdff5ff, transparent: true, opacity: 0.25 }));
export let signTex;
export let openTex;
export function drawOpen() { redraw(openTex, g => { g.fillStyle = G.open ? '#9fd8c2' : '#f28c6b'; g.beginPath(); g.roundRect(6, 6, 244, 116, 24); g.fill(); g.lineWidth = 8; g.strokeStyle = '#4a3426'; g.stroke(); g.fillStyle = '#4a3426'; g.font = bi('900 56px', '900 46px') + ' "PingFang SC","Microsoft YaHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(G.open ? bi('营业中', 'OPEN') : bi('休息中', 'CLOSED'), 128, 68, 225); }); }
export let openSign;

// posters & plants
export function poster(text, emoji, color, x, y, z, ry) {
  const t = canvasTex(256, 320, g => { g.fillStyle = color; g.beginPath(); g.roundRect(6, 6, 244, 308, 26); g.fill(); g.lineWidth = 8; g.strokeStyle = '#4a3426'; g.stroke(); g.font = '120px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emoji, 128, 130); g.fillStyle = '#4a3426'; g.font = '900 40px "PingFang SC","Microsoft YaHei",sans-serif'; g.fillText(text, 128, 255); });
  plane(1.0, 1.25, t, x, y, z, ry);
}
export function plant(x, z) { cyl(0.22, 0.17, 0.4, C.CORAL, x, 0.2, z); const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 0), M(0x6cbf7a)); l.position.set(x, 0.7, z); l.castShadow = true; scene.add(l); addCol(x - 0.25, z - 0.25, x + 0.25, z + 0.25); colliders[colliders.length - 1].h = 0.9; }

// ---------- slots ----------
export const slots = [];
export const priceOf = (t, rival) => rival && typeof RV !== 'undefined' && RV.price[t] ? RV.price[t] : P[t].price;
export function tagColor(t, rival) { const r = priceOf(t, rival) / P[t].mkt; return r < 0.95 ? '#8fdc9c' : r <= 1.2 ? '#f7d774' : '#ff8a7a'; }
export function drawTag(s) {
  redraw(s.tag, g => {
    g.fillStyle = s.type ? tagColor(s.type, s.rival) : '#e9e0d2'; g.beginPath(); g.roundRect(3, 3, 122, 58, 12); g.fill();
    g.lineWidth = 5; g.strokeStyle = '#4a3426'; g.stroke(); g.fillStyle = '#4a3426'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (s.type) { g.font = '28px serif'; g.fillText(P[s.type].e, 26, 34); g.font = '900 30px sans-serif'; g.fillText(fmt(priceOf(s.type, s.rival)), 82, 34); }
    else { g.font = '900 28px sans-serif'; g.fillText('空', 64, 34); }
  });
}
export function makeSlot(o) {
  const s = Object.assign({ type: null, items: [], cap: 6, step: 0.19, len: 1.3 }, o);
  const center = new THREE.Vector3(s.x, s.y, s.z).addScaledVector(s.dir, s.len / 2);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, s.len), hiddenMat);
  hit.position.copy(center); hit.position.y += 0.2; hit.rotation.y = Math.atan2(s.dir.x, s.dir.z);
  hit.userData = { kind: 'slot', slot: s }; scene.add(hit); pickables.push(hit); s.hit = hit;
  s.tag = canvasTex(128, 64);
  const tg = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.085), new THREE.MeshBasicMaterial({ map: s.tag }));
  tg.position.copy(center).addScaledVector(s.normal, s.tagOff || 0.23); tg.position.y = s.y - 0.02;
  tg.rotation.y = Math.atan2(s.normal.x, s.normal.z); scene.add(tg); s.tg = tg;
  drawTag(s); slots.push(s); return s;
}
export const itemPos = (s, i) => s.posFn ? s.posFn(i) : new THREE.Vector3(s.x, s.y, s.z).addScaledVector(s.dir, 0.12 + i * s.step);
// v0.9: slots can be locked behind a store level (扩建) or an upgrade (冷柜); the rival's shelves are his, not yours
export const slotLocked = s => (s.lockLv && G.lv < s.lockLv) || (s.lockUpg && !G.upg[s.lockUpg]);
export function canAccept(s, t) { return !s.rival && !slotLocked(s) && s.accept(t) && (!s.type || s.type === t || !s.items.length) && s.items.length < s.cap; }
export function addToSlot(s, t, anim = true, exp, disc) {
  if (!canAccept(s, t)) return false;
  if (s.type !== t) { s.type = t; drawTag(s); }
  const it = makeItem(t, exp); if (disc) it.userData.disc = 1; it.position.copy(itemPos(s, s.items.length)); it.rotation.y = Math.atan2(s.normal.x, s.normal.z);
  scene.add(it); s.items.push(it); refreshLook(it);
  if (anim) { it.scale.setScalar(0.01); tween(0.22, k => it.scale.setScalar(k < 0.7 ? k / 0.7 * 1.25 : 1.25 - (k - 0.7) / 0.3 * 0.25)); }
  return true;
}
export function takeFromSlot(s) { const it = s.items.pop(); if (!it) return false; scene.remove(it); return true; }
export function refreshTags(t) { for (const s of slots) if (s.type === t) drawTag(s); }

export const SHELF_X = [-2, 1.5, 5];
export const shelfAccept = t => !P[t].cold && !P[t].impulse && !P[t].frozen;
export function shelfUnit(sx) {
  const z0 = -4.2, len = 5.4, cz = z0 + len / 2;
  box(0.9, 0.14, len, C.WOOD, sx, 0.07, cz, 0.03);
  box(0.06, 1.75, len, 0xeadcc5, sx, 0.95, cz, 0.02);
  for (const y of [0.32, 0.82, 1.32]) box(0.92, 0.05, len, 0xfffaf1, sx, y, cz, 0.02);
  box(0.98, 0.09, len + 0.06, C.MINT, sx, 1.84, cz, 0.03);
  box(0.94, 1.85, 0.08, C.MINT, sx, 0.92, z0, 0.03); box(0.94, 1.85, 0.08, C.MINT, sx, 0.92, z0 + len, 0.03);
  box(0.94, 0.4, 0.06, C.CORAL, sx, 2.15, z0 + len + 0.02, 0.03);
  addCol(sx - 0.5, z0 - 0.08, sx + 0.5, z0 + len + 0.08); Object.assign(colliders[colliders.length - 1], { shelf: sx, h: 1.9 });
  for (const side of [-1, 1]) for (const y of [0.345, 0.845, 1.345]) for (let k = 0; k < 4; k++)
    makeSlot({ x: sx + side * 0.25, y, z: z0 + 0.03 + k * 1.35, dir: new THREE.Vector3(0, 0, 1), normal: new THREE.Vector3(side, 0, 0), accept: shelfAccept, stand: V(sx + side * 0.95, z0 + 0.7 + k * 1.35) });
}
// ---------- checkout ----------
export let counter;
export const register = new THREE.Group();
export let drawer;
export const keyCols = [0xf28c6b, 0x9fd8c2, 0xf7d774, 0xffffff, 0x8fb8ff];
export let regTex;
let lastRegister = [0, '欢迎光临'];
function translateRegister(label) {
  const names = { '学生': 'Student', '上班族': 'Office worker', '大妈': 'Auntie', '熊孩子': 'Brat', '网红': 'Influencer', '小偷': 'Shoplifter' };
  const basket = label.match(/^(.+) · (\d+)件$/);
  if (basket) return (names[basket[1]] || 'Shopper') + ' · ' + basket[2] + ' items';
  return label === '欢迎光临' ? 'Welcome!' : label === '谢谢惠顾' ? 'Thank you!' : label;
}
export function drawReg(v, label = '') { lastRegister = [v, label]; redraw(regTex, g => { g.fillStyle = '#20352c'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#8dffb5'; g.font = '900 52px monospace'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText('¥' + Number(v).toFixed(2), 244, 54); g.font = '700 20px sans-serif'; g.textAlign = 'left'; g.fillText(bi(label, translateRegister(label)), 10, 18, 236); }); }
export let regScreen;
export let regHit;
export const term = new THREE.Group();
export let gumSlot;
export const pc = new THREE.Group();
export let pcTex;
export let pcScreen;
export let pcHit;
export const pcLight = new THREE.PointLight(0xffe2a8, 2, 3);

// ---------- boxes ----------
export const boxes = [];
export const labelTex = {};
export function boxLabel(t) { return labelTex[t] || (labelTex[t] = canvasTex(128, 96, g => { g.fillStyle = '#fff4e0'; g.beginPath(); g.roundRect(4, 4, 120, 88, 12); g.fill(); g.lineWidth = 4; g.strokeStyle = '#4a3426'; g.stroke(); g.font = '46px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(P[t].e, 64, 40); g.fillStyle = '#4a3426'; g.font = '900 20px sans-serif'; g.fillText(P[t].n, 64, 78); })); }
export let boxGeo, tapeGeo;
export function makeBoxMesh(t) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(boxGeo, M(0xcd9a63)); b.castShadow = b.receiveShadow = true; g.add(b);
  g.add(new THREE.Mesh(tapeGeo, M(0xe9c98f)));
  const l = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.18), new THREE.MeshBasicMaterial({ map: boxLabel(t), transparent: true })); l.position.set(0, 0, 0.228); g.add(l);
  const l2 = l.clone(); l2.position.z = -0.228; l2.rotation.y = Math.PI; g.add(l2);
  return g;
}
export const SPOTS = [];
export function spawnBox(t, count = 12, pos, exp) {
  const g = makeBoxMesh(t); g.userData = { kind: 'box', type: t, count, exp: exp ?? expOf(t), melt: 0 };
  if (!pos) { const counts = SPOTS.map(s => boxes.filter(b => b.position.distanceTo(V(s.x, s.z).setY(b.position.y)) < 0.2).length); const i = counts.indexOf(Math.min(...counts)); pos = SPOTS[i].clone(); pos.y = 0.2 + counts[i] * 0.41; }
  g.position.copy(pos); g.rotation.y = rnd(-0.1, 0.1); scene.add(g); boxes.push(g); pickables.push(g); return g;
}

// one-time setup, called from main.js in the original start-up order
export function init() {
  floorTex = canvasTex(128, 128, g => { g.fillStyle = '#fdf6ea'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#efdfc8'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64); g.strokeStyle = '#e4d1b8'; g.lineWidth = 2; g.strokeRect(1, 1, 126, 126); });
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
 floorTex.repeat.set(9, 8);
  floorMat = new THREE.MeshToonMaterial({ map: floorTex, gradientMap: grad });
  floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 16), floorMat);
floor.rotation.x = -Math.PI / 2;
 floor.position.set(0, 0, -1.5);
 floor.receiveShadow = true;
 scene.add(floor);
  ceil = new THREE.Mesh(new THREE.PlaneGeometry(18, 16), M(0xfbf1e1));
 ceil.rotation.x = Math.PI / 2;
 ceil.position.set(0, 3.4, -1.5);
 scene.add(ceil);
wall(-9, -9.5, -9, 6.5);
 wall(9, -9.5, 9, 6.5);
 wall(-9, -9.5, 9, -9.5);
wall(-9, -6, -8, -6);
 wall(-6, -6, 9, -6);
front(-9, 0.5);
 front(2.5, 9);
box(0.15, 3.0, 0.3, C.CORAL, 0.5, 1.5, 6.45, 0.03);
 box(0.15, 3.0, 0.3, C.CORAL, 2.5, 1.5, 6.45, 0.03);
addCol(0.4, 6.25, 2.6, 6.9);
 colliders[colliders.length - 1].playerOnly = true;
doorGlass.position.set(1.5, 1.3, 6.55);
 scene.add(doorGlass);
  signTex = canvasTex(512, 128, g => { g.fillStyle = '#f28c6b'; g.beginPath(); g.roundRect(4, 4, 504, 120, 30); g.fill(); g.lineWidth = 8; g.strokeStyle = '#4a3426'; g.stroke(); g.fillStyle = '#fff8ec'; g.font = '900 72px "PingFang SC","Microsoft YaHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('街角超市', 256, 68); });
plane(2.6, 0.65, signTex, 1.5, 2.95, 6.3, Math.PI);
  openTex = canvasTex(256, 128);
  addEventListener('cm-languagechange', () => { drawOpen(); drawReg(...lastRegister); });
  openSign = plane(0.7, 0.35, openTex, 1.5, 1.75, 6.35, Math.PI);
openSign.userData = { kind: 'sign' };
 pickables.push(openSign);
poster('新鲜好物', '🍎', '#f7d774', -8.88, 1.8, -2, Math.PI / 2);
poster('冰爽饮料', '🥤', '#9fd8c2', -8.88, 1.8, 0, Math.PI / 2);
poster('今日特价', '🏷️', '#ffb3a1', 8.88, 1.8, -2, -Math.PI / 2);
poster('欢迎光临', '😊', '#f7d774', 8.88, 1.8, 1.5, -Math.PI / 2);
plant(-0.3, 5.9);
 plant(3.3, 5.9);
 plant(8.4, 5.9);
 plant(8.4, -5.5);
SHELF_X.forEach(shelfUnit);
for (const s of slots) if (s.x > 4) s.lockLv = 3;
// fridge
{
  const fx0 = 0, fz = -5.6;
  box(4.3, 2.1, 0.7, 0xeaf6f2, 2.15, 1.05, fz, 0.06); box(4.3, 0.25, 0.75, C.MINT, 2.15, 2.2, fz, 0.05);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.5), new THREE.MeshBasicMaterial({ color: 0xd9f4ff })); glow.position.set(2.15, 1.1, fz - 0.2); scene.add(glow);
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 1.7), new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.18 })); gl.position.set(2.15, 1.1, fz + 0.36); scene.add(gl);
  for (const y of [0.55, 1.15]) box(4.0, 0.04, 0.5, 0xffffff, 2.15, y - 0.02, fz + 0.05, 0.01, scene, false);
  addCol(-0.05, -6, 4.35, fz + 0.38); colliders[colliders.length - 1].h = 2.3;
  for (const y of [0.55, 1.15]) for (let k = 0; k < 4; k++)
    makeSlot({ x: fx0 + 0.12 + k * 1.0, y, z: fz + 0.1, dir: new THREE.Vector3(1, 0, 0), normal: new THREE.Vector3(0, 0, 1), accept: t => !!P[t].cold, cap: 5, step: 0.17, len: 0.95, tagOff: 0.3, stand: V(fx0 + 0.6 + k * 1.0, -4.72) });
}
  counter = outline(box(1.0, 0.95, 3.2, C.CORAL, -6, 0.475, 3.0, 0.06), 1.02);
box(1.08, 0.08, 3.28, C.MINT, -6, 0.98, 3.0, 0.03);
box(0.6, 0.05, 2.2, 0x2b2b33, -5.88, 1.04, 3.45, 0.02);
for (let z = 2.45; z < 4.5; z += 0.25) box(0.58, 0.004, 0.02, 0x45454f, -5.88, 1.068, z, 0, scene, false);
addCol(-6.55, 1.35, -5.45, 4.65);
 colliders[colliders.length - 1].h = 1.05;
 register.position.set(-6.25, 1.02, 1.95);
 scene.add(register);
outline(box(0.5, 0.26, 0.5, 0xfff1dc, 0, 0.13, 0, 0.05, register), 1.04);
  drawer = box(0.46, 0.1, 0.46, 0x8a8f98, -0.06, -0.02, 0, 0.02, register);
for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) box(0.07, 0.03, 0.07, keyCols[(i + j) % 5], -0.12 + i * 0.085, 0.275, -0.12 + j * 0.085, 0.01, register, false);
box(0.04, 0.25, 0.04, 0xd9cbb5, 0.15, 0.38, 0, 0.01, register);
  regTex = canvasTex(256, 96);
drawReg(0, '欢迎光临');
  regScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.16), new THREE.MeshBasicMaterial({ map: regTex }));
regScreen.position.set(-6.0, 1.58, 1.95);
 regScreen.rotation.y = -Math.PI / 2;
 scene.add(regScreen);
box(0.06, 0.2, 0.46, 0xfff1dc, -5.98, 1.58, 1.95, 0.02);
  regHit = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.6), hiddenMat);
 regHit.position.set(-6.25, 1.35, 1.95);
 regHit.userData = { kind: 'register' };
 scene.add(regHit);
 pickables.push(regHit);
 term.position.set(-6.3, 1.03, 2.55);
 scene.add(term);
outline(box(0.14, 0.05, 0.24, 0x6d7380, 0, 0.03, 0, 0.02, term), 1.05);
box(0.12, 0.012, 0.08, 0x2a3a35, 0, 0.06, -0.06, 0, term, false);
for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) box(0.03, 0.01, 0.025, keyCols[(i * 3 + j) % 5], -0.035 + i * 0.035, 0.06, 0.02 + j * 0.03, 0, term, false);
// impulse rack
box(0.5, 0.06, 0.4, C.WOOD, -5.25, 1.1, 4.75, 0.02);
box(0.06, 1.1, 0.06, C.WOOD, -5.25, 0.55, 4.75, 0.02);
 addCol(-5.5, 4.55, -5.0, 4.95);
  gumSlot = makeSlot({ x: -5.25, y: 1.13, z: 4.58, dir: new THREE.Vector3(0, 0, 1), normal: new THREE.Vector3(1, 0, 0), accept: t => !!P[t].impulse, cap: 6, step: 0.055, len: 0.4, tagOff: 0.24, stand: V(-4.7, 4.75) });
// queue rope posts
for (const z of [0.3, 4.6]) { cyl(0.05, 0.05, 0.9, 0xd4af37, -4.3, 0.45, z, scene, 8); }
// ---------- storeroom ----------
box(1.8, 0.08, 0.9, C.WOOD, -7.6, 0.78, -8.9, 0.03);
 box(0.08, 0.76, 0.8, C.WOOD, -8.4, 0.38, -8.9, 0.02);
 box(0.08, 0.76, 0.8, C.WOOD, -6.8, 0.38, -8.9, 0.02);
addCol(-8.6, -9.5, -6.6, -8.4);
 pc.position.set(-7.5, 0.82, -9.0);
 scene.add(pc);
outline(box(0.62, 0.5, 0.55, 0xefe3c8, 0, 0.32, 0, 0.08, pc), 1.03);
box(0.3, 0.06, 0.25, 0xefe3c8, 0, 0.04, 0, 0.02, pc);
box(0.5, 0.03, 0.18, 0xefe3c8, 0.05, 0.02, 0.42, 0.01, pc);
  pcTex = canvasTex(256, 200, g => { g.fillStyle = '#fff6e6'; g.fillRect(0, 0, 256, 200); const em = ['🍟', '🥤', '🥛', '🍞', '🍜', '🍫']; em.forEach((e, i) => { g.fillStyle = ['#f7d774', '#9fd8c2', '#ffb3a1', '#cfe3ff', '#f7d774', '#9fd8c2'][i]; g.beginPath(); g.roundRect(14 + (i % 3) * 80, 40 + Math.floor(i / 3) * 76, 68, 66, 10); g.fill(); g.font = '40px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 48 + (i % 3) * 80, 75 + Math.floor(i / 3) * 76); }); g.fillStyle = '#f28c6b'; g.fillRect(0, 0, 256, 26); });
  pcScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.36), new THREE.MeshBasicMaterial({ map: pcTex }));
 pcScreen.position.set(-7.5, 1.15, -8.71);
 scene.add(pcScreen);
  pcHit = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 0.7), hiddenMat);
 pcHit.position.set(-7.5, 1.15, -9.0);
 pcHit.userData = { kind: 'pc' };
 scene.add(pcHit);
 pickables.push(pcHit);
 pcLight.position.set(-7.5, 1.6, -8.4);
 scene.add(pcLight);
cyl(0.12, 0.12, 0.13, 0xffffff, -6.95, 0.885, -8.75, scene, 10);
 // mug
for (const [x, z, h] of [[7.8, -9, 3], [7.0, -9, 2], [8.3, -8.2, 2]]) for (let i = 0; i < h; i++) box(0.6, 0.42, 0.5, 0xc9935a, x, 0.21 + i * 0.43, z, 0.03);
addCol(6.6, -9.5, 8.9, -7.9);
  boxGeo = RB(0.55, 0.4, 0.45, 0.03); tapeGeo = new THREE.BoxGeometry(0.12, 0.405, 0.455);
 for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) SPOTS.push(V(-4 + i * 0.75, -8.9 + j * 0.65));
addCol(-4.4, -9.4, 0.1, -8.3);
 // keep drop zone tidy? no — remove
colliders.pop();
// initial stock
(function initStock() {
  const plan = ['chips', 'cola', 'water', 'bread', 'noodle', 'choco'];
  let i = 0;
  for (const s of slots) {
    if (s === gumSlot) continue;
    if (s.accept === shelfAccept && s.x < 2.5 && s.y < 1.0) { const t = plan[i++ % plan.length]; s.type = t; drawTag(s); const n = Math.floor(rnd(3, 6)); for (let k = 0; k < n; k++) addToSlot(s, t, false); }
  }
  const fr = slots.filter(s => s.accept !== shelfAccept && s !== gumSlot);
  ['milk', 'milk', 'coffee'].forEach((t, k) => { for (let j = 0; j < 4; j++) addToSlot(fr[k], t, false); });
  for (let k = 0; k < 5; k++) addToSlot(gumSlot, 'gum', false);
})();
v4Init();
}

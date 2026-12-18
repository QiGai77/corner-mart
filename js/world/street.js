import { fromCents, toCents } from '../money.js';
// world/street.js — v5 street: buildings, cars, pigeons, dog, peds, pranks, tools, cart riding, rival boss
import * as THREE from 'three';
import { SFX, tone } from '../audio.js';
import { openingSpill } from '../opening.js';
import { payFor } from '../checkout.js';
import { LOOK, applyView } from '../controls.js';
import { TT } from '../copy.js';
import { TYPES, customers, faceTex, finishCustomer, queue, removeBelt, removeCustomer, say, setMood, spawnCustomer, tmpV } from '../customers.js';
import { parts } from '../fx.js';
import { NEWT, collapsePyr, pyr } from '../goods.js';
import { ACH, _d, _e, ach, bodies, knock, knockShelf, makeBody, removeBody, unpick } from '../physics.js';
import { blocked, keys, nearCounter, player } from '../player.js';
import { P } from '../products.js';
import { RV, drawRivalSign, lastShare, rivalShelves } from '../rival.js';
import { G, S } from '../state.js';
import { banner, shake, toast } from '../ui/hud.js';
import { ICON, ICO_O, starSvg } from '../ui/icons.js';
import { renderPC } from '../ui/pc.js';
import { $, V, clamp, fmt, pick, r1, rnd } from '../util.js';
import { scanVM } from '../viewmodel.js';
import { C, M, RB, addCol, box, camera, canvasTex, colliders, cyl, grad, hiddenMat, outline, pickables, plane, scene, setCctvRect } from './scene.js';
import { front, makeSlot, shelfAccept, signTex, slots, windowMat } from './store.js';

// ===================== v5 STREET & PRANKS =====================
export const cars = [], pigeons = [], streetLamps = [];
export let dog = null, camCCTV = null, hydrant = null, rivalSignTex = null;
export let RIVAL_DOOR, MY_DOOR;
export const isOut = () => player.pos.z > 6.6;
export let TOOLS;
// ---------- generic props ----------
export function makeProp(build, name, pos, o) {
  const g = new THREE.Group(); build(g); g.position.copy(pos); scene.add(g);
  const b = makeBody(g, 'prop', Object.assign({ r: 0.15, bounce: 0.3 }, o)); b.name = name; b.rest = true;
  g.userData.kind = 'loose'; g.userData.name = name; pickables.push(g); return b;
}
export const P_CONE = g => { const c = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 14), M(0xff7a2f)); c.position.y = 0.03; g.add(c); const w = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.06, 14), M(0xffffff)); w.position.y = 0.02; g.add(w); const bs = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.34), M(0xff7a2f)); bs.position.y = -0.17; g.add(bs); };
export const P_CAN = g => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.23, 0.7, 16), M(0x4e8a5f)); g.add(c); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 16), M(0x3b6b4a)); l.position.y = 0.36; g.add(l); };
export const P_CART = g => {
  const fr = M(0xc9ced3), red = M(0xe5533d);
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(new THREE.BoxGeometry(0.6, 0.04, 0.9), fr, 0, -0.05, 0);
  add(new THREE.BoxGeometry(0.04, 0.4, 0.9), fr, -0.3, 0.15, 0); add(new THREE.BoxGeometry(0.04, 0.4, 0.9), fr, 0.3, 0.15, 0);
  add(new THREE.BoxGeometry(0.6, 0.4, 0.04), fr, 0, 0.15, 0.45); add(new THREE.BoxGeometry(0.6, 0.4, 0.04), fr, 0, 0.15, -0.45);
  add(new THREE.BoxGeometry(0.66, 0.06, 0.06), red, 0, 0.42, -0.55);
  for (const [x, z] of [[-0.25, 0.38], [0.25, 0.38], [-0.25, -0.38], [0.25, -0.38]]) add(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), M(0x333333), x, -0.38, z).rotation.z = Math.PI / 2;
  for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(0.015, 0.36, 0.86), fr, i * 0.1, 0.15, 0);
};
export const TOOL_MESH = {
  banana: g => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 10, Math.PI), M(0xf2c14e)); m.rotation.x = Math.PI / 2; g.add(m); },
  flyer: g => { g.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.28), M(0xfff6e6))); const t = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.042, 0.08), M(0xe5533d)); t.position.z = -0.07; g.add(t); },
  mega: g => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.11, 0.3, 14, 1, true), new THREE.MeshToonMaterial({ color: 0xe5533d, gradientMap: grad, side: THREE.DoubleSide })); c.rotation.x = Math.PI / 2; g.add(c); const h = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.05), M(0xf2c14e)); h.position.set(0, -0.08, 0.05); g.add(h); },
  gun: g => { g.add(new THREE.Mesh(RB(0.08, 0.08, 0.26, 0.02), M(0x8fd3b6))); const t = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), M(0xf2c14e)); t.position.set(0, 0.08, 0.03); g.add(t); const h = new THREE.Mesh(RB(0.06, 0.12, 0.06, 0.02), M(0x8fd3b6)); h.position.set(0, -0.08, 0.07); g.add(h); },
  tube: g => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 1.5, 12), M(0xff8a7a)); g.add(b); const base = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.12, 14), M(0x3b2a20)); base.position.y = -0.75; g.add(base);
    g.userData.arms = []; for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.12, 0.35, 0); const am = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 8), M(0xff8a7a)); am.position.y = 0.3; a.add(am); g.add(a); g.userData.arms.push(a); }
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.18), new THREE.MeshBasicMaterial({ map: faceTex('happy'), transparent: true })); f.position.set(0, 0.55, 0.14); g.add(f); },
  fakesign: g => { const bd = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.48, 0.04), M(0xf2c14e)); bd.position.y = 0.25; g.add(bd);
    const tx = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.42), new THREE.MeshBasicMaterial({ map: canvasTex(256, 154, c => { c.fillStyle = '#F2C14E'; c.fillRect(0, 0, 256, 154); c.fillStyle = '#E5533D'; c.font = '900 64px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('全场1折', 128, 60); c.fillStyle = '#3B2A20'; c.font = '900 28px sans-serif'; c.fillText('→ 街角超市', 128, 122); }) }));
    tx.position.set(0, 0.25, 0.025); g.add(tx); const t2 = tx.clone(); t2.rotation.y = Math.PI; t2.position.z = -0.025; g.add(t2);
    const pl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.05), M(0xc99a62)); pl.position.y = -0.3; g.add(pl); },
};
export const TOOL_O = { banana: { r: 0.08 }, flyer: { r: 0.1 }, mega: { r: 0.14 }, gun: { r: 0.13 }, tube: { r: 0.3, heavy: 0.6, bounce: 0.15 }, fakesign: { r: 0.3, heavy: 0.7, bounce: 0.15 } };
export function spawnTool(id, pos) { const t = TOOLS.find(x => x.id === id); const b = makeProp(TOOL_MESH[id], t.n.replace(/ ×\d+/, ''), pos, Object.assign({}, TOOL_O[id])); b.tool = id; if (id === 'flyer') b.uses = 10; b.rest = false; return b; }
export function buyTool(id) {
  const t = TOOLS.find(x => x.id === id); if (G.money < t.cost) { toast('钱不够了'); SFX.bad(); return; }
  G.money = fromCents(toCents(G.money - t.cost)); S.cost += t.cost; SFX.good();
  const n = id === 'banana' ? 3 : 1; for (let i = 0; i < n; i++) spawnTool(id, new THREE.Vector3(-7.0 + rnd(-0.2, 0.2), 1.4 + i * 0.2, -8.55));
  toast(t.n.replace(/ ×\d+/, '') + '放在电脑桌上了', 'good'); renderPC();
}
// ---------- world ----------
export function streetMesh(w, d, col, x, z, y = 0.005) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M(col)); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; }
export function building(x1, x2, z1, z2, h, col, roof) {
  const b = box(x2 - x1, h, z2 - z1, col, (x1 + x2) / 2, h / 2, (z1 + z2) / 2, 0, scene, false); b.castShadow = false;
  box(x2 - x1 + 0.2, 0.3, z2 - z1 + 0.2, roof || 0x8a6a52, (x1 + x2) / 2, h + 0.15, (z1 + z2) / 2, 0, scene, false);
  addCol(x1, z1, x2, z2); colliders[colliders.length - 1].h = h;
  const front = z2 < 10 ? z2 + 0.01 : z1 - 0.01, fz = z2 < 10 ? 0 : Math.PI;
  const wt = canvasTex(128, 128, g => { g.fillStyle = '#cfe9ff'; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(8, 8, 40, 112); g.strokeStyle = '#3B2A20'; g.lineWidth = 10; g.strokeRect(0, 0, 128, 128); g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 128); g.stroke(); });
  for (let wx = x1 + 1.2; wx < x2 - 0.8; wx += 2.2) for (let wy = 1.8; wy < h - 0.6; wy += 2.4) plane(1.1, 1.1, wt, wx, wy, front, fz);
}
export function buildStreet() {
  // disable the "player can't leave" door blocker
  for (let i = colliders.length - 1; i >= 0; i--) if (colliders[i].playerOnly && colliders[i].x1 < 1 && colliders[i].z1 > 6) colliders.splice(i, 1);
  windowMat.side = THREE.DoubleSide;
  box(18.4, 0.25, 16.4, 0xd8c3a5, 0, 3.55, -1.5, 0, scene, false);
  box(18.4, 0.14, 1.1, C.CORAL, 0, 3.0, 7.05, 0.03, scene, false);
  for (let x = -8.6; x < 9; x += 1.2) box(0.6, 0.15, 1.12, C.CREAM, x, 3.0, 7.06, 0.02, scene, false);
  plane(2.6, 0.65, signTex, 1.5, 3.4, 6.85, 0);
  streetMesh(52, 3.6, 0xd9cdb8, 0, 8.4); streetMesh(52, 6, 0x5b5e66, 0, 13); streetMesh(52, 3, 0xd9cdb8, 0, 17.5);
  streetMesh(52, 0.25, 0xbcae96, 0, 10.1, 0.02); streetMesh(52, 0.25, 0xbcae96, 0, 15.9, 0.02);
  for (let x = -25; x < 26; x += 3) streetMesh(1.6, 0.14, 0xf2e6c8, x, 13, 0.012);
  for (let i = 0; i < 6; i++) streetMesh(2.6, 0.45, 0xf8f4ea, 1.5, 10.6 + i * 0.95, 0.014);
  building(-26, -9.3, -10, 6.6, 7, 0xf3c9a4); building(9.3, 26, -10, 6.6, 8, 0xb9d7c4, 0x6a8f7a);
  building(-26, -6.4, 19, 28, 9, 0xc9b8e8, 0x7a6a9a); building(8.4, 26, 19, 28, 7, 0xf7d9a0, 0xb08a52);
  // rival store 7-Twelve
  const RC = 0xe8f1ea;
  box(6.2, 3.4, 0.3, RC, -3.0, 1.7, 19.0, 0, scene, false); addCol(-6.1, 18.85, 0.1, 19.15);
  box(6.1, 3.4, 0.3, RC, 5.25, 1.7, 19.0, 0, scene, false); addCol(2.2, 18.85, 8.3, 19.15);
  box(2.2, 0.8, 0.3, RC, 1.1, 3.0, 19.0, 0, scene, false);
  box(0.3, 3.4, 8, RC, -6.1, 1.7, 23, 0, scene, false); addCol(-6.25, 19, -5.95, 27);
  box(0.3, 3.4, 8, RC, 8.3, 1.7, 23, 0, scene, false); addCol(8.15, 19, 8.45, 27);
  box(14.6, 3.4, 0.3, RC, 1.1, 1.7, 27, 0, scene, false); addCol(-6.2, 26.85, 8.4, 27.15);
  box(14.6, 0.25, 8.2, 0x2e7d4f, 1.1, 3.5, 23, 0, scene, false);
  for (const [z, c] of [[18.82, 0x2e7d4f], [18.72, 0xff8a3d]]) box(14.6, 0.3, 0.05, c, 1.1, z === 18.82 ? 2.5 : 2.2, z, 0, scene, false);
  streetMesh(14, 8, 0xeef3ef, 1.1, 23, 0.006);
  rivalSignTex = canvasTex(512, 128); plane(3.2, 0.8, rivalSignTex, 1.1, 3.0, 18.82, Math.PI);
  box(1.0, 1.0, 2.4, 0x2e7d4f, 5.4, 0.5, 21.6, 0.04); addCol(4.85, 20.35, 5.95, 22.85); colliders[colliders.length - 1].h = 1.0;
  // v0.9: three shelf units like yours; what sits on them mirrors his real stock (see rivalShelves)
  for (const sx of [-4.2, -1.6, 3.4]) {
    box(0.9, 0.14, 4, C.WOOD, sx, 0.07, 23.5, 0.03); box(0.06, 1.75, 4, 0xeadcc5, sx, 0.95, 23.5, 0.02);
    for (const y of [0.32, 0.82, 1.32]) box(0.92, 0.05, 4, 0xfffaf1, sx, y, 23.5, 0.02);
    box(0.98, 0.09, 4.06, 0x2e7d4f, sx, 1.84, 23.5, 0.03);
    addCol(sx - 0.5, 21.4, sx + 0.5, 25.6); Object.assign(colliders[colliders.length - 1], { shelf: sx, h: 1.9 });
    for (const side of [-1, 1]) for (const y of [0.345, 0.845]) for (let k = 0; k < 3; k++) {
      const s = makeSlot({ x: sx + side * 0.25, y, z: 21.6 + k * 1.3, dir: new THREE.Vector3(0, 0, 1), normal: new THREE.Vector3(side, 0, 0), accept: shelfAccept, cap: 4, stand: V(sx + side * 0.95, 22 + k * 1.3) });
      s.rival = true;
    }
  }
  drawRivalSign();
  // street furniture
  box(2.6, 0.08, 1.0, 0x5aa7e8, -11, 2.4, 9.1, 0.03, scene, false); for (const x of [-12.2, -9.8]) box(0.08, 2.4, 0.08, 0x3b2a20, x, 1.2, 9.5, 0, scene, false);
  box(2.2, 0.1, 0.4, C.WOOD, -11, 0.45, 9.3, 0.03); plane(0.9, 0.45, canvasTex(128, 64, g => { g.fillStyle = '#5AA7E8'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#fff'; g.font = '900 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('公交站', 64, 34); }), -11, 2.1, 9.55, 0);
  addCol(-12.3, 9.0, -9.7, 9.6); colliders[colliders.length - 1].h = 2.4;
  for (const x of [-18, -6, 6, 18]) { cyl(0.05, 0.06, 3.6, 0x3b2a20, x, 1.8, 9.9, scene, 8); const bl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff1c8 })); bl.position.set(x, 3.65, 9.9); scene.add(bl); streetLamps.push(bl); }
  for (const x of [13, 15.5, 19, 22]) { cyl(0.32, 0.36, 0.5, C.WOOD, x, 0.25, 9.6); const t = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), M(0x6cbf7a)); t.position.set(x, 1.6, 9.6); scene.add(t); cyl(0.07, 0.09, 1.0, 0x6b4a2a, x, 0.9, 9.6, scene, 6); addCol(x - 0.35, 9.25, x + 0.35, 9.95); colliders[colliders.length - 1].h = 0.5; }
  box(1.6, 0.08, 0.5, C.WOOD, 17.2, 0.45, 7.3, 0.03); box(1.6, 0.4, 0.08, C.WOOD, 17.2, 0.7, 7.08, 0.03);
  // hydrant
  const hy = new THREE.Group(); hy.position.set(4.6, 0, 9.55); scene.add(hy);
  const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.6, 12), M(0xe5533d)); hb.position.y = 0.3; hy.add(hb);
  const ht = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), M(0xe5533d)); ht.position.y = 0.6; hy.add(ht);
  const hn = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 8), M(0xf2c14e)); hn.rotation.z = Math.PI / 2; hn.position.y = 0.4; hy.add(hn);
  const hh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.5), hiddenMat); hh.position.y = 0.45; hh.userData = { kind: 'hydrant' }; hy.add(hh); pickables.push(hh);
  addCol(4.4, 9.35, 4.8, 9.75); colliders[colliders.length - 1].h = 0.7; hydrant = { g: hy, t: 0 };
  // props
  for (const [x, z] of [[-4, 10.3], [-2, 10.3], [6.5, 10.3], [8.5, 10.3], [-7, 15.7], [11, 15.7]]) makeProp(P_CONE, '路锥', new THREE.Vector3(x, 0.21, z), { r: 0.17, bounce: 0.35 });
  for (const [x, z] of [[-7.5, 7.2], [10.5, 7.2], [-3, 17.8]]) makeProp(P_CAN, '路边垃圾桶', new THREE.Vector3(x, 0.35, z), { r: 0.3, heavy: 0.6, bounce: 0.2 });
  for (const [x, z] of [[4.6, 7.6], [3.6, 5.3]]) { const b = makeProp(P_CART, '购物车', new THREE.Vector3(x, 0.45, z), { r: 0.45, heavy: 0.5, bounce: 0.25 }); b.cart = true; }
  // cars
  const CARC = [0xe5533d, 0x5aa7e8, 0xf2c14e, 0x8fd3b6, 0xb9a2e8];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group(), col = CARC[i % 5]; scene.add(g);
    const bd = new THREE.Mesh(RB(2.1, 0.6, 1.05, 0.15), M(col)); bd.position.y = 0.55; g.add(outline(bd, 1.03));
    const cab = new THREE.Mesh(RB(1.1, 0.5, 0.95, 0.15), M(0xdff5ff)); cab.position.set(-0.1, 1.05, 0); g.add(cab);
    for (const [x, z] of [[-0.7, 0.5], [0.7, 0.5], [-0.7, -0.5], [0.7, -0.5]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 12), M(0x2a2a2a)); w.rotation.x = Math.PI / 2; w.position.set(x, 0.22, z); g.add(w); }
    const dir = i % 2 ? -1 : 1, lane = dir > 0 ? 11.6 : 14.4; g.position.set(-26 + i * 11, 0, lane); g.rotation.y = dir > 0 ? 0 : Math.PI;
    cars.push({ g, dir, lane, v: 6, vmax: rnd(5.5, 8), honkT: 0 });
  }
  // pigeons
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group(); const bd = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), M(0x9aa2b0)); bd.scale.set(1, 0.8, 1.4); g.add(bd);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M(0x6f7d9a)); hd.position.set(0, 0.07, 0.1); g.add(hd);
    const home = V(rnd(14, 20), rnd(7.1, 8.8)); g.position.set(home.x, 0.08, home.z); g.rotation.y = rnd(0, 6.28); scene.add(g);
    pigeons.push({ g, home, fly: 0, v: new THREE.Vector3(), back: 0 });
  }
  // dog
  const dg = new THREE.Group(); const dm = M(0xc98a4a);
  const db = new THREE.Mesh(RB(0.3, 0.26, 0.6, 0.1), dm); db.position.y = 0.38; dg.add(outline(db, 1.05));
  const dh = new THREE.Mesh(RB(0.26, 0.24, 0.26, 0.08), dm); dh.position.set(0, 0.6, 0.36); dg.add(dh);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.05), M(0x6b4a2a)); e.position.set(s * 0.1, 0.74, 0.32); dg.add(e); }
  const legs = []; for (const [x, z] of [[-0.1, 0.2], [0.1, 0.2], [-0.1, -0.2], [0.1, -0.2]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.26, 0.07), dm); l.position.set(x, 0.13, z); dg.add(l); legs.push(l); }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.2), dm); tail.position.set(0, 0.5, -0.36); tail.rotation.x = -0.6; dg.add(tail);
  dg.position.set(18, 0, 8); scene.add(dg); dog = { g: dg, legs, tail, state: 'wander', tgt: V(18, 8), carry: null, t: 0, away: 0 };
  // CCTV camera
  camCCTV = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 40); camCCTV.position.set(8.2, 3.1, 6.0); camCCTV.lookAt(-4, 0.6, 1.5);
}
// ---------- people on the street ----------
export function streetStart() { return pick([V(-16, 8.3), V(16, 8.3), V(-11, 8.7)]); }
export function spawnPed() {
  G.silent = 1; const c = spawnCustomer(pick(['office', 'student', 'auntie', 'kid', 'office', 'student'])); G.silent = 0;
  const far = Math.random() < 0.35, z = far ? rnd(17.0, 17.9) : rnd(7.7, 9.1), from = pick([-24, 24]);
  c.ped = true; c.state = 'ped'; c.wants = []; c.g.position.set(from, 0, z); c.path = [V(-from, z)]; c.speed *= 0.85; c.lureChk = false;
  return c;
}
export function lure(c, lied) {
  if (!c.ped || c.phys) return; c.ped = false; c.state = 'enter'; c.lied = !!lied; c.wants = [];
  const n = Math.floor(rnd(c.d.cnt[0], c.d.cnt[1] + 1)); for (let i = 0; i < Math.max(1, n); i++) c.wants.push(pick(c.d.wants));
  c.wants = c.wants.filter(t => !NEWT.includes(t) || slots.some(s => s.type === t && !s.rival)); if (!c.wants.length) c.wants.push('water');
  c.path = [V(c.g.position.x, c.g.position.z > 12 ? 16.4 : 8.0), V(1.5, c.g.position.z > 12 ? 16.4 : 8.0), V(1.5, 8.0), V(1.5, 4.5)];
  setMood(c, 'happy'); say(c, lied ? '🤑' : '😃', 1.8); S.lured = (S.lured || 0) + 1; S.cust = (S.cust || 0) + 1;
}
export function addWanted(n) {
  const before = Math.floor(G.wanted); G.wanted = Math.min(5, G.wanted + n);
  if (Math.floor(G.wanted) > before) { toast('大妈通缉 ' + Math.floor(G.wanted) + ' 星：街坊大妈要来找你算账了', 'warn'); SFX.alarm(); }
  if (G.wanted >= 5) ach('wanted');
}
export function spawnChaser() {
  G.silent = 1; const c = spawnCustomer('auntie'); G.silent = 0;
  c.npc = true; c.chaser = true; c.state = 'chase'; c.speed = 2.7; c.wants = []; c.giveUp = 0;
  const x = player.pos.x > 0 ? -22 : 22; c.g.position.set(x, 0, 8.4); setMood(c, 'angry'); say(c, '😤', 3); return c;
}
export function makePoster() {
  if (G.poster) return;
  const tex = canvasTex(256, 256, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#E5533D'; g.lineWidth = 14; g.strokeRect(7, 7, 242, 242); g.fillStyle = '#E5533D'; g.font = '900 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('差评!', 128, 90); g.fillStyle = '#3B2A20'; g.font = '900 30px sans-serif'; g.fillText('这家店', 128, 160); g.fillText('不新鲜', 128, 200); });
  const a = plane(0.8, 0.8, tex, 4, 1.8, 6.72, 0), b = plane(0.8, 0.8, tex, 4, 1.8, 6.36, Math.PI);
  a.userData = { kind: 'poster' }; b.userData = { kind: 'poster' }; pickables.push(a, b); G.poster = [a, b];
}
export function rivalPath(toHome, c) {
  const p = toHome ? [] : [V(6.6, 20.2), V(1, 20.2), V(1, 18.2), V(1.5, 13), V(1.5, 7.6)];
  if (toHome) { if (c.g.position.z < 6.4) p.push(V(1.5, 5.2)); p.push(V(1.5, 7.6), V(1.5, 13), V(1, 18.2), V(1, 20.2), V(6.6, 20.2), V(6.6, 21.6)); }
  return p;
}
export function spawnRival() {
  TYPES.rival = TYPES.rival || { n: '对面老板', sw: [0x2e7d4f], speed: 1.6, pat: 999, wants: ['water'], cnt: [0, 0], cash: 0.5 };
  G.silent = 1; const c = spawnCustomer('rival'); G.silent = 0;
  c.npc = true; c.rival = true; c.state = 'rhome'; c.wants = []; c.g.position.set(6.6, 0, 21.6); c.faceA = -Math.PI / 2; c.path = [];
  box(0.5, 0.5, 0.05, 0xff8a3d, 0, 0.85, 0.36, 0.02, c.g, false);
  G.rival = c; G.rivalT = rnd(50, 80); return c;
}
export function sendRivalHome(c) {
  c.state = 'rback'; c.path = rivalPath(true, c);
}

export function doPrank(c) {
  if (c.prank === 'opening' && G.opening?.phase === 'approach' && pyr?.items.length) {
    collapsePyr(new THREE.Vector3(1, 0, 1), true); openingSpill();
    say(c, '😏', 2.5); sendRivalHome(c); return;
  }
  if (c.prank === 'pyr' && pyr && pyr.items.length) { collapsePyr(new THREE.Vector3(1, 0, 1)); banner('对面老板推倒了你的堆头！', '去他店里报复回来'); }
  else if (c.prank === 'poster' && !G.poster) {
    makePoster();
    banner('对面老板在你窗上贴了差评', TT('按 E 撕掉，不然客人变少', '对准海报点「抓/用」撕掉'));
  } else { G.rep -= 0.08; banner('对面老板在门口大喊“这家不新鲜”', '口碑 -0.08'); }
  say(c, '😏', 2.5); setMood(c, 'sneaky'); c.state = 'rback'; c.path = rivalPath(true, c); SFX.bad();
}
export function fakeSignActive() { return bodies.some(b => b.tool === 'fakesign' && b.rest && Math.hypot(b.obj.position.x - RIVAL_DOOR.x, b.obj.position.z - RIVAL_DOOR.z) < 4); }
export function tubeActive() { return bodies.some(b => b.tool === 'tube' && b.rest && Math.hypot(b.obj.position.x - MY_DOOR.x, b.obj.position.z - MY_DOOR.z) < 4.5); }
// ---------- tools ----------
export function useMega() {
  if (G.megaT > 0) { toast('嗓子哑了，' + Math.ceil(G.megaT) + ' 秒后再喊'); return; }
  G.megaT = 20; banner('全场半价！', '（其实没有）'); SFX.horn(); setTimeout(SFX.horn, 300);
  let n = 0; for (const c of customers.slice()) { if (c.ped && !c.phys && c.g.position.distanceTo(player.pos) < 18 && Math.random() < 0.7) { lure(c, true); n++; } else if (!c.ped && !c.npc && !c.phys) say(c, '😲', 1.5); }
  if (n >= 4) ach('mega'); if (n) toast(n + ' 个路人冲向你的店', 'good');
}
export function useGun() {
  if (G.gunT > 0) return; G.gunT = 0.25; camera.getWorldDirection(_d);
  for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x7fc8ff })); s.scale.setScalar(0.06); s.position.copy(camera.position).addScaledVector(_d, 0.6); s.position.y -= 0.15; scene.add(s); parts.push({ s, v: _d.clone().multiplyScalar(rnd(9, 12)).add(new THREE.Vector3(rnd(-0.5, 0.5), rnd(0.5, 1.5), rnd(-0.5, 0.5))), life: 0.6 }); }
  tone(1400, 0.08, 'triangle', 0.04, 0, 600);
  let best = null, bd = 0.93;
  for (const c of customers) { if (c.phys) continue; tmpV.copy(c.g.position).setY(1.2).sub(camera.position); const dist = tmpV.length(); if (dist > 7) continue; const dt2 = tmpV.normalize().dot(_d); if (dt2 > bd) { bd = dt2; best = c; } }
  if (!best) return;
  say(best, '💦', 1.2);
  if (best.chaser) { best.wet = (best.wet || 0) + 1; if (best.wet >= 3) { best.wet = 0; knock(best, _d.clone().setY(0).multiplyScalar(3), 0, true); toast('大妈被滋滑倒了'); } }
  else { if (!best.npc && !best.ped) G.rep -= 0.01; if (isOut()) addWanted(0.08); }
}
// ---------- per-frame ----------
export function updateStreet(dt) {
  const t = performance.now() / 1000;
  // cars
  for (const car of cars) {
    const p = car.g.position; let brake = false;
    const ahead = (x, z, len) => { const dx = (x - p.x) * car.dir; return dx > 0 && dx < len && Math.abs(z - car.lane) < 1.3; };
    if (ahead(player.pos.x, player.pos.z, 5)) brake = true;
    if (!brake) for (const c of customers) { if (c.phys) continue; const cp = c.g.position; if (Math.abs(cp.x - 1.5) < 1.6 && ahead(cp.x, cp.z, 5)) { brake = true; break; } }
    car.v = brake ? Math.max(0, car.v - 20 * dt) : Math.min(car.vmax, car.v + 3 * dt);
    if (brake) { car.honkT -= dt; if (car.honkT <= 0) { car.honkT = 1.6; tone(330, 0.25, 'square', 0.05); tone(392, 0.25, 'square', 0.05, 0.05); } }
    p.x += car.v * car.dir * dt; if (p.x > 30) p.x = -30; if (p.x < -30) p.x = 30;
    if (car.v < 2) continue;
    for (const c of customers.slice()) { if (c.phys) continue; const cp = c.g.position; if (ahead(cp.x, cp.z, 1.3)) { knock(c, new THREE.Vector3(car.dir * 8, 0, (cp.z - car.lane) * 3 + rnd(-1, 1)), ++G.throwId); say(c, '😵', 2); tone(330, 0.3, 'square', 0.06); ach('car'); toast(c.d.n + '被车弹飞了（没事，是卡通）'); } }
    for (const b of bodies) { if (b.held || b === G.ride) continue; const bp = b.obj.position; if (bp.y < 1.3 && ahead(bp.x, bp.z, 1.2)) { b.rest = false; b.thrown = true; b.vel.set(car.dir * 9, 5, rnd(-2, 2)); b.spin.set(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)); if (pickables.includes(b.obj) && b.kind !== 'prop') unpick(b.obj); } }
  }
  // peds
  const peds = customers.filter(c => c.ped); G.pedT = (G.pedT || 0) - dt;
  if (peds.length < 9 && G.pedT <= 0) { G.pedT = rnd(1.5, 3.5); spawnPed(); }
  const tube = tubeActive(), fake = fakeSignActive();
  for (const c of peds) {
    if (c.phys || c.state !== 'ped') continue; const p = c.g.position;
    if (!c.lureChk && p.z < 10 && Math.abs(p.x - 1.5) < 0.8) { c.lureChk = true; if (G.open && Math.random() < 0.07 * (G.rep / 3) * (tube ? 2.2 : 1) * (G.poster ? 0.5 : 1)) lure(c); }
    if (!c.lureChk && p.z > 16 && Math.abs(p.x - 1) < 0.8) { c.lureChk = true; if (G.open && fake && Math.random() < 0.35) { lure(c); toast('假打折牌骗来一个对面的客人', 'good'); } }
    for (const b of bodies) if (b.tool === 'banana' && b.rest && !c.slipT && (b.obj.position.x - p.x) ** 2 + (b.obj.position.z - p.z) ** 2 < 0.16) { c.slipT = 4; knock(c, new THREE.Vector3(Math.sin(c.g.rotation.y), 0, Math.cos(c.g.rotation.y)).multiplyScalar(3), 0, true); ach('banana'); break; }
  }
  for (const c of customers) if (!c.ped && !c.phys && c.path.length && !(c.slipT > 0)) { const p = c.g.position; for (const b of bodies) if (b.tool === 'banana' && b.rest && (b.obj.position.x - p.x) ** 2 + (b.obj.position.z - p.z) ** 2 < 0.16) { c.slipT = 4; knock(c, new THREE.Vector3(Math.sin(c.g.rotation.y), 0, Math.cos(c.g.rotation.y)).multiplyScalar(3), 0, true); toast(c.d.n + '踩到香蕉皮了'); ach('banana'); if (isOut()) addWanted(0.3); break; } }
  // wanted & chasers
  G.wanted = Math.max(0, G.wanted - dt / (isOut() ? 30 : 12));
  const chasers = customers.filter(c => c.chaser), want = G.wanted >= 2 ? Math.floor(G.wanted) : 0;
  if (chasers.length < want && isOut()) spawnChaser();
  G.hitT = (G.hitT || 0) - dt;
  for (const c of chasers) {
    if (c.phys) continue; if (c.frozen > 0) { c.frozen -= dt; c.path = []; continue; } c.retT = (c.retT || 0) - dt;
    if (c.retT <= 0) { c.retT = 0.4; if (isOut()) { c.giveUp = 0; c.path = [V(player.pos.x, player.pos.z)]; } else c.path = [V(1.5, 7.6)]; }
    if (!isOut()) { c.giveUp += dt; if (c.giveUp > 9 || G.wanted < 1) { c.chaser = false; c.state = 'leave'; c.walkOff = 1; c.path = [V(pick([-24, 24]), 8.4)]; setMood(c, 'neutral'); } }
    const d = c.g.position.distanceTo(player.pos);
    if (d < 0.85 && G.hitT <= 0) { G.hitT = 1.4; G.rep -= 0.03; shake(); say(c, '😤', 1.2); tone(160, 0.15, 'sawtooth', 0.1); toast(pick(['大妈：你这个黑心老板！', '大妈：扔人还有理了？', '大妈：我要投诉你！'])); const push = player.pos.clone().sub(c.g.position).setY(0).normalize().multiplyScalar(0.7); if (!blocked(player.pos.x + push.x, player.pos.z + push.z)) player.pos.add(push); }
  }
  // rival AI
  const R = G.rival;
  if (RV.bossOut > 0) RV.bossOut -= dt;
  G.rvT = (G.rvT || 0) - dt; if (RV.dirty && G.rvT <= 0) { G.rvT = 1.2; rivalShelves(); }
  if (!RV.dead && R && customers.includes(R) && !R.phys && R.state === 'rhome' && G.open && !G.closedForDay) {
    G.rivalT -= dt;
    if (G.rivalT <= 0) {
      R.prank = pyr && pyr.items.length >= 3 && Math.random() < 0.6 ? 'pyr' : G.poster ? 'yell' : 'poster';
      R.state = 'rgo'; R.path = rivalPath(false, R).concat(R.prank === 'pyr' ? [V(1.5, 5.2), V(6.5, 3.55)] : R.prank === 'poster' ? [V(4, 7.3)] : [V(1.5, 6.9)]);
      toast('对面老板朝你店里走过来了……', 'warn'); setMood(R, 'sneaky');
    }
  }
  // hydrant spray
  if (hydrant.t > 0) {
    hydrant.t -= dt;
    for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x9fdcff, transparent: true })); s.scale.setScalar(rnd(0.08, 0.16)); s.position.set(4.6, 0.6, 9.55); scene.add(s); parts.push({ s, v: new THREE.Vector3(rnd(-1, 1), rnd(7, 10), rnd(-1, 1)), life: 1.4 }); }
    for (const c of customers.slice()) { if (c.phys) continue; const p = c.g.position; if ((p.x - 4.6) ** 2 + (p.z - 9.55) ** 2 < 2.4) { knock(c, new THREE.Vector3(rnd(-1.5, 1.5), 0, rnd(-1.5, 1.5)), hydrant.id); c.phys.vel.y = 11; say(c, '😱', 2); ach('hydrant'); } }
    for (const b of bodies) { if (b.held) continue; const p = b.obj.position; if ((p.x - 4.6) ** 2 + (p.z - 9.55) ** 2 < 1.6 && p.y < 2) { b.rest = false; b.vel.set(rnd(-1, 1), 10, rnd(-1, 1)); } }
    if (hydrant.t <= 0) toast('消防栓不喷了');
  }
  // pigeons
  for (const pg of pigeons) {
    const p = pg.g.position;
    if (!pg.fly) {
      p.y = 0.08 + Math.abs(Math.sin(t * 6 + pg.home.x)) * 0.02; pg.g.rotation.x = Math.sin(t * 4 + pg.home.z) * 0.2;
      let scare = Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 2.6;
      if (!scare) for (const b of bodies) if (!b.rest && !b.held && Math.hypot(b.obj.position.x - p.x, b.obj.position.z - p.z) < 2) { scare = true; break; }
      if (!scare && dog && Math.hypot(dog.g.position.x - p.x, dog.g.position.z - p.z) < 1.5) scare = true;
      if (scare) { for (const q of pigeons) if (!q.fly && Math.hypot(q.g.position.x - p.x, q.g.position.z - p.z) < 4) { q.fly = 1; q.v.set(rnd(-3, 3), rnd(4, 6), rnd(-3, 3)); q.back = rnd(14, 22); } tone(1800, 0.25, 'triangle', 0.03, 0, 2600); if (!G.ach.pigeon && isOut()) ach('pigeon'); }
    } else {
      pg.v.y += 1.5 * dt; p.addScaledVector(pg.v, dt); pg.g.rotation.z = Math.sin(t * 30) * 0.5; pg.back -= dt;
      if (pg.back <= 0) { pg.fly = 0; p.set(pg.home.x, 0.08, pg.home.z); pg.g.rotation.set(0, rnd(0, 6.28), 0); }
    }
  }
  // dog
  if (dog) {
    const d = dog, p = d.g.position; d.t += dt;
    if (d.away > 0) { d.away -= dt; if (d.away <= 0) { d.g.visible = true; p.set(24, 0, 8); d.state = 'wander'; d.tgt = V(18, 8); } }
    else {
      if (d.state === 'wander') {
        if (p.distanceTo(d.tgt) < 0.3) d.tgt = V(rnd(12, 22), rnd(7, 9.4));
        const items = bodies.filter(b => (b.kind === 'item' || b.tool === 'banana' || b.tool === 'flyer') && b.rest && b.obj.position.z > 6.7 && b.obj.position.distanceTo(p) < 12);
        if (items.length) { d.state = 'fetch'; d.target = items[0]; tone(700, 0.08, 'square', 0.06); tone(700, 0.08, 'square', 0.06, 0.15); }
      }
      if (d.state === 'fetch') { if (!bodies.includes(d.target) || d.target.held) d.state = 'wander'; else { d.tgt = V(d.target.obj.position.x, d.target.obj.position.z); if (p.distanceTo(d.tgt) < 0.45) { const b = d.target, nm = b.name || P[b.type].n; const i = bodies.indexOf(b); bodies.splice(i, 1); unpick(b.obj); d.carry = b.obj; b.obj.position.set(0, 0.62, 0.55); b.obj.quaternion.identity(); d.g.add(b.obj); d.state = 'run'; d.tgt = V(-26, 8.2); toast('小狗叼走了' + nm + '！'); ach('dog'); } } }
      if (d.state === 'run' && p.x < -25) { if (d.carry) { d.g.remove(d.carry); d.carry = null; } d.g.visible = false; d.away = 25; }
      const sp = d.state === 'wander' ? 1.1 : 4.2, dx = d.tgt.x - p.x, dz = d.tgt.z - p.z, dist = Math.hypot(dx, dz);
      if (dist > 0.05) { const st = Math.min(dist, sp * dt); p.x += dx / dist * st; p.z += dz / dist * st; d.g.rotation.y = Math.atan2(dx, dz); }
      const sw = Math.sin(d.t * (sp * 6)) * 0.6; d.legs.forEach((l, i) => l.rotation.x = (i % 2 ? sw : -sw)); d.tail.rotation.y = Math.sin(d.t * 14) * 0.6;
    }
  }
  // tube man wobble & sign upright
  for (const b of bodies) {
    if ((b.tool === 'tube' || b.tool === 'fakesign' || b.tool === 'rsign') && b.rest) { b.obj.quaternion.identity(); b.obj.position.y = b.tool === 'tube' ? 0.81 : 0.6; }
    if (b.tool === 'tube' && b.obj.userData.arms) { b.obj.userData.arms[0].rotation.z = 1.2 + Math.sin(t * 7) * 0.9; b.obj.userData.arms[1].rotation.z = -1.2 - Math.cos(t * 6) * 0.9; b.obj.children[0].rotation.z = b.rest ? Math.sin(t * 3) * 0.15 : 0; }
  }
  // 城管
  G.cgT = (G.cgT || 0) - dt; G.cgChk = (G.cgChk || 0) - dt;
  if (G.cgChk <= 0) { G.cgChk = 2; const junk = bodies.filter(b => (b.kind === 'item' || b.kind === 'box') && b.rest && b.obj.position.z > 6.8); if (junk.length > 14 && G.cgT <= 0) { G.cgT = 90; junk.forEach(removeBody); G.money = fromCents(toCents(G.money - 60)); banner('城管来了！', '街上乱扔东西，罚款 ¥60，全收走了'); SFX.alarm(); } }
  // self checkout
  const q = queue[0];
  if (G.upg.selfpay && q && q.state === 'served' && !payFor && !nearCounter()) { q.selfT = (q.selfT || 0) + dt; if (q.selfT > 8) { const tot = q.basket.reduce((a, t2, i) => a + P[t2].price * ((q.muls && q.muls[i]) || 1), 0); G.money = fromCents(toCents(G.money + tot * 0.9)); S.revenue += tot * 0.9; removeBelt(q); finishCustomer(q, true); toast('自助收银机结了一单 +' + fmt(tot * 0.9)); } }
  // timers & HUD
  if (G.megaT > 0) G.megaT -= dt; if (G.gunT > 0) G.gunT -= dt;
  const out = isOut(); if ((G.wasOut || false) !== out) { G.wasOut = out; $('cctv').style.display = out ? 'block' : 'none'; document.body.classList.toggle('out', out); setCctvRect(null); }
  if (out) { $('cctv').classList.toggle('nosig', !G.upg.cctv); const waiting = queue.length + (payFor ? 1 : 0); $('cctvTxt').textContent = (waiting ? '排队 ' + waiting + ' 人' + (queue[0] && queue[0].state === 'served' ? ' · 有人在按铃' : '') : '店里很安静') + (G.upg.cctv ? '' : ' · 装监控看画面'); }
  const ws = Math.floor(G.wanted); let st = ''; for (let i = 1; i <= 5; i++) st += starSvg(i <= ws ? '#E5533D' : '#fff');
  if ($('wantedStars').dataset.v !== st) { $('wantedStars').innerHTML = st; $('wantedStars').dataset.v = st; $('wanted').style.display = ws ? 'flex' : 'none'; }
  const night = G.time >= 19 * 60; for (const l of streetLamps) l.material.color.setHex(night ? 0xfff1a8 : 0xd8d0c0);
}
// ---------- cart riding ----------
export function rideCart(b) { G.ride = b; b.held = true; b.rest = false; unpick(b.obj); b.vel.set(0, 0, 0); scanVM.visible = false; toast(TT('坐进购物车了：W 加速，Shift 冲刺，E 下车', '坐进购物车：摇杆往前冲，推到底加速，点「下车」下来')); ach('cart'); }
export function dismount() { const b = G.ride; G.ride = null; b.held = false; b.rest = false; b.vel.multiplyScalar(0.5); scanVM.visible = !G.hold && !G.grab; const p = b.obj.position; const off = V(Math.cos(player.yaw) * 0.8, -Math.sin(player.yaw) * 0.8); if (!blocked(p.x + off.x, p.z + off.z)) player.pos.set(p.x + off.x, 0, p.z + off.z); }
export function rideUpdate(dt) {
  const b = G.ride, p = b.obj.position, f = V(-Math.sin(player.yaw), -Math.cos(player.yaw));
  const st = G.stick && G.stick.m > 0 ? G.stick : null;
  const acc = st ? clamp(-st.y * 1.3, -1, 1) : (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), boost = keys.ShiftLeft || keys.ShiftRight || (st && st.run);
  if (st && Math.abs(st.x) > 0.25) player.yaw -= st.x * 1.7 * dt;
  b.vel.addScaledVector(f, acc * (boost ? 11 : 6) * dt); b.vel.y = 0; b.vel.multiplyScalar(Math.exp(-0.45 * dt));
  const sp = b.vel.length(), max = boost ? 11 : 8; if (sp > max) b.vel.multiplyScalar(max / sp);
  const nx = p.x + b.vel.x * dt, nz = p.z + b.vel.z * dt;
  if (!blocked(nx, p.z, 0.45)) p.x = nx; else { if (Math.abs(b.vel.x) > 4) { SFX.thud(); knockShelf(new THREE.Vector3(nx, 0.8, p.z), Math.abs(b.vel.x)); shake(); } b.vel.x *= -0.4; }
  if (!blocked(p.x, nz, 0.45)) p.z = nz; else { if (Math.abs(b.vel.z) > 4) { SFX.thud(); knockShelf(new THREE.Vector3(p.x, 0.8, nz), Math.abs(b.vel.z)); shake(); } b.vel.z *= -0.4; }
  p.y = 0.45; b.obj.quaternion.setFromEuler(_e.set(0, player.yaw + Math.PI, 0));
  if (sp > 2.5) for (const c of customers.slice()) { if (c.phys) continue; const cp = c.g.position; if ((cp.x - p.x) ** 2 + (cp.z - p.z) ** 2 < 0.7) { knock(c, b.vel.clone().multiplyScalar(0.9), ++G.throwId); b.vel.multiplyScalar(0.7); if (isOut()) addWanted(0.6); } }
  for (const o of bodies) { if (o === b || o.held) continue; const op = o.obj.position; if ((op.x - p.x) ** 2 + (op.z - p.z) ** 2 < (0.5 + o.r) ** 2 && op.y < 1.2 && sp > 1.5) { o.rest = false; o.thrown = true; o.vel.copy(b.vel).multiplyScalar(1.2); o.vel.y = 3; o.tid = G.throwId; } }
  player.pos.set(p.x, 0, p.z); player.bob += dt * sp * 1.5;
  camera.position.set(p.x - f.x * 0.25, 1.5 + Math.sin(player.bob) * 0.012 * Math.min(1, sp) * (LOOK.bob ? 1 : 0), p.z - f.z * 0.25); applyView(dt);
}
export function v5Day() {
  G.rivalMess = 0; G.rivalThrown = 0; G.wanted = 0;
  for (const c of customers.slice()) if (c.chaser || c.ped) removeCustomer(c);
  const angry = lastShare() > 0.55 ? 0.7 : lastShare() < 0.4 ? 1.3 : 1; // he pranks you more when you are winning, less when he is comfortable
  if (RV.dead) { if (G.rival && customers.includes(G.rival)) removeCustomer(G.rival); G.rival = null; }
  else if (!G.rival || !customers.includes(G.rival)) { spawnRival(); G.rivalT *= angry; } else { G.rival.state = 'rhome'; G.rivalT = rnd(50, 80) * angry; }
  if (G.poster && G.day > 1) { G.rep -= 0.1; setTimeout(() => toast('窗上的差评海报还没撕，口碑又掉了', 'warn'), 4200); }
}
export function v5Init() {
  Object.assign(ACH, {
    car: ['马路惊魂', '有人被车弹飞了'], hydrant: ['人体喷泉', '用消防栓把人喷上天'], pigeon: ['惊鸽', '吓飞一群鸽子'], dog: ['好狗', '小狗叼走了你的东西'],
    banana: ['香蕉皮之王', '让人踩香蕉皮滑倒'], rival: ['商战', '把对面老板扔出去'], wanted: ['大妈公敌', '大妈通缉 5 星'], mega: ['大忽悠', '一嗓子骗来 4 个人'], cart: ['购物车赛车手', '坐进购物车'],
  });
  G.wanted = 0; G.rivalMess = 0; G.rivalThrown = 0; G.rivalAnger = 0;
  buildStreet(); spawnRival();
}

// one-time setup, called from main.js in the original start-up order
export function init() {
  RIVAL_DOOR = V(1, 18.6); MY_DOOR = V(1.5, 7.4);
  TOOLS = [
  { id: 'banana', n: '香蕉皮 ×3', d: '丢在地上，谁踩谁滑飞', cost: 10, col: '#F2C14E' },
  { id: 'flyer', n: '传单 ×10', d: '砸中路人，他就会来你店里', cost: 8, col: '#FFF6E6' },
  { id: 'mega', n: '扩音喇叭', d: TT('拿着按左键喊“全场半价”，路人全冲进来（其实没半价）', '拿着点红键喊“全场半价”，路人全冲进来（其实没半价）'), cost: 80, col: '#E5533D' },
  { id: 'gun', n: '水枪', d: TT('拿着按左键滋人，能把追你的大妈滋滑倒', '拿着点红键滋人，能把追你的大妈滋滑倒'), cost: 60, col: '#8FD3B6' },
  { id: 'tube', n: '充气人偶', d: '立在自家门口乱摇，客流 +20%', cost: 120, col: '#FF8A7A' },
  { id: 'fakesign', n: '假打折牌', d: '立在对面店门口，抢走他的客人', cost: 40, col: '#F2C14E' },
];
Object.assign(ICON, {
  banana: `<path d="M-24 -6 Q0 30 24 -10" stroke="#3B2A20" stroke-width="16" fill="none" stroke-linecap="round"/><path d="M-24 -6 Q0 30 24 -10" stroke="#F2C14E" stroke-width="10" fill="none" stroke-linecap="round"/>`,
  flyer: `<rect x="-20" y="-26" width="40" height="52" fill="#FFF6E6" ${ICO_O}/><rect x="-14" y="-18" width="28" height="12" fill="#E5533D"/><path d="M-14 4 H14 M-14 12 H8" stroke="#3B2A20" stroke-width="3"/>`,
  mega: `<path d="M-22 -8 L14 -22 L14 22 L-22 8 Z" fill="#E5533D" ${ICO_O}/><rect x="-28" y="-8" width="8" height="16" fill="#F2C14E" ${ICO_O}/><path d="M20 -10 q8 10 0 20" stroke="#3B2A20" stroke-width="3" fill="none"/>`,
  gun: `<rect x="-24" y="-8" width="40" height="14" rx="4" fill="#8FD3B6" ${ICO_O}/><rect x="-14" y="4" width="10" height="18" fill="#8FD3B6" ${ICO_O}/><circle cx="0" cy="-16" r="9" fill="#F2C14E" ${ICO_O}/><path d="M18 -2 h10" stroke="#5AA7E8" stroke-width="4"/>`,
  tube: `<rect x="-7" y="-28" width="14" height="56" rx="7" fill="#FF8A7A" ${ICO_O}/><path d="M-6 -10 L-24 -22 M6 -8 L24 -24" stroke="#3B2A20" stroke-width="8" stroke-linecap="round"/><circle cx="0" cy="-20" r="3" fill="#3B2A20"/>`,
  fakesign: `<rect x="-24" y="-24" width="48" height="30" fill="#F2C14E" ${ICO_O}/><rect x="-3" y="6" width="6" height="22" fill="#C99A62" ${ICO_O}/><path d="M-14 -10 H14" stroke="#E5533D" stroke-width="5"/>`,
});
}

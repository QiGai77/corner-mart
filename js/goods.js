import { fromCents, toCents } from './money.js';
// goods.js — v4 goods: expiry, discount stickers, requests, bin, cola pyramid, melting
import * as THREE from 'three';
import { SFX } from './audio.js';
import { TT } from './copy.js';
import { customers, nextTarget, say, setMood } from './customers.js';
import { aim, setHold } from './interact.js';
import { ACH, BREAK, ach, bodies, breakItem, chaos, custLanded, dropGrab, looseItem, puddles, removeBody, unpick } from './physics.js';
import { P } from './products.js';
import { G, S } from './state.js';
import { banner, floatText, toast } from './ui/hud.js';
import { ICON, ICO_O } from './ui/icons.js';
import { V, fmt, pick, r1, rnd } from './util.js';
import { C, M, addCol, box, canvasTex, colliders, cyl, grad, plane, scene } from './world/scene.js';
import { addToSlot, boxes, itemPos, makeSlot, slots } from './world/store.js';

// ===================== v4 GOODS =====================
export const LIFE = { bread: 2, milk: 3, egg: 4 };
export const NEWT = ['egg', 'melon', 'ice', 'imp'];
export const BRK_T = { egg: 2.8, melon: 8, ice: 6 };
export const ZOFF = { bread: 0.105, melon: 0.1, egg: 0.055, milk: 0.05, chips: 0.04 };
export const BIN = { x: 8.3, z: -3.0 };
export let pyr = null, freezerG = null;
export const expOf = t => LIFE[t] ? G.day + LIFE[t] : 1e9;
// ---------- look: mold & discount sticker ----------
export const STK_GEO = new THREE.CircleGeometry(0.04, 16);
 export let STK_MAT = null;
 export const moldCache = {};
export function moldMat(m) { return moldCache[m.uuid] || (moldCache[m.uuid] = new THREE.MeshToonMaterial({ color: m.color.clone().lerp(new THREE.Color(0x6f7d3a), 0.6), gradientMap: grad })); }
export function refreshLook(it) {
  const u = it.userData, ex = u.exp < G.day;
  it.traverse(m => { if (!m.isMesh || m.userData.stk) return; if (!m.userData.m0) m.userData.m0 = m.material; m.material = ex ? moldMat(m.userData.m0) : m.userData.m0; });
  if (u.disc && !ex && !u.stk) {
    if (!STK_MAT) STK_MAT = new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, g => { g.fillStyle = '#F2C14E'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = '#3B2A20'; g.stroke(); g.fillStyle = '#E5533D'; g.font = '900 22px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('半价', 32, 34); }) });
    const st = new THREE.Mesh(STK_GEO, STK_MAT); st.userData.stk = 1; st.position.set(0, 0.09, ZOFF[u.type] || 0.06); it.add(st); u.stk = st;
  }
  if (u.stk && (ex || !u.disc)) { it.remove(u.stk); u.stk = null; }
}
export function slotNote(s) {
  let near = 0, ex = 0;
  for (const it of s.items) { const u = it.userData; if (!LIFE[u.type]) continue; if (u.exp < G.day) ex++; else if (u.exp - G.day <= 1 && !u.disc) near++; }
  return (ex ? ' · 过期 ' + ex + ' 件' : '') + (near ? TT(' · Q 贴半价(' + near + ')', ' · 可贴半价(' + near + ')') : '');
}
export function discountAim() {
  if (!aim || aim.k !== 'slot' || !aim.o.userData.slot.type || aim.o.userData.slot.rival) { toast(TT('对准有临期商品的货架按 Q 贴半价', '对准有临期商品的货架，再点「半价」')); return; }
  const s = aim.o.userData.slot; let n = 0;
  for (const it of s.items) { const u = it.userData; if (LIFE[u.type] && u.exp >= G.day && u.exp - G.day <= 1 && !u.disc) { u.disc = 1; refreshLook(it); n++; } }
  if (!n) { toast(LIFE[s.type] ? '这格没有临期的' + P[s.type].n : P[s.type].n + '不会过期，不用打折'); SFX.bad(); return; }
  SFX.click(); floatText('贴了 ' + n + ' 张半价标', null, '大妈们要冲过来了');
}
export function takeBest(s, c) {
  let bi = -1, best = -1e12;
  for (let i = 0; i < s.items.length; i++) { const u = s.items[i].userData; if (u.exp < G.day) continue; const sc = (u.disc ? 1e10 : 0) + u.exp; if (sc > best) { best = sc; bi = i; } }
  if (bi < 0) return -1;
  const it = s.items.splice(bi, 1)[0]; scene.remove(it); s.items.forEach((x, i) => x.position.copy(itemPos(s, i)));
  return it.userData.disc ? 0.5 : 1;
}
export function dayFresh() {
  let ex = 0, near = 0;
  for (const s of slots) for (const it of s.items) { refreshLook(it); const u = it.userData; if (!LIFE[u.type]) continue; if (u.exp < G.day) ex++; else if (u.exp - G.day <= 1 && !u.disc) near++; }
  if (ex) setTimeout(() => toast('昨晚有 ' + ex + ' 件商品过期发霉了，拿下来扔进垃圾桶', 'warn'), 2600);
  if (near) setTimeout(() => { if (!G.opening) toast('有 ' + near + ' 件临期商品，' + TT('对准货架按 Q 贴半价', '对准货架点「半价」')); }, 3600);
}
export function inspectExpired() {
  let n = 0; for (const s of slots) for (const it of s.items) if (it.userData.exp < G.day) n++;
  if (!n) return;
  if (Math.random() < 0.55) { const fine = 30 + 10 * n; G.money = fromCents(toCents(G.money - fine)); G.rep -= 0.15; banner('卫生抽查！', '发现 ' + n + ' 件过期品，罚款 ¥' + fine); SFX.alarm(); }
  else toast('货架上还有 ' + n + ' 件过期品，小心抽查', 'warn');
}
// ---------- requests ----------
export function setupAsk(c) {
  const av = Object.keys(P).filter(t => t !== 'gum' && slots.some(s => !s.rival && s.type === t && s.items.length)); if (!av.length) return;
  const t = pick(av); c.ask = t; c.state = 'ask'; c.wants = c.wants.filter(x => x !== t);
  c.path = [V(1.5, 8.0), V(1.5, 4.5), V(rnd(0.6, 2.4), 3.95)]; c.pat = c.patMax = 30;
  setTimeout(() => { if (c.ask === t && customers.includes(c)) { say(c, P[t].e, 999); toast('有顾客想要' + P[t].n + '：拿给他，或者直接扔给他'); } }, 1400);
}
export function fulfill(c, b, how) {
  const t = b.type;
  if (b.exp < G.day) { say(c, '🤢', 2); G.rep -= 0.1; toast('给了顾客过期的' + P[t].n + '，被嫌弃了'); if (how === 'hand') dropGrab(); return false; }
  removeBody(b);
  c.basket.push(t); (c.muls = c.muls || []).push(b.disc ? 0.5 : 1); c.ask = null; c.bubble.visible = false; c.bubbleT = 0; c.pat = c.patMax = c.d.pat;
  const tip = how === 'catch' ? 3 : 1; G.money = fromCents(toCents(G.money + tip)); S.revenue += tip; S.tips = (S.tips || 0) + tip; G.rep += 0.05;
  setMood(c, 'happy'); say(c, how === 'catch' ? '🤩' : '😊', 1.6); floatText(how === 'catch' ? '接住了！' : '递到手上', null, '小费 +' + fmt(tip)); SFX.good();
  if (how === 'catch') ach('catch');
  c.state = 'enter'; c.path = []; nextTarget(c); return true;
}
export function catchItem(c, b) {
  if (c.type === 'auntie' && Math.random() < 0.45) { say(c, '😵', 1.5); toast('大妈没接住'); b.vel.multiplyScalar(-0.2); b.vel.y = 1; return false; }
  return fulfill(c, b, 'catch');
}
// ---------- bin, pyramid, melt ----------
export function makePuddle(x, z, col) { const m = new THREE.Mesh(new THREE.CircleGeometry(rnd(0.4, 0.6), 18), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); scene.add(m); puddles.push({ m, x, z, t: 45 }); }
export function binned(b) {
  const p = b.obj.position;
  if (b.kind === 'cust') { p.set(BIN.x, 0.7, BIN.z); b.vel.set(0, 0, 0); b.spin.set(0, 0, 0); b.rest = true; b.thrown = false; custLanded(b); ach('trash'); banner('进桶了！', b.c.d.n + '：……'); SFX.thud(); chaos(5); return; }
  removeBody(b); SFX.thud();
  if (b.kind === 'box') { toast('一整箱' + P[b.type].n + '扔进垃圾桶了'); return; }
  if (!P[b.type]) { toast(b.name + '扔进垃圾桶了'); return; }
  if (b.exp < G.day) { S.binned = (S.binned || 0) + 1; toast('过期' + P[b.type].n + '处理掉了', 'good'); }
  else toast('好好的' + P[b.type].n + '扔进垃圾桶了');
}
export function collapsePyr(v, opening = false) {
  const n = pyr.items.length;
  while (pyr.items.length) { const it = pyr.items.pop(); const b = looseItem(it, 'cola', new THREE.Vector3(v.x * 0.25 + rnd(-2, 2), rnd(1, 3.5), v.z * 0.25 + rnd(-2, 2))); if (opening) b.openingCan = true; }
  G.pyrDone = 0; banner('堆头塌了！', n + ' 罐可乐滚了一地'); chaos(8); SFX.thud(); setTimeout(SFX.thud, 120);
}
export function physHooks(b) {
  const p = b.obj.position, v = b.vel;
  if (Math.abs(p.x - BIN.x) < 0.28 && Math.abs(p.z - BIN.z) < 0.28 && p.y < 0.95 && p.y > 0.05 && v.y <= 0) { binned(b); return true; }
  if (pyr && pyr.items.length && b.thrown && v.lengthSq() > 16 && (p.x - 6.5) ** 2 + (p.z - 4.6) ** 2 < (0.55 + b.r) ** 2 && p.y < 1.5) collapsePyr(v);
  if (b.type === 'melon' && p.y <= b.r + 0.02) b.spin.set(v.z / b.r, 0, -v.x / b.r);
  return false;
}
export function updateMelt(dt) {
  for (const b of bodies.slice()) if (b.type === 'ice') { b.melt = (b.melt || 0) + dt; if (b.melt > 25) { toast('冰淇淋放外面化了'); breakItem(b, '化了'); } }
  for (const bx of boxes.slice()) if (bx.userData.type === 'ice') {
    const u = bx.userData; u.melt = (u.melt || 0) + dt;
    if (u.melt > 30 && !u.warn) { u.warn = 1; toast('冰淇淋箱快化了，赶紧放进冷冻柜', 'warn'); }
    if (u.melt > 60) { scene.remove(bx); boxes.splice(boxes.indexOf(bx), 1); unpick(bx); makePuddle(bx.position.x, bx.position.z, 0xfff0f5); toast('一箱冰淇淋化成水了'); S.broken = (S.broken || 0) + 1; }
  }
  if (G.hold && G.hold.type === 'ice') { G.hold.melt = (G.hold.melt || 0) + dt; if (G.hold.melt > 60) { toast('手上的冰淇淋全化了'); G.hold = null; setHold(); } }
  if (pyr && pyr.items.length >= 10 && !G.pyrDone) { G.pyrDone = 1; ach('pyramid'); toast('堆头堆满了，可乐卖得更快', 'good'); }
}
// ---------- world additions ----------
export function v4Init() {
  for (const s of slots) for (const it of s.items) if (LIFE[it.userData.type]) { it.userData.exp = G.day + (Math.random() < 0.5 ? 0 : 1); refreshLook(it); }
  // freezer chest (v0.9: hidden until the 冷冻柜 upgrade is bought)
  freezerG = new THREE.Group(); freezerG.visible = false; scene.add(freezerG);
  box(1.75, 0.8, 0.85, 0xeaf6f2, 6.25, 0.4, -5.5, 0.05, freezerG); box(1.8, 0.07, 0.9, C.MINT, 6.25, 0.82, -5.5, 0.03, freezerG);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.65), new THREE.MeshBasicMaterial({ color: 0xd9f4ff })); fl.rotation.x = -Math.PI / 2; fl.position.set(6.25, 0.86, -5.5); freezerG.add(fl);
  for (let k = 0; k < 2; k++) { const s = makeSlot({ x: 5.55 + k * 0.78, y: 0.86, z: -5.45, dir: new THREE.Vector3(1, 0, 0), normal: new THREE.Vector3(0, 0, 1), accept: t => !!P[t].frozen, cap: 4, step: 0.15, len: 0.7, tagOff: 0.46, stand: V(5.85 + k * 0.78, -4.72) }); s.lockUpg = 'freezer'; s.tg.visible = false; unpick(s.hit); }
  // eggs & melons are no longer stocked on day 1: those lines open with the store level
  // trash bin
  cyl(0.3, 0.26, 0.85, 0x6f8f7a, BIN.x, 0.425, BIN.z, scene, 18);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 22), M(0x4e6656)); rim.rotation.x = Math.PI / 2; rim.position.set(BIN.x, 0.85, BIN.z); scene.add(rim);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.27, 20), new THREE.MeshBasicMaterial({ color: 0x23302a })); hole.rotation.x = -Math.PI / 2; hole.position.set(BIN.x, 0.84, BIN.z); scene.add(hole);
  plane(0.36, 0.18, canvasTex(128, 64, g => { g.fillStyle = '#FFF6E6'; g.beginPath(); g.roundRect(4, 4, 120, 56, 10); g.fill(); g.lineWidth = 5; g.strokeStyle = '#3B2A20'; g.stroke(); g.fillStyle = '#3B2A20'; g.font = '900 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('垃圾桶', 64, 34); }), BIN.x - 0.31, 0.5, BIN.z, -Math.PI / 2);
  addCol(BIN.x - 0.3, BIN.z - 0.3, BIN.x + 0.3, BIN.z + 0.3); colliders[colliders.length - 1].playerOnly = true;
  // cola pyramid display
  cyl(0.6, 0.65, 0.3, C.CORAL, 6.5, 0.15, 4.6, scene, 24); cyl(0.62, 0.62, 0.04, C.BUTTER, 6.5, 0.31, 4.6, scene, 24);
  plane(0.9, 0.3, canvasTex(256, 84, g => { g.fillStyle = '#E5533D'; g.beginPath(); g.roundRect(4, 4, 248, 76, 14); g.fill(); g.lineWidth = 6; g.strokeStyle = '#3B2A20'; g.stroke(); g.fillStyle = '#FFF6E6'; g.font = '900 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('可乐特卖', 128, 46); }), 6.5, 0.2, 3.94, Math.PI);
  addCol(5.95, 4.05, 7.05, 5.15); colliders[colliders.length - 1].h = 0.33;
  pyr = makeSlot({ x: 6.25, y: 0.33, z: 4.6, dir: new THREE.Vector3(1, 0, 0), normal: new THREE.Vector3(0, 0, -1), accept: t => t === 'cola', cap: 10, step: 0, len: 0.5, tagOff: 0.64, stand: V(6.5, 3.55) });
  const LAY = [4, 3, 2, 1];
  pyr.posFn = i => { let L = 0, j = i; while (L < 3 && j >= LAY[L]) { j -= LAY[L]; L++; } return new THREE.Vector3(6.5 + (j - (LAY[L] - 1) / 2) * 0.115, 0.33 + L * 0.27, 4.6); };
  pyr.hit.scale.set(1.5, 3, 1.4); pyr.hit.position.y = 0.8;
  for (let j = 0; j < 6; j++) addToSlot(pyr, 'cola', false);
}
export function v4Late() {
  Object.assign(BREAK, { egg: 0xffd23f, melon: 0xe5533d, ice: 0xfff0f5 });
  Object.assign(ACH, { trash: ['进桶了', '把人扔进垃圾桶'], bowling: ['西瓜保龄球', '用西瓜撞倒顾客'], catch: ['好球！', '把商品扔给顾客并被接住'], pyramid: ['堆头大师', '堆满 10 罐可乐金字塔'] });
}

// one-time setup, called from main.js in the original start-up order
export function init() {
Object.assign(ICON, {
  egg: `<rect x="-26" y="-4" width="52" height="22" rx="4" fill="#E9D3A8" ${ICO_O}/><circle cx="-14" cy="-8" r="8" fill="#FFF6E6" ${ICO_O}/><circle cx="0" cy="-10" r="8" fill="#FFF6E6" ${ICO_O}/><circle cx="14" cy="-8" r="8" fill="#FFF6E6" ${ICO_O}/>`,
  melon: `<circle r="26" fill="#3F9B4A" ${ICO_O}/><path d="M-10 -24 Q-18 0 -10 24 M4 -26 Q-2 0 4 26 M16 -20 Q12 0 16 20" stroke="#1F5E2A" stroke-width="4" fill="none"/>`,
  ice: `<path d="M-12 -2 L0 30 L12 -2 Z" fill="#E0A868" ${ICO_O}/><circle cy="-12" r="15" fill="#FFB3C7" ${ICO_O}/>`,
  imp: `<path d="M-24 -10 V14 A24 8 0 0 0 24 14 V-10" fill="#2B4F9C" ${ICO_O}/><ellipse cx="0" cy="-10" rx="24" ry="8" fill="#F2C14E" ${ICO_O}/><circle cx="-8" cy="4" r="4" fill="#FFF6E6"/><circle cx="8" cy="8" r="4" fill="#FFF6E6"/>`,
});
}

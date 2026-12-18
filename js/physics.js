import { fromCents, toCents } from './money.js';
// physics.js — v3 physics: bodies, throwing, chaos, ragdoll customers
import * as THREE from 'three';
import { SFX } from './audio.js';
import { payFor, setPayFor } from './checkout.js';
import { EXIT, customers, goTo, leave, nearestLane, nextTarget, removeBelt, removeFromQueue, say, setMood } from './customers.js';
import { parts, tween } from './fx.js';
import { BRK_T, catchItem, expOf, physHooks, v4Late } from './goods.js';
import { aim, setHold } from './interact.js';
import { blocked, player } from './player.js';
import { P, makeItem } from './products.js';
import { RV, rivalHit } from './rival.js';
import { G, S } from './state.js';
import { banner, floatText, toast } from './ui/hud.js';
import { closeOverlay } from './ui/overlay.js';
import { $, V, clamp, fmt, pick, r1, rnd } from './util.js';
import { scanVM, vm } from './viewmodel.js';
import { camera, colliders, pickables, scene } from './world/scene.js';
import { canAccept, makeBoxMesh, slots, spawnBox } from './world/store.js';
import { addWanted, isOut, lure, rivalPath } from './world/street.js';

// ===================== v3 PHYSICS & CHAOS =====================
export const bodies = [], puddles = [];
export const GRAV = 18, _q = new THREE.Quaternion(), _ax = new THREE.Vector3(), _e = new THREE.Euler(), _t = new THREE.Vector3(), _d = new THREE.Vector3();
export const BREAK = { milk: 0xffffff, coffee: 0x7a4b2a, cola: 0x8a3b1e, water: 0xbfe6fa };
export const ACH = {
  first: ['飞人初体验', '第一次把顾客扔出去'], auntie: ['大妈飞行员', '把大妈扔飞了'], strike: ['全中！', '一次撞飞 3 个人'],
  bouncer: ['保安上岗', '把小偷扔出店门'], butter: ['黄油手', '一天打碎 5 件商品'], far: ['远投王', '把人扔出 7 米远'],
  slip: ['小心地滑', '顾客踩到饮料滑倒'], chaos: ['混乱之王', '混乱值爆表'],
};
export function ach(id) { if (G.ach[id]) return; G.ach[id] = 1; setTimeout(() => { banner('成就：' + ACH[id][0], ACH[id][1]); SFX.good(); }, 400); }
export function chaos(n) { const before = G.chaos; G.chaos = Math.min(100, G.chaos + n); if (before < 60 && G.chaos >= 60) toast('店里有点乱了，小心卫生检查', 'warn'); if (G.chaos >= 100) { ach('chaos'); G.chaos = 45; G.money = fromCents(toCents(G.money - 100)); G.rep -= 0.2; banner('卫生检查！', '店里太乱，罚款 ¥100'); SFX.alarm(); } }
export function wrapPhys(inner, cy) { const g = new THREE.Group(); g.position.copy(inner.position); g.position.y += cy; g.quaternion.copy(inner.quaternion); inner.position.set(0, -cy, 0); inner.quaternion.identity(); g.add(inner); scene.add(g); return g; }
export function makeBody(obj, kind, o) { const b = Object.assign({ obj, kind, vel: new THREE.Vector3(), spin: new THREE.Vector3(), r: 0.12, bounce: 0.35, rest: false, held: false, thrown: false, air: 0 }, o); obj.userData.body = b; bodies.push(b); return b; }
export function unpick(o) { const i = pickables.indexOf(o); if (i >= 0) pickables.splice(i, 1); }
export function removeBody(b) { const i = bodies.indexOf(b); if (i >= 0) bodies.splice(i, 1); unpick(b.obj); scene.remove(b.obj); if (G.grab && G.grab.b === b) { G.grab = null; scanVM.visible = !G.hold; } }
export function looseItem(it, t, vel) {
  const pv = wrapPhys(it, 0.1); const b = makeBody(pv, 'item', { type: t, r: t === 'melon' ? 0.11 : 0.12, bounce: t === 'melon' ? 0.2 : 0.4, exp: it.userData.exp, disc: it.userData.disc });
  if (vel) { b.vel.copy(vel); b.spin.set(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)); b.thrown = true; }
  pv.userData.kind = 'loose'; pv.userData.type = t;
  const loose = bodies.filter(x => x.kind === 'item' && x.rest); if (loose.length > 50) removeBody(loose[0]);
  return b;
}
export function spill(pos, types, power = 2.5) { for (const t of types) { const it = makeItem(t); it.position.set(pos.x + rnd(-0.2, 0.2), pos.y, pos.z + rnd(-0.2, 0.2)); scene.add(it); looseItem(it, t, new THREE.Vector3(rnd(-power, power), rnd(2, 4), rnd(-power, power))); } }
export function knockShelf(p, s) {
  let n = 0;
  for (const sl of slots) {
    if (!sl.items.length) continue;
    const cx = sl.x + sl.dir.x * sl.len / 2, cz = sl.z + sl.dir.z * sl.len / 2;
    const dx = p.x - cx, dz = p.z - cz; if (Math.abs(p.y - sl.y) > 0.7 || dx * dx + dz * dz > 1.1) continue;
    const k = Math.min(sl.items.length, Math.ceil(s / 3)); if (sl.rival) { G.rivalMess = (G.rivalMess || 0) + k; rivalHit(sl.type, k, true); }
    for (let i = 0; i < k; i++) { const it = sl.items.pop(); looseItem(it, sl.type, new THREE.Vector3(sl.normal.x * rnd(1.5, 3) + rnd(-0.6, 0.6), rnd(1, 3), sl.normal.z * rnd(1.5, 3) + rnd(-0.6, 0.6))); n++; }
  }
  if (n) { chaos(n * 1.5); S.knocked = (S.knocked || 0) + n; if (n >= 4) toast('哗啦！掉了 ' + n + ' 件商品'); }
}
export function breakItem(b, why) {
  const p = b.obj.position.clone(), col = BREAK[b.type];
  for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: col })); s.scale.setScalar(rnd(0.05, 0.1)); s.position.copy(p); scene.add(s); parts.push({ s, v: new THREE.Vector3(rnd(-2.5, 2.5), rnd(1.5, 4), rnd(-2.5, 2.5)), life: 0.8 }); }
  if (p.z < 6.5) { const m = new THREE.Mesh(new THREE.CircleGeometry(rnd(0.35, 0.55), 18), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(p.x, 0.012, p.z); m.scale.setScalar(0.2); scene.add(m); tween(0.3, k => m.scale.setScalar(0.2 + k * 0.8)); puddles.push({ m, x: p.x, z: p.z, t: 45 }); }
  removeBody(b); SFX.glass(); G.money = fromCents(toCents(G.money - P[b.type].cost)); S.broken = (S.broken || 0) + 1; chaos(5);
  floatText('-' + fmt(P[b.type].cost), '#FF9A8A', P[b.type].n + (why || '摔碎了')); if (S.broken >= 5) ach('butter');
}
export function burstBox(b) { const n = Math.min(b.count, 5); const types = []; for (let i = 0; i < n; i++) types.push(b.type); spill(b.obj.position, types, 3); b.count -= n; chaos(4); SFX.thud(); toast('箱子摔开了，撒了一地'); if (b.count <= 0) removeBody(b); }
export function impact(b, s, col) {
  if (s > 3.5) { SFX.thud(); }
  if (col && col.shelf != null && s > 4 && b.kind !== 'item') knockShelf(b.obj.position, s);
  if (col && col.shelf != null && s > 7 && b.kind === 'item') knockShelf(b.obj.position, s * 0.5);
  if (b.kind === 'item' && BREAK[b.type] && s > (BRK_T[b.type] || 7)) { breakItem(b); return true; }
  if (b.kind === 'box' && s > 10) burstBox(b);
  if (b.kind === 'cust' && s > 4.5) { const g = b.c.g; tween(0.25, k => { const q = Math.sin(k * Math.PI) * 0.25; g.scale.set(1 + q, 1 - q, 1 + q); }, () => g.scale.set(1, 1, 1)); }
  return false;
}
export function settle(b) {
  b.rest = true; b.thrown = false; const p = b.obj.position;
  if (b.kind === 'item') { if (p.z > 6.7) { toast(P[b.type].n + '飞到街上，没了'); removeBody(b); return; } if (!pickables.includes(b.obj)) pickables.push(b.obj); }
  else if (b.kind === 'box') { removeBody(b); if (p.z > 6.7) { toast('一箱货扔到街上了'); return; } spawnBox(b.type, b.count, new THREE.Vector3(p.x, 0.2, p.z), b.exp); }
  else if (b.kind === 'cust') custLanded(b);
  else if (b.kind === 'prop') { if (!pickables.includes(b.obj)) pickables.push(b.obj); }
}
export function physStep(dt) {
  for (let i = bodies.length - 1; i >= 0; i--) {
    const b = bodies[i]; if (b.held || b.rest) continue;
    const p = b.obj.position, v = b.vel; b.air += dt;
    v.y -= GRAV * dt; p.addScaledVector(v, dt);
    if (physHooks(b)) continue;
    const sl = b.spin.length(); if (sl > 0.01) { _q.setFromAxisAngle(_ax.copy(b.spin).divideScalar(sl), sl * dt); b.obj.quaternion.premultiply(_q); }
    let dead = false;
    for (const c of colliders) {
      if (c.playerOnly) continue; const h = c.h || 3.4; if (p.y - b.r > h) continue;
      if (p.x + b.r > c.x1 && p.x - b.r < c.x2 && p.z + b.r > c.z1 && p.z - b.r < c.z2) {
        const dx1 = p.x + b.r - c.x1, dx2 = c.x2 - (p.x - b.r), dz1 = p.z + b.r - c.z1, dz2 = c.z2 - (p.z - b.r), m = Math.min(dx1, dx2, dz1, dz2), top = h - (p.y - b.r);
        if (top < m && v.y <= 0 && h < 2.5) { p.y = h + b.r; const s = -v.y; v.y = s > 1.5 ? s * b.bounce : 0; v.x *= 0.8; v.z *= 0.8; if (impact(b, s, c)) { dead = true; break; } if (v.lengthSq() < 0.1) { v.set(0, 0, 0); b.spin.set(0, 0, 0); settle(b); dead = true; break; } continue; }
        let s;
        if (m === dx1) { p.x -= dx1; s = Math.abs(v.x); v.x = -s * b.bounce; } else if (m === dx2) { p.x += dx2; s = Math.abs(v.x); v.x = s * b.bounce; }
        else if (m === dz1) { p.z -= dz1; s = Math.abs(v.z); v.z = -s * b.bounce; } else { p.z += dz2; s = Math.abs(v.z); v.z = s * b.bounce; }
        b.spin.multiplyScalar(0.7); if (impact(b, s, c)) { dead = true; break; }
      }
    }
    if (dead || !bodies.includes(b)) continue;
    if (p.y < b.r) {
      p.y = b.r; const s = -v.y; v.y = s > 1.6 ? s * b.bounce : 0; const fr = b.type === 'melon' ? 0.5 : 7; v.x *= Math.exp(-fr * dt); v.z *= Math.exp(-fr * dt); b.spin.multiplyScalar(0.8);
      if (s > 1.2 && impact(b, s, null)) continue;
      if (v.lengthSq() < 0.12) { v.set(0, 0, 0); b.spin.set(0, 0, 0); settle(b); continue; }
    }
    if (b.thrown && v.lengthSq() > 12) {
      for (const c of customers.slice()) {
        if (c.phys || (b.c && c === b.c)) continue; const cp = c.g.position, dx = cp.x - p.x, dz = cp.z - p.z, sc = c.d.scale || 1;
        if (dx * dx + dz * dz < (0.4 + b.r) ** 2 && p.y < 1.9 * sc + b.r) {
          if (b.tool === 'flyer') { if (c.ped) { lure(c); toast('传单砸中路人，他朝你店里走去', 'good'); } else say(c, '📄', 1.2); b.uses--; if (b.uses <= 0) removeBody(b); break; }
          if (c.ask && b.kind === 'item' && b.type === c.ask) { if (catchItem(c, b)) break; continue; }
          if (b.type === 'egg') { say(c, '🥚', 2); setMood(c, 'angry'); G.rep -= 0.08; toast(c.d.n + '被鸡蛋糊了一脸'); breakItem(b); break; }
          if (b.kind === 'item' && b.type !== 'melon' && v.lengthSq() < 64) { say(c, '😣', 1.5); G.rep -= 0.03; continue; }
          if (b.type === 'melon') ach('bowling');
          knock(c, v.clone().multiplyScalar(b.kind === 'item' && b.type !== 'melon' ? 0.3 : 0.6), b.tid); v.multiplyScalar(0.65);
        }
      }
    }
    if (p.y < -3 || Math.abs(p.x) > 40 || p.z > 40 || p.z < -30) removeBody(b);
  }
}
// ---------- puddles ----------
export function updatePuddles(dt) {
  for (let i = puddles.length - 1; i >= 0; i--) {
    const pd = puddles[i]; pd.t -= dt; if (pd.t < 3) pd.m.material.opacity = Math.max(0, pd.t / 3 * 0.75);
    if (pd.t <= 0) { scene.remove(pd.m); puddles.splice(i, 1); continue; }
    for (const c of customers) { if (c.phys || c.slipT > 0) continue; const p = c.g.position; if ((p.x - pd.x) ** 2 + (p.z - pd.z) ** 2 < 0.25 && c.path.length) { c.slipT = 4; const f = new THREE.Vector3(Math.sin(c.g.rotation.y), 0, Math.cos(c.g.rotation.y)).multiplyScalar(3.5); knock(c, f, 0, true); toast(c.d.n + '踩到饮料滑倒了'); ach('slip'); } }
  }
  for (const c of customers) if (c.slipT > 0) c.slipT -= dt;
}
// ---------- customers as bodies ----------
export function toPhysCust(c) {
  if (payFor === c) { closeOverlay(); setPayFor(null); }
  removeBelt(c); removeFromQueue(c);
  if (c.basket.length) { spill(c.g.position.clone().setY(1.0), c.basket); c.basket = []; c.muls = []; }
  c.ask = null; c.path = []; c.timer = 0; c.next = null; c.barBg.visible = c.barFg.visible = false;
  const sc = c.d.scale || 1, pv = new THREE.Group();
  pv.position.copy(c.g.position); pv.position.y = 1.0 * sc; pv.rotation.y = c.g.rotation.y; scene.add(pv);
  pv.add(c.g); c.g.position.set(0, -1.0 * sc, 0); c.g.rotation.set(0, 0, 0);
  c.phys = makeBody(pv, 'cust', { c, r: 0.42 * sc, bounce: 0.45 }); c.state = 'phys'; c.flail = 0;
  setMood(c, 'shock'); say(c, '😱', 2); SFX.scream();
  return c.phys;
}
export function knock(c, vel, tid, slip) {
  const b = toPhysCust(c); b.vel.copy(vel); b.vel.y = Math.max(b.vel.y, slip ? 3 : 4); b.spin.set(rnd(-6, 6), rnd(-3, 3), rnd(-6, 6)); b.thrown = true; b.tid = tid; b.from = c.g.getWorldPosition(new THREE.Vector3());
  if (slip) { b.spin.set(-9, 0, 0); return; }
  G.chain[tid] = (G.chain[tid] || 0) + 1; const n = G.chain[tid];
  chaos(6);
  if (n >= 2) { banner('连环撞 ×' + n, n >= 3 ? '保龄球全中！' : '一个撞一个'); G.slow = 0.9; SFX.good(); }
  if (n >= 3) ach('strike');
}
export function custLanded(b) {
  const c = b.c; c.daze = c.type === 'kid' ? 1.2 : 1.9; b.landT = 0;
  const yaw = rnd(0, 6.28), from = b.obj.quaternion.clone(), to = new THREE.Quaternion().setFromEuler(_e.set(-Math.PI / 2, yaw, 0, 'YXZ'));
  const y0 = b.obj.position.y; tween(0.18, k => { b.obj.quaternion.slerpQuaternions(from, to, k); b.obj.position.y = y0 + (0.32 * (c.d.scale || 1) - y0) * k; });
  say(c, '💫', c.daze); setMood(c, 'shock');
  if (b.from && b.thrownByPlayer) { const dist = Math.hypot(b.obj.position.x - b.from.x, b.obj.position.z - b.from.z); if (dist > 7) { ach('far'); banner('飞了 ' + dist.toFixed(1) + ' 米！', c.d.n + '：我做错了什么'); G.slow = 0.8; } }
}
export function getUp(c) {
  const b = c.phys, pv = b.obj, pos = pv.position.clone();
  const i = bodies.indexOf(b); if (i >= 0) bodies.splice(i, 1); pv.remove(c.g); scene.remove(pv); c.phys = null;
  scene.add(c.g); c.g.rotation.set(0, rnd(0, 6.28), 0); c.g.position.set(pos.x, 0, pos.z);
  c.arms.forEach((a, k) => a.rotation.set(0, 0, (k ? 1 : -1) * 0.18)); c.legs.forEach(l => l.rotation.set(0, 0, 0));
  tween(0.3, k => { const s = k < 0.6 ? 0.6 + k / 0.6 * 0.5 : 1.1 - (k - 0.6) / 0.4 * 0.1; c.g.scale.set(1, s, 1); }, () => c.g.scale.set(1, 1, 1));
  const outside = pos.z > 6.6;
  if (!outside && (blocked(pos.x, pos.z, 0.3) || pos.y > 0.8)) c.g.position.set(nearestLane(pos.x), 0, clamp(pos.z, -4.7, 2.8));
  if (outside) c.g.position.set(clamp(pos.x, -23, 23), 0, clamp(pos.z, 7.2, 18.3));
  if (c.staff) { setMood(c, 'shock'); say(c, '😵', 2); c.state = 'staff'; c.path = []; if (c.carry) spawnBox(c.carry.t, c.carry.n, undefined, c.carry.exp); c.carry = null; c.job = null; c.cur = null; c.workT = 2.5; if (b.thrownByPlayer) toast(c.d.n + '：老板你干嘛……'); return; }
  if (c.passer) { setMood(c, 'angry'); say(c, '😠', 2); if (!c.lostDone) { c.lostDone = 1; RV.dayCust++; RV.dayLost++; } c.rvisit = null; c.xriv = false; c.state = 'leave'; c.walkOff = 1; c.path = [V(pick([-24, 24]), c.g.position.z < 12 ? 8.4 : 17.4)]; if (b.thrownByPlayer) { G.rep -= 0.03; if (outside) addWanted(0.6); } return; }
  if (c.rival) { if (b.thrownByPlayer) { RV.repHit += 0.06; RV.bossOut = 45; } G.rivalAnger++; G.rivalThrown++; ach('rival'); setMood(c, 'angry'); say(c, '😤', 3); toast('对面老板：你给我等着！'); c.state = 'rback'; c.path = rivalPath(true, c); return; }
  if (c.chaser) { setMood(c, 'angry'); say(c, '😤', 2); c.state = 'chase'; c.path = []; if (b.thrownByPlayer) addWanted(0.5); return; }
  if (c.ped) { setMood(c, 'angry'); say(c, '😠', 2); if (b.thrownByPlayer) { G.rep -= 0.05; addWanted(0.8); } c.state = 'ped'; c.path = [V(pick([-24, 24]), c.g.position.z < 12 ? 8.4 : 17.4)]; return; }
  S.thrown = (S.thrown || 0) + (b.thrownByPlayer ? 1 : 0); chaos(4);
  if (c.type === 'thief') {
    if (outside) { G.money += 30; S.caught++; G.rep += 0.15; floatText('扔出门 +¥30', null, '围观群众鼓掌'); ach('bouncer'); SFX.cash(); setMood(c, 'sad'); say(c, '😭'); c.state = 'leave'; c.speed = 2.6; c.walkOff = 1; c.path = [V(c.g.position.x, 8.4), V(pick([-24, 24]), 8.4)]; return; }
    setMood(c, 'shock'); say(c, '😰'); c.state = 'leave'; c.speed = 3.2; goTo(c, EXIT); G.rep += 0.05; toast('小偷吓得空手跑了'); return;
  }
  G.combo = 0;
  if (outside && !b.thrownByPlayer) { setMood(c, 'sad'); say(c, '😵', 2); c.state = 'leave'; c.walkOff = 1; c.path = [V(c.g.position.x, 8.4), V(pick([-24, 24]), 8.4)]; return; } // knocked by a car etc.: not your fault
  if (outside) { G.rep -= 0.35; setMood(c, 'angry'); say(c, '🤬', 3); toast(c.d.n + '被扔到街上，气坏了'); c.state = 'leave'; c.walkOff = 1; c.path = [V(c.g.position.x, 8.4), V(pick([-24, 24]), 8.4)]; return; }
  if (c.type === 'kid') { setMood(c, 'happy'); say(c, '🤩', 2.5); toast('小朋友：再来一次！'); c.state = 'enter'; c.wants = c.wants.length ? c.wants : [pick(['choco', 'chips'])]; nextTarget(c); return; }
  if (c.type === 'auntie') { setMood(c, 'angry'); say(c, '😤', 3); G.rep -= 0.3; if (Math.random() < 0.55 && G.policeT < 0) { G.policeT = 12; toast('大妈：我要报警！', 'warn'); } }
  else if (c.type === 'infl') { setMood(c, 'angry'); say(c, '📸', 3); G.rep -= 0.4; G.burst += 4; banner('被拍成视频了！', '一群看热闹的要来了'); }
  else { setMood(c, 'angry'); say(c, '😠', 2.5); G.rep -= 0.2; }
  leave(c);
}
export function physCust(c, dt) {
  const b = c.phys, pv = b.obj, t = performance.now() / 1000, active = b.held || !b.rest;
  if (active) {
    c.arms[0].rotation.set(Math.sin(t * 23) * 0.8, 0, -2.3 + Math.sin(t * 17) * 0.4); c.arms[1].rotation.set(Math.cos(t * 21) * 0.8, 0, 2.3 + Math.cos(t * 19) * 0.4);
    c.legs[0].rotation.x = Math.sin(t * 20) * 0.9; c.legs[1].rotation.x = -Math.sin(t * 20) * 0.9;
  } else { c.arms[0].rotation.set(0, 0, -1.2); c.arms[1].rotation.set(0, 0, 1.2); c.legs[0].rotation.x = 0.3; c.legs[1].rotation.x = -0.2; }
  if (b.held) { c.heldT = (c.heldT || 0) + dt; if (c.heldT > 6) { c.heldT = 0; say(c, '😤'); toast(c.d.n + '挣脱了！'); dropGrab(); } }
  if (b.rest && c.daze != null) { c.daze -= dt; if (c.daze <= 0) { c.daze = null; getUp(c); return; } }
  if (c.bubbleT > 0) { c.bubbleT -= dt; c.bubble.position.copy(pv.position).y += 1.2; if (c.bubbleT <= 0) c.bubble.visible = false; }
}
// ---------- grabbing & throwing ----------
export function grabBody(b) { b.held = true; b.rest = false; b.thrown = false; unpick(b.obj); G.grab = { b }; SFX.pick(); scanVM.visible = false; }
export function grabFromSlot(s) { const it = s.items.pop(); if (!it) return; if (s.rival) { rivalHit(s.type, 1); it.userData.exp = expOf(s.type); } grabBody(looseItem(it, s.type)); }
export function grabCustomer(c) { const b = toPhysCust(c); c.heldT = 0; grabBody(b); b.c.thief = c.type === 'thief'; if (c.type === 'thief') toast('抓住小偷了！扔出门外有奖励', 'good'); }
export function dropGrab() { if (!G.grab) return; const b = G.grab.b; b.held = false; b.thrown = false; G.grab = null; scanVM.visible = !G.hold; if (b.kind === 'cust') b.c.heldT = 0; }
export function wantCharge() {
  if (G.grab) { const b = G.grab.b; if (b.tool === 'mega' || b.tool === 'gun') return false; if (b.kind === 'item' && aim && aim.k === 'cust' && aim.o.userData.c.ask === b.type) return false; return !(b.kind === 'item' && aim && aim.k === 'slot' && canAccept(aim.o.userData.slot, b.type)); }
  if (G.hold) return !(aim && aim.k === 'slot');
  return false;
}
export function doThrow() {
  const k = clamp(G.charge, 0, 1); G.charge = 0; camera.getWorldDirection(_d);
  let b;
  if (G.grab) { b = G.grab.b; dropGrab(); }
  else if (G.hold) {
    const mesh = makeBoxMesh(G.hold.type); mesh.position.copy(camera.position).addScaledVector(_d, 0.7); mesh.position.y -= 0.3; scene.add(mesh);
    b = makeBody(mesh, 'box', { type: G.hold.type, count: G.hold.count, exp: G.hold.exp, r: 0.26, bounce: 0.3 }); G.hold = null; setHold();
  }
  if (!b) return;
  let heavy = b.kind === 'cust' ? 0.8 : b.kind === 'box' ? 0.75 : (b.heavy || 1);
  if (G.upg.strong) heavy = Math.min(1.25, Math.max(heavy, 0.9) * 1.35); // 大力
  b.vel.copy(_d).multiplyScalar((3 + 15 * k) * heavy); b.vel.y += 1.5 + 2.5 * k;
  b.spin.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(4 + 10 * k);
  b.thrown = true; b.thrownByPlayer = true; b.tid = ++G.throwId; b.from = b.obj.position.clone();
  if (b.kind === 'cust' && isOut()) addWanted(b.c.rival ? 1.5 : b.c.type === 'thief' ? 0 : 1);
  if (b.kind === 'cust') { b.c.heldT = 0; if (!G.ach.first) ach('first'); if (b.c.type === 'auntie' && k > 0.5) ach('auntie'); chaos(b.c.type === 'thief' ? 0 : 8); }
  SFX.whoosh(); vm.position.z = -0.12;
}
export function updateGrab(dt) {
  if (G.charging) { G.charge = Math.min(1, G.charge + dt / 0.75); const ch = $('charge'); ch.style.display = 'block'; ch.style.setProperty('--p', (G.charge * 100).toFixed(0) + '%'); }
  else $('charge').style.display = 'none';
  if (!G.grab) return;
  const b = G.grab.b, p = b.obj.position; camera.getWorldDirection(_d);
  if (b.kind === 'cust') { const sc = b.c.d.scale || 1; _t.copy(camera.position).addScaledVector(_d, 1.55 + G.charge * -0.3); _t.y = Math.max(_t.y - 0.15, 1.0 * sc + 0.05); }
  else { _t.copy(camera.position).addScaledVector(_d, 0.85 - G.charge * 0.2); _t.y -= 0.12; }
  if (isOut()) { _t.x = clamp(_t.x, -24, 24); _t.z = clamp(_t.z, 6.9, 26.5); } else { _t.x = clamp(_t.x, -8.5, 8.5); _t.z = clamp(_t.z, -9.1, 6.2); }
  const want = _t.sub(p).multiplyScalar(14); b.vel.lerp(want, 1 - Math.exp(-18 * dt)); p.addScaledVector(b.vel, dt);
  const sway = new THREE.Quaternion().setFromEuler(_e.set(clamp(b.vel.z * 0.06, -0.6, 0.6) + (b.kind === 'cust' ? 0 : 0.2), player.yaw + (b.kind === 'cust' ? 0 : Math.PI * 0.15), clamp(-b.vel.x * 0.06, -0.6, 0.6), 'YXZ'));
  b.obj.quaternion.slerp(sway, 1 - Math.exp(-8 * dt));
}
export function updateChaos(dt) {
  G.chaos = Math.max(0, G.chaos - dt * 1.2);
  const cb = $('chaosBar'); if (cb) { cb.style.width = G.chaos.toFixed(0) + '%'; cb.parentNode.parentNode.className = G.chaos > 60 ? 'hot' : ''; }
  if (G.policeT > 0) { G.policeT -= dt; if (G.policeT <= 0) { G.policeT = -1; G.money = fromCents(toCents(G.money - 80)); G.rep -= 0.1; banner('警察来了', '扔顾客罚款 ¥80'); SFX.alarm(); } }
}

// one-time setup, called from main.js in the original start-up order
export function init() {
G.chaos = 0;
 G.ach = {};
 G.throwId = 0;
 G.chain = {};
 G.slow = 0;
 G.charge = 0;
 G.charging = false;
 G.grab = null;
 G.policeT = -1;
v4Late();
}

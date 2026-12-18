import { fromCents, toCents } from './money.js';
// staff.js — v0.9 staff: 理货员 / 收银员
import { SFX, tone } from './audio.js';
import { payFor } from './checkout.js';
import { TYPES, customers, finishCustomer, queue, removeBelt, removeFromQueue, route, say, setMood, spawnCustomer } from './customers.js';
import { pyr } from './goods.js';
import { unpick } from './physics.js';
import { nearCounter } from './player.js';
import { P } from './products.js';
import { G, S } from './state.js';
import { toast } from './ui/hud.js';
import { V, r1 } from './util.js';
import { box, scene } from './world/scene.js';
import { addToSlot, boxes, canAccept, slots, spawnBox } from './world/store.js';

// ---------- staff: 理货员 / 收银员 (daily wage, sometimes slack off → go pat them) ----------
export function spawnStaff(role) {
  if (customers.some(c => c.staff === role)) return;
  TYPES.staff = TYPES.staff || { n: '店员', sw: [0xff9f43, 0xffb347], speed: 1.7, pat: 999, wants: ['water'], cnt: [0, 0], cash: 0.5 };
  G.silent = 1; const c = spawnCustomer('staff'); G.silent = 0;
  c.npc = true; c.staff = role; c.state = 'staff'; c.wants = []; c.path = []; c.workT = 2; c.slack = 0;
  c.d = Object.assign({}, c.d, { n: role === 'cashier' ? '收银员' : '理货员' });
  c.home = role === 'cashier' ? V(-7.4, -0.9) : V(-6.2, -7.5); c.g.position.copy(c.home); c.faceA = role === 'cashier' ? Math.PI / 2 : 0;
  box(0.46, 0.4, 0.05, role === 'cashier' ? 0x5aa7e8 : 0xe5533d, 0, 0.8, 0.355, 0.02, c.g, false);
  return c;
}
export function staffRoute(from, to) {
  const inS = p => p.z < -6.1;
  if (inS(from) && inS(to)) return [to.clone()];
  if (inS(from)) return [V(-7, -7.0), V(-7, -4.9)].concat(route(V(-7, -4.9), to));
  if (inS(to)) return route(from, V(-7, -4.9)).concat([V(-7, -7.0), to.clone()]);
  return route(from, to);
}
export function staffSlack(c) { c.slack = 80; c.zT = 0; setMood(c, 'sad'); toast(c.d.n + '在偷懒……去拍拍他', 'warn'); }
export function patStaff(c) {
  if (c.slack > 0) { c.slack = 0; setMood(c, 'happy'); say(c, '😅', 1.6); toast('拍了拍' + c.d.n + '：回去干活了', 'good'); }
  else { say(c, '👍', 1.4); toast(c.d.n + '：老板放心！'); }
  SFX.click();
}
export function stockSlot(t, pref) {
  if (pref && canAccept(pref, t)) return pref;
  let empty = null;
  for (const s of slots) { if (!canAccept(s, t) || s === pyr) continue; if (s.type === t && s.items.length) return s; if (!empty) empty = s; }
  return empty;
}
export function stockerTick(c, dt) {
  if (c.path.length) return;
  const j = c.job;
  if (j && j.phase === 'box') {
    const b = j.box; if (!boxes.includes(b) || b.userData.count <= 0) { c.job = null; c.workT = 1; return; }
    const t = b.userData.type, s = stockSlot(t); if (!s) { c.job = null; c.workT = 3; return; }
    const n = Math.min(4, b.userData.count); b.userData.count -= n; if (b.userData.count <= 0) { scene.remove(b); boxes.splice(boxes.indexOf(b), 1); unpick(b); }
    c.carry = { t, n, exp: b.userData.exp }; say(c, P[t].e, 8); j.phase = 'shelf'; j.slot = s; c.path = staffRoute(c.g.position, s.stand); return;
  }
  if (j && j.phase === 'shelf') {
    const k = c.carry; let left = k.n, s = stockSlot(k.t, j.slot);
    while (left > 0 && s) { if (addToSlot(s, k.t, true, k.exp)) left--; else s = stockSlot(k.t); }
    if (left > 0) spawnBox(k.t, left, undefined, k.exp);
    S.stocked = (S.stocked || 0) + k.n - left; c.job = null; c.carry = null; c.bubble.visible = false; c.workT = 2.5; SFX.click();
    if (Math.random() < 0.1) staffSlack(c); return;
  }
  c.workT -= dt; if (c.workT > 0) return; c.workT = 2;
  for (const b of boxes) { if (b.userData.count > 0 && stockSlot(b.userData.type)) { c.job = { phase: 'box', box: b }; c.path = staffRoute(c.g.position, V(b.position.x, b.position.z + 0.55)); return; } }
  if (c.g.position.distanceTo(c.home) > 0.5) c.path = staffRoute(c.g.position, c.home);
}
export function cashierTick(c, dt) {
  if (c.cur && (c.cur.state !== 'lane2' || !customers.includes(c.cur))) c.cur = null;
  const cc = c.cur;
  if (!cc) {
    if (c.path.length) return;
    if (c.g.position.distanceTo(c.home) > 0.4) { c.path = staffRoute(c.g.position, c.home); return; }
    c.faceA = Math.PI / 2; c.workT -= dt; if (c.workT > 0) return; c.workT = 0.6;
    let take = null;
    for (let i = queue.length - 1; i >= 0; i--) {
      const q = queue[i];
      if (q.state === 'queue' && !q.path.length && i >= 1) { take = q; break; }
      if (!nearCounter() && payFor !== q && (q.state === 'queue' || (q.state === 'served' && !q.scanned))) { take = q; break; }
    }
    if (!take) return;
    if (take.state === 'served') removeBelt(take);
    removeFromQueue(take); take.state = 'lane2'; take.path = [V(-5.75, -0.9)]; take.lane2T = 2.2 + take.basket.length * 1.1; c.cur = take; say(take, '🙋', 1.2);
    return;
  }
  if (cc.path.length) return; cc.faceA = -Math.PI / 2;
  cc.lane2T -= dt; if (cc.lane2T > 0) return;
  const tot = r1(cc.basket.reduce((a, t, i) => a + P[t].price * ((cc.muls && cc.muls[i]) || 1), 0));
  G.money = fromCents(toCents(G.money + tot)); S.revenue += tot; S.lane2 = (S.lane2 || 0) + 1; tone(1320, 0.1, 'triangle', 0.08);
  finishCustomer(cc, true); c.cur = null; c.workT = 1.2;
  if (Math.random() < 0.12) staffSlack(c);
}
export function updateStaff(dt) {
  for (const c of customers) {
    if (!c.staff || c.phys) continue;
    if (c.slack > 0) {
      c.slack -= dt; c.zT = (c.zT || 0) - dt; if (c.zT <= 0) { c.zT = 2.6; say(c, '💤', 2.4); }
      c.body.position.y = 1.02; c.face.position.y = 1.24; if (c.slack <= 0) setMood(c, 'neutral'); continue;
    }
    if (c.staff === 'cashier') cashierTick(c, dt); else stockerTick(c, dt);
  }
}

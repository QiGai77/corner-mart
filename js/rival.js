// rival.js — v0.9 7-Twelve simulation: market choice, stock, prices, AI
import * as THREE from 'three';
import { TYPES, customers, queue, removeCustomer, spawnCustomer } from './customers.js';
import { pickType } from './day.js';
import { pyr } from './goods.js';
import { bodies, removeBody } from './physics.js';
import { P, lineLv, lineOpen, makeItem } from './products.js';
import { LVS, UPG, rentOf } from './shop/upgrades.js';
import { G, S } from './state.js';
import { toast } from './ui/hud.js';
import { word } from './ui/language.js';
import { V, clamp, pick, r1, rnd } from './util.js';
import { M, canvasTex, redraw, scene } from './world/scene.js';
import { drawTag, floor, itemPos, shelfAccept, slots } from './world/store.js';
import { RIVAL_DOOR, fakeSignActive, makeProp, rivalSignTex, tubeActive } from './world/street.js';

// ===================== v0.9 RIVAL: 7-Twelve is a real store =====================
// He runs the same catalogue on the same scale as you: his own stock, prices, cash, 口碑, level and upgrades.
// Street shoppers pick a store by score (口碑 / 价格 / 有没有货 / 排队 / 招揽 / 离哪边近); sabotage hits his real numbers.
export const RV_SHELF = () => 30 + 8 * (RV.lv - 1);
                 // units of each product he keeps on the shelf
export const RV_PRI = ['ad', 'deco', 'freezer', 'alarm', 'lane2', 'member', 'selfpay', 'neon', 'belt'];
export function newRival() {
  const price = {}, stock = {}; for (const k in P) { price[k] = r1(P[k].mkt * 0.95); stock[k] = 0; }
  return { money: 2200, rep: 3.8, lv: 2, upg: { ad: 1 }, clerks: 1, price, stock, sold: {}, soldY: {}, below: {}, dayRev: 0, dayCost: 0, dayCust: 0, dayLost: 0, dayMess: 0, repHit: 0, promo: null, debtDays: 0, dead: false, bossOut: 0, inside: [], dirty: true, wars: 0 };
}
export let RV;
export function setRV(v) { RV = v; }
export const rLineOpen = t => !P[t].impulse && RV.lv >= lineLv(t) && (t !== 'ice' || !!RV.upg.freezer);
export function rivalFillStart() { const cap = RV_SHELF(); for (const t in P) if (rLineOpen(t)) RV.stock[t] = cap; RV.dirty = true; }
export function drawRivalSign() {
  if (!rivalSignTex) return;
  redraw(rivalSignTex, g => {
    const dead = RV.dead; g.fillStyle = dead ? '#9AA2A8' : '#2E7D4F'; g.beginPath(); g.roundRect(4, 4, 504, 120, 20); g.fill(); g.lineWidth = 8; g.strokeStyle = '#3B2A20'; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (dead) { g.fillStyle = '#FFF6E6'; g.font = '900 70px sans-serif'; g.fillText('旺铺招租', 256, 68); return; }
    g.fillStyle = '#FF8A3D'; g.font = '900 74px sans-serif'; g.fillText('7-Twelve', 236, 66);
    g.fillStyle = '#FFE9A8'; g.font = '900 26px sans-serif'; g.fillText('Lv' + RV.lv, 460, 34);
  });
}
// his shelves mirror his stock: each product gets a run of slots, filled in proportion to what he has
export function rivalShelves() {
  RV.dirty = false;
  const rs = slots.filter(s => s.rival); if (!rs.length) return;
  const lines = RV.dead ? [] : Object.keys(P).filter(t => shelfAccept(t) && rLineOpen(t));
  const per = lines.length ? Math.max(1, Math.floor(rs.length / lines.length)) : 0, cap = RV_SHELF();
  rs.forEach((s, i) => {
    if (!per) { rivalFill(s, null, 0); return; }
    const li = Math.min(Math.floor(i / per), lines.length - 1), t = lines[li], j = i - li * per;
    const units = RV.stock[t] / cap * per * 4; rivalFill(s, t, clamp(Math.round(units - j * 4), 0, 4));
  });
}
export function rivalFill(s, t, n) {
  if (s.type !== t) { while (s.items.length) scene.remove(s.items.pop()); s.type = t; drawTag(s); }
  if (!t) return;
  while (s.items.length > n) scene.remove(s.items.pop());
  while (s.items.length < n) { const it = makeItem(t, 1e9); it.position.copy(itemPos(s, s.items.length)); it.rotation.y = Math.atan2(s.normal.x, s.normal.z); scene.add(it); s.items.push(it); }
}
export const rivalUnit = () => { const n = Math.max(1, Object.keys(P).filter(t => shelfAccept(t) && rLineOpen(t)).length); return RV_SHELF() / (Math.max(1, Math.floor(36 / n)) * 4); };
// your sabotage: knocked / grabbed goods off his shelf are gone from his real stock
export function rivalHit(t, k, mess) {
  if (!t || RV.dead) return; RV.stock[t] = Math.max(0, RV.stock[t] - Math.round(k * rivalUnit()));
  if (mess) { RV.dayMess += k; RV.repHit += 0.008 * k; } RV.dirty = true;
}
export function rivalBossAway() { const b = G.rival; return RV.bossOut > 0 || !b || !customers.includes(b) || b.state !== 'rhome'; }
export function rivalLanes() { return Math.max(0.5, 1 + RV.clerks + (RV.upg.lane2 ? 1 : 0) + (RV.upg.selfpay ? 0.5 : 0) - (rivalBossAway() ? 0.6 : 0)); }
export function rivalQueue() { RV.inside = RV.inside.filter(x => x > G.time); return Math.max(0, RV.inside.length - Math.round(2.5 * rivalLanes())); }
export function rsignActive() { return bodies.some(b => b.tool === 'rsign' && b.rest && Math.hypot(b.obj.position.x - RIVAL_DOOR.x, b.obj.position.z - RIVAL_DOOR.z) < 4); }
export function bananaAtRival() { return bodies.some(b => b.tool === 'banana' && b.rest && Math.hypot(b.obj.position.x - RIVAL_DOOR.x, b.obj.position.z - RIVAL_DOOR.z) < 3.5); }
export const myHas = t => slots.some(s => !s.rival && s.type === t && s.items.length);
// ---------- how a shopper picks a store ----------
export const BETA = 0.65;
export function storeScores(wants, side) {
  let mi = 0, ri = 0, ma = 0, ra = 0;
  for (const t of wants) { mi += P[t].price / P[t].mkt; ri += (RV.price[t] || P[t].mkt) / P[t].mkt; if (lineOpen(t) && myHas(t)) ma++; if (rLineOpen(t) && RV.stock[t] > 0) ra++; }
  const n = wants.length || 1; mi /= n; ri /= n; ma /= n; ra /= n;
  const f = {
    rep: [0.6 * (G.rep - 3), 0.6 * (RV.rep - 3)],
    price: [-2.4 * (mi - 1) * (G.upg.haggle ? 0.75 : 1), -2.4 * (ri - 1)],
    stock: [1.6 * ma, 1.6 * ra],
    queue: [-0.14 * queue.length, -0.14 * rivalQueue()],
    promo: [(G.upg.ad ? 0.25 : 0) + (tubeActive() ? 0.4 : 0) - (G.poster ? 0.45 : 0) + (pyr && pyr.items.length >= 8 ? 0.15 : 0),
      (RV.upg.ad ? 0.25 : 0) + (RV.promo === 'flyer' ? 0.3 : 0) + (rsignActive() ? 0.4 : 0) - (fakeSignActive() ? 0.9 : 0) - (bananaAtRival() ? 0.3 : 0) - 0.03 * Math.min(RV.dayMess, 20)],
    store: [0.2 * (G.lv - 1) + (G.upg.member ? 0.3 : 0) + (G.upg.neon ? 0.35 : 0), 0.2 * (RV.lv - 1) + (RV.upg.member ? 0.3 : 0) + (RV.upg.neon ? 0.35 : 0)],
    side: [side === 'near' ? 0.3 : 0, side === 'far' ? 0.3 : 0],
  };
  let me = 0, rv = 0; for (const k in f) { me += f[k][0]; rv += f[k][1]; }
  return { me, rv, f };
}
export function pMe(wants, side) { if (!G.open) return 0; if (RV.dead) return 1; const s = storeScores(wants, side); return 1 / (1 + Math.exp(BETA * (s.rv - s.me))); }
export function genWants(type) {
  const d = TYPES[type], w = [], n = Math.floor(rnd(d.cnt[0], d.cnt[1] + 1));
  for (let i = 0; i < Math.max(1, n); i++) w.push(pick(d.wants));
  if (G.event === 'rain' && type !== 'thief' && Math.random() < 0.6) w.push(pick(['noodle', 'coffee']));
  const ok = w.filter(t => lineOpen(t) || (!RV.dead && rLineOpen(t))); return ok.length ? ok : [pick(['water', 'chips', 'cola'])];
}
export // the store holds more shoppers as it grows (扩建 adds aisle room: +1 per level)
const storeFull = () => customers.filter(c => !c.ped && !c.npc).length >= 11 + (G.lv - 1);
const LEAK_COPY = {
  stock: ['缺货', 'Out of stock', '你家缺货，我去对面找找。', 'You’re out of stock. I’ll check across the street.', '先补最常缺的货。', 'Restock the items people most often miss.'],
  price: ['价格', 'Price', '对面便宜一点，我去那边。', 'It’s cheaper across the street.', '先挑一件热卖品试调价。', 'Try repricing one popular item.'],
  queue: ['排队', 'Queue', '排队好长，我先去对面。', 'That queue is long. I’ll try next door.', '先清收银台的队，忙不过来再加员工。', 'Clear the checkout line or hire help.'],
  rep: ['口碑', 'Reputation', '隔壁街坊都说对面不错。', 'The neighbours recommend the other shop.', '找对零钱、清理临期架上的过期货。', 'Get change right and clear expired food.'],
  promo: ['宣传', 'Promotion', '对面门口在搞活动。', 'They’re running a promotion across the street.', '试试发传单或摆一个堆头。', 'Try handing out flyers or building a display.'],
  store: ['店铺设施', 'Store upgrades', '对面店里东西多，我去看看。', 'That shop has more to offer. I’ll have a look.', '升级前先看当前客流和现金。', 'Check foot traffic and cash before upgrading.'],
  side: ['离得近', 'Distance', '我正好在对面这边。', 'I’m already on this side of the street.', '不必为这类客人降价。', 'No need to cut prices for this.'],
  other: ['随手选店', 'Personal choice', '今天想换家店逛逛。', 'I feel like trying the other shop today.', '不是每一次流失都有经营问题。', 'Not every lost shopper needs a fix.'],
};
function logLeak(key) {
  S.leaks ??= {};
  S.leaks[key] = (S.leaks[key] || 0) + 1;
}
export function leakReceipt() {
  const ranks = Object.entries(S.leaks || {}).sort((a,b) => b[1] - a[1]).slice(0,3);
  if (!ranks.length) return '';
  return `<section class="leakSlip"><h4>${word('街坊去哪了','Where did they go?')}</h4><p>${word('去对面的顾客 · 按当时最明显的差距估算','Shoppers who chose the rival, grouped by the largest observed disadvantage')}</p><ul>${ranks.map(([key, n]) => `<li><span>${word(LEAK_COPY[key][0], LEAK_COPY[key][1])}</span><b>${n}</b></li>`).join('')}</ul><p>${word(LEAK_COPY[ranks[0][0]][4], LEAK_COPY[ranks[0][0]][5])}</p></section><div class="dash"></div>`;
}
export function marketShopper() {
  const type = pickType(), wants = genWants(type), side = Math.random() < 0.5 ? 'near' : 'far';
  // Use the same decision and traffic cap as before. Attribute only while open.
  const full = storeFull(), chooseUs = Math.random() < pMe(wants, side);
  if (chooseUs && !full) { spawnCustomer(type, wants); return; }
  if (chooseUs && full) S.full = (S.full || 0) + 1;
  if (RV.dead) return;
  let key = null;
  if (G.open) {
    if (chooseUs && full) key = 'queue';
    else {
      const { f } = storeScores(wants, side);
      const largest = Object.entries(f).sort((a,b) => (b[1][1] - b[1][0]) - (a[1][1] - a[1][0]))[0];
      key = largest[1][1] - largest[1][0] > .001 ? largest[0] : 'other';
    }
    logLeak(key);
  }
  const shopper = rivalWalkIn(type, wants, side);
  if (shopper && key && side === 'near' && performance.now() - (G.lastLeakToast ?? -Infinity) >= 13000) {
    G.lastLeakToast = performance.now();
    const [,,zh,en] = LEAK_COPY[key];
    toast(word('街坊：' + zh, 'Shopper: ' + en));
  }
}
// The sale still happens as the shopper reaches the rival's door.
export function rivalWalkIn(type, wants, side) {
  if (customers.filter(c => c.rvisit).length >= 7) { rivalVisit(type, wants); return; }
  G.silent = 1; const c = spawnCustomer(type); G.silent = 0;
  c.npc = true; c.passer = true; c.rvisit = wants; c.state = 'rvisit'; c.wants = []; c.ask = null;
  const x = pick([-1, 1]) * rnd(5, 13);
  if (side === 'far') { c.g.position.set(x, 0, rnd(17.1, 17.8)); c.path = [V(1, 17.5), V(1, 19.6)]; }
  else { c.g.position.set(x, 0, rnd(7.8, 8.8)); c.path = [V(1.5, 8.6), V(1.5, 13), V(1, 17.4), V(1, 19.6)]; }
  return c;
}
export function rivalVisit(type, wants, viaCross) {
  if (RV.dead) return;
  RV.dayCust++;
  const q = rivalQueue();
  if (q > 2 && Math.random() < 0.25 * (q - 2)) { RV.dayLost++; RV.repHit += 0.01; crossOver(type, wants); return; }
  RV.inside.push(G.time + 40);
  if (type === 'thief') { for (const t of wants) if (RV.stock[t] > 0 && !(RV.upg.alarm && Math.random() < 0.6)) RV.stock[t]--; RV.dirty = true; return; }
  let got = 0; const missed = [], sens = TYPES[type].sens || 1;
  for (const t of wants) {
    if (!rLineOpen(t) || RV.stock[t] <= 0) { missed.push(t); continue; }
    const ratio = RV.price[t] / P[t].mkt;
    if (ratio > 1.1 && Math.random() < (ratio - 1.1) * 1.8 * sens) { missed.push(t); continue; }
    const n = ratio < 0.85 && RV.stock[t] > 1 && Math.random() < 0.45 ? 2 : 1;
    RV.stock[t] -= n; RV.sold[t] = (RV.sold[t] || 0) + n; got += n; const rev = RV.price[t] * n; RV.dayRev += rev; RV.money += rev;
  }
  RV.dirty = true;
  if (!got) { RV.dayLost++; RV.repHit += 0.008; }
  if (missed.length && !viaCross) crossOver(type, missed);
}
// his shelves empty or prices high → some walk over to you
export function crossOver(type, wants) {
  if (!G.open || RV.dead || type === 'thief' || storeFull()) return;
  const av = wants.filter(t => lineOpen(t) && myHas(t)); if (!av.length || Math.random() > 0.5) return;
  const c = spawnCustomer(type, av, 'cross'); S.crossIn = (S.crossIn || 0) + 1;
  if (!G.crossToastT || performance.now() - G.crossToastT > 45000) { G.crossToastT = performance.now(); toast('对面缺货/太贵，有客人过马路来你家了', 'good'); }
  return c;
}
// ---------- his daily routine ----------
export const lastShare = () => G.hist.length ? G.hist[G.hist.length - 1].sh / 100 : 0.35;
export function laterToast(t, kind, ms) { setTimeout(() => { if (G.started && !G.opening) toast(t, kind); }, ms || 3000); }
export function rivalMorning() {
  if (RV.dead) { RV.dirty = true; return; }
  const myShare = lastShare();
  Object.assign(RV, { dayRev: 0, dayCost: 0, dayCust: 0, dayLost: 0, dayMess: 0, repHit: 0, inside: [], bossOut: 0 });
  for (const t of ['bread', 'milk', 'egg']) if (RV.stock[t] > 0) RV.stock[t] = Math.floor(RV.stock[t] * 0.85); // his stale goods
  if (RV.money < 300 && RV.clerks > 0) { RV.clerks = 0; laterToast('对面老板把店员辞退了，一个人看店', 'good', 4200); }
  else if (RV.money > 2200 && RV.clerks < 1) { RV.clerks = 1; laterToast('对面又请回了店员', 'warn', 4200); }
  // prices: undercut you when he is losing, creep back up when he is winning; never below cost for long
  for (const t in P) {
    if (P[t].impulse) continue;
    const cost = P[t].cost, mine = P[t].price; let p = RV.price[t];
    const floor = RV.money > 1200 && myShare > 0.55 ? cost * 0.9 : cost * 1.1;
    if (myShare > 0.45 && mine < p) p = Math.max(floor, mine - 0.3);
    else if (myShare < 0.4) p = Math.min(P[t].mkt * 1.05, p + 0.3);
    if (p < cost) { RV.below[t] = (RV.below[t] || 0) + 1; if (RV.below[t] > 2) { p = cost * 1.15; RV.below[t] = 0; RV.wars++; } } else RV.below[t] = 0;
    RV.price[t] = r1(p);
  }
  const war = Object.keys(P).filter(t => !P[t].impulse && RV.price[t] < P[t].price - 0.05 && RV.price[t] < P[t].mkt * 0.9).length;
  if (war >= 3) laterToast('对面打价格战：' + war + ' 样商品比你便宜，去对手页看看', 'warn', 5200);
  // restock to yesterday's demand (+ cushion)
  const cap = RV_SHELF();
  for (const t in P) {
    if (!rLineOpen(t)) continue;
    const want = Math.min(cap, Math.max(12, Math.round((RV.soldY[t] || 10) * 1.4) + 6));
    let need = Math.min(want - RV.stock[t], Math.floor((RV.money - 150) / P[t].cost)); if (need <= 0) continue;
    RV.stock[t] += need; RV.money -= need * P[t].cost; RV.dayCost += need * P[t].cost;
  }
  rivalShop();
  RV.promo = null; for (const b of bodies.slice()) if (b.tool === 'rsign') removeBody(b);
  if (RV.money > 300 && Math.random() < (myShare > 0.5 ? 0.6 : 0.25)) {
    RV.promo = RV.lv >= 2 && Math.random() < 0.5 ? 'sign' : 'flyer'; RV.money -= 40; RV.dayCost += 40;
    if (RV.promo === 'sign') { placeRsign(); laterToast('对面门口立了块「全场5折」假打折牌——扔走它', 'warn', 6000); }
    else laterToast('对面今天在街上发传单抢客', 'warn', 6000);
  }
  RV.soldY = RV.sold; RV.sold = {}; RV.dirty = true; drawRivalSign();
}
export function rivalShop() {
  const reserve = 1300;
  for (let guard = 0; guard < 1; guard++) { // at most one big purchase a day
    const nx = LVS[RV.lv + 1];
    if (nx && RV.rep >= nx.rep && RV.money >= nx.cost + reserve) { RV.money -= nx.cost; RV.dayCost += nx.cost; RV.lv++; laterToast(word('对面 7-Twelve 升到 Lv' + RV.lv + '（' + nx.st + '）', '7-Twelve upgraded to Lv' + RV.lv), 'warn', 3800); continue; }
    const u = RV_PRI.map(id => UPG.find(x => x.id === id)).find(u => !RV.upg[u.id] && u.lv <= RV.lv && RV.money >= u.cost + reserve);
    if (!u) break;
    RV.money -= u.cost; RV.dayCost += u.cost; RV.upg[u.id] = 1; if (u.id === 'deco') RV.rep = Math.min(5, RV.rep + 0.3);
    if (u.id === 'freezer' || u.id === 'lane2') RV.dirty = true;
    laterToast('对面装了「' + u.n + '」', 'warn', 3400);
  }
}
export function rivalEvening() {
  if (RV.dead) return;
  const rent = rentOf(RV.lv, G.day) + 40, wage = RV.clerks * 60 + (RV.upg.lane2 ? 70 : 0); // +¥40/天 加盟管理费
  RV.money -= rent + wage; RV.dayCost += rent + wage;
  const lostR = RV.dayCust ? RV.dayLost / RV.dayCust : 0;
  // his 口碑 drifts toward what his store deserves (level, decor, how many shoppers he lets down), minus your sabotage
  const target = 3.7 + 0.12 * (RV.lv - 2) + (RV.upg.deco ? 0.3 : 0) + (RV.upg.neon ? 0.2 : 0) - 2 * lostR;
  RV.rep = clamp(RV.rep + (target - RV.rep) * 0.15 - RV.repHit, 0.5, 5);
  RV.debtDays = RV.money < 0 ? RV.debtDays + 1 : 0;
}
export function applyRivalDead() {
  RV.dead = true; drawRivalSign(); rivalShelves();
  for (const b of bodies.slice()) if (b.tool === 'rsign') removeBody(b);
  if (G.rival && customers.includes(G.rival)) removeCustomer(G.rival); G.rival = null;
}
// his fake sale sign: stands at his door and pulls customers until you throw it away
export const RSIGN_MESH = g => {
  const bd = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.48, 0.04), M(0x2e7d4f)); bd.position.y = 0.25; g.add(bd);
  const tx = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.42), new THREE.MeshBasicMaterial({ map: canvasTex(256, 154, c => { c.fillStyle = '#2E7D4F'; c.fillRect(0, 0, 256, 154); c.fillStyle = '#FFE27A'; c.font = '900 60px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('全场5折', 128, 60); c.fillStyle = '#FF8A3D'; c.font = '900 28px sans-serif'; c.fillText('7-Twelve →', 128, 122); }) }));
  tx.position.set(0, 0.25, 0.025); g.add(tx); const t2 = tx.clone(); t2.rotation.y = Math.PI; t2.position.z = -0.025; g.add(t2);
  const pl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.05), M(0xc99a62)); pl.position.y = -0.3; g.add(pl);
};
export function placeRsign() { const b = makeProp(RSIGN_MESH, '对面的假打折牌', new THREE.Vector3(2.7, 0.6, 17.5), { r: 0.3, heavy: 0.7, bounce: 0.15 }); b.tool = 'rsign'; b.rest = true; }
export function shareNow() { const a = S.cust || 0, b = RV.dead ? 0 : RV.dayCust; return a + b ? a / (a + b) : null; }

// one-time setup, called from main.js in the original start-up order
export function init() {
  RV = newRival();
}

// interact.js — aiming, prompts, primary / interact actions
import * as THREE from 'three';
import { lineCents } from './money.js';
import { openingRestock, stopOpeningPrank } from './opening.js';
import { SFX } from './audio.js';
import { openPay, payFor } from './checkout.js';
import { KN, TT, isTouch, stripEmo } from './copy.js';
import { catchThief, customers, say, setMood, tmpV } from './customers.js';
import { tween } from './fx.js';
import { LIFE, fulfill, makePuddle, pyr, slotNote } from './goods.js';
import { dropGrab, grabBody, grabCustomer, grabFromSlot, removeBody, unpick } from './physics.js';
import { blocked, player } from './player.js';
import { P } from './products.js';
import { patStaff } from './staff.js';
import { G, S } from './state.js';
import { banner, toast } from './ui/hud.js';
import { icoSvg } from './ui/icons.js';
import { openPC } from './ui/pc.js';
import { nextTut } from './ui/tutorial.js';
import { $, V, fmt, r1 } from './util.js';
import { holdVM, scanVM, showLaser } from './viewmodel.js';
import { badMat, camera, glowMat, hiddenMat, pickables, scene } from './world/scene.js';
import { addToSlot, boxes, canAccept, drawOpen, drawReg, makeBoxMesh, priceOf, slotLocked, slots, spawnBox } from './world/store.js';
import { addWanted, dismount, hydrant, rideCart, useGun, useMega } from './world/street.js';

// ---------- aiming ----------
export const ray = new THREE.Raycaster();
 export let aim = null;
export function findKind(o) { while (o) { if (o.userData && o.userData.kind) return o; o = o.parent; } return null; }
export function updateAim() {
  ray.setFromCamera({ x: 0, y: 0 }, camera); ray.far = 4;
  const hits = ray.intersectObjects(pickables, true); aim = null;
  for (const h of hits) {
    const o = findKind(h.object); if (!o) continue; const k = o.userData.kind;
    if (k === 'cust' && (G.hold || (G.grab && !(G.grab.b.kind === 'item' && o.userData.c.ask)) || o.userData.c.phys && !o.userData.c.phys.rest || h.distance > 2.7)) continue;
    if (G.grab && o.userData.body === G.grab.b) continue;
    if (h.distance > (k === 'pc' || k === 'sign' ? 3.2 : 2.8)) break;
    if (k === 'belt' && o.userData.scanned) continue;
    aim = { o, k, d: h.distance, p: h.point }; break;
  }
  for (const s of slots) if (s.hit.material !== hiddenMat) s.hit.material = hiddenMat;
  let txt = '', hot = !!aim;
  // ctx drives the context-sensitive touch buttons (label of the red / grab buttons, which extras are shown)
  const ctx = { act: '', actSub: '', grab: '', price: false, disc: false };
  const A = KN.act(), Gk = KN.grab(), dropTip = TT(' · E 放下', ' · 「抓/用」放下');
  if (aim) {
    const u = aim.o.userData;
    if (aim.k === 'belt') { txt = '[' + A + '] 扫码 ' + P[u.type].e + P[u.type].n; if (!G.hold) ctx.act = '扫码'; }
    else if (aim.k === 'slot') {
      const s = u.slot;
      if (slotLocked(s)) { txt = s.lockUpg ? '要先装冷冻柜' : '扩建中 · 店铺 Lv' + s.lockLv + ' 开放'; hot = false; }
      else if (s.rival) { txt = s.type && s.items.length ? '[' + Gk + '] 顺走对面的 ' + P[s.type].n + ' · 他卖 ' + fmt(priceOf(s.type, true)) : '对面的货架' + (s.type ? ' · ' + P[s.type].n + '卖光了' : ''); if (s.type && s.items.length && !G.hold) ctx.grab = '顺走'; }
      else if (G.hold) { const ok = canAccept(s, G.hold.type); s.hit.material = ok ? glowMat : badMat; txt = ok ? '[' + A + '] 上架 ' + P[G.hold.type].n : (s.items.length >= s.cap ? '这格满了' : (s.accept(G.hold.type) ? '这格放着别的商品' : '这里放不了' + P[G.hold.type].n)); if (ok) ctx.act = '上架'; }
      else if (s.type && s.items.length) { txt = '[' + Gk + '] 拿起 ' + P[s.type].n + ' · ' + fmt(P[s.type].price) + ' · 库存 ' + s.items.length + TT(' · R 调价', '') + slotNote(s); ctx.grab = '拿起'; }
      else if (s.type) txt = P[s.type].n + ' 卖光了 · ' + fmt(P[s.type].price) + TT(' · R 调价', ' · 可调价');
      else { txt = '空货位 · 去后屋电脑进货'; hot = false; }
      if (s.type && !G.hold && !s.rival && !slotLocked(s)) { ctx.price = true; ctx.disc = !!LIFE[s.type]; }
    }
    else if (aim.k === 'cust' && u.c.staff) { const c = u.c; txt = '[' + Gk + '] 拍拍' + c.d.n + (c.slack > 0 ? '（在偷懒！）' : ''); ctx.grab = '拍拍'; }
    else if (aim.k === 'cust') { const c = u.c; txt = '[' + Gk + '] 拎起' + c.d.n + (c.ask ? '（想要' + P[c.ask].n + '）' : '') + (c.type === 'thief' && c.basket.length ? '（他兜里有赃物！）' : ''); ctx.grab = '拎起'; }
    else if (aim.k === 'loose') { txt = G.hold ? '先放下箱子' : u.body && u.body.cart ? '[' + Gk + '] 坐进购物车' + TT('（W 冲，Shift 加速）', '（摇杆冲，推到底加速）') : '[' + Gk + '] 捡起 ' + (P[u.type] ? P[u.type].n : u.name); if (!G.hold) ctx.grab = u.body && u.body.cart ? '坐车' : '捡起'; }
    else if (aim.k === 'box') { txt = G.hold ? '手上已经有箱子了' : '[' + Gk + '] 拿起 ' + P[u.type].e + P[u.type].n + ' 箱（' + u.count + '件）'; if (!G.hold) ctx.grab = '抱箱'; }
    else if (aim.k === 'hydrant') { txt = hydrant.t > 0 ? '正在喷水' : '[' + Gk + '] 踢一脚消防栓'; if (hydrant.t <= 0) ctx.grab = '踢'; }
    else if (aim.k === 'poster') { txt = '[' + Gk + '] 撕掉差评海报'; ctx.grab = '撕掉'; }
    else if (aim.k === 'pc') { txt = '[' + Gk + '] 使用电脑 · 进货 / 升级 / 恶搞道具'; ctx.grab = '用电脑'; }
    else if (aim.k === 'sign') { txt = G.closedForDay ? '今天已打烊' : '[' + Gk + '] ' + (G.open ? '翻牌：暂停营业' : '翻牌：开门营业'); if (!G.closedForDay) ctx.grab = G.open ? '关门' : '开门'; }
    else if (aim.k === 'register') { txt = payFor ? '[' + Gk + '] 继续收款' : '收银机'; if (payFor) ctx.grab = '收款'; }
  } else if (G.hold) txt = TT('[左键] 按住蓄力扔箱子 · E 放下', '[按住红键] 蓄力扔箱子 · 「抓/用」放下');
  if (G.hold && !ctx.act) { ctx.act = '扔'; ctx.actSub = '按住蓄力'; }
  if (G.hold && !ctx.grab) ctx.grab = '放下';
  if (G.grab) { const gb = G.grab.b, sl = aim && aim.k === 'slot' ? aim.o.userData.slot : null; ctx.grab = '放下'; ctx.price = ctx.disc = false;
    if (gb.tool === 'mega') { txt = '[' + A + '] 大喊“全场半价！”' + dropTip; ctx.act = '喊话'; } else if (gb.tool === 'gun') { txt = '[' + A + '] 滋水' + dropTip; ctx.act = '滋水'; } else
    if (gb.kind === 'item' && aim && aim.k === 'cust' && aim.o.userData.c.ask === gb.type) { txt = '[' + A + '] 递给他 ' + P[gb.type].n; ctx.act = '递给他'; }
    else if (gb.kind === 'item' && sl && canAccept(sl, gb.type)) { sl.hit.material = glowMat; txt = '[' + A + '] 放回货架 ' + P[gb.type].n; ctx.act = '放回'; }
    else { const who = gb.kind === 'cust' ? '出去' : ''; txt = TT('[左键] 按住蓄力 扔' + who + ' · E/右键 放下', '[按住红键] 蓄力扔' + who + ' · 「抓/用」放下'); ctx.act = '扔'; ctx.actSub = '按住蓄力'; } hot = true; }
  if (G.ride) { ctx.grab = '下车'; ctx.act = ''; }
  G.ctx = ctx;
  if (txt !== G.lastPrompt) { G.lastPrompt = txt; const mm = txt.match(/^\[(.+?)\]\s*(.*)$/);
    const kc = !mm || !isTouch() ? '' : /红键/.test(mm[1]) ? 'kAct' : mm[1] === '抓/用' ? 'kGrab' : 'kSm';
    $('promptTxt').innerHTML = mm ? `<kbd class="${kc}">${mm[1]}</kbd><span></span>` : '<span></span>'; $('promptTxt').lastChild.textContent = stripEmo(mm ? mm[2] : txt); const pr = $('prompt'); pr.classList.remove('swing'); void pr.offsetWidth; if (txt) pr.classList.add('swing'); }
  $('prompt').style.opacity = txt ? 1 : 0;
  $('cross').className = hot ? 'hot' : '';
}
export function primary() {
  if (G.grab) { const gb = G.grab.b; if (gb.tool === 'mega') { useMega(); return; } if (gb.tool === 'gun') { useGun(); return; } if (gb.kind === 'item' && aim && aim.k === 'cust' && aim.o.userData.c.ask === gb.type) { fulfill(aim.o.userData.c, gb, 'hand'); return; } if (gb.kind === 'item' && aim && aim.k === 'slot' && addToSlot(aim.o.userData.slot, gb.type, true, gb.exp, gb.disc)) { if (gb.openingCan && aim.o.userData.slot === pyr) openingRestock(); removeBody(gb); G.grab = null; scanVM.visible = !G.hold; SFX.click(); } return; }
  if (!aim) return; const u = aim.o.userData;
  if (aim.k === 'belt' && !G.hold) {
    const it = aim.o, c = u.c; if (c.state !== 'served') return;
    showLaser(aim.d, aim.p); scanItem(it, c);
    if (G.upg.scan) { const nx = c.belt.find(x => !x.userData.scanned); if (nx) setTimeout(() => { if (c.state === 'served' && !nx.userData.scanned) scanItem(nx, c); }, 110); } // 快手扫码
  } else if (aim.k === 'belt' && G.hold) toast(TT('先把箱子放下（E）再扫码', '先点「放下」把箱子放下再扫码'));
  else if (aim.k === 'slot' && G.hold) {
    const s = u.slot;
    if (addToSlot(s, G.hold.type, true, G.hold.exp)) {
      SFX.click(); G.hold.count--; G.placed = (G.placed || 0) + 1;
      if (G.hold.count <= 0) { G.hold = null; setHold(); toast('📦 空箱已压扁回收'); } else setHold();
    } else SFX.bad();
  }
}
export function scanItem(it, c) {
  const u = it.userData; u.scanned = true; unpick(it); SFX.beep();
  c.totalCents = (c.totalCents ?? 0) + lineCents(P[u.type].price, u.mul ?? 1); c.total = c.totalCents / 100; c.scanned++; drawReg(c.total, c.scanned + '/' + c.belt.length);
  const from = it.position.clone(), to = V(-5.75, 1.6).setY(1.07);
  tween(0.3, k => { it.position.lerpVectors(from, to, k); it.position.y += Math.sin(k * Math.PI) * 0.15; }, () => scene.remove(it));
  if (c.scanned === c.belt.length) setTimeout(() => { if (c.state === 'served' && !payFor) openPay(c); }, 450);
}
export function interact() {
  if (G.ride) { dismount(); return; }
  if (G.grab) { dropGrab(); return; }
  if (aim) {
    const u = aim.o.userData;
    if (aim.k === 'cust' && u.c.staff) { patStaff(u.c); return; }
    if (aim.k === 'cust' && !G.hold) { grabCustomer(u.c); return; }
    if (aim.k === 'loose' && u.body && u.body.cart && !G.hold) { rideCart(u.body); return; }
    if (aim.k === 'hydrant') { if (hydrant.t <= 0) { hydrant.t = 8; hydrant.id = ++G.throwId; makePuddle(4.6, 9.0, 0x9fdcff); addWanted(0.8); SFX.thud(); toast('消防栓喷水啦！'); } return; }
    if (aim.k === 'poster') { G.poster.forEach(o => { scene.remove(o); unpick(o); }); G.poster = null; SFX.click(); toast('差评海报撕掉了', 'good'); return; }
    if (aim.k === 'loose' && !G.hold) { grabBody(u.body); return; }
    if (aim.k === 'slot' && !G.hold && u.slot.items.length) { grabFromSlot(u.slot); return; }
    if (aim.k === 'box' && !G.hold) {
      G.hold = { type: u.type, count: u.count, exp: u.exp, melt: u.melt || 0 }; scene.remove(aim.o); boxes.splice(boxes.indexOf(aim.o), 1); pickables.splice(pickables.indexOf(aim.o), 1);
      SFX.pick(); setHold(); return;
    }
    if (aim.k === 'pc') { openPC('order'); return; }
    if (aim.k === 'sign') { toggleOpen(); return; }
    if (aim.k === 'register' && payFor) { openPay(payFor); return; }
  }
  if (G.hold) {
    const f = V(-Math.sin(player.yaw), -Math.cos(player.yaw)), p = player.pos.clone().addScaledVector(f, 0.8);
    if (blocked(p.x, p.z, 0.2)) { toast('这里放不下'); return; }
    p.y = 0.2; const b = spawnBox(G.hold.type, G.hold.count, p, G.hold.exp); b.rotation.y = player.yaw; G.hold = null; setHold(); SFX.pick();
  }
}
export let holdBoxMesh = null;
export function setHold() {
  scanVM.visible = !G.hold && !G.grab; holdVM.visible = !!G.hold;
  if (holdBoxMesh) holdVM.remove(holdBoxMesh);
  if (G.hold) { holdBoxMesh = makeBoxMesh(G.hold.type); holdBoxMesh.rotation.set(0.15, 0.2, 0); holdVM.add(holdBoxMesh); const hd = $('hold'); hd.style.display = 'block';
    let pips = ''; for (let i = 0; i < 12; i++) pips += `<i class="${i < G.hold.count ? 'f' : ''}"></i>`;
    hd.innerHTML = `<div class="kt">${icoSvg(G.hold.type)}<div><small>手上</small><b>${P[G.hold.type].n} ×${G.hold.count}</b></div><div class="pips">${pips}</div></div>`; }
  else $('hold').style.display = 'none';
}
export function shout() {
  const f = new THREE.Vector3(); camera.getWorldDirection(f);
  const loud = G.upg.loud, range = loud ? 14 : 8; let best = null, bd = loud ? 0.8 : 0.9;
  for (const c of customers) {
    if (c.state === 'leave' || c.phys || c.staff || c.rvisit || c.xriv) continue;
    tmpV.copy(c.g.position).setY(1.2).sub(camera.position); const dist = tmpV.length();
    // The first prank is deliberately playable from behind the counter.
    if (c.rival && G.opening?.phase === 'approach' && c.state === 'rgo' && dist <= 13 &&
        dist > 0 && tmpV.dot(f) / dist > 0.84 && stopOpeningPrank(c)) { SFX.good(); return; }
    if (dist > range) continue;
    const dt = tmpV.normalize().dot(f); if (dt > bd) { bd = dt; best = c; }
  }
  if (best && stopOpeningPrank(best)) { SFX.good(); return; }
  toast(loud ? '🗣️ 站——住——！' : '🗣️ 站住！');
  SFX.bad();
  if (loud) { let n = 0; for (const c of customers) if (c.chaser && !c.phys && c.g.position.distanceTo(player.pos) < range) { c.frozen = 3; say(c, '😨', 2); n++; } if (n) toast(n + ' 个大妈被你吼愣住了', 'good'); if (best && best.chaser) return; }
  if (!best) return;
  if (best.type === 'thief' && best.basket.length) catchThief(best, false);
  else if (best.type === 'thief') { say(best, '😰'); toast('他手上还没东西，先盯着'); }
  else { say(best, '😠'); setMood(best, 'angry'); G.rep -= 0.15; S.wrong++; toast('冤枉好人了，口碑 -'); }
}
export function toggleOpen() {
  if (G.closedForDay) return;
  G.open = !G.open; G.prep = false; drawOpen(); SFX.chime(); (G.open ? banner('开门营业！', '顾客要来了') : toast('暂停营业，不会再有新顾客'));
  if (G.open && G.tut === 3) nextTut();
}

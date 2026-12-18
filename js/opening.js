// A short playable cold open. No cutscene, forced tasks, or pause in player control.
import { SFX } from './audio.js';
import { applyView, view } from './controls.js';
import { QPOS, queue, say, serve, spawnCustomer, customers, setMood } from './customers.js';
import { pyr } from './goods.js';
import { player } from './player.js';
import { P } from './products.js';
import { G } from './state.js';
import { banner, toast } from './ui/hud.js';
import { bi, word } from './ui/language.js';
import { $, V } from './util.js';
import { camera } from './world/scene.js';
import { drawOpen, slots, takeFromSlot } from './world/store.js';
import { sendRivalHome } from './world/street.js';

export function beginOpening() {
  G.tut = 99; // Older saves keep their original tutorial state.
  const o = G.opening = { phase: 'sale', elapsed: 0, restored: 0 };
  G.open = true; G.prep = false; G.mktT = 22; drawOpen();
  const c = spawnCustomer('student', ['cola'], 'opening');
  const stock = slots.find(s => !s.rival && s !== pyr && s.type === 'cola' && s.items.length);
  if (stock) takeFromSlot(stock);
  c.opening = true; c.patMax = c.pat = 40;
  c.basket = ['cola']; c.muls = [1]; c.payMode = 'cash';
  c.paid = Math.max(5, Math.ceil(P.cola.price / 5) * 5);
  c.g.position.copy(QPOS(0)); c.path = []; c.faceA = -Math.PI / 2;
  queue.push(c); serve(c);
  o.customer = c;
  const can = c.belt[0], p = can.position;
  player.pos.set(-6.84, 0, p.z);
  player.yaw = -Math.PI / 2;
  player.pitch = Math.atan2((p.y + 0.10) - 1.62, p.x - player.pos.x);
  camera.position.set(player.pos.x, 1.62, player.pos.z);
  view.init = false; applyView(0);
  c.afterCheckout = () => { if (G.opening === o && o.phase === 'sale') dispatchRival(o); };
  updateOpeningNote();
}

function dispatchRival(o) {
  const r = G.rival;
  if (!r || r.phys || r.state !== 'rhome' || !pyr?.items.length) {
    finishOpening(word('开张啦！', 'Open for business!'), word('先收银，或者出门逛一圈。', 'Run the till or take a walk outside.'));
    return;
  }
  o.phase = 'approach'; o.elapsed = 0;
  r.prank = 'opening';
  r.g.position.set(1.5, 0, 8.0);
  r.state = 'rgo';
  r.path = [V(1.5, 5.25), V(5.55, 4.15), V(6.5, 3.55)];
  say(r, '😏', 6);
  banner(word('对面老板来道喜？', 'Is that your rival?'), word('他怎么往可乐堆头走……', 'Why is he heading toward the cola display?'));
  SFX.bell();
}

export function stopOpeningPrank(r) {
  if (G.opening?.phase !== 'approach' || r !== G.rival || r.prank !== 'opening' || r.state !== 'rgo') return false;
  G.rep += 0.1;
  say(r, '😳', 2.5); sendRivalHome(r);
  finishOpening(word('可乐保住了！', 'Cola saved!'), word('老板：我真就是来买水的。口碑 +0.10', 'Rival: “I only came in for water.” Reputation +0.10'));
  return true;
}

export function openingSpill() {
  if (G.opening?.phase !== 'approach') return;
  G.opening.phase = 'spilled'; G.opening.elapsed = 0;
  banner(word('开张第一声巨响！', 'Grand opening, grand crash!'), word('捡 3 罐放回堆头，或继续营业。', 'Restack 3 cans, or get back to business.'));
}

export function openingRestock() {
  const o = G.opening;
  if (o?.phase !== 'spilled') return;
  if (++o.restored < 3) { SFX.good(); return; }
  G.rep += 0.1;
  finishOpening(word('这排可乐有点命硬', 'These cans are survivors'), word('堆头救回来啦。口碑 +0.10', 'Display rescued. Reputation +0.10'));
}

function finishOpening(title, detail) {
  G.opening = null;
  $('openingNote').hidden = true;
  if (title) banner(title, detail);
}

function updateOpeningNote() {
  const el = $('openingNote'), o = G.opening;
  if (!o) { el.hidden = true; return; }
  const touch = document.body.classList.contains('touch');
  const lines = {
    sale: [bi('开张 · 第一单', 'OPENING DAY · FIRST SALE'), touch ? bi('红键扫可乐，再找 ¥2。', 'Scan the cola with the red button, then give ¥2 change.') : bi('左键扫可乐，再找 ¥2。', 'Click to scan the cola, then give ¥2 change.')],
    approach: [bi('开张 · 有人捣乱', 'OPENING DAY · TROUBLE'), touch ? bi('看向门口的老板，点「站住」；也可以不管他。', 'Look at the rival and tap “Stop!”, or let him go.') : bi('看向门口的老板，按 F 喊住他；也可以不管。', 'Look at the rival and press F to stop him, or let him go.')],
    spilled: [bi('开张 · 可乐救援', 'OPENING DAY · COLA RESCUE'), touch ? bi(`捡可乐放回堆头 ${o.restored}/3（可选）`, `Restack fallen cans ${o.restored}/3 (optional)`) : bi(`E 捡起来，左键放回堆头 ${o.restored}/3（可选）`, `E to pick up, click to restack ${o.restored}/3 (optional)`)],
  }[o.phase];
  const title = el.querySelector('b'), detail = el.querySelector('span');
  if (title.textContent !== lines[0]) title.textContent = lines[0];
  if (detail.textContent !== lines[1]) detail.textContent = lines[1];
  el.hidden = false;
}

export function updateOpening(dt) {
  const o = G.opening;
  if (!o) return;
  o.elapsed += dt;
  if (o.phase === 'sale' && (!customers.includes(o.customer) || o.elapsed > 45)) dispatchRival(o);
  else if (o.phase === 'approach' && (o.elapsed > 15 || G.rival?.state !== 'rgo')) finishOpening();
  else if (o.phase === 'spilled' && o.elapsed > 85) finishOpening();
  updateOpeningNote();
}

export function clearOpening() { finishOpening(); }

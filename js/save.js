// save.js — v0.9 save / load (localStorage cm_save_v1)
import { LIFE, expOf } from './goods.js';
import { bodies, unpick } from './physics.js';
import { P } from './products.js';
import { RV, applyRivalDead, drawRivalSign, newRival, rivalShelves, setRV } from './rival.js';
import { UPG, applyUpg, setLevel } from './shop/upgrades.js';
import { G } from './state.js';
import { toast } from './ui/hud.js';
import { r1 } from './util.js';
import { scene } from './world/scene.js';
import { addToSlot, boxes, drawTag, slots, spawnBox } from './world/store.js';
import { makePoster } from './world/street.js';

// ===================== v0.9 SAVE / LOAD =====================
export const SAVE_KEY = 'cm_save_v1';
export let canSave;
export function readSave() { if (!canSave) return null; try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return s && s.v === 1 && s.day ? s : null; } catch (e) { return null; } }
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } }
export function snapshot(nextDay) {
  const ex = e => e >= 1e8 ? 0 : e, shelves = [], bx = [];
  slots.forEach((s, i) => { if (s.rival || !s.type) return; shelves.push([i, s.type, s.items.map(it => [ex(it.userData.exp), it.userData.disc ? 1 : 0])]); });
  for (const b of boxes) bx.push([b.userData.type, b.userData.count, ex(b.userData.exp)]);
  if (G.hold) bx.push([G.hold.type, G.hold.count, ex(G.hold.exp)]);
  for (const o of G.orders) bx.push([o.type, 12, 0]);
  for (const b of bodies) if (b.kind === 'box' && b.count > 0) bx.push([b.type, b.count, ex(b.exp)]);
  const prices = {}; for (const k in P) prices[k] = P[k].price;
  const rv = Object.assign({}, RV); delete rv.inside; delete rv.dirty;
  return { v: 1, at: Date.now(), day: nextDay ? G.day + 1 : G.day, money: Math.round(G.money * 100) / 100, rep: r1(G.rep * 100) / 100, lv: G.lv, upg: Object.assign({}, G.upg), ach: Object.assign({}, G.ach), tut: G.tut, lossDays: G.lossDays, hist: G.hist.slice(-30), poster: !!G.poster, anger: G.rivalAnger || 0, won: !!G.won, prices, shelves, boxes: bx, rv };
}
export function saveGame(nextDay) {
  if (!canSave || !G.started || G.over) return false;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot(nextDay))); G.savedAt = Date.now(); return true; }
  catch (e) { canSave = false; toast('存档失败：浏览器存储不可用，进度不会保存', 'warn'); return false; }
}
export function autoSave() { return G.started && !G.over ? saveGame(G.closedForDay) : false; }
export function loadGame(s) {
  for (const sl of slots) { if (sl.rival) continue; while (sl.items.length) scene.remove(sl.items.pop()); sl.type = null; }
  for (const b of boxes.slice()) { scene.remove(b); unpick(b); } boxes.length = 0;
  G.hold = null; G.orders = [];
  Object.assign(G, { day: s.day, money: s.money, rep: s.rep, lossDays: s.lossDays || 0, hist: s.hist || [], ach: s.ach || {}, tut: s.tut ?? 99, rivalAnger: s.anger || 0, won: !!s.won });
  setLevel(s.lv || 1, true);
  for (const id in s.upg || {}) if (s.upg[id] && UPG.some(u => u.id === id)) applyUpg(id);
  for (const k in s.prices || {}) if (P[k]) P[k].price = s.prices[k];
  for (const [i, t, its] of s.shelves || []) { const sl = slots[i]; if (!sl || sl.rival || !P[t]) continue; for (const [e, d] of its) addToSlot(sl, t, false, e || (LIFE[t] ? expOf(t) : 1e9), d); if (!sl.type && sl.accept(t)) sl.type = t; }
  for (const [t, n, e] of s.boxes || []) if (P[t] && n > 0) spawnBox(t, n, undefined, e || undefined);
  for (const sl of slots) drawTag(sl);
  if (s.poster) makePoster();
  setRV(Object.assign(newRival(), s.rv || {})); RV.inside = []; RV.dirty = true;
  if (RV.dead) applyRivalDead(); drawRivalSign(); rivalShelves();
}

// one-time setup, called from main.js in the original start-up order
export function init() {
  canSave = (() => { try { localStorage.setItem('cm_t', '1'); localStorage.removeItem('cm_t'); return true; } catch (e) { return false; } })();
}

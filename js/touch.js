// touch.js — touch controls, pause, fullscreen
import * as THREE from 'three';
import { initAudio, master, muted, setMuted } from './audio.js';
import { LOOK } from './controls.js';
import { isTouch } from './copy.js';
import { customers, tmpV } from './customers.js';
import { discountAim } from './goods.js';
import { interact, primary, shout } from './interact.js';
import { doThrow, wantCharge } from './physics.js';
import { player } from './player.js';
import { autoSave } from './save.js';
import { G } from './state.js';
import { showOverlay, uiOpen } from './ui/overlay.js';
import { pricing } from './ui/price.js';
import { $, clamp } from './util.js';
import { camera, fitView } from './world/scene.js';

// ---------- DOM wiring ----------
// ---------- touch / phone layer ----------
export let touchOn = false;
export const HELP_TOUCH = `<b>走路</b>：在屏幕左下按住拖动（摇杆会跟着手指出现），推到底是跑<br>
<b>转视角</b>：右半屏任意处滑动；太快太慢在「暂停 → 视角设置」调灵敏度，晕的话关掉镜头晃动，也能开陀螺仪<br>
<b>红键</b>（右下大按钮）：扫码、上架、递货、用道具；手上拿着东西时<b>按住蓄力，松手扔出去</b><br>
<b>抓/用</b>：拿起任何东西（包括顾客）、抱箱、用电脑、翻门牌开门、坐购物车；手上有东西时变成「放下」<br>
<b>调价 / 半价</b>：对准货架价签才会出现；<b>站住</b>：对着可疑的人点（喊错人扣口碑）<br>
<b>暂停</b>（右上 ❚❚）：音效、视角设置、全屏；收银台、电脑、调价界面点 × 关闭<br>
连续找对零钱会攒连击，连击越高小费越多。把小偷扔出店门有奖励，乱扔顾客会掉口碑、有人报警。<br>
面包、牛奶、鸡蛋会过期：临期的对准货架点「半价」，过期的扔进垃圾桶。冰淇淋只能放冷冻柜。有顾客点名要货时，拿给他或直接扔给他。<br>
推开店门就能上街：发传单拉客、坐购物车狂飙、踢消防栓、去对面 7-Twelve 捣乱。电脑里能买恶搞道具。在街上乱来会被大妈通缉，躲回店里就消停。`;
export const portraitNow = () => window.matchMedia && matchMedia('(orientation: portrait)').matches;
export const rotateBlocking = () => touchOn && portraitNow() && !document.body.classList.contains('portraitOK');
export function isPaused() { return uiOpen === 'pause' || (uiOpen === 'set' && G.setFromPause) || rotateBlocking(); }
export const fsEl = document.documentElement;
export const fsSupported = () => !!(fsEl.requestFullscreen || fsEl.webkitRequestFullscreen);
export const fsActive = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
export function goFS(lock) {
  try {
    const req = fsEl.requestFullscreen || fsEl.webkitRequestFullscreen; if (!req || fsActive()) { if (lock) lockLand(); return; }
    const r = req.call(fsEl, { navigationUI: 'hide' }); if (r && r.then) r.then(() => { if (lock) lockLand(); }).catch(() => { });
  } catch (e) { }
}
export function lockLand() { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => { }); } catch (e) { } }
export function exitFS() { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { } }
export function syncFS() { const t = fsActive() ? '退出全屏' : '全屏'; $('fsBtn').textContent = t; $('pFs').textContent = t; }
export function toggleMute() { initAudio(); setMuted(!muted); if (master) master.gain.value = muted ? 0 : 0.5; const t = muted ? '音效 关' : '音效 开'; $('mute').textContent = t; $('pMute').textContent = t; }
export function openPause() { if (!G.started || (uiOpen && uiOpen !== 'set')) return; if (uiOpen === 'set') $('setClose').onclick(); $('pMute').textContent = muted ? '音效 关' : '音效 开'; syncFS(); $('pHelpTxt').classList.remove('show'); showOverlay('pause'); $('pSaved').textContent = autoSave() ? '已自动存档：读档会从第 ' + (G.closedForDay ? G.day + 1 : G.day) + ' 天早上开始' : '这个浏览器存不了档'; }
export function touchLook(dx, dy) {
  if (!isFinite(dx) || !isFinite(dy)) return;
  const mag = Math.hypot(dx, dy), acc = 1 + Math.min(mag, 28) / 28 * 0.6; // gentle acceleration: slow drags stay precise, flicks turn fast
  const k = 0.0042 * LOOK.sens * acc;
  player.yaw -= dx * k; player.pitch = clamp(player.pitch - dy * k * 0.8 * (LOOK.invert ? -1 : 1), -1.35, 1.35);
}
export function setupTouch() {
  if (!isTouch()) return; touchOn = true; document.body.classList.add('touch');
  const stick = $('tStick'), knob = $('tKnob'), R = 52, DZ = 0.16;
  let sid = null, sx = 0, sy = 0, lid = null, lx = 0, ly = 0;
  const prevent = e => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); };
  const inStickZone = (x, y) => portraitNow() ? x < innerWidth * 0.5 && y > innerHeight * 0.55 : x < innerWidth * 0.45 && y > innerHeight * 0.3;
  const stickEnd = () => { sid = null; knob.style.transform = ''; stick.classList.remove('on', 'run'); stick.style.left = stick.style.top = stick.style.bottom = ''; G.stick = null; };
  $('touchUI').addEventListener('touchstart', e => { initAudio(); for (const t of e.changedTouches) {
    if (t.target.closest('.tb')) continue;
    if (sid == null && inStickZone(t.clientX, t.clientY)) {
      // floating stick: the base jumps under the thumb, clamped so it stays on screen
      sid = t.identifier; const half = stick.offsetWidth / 2;
      sx = clamp(t.clientX, half + 6, innerWidth * 0.5); sy = clamp(t.clientY, half + 6, innerHeight - half - 6);
      stick.style.left = (sx - half) + 'px'; stick.style.top = (sy - half) + 'px'; stick.style.bottom = 'auto';
      stick.classList.add('on', 'used'); G.stick = { x: 0, y: 0, m: 0, run: false };
    } else if (lid == null) { lid = t.identifier; lx = t.clientX; ly = t.clientY; }
  } prevent(e); }, { passive: false });
  $('touchUI').addEventListener('touchmove', e => { for (const t of e.changedTouches) {
    if (t.identifier === sid) {
      let dx = (t.clientX - sx) / R, dy = (t.clientY - sy) / R; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
      knob.style.transform = `translate(${dx * R}px,${dy * R}px)`;
      const mm = Math.min(1, m), eff = mm < DZ ? 0 : (mm - DZ) / (1 - DZ);
      G.stick = eff ? { x: dx / mm * eff, y: dy / mm * eff, m: eff, run: eff > 0.92 } : { x: 0, y: 0, m: 0, run: false };
      stick.classList.toggle('run', eff > 0.92);
    } else if (t.identifier === lid) { if (!uiOpen && G.started) touchLook(t.clientX - lx, t.clientY - ly); lx = t.clientX; ly = t.clientY; }
  } prevent(e); }, { passive: false });
  const end = e => { for (const t of e.changedTouches) { if (t.identifier === sid) stickEnd(); if (t.identifier === lid) lid = null; } };
  $('touchUI').addEventListener('touchend', end); $('touchUI').addEventListener('touchcancel', end);
  const buzz = () => { try { navigator.vibrate && navigator.vibrate(8); } catch (e) { } };
  const btn = (id, down, up, always) => { const b = $(id);
    b.addEventListener('touchstart', e => { prevent(e); initAudio(); b.classList.add('down'); buzz(); if (always || (!uiOpen && G.started)) down(); }, { passive: false });
    const rel = e => { if (e) prevent(e); b.classList.remove('down'); if (up) up(); };
    b.addEventListener('touchend', rel, { passive: false }); b.addEventListener('touchcancel', () => rel()); };
  btn('tAct', () => { if (wantCharge()) { G.charging = true; G.charge = 0; $('tAct').classList.add('on'); } else primary(); }, () => { $('tAct').classList.remove('on'); if (G.charging) { G.charging = false; doThrow(); } });
  btn('tGrab', () => interact());
  btn('tR', () => pricing()); btn('tQ', () => discountAim()); btn('tF', () => shout());
  btn('tMenu', () => openPause(), null, true);
  // keep the page itself from scrolling / bouncing / zooming; overlays and panels still scroll
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 || !e.target.closest('.ovl, #setPanel, #helpBox, #pcBody')) { if (e.cancelable) e.preventDefault(); } }, { passive: false });
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stickEnd(); lid = null; if (G.charging) { G.charging = false; G.charge = 0; } if (G.started && !uiOpen) openPause(); } });
  window.addEventListener('blur', () => { stickEnd(); lid = null; });
}
export let tuT = 0;
export function updateTouchUI() {
  const now = performance.now(); if (now - tuT < 90) return; tuT = now;
  const c = G.ctx || {}, a = $('tAct'), g = $('tGrab');
  const al = c.act || '扫码', as = c.actSub || '', ak = al + '|' + as;
  if (a.dataset.l !== ak) { a.dataset.l = ak; a.innerHTML = al + (as ? '<small>' + as + '</small>' : ''); }
  a.classList.toggle('dim', !c.act);
  const gl = c.grab || '抓/用'; if (g.dataset.l !== gl) { g.dataset.l = gl; g.textContent = gl; }
  g.classList.toggle('dim', !c.grab);
  $('tR').classList.toggle('hide', !c.price); $('tQ').classList.toggle('hide', !c.disc);
  // 站住 lights up only when someone is in front of you
  let near = false; if (!G.ride) { const f = new THREE.Vector3(); camera.getWorldDirection(f);
    for (const cu of customers) { if (cu.state === 'leave' || cu.phys || (cu.npc && !(cu.rival && cu.prank === 'opening' && cu.state === 'rgo'))) continue; tmpV.copy(cu.g.position).setY(1.2).sub(camera.position); const d = tmpV.length(); const prank = cu.rival && G.opening?.phase === 'approach'; if (d > (prank ? 13 : 8)) continue; if (tmpV.normalize().dot(f) > (prank ? 0.84 : 0.9)) { near = true; break; } } }
  $('tF').classList.toggle('dim', !near); $('tF').classList.toggle('hide', !!G.ride);
}

// one-time setup, called from main.js in the original start-up order
export function init() {
document.addEventListener('fullscreenchange', () => { syncFS(); setTimeout(fitView, 200); });
document.addEventListener('webkitfullscreenchange', syncFS);
setupTouch();
}

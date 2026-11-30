// loop.js — main frame loop
import { SFX } from './audio.js';
import { applyView, edgeTurn, lockHint } from './controls.js';
import { camRight, customers, queue, serve, updateCustomer } from './customers.js';
import { updateDay, updateLight } from './day.js';
import { parts, tweens } from './fx.js';
import { updateMelt } from './goods.js';
import { updateAim } from './interact.js';
import { physStep, updateChaos, updateGrab, updatePuddles } from './physics.js';
import { updatePlayer } from './player.js';
import { P } from './products.js';
import { updateStaff } from './staff.js';
import { G } from './state.js';
import { isPaused, touchOn, updateTouchUI } from './touch.js';
import { toast, updateHUD } from './ui/hud.js';
import { uiOpen } from './ui/overlay.js';
import { ordersHtml, renderPC } from './ui/pc.js';
import { updateTut } from './ui/tutorial.js';
import { $, fmt } from './util.js';
import { vm } from './viewmodel.js';
import { camera, cctvRect, renderer, scene, setCctvRect } from './world/scene.js';
import { spawnBox } from './world/store.js';
import { camCCTV, isOut, rideUpdate, updateStreet } from './world/street.js';

// ---------- loop ----------
export let last;
export function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (G.slow > 0) { G.slow -= dt; dt *= 0.3; }
  if (G.started && !isPaused()) {
    if (!uiOpen) { if (G.ride) rideUpdate(dt); else updatePlayer(dt); edgeTurn(dt); } else applyView(dt);
    lockHint();
    camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    if (uiOpen !== 'end') updateDay(dt);
    for (const c of customers.slice()) updateCustomer(c, dt);
    physStep(dt); updateStreet(dt); updateStaff(dt); updateMelt(dt); updateGrab(dt); updatePuddles(dt); updateChaos(dt); vm.position.z *= 0.85;
    if (queue[0] && queue[0].state === 'queue' && !queue[0].path.length && queue[0].timer <= 0) serve(queue[0]);
    for (const o of G.orders) o.eta -= dt;
    const arrived = G.orders.filter(o => o.eta <= 0); if (arrived.length) { G.orders = G.orders.filter(o => o.eta > 0); arrived.forEach(o => spawnBox(o.type)); SFX.horn(); toast('货到了！后门储藏室：' + arrived.map(o => P[o.type].n).join('、')); if (uiOpen === 'pc') renderPC(); }
    if (uiOpen === 'pc' && G.orders.length) { G.pcT = (G.pcT || 0) - dt; if (G.pcT <= 0) { G.pcT = 0.5; const ob = document.querySelector('#pcBody .orders'); if (ob) ob.innerHTML = ordersHtml(); $('pcMoney').textContent = '余额 ' + fmt(G.money); } }
    if (!uiOpen) updateAim();
    if (touchOn) updateTouchUI();
    updateLight(); updateTut(now / 1000);
    G.hudT = (G.hudT || 0) - dt; if (G.hudT <= 0) { G.hudT = 0.15; updateHUD(); if (uiOpen === 'pc') $('pcMoney').textContent = fmt(G.money); }
  }
  for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; tw.t += dt; const k = Math.min(1, tw.t / tw.dur); tw.fn(k); if (k >= 1) { tweens.splice(i, 1); tw.done && tw.done(); } }
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; p.v.y -= 9 * dt; p.s.position.addScaledVector(p.v, dt); p.s.material.opacity = Math.min(1, p.life * 2); if (p.life <= 0) { scene.remove(p.s); parts.splice(i, 1); } }
  renderer.render(scene, camera);
  if (G.started && isOut() && G.upg.cctv && camCCTV && renderer.setScissorTest) {
    if (!cctvRect || !cctvRect.w) { const el = $('cctv'), r = el.getBoundingClientRect(), bw = el.clientLeft || 0; setCctvRect({ x: Math.round(r.left + bw), y: Math.round(innerHeight - r.bottom + bw), w: Math.round(r.width - bw * 2), h: Math.round(r.height - bw * 2) }); if (camCCTV.aspect !== cctvRect.w / cctvRect.h && cctvRect.h > 0) { camCCTV.aspect = cctvRect.w / cctvRect.h; camCCTV.updateProjectionMatrix(); } }
    const { w, h, x, y } = cctvRect; if (w > 0 && h > 0) { renderer.setScissorTest(true); renderer.setScissor(x, y, w, h); renderer.setViewport(x, y, w, h); renderer.render(scene, camCCTV); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); } }
}

// one-time setup, called from main.js in the original start-up order
export function init() {
  last = performance.now();
}

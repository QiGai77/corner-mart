// controls.js — mouse look, gyro, look settings
import { isTouch } from './copy.js';
import { player } from './player.js';
import { G } from './state.js';
import { uiOpen } from './ui/overlay.js';
import { $, clamp } from './util.js';
import { camera, renderer } from './world/scene.js';

// ---------- controls: free mouse look + gyro ----------
export const gyro = { on: false, a: null, b: null };
export function gyroEnable() {
  if (typeof DeviceOrientationEvent === 'undefined' || !isTouch()) return; LOOK.gyro = true;
  const go = () => { gyro.on = true; };
  try { if (typeof DeviceOrientationEvent.requestPermission === 'function') DeviceOrientationEvent.requestPermission().then(r => { if (r === 'granted') go(); }).catch(() => { }); else go(); } catch (e) { }
}
export const LOOK = { sens: 1, bob: true, edge: false, smooth: true, gyro: false, invert: false };
export const view = { yaw: 0, pitch: 0, init: false };
export function lookDelta(dx, dy, base) {
  if (!isFinite(dx) || !isFinite(dy)) return;
  if (Math.abs(dx) > 150 || Math.abs(dy) > 150) return;
  dx = clamp(dx, -60, 60); dy = clamp(dy, -60, 60);
  const k = base * LOOK.sens; player.yaw -= dx * k; player.pitch = clamp(player.pitch - dy * k * (LOOK.invert ? -1 : 1), -1.35, 1.35);
}
export function applyView(dt) {
  if (!view.init) { view.yaw = player.yaw; view.pitch = player.pitch; view.init = true; }
  let dy = player.yaw - view.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  const a = LOOK.smooth ? 1 - Math.exp(-28 * dt) : 1;
  view.yaw += dy * a; view.pitch += (player.pitch - view.pitch) * a;
  camera.rotation.set(view.pitch, view.yaw, 0);
}
export function lockHint() { const h = $('lockHint'); if (!h) return; h.style.display = G.started && !uiOpen && !document.pointerLockElement && !G.lockFailed && !isTouch() ? 'block' : 'none'; }
export function tryLock() { if (document.pointerLockElement) return; try { const r = renderer.domElement.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (e) { } }
export function edgeTurn(dt) {
  if (!LOOK.edge || document.pointerLockElement || G.mx == null) return; const ez = 50;
  const rx = G.mx < ez ? (ez - G.mx) / ez : G.mx > innerWidth - ez ? -(G.mx - innerWidth + ez) / ez : 0;
  player.yaw += rx * rx * Math.sign(rx) * 0.9 * dt * LOOK.sens;
}

// one-time setup, called from main.js in the original start-up order
export function init() {
addEventListener('deviceorientation', e => {
  if (!gyro.on || !LOOK.gyro || e.alpha == null || e.beta == null) return;
  const land = Math.abs((screen.orientation && screen.orientation.angle) || window.orientation || 0) === 90;
  const tilt = land ? (e.gamma || 0) * Math.sign((screen.orientation && screen.orientation.angle) || window.orientation || 1) : e.beta;
  if (gyro.a != null && G.started && !uiOpen) {
    let da = e.alpha - gyro.a; if (da > 180) da -= 360; if (da < -180) da += 360;
    let db = tilt - gyro.b;
    if (Math.abs(da) < 0.15) da = 0; if (Math.abs(db) < 0.15) db = 0;
    if (Math.abs(da) < 20) player.yaw += da * Math.PI / 180 * LOOK.sens;
    if (Math.abs(db) < 20) player.pitch = clamp(player.pitch + db * Math.PI / 180 * 0.8 * LOOK.sens, -1.35, 1.35);
  }
  gyro.a = e.alpha; gyro.b = tilt;
});
document.addEventListener('pointerlockerror', () => { G.lockFailed = true; lockHint(); });
document.addEventListener('pointerlockchange', () => { G.skipMove = 2; lockHint(); });
}

// input.js — keyboard & mouse input
import { initAudio } from './audio.js';
import { cardKey } from './checkout.js';
import { lookDelta, tryLock } from './controls.js';
import { discountAim } from './goods.js';
import { interact, primary, shout } from './interact.js';
import { doThrow, dropGrab, wantCharge } from './physics.js';
import { keys } from './player.js';
import { G } from './state.js';
import { toggleMute } from './touch.js';
import { closeOverlay, showOverlay, uiOpen } from './ui/overlay.js';
import { pricing } from './ui/price.js';
import { $ } from './util.js';
import { renderer } from './world/scene.js';

// ---------- input ----------
export let dragging = false, lastX = 0, lastY = 0, moved = 0;
export function setDragging(v) { dragging = v; }
export let cv;

// one-time setup, called from main.js in the original start-up order
export function init() {
  cv = renderer.domElement;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('mousedown', e => { initAudio(); if (uiOpen || !G.started) return; tryLock(); if (e.button === 2) { if (G.grab) dropGrab(); return; } if (e.button !== 0) return; if (wantCharge()) { G.charging = true; G.charge = 0; } else primary(); });
addEventListener('mousemove', e => {
  const locked = document.pointerLockElement === cv;
  let dx = e.movementX, dy = e.movementY;
  if (!locked) { if (G.lastMX == null || e.clientX == null) { dx = 0; dy = 0; } else { dx = e.clientX - G.lastMX; dy = e.clientY - G.lastMY; } G.lastMX = e.clientX; G.lastMY = e.clientY; }
  G.mx = e.clientX; G.my = e.clientY;
  if (uiOpen || !G.started) return;
  if (G.skipMove > 0) { G.skipMove--; return; }
  lookDelta(dx || 0, dy || 0, locked ? 0.0021 : 0.0028);
});
addEventListener('mouseout', e => { if (!e.relatedTarget) { G.mx = null; G.lastMX = null; } });
addEventListener('mouseover', () => { G.lastMX = null; });
addEventListener('mouseup', e => { if (G.charging && e.button === 0) { G.charging = false; doThrow(); } });
cv.addEventListener('dblclick', () => { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (e) { } });
addEventListener('keydown', e => {
  keys[e.code] = true; initAudio();
  if (e.code === 'Escape' && uiOpen === 'set') { $('setClose').onclick(); return; }
  if (e.code === 'Escape') { if (uiOpen === 'confirm') showOverlay('start'); else if (uiOpen && !['start', 'end', 'over', 'win'].includes(uiOpen)) closeOverlay(); return; }
  if (e.code === 'KeyM') toggleMute();
  if (uiOpen === 'card') { if (/^Digit\d$/.test(e.code)) cardKey(e.code.slice(5)); else if (e.code === 'Period' || e.code === 'NumpadDecimal') cardKey('.'); else if (e.code === 'Backspace') cardKey('⌫'); else if (e.code === 'Enter') cardKey('OK'); return; }
  if (uiOpen || !G.started) return;
  if (e.code === 'KeyE') interact(); if (e.code === 'KeyF') shout(); if (e.code === 'KeyR') pricing(); if (e.code === 'KeyQ') discountAim();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; dragging = false; G.lastMX = null; });
}

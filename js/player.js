// player.js — player movement
import { SFX } from './audio.js';
import { LOOK, applyView } from './controls.js';
import { G } from './state.js';
import { V } from './util.js';
import { vm } from './viewmodel.js';
import { camera, colliders } from './world/scene.js';

// ---------- player ----------
export let player;
export const keys = {};
export function blocked(x, z, r = 0.28) {
  if (z <= 6.3 ? (x < -8.75 || x > 8.75 || z < -9.25) : (x < -24 || x > 24 || z > 26.7)) return true;
  for (const c of colliders) if (x + r > c.x1 && x - r < c.x2 && z + r > c.z1 && z - r < c.z2) return true;
  return false;
}
export const nearCounter = () => player.pos.x < -6.4 && player.pos.z > 1.2 && player.pos.z < 4.8;
export function updatePlayer(dt) {
  let fx = 0, fz = 0;
  if (keys.KeyW || keys.ArrowUp) fz -= 1; if (keys.KeyS || keys.ArrowDown) fz += 1; if (keys.KeyA) fx -= 1; if (keys.KeyD) fx += 1;
  if (keys.ArrowLeft || keys.KeyJ) player.yaw += dt * 1.6 * LOOK.sens; if (keys.ArrowRight || keys.KeyL) player.yaw -= dt * 1.6 * LOOK.sens;
  let ana = 1; const st = G.stick;
  if (st && st.m > 0) { fx = st.x; fz = st.y; ana = st.run ? 1 : 0.45 + 0.55 * Math.min(1, st.m); }
  const run = keys.ShiftLeft || keys.ShiftRight || (st && st.run), sh = G.upg.shoes;
  const len = Math.hypot(fx, fz), sp = (run ? (sh ? 6.5 : 5.2) : (sh ? 3.7 : 3.2)) * (G.hold ? 0.85 : 1) * ana;
  if (len) {
    fx /= len; fz /= len; const s = Math.sin(player.yaw), co = Math.cos(player.yaw);
    const mx = (fx * co + fz * s) * sp * dt, mz = (-fx * s + fz * co) * sp * dt;
    if (!blocked(player.pos.x + mx, player.pos.z)) player.pos.x += mx;
    if (!blocked(player.pos.x, player.pos.z + mz)) player.pos.z += mz;
    player.bob += dt * sp * 2.4; player.stepT -= dt * sp; if (player.stepT <= 0) { player.stepT = 1.6; SFX.step(); }
  }
  const bb = LOOK.bob ? 1 : 0; camera.position.set(player.pos.x, 1.62 + Math.sin(player.bob) * 0.018 * bb, player.pos.z);
  applyView(dt);
  vm.position.set(Math.cos(player.bob / 2) * 0.01 * bb, Math.abs(Math.sin(player.bob / 2)) * 0.01 * bb, vm.position.z);
}

// one-time setup, called from main.js in the original start-up order
export function init() {
  player = { pos: V(1.5, 4.6), yaw: 0, pitch: -0.05, bob: 0, stepT: 0 };
}

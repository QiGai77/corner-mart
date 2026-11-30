// fx.js — tweens and particles
import * as THREE from 'three';
import { rnd } from './util.js';
import { canvasTex, scene } from './world/scene.js';

// ---------- tweens & particles ----------
export const tweens = [];
export function tween(dur, fn, done) { tweens.push({ t: 0, dur, fn, done }); }
export let coinTex;
export const parts = [];
export function coins(pos, n = 14) { for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: coinTex })); s.scale.setScalar(0.12); s.position.copy(pos); scene.add(s); parts.push({ s, v: new THREE.Vector3(rnd(-1.2, 1.2), rnd(2, 3.5), rnd(-1.2, 1.2)), life: 1.1 }); } }

// one-time setup, called from main.js in the original start-up order
export function init() {
  coinTex = canvasTex(64, 64, g => { g.fillStyle = '#f7c531'; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#a06a10'; g.stroke(); g.fillStyle = '#a06a10'; g.font = '900 32px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('¥', 32, 34); });
}

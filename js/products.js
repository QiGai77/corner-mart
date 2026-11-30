// products.js — product catalogue, product lines by level, item meshes
import * as THREE from 'three';
import { expOf } from './goods.js';
import { G } from './state.js';
import { M, RB } from './world/scene.js';

// ---------- products ----------
export const P = {
  chips: { n: '薯片', e: '🍟', cost: 2.5, mkt: 5 }, cola: { n: '可乐', e: '🥤', cost: 1.5, mkt: 3 },
  water: { n: '矿泉水', e: '💧', cost: 0.8, mkt: 2 }, bread: { n: '面包', e: '🍞', cost: 3, mkt: 6 },
  noodle: { n: '泡面', e: '🍜', cost: 2, mkt: 4.5 }, choco: { n: '巧克力', e: '🍫', cost: 4, mkt: 8 },
  milk: { n: '牛奶', e: '🥛', cost: 3, mkt: 6, cold: 1 }, coffee: { n: '咖啡', e: '☕', cost: 3.5, mkt: 7, cold: 1 },
  gum: { n: '口香糖', e: '🍬', cost: 1, mkt: 2.5, impulse: 1 },
  egg: { n: '鸡蛋', e: '🥚', cost: 5, mkt: 9 }, melon: { n: '西瓜', e: '🍉', cost: 6, mkt: 12 }, ice: { n: '冰淇淋', e: '🍦', cost: 2, mkt: 5, frozen: 1 },
  imp: { n: '进口饼干', e: '🍪', cost: 7, mkt: 14 },
};
// v0.9 product lines unlock by store level (ice also needs the 冷柜 upgrade)
export const LINE = { egg: 2, ice: 3, melon: 4, imp: 5 };
export const lineLv = t => LINE[t] || 1;
export const lineOpen = t => G.lv >= lineLv(t) && (t !== 'ice' || !!G.upg.freezer);
export const CY = (a, b, h, s = 12) => new THREE.CylinderGeometry(a, b, h, s);
export let IDEF;
export function makeItem(t, exp) {
  const g = new THREE.Group();
  for (const [geo, c, y, x = 0] of IDEF[t]) { const m = new THREE.Mesh(geo, M(c)); m.position.set(x, y, 0); g.add(m); }
  g.userData.type = t; g.userData.exp = exp ?? expOf(t); return g;
}

// one-time setup, called from main.js in the original start-up order
export function init() {
for (const k in P) P[k].price = P[k].mkt;
  IDEF = {
  egg: [[RB(0.21, 0.06, 0.1, 0.02), 0xe9d3a8, 0.03], [new THREE.SphereGeometry(0.032, 10, 8), 0xfff6e6, 0.075, -0.065], [new THREE.SphereGeometry(0.032, 10, 8), 0xfff6e6, 0.075, 0], [new THREE.SphereGeometry(0.032, 10, 8), 0xfff6e6, 0.075, 0.065]],
  melon: [[new THREE.SphereGeometry(0.1, 16, 12), 0x3f9b4a, 0.1], [new THREE.TorusGeometry(0.1, 0.012, 6, 20), 0x1f5e2a, 0.1], [CY(0.01, 0.01, 0.03, 6), 0x6b4a2a, 0.21]],
  ice: [[RB(0.16, 0.05, 0.09, 0.015), 0x8fd3f7, 0.025], [RB(0.12, 0.052, 0.092, 0.01), 0xffb3c7, 0.026]],
  chips: [[RB(0.16, 0.24, 0.07, 0.03), 0xe8443a, 0.12], [RB(0.168, 0.07, 0.076, 0.02), 0xf7d774, 0.13]],
  cola: [[CY(0.045, 0.05, 0.2), 0xd7263d, 0.1], [CY(0.02, 0.04, 0.05, 10), 0xd7263d, 0.225], [CY(0.022, 0.022, 0.02, 10), 0xffffff, 0.258], [CY(0.052, 0.052, 0.06), 0xffffff, 0.1]],
  water: [[CY(0.045, 0.045, 0.22), 0x9fdcf7, 0.11], [CY(0.024, 0.024, 0.03, 10), 0x2f7fd1, 0.235], [CY(0.047, 0.047, 0.05), 0x5aa7e8, 0.12]],
  bread: [[RB(0.13, 0.11, 0.2, 0.05), 0xe0a868, 0.055], [RB(0.11, 0.035, 0.18, 0.015), 0xb97a3d, 0.115]],
  noodle: [[CY(0.07, 0.055, 0.11, 14), 0xf5a04a, 0.055], [CY(0.073, 0.073, 0.012, 14), 0xfff1d6, 0.116], [CY(0.066, 0.061, 0.03, 14), 0xe8443a, 0.06]],
  choco: [[RB(0.06, 0.18, 0.09, 0.015), 0x6b3e26, 0.09], [RB(0.066, 0.07, 0.096, 0.01), 0xf28c6b, 0.09]],
  milk: [[RB(0.09, 0.16, 0.09, 0.015), 0xffffff, 0.08], [RB(0.092, 0.045, 0.092, 0.01), 0x5aa7e8, 0.18], [RB(0.093, 0.04, 0.093, 0.01), 0x5aa7e8, 0.07]],
  coffee: [[CY(0.04, 0.04, 0.13), 0x7a4b2a, 0.065], [CY(0.042, 0.042, 0.045), 0xf7d774, 0.07]],
  gum: [[RB(0.08, 0.05, 0.035, 0.01), 0x5cc98a, 0.025], [RB(0.082, 0.02, 0.037, 0.005), 0xffffff, 0.03]],
  imp: [[CY(0.065, 0.065, 0.08, 16), 0x2b4f9c, 0.04], [CY(0.068, 0.068, 0.014, 16), 0xf2c14e, 0.087], [CY(0.067, 0.067, 0.02, 16), 0xfff6e6, 0.04]],
};
}

// ui/tutorial.js — tutorial sticky + arrow
import * as THREE from 'three';
import { SFX } from '../audio.js';
import { TT } from '../copy.js';
import { G } from '../state.js';
import { toast } from './hud.js';
import { $, V } from '../util.js';
import { scene } from '../world/scene.js';
import { boxes } from '../world/store.js';

// ---------- tutorial ----------
export let TUT;
export const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 16), new THREE.MeshBasicMaterial({ color: 0xf7b500 }));
export function nextTut() { G.tut++; SFX.good(); if (G.tut >= TUT.length) { $('tut').style.display = 'none'; arrow.visible = false; toast('🎉 上手了！接下来自己经营吧'); } }
export function updateTut(t) {
  if (G.day > 1 || G.tut >= TUT.length) { $('tut').style.display = 'none'; arrow.visible = false; return; }
  const s = TUT[G.tut]; $('tut').style.display = 'block'; $('tut').textContent = s.t;
  let p = s.p; if (G.tut === 1) { if (G.hold) { nextTut(); return; } p = boxes.length ? boxes[0].position : null; }
  if (G.tut === 2 && (G.placed || 0) >= 3) { nextTut(); return; }
  arrow.visible = !!p; if (p) arrow.position.set(p.x, (s.y || 1.5) + Math.sin(t * 4) * 0.1 + (G.tut === 1 ? 0.6 : 0), p.z);
}

// one-time setup, called from main.js in the original start-up order
export function init() {
  TUT = [
  { t: TT('① 去后面储藏室，对着电脑按 E 订一箱货', '① 去后面储藏室，对着电脑点「抓/用」订一箱货'), p: V(-7.5, -9.0), y: 1.9 },
  { t: TT('② 货到了！走过去按 E 抱起箱子', '② 货到了！走过去点「抓/用」抱起箱子'), p: null, y: 1.2 },
  { t: TT('③ 对准发光的货位，左键一件件上架（放 3 件）', '③ 对准发光货位，点红键一件件上架（放 3 件）'), p: V(-0.95, -2.5), y: 2.3 },
  { t: TT('④ 走到门口，对着门牌按 E 开门营业', '④ 走到门口，对着门牌点「抓/用」开门营业'), p: V(1.5, 6.3), y: 2.4 },
  { t: TT('⑤ 绕到收银台后面，左键扫码，再找零收钱', '⑤ 绕到收银台后面，点红键扫码，再找零收钱'), p: V(-7.2, 3.0), y: 2.3 },
];
 arrow.rotation.x = Math.PI;
 scene.add(arrow);
}

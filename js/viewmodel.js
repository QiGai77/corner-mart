// viewmodel.js — first-person hands: scanner, held box, laser
import * as THREE from 'three';
import { box, camera, outline, scene } from './world/scene.js';

// ---------- viewmodel ----------
export const vm = new THREE.Group();
export const scanVM = new THREE.Group();
export let sb;
export let sleeve;
export const holdVM = new THREE.Group();
export const laserMat = new THREE.MeshBasicMaterial({ color: 0xff2a3a, transparent: true, opacity: 0.85 });
export const laser = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6), laserMat);
export const dot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff4455 }));
export function showLaser(dist, wp) {
  const a = new THREE.Vector3(0.33, -0.26, -0.78), b = new THREE.Vector3(0, 0, -dist);
  const d = b.clone().sub(a); laser.scale.y = d.length(); laser.position.copy(a).addScaledVector(d, 0.5);
  laser.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); laser.visible = true; dot.position.copy(wp); dot.visible = true;
  setTimeout(() => { laser.visible = false; dot.visible = false; }, 120);
}

// one-time setup, called from main.js in the original start-up order
export function init() {
 camera.add(vm);
 vm.position.set(0, 0, 0);
 vm.add(scanVM);
 scanVM.position.set(0.33, -0.3, -0.55);
outline(box(0.1, 0.2, 0.1, 0xf3c9a4, 0, -0.1, 0.06, 0.04, scanVM, false), 1.06);
  sb = outline(box(0.09, 0.09, 0.24, 0xfff1dc, 0, 0.02, -0.02, 0.035, scanVM, false), 1.06);
outline(box(0.12, 0.12, 0.08, 0xf28c6b, 0, 0.04, -0.16, 0.035, scanVM, false), 1.06);
box(0.07, 0.03, 0.01, 0xff3344, 0, 0.04, -0.205, 0, scanVM, false);
outline(box(0.07, 0.15, 0.07, 0xfff1dc, 0, -0.06, 0.04, 0.03, scanVM, false), 1.06);
scanVM.rotation.set(0.05, 0.15, 0);
  sleeve = outline(box(0.12, 0.12, 0.3, 0xf28c6b, 0.03, -0.17, 0.22, 0.05, scanVM, false), 1.05);
 vm.add(holdVM);
 holdVM.position.set(0.0, -0.4, -0.72);
 holdVM.visible = false;
for (const s of [-1, 1]) outline(box(0.1, 0.1, 0.32, 0xf3c9a4, s * 0.3, -0.05, 0.1, 0.04, holdVM, false), 1.05);
 laser.visible = false;
 camera.add(laser);
 dot.visible = false;
 scene.add(dot);
}

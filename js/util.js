// util.js — small helpers: $, rnd, pick, clamp, r1, fmt, V
import * as THREE from 'three';

export const $ = id => document.getElementById(id);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const r1 = v => Math.round(v * 10) / 10;
export const fmt = v => '¥' + (+r1(v).toFixed(1));
export const V = (x, z) => new THREE.Vector3(x, 0, z);

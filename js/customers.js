// customers.js — customer types, bodies, AI, queue, serving
import * as THREE from 'three';
import { SFX } from './audio.js';
import { payFor } from './checkout.js';
import { tween } from './fx.js';
import { NEWT, pyr, setupAsk, takeBest } from './goods.js';
import { bodies, physCust } from './physics.js';
import { nearCounter } from './player.js';
import { P, makeItem } from './products.js';
import { RV, rivalVisit } from './rival.js';
import { G, S } from './state.js';
import { floatText, shake, toast } from './ui/hud.js';
import { closeOverlay } from './ui/overlay.js';
import { V, clamp, fmt, pick, rnd } from './util.js';
import { scanVM } from './viewmodel.js';
import { M, RB, box, canvasTex, grad, hiddenMat, outline, pickables, scene } from './world/scene.js';
import { drawReg, gumSlot, slots, takeFromSlot } from './world/store.js';
import { doPrank, isOut, streetStart } from './world/street.js';

// ---------- customers ----------
export const TYPES = {
  office: { n: '上班族', sw: [0x5b8fd6, 0x4a6fb3], speed: 1.7, pat: 32, wants: ['coffee', 'bread', 'water', 'cola', 'milk', 'imp'], cnt: [1, 3], cash: 0.3 },
  auntie: { n: '大妈', sw: [0xc85a8a, 0xe07a5f], speed: 1.0, pat: 55, wants: ['milk', 'bread', 'noodle', 'water', 'milk', 'egg', 'egg', 'melon'], cnt: [2, 5], cash: 0.9, sens: 1.6 },
  kid: { n: '小朋友', sw: [0xf7c948, 0xff9f43], speed: 1.5, pat: 30, wants: ['choco', 'chips', 'cola', 'ice', 'ice'], cnt: [1, 3], cash: 0.95, scale: 0.72 },
  student: { n: '学生', sw: [0x7cc8a8, 0x9fd8c2, 0x8fb8ff], speed: 1.35, pat: 42, wants: ['noodle', 'chips', 'cola', 'water', 'ice', 'egg'], cnt: [1, 4], cash: 0.5, sens: 1.3 },
  infl: { n: '网红', sw: [0xff9ecf], speed: 1.25, pat: 26, wants: ['choco', 'coffee', 'milk', 'chips', 'imp', 'imp'], cnt: [2, 4], cash: 0.15 },
  thief: { n: '可疑人物', sw: [0x3b3f52], speed: 1.5, pat: 99, wants: ['choco', 'coffee', 'choco'], cnt: [1, 2] },
};
export const SKIN = [0xf6d2b0, 0xeec3a0, 0xf9dcc4, 0xe3b08a, 0xffe0c8];
export const FACE = {}, EMO = {};
export function faceTex(m) {
  return FACE[m] || (FACE[m] = canvasTex(128, 96, g => {
    g.fillStyle = g.strokeStyle = '#2b1d14'; g.lineWidth = 5; g.lineCap = 'round';
    for (const x of [42, 86]) {
      if (m === 'sneaky') { g.beginPath(); g.moveTo(x - 10, 42); g.lineTo(x + 9, 38); g.stroke(); }
      else if (m === 'shock') { g.beginPath(); g.arc(x, 40, 9, 0, 7); g.stroke(); }
      else { g.fillStyle = '#2b1d14'; g.beginPath(); g.ellipse(x, 40, 7, 10, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 2, 35, 2.6, 0, 7); g.fill(); }
    }
    if (m === 'angry') { g.beginPath(); g.moveTo(30, 20); g.lineTo(52, 29); g.moveTo(98, 20); g.lineTo(76, 29); g.stroke(); }
    g.fillStyle = 'rgba(255,120,130,.55)'; for (const x of [24, 104]) { g.beginPath(); g.ellipse(x, 60, 11, 7, 0, 0, 7); g.fill(); }
    g.strokeStyle = '#2b1d14'; g.beginPath();
    if (m === 'happy') g.arc(64, 56, 13, 0.15 * Math.PI, 0.85 * Math.PI);
    else if (m === 'angry' || m === 'sad') g.arc(64, 80, 12, 1.2 * Math.PI, 1.8 * Math.PI);
    else if (m === 'sneaky') { g.moveTo(52, 66); g.quadraticCurveTo(66, 72, 78, 60); }
    else if (m === 'shock') g.arc(64, 70, 7, 0, 7);
    else { g.moveTo(56, 66); g.lineTo(72, 66); }
    g.stroke();
  }));
}
export function emojiTex(e) {
  return EMO[e] || (EMO[e] = canvasTex(128, 128, g => {
    g.fillStyle = '#fff'; g.strokeStyle = '#4a3426'; g.lineWidth = 6; g.beginPath(); g.roundRect(8, 8, 112, 92, 30); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(44, 98); g.lineTo(40, 122); g.lineTo(66, 99); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(42, 92, 26, 8);
    g.font = '60px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 58);
  }));
}
export const capGeo = new THREE.CapsuleGeometry(0.3, 0.72, 8, 20), faceGeo = new THREE.PlaneGeometry(0.44, 0.33);
export const sweaterGeo = new THREE.CylinderGeometry(0.335, 0.36, 0.52, 24), collarGeo = new THREE.TorusGeometry(0.29, 0.075, 10, 24);
export const armGeo = new THREE.CapsuleGeometry(0.075, 0.24, 4, 10), handGeo = new THREE.SphereGeometry(0.075, 10, 8);
export let legGeo, shoeGeo;
export const hoodGeo = new THREE.SphereGeometry(0.33, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
export let ribTex;
export function buildPerson(type) {
  const d = TYPES[type], g = new THREE.Group(), skin = pick(SKIN), sw = pick(d.sw);
  const body = outline(new THREE.Mesh(capGeo, M(skin)), 1.05); body.position.y = 1.12; body.castShadow = true; g.add(body);
  const face = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: faceTex('happy'), transparent: true })); face.position.set(0, 1.34, 0.302); g.add(face);
  const swm = new THREE.MeshToonMaterial({ color: sw, gradientMap: grad, map: ribTex });
  const sweater = outline(new THREE.Mesh(sweaterGeo, swm), 1.04); sweater.position.y = 0.8; sweater.castShadow = true; g.add(sweater);
  const collar = new THREE.Mesh(collarGeo, swm); collar.rotation.x = Math.PI / 2; collar.position.y = 1.07; g.add(collar);
  const arms = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * 0.37, 1.0, 0); g.add(a);
    const am = outline(new THREE.Mesh(armGeo, swm), 1.08); am.position.y = -0.17; a.add(am);
    const h = new THREE.Mesh(handGeo, M(skin)); h.position.y = -0.34; a.add(h); a.rotation.z = s * 0.18; arms.push(a);
  }
  const legs = [];
  for (const s of [-1, 1]) {
    const l = new THREE.Group(); l.position.set(s * 0.14, 0.56, 0); g.add(l);
    const lm = new THREE.Mesh(legGeo, M(type === 'thief' ? 0x2a2d3a : 0x6b5a4c)); lm.position.y = -0.22; l.add(lm);
    const sh = outline(new THREE.Mesh(shoeGeo, M(0x3a2a20)), 1.06); sh.position.set(0, -0.44, 0.04); l.add(sh); legs.push(l);
  }
  if (type === 'thief') { const hood = outline(new THREE.Mesh(hoodGeo, M(0x3b3f52)), 1.04); hood.position.y = 1.4; hood.scale.set(1.06, 1.1, 1.06); g.add(hood); }
  if (type === 'infl') { const ph = box(0.12, 0.2, 0.02, 0x333344, 0, 0, 0.08, 0.02, arms[1], false); ph.position.set(0, -0.35, 0.1); arms[1].rotation.x = -1.1; }
  if (type === 'kid') { const cap = outline(new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0xf28c6b)), 1.04); cap.position.y = 1.5; g.add(cap); box(0.3, 0.03, 0.2, 0xf28c6b, 0, 1.5, 0.3, 0.01, g, false); }
  if (d.scale) g.scale.setScalar(d.scale);
  return { g, body, face, arms, legs };
}
export const customers = [], queue = [];
export let EXIT;
export const QPOS = i => V(-4.95, 3.85 - i * 0.82);
export const LANES = [-3.55, -0.25, 3.25, 6.8];
export const nearestLane = x => LANES.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a);
export function route(from, to) {
  const p = []; let x = from.x;
  if (from.z < -4.4) { x = nearestLane(from.x); p.push(V(x, -4.75)); }
  if (to.z > 2.3 && from.z > 2.3) { p.push(to.clone()); return p; }
  p.push(V(x, 2.8));
  if (to.z < -4.4) { const lx = nearestLane(to.x); p.push(V(lx, 2.8), V(lx, -4.75)); }
  else p.push(V(to.x, 2.8));
  p.push(to.clone()); return p;
}
export const barBgMat = new THREE.SpriteMaterial({ color: 0x4a3426 });
export function spawnCustomer(type, preset, how) {
  const d = TYPES[type], P0 = buildPerson(type);
  const c = { type, d, ...P0, state: 'enter', path: [], speed: d.speed * rnd(0.9, 1.1), patMax: d.pat * (G.upg.belt ? 1.3 : 1), wants: [], basket: [], timer: 0, next: null, walkT: Math.random() * 6, faceA: Math.PI, belt: [], scanned: 0, total: 0, mood: 'happy' };
  c.pat = c.patMax;
  if (preset) c.wants = preset.slice();
  else {
    const n = Math.floor(rnd(d.cnt[0], d.cnt[1] + 1));
    for (let i = 0; i < n; i++) c.wants.push(pick(d.wants));
    if (G.event === 'rain' && type !== 'thief' && Math.random() < 0.6) c.wants.push(pick(['noodle', 'coffee']));
  }
  c.wants = c.wants.filter(t => !NEWT.includes(t) || slots.some(s => s.type === t && !s.rival)); if (!c.wants.length) c.wants.push(pick(['water', 'chips', 'cola']));
  if (!G.silent && G.upg.member && type !== 'thief' && Math.random() < 0.3) { c.member = true; c.wants.push(pick(c.wants)); }
  if (pyr && pyr.items.length >= 8 && type !== 'thief' && Math.random() < 0.4) c.wants.push('cola');
  c.g.position.copy(G.silent ? EXIT : streetStart()); scene.add(c.g);
  c.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex('😊'), depthTest: false })); c.bubble.scale.setScalar(0.42); c.bubble.visible = false; c.bubble.renderOrder = 5; scene.add(c.bubble);
  c.barBg = new THREE.Sprite(barBgMat); c.barBg.scale.set(0.62, 0.075, 1); c.barBg.visible = false; scene.add(c.barBg);
  c.barFg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x8fdc9c })); c.barFg.center.set(0, 0.5); c.barFg.scale.set(0.58, 0.05, 1); c.barFg.visible = false; c.barFg.renderOrder = 2; scene.add(c.barFg);
  c.hitbox = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.7, 0.7), hiddenMat); c.hitbox.position.y = 0.85; c.hitbox.userData = { kind: 'cust', c }; c.g.add(c.hitbox); pickables.push(c.hitbox);
  customers.push(c); c.path = [V(1.5, 8.0), V(1.5, 4.5)];
  if (!G.silent) S.cust = (S.cust || 0) + 1;
  if (how === 'cross') { c.g.position.set(1, 0, 18.4); c.path = [V(1, 17.4), V(1.5, 13), V(1.5, 8.0), V(1.5, 4.5)]; say(c, '😤', 2); }
  if (!G.silent && type !== 'thief' && type !== 'infl' && how !== 'cross' && how !== 'opening' && Math.random() < 0.2) setupAsk(c);
  if (!G.silent) SFX.chime();
  if (type === 'infl' && !G.silent) toast('📸 网红来探店了！服务好她能带火你的店');
  return c;
}
export function say(c, e, t = 2.2) { c.bubble.material.map = emojiTex(e); c.bubble.material.needsUpdate = true; c.bubble.visible = true; c.bubbleT = t; }
export function setMood(c, m) { if (c.mood === m) return; c.mood = m; c.face.material.map = faceTex(m); c.face.material.needsUpdate = true; }
export function goTo(c, t) { c.path = route(c.g.position, t); }
export function nextTarget(c) {
  while (c.wants.length) {
    const t = c.wants.shift();
    const all = slots.filter(s => s.type === t && !s.rival), full = all.filter(s => s.items.length);
    if (!all.length) { say(c, '❓'); G.rep -= 0.015; (c.missed = c.missed || []).push(t); continue; }
    const s = pick(full.length ? full : all); c.cur = s; c.curType = t; c.state = 'shop'; goTo(c, s.stand); return;
  }
  if (c.type === 'thief') {
    if (c.basket.length) { c.state = 'escape'; c.speed *= 1.35; setMood(c, 'sneaky'); goTo(c, EXIT); }
    else leave(c);
    return;
  }
  if (c.basket.length) joinQueue(c);
  else if (c.missed && c.missed.length && !RV.dead && !c.staff && Math.random() < 0.6) {
    // didn't find it here → walks across the street to 7-Twelve
    setMood(c, 'sad'); say(c, '😕'); c.state = 'xrival'; c.npc = true; c.passer = true; c.xriv = true; S.toRival = (S.toRival || 0) + 1;
    goTo(c, EXIT); c.path.push(V(1.5, 13), V(1, 17.4), V(1, 19.6));
  }
  else { setMood(c, 'sad'); say(c, '😕'); leave(c); }
}
export function tryTake(c) {
  const s = c.cur, t = c.curType;
  const miss = () => (c.missed = c.missed || []).push(t);
  if (!s.items.length || s.type !== t) { say(c, '❓'); G.rep -= 0.02; miss(); return; }
  const ratio = P[t].price / P[t].mkt, sens = c.d.sens || 1, hasDisc = s.items.some(i => i.userData.disc && i.userData.exp >= G.day), lim = G.upg.haggle ? 1.25 : 1.1;
  if (c.type !== 'thief' && !hasDisc && ratio > lim && Math.random() < (ratio - lim) * 1.8 * sens) { say(c, '💸'); G.rep -= 0.02; miss(); return; }
  c.muls = c.muls || [];
  const m = takeBest(s, c); if (m < 0) { say(c, '🤢', 2); G.rep -= 0.04; toast('货架上只剩过期的' + P[t].n + '，顾客很嫌弃'); miss(); return; }
  c.basket.push(t); c.muls.push(m);
  if (c.type !== 'thief' && (ratio < 0.85 || (m < 1 && c.type === 'auntie')) && s.items.length && Math.random() < 0.55) { const m2 = takeBest(s, c); if (m2 >= 0) { c.basket.push(t); c.muls.push(m2); say(c, '😍', 1.5); } }
  else if (c.type === 'thief') { say(c, G.upg.cctv ? '🚨' : '👀', 2.5); if (G.upg.cctv && !c.flagged) { c.flagged = true; toast('监控报警：有人把' + P[t].n + '塞进口袋了！', 'warn'); SFX.alarm(); } }
  else if (m < 1) say(c, '🤑', 1.5);
  c.arms[0].rotation.x = -1.2; setTimeout(() => c.arms[0].rotation.x = 0, 350);
}
export function joinQueue(c) { c.state = 'queue'; c.qStart = performance.now(); queue.push(c); goTo(c, QPOS(queue.length - 1)); }
export function refreshQueue() { queue.forEach((q, i) => { if (q.state === 'queue') { const t = QPOS(i); if (q.g.position.distanceTo(t) > 0.1) q.path = [t]; } }); }
export function leave(c) { c.state = 'leave'; goTo(c, EXIT); }
export function removeFromQueue(c) { const i = queue.indexOf(c); if (i >= 0) queue.splice(i, 1); refreshQueue(); }
export function serve(c) {
  c.state = 'served'; c.total = 0; c.totalCents = 0; c.scanned = 0; c.belt = [];
  if (!c.opening && gumSlot.items.length && Math.random() < 0.35) { takeFromSlot(gumSlot); c.basket.push('gum'); (c.muls = c.muls || []).push(1); }
  c.basket.forEach((t, i) => {
    const it = makeItem(t); it.position.set(-5.88 + rnd(-0.08, 0.08), 1.07, 4.35 - i * 0.24); it.rotation.y = rnd(-0.6, 0.6);
    it.userData = { kind: 'belt', type: t, c, mul: (c.muls && c.muls[i]) || 1 }; scene.add(it); pickables.push(it); c.belt.push(it);
    it.scale.setScalar(0.01); setTimeout(() => tween(0.2, k => it.scale.setScalar(Math.max(0.01, k))), i * 120);
  });
  drawReg(0, TYPES[c.type].n + ' · ' + c.basket.length + '件');
  c.bellT = 3; c.serveAt = performance.now();
}
export function removeBelt(c) { for (const it of c.belt) { scene.remove(it); const i = pickables.indexOf(it); if (i >= 0) pickables.splice(i, 1); } c.belt = []; }
export function angryLeave(c) {
  if (payFor === c) closeOverlay();
  c.ask = null; removeBelt(c); removeFromQueue(c); setMood(c, 'angry'); say(c, '😡', 3); G.rep -= 0.12; S.lost++; SFX.bad();
  toast(c.d.n + '等不及走了，连击中断'); if (G.combo >= 3) shake(); G.combo = 0; leave(c);
}
export function finishCustomer(c, good) {
  if (c.lied && good) { G.rep -= 0.04; setTimeout(() => { say(c, '😤', 2); }, 300); toast('顾客：说好的全场半价呢？'); }
  removeFromQueue(c); setMood(c, good ? 'happy' : 'angry'); say(c, good ? '😊' : '😠', 2.5);
  S.served++; for (const t of c.basket) S.sold[t] = (S.sold[t] || 0) + 1;
  if (c.type === 'infl' && good) { if ((performance.now() - c.qStart) / 1000 < 30) { G.rep += 0.45; G.burst += 3; toast('📸 网红好评！接下来客流暴增'); } else { G.rep -= 0.2; toast('📸 网红嫌你太慢，发了条吐槽'); } }
  c.basket = []; c.muls = []; leave(c); drawReg(0, good ? '谢谢惠顾' : '');
}
export function removeCustomer(c) {
  if (c.phys) { const i = bodies.indexOf(c.phys); if (i >= 0) bodies.splice(i, 1); scene.remove(c.phys.obj); if (G.grab && G.grab.b === c.phys) { G.grab = null; scanVM.visible = !G.hold; } c.phys = null; }
  scene.remove(c.g, c.bubble, c.barBg, c.barFg); const i = pickables.indexOf(c.hitbox); if (i >= 0) pickables.splice(i, 1);
  customers.splice(customers.indexOf(c), 1);
}
export function arrive(c) {
  if (c.state === 'rvisit') { rivalVisit(c.type, c.rvisit); removeCustomer(c); return; }
  if (c.state === 'xrival') { rivalVisit(c.type, c.missed || [], true); removeCustomer(c); return; }
  if (c.state === 'enter') nextTarget(c);
  else if (c.state === 'shop') { const n = c.cur.normal; c.faceA = Math.atan2(-n.x, -n.z); c.timer = rnd(0.6, 1.2); c.next = () => { tryTake(c); nextTarget(c); }; }
  else if (c.state === 'queue') c.faceA = -Math.PI / 2;
  else if (c.state === 'ask') c.faceA = Math.PI;
  else if (c.state === 'leave') { if (!c.walkOff && c.g.position.z > 6.6 && c.g.position.z < 9.5) { c.walkOff = 1; c.path = [V(pick([-24, 24]), 8.4)]; } else removeCustomer(c); }
  else if (c.state === 'ped' || c.state === 'flee') { if (c.state === 'flee') { S.stolen++; S.stolenVal += c.basket.reduce((a, t) => a + P[t].price, 0); toast('小偷跑掉了'); } removeCustomer(c); }
  else if (c.state === 'rgo') doPrank(c);
  else if (c.state === 'rback') { c.state = 'rhome'; c.faceA = -Math.PI / 2; G.rivalT = rnd(70, 110) / (1 + G.rivalAnger * 0.4); setMood(c, 'neutral'); }
  else if (c.state === 'escape') {
    if (G.upg.alarm && Math.random() < 0.6) { SFX.alarm(); toast('🚨 防盗门报警，小偷被拦下了！'); catchThief(c, true); }
    else { c.state = 'flee'; c.path = [V(pick([-24, 24]), 8.6)]; toast('小偷抱着东西跑上街了！追出去！', 'warn'); }
  }
}
export function catchThief(c, auto) {
  const val = c.basket.reduce((a, t) => a + P[t].price, 0);
  G.money += val + 20; S.revenue += val; S.caught++; G.rep += 0.1; setMood(c, 'shock'); say(c, '😱', 3);
  if (auto) removeCustomer(c); else { c.state = 'leave'; c.speed = 2.6; goTo(c, EXIT); }
  floatText('抓到小偷 +' + fmt(val + 20), '#8fdc9c'); c.basket = []; c.muls = [];
}
export const tmpV = new THREE.Vector3(), camRight = new THREE.Vector3();
export function updateCustomer(c, dt) {
  if (c.phys) { physCust(c, dt); return; }
  const p = c.g.position; let moving = false;
  if (c.timer > 0) { c.timer -= dt; if (c.timer <= 0 && c.next) { const n = c.next; c.next = null; n(); } }
  else if (c.path.length) {
    const t = c.path[0], dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz), st = c.speed * dt;
    if (d <= st) { p.x = t.x; p.z = t.z; c.path.shift(); if (!c.path.length) arrive(c); }
    else { p.x += dx / d * st; p.z += dz / d * st; c.faceA = Math.atan2(dx, dz); moving = true; }
  }
  let da = c.faceA - c.g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); c.g.rotation.y += da * (1 - Math.exp(-10 * dt));
  if (moving) c.walkT += dt * c.speed * 5.5;
  const sw = moving ? Math.sin(c.walkT) : 0;
  c.legs[0].rotation.x = sw * 0.6; c.legs[1].rotation.x = -sw * 0.6;
  if (c.type !== 'infl') c.arms[1].rotation.x = sw * 0.5;
  c.body.position.y = 1.12 + (moving ? Math.abs(Math.cos(c.walkT)) * 0.05 : Math.sin(performance.now() / 400 + c.walkT) * 0.012);
  c.face.position.y = c.body.position.y + 0.22;
  const sc = c.d.scale || 1, top = p.y + 1.95 * sc;
  if (c.bubbleT > 0) { c.bubbleT -= dt; c.bubble.position.set(p.x, top + 0.35, p.z); if (c.bubbleT <= 0) c.bubble.visible = false; }
  const showBar = c.state === 'queue' || c.state === 'served' || c.state === 'ask';
  c.barBg.visible = c.barFg.visible = showBar;
  if (c.state === 'queue' || c.state === 'ask') {
    c.pat -= dt * (G.time >= 21 * 60 ? 3 : 1) * (isOut() ? 1.6 : 1); if (c.pat < c.patMax * 0.35) setMood(c, 'angry'); else setMood(c, 'neutral');
    if (c.pat <= 0) { angryLeave(c); return; }
  }
  if (showBar) {
    const k = clamp(c.pat / c.patMax, 0, 1);
    c.barBg.position.set(p.x, top + 0.08, p.z);
    c.barFg.position.copy(c.barBg.position).addScaledVector(camRight, -0.29);
    c.barFg.scale.x = 0.58 * k; c.barFg.material.color.setHex(k > 0.6 ? 0x8fdc9c : k > 0.3 ? 0xf7d774 : 0xff7a6a);
  }
  if (c.state === 'served') {
    c.pat -= dt * (G.time >= 21 * 60 ? 1 : 0.35); if (c.pat <= 0) { angryLeave(c); return; }
    if (!nearCounter()) { c.bellT -= dt; if (c.bellT <= 0) { c.bellT = 6; SFX.bell(); say(c, '🔔', 1.5); } }
  }
}

// one-time setup, called from main.js in the original start-up order
export function init() {
  legGeo = new THREE.CapsuleGeometry(0.09, 0.18, 4, 10); shoeGeo = RB(0.17, 0.09, 0.25, 0.04);
  ribTex = canvasTex(64, 64, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = 'rgba(0,0,0,.1)'; for (let x = 0; x < 64; x += 8) g.fillRect(x, 0, 3, 64); });
ribTex.wrapS = THREE.RepeatWrapping;
 ribTex.repeat.set(6, 1);
  EXIT = V(1.5, 8.2);
}

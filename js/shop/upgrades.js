import { fromCents, toCents } from '../money.js';
import { bi } from '../ui/language.js';
// shop/upgrades.js — store levels (Lv1-5), upgrade tree, rent, level visuals
import * as THREE from 'three';
import { SFX } from '../audio.js';
import { freezerG } from '../goods.js';
import { LINE, P } from '../products.js';
import { drawRivalSign, laterToast, newRival, rivalFillStart, rivalShelves, setRV } from '../rival.js';
import { spawnStaff } from '../staff.js';
import { G, S } from '../state.js';
import { banner, toast } from '../ui/hud.js';
import { renderPC } from '../ui/pc.js';
import { r1 } from '../util.js';
import { C, addCol, box, canvasTex, colliders, grad, lampLights, outline, pickables, redraw, scene, setCctvRect } from '../world/scene.js';
import { signTex, slots } from '../world/store.js';

// ===================== v0.9 STORE LEVELS & UPGRADE TREE =====================
// 店铺等级 milestones: bought in the CRT 升级 tab, gated by cash + 口碑; each level opens new cards and product lines
export const LVS = [null,
  { n: '街角小店', d: '两排货架、一个冷柜、一个收银台。先站稳脚跟。' },
  { n: '换新门头', cost: 400, rep: 3.2, d: '亮堂的新招牌，路人更愿意进门；开放鸡蛋', st: '新门头' },
  { n: '打通隔壁 · 扩建', cost: 800, rep: 3.5, d: '多出一整排货架；能装冷柜卖冰淇淋、请理货员', st: '扩建' },
  { n: '二楼仓库 + 灯箱', cost: 1300, rep: 3.8, d: '晚上招牌会亮；开放西瓜，能开第二收银台', st: '灯箱' },
  { n: '街角旗舰店', cost: 2000, rep: 4.1, d: '整条街最体面的店；开放进口饼干', st: '旗舰店' },
];
export const RENT = [0, 80, 110, 150, 200, 260];
export const rentOf = (lv, day) => RENT[lv] + 10 * Math.floor((day - 1) / 7);
// cat: 设施 / 能力 / 员工 / 装修 ; wage = daily pay for staff
export const UPG = [
  { id: 'belt', n: '加长传送带', d: '排队顾客耐心 +30%', cost: 300, lv: 1, cat: '设施' },
  { id: 'ad', n: '门口海报', d: '街上路过的人更愿意选你家', cost: 350, lv: 1, cat: '设施' },
  { id: 'shoes', n: '跑鞋', d: '走路快 15%，跑步快 25%', cost: 200, lv: 1, cat: '能力' },
  { id: 'alarm', n: '防盗门', d: '小偷出门时 60% 概率被拦下', cost: 450, lv: 2, cat: '设施' },
  { id: 'scan', n: '快手扫码', d: '扫一下顺带扫下一件，结账快一倍', cost: 350, lv: 2, cat: '能力' },
  { id: 'loud', n: '大嗓门', d: '「站住」喊得更远更准，还能把追你的大妈吓定 3 秒', cost: 250, lv: 2, cat: '能力' },
  { id: 'freezer', n: '冷冻柜', d: '开放冰淇淋：小朋友和学生的最爱', cost: 550, lv: 3, cat: '设施' },
  { id: 'selfpay', n: '自助收银机', d: '你不在收银台时，顾客 8 秒后自助结账（收九折）', cost: 600, lv: 3, cat: '设施' },
  { id: 'stocker', n: '雇理货员', d: '自动把储藏室的箱子搬上货架；偶尔偷懒，去拍拍他', cost: 350, lv: 3, cat: '员工', wage: 50 },
  { id: 'deco', n: '暖光装修', d: '灯光更温馨，口碑 +0.5', cost: 450, lv: 3, cat: '装修' },
  { id: 'lane2', n: '第二收银台 + 收银员', d: '队伍长了收银员会叫走后面的人；偶尔摸鱼要你去拍拍', cost: 800, lv: 4, cat: '员工', wage: 70 },
  { id: 'cctv', n: '监控', d: '人在街上也能看店里画面；小偷一伸手就报警', cost: 350, lv: 4, cat: '设施' },
  { id: 'strong', n: '大力', d: '扔东西、扔人都远 35%', cost: 400, lv: 4, cat: '能力' },
  { id: 'member', n: '会员卡', d: '老顾客更愿意回来，三成顾客会多买一件', cost: 600, lv: 4, cat: '能力' },
  { id: 'haggle', n: '砍价话术', d: '定价稍贵顾客也不太放回去', cost: 500, lv: 5, cat: '能力' },
  { id: 'neon', n: '霓虹招牌', d: '整条街最亮的招牌，抢客能力大涨', cost: 700, lv: 5, cat: '装修' },
];
export const CAT_COL = { '设施': '#8FD3B6', '能力': '#8FB8FF', '员工': '#F2C14E', '装修': '#FFB3A1' };
export const wagesOf = u => UPG.reduce((a, x) => a + (u[x.id] && x.wage ? x.wage : 0), 0);

// ===================== v0.9 STORE LEVEL VISUALS, UPGRADES, STAFF =====================
export let tarp = null, lane2G = null;
export function drawSign() {
  redraw(signTex, g => {
    const lv = G.lv, bg = lv >= 5 ? '#F2C14E' : lv >= 4 ? '#E5533D' : '#f28c6b';
    g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, 504, 120, 30); g.fill(); g.lineWidth = 8; g.strokeStyle = '#4a3426'; g.stroke();
    if (lv >= 2) { g.setLineDash([10, 10]); g.lineWidth = 4; g.strokeStyle = '#FFE9A8'; g.beginPath(); g.roundRect(16, 16, 480, 96, 22); g.stroke(); g.setLineDash([]); }
    g.fillStyle = lv >= 5 ? '#4a3426' : '#fff8ec'; g.font = '900 68px "PingFang SC","Microsoft YaHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(bi('街角超市', 'CORNER MART'), 240, 66, 400);
    g.font = '900 22px sans-serif'; g.fillStyle = lv >= 5 ? '#E5533D' : '#FFE9A8'; g.fillText('★'.repeat(lv), 444, 40); if (lv >= 2) g.fillText(bi(LVS[lv].st, ({ 2: 'SIGN', 3: 'ANNEX', 4: 'LIGHTBOX', 5: 'FLAGSHIP' })[lv]), 444, 92, 90);
  });
}
export function v09World() {
  // 扩建 tarp over the third shelf row until Lv3
  const tt = canvasTex(512, 180, g => { g.fillStyle = '#E9D3A8'; g.fillRect(0, 0, 512, 180); for (let x = -180; x < 512; x += 60) { g.fillStyle = '#F2C14E'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 30, 0); g.lineTo(x + 30 + 40, 26); g.lineTo(x + 40, 26); g.fill(); g.beginPath(); g.moveTo(x, 154); g.lineTo(x + 30, 154); g.lineTo(x + 70, 180); g.lineTo(x + 40, 180); g.fill(); } g.fillStyle = '#3B2A20'; g.font = '900 60px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('扩建中 · Lv3 开放', 256, 92); });
  tarp = new THREE.Mesh(new THREE.BoxGeometry(1.14, 1.98, 5.62), new THREE.MeshToonMaterial({ map: tt, gradientMap: grad })); tarp.position.set(5, 0.99, -1.5); scene.add(tarp);
  drawSign(); addEventListener('cm-languagechange', drawSign); setRV(newRival()); rivalFillStart(); drawRivalSign(); rivalShelves();
}
export function setLevel(lv, silent) {
  G.lv = lv; if (tarp) tarp.visible = lv < 3; drawSign();
  if (silent) return;
  const cards = UPG.filter(u => u.lv === lv).map(u => u.n), lines = Object.keys(LINE).filter(t => LINE[t] === lv).map(t => P[t].n);
  if (lv === 3) laterToast('隔壁打通了！第三排货架可以上货了', 'good', 1400);
  laterToast('解锁：' + cards.concat(lines.map(n => n + '（进货）')).join('、'), 'good', 2600);
}
export function buildLane2() {
  if (lane2G) return; lane2G = new THREE.Group(); scene.add(lane2G);
  outline(box(0.9, 0.95, 1.5, C.CORAL, -6.6, 0.475, -0.9, 0.06, lane2G), 1.02); box(0.98, 0.08, 1.58, C.MINT, -6.6, 0.98, -0.9, 0.03, lane2G);
  outline(box(0.36, 0.22, 0.36, 0xfff1dc, -6.72, 1.13, -1.35, 0.04, lane2G), 1.04);
  addCol(-7.05, -1.65, -6.15, -0.15); colliders[colliders.length - 1].h = 1.05;
}
export function applyUpg(id) {
  G.upg[id] = true;
  if (id === 'deco') { lampLights.forEach(l => { l.intensity = 9; l.color.setHex(0xffc27a); }); scene.background.setHex(0xf7dcc0); }
  if (id === 'freezer') {
    freezerG.visible = true;
    if (!colliders.some(c => c.freezer)) { addCol(5.35, -5.95, 7.15, -5.05); Object.assign(colliders[colliders.length - 1], { h: 0.86, freezer: 1 }); }
    for (const s of slots) if (s.lockUpg === 'freezer') { s.tg.visible = true; if (!pickables.includes(s.hit)) pickables.push(s.hit); }
  }
  if (id === 'stocker') spawnStaff('stocker');
  if (id === 'lane2') { buildLane2(); spawnStaff('cashier'); }
  if (id === 'cctv') setCctvRect(null);
}
export function buyUpg(id) {
  const u = UPG.find(x => x.id === id); if (!u || G.upg[id]) return;
  if (G.lv < u.lv) { toast('店铺 Lv' + u.lv + ' 才能装'); SFX.bad(); return; }
  if (G.money < u.cost) { toast('钱不够了'); SFX.bad(); return; }
  G.money = fromCents(toCents(G.money - u.cost)); S.cost += u.cost; SFX.cash(); applyUpg(id);
  if (id === 'deco') G.rep += 0.5;
  toast(u.n + (u.cat === '员工' ? ' 上岗了' : ' 已升级'), 'good'); renderPC();
}
export function buyLevel() {
  const nx = LVS[G.lv + 1]; if (!nx) return;
  if (G.rep < nx.rep) { toast('口碑要到 ' + nx.rep + ' 才能升级'); SFX.bad(); return; }
  if (G.money < nx.cost) { toast('钱不够了'); SFX.bad(); return; }
  G.money = fromCents(toCents(G.money - nx.cost)); S.cost += nx.cost; SFX.cash(); setLevel(G.lv + 1); banner('店铺升到 Lv' + G.lv, nx.n); renderPC();
}

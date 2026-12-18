// day.js — day cycle: start, market arrivals, 打烊结算, lighting
import * as THREE from 'three';
import { SFX, tone } from './audio.js';
import { clearOpening, updateOpening } from './opening.js';
import { payFor } from './checkout.js';
import { stripEmo } from './copy.js';
import { customers, removeCustomer, spawnCustomer } from './customers.js';
import { dayFresh, inspectExpired } from './goods.js';
import { ACH } from './physics.js';
import { RV, applyRivalDead, leakReceipt, marketShopper, rivalEvening, rivalMorning, rivalVisit, storeFull } from './rival.js';
import { saveGame } from './save.js';
import { rentOf, wagesOf } from './shop/upgrades.js';
import { G, GOALS, S, newStats, setS } from './state.js';
import { banner, toast, updateHUD } from './ui/hud.js';
import { checkSvg, crossSvg, starSvg } from './ui/icons.js';
import { showOverlay, uiOpen } from './ui/overlay.js';
import { $, clamp, pick, r1, rnd } from './util.js';
import { flash, hemi, lampLights, scene, sun } from './world/scene.js';
import { drawOpen, pc, windowMat } from './world/store.js';
import { isOut, v5Day } from './world/street.js';

// ---------- day ----------
export function startDay() {
  clearOpening(); setS(newStats()); G.time = 7 * 60; G.open = false; G.prep = true; G.closedForDay = false; G.outage = 0; G.fakeDone = false; G.spawnT = 2; G.mktT = 1.5; G.closing = false;
  rivalMorning();
  const pool = GOALS.slice(); G.goals = []; for (let i = 0; i < 3; i++) G.goals.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  G.event = G.day >= 2 && Math.random() < 0.75 ? pick(['rain', 'outage', 'infl', 'fake']) : null;
  G.outageAt = G.event === 'outage' ? rnd(11, 16) * 60 : -1; G.inflAt = G.event === 'infl' ? rnd(11.5, 13) * 60 : -1;
  const EV = { rain: '🌧️ 今日暴雨：泡面和咖啡要卖爆了，多备点货', outage: '⚡ 天气预报：今天下午可能会停电', infl: '📸 听说今天有网红要来探店', fake: '💀 警方提醒：附近出现假钞，大额现金记得验钞' };
  windowMat.color.setHex(G.event === 'rain' ? 0x9fb3c2 : 0xffd9a0);
  $('rain').style.display = G.event === 'rain' ? 'block' : 'none';
  drawOpen(); updateHUD();
  G.goalSeen = {}; G.rushShown = {}; G.chaos = 0; G.policeT = -1; G.pyrDone = 0; dayFresh(); v5Day();
  if (G.started) setTimeout(() => !G.opening && banner('第 ' + G.day + ' 天', G.event ? stripEmo(EV[G.event]).split('：')[0] : '去门口翻牌开门'), 200);
  if (G.event) setTimeout(() => toast(EV[G.event]), 1600);
}
export function endDay() {
  clearOpening();
  // shoppers still on their way to 7-Twelve get counted before the books close
  for (const c of customers.slice()) { if (c.state === 'rvisit') { rivalVisit(c.type, c.rvisit); removeCustomer(c); } else if (c.state === 'xrival') { rivalVisit(c.type, c.missed || [], true); removeCustomer(c); } }
  const rvRev = r1(RV.dayRev), rvAlive = !RV.dead;
  G.rivalWin = rvAlive && S.revenue > rvRev; if (G.rivalWin) G.money += 50;
  rivalEvening();
  G.closedForDay = true; G.open = false; drawOpen();
  const rent = rentOf(G.lv, G.day), wage = wagesOf(G.upg); G.money = Math.round((G.money - rent - wage) * 100) / 100;
  let gb = 0;
  const goalRes = G.goals.map(g => { const ok = g.ok(S); if (ok) { G.money += 60; gb += 60; G.rep += 0.1; } return `<li><span class="bx" style="width:22px;height:22px;border:2.5px solid #3B2A20;border-radius:4px;position:relative;flex:none">${ok ? checkSvg.replace('<svg ', '<svg style="position:absolute;left:-2px;top:-10px;width:30px;height:30px;overflow:visible" ') : crossSvg.replace('<svg ', '<svg style="position:absolute;left:-4px;top:-4px;width:26px;height:26px" ')}</span>${g.t}<b>${ok ? '+60.00' : '—'}</b></li>`; }).join('');
  // market share & history
  const myC = S.cust || 0, rvC = rvAlive ? RV.dayCust : 0, share = myC + rvC ? myC / (myC + rvC) : 1;
  G.hist.push({ d: G.day, mr: r1(S.revenue), rr: rvRev, mc: myC, rc: rvC, mp: r1(G.rep), rp: r1(RV.rep), sh: Math.round(share * 100) }); if (G.hist.length > 30) G.hist.shift();
  // weekly 对决
  let duel = '', duelBonus = 0;
  if (G.day % 7 === 0 && rvAlive) {
    const wk = G.hist.slice(-7), my = wk.reduce((a, h) => a + h.mr, 0), rv = wk.reduce((a, h) => a + h.rr, 0), win = my >= rv;
    if (win) { duelBonus = 300; G.money += 300; G.rep += 0.15; RV.rep = clamp(RV.rep - 0.3, 0.5, 5); } else { G.rep -= 0.3; RV.money += 300; RV.rep = clamp(RV.rep + 0.15, 0.5, 5); }
    duel = `<div class="duel ${win ? 'win' : 'lose'}"><b>第 ${G.day / 7} 周对决 · ${win ? '你赢了' : '你输了'}</b><span>本周营业额 你 ¥${my.toFixed(0)} : 对面 ¥${rv.toFixed(0)}</span><span>${win ? '奖金 +¥300，口碑 +0.15；对面口碑 -0.3' : '你的口碑 -0.3；对面拿走奖金'}</span></div><div class="dash"></div>`;
  }
  let rvDown = false; if (rvAlive && RV.debtDays >= 2) { rvDown = true; applyRivalDead(); G.won = true; }
  G.lossDays = G.money < 0 ? G.lossDays + 1 : 0; G.over = G.lossDays >= 2; G.winPending = rvDown && !G.over;
  const profit = Math.round((S.revenue - S.cost - rent - wage + gb + (G.rivalWin ? 50 : 0) + duelBonus) * 100) / 100;
  let st = ''; for (let i = 1; i <= 5; i++) st += starSvg(G.rep >= i - 0.25 ? '#FFB938' : '#fff').replace('<svg ', '<svg style="width:26px;height:26px" ');
  const now = new Date(); const ds = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const pc = v => Math.round(v * 100) + '%', mine = share, vs = rvAlive || rvDown ? `<div class="vs"><div class="vh"><span></span><b>街角</b><b>7-Twelve</b></div>
  <div><span>营业额</span><b class="${S.revenue >= rvRev ? 'up' : ''}">¥${S.revenue.toFixed(0)}</b><b class="${rvRev > S.revenue ? 'up' : ''}">¥${rvRev.toFixed(0)}</b></div>
  <div><span>客流</span><b>${myC} 人</b><b>${rvC} 人</b></div><div><span>口碑</span><b>${G.rep.toFixed(1)}</b><b>${RV.rep.toFixed(1)}</b></div>
  <div><span>市场份额</span><b class="${mine >= 0.5 ? 'up' : ''}">${pc(mine)}</b><b class="${mine < 0.5 ? 'up' : ''}">${pc(1 - mine)}</b></div>
  <div class="sbar"><i style="width:${pc(mine)}"></i></div>
  <div class="vf"><span>${G.rivalWin ? '今天营业额赢过对面 +¥50' : '今天营业额输给对面'}</span><span>${G.day % 7 ? '距周对决还有 ' + (7 - G.day % 7) + ' 天' : '本周对决见下方'}</span></div></div><div class="dash"></div>` : '<div class="rs">对面已经倒闭，整条街都是你的</div><div class="dash"></div>';
  $('endBody').innerHTML = `<div class="rh">街角超市</div><div class="rh" style="font:900 22px var(--fb);margin-top:4px">第 ${G.day} 天 · 打烊结算</div><div class="rs">${ds}  21:00  收银员：老板 · Lv${G.lv}</div><div class="dash"></div>
  <div class="rows"><span>营业额</span><b>+ ${S.revenue.toFixed(2)}</b>${S.tips ? `<span>（含小费）</span><b>${S.tips.toFixed(2)}</b>` : ''}<span>进货 / 升级</span><b>- ${S.cost.toFixed(2)}</b><span>房租水电</span><b>- ${rent.toFixed(2)}</b>${wage ? `<span>员工工资</span><b>- ${wage.toFixed(2)}</b>` : ''}<span>目标奖励</span><b>+ ${gb.toFixed(2)}</b>${G.rivalWin ? '<span>赢过对面</span><b>+ 50.00</b>' : ''}${duelBonus ? '<span>周对决奖金</span><b>+ 300.00</b>' : ''}</div><div class="dash"></div>
  <div class="rows"><span class="big" style="color:${profit >= 0 ? '#2E9E5B' : '#E5533D'}">今日利润</span><b class="big" style="color:${profit >= 0 ? '#2E9E5B' : '#E5533D'}">${profit >= 0 ? '+' : ''} ${profit.toFixed(2)}</b><span>现金余额</span><b class="${G.money < 0 ? 'neg' : ''}">${G.money.toFixed(2)}</b></div><div class="dash"></div>
  ${G.lossDays === 1 ? '<div class="warnline">现金是负数！明天打烊还为负就破产</div><div class="dash"></div>' : ''}
  <div style="font:400 24px var(--fh)">对面 7-Twelve</div>${vs}${duel}${leakReceipt()}
  <div class="rows"><span>服务顾客</span><b>${S.served} 人</b><span class="${S.lost ? 'neg' : ''}">流失顾客</span><b class="${S.lost ? 'neg' : ''}">${S.lost} 人</b><span class="${S.toRival ? 'neg' : ''}">没货跑去对面</span><b class="${S.toRival ? 'neg' : ''}">${S.toRival || 0} 人</b><span>从对面抢来</span><b>${S.crossIn || 0} 人</b><span class="${S.changeErr ? 'neg' : ''}">找零失误</span><b class="${S.changeErr ? 'neg' : ''}">${S.changeErr} 次</b><span>抓到小偷</span><b>${S.caught}</b><span>被偷走</span><b>${S.stolen}</b><span>扔飞顾客</span><b>${S.thrown || 0}</b><span class="${S.broken ? 'neg' : ''}">摔碎商品</span><b class="${S.broken ? 'neg' : ''}">${S.broken || 0}</b><span>成就</span><b>${Object.keys(G.ach).length}/${Object.keys(ACH).length}</b></div><div class="dash"></div>
  <div style="font:400 24px var(--fh)">今日目标</div><ul class="gl">${goalRes}</ul><div class="dash"></div>
  <div style="display:flex;justify-content:space-between;align-items:center;font-size:20px"><span>口碑</span><span>${st}</span></div>
  <div class="bar" style="height:30px;justify-content:center">${$('barcode').innerHTML}</div><div class="rs" style="margin-top:10px">${G.over ? '……' : saveGame(true) ? '已自动存档 · 下次从第 ' + (G.day + 1) + ' 天开始' : '谢谢惠顾 · 明天见'}</div>`;
  const sp = $('stamp'); sp.className = G.over || profit < 0 ? 'loss' : ''; sp.innerHTML = `${G.over ? '破产' : profit >= 0 ? '盈利' : '亏损'}<small>DAY ${G.day}</small>`;
  $('nextDay').textContent = G.over ? '看看结局' : rvDown ? '对面倒闭了！' : `开始第 ${G.day + 1} 天`;
  showOverlay('end'); SFX.chime(); setTimeout(() => { if (uiOpen === 'end') SFX.bad && tone(160, 0.12, 'square', 0.15); }, 1250);
}
export function pickType() {
  const h = G.time / 60, w = { office: (h >= 11.5 && h < 13.5) || (h >= 8 && h < 9.5) ? 5 : 2, auntie: h >= 16.5 && h < 19.5 ? 5 : 2, kid: h >= 15 ? 2 : 1, student: 2, thief: h >= 10 ? (isOut() ? 1.2 : 0.55) : 0, infl: 0.15 };
  let tot = 0; for (const k in w) tot += w[k]; let r = Math.random() * tot; for (const k in w) { r -= w[k]; if (r <= 0) return k; } return 'student';
}
export function updateDay(dt) {
  updateOpening(dt);
  if (G.prep || G.closedForDay) return;
  G.time += dt * 2;
  const h = G.time / 60;
  G.rushShown = G.rushShown || {};
  if (h >= 11.8 && !G.rushShown.l) { G.rushShown.l = 1; banner('午高峰来了！', '上班族要赶时间，快扫快找'); SFX.horn(); }
  if (h >= 17 && !G.rushShown.e) { G.rushShown.e = 1; banner('晚高峰来了！', '大妈们的大单要来了'); SFX.horn(); }
  if (h >= 10.5 && !G.rushShown.x) { G.rushShown.x = 1; inspectExpired(); }
  if (G.outageAt > 0 && G.time >= G.outageAt) { G.outageAt = -1; G.outage = 30; banner('停电了！', '手电筒已打开'); SFX.bad(); }
  if (G.outage > 0) { G.outage -= dt; if (G.outage <= 0) toast('💡 来电了'); }
  if (G.inflAt > 0 && G.time >= G.inflAt && G.open) { G.inflAt = -1; spawnCustomer('infl'); }
  if (G.time >= 21 * 60 && G.open) { G.open = false; drawOpen(); toast('🌙 21:00 到了，挂上休息中，送走最后的客人'); G.closing = true; }
  if (G.time >= 21 * 60 && !customers.some(c => !c.ped && !c.npc) && !payFor) { G.closing = false; endDay(); return; }
  // v0.9: one street market shared by both stores; each shopper picks a store (see storeScores)
  if (!G.closing && G.time < 21 * 60) {
    G.mktT -= dt;
    if (G.mktT <= 0) {
      const rush = (h >= 11.8 && h < 13.5) || (h >= 17 && h < 19.5);
      // the neighbourhood gets busier as the street matures: +4% shoppers a day, up to +60%
      G.mktT = (rush ? 2.8 : 5.2) / Math.min(1.6, 1 + 0.04 * (G.day - 1)) * (G.event === 'rain' ? 1.15 : 1) * (RV.dead ? 1.35 : 1) * rnd(0.7, 1.3);
      marketShopper();
    }
    if (G.open && G.burst > 0) { G.spawnT -= dt; if (G.spawnT <= 0) { G.burst--; G.spawnT = 2; if (!storeFull()) spawnCustomer(pickType()); } }
  }
}
export const SKY = [[7, 0xffd9a0], [10, 0xfff1d0], [13, 0xd8f1ff], [17, 0xffc890], [19.5, 0xf08a6a], [21, 0x3a3f70], [24, 0x1d2040]];
export const cA = new THREE.Color(), cB = new THREE.Color();
export function updateLight() {
  const h = G.time / 60; let i = 0; while (i < SKY.length - 2 && h > SKY[i + 1][0]) i++;
  const k = clamp((h - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0]), 0, 1);
  cA.setHex(SKY[i][1]); cB.setHex(SKY[i + 1][1]); cA.lerp(cB, k);
  if (G.event === 'rain') cA.lerp(new THREE.Color(0x8a9aa8), 0.6);
  windowMat.color.copy(cA);
  const out = G.outage > 0;
  hemi.intensity = out ? 0.12 : 1.15; sun.intensity = out ? 0.05 : (h > 19 ? 0.5 : 1.1);
  lampLights.forEach(l => l.visible = !out); flash.intensity = out ? 30 : 0;
  scene.background.setHex(out ? 0x20222c : G.upg.deco ? 0xf7dcc0 : 0xf3e3cc); scene.fog.color.copy(scene.background); if (!out && isOut()) { scene.background.copy(cA); scene.fog.color.copy(cA); }
}

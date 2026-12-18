import { fromCents, toCents } from '../money.js';
// ui/pc.js — CRT computer: 进货 / 升级 / 道具 / 对手
import { SFX } from '../audio.js';
import { TT } from '../copy.js';
import { LIFE } from '../goods.js';
import { P, lineLv, lineOpen } from '../products.js';
import { RV, pMe, rLineOpen, shareNow, storeScores } from '../rival.js';
import { CAT_COL, LVS, UPG, rentOf, wagesOf } from '../shop/upgrades.js';
import { G, S } from '../state.js';
import { toast } from './hud.js';
import { icoSvg } from './icons.js';
import { showOverlay } from './overlay.js';
import { nextTut } from './tutorial.js';
import { $, fmt, r1 } from '../util.js';
import { boxes, slots } from '../world/store.js';
import { TOOLS } from '../world/street.js';

// PC
export let pcTab = 'order';
export function setPcTab(v) { pcTab = v; }
export function openPC(tab) { pcTab = tab; renderPC(); $('pcBody').scrollTop = 0; showOverlay('pc'); }
export function ordersHtml() {
  if (!G.orders.length) return TT('下单后约 10 秒送到后门储藏室，按 E 抱箱上架。', '下单后约 10 秒送到后门储藏室，对准箱子点「抓/用」抱起来上架。');
  return '<svg class="truck" viewBox="0 0 80 40"><rect x="2" y="4" width="50" height="26" fill="#E5533D" stroke="#000" stroke-width="2"/><rect x="52" y="12" width="24" height="18" fill="#F2C14E" stroke="#000" stroke-width="2"/><circle cx="16" cy="32" r="6" fill="#333"/><circle cx="64" cy="32" r="6" fill="#333"/></svg><b>配送中</b>' + G.orders.map(o => { const n = Math.round(10 - o.eta); let bars = ''; for (let i = 0; i < 10; i++) bars += `<i class="${i < n ? '' : 'e'}"></i>`; return `<span>${P[o.type].n}</span><div class="prog">${bars}</div>`; }).join('');
}
export function renderPC() {
  document.querySelectorAll('#pcTabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === pcTab));
  $('pcMoney').textContent = '余额 ' + fmt(G.money);
  let h = '';
  if (pcTab === 'order') {
    h = '<div class="grid">' + Object.keys(P).map(k => { const p = P[k], cost = r1(p.cost * 12), stock = slots.filter(s => s.type === k && !s.rival).reduce((a, s) => a + s.items.length, 0) + boxes.filter(b => b.userData.type === k).reduce((a, b) => a + b.userData.count, 0);
      const open = lineOpen(k), why = G.lv < lineLv(k) ? 'Lv' + lineLv(k) + ' 解锁' : '先装冷冻柜';
      return `<div class="card${open ? '' : ' lock'}">${icoSvg(k, 'ic')}<b>${p.n}</b><span class="pr">${fmt(cost)} / 12件</span><span class="sm">${p.cold ? '冷柜' : p.frozen ? '冷冻柜' : p.impulse ? '收银台旁' : '货架'}${LIFE[k] ? ' · 保质' + LIFE[k] + '天' : ''} · 店内 ${stock} 件</span>${open && stock <= 4 ? '<span class="low">缺货</span>' : ''}${open ? `<button data-buy="${k}">订一箱</button>` : `<button disabled>${why}</button>`}</div>`; }).join('') + '</div>';
    h += '<div class="orders">' + ordersHtml() + '</div>';
  } else if (pcTab === 'tool') {
    h = '<div class="grid">' + TOOLS.map(u => `<div class="card up"><div class="hd" style="background:${u.col};display:flex;align-items:center;gap:10px">${icoSvg(u.id, 'ic').replace('class="ic"', 'class="ic" style="width:40px;height:40px"')}${u.n}</div><div class="sm">${u.d}</div><button data-tool="${u.id}">购买 ${fmt(u.cost)}</button></div>`).join('') + '</div>';
  } else if (pcTab === 'rival') h = rivalTabHtml();
  else h = upgTabHtml();
  $('pcBody').innerHTML = h;
}
export function upgTabHtml() {
  const nx = LVS[G.lv + 1], okR = nx && G.rep >= nx.rep, okM = nx && G.money >= nx.cost;
  let h = `<div class="lvbar"><div class="lvl"><small>店铺等级</small><b>Lv${G.lv}</b><i>${'★'.repeat(G.lv)}${'☆'.repeat(5 - G.lv)}</i><span>${LVS[G.lv].n}</span></div>`;
  h += nx ? `<div class="lvnext"><b>下一级 · ${nx.n}</b><span>${nx.d}</span><span><em class="req ${okM ? 'ok' : ''}">¥${nx.cost}</em><em class="req ${okR ? 'ok' : ''}">口碑 ≥ ${nx.rep}</em></span></div><button data-lv="1" ${okR && okM ? '' : 'disabled'}>${okR && okM ? '升级 ' + fmt(nx.cost) : !okR ? '口碑不够' : '钱不够'}</button>`
    : '<div class="lvnext"><b>已经是旗舰店了</b><span>整条街最好的店面</span></div>';
  h += `</div><div class="lvinfo">房租 ¥${rentOf(G.lv, G.day)}/天（每升一级、每过一周都会涨）${wagesOf(G.upg) ? ' · 工资 ¥' + wagesOf(G.upg) + '/天' : ''}</div><div class="grid">`;
  for (const u of UPG) {
    const own = G.upg[u.id], lock = G.lv < u.lv, wage = u.wage ? `<br>工资 ¥${u.wage}/天` : '';
    h += `<div class="card up${lock ? ' lock' : ''}"><div class="hd" style="background:${lock ? '#d6d0c4' : CAT_COL[u.cat]}">${u.n}<small class="cat">${u.cat}</small></div><div class="sm">${u.d}${wage}</div>` +
      (own ? `<div class="own">${u.cat === '员工' ? '已雇佣' : '已安装'}</div>` : lock ? `<button disabled>Lv${u.lv} 解锁</button>` : `<button data-upg="${u.id}">购买 ${fmt(u.cost)}</button>`) + '</div>';
  }
  return h + '</div>';
}
export function rivalTabHtml() {
  if (RV.dead) return '<div class="rvdead"><b>7-Twelve 已倒闭</b><span>对面挂上了「旺铺招租」。整条街的客人现在都是你的。</span></div>' + histHtml();
  const sh = shareNow(), pct = v => v == null ? '—' : Math.round(v * 100) + '%';
  const basket = ['cola', 'chips', 'water', 'bread', 'noodle', 'milk'], sc = storeScores(basket, ''), p = pMe(basket, 'near') / 2 + pMe(basket, 'far') / 2;
  const F = { rep: '口碑', price: '价格', stock: '有没有货', queue: '排队', promo: '招揽 / 捣乱', store: '店面 / 会员' };
  const card = (me) => me ? `<div class="vsc me"><b>街角超市</b><span>Lv${G.lv} · 口碑 ${G.rep.toFixed(1)}</span><span>现金 ¥${G.money.toFixed(0)}</span><span>员工 ${(G.upg.stocker ? 1 : 0) + (G.upg.lane2 ? 1 : 0)} 人</span></div>`
    : `<div class="vsc rv"><b>7-Twelve</b><span>Lv${RV.lv} · 口碑 ${RV.rep.toFixed(1)}</span><span>现金 约 ¥${Math.round(RV.money / 50) * 50}</span><span>店员 ${RV.clerks} 人${RV.promo ? ' · 今天' + (RV.promo === 'sign' ? '立了假打折牌' : '在发传单') : ''}</span></div>`;
  let h = `<div class="vsTop">${card(1)}<div class="vsm"><small>今日客流份额</small><b>${pct(sh)} : ${pct(sh == null ? null : 1 - sh)}</b><div class="sbar"><i style="width:${sh == null ? 50 : Math.round(sh * 100)}%"></i></div><small>路人选你家 ≈ ${Math.round(p * 100)}%</small></div>${card(0)}</div>`;
  h += '<div class="rvsec"><h5>街坊怎么选店（越长越占优）</h5><div class="why">' + Object.keys(F).map(k => { const d = sc.f[k][0] - sc.f[k][1], w = Math.min(50, Math.abs(d) * 30); return `<div><span>${F[k]}</span><i><b class="${d >= 0 ? 'me' : 'rv'}" style="width:${w}%;${d >= 0 ? 'left:50%' : 'right:50%'}"></b></i><em>${d >= 0.05 ? '你占优' : d <= -0.05 ? '对面占优' : '持平'}</em></div>`; }).join('') + '</div></div>';
  h += histHtml();
  h += '<div class="rvsec"><h5>价格对比（绿 = 你更便宜）</h5><div class="ptab">' + Object.keys(P).filter(t => !P[t].impulse).map(t => { const a = P[t].price, b = RV.price[t], ro = rLineOpen(t); return `<div class="${!ro ? '' : a < b - 0.05 ? 'cheap' : a > b + 0.05 ? 'dear' : ''}">${icoSvg(t, 'ic')}<span>${P[t].n}</span><b>${fmt(a)}</b><b>${ro ? fmt(b) : '不卖'}</b></div>`; }).join('') + '</div></div>';
  const rvUp = UPG.filter(u => RV.upg[u.id]).map(u => u.n);
  h += `<div class="rvsec"><h5>对面已装</h5><div class="tags">${rvUp.length ? rvUp.map(n => `<span>${n}</span>`).join('') : '<span>还没装什么</span>'}</div></div>`;
  return h;
}
export function histHtml() {
  const hs = G.hist.slice(-7); if (!hs.length) return '<div class="rvsec"><h5>近 7 天</h5><div class="sm">打烊后这里会出现每天的营业额对比</div></div>';
  const mx = Math.max(1, ...hs.map(x => Math.max(x.mr, x.rr)));
  const wk = G.hist.filter(x => Math.ceil(x.d / 7) === Math.ceil(G.day / 7)), wm = wk.reduce((a, x) => a + x.mr, 0), wr = wk.reduce((a, x) => a + x.rr, 0);
  return `<div class="rvsec"><h5>近 7 天营业额 <small>本周 你 ¥${wm.toFixed(0)} : 对面 ¥${wr.toFixed(0)}（每 7 天对决一次）</small></h5><div class="hist">` + hs.map(x => `<div><span>D${x.d}</span><i><b class="me" style="width:${x.mr / mx * 100}%"></b><b class="rv" style="width:${x.rr / mx * 100}%"></b></i><em>${x.sh}%</em></div>`).join('') + '</div><div class="lg"><i class="me"></i>你 <i class="rv"></i>7-Twelve · 右边数字是你的客流份额</div></div>';
}
export function buy(k) {
  if (!lineOpen(k)) { toast(G.lv < lineLv(k) ? '店铺 Lv' + lineLv(k) + ' 才能卖' + P[k].n : '先装冷冻柜'); SFX.bad(); return; }
  const cost = r1(P[k].cost * 12); if (G.money < cost) { toast('钱不够了'); SFX.bad(); return; }
  G.money = fromCents(toCents(G.money - cost)); S.cost += cost; G.orders.push({ type: k, eta: 10 }); SFX.good(); renderPC();
  if (G.tut === 0) nextTut();
}

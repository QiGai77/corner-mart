// ui/hud.js — HUD: money, 口碑, clock, goals, share chip, toasts, banners
import { SFX } from '../audio.js';
import { stripEmo } from '../copy.js';
import { queue } from '../customers.js';
import { RV, shareNow } from '../rival.js';
import { G, S } from '../state.js';
import { checkSvg, starSvg } from './icons.js';
import { $, clamp } from '../util.js';

export const money = { shown: 800 };

export function banner(t, sub) {
  const b = $('banner'); b.innerHTML = `<div>${t}${sub ? '<small>' + sub + '</small>' : ''}</div>`; b.style.display = 'block';
  clearTimeout(banner.tm); banner.tm = setTimeout(() => b.style.display = 'none', 2200);
}
export function bumpReg() { const r = $('reg'); r.classList.remove('bump'); void r.offsetWidth; r.classList.add('bump'); }

// ---------- HUD helpers ----------
export function toast(t, kind) {
  const raw = String(t), txt = stripEmo(raw);
  if (!kind) kind = /完成|抓到|好评|上手|拦下|来电|货到|已升级|真钞/.test(raw) ? 'good' : /停电|暴雨|假钞|网红|提醒|预报|21:00/.test(raw) ? 'warn' : '';
  const lab = kind === 'good' ? '好消息' : kind === 'warn' ? '广播' : '注意';
  const d = document.createElement('div'); d.className = 'toast ' + kind; d.innerHTML = `<i>${lab}</i><span></span>`; d.lastChild.textContent = txt;
  $('toasts').appendChild(d); setTimeout(() => d.remove(), 3300); const tMax = matchMedia('(max-height:600px)').matches ? 2 : 3; while ($('toasts').children.length > tMax) $('toasts').firstChild.remove();
}
export function floatText(t, col, sub) { const d = document.createElement('div'); d.className = 'float'; d.textContent = stripEmo(t); if (col) d.style.color = col; if (sub) { const s2 = document.createElement('small'); s2.textContent = sub; d.appendChild(s2); } document.body.appendChild(d); setTimeout(() => d.remove(), 1300); }
export function shake() { document.body.classList.add('shakeAll'); setTimeout(() => document.body.classList.remove('shakeAll'), 350); }
export function stars(r) { let s = ''; for (let i = 1; i <= 5; i++) s += r >= i - 0.25 ? '★' : r >= i - 0.75 ? '⯪' : '☆'; return s; }
export function updateHUD() {
  G.rep = clamp(G.rep, 0.5, 5);
  const diff = G.money - money.shown;
  if (Math.abs(diff) > 0.05) { money.shown += diff * 0.35 + Math.sign(diff) * 0.1; if (Math.abs(G.money - money.shown) < 0.15) money.shown = G.money; $('money').className = diff > 0 ? 'up' : 'down'; }
  else { money.shown = G.money; $('money').className = ''; }
  $('money').textContent = money.shown.toFixed(1);
  let st = ''; for (let i = 1; i <= 5; i++) st += starSvg(G.rep >= i - 0.25 ? '#FFB938' : G.rep >= i - 0.75 ? '#FFE2A0' : '#fff');
  if ($('rep').dataset.v !== st) { $('rep').innerHTML = st; $('rep').dataset.v = st; }
  $('repN').textContent = '口碑 ' + G.rep.toFixed(1);
  const h = Math.floor(G.time / 60), m = Math.floor(G.time % 60);
  $('day').textContent = `第 ${G.day} 天`; $('clock').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  $('hh').setAttribute('transform', `rotate(${(G.time / 60 % 12) * 30})`); $('mh').setAttribute('transform', `rotate(${(G.time % 60) * 6})`);
  const hr = G.time / 60, rush = (hr >= 11.8 && hr < 13.5) ? '午高峰 · ' : (hr >= 17 && hr < 19.5) ? '晚高峰 · ' : '';
  $('status').textContent = G.prep ? '准备中 · 去门口翻牌开门' : G.closedForDay ? '已打烊' : G.open ? rush + '排队 ' + queue.length + ' 人' : '暂停营业';
  $('goalsSub').textContent = `DAY ${String(G.day).padStart(2, '0')}   NO.${String(1000 + G.day * 7).slice(1)}`;
  G.goalSeen = G.goalSeen || {};
  const gh = G.goals.map((g, i) => { const ok = g.ok(S) && !g.end; let fresh = false;
    if (ok && !G.goalSeen[g.t]) { G.goalSeen[g.t] = 1; fresh = true; SFX.good(); toast('目标完成：' + g.t, 'good'); }
    return `<li class="${ok ? 'done' : ''} ${fresh ? 'fresh' : ''}"><span class="bx">${ok ? checkSvg : ''}</span>${g.t}</li>`; }).join('');
  if ($('goals').dataset.v !== gh.replace(/ fresh/g, '') || gh.includes('fresh')) { $('goals').innerHTML = gh; $('goals').dataset.v = gh.replace(/ fresh/g, ''); }
  const sh = shareNow(), sk = RV.dead ? 'dead' : sh == null ? '-' : Math.round(sh * 100);
  if ($('share').dataset.v !== String(sk)) { $('share').dataset.v = sk; $('shareMe').style.width = (sk === 'dead' ? 100 : sh == null ? 50 : sk) + '%'; $('shareTx').textContent = sk === 'dead' ? '对面已倒闭' : sh == null ? '你 — · 对面 —' : '你 ' + sk + '% · 对面 ' + (100 - sk) + '%'; }
  const cb = $('combo');
  if (G.combo >= 2) { cb.style.display = 'block'; $('comboN').textContent = '×' + G.combo; $('comboHeat').style.width = Math.min(100, G.combo * 10) + '%'; }
  else cb.style.display = 'none';
}

// one-time setup, called from main.js in the original start-up order
export function init() {
(function () { let h = ''; for (let i = 0; i < 34; i++) h += `<i style="width:${i % 3 === 0 ? 4 : 2}px;margin-right:${(i * 7) % 4}px"></i>`; $('barcode').innerHTML = h; })();
}

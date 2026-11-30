// checkout.js — cash drawer and card terminal
import * as THREE from 'three';
import { SFX } from './audio.js';
import { finishCustomer, say } from './customers.js';
import { coins } from './fx.js';
import { G, S } from './state.js';
import { banner, bumpReg, floatText, shake, toast } from './ui/hud.js';
import { closeOverlay, showOverlay } from './ui/overlay.js';
import { nextTut } from './ui/tutorial.js';
import { $, fmt, r1 } from './util.js';

// payment
export let payFor = null, payGiven = [], cardBuf = '';
export function setPayFor(v) { payFor = v; }
export const DEN = [100, 50, 20, 10, 5, 1, 0.5];
export function openPay(c) {
  payFor = c;
  if (c.payMode == null) {
    c.payMode = Math.random() < (c.d.cash ?? 0.6) ? 'cash' : 'card';
    if (c.payMode === 'cash') { const opts = [5, 10, 20, 50, 100].filter(b => b >= c.total); let i = 0; if (opts.length > 1 && Math.random() < 0.4) i = 1; c.paid = opts[i] ?? Math.ceil(c.total / 100) * 100; if (c.type === 'auntie' && Math.random() < 0.4) c.paid = Math.ceil(c.total) + (Math.random() < 0.5 ? 0 : 5); }
    if (c.type === 'infl' && G.event === 'fake') { }
    c.fake = G.event === 'fake' && !G.fakeDone && c.payMode === 'cash' && c.paid >= 50 && Math.random() < 0.6;
  }
  payGiven = []; cardBuf = '';
  if (c.payMode === 'cash') { renderCash(); showOverlay('cash'); } else { renderCard(); showOverlay('card'); }
  say(c, c.payMode === 'cash' ? '💵' : '💳', 3);
}
export function renderCash() {
  const c = payFor, due = r1(c.paid - c.total), given = r1(payGiven.reduce((a, b) => a + b, 0));
  $('cTotal').textContent = c.total.toFixed(2); $('cPaid').textContent = c.paid.toFixed(2); $('cDue').textContent = due.toFixed(2); $('cGiven').textContent = '/ ' + given.toFixed(2);
  $('cGiven').className = given === due ? 'ok' : given > due ? 'over' : '';
  $('cTray').innerHTML = payGiven.map((d, i) => `<span class="tray b${String(d).replace('.', '_')}" style="animation-delay:${i === payGiven.length - 1 ? 0 : -1}s">${d < 1 ? '5角' : d}</span>`).join('') || '<span class="hint">从下面的钱箱里点钱，放进找零盘</span>';
  $('cFake').style.display = G.event === 'fake' ? 'block' : 'none';
}
export function renderCard() { $('kTotal').textContent = payFor.total.toFixed(2); $('kDisp').textContent = cardBuf; }
export function cardKey(k) {
  if (!payFor) return; SFX.key();
  if (k === '⌫') cardBuf = cardBuf.slice(0, -1);
  else if (k === 'OK') {
    if (Math.abs(parseFloat(cardBuf || '0') - payFor.total) < 0.001) { saleDone(payFor.total, true); return; }
    SFX.bad(); $('kDisp').classList.add('shake'); setTimeout(() => $('kDisp').classList.remove('shake'), 400); toast('金额不对，刷卡失败'); cardBuf = '';
  } else if (cardBuf.length < 7 && !(k === '.' && cardBuf.includes('.'))) cardBuf += k;
  renderCard();
}
export function cashConfirm() {
  const c = payFor, due = r1(c.paid - c.total), given = r1(payGiven.reduce((a, b) => a + b, 0));
  if (c.fake) { G.money -= c.paid; S.revenue -= 0; toast('💀 收到一张假钞！亏了 ' + fmt(c.paid)); G.fakeDone = true; SFX.bad(); }
  if (given === due) { saleDone(c.fake ? 0 : c.paid - given, true, c.total); }
  else {
    S.changeErr++; G.combo = 0; shake();
    if (given > due) toast('💸 多找了 ' + fmt(given - due)); else { toast('😠 少找了 ' + fmt(due - given) + '，顾客很不高兴'); G.rep -= 0.15; }
    saleDone(c.fake ? -given : c.paid - given, false, c.total);
  }
}
export function saleDone(cashIn, good, total) {
  const c = payFor; total = total ?? c.total;
  G.money = r1(G.money + cashIn); S.revenue += total;
  if (good) {
    G.combo++; G.rep += 0.03; SFX.cash(); coins(new THREE.Vector3(-6.2, 1.5, 1.95)); bumpReg();
    const fast = c.serveAt && (performance.now() - c.serveAt) / 1000 < 2.2 + c.basket.length * 1.1;
    let tip = G.combo >= 3 ? r1(total * Math.min(G.combo, 10) * 0.02) : 0; if (fast) tip = r1(tip + 1);
    if (tip > 0) { G.money = r1(G.money + tip); S.revenue += tip; S.tips = (S.tips || 0) + tip; }
    floatText('+' + fmt(total), null, [fast ? '手速快！' : '', G.combo >= 3 ? '连击×' + G.combo : '', tip > 0 ? '小费 +' + fmt(tip) : ''].filter(Boolean).join('  '));
    if (G.combo === 5 || G.combo === 10 || G.combo === 20) { banner('连击 ×' + G.combo, '小费越来越多了'); SFX.good(); }
    const cb = $('combo'); cb.classList.remove('hit'); void cb.offsetWidth; cb.classList.add('hit');
  }
  else SFX.bad();
  closeOverlay(); payFor = null; finishCustomer(c, good);
  if (G.tut === 4) nextTut();
}
export function fakeCheck() { if (!payFor) return; if (payFor.fake) { toast('🔦 验钞灯下：这是假钞！顾客灰溜溜地换了真钱'); payFor.fake = false; G.fakeDone = true; G.rep += 0.05; SFX.good(); } else toast('🔦 是真钞，放心收'); }

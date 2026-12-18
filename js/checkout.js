// checkout.js — cash drawer and card terminal
import * as THREE from 'three';
import { SFX } from './audio.js';
import { finishCustomer, say } from './customers.js';
import { coins } from './fx.js';
import { CASH_BILLS, cashAmount, cashClass, cashLabel, fromCents, parseTender, showCents, toCents } from './money.js';
import { G, S } from './state.js';
import { banner, bumpReg, floatText, shake, toast } from './ui/hud.js';
import { closeOverlay, showOverlay } from './ui/overlay.js';
import { nextTut } from './ui/tutorial.js';
import { $ } from './util.js';

// payment
export let payFor = null, payGiven = [], cardBuf = '';
export function setPayFor(v) { payFor = v; }
const totalOf = c => c.totalCents ?? toCents(c.total);
const paidOf = c => c.paidCents ?? toCents(c.paid);
const yuan = cents => '¥' + showCents(cents);

export function openPay(c) {
  payFor = c;
  if (c.payMode == null) {
    c.payMode = Math.random() < (c.d.cash ?? 0.6) ? 'cash' : 'card';
    if (c.payMode === 'cash') {
      const total = totalOf(c);
      const opts = CASH_BILLS.slice().reverse().filter(b => b >= total);
      const i = opts.length > 1 && Math.random() < 0.4 ? 1 : 0;
      c.paidCents = opts[i] ?? Math.ceil(total / 10000) * 10000;
      if (c.type === 'auntie' && Math.random() < 0.4)
        c.paidCents = Math.ceil(total / 100) * 100 + (Math.random() < 0.5 ? 0 : 500);
    }
    c.fake = G.event === 'fake' && !G.fakeDone && c.payMode === 'cash' && paidOf(c) >= 5000 && Math.random() < 0.6;
  }
  payGiven = []; cardBuf = '';
  if (c.payMode === 'cash') { renderCash(); showOverlay('cash'); } else { renderCard(); showOverlay('card'); }
  say(c, c.payMode === 'cash' ? '💵' : '💳', 3);
}
export function renderCash() {
  const c = payFor;
  if (!c || c.payMode !== 'cash') return;
  const total = totalOf(c), paid = paidOf(c), { due, given } = cashAmount(paid, total, payGiven);
  $('cTotal').textContent = showCents(total);
  $('cPaid').textContent = showCents(paid);
  $('cDue').textContent = showCents(due);
  $('cGiven').textContent = '/ ' + showCents(given);
  $('cGiven').className = given === due ? 'ok' : given > due ? 'over' : '';
  const counts = new Map();
  for (const d of payGiven) counts.set(d, (counts.get(d) || 0) + 1);
  const last = payGiven.at(-1);
  $('cTray').innerHTML = [...counts].map(([d, n]) => `<span class="tray ${cashClass(d)}${d <= 100 ? ' cashCoin' : ''}" style="animation-delay:${d === last ? 0 : -1}s" aria-label="${cashLabel(d)} ×${n}">${cashLabel(d)}${n > 1 ? `<sup>×${n}</sup>` : ''}</span>`).join('') ||
    '<span class="hint">从钱箱点零钱，凑够上面的「应找」</span>';
  $('cFake').style.display = G.event === 'fake' ? 'block' : 'none';
}
export function renderCard() { $('kTotal').textContent = showCents(totalOf(payFor)); $('kDisp').textContent = cardBuf; }
export function cardKey(k) {
  if (!payFor || payFor.payMode !== 'card') return; SFX.key();
  if (k === '⌫') cardBuf = cardBuf.slice(0, -1);
  else if (k === 'OK') {
    if (parseTender(cardBuf) === totalOf(payFor)) { saleDone(totalOf(payFor), true); return; }
    SFX.bad(); $('kDisp').classList.add('shake'); setTimeout(() => $('kDisp').classList.remove('shake'), 400); toast('金额不对，刷卡失败'); cardBuf = '';
  } else if (cardBuf.length < 7 && (k === '.' || /^\d$/.test(k))) {
    const next = cardBuf + k;
    if (next === '.' || parseTender(next) !== null) cardBuf = next;
  }
  renderCard();
}
export function cashConfirm() {
  const c = payFor;
  if (!c || c.payMode !== 'cash') return;
  const total = totalOf(c), paid = paidOf(c), { due, given } = cashAmount(paid, total, payGiven);
  const good = given === due;
  if (c.fake) { G.money = fromCents(toCents(G.money) - paid); toast('💀 收到一张假钞！亏了 ' + yuan(paid)); G.fakeDone = true; SFX.bad(); }
  if (!good) {
    S.changeErr++; G.combo = 0; shake();
    if (given > due) toast('💸 多找了 ' + yuan(given - due)); else { toast('😠 少找了 ' + yuan(due - given) + '，顾客很不高兴'); G.rep -= 0.15; }
  }
  saleDone(c.fake ? (good ? 0 : -given) : paid - given, good);
}
function saleDone(cashInCents, good) {
  const c = payFor, total = totalOf(c);
  G.money = fromCents(toCents(G.money) + cashInCents);
  S.revenue = fromCents(toCents(S.revenue) + total);
  if (good) {
    G.combo++; G.rep += 0.03; SFX.cash(); coins(new THREE.Vector3(-6.2, 1.5, 1.95)); bumpReg();
    const fast = c.serveAt && (performance.now() - c.serveAt) / 1000 < 2.2 + c.basket.length * 1.1;
    let tip = G.combo >= 3 ? Math.round(total * Math.min(G.combo, 10) * 0.02) : 0; if (fast) tip += 100;
    if (tip > 0) {
      G.money = fromCents(toCents(G.money) + tip);
      S.revenue = fromCents(toCents(S.revenue) + tip);
      S.tips = fromCents(toCents(S.tips || 0) + tip);
    }
    floatText('+' + yuan(total), null, [fast ? '手速快！' : '', G.combo >= 3 ? '连击×' + G.combo : '', tip > 0 ? '小费 +' + yuan(tip) : ''].filter(Boolean).join('  '));
    if (G.combo === 5 || G.combo === 10 || G.combo === 20) { banner('连击 ×' + G.combo, '小费越来越多了'); SFX.good(); }
    const cb = $('combo'); cb.classList.remove('hit'); void cb.offsetWidth; cb.classList.add('hit');
  }
  else SFX.bad();
  const after = c.afterCheckout;
  delete c.afterCheckout;
  closeOverlay(); payFor = null; finishCustomer(c, good);
  if (G.tut === 4) nextTut();
  after?.(good);
}
export function fakeCheck() { if (!payFor) return; if (payFor.fake) { toast('🔦 验钞灯下：这是假钞！顾客灰溜溜地换了真钱'); payFor.fake = false; G.fakeDone = true; G.rep += 0.05; SFX.good(); } else toast('🔦 是真钞，放心收'); }

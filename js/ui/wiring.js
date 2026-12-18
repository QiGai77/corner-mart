// ui/wiring.js — DOM event wiring for panels
import { SFX } from '../audio.js';
import { cardKey, cashConfirm, fakeCheck, payGiven, renderCash } from '../checkout.js';
import { LOOK, gyro, gyroEnable } from '../controls.js';
import { TT, isTouch } from '../copy.js';
import { startDay } from '../day.js';
import { CASH_BILLS, CASH_COINS, cashClass, cashLabel } from '../money.js';
import { buyLevel, buyUpg } from '../shop/upgrades.js';
import { G } from '../state.js';
import { HELP_TOUCH, exitFS, fsActive, fsSupported, goFS, toggleMute, touchOn } from '../touch.js';
import { closeOverlay, setUiOpen, showOverlay, uiOpen } from './overlay.js';
import { buy, renderPC, setPcTab } from './pc.js';
import { adjPrice } from './price.js';
import { showOver, showWin } from './start.js';
import { $ } from '../util.js';
import { fitView } from '../world/scene.js';
import { buyTool } from '../world/street.js';

export function syncSet() { $('sensV').textContent = LOOK.sens.toFixed(1); $('sens').value = LOOK.sens; $('optSmooth').checked = LOOK.smooth; $('optBob').checked = LOOK.bob; $('optEdge').checked = LOOK.edge; $('optInvert').checked = LOOK.invert; $('optGyro').checked = LOOK.gyro; $('gyroRow').style.display = isTouch() ? 'block' : 'none'; }

// one-time setup, called from main.js in the original start-up order
export function init() {
$('helpTxt').innerHTML = TT($('helpTxt').innerHTML, HELP_TOUCH);
$('pHelpTxt').innerHTML = $('helpTxt').innerHTML;
if (touchOn) {
  $('setTip').textContent = '灵敏度同样作用于手指滑动转视角。觉得晕就关掉「走路镜头晃动」，或开陀螺仪。';
  $('edgeRow').style.display = 'none';
  $('startBtn').querySelector('small').textContent = 'OPEN · 点我翻牌';
  if (fsSupported()) $('fsBtn').style.display = '';
}
try { if (localStorage.getItem('cm_portrait') === '1') document.body.classList.add('portraitOK'); } catch (e) { }
$('rotateGo').onclick = () => { document.body.classList.add('portraitOK'); try { localStorage.setItem('cm_portrait', '1'); } catch (e) { } fitView(); };
$('fsBtn').onclick = () => { fsActive() ? exitFS() : goFS(!document.body.classList.contains('portraitOK')); };
$('pFs').onclick = $('fsBtn').onclick;
if (!fsSupported()) $('pFs').style.display = 'none';
$('pResume').onclick = () => { closeOverlay(); };
$('pMute').onclick = () => toggleMute();
$('pHelp').onclick = () => $('pHelpTxt').classList.toggle('show');
$('pSet').onclick = () => { closeOverlay(); G.setFromPause = true; $('setBtn').onclick({ stopPropagation() { } }); };
$('helpClose').onclick = () => $('helpBox').classList.remove('show');
$('setBtn').onclick = e => { e.stopPropagation(); const p = $('setPanel'); const open = !p.classList.contains('show'); p.classList.toggle('show', open); setUiOpen(open ? 'set' : (uiOpen === 'set' ? null : uiOpen)); try { if (open && document.pointerLockElement) document.exitPointerLock(); } catch (er) { } syncSet(); };
$('setClose').onclick = () => { $('setPanel').classList.remove('show'); if (uiOpen === 'set') setUiOpen(null); G.lastMX = null; if (G.setFromPause) { G.setFromPause = false; showOverlay('pause'); } };
$('sens').oninput = e => { LOOK.sens = +e.target.value; syncSet(); };
$('optSmooth').onchange = e => LOOK.smooth = e.target.checked;
 $('optBob').onchange = e => LOOK.bob = e.target.checked;
 $('optEdge').onchange = e => LOOK.edge = e.target.checked;
 $('optInvert').onchange = e => LOOK.invert = e.target.checked;
$('optGyro').onchange = e => { LOOK.gyro = e.target.checked; if (LOOK.gyro) { gyro.a = null; gyroEnable(); } };
$('helpBtn').onclick = () => $('helpBox').classList.toggle('show');
$('nextDay').onclick = () => { if (G.over) { showOver(); return; } if (G.winPending) { showWin(); return; } G.day++; closeOverlay(); startDay(); };
$('pcTabs').onclick = e => { const t = e.target.dataset && e.target.dataset.tab; if (t) { setPcTab(t); renderPC(); $('pcBody').scrollTop = 0; } };
$('pcBody').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.buy) buy(b.dataset.buy); if (b.dataset.upg) buyUpg(b.dataset.upg); if (b.dataset.lv) buyLevel(); if (b.dataset.tool) buyTool(b.dataset.tool); };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = closeOverlay);
const cashButton = (d, coin) => `<button type="button" class="bill ${coin ? 'coin ' : ''}${cashClass(d)}" data-d="${d}" aria-label="${cashLabel(d)}"><span>${coin ? cashLabel(d) : d / 100}</span></button>`;
$('denoms').innerHTML = CASH_BILLS.map(d => cashButton(d, false)).join('') + '<div class="coinRow">' + CASH_COINS.map(d => cashButton(d, true)).join('') + '</div>';
$('denoms').onclick = e => { const b = e.target.closest('button[data-d]'); if (!b) return; payGiven.push(+b.dataset.d); SFX.key(); renderCash(); };
$('cUndo').onclick = () => { payGiven.pop(); renderCash(); };
$('cOk').onclick = cashConfirm;
$('cFake').onclick = fakeCheck;
$('keypad').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'].map(k => `<button data-k="${k}">${k === '⌫' ? '删除' : k}</button>`).join('') + '<button data-k="OK" class="ok">确认收款</button>';
$('keypad').onclick = e => { const b = e.target.closest('button'); if (b) cardKey(b.dataset.k); };
$('prMinus').onclick = () => adjPrice(-0.5);
 $('prPlus').onclick = () => adjPrice(0.5);
addEventListener('keydown', e => { if (uiOpen === 'price') { if (e.code === 'ArrowLeft' || e.code === 'Minus') adjPrice(-0.5); if (e.code === 'ArrowRight' || e.code === 'Equal') adjPrice(0.5); } });
$('mute').onclick = () => toggleMute();
}

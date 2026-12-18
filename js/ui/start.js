// ui/start.js — start screen, continue / new game, game over & win
import { SFX, initAudio } from '../audio.js';
import { gyroEnable, tryLock } from '../controls.js';
import { startDay } from '../day.js';
import { beginOpening } from '../opening.js';
import { setHold } from '../interact.js';
import { RV } from '../rival.js';
import { autoSave, canSave, clearSave, loadGame, readSave } from '../save.js';
import { G } from '../state.js';
import { goFS, touchOn } from '../touch.js';
import { toast } from './hud.js';
import { closeOverlay, showOverlay } from './overlay.js';
import { $ } from '../util.js';

export function beginPlay(fresh = true) {
  initAudio(); gyroEnable();
  if (touchOn) goFS(!document.body.classList.contains('portraitOK')); else tryLock();
  document.body.classList.add('playing'); G.started = true; closeOverlay(); startDay(); if (fresh) beginOpening(); setHold();
  if (!canSave) setTimeout(() => toast('这个浏览器存不了档，进度只在这次有效', 'warn'), 2600);
}
export let SV;
export function continueGame() { const s = readSave(); if (!s) { beginPlay(); return; } try { loadGame(s); } catch (e) { console.warn('load failed', e); } beginPlay(false); }
export function newGame() { clearSave(); SV = null; beginPlay(); }
// 重来 / 读档 after a run: reload the page so the scene starts clean, then go straight in
export function reboot(mode) { try { sessionStorage.setItem('cm_boot', mode); } catch (e) { } location.reload(); }
export function syncStart() {
  SV = readSave();
  if (SV) { $('startBtn').innerHTML = `继续营业<small>第 ${SV.day} 天 · ¥${Math.round(SV.money)} · Lv${SV.lv || 1}</small>`; $('newBtn').style.display = ''; }
  $('saveNote').style.display = canSave ? 'none' : 'block';
}
export function showOver() {
  const s = readSave(), best = G.hist.reduce((a, h) => Math.max(a, h.mr), 0);
  $('ovTxt').innerHTML = `连续两天打烊时现金为负，街角超市关门大吉。<br>撑了 ${G.day} 天 · 店铺 Lv${G.lv} · 最好的一天营业额 ¥${best.toFixed(0)}<br>${RV.dead ? '对面早就倒了，可惜' : '对面 7-Twelve 还开着，老板在门口笑'}`;
  $('ovLoad').style.display = s ? '' : 'none'; if (s) $('ovLoad').textContent = `读档（第 ${s.day} 天）`;
  showOverlay('over'); SFX.bad();
}
export function showWin() {
  $('wnTxt').innerHTML = `连续两天资不抵债，7-Twelve 挂出了「旺铺招租」。<br>第 ${G.day} 天，整条街都是你的了。<br>可以继续经营，看看能把旗舰店做到多大。`;
  showOverlay('win'); SFX.good(); setTimeout(SFX.cash, 300);
}

// one-time setup, called from main.js in the original start-up order
export function init() {
  SV = readSave();
syncStart();
$('startBtn').onclick = () => { if (SV) continueGame(); else beginPlay(); };
$('newBtn').onclick = () => { $('cfTxt').textContent = `旧存档（第 ${SV.day} 天 · ¥${Math.round(SV.money)}）会被覆盖，回不去了。`; showOverlay('confirm'); $('start').classList.add('show'); }; // the confirm box sits on top of the start screen
$('cfYes').onclick = () => newGame();
$('cfNo').onclick = $('cfX').onclick = () => showOverlay('start');
$('ovNew').onclick = () => reboot('new');
 $('ovLoad').onclick = () => reboot('load');
 $('ovX').onclick = () => reboot('menu');
$('wnGo').onclick = $('wnX').onclick = () => { G.winPending = false; G.day++; closeOverlay(); startDay(); };
$('wnNew').onclick = () => reboot('new');
addEventListener('visibilitychange', () => { if (document.hidden) autoSave(); });
addEventListener('pagehide', () => autoSave());
}

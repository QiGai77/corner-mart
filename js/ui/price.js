// ui/price.js — price gun
import { SFX } from '../audio.js';
import { TT } from '../copy.js';
import { aim } from '../interact.js';
import { P } from '../products.js';
import { toast } from './hud.js';
import { icoSvg } from './icons.js';
import { showOverlay } from './overlay.js';
import { $, clamp, r1 } from '../util.js';
import { refreshTags, slots } from '../world/store.js';

// pricing
export let priceType = null;
export function pricing() { if (!aim || aim.k !== 'slot' || !aim.o.userData.slot.type || aim.o.userData.slot.rival) { toast(TT('对准货架价签按 R 调价', '先对准货架价签，再点「调价」')); return; } openPriceFor(aim.o.userData.slot.type); }
export function openPriceFor(t) { priceType = t; renderPrice(); showOverlay('price'); }
export function renderPrice() {
  const p = P[priceType], s0 = slots.filter(s => s.type === priceType).reduce((a, s) => a + s.items.length, 0);
  $('prIc').innerHTML = icoSvg(priceType); $('prE').innerHTML = `${p.n}<small>店内库存 ${s0} 件</small>`;
  $('prV').textContent = p.price.toFixed(2); const v = $('prV'); v.classList.remove('bump'); void v.offsetWidth; v.classList.add('bump');
  $('prInfo').innerHTML = `<span>进价</span><b>${p.cost.toFixed(2)}</b><span>市场价</span><b>${p.mkt.toFixed(2)}</b><div class="pf"><span>每件赚</span><b style="color:${p.price - p.cost >= 0 ? '#2E9E5B' : '#E5533D'}">${(p.price - p.cost >= 0 ? '+' : '') + (p.price - p.cost).toFixed(2)}</b></div>`;
  const r = p.price / p.mkt, pos = r < 0.95 ? 0 : r <= 1.2 ? 1 : 2; $('needle').style.marginLeft = `calc(${((pos + 0.5) / 3 * 100).toFixed(2)}% - 12px)`;
}
export function adjPrice(d) { const p = P[priceType]; p.price = clamp(r1(p.price + d), 0.5, 99); refreshTags(priceType); renderPrice(); SFX.key(); }

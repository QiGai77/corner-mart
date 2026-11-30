// copy.js — desktop/touch wording: TT(), key names, isTouch
import { pc } from './world/store.js';

export function stripEmo(t) { return String(t).replace(/^[^\u4e00-\u9fa5A-Za-z0-9¥(（]+/u, '').trim(); }
export const isTouch = () => (window.matchMedia && matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window;
// copy helper: keyboard/mouse wording on desktop, touch wording on phones/tablets
export const TT = (pc, touch) => isTouch() ? touch : pc;
// key / button names used in prompts and tips
export const KN = {
  act: () => TT('左键', '红键'), hold: () => TT('按住左键', '按住红键'), grab: () => TT('E', '抓/用'), drop: () => TT('E', '抓/用'),
  price: () => TT('R', '调价'), disc: () => TT('Q', '半价'), shout: () => TT('F', '站住'),
};
export const kTip = k => TT(KN[k](), '「' + KN[k]() + '」');

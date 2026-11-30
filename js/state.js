// state.js — G (game state), S (today's stats), goals

// ---------- game state ----------
export const G = { started: false, money: 800, rep: 3, day: 1, lv: 1, lossDays: 0, hist: [], time: 7 * 60, open: false, prep: true, closedForDay: false, upg: {}, event: null, combo: 0, hold: null, orders: [], tut: 0, outage: 0, outageAt: -1, inflAt: -1, spawnT: 3, burst: 0 };
export let S = null;
export function setS(v) { S = v; }
export function newStats() { return { revenue: 0, cost: 0, sold: {}, served: 0, lost: 0, changeErr: 0, caught: 0, stolen: 0, stolenVal: 0, wrong: 0 }; }
export const GOALS = [
  { t: '卖出 10 瓶可乐', ok: s => (s.sold.cola || 0) >= 10 }, { t: '卖出 8 包薯片', ok: s => (s.sold.chips || 0) >= 8 },
  { t: '找零零失误（服务≥5人）', ok: s => s.changeErr === 0 && s.served >= 5, end: 1 }, { t: '服务 15 位顾客', ok: s => s.served >= 15 },
  { t: '营业额超过 ¥250', ok: s => s.revenue >= 250 }, { t: '流失顾客≤1（服务≥5人）', ok: s => s.lost <= 1 && s.served >= 5, end: 1 },
  { t: '抓住一个小偷', ok: s => s.caught >= 1 }, { t: '卖出 6 盒牛奶', ok: s => (s.sold.milk || 0) >= 6 },
];

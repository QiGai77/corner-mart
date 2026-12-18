import { phrases } from './language-copy.js';

const KEY = 'cm_language';
let english = false;
try { english = localStorage.getItem(KEY) === 'en'; } catch {}
export const bi = (zh, en) => english ? en : zh;
// Preserve the Chinese source for DOM text that can survive a live language switch.
export function word(zh, en) { phrases.set(zh, en); return zh; }

const hasChinese = /[\u3400-\u9fff]/u;
const exact = (s) => phrases.get(s) ?? s;
const patterns = [
  [/^第 (\d+) 天$/, (_, n) => 'Day ' + n],
  [/^第 (\d+) 天 · (.+)$/, (_, n, s) => 'Day ' + n + ' · ' + exact(s)],
  [/^开始第 (\d+) 天$/, (_, n) => 'Start Day ' + n],
  [/^读档（第 (\d+) 天）$/, (_, n) => 'Load Day ' + n],
  [/^已自动存档：读档会从第 (\d+) 天早上开始$/, (_, n) => 'Auto-saved. Resume on Day ' + n + ', in the morning.'],
  [/^已自动存档 · 下次从第 (\d+) 天开始$/, (_, n) => 'Auto-saved · resume on Day ' + n],
  [/^旧存档（第 (\d+) 天 · (¥[^）]+)）会被覆盖，回不去了。$/, (_, n, m) => 'This replaces your previous save (Day ' + n + ' · ' + m + ').'],
  [/^口碑(\s*[+≥-]?) (\d+(?:\.\d+)?)$/, (_, op, n) => 'Reputation ' + op + ' ' + n],
  [/^(?:(午高峰|晚高峰) · )?排队 (\d+) 人$/, (_, rush, n) => (rush ? exact(rush) + ' · ' : '') + n + ' in line'],
  [/^你 ([\d%]+) · 对面 ([\d%]+)$/, (_, a, b) => 'You ' + a + ' · Rival ' + b],
  [/^(.*) · 装监控看画面$/, (_, s) => translate(s) + ' · Install CCTV'],
  [/^(.*) · 有人在按铃$/, (_, s) => translate(s) + ' · Someone is ringing'],
  [/^(\d+) 人$/, (_, n) => n + (n === '1' ? ' shopper' : ' shoppers')],
  [/^(\d+) 次$/, (_, n) => n + (n === '1' ? ' time' : ' times')],
  [/^(\d+)件$/, (_, n) => n + ' items'],
  [/^Lv(\d+) 解锁$/, (_, n) => 'Unlock at Lv' + n],
  [/^(余额|现金|购买|升级) (¥.+)$/, (_, t, n) => ({余额:'Balance',现金:'Cash',购买:'Buy',升级:'Upgrade'})[t] + ' ' + n],
  [/^现金 约 (¥.+)$/, (_, n) => 'Cash ≈ ' + n],
  [/^(员工|店员) (\d+) 人(?: · 今天(立了假打折牌|在发传单))?$/, (_, t, n, p) => n + ' staff' + (p ? ' · ' + (p === '在发传单' ? 'Handing out flyers' : 'Fake sale sign') : '')],
  [/^下一级 · (.+)$/, (_, s) => 'Next level · ' + exact(s)],
  [/^路人选你家 ≈ (.+)$/, (_, s) => 'Shoppers choose you ≈ ' + s],
  [/^距周对决还有 (\d+) 天$/, (_, n) => 'Showdown in ' + n + ' days'],
  [/^收银员：老板 · Lv(\d+)$/, (_, n) => 'Cashier: Owner · Lv' + n],
  [/^(.*)  收银员：老板 · Lv(\d+)$/, (_, d, n) => d + '  Cashier: Owner · Lv' + n],
  [/^店内库存 (\d+) 件$/, (_, n) => n + ' in stock'],
  [/^(冷柜|冷冻柜|收银台旁|货架)(?: · 保质(\d+)天)? · 店内 (\d+) 件$/, (_, at, days, n) => exact(at) + (days ? ' · ' + days + '-day shelf life' : '') + ' · ' + n + ' in stock'],
  [/^(¥[\d.]+) \/ 12件$/, (_, s) => s + ' / 12 items'],
  [/^工资 (¥[\d.]+)\/天$/, (_, n) => 'Wages ' + n + '/day'],
  [/^房租 (¥[\d.]+)\/天（每升一级、每过一周都会涨）(?: · 工资 (¥[\d.]+)\/天)?$/, (_, r, w) => 'Rent ' + r + '/day (rises each level and week)' + (w ? ' · Wages ' + w + '/day' : '')],
  [/^v([\d.]+) · 街角超市$/, (_, v) => 'v' + v + ' · Corner Mart'],
  [/^([\d.]+)元( ×\d+)?$/, (_, n, q = '') => '¥' + n + q],
  [/^(\d+)角( ×\d+)?$/, (_, n, q = '') => '¥' + (+n / 10).toFixed(2) + q],
  [/^(\d+)分( ×\d+)?$/, (_, n, q = '') => '¥' + (+n / 100).toFixed(2) + q],
  [/^连击\s*×(\d+)$/, (_, n) => 'Streak ×' + n],
  [/^小费 \+ (¥[\d.]+)$/, (_, n) => 'Tip +' + n],
  [/^小费 \+(¥[\d.]+)$/, (_, n) => 'Tip +' + n],
  [/^手速快！(?:\s+连击×(\d+))?(?:\s+小费 \+(¥[\d.]+))?$/, (_, n, m) => 'Quick checkout!' + (n ? ' · Streak ×' + n : '') + (m ? ' · Tip +' + m : '')],
  [/^连击×(\d+)\s+小费 \+(¥[\d.]+)$/, (_, n, m) => 'Streak ×' + n + ' · Tip +' + m],
  [/^第 (\d+) 周对决 · (你赢了|你输了)$/, (_, n, result) => 'Week ' + n + ' showdown · ' + exact(result)],
  [/^本周营业额 你 (¥[\d.]+) : 对面 (¥[\d.]+)$/, (_, a, b) => 'Weekly sales: You ' + a + ' · Rival ' + b],
  [/^本周 你 (¥[\d.]+) : 对面 (¥[\d.]+)（每 7 天对决一次）$/, (_, a, b) => 'This week: You ' + a + ' · Rival ' + b + ' (showdown every 7 days)'],
  [/^对面打价格战：(\d+) 样商品比你便宜，去对手页看看$/, (_, n) => 'Price war: rival is cheaper on ' + n + ' items. Check the Rival tab.'],
  [/^对面 7-Twelve 升到 Lv(\d+)$/, (_, n) => '7-Twelve reached Lv' + n],
  [/^对面装了「(.+)」$/, (_, name) => 'Rival installed ' + exact(name)],
  [/^收到一张假钞！亏了 (¥[\d.]+)$/, (_, n) => 'Counterfeit! You lost ' + n],
  [/^抓到小偷 \+(¥[\d.]+)$/, (_, n) => 'Shoplifter caught +' + n],
  [/^有顾客想要(.+)：拿给他，或者直接扔给他$/, (_, name) => 'Shopper wants ' + exact(name) + '. Hand it over or toss it.'],
  [/^贴了 (\d+) 张半价标$/, (_, n) => 'Placed ' + n + ' half-off tags'],
  [/^这格没有临期的(.+)$/, (_, name) => 'No short-dated ' + exact(name) + ' on this shelf'],
  [/^(.+)不会过期，不用打折$/, (_, name) => exact(name) + ' does not expire. No need to mark it down.'],
  [/^发现 (\d+) 件过期品，罚款 (¥[\d.]+)$/, (_, n, m) => n + ' expired items. Fine: ' + m],
  [/^货架上还有 (\d+) 件过期品，小心抽查$/, (_, n) => n + ' expired items left. Watch for an inspection.'],
  [/^自助收银机结了一单 \+(¥[\d.]+)$/, (_, m) => 'Self-checkout sale +' + m],
  [/^连环撞 ×(\d+)$/, (_, n) => 'Chain collision ×' + n],
  [/^飞了 (\d+(?:\.\d+)?) 米！$/, (_, n) => 'Flew ' + n + ' meters!'],
  [/^街坊：(.*)$/, (_, s) => 'Shopper: ' + translate(s)],
  [/^成就：(.+)$/, (_, m) => 'Achievement: ' + exact(m)],
  [/^有 (\d+) 件临期商品，(对准货架(?:按 Q 贴半价|点「半价」))$/, (_, n, act) => n + ' items nearing expiry. ' + exact(act)],
  [/^昨晚有 (\d+) 件商品过期发霉了，拿下来扔进垃圾桶$/, (_, n) => n + ' items went off overnight. Put them in the bin.'],
  [/^大妈通缉 (\d+) 星：街坊大妈要来找你算账了$/, (_, n) => 'Neighborhood alert: ' + n + ' stars. The aunties are coming!'],
  [/^小狗叼走了(.+)！$/, (_, m) => 'The dog ran off with ' + translate(m) + '!'],
  [/^(.+)踩到香蕉皮了$/, (_, m) => translate(m) + ' slipped on a banana peel!'],
  [/^(.+)被车弹飞了（没事，是卡通）$/, (_, m) => translate(m) + ' got bounced by a car. Cartoon rules!'],
  [/^目标完成：(.+)$/, (_, s) => 'Goal complete: ' + exact(s)],
  [/^货到了！后门储藏室：(.+)$/, (_, s) => 'Delivery in the stockroom: ' + s.split('、').map(exact).join(', ')],
  [/^(\d+) 罐可乐滚了一地$/, (_, n) => n + ' sodas all over the floor'],
  [/^(多|少)找了 (¥[\d.]+)(?:，顾客很不高兴)?$/, (_, sign, n) => n + (sign === '多' ? ' too much change' : ' too little change')],
  [/^扫码\s*([^\u3400-\u9fff]*)([\u3400-\u9fff]+)$/, (_, i, n) => 'Scan ' + i + exact(n)],
  [/^上架 (.+)$/, (_, n) => 'Stock ' + exact(n)],
  [/^放回货架 (.+)$/, (_, n) => 'Restock ' + exact(n)],
  [/^拿起 ([^\u3400-\u9fff]*)([\u3400-\u9fff]+) 箱（(\d+)件）$/, (_, i, n, count) => 'Grab ' + i + exact(n) + ' case (' + count + ')'],
  [/^拿起 (.+) · (¥[\d.]+) · 库存 (\d+)(?: · R 调价)?$/, (_, n, p, sz) => 'Grab ' + exact(n) + ' · ' + p + ' · Stock ' + sz],
  [/^(.+) 卖光了 · (¥[\d.]+)(?: · (?:R 调价|可调价))?$/, (_, n, p) => exact(n) + ' is sold out · ' + p],
  [/^(.*) · ([\d]+)件$/, (_, n, sz) => exact(n) + ' · ' + sz + ' items'],
];
const helpTerms = new Map([
  ['用电脑 · 进货 / 升级 / 恶搞道具', 'PC · stock / upgrades / pranks'],
  ['翻牌：开门营业', 'Flip sign: open shop'],
  ['翻牌：暂停营业', 'Flip sign: close shop'],
  ['空货位 · 去后屋电脑进货', 'Empty shelf · order stock on the back-room PC'],
  ['先放下箱子', 'Put the case down first'],
  ['手上已经有箱子了', "You're already carrying a case"],
  ['这格满了', 'This shelf is full'],
  ['这里放着别的商品', 'Different item on this shelf'],
  ['先装冷冻柜', 'Install a freezer first'],
  ['踢一脚消防栓', 'Kick the hydrant'],
  ['正在喷水', 'Spraying'],
  ['坐进购物车（W 冲，Shift 加速）', 'Ride the cart (W to go, Shift to boost)'],
  ['坐进购物车（摇杆冲，推到底加速）', 'Ride the cart (push the stick to boost)'],
  ['左键', 'LMB'], ['红键', 'Action'],
  ['住宅', 'Homes'], ['对面老板', 'Rival owner'], ['学生', 'Student'], ['大妈', 'Auntie'], ['上班族', 'Office worker'],
  ['顾客', 'Shopper'], ['小偷', 'Shoplifter'], ['熊孩子', 'Brat'], ['网红', 'Influencer'],
  ['在偷懒！', 'slacking!'], ['正在', 'currently '], ['拎起', 'Pick up '], ['捡起', 'Pick up '], ['拍拍', 'Nudge '],
  ['纸箱', 'box'], ['购物车', 'cart'], ['路锥', 'traffic cone'], ['香蕉皮', 'banana peel'], ['传单', 'flyers'],
  ['扩音喇叭', 'megaphone'], ['扩音器', 'megaphone'], ['水枪', 'water blaster'], ['充气人偶', 'tube dancer'],
  ['假打折牌', 'fake sale sign'], ['调价', 'price'], ['走路', 'Move'], ['转视角', 'Look around'],
]);
function translate(s) {
  if (!hasChinese.test(s)) return s;
  const direct = phrases.get(s) ?? helpTerms.get(s);
  if (direct != null) return direct;
  const prefix = s.match(/^([^\u3400-\u9fff\w¥①-⑤]+)(?=[\u3400-\u9fff])/u);
  if (prefix) return prefix[1] + translate(s.slice(prefix[1].length));
  for (const [pattern, to] of patterns) if (pattern.test(s)) {
    const t = s.replace(pattern, to);
    if (!hasChinese.test(t)) return t;
    break;
  }
  let t = s;
  for (const [zh, en] of helpTerms) t = t.replaceAll(zh, en);
  return hasChinese.test(t) ? s : t;
}

const HELP_DESKTOP_EN = '<kbd>WASD</kbd> Move · <kbd>Shift</kbd> Run · <kbd>Mouse</kbd> Look<br><kbd>LMB</kbd> scan or stock · hold to throw<br><kbd>E</kbd> grab, use the PC, or flip the sign · <kbd>R</kbd> set a price · <kbd>Q</kbd> mark short-dated stock half-off<br><kbd>F</kbd> call out a shoplifter · <kbd>M</kbd> mute<br><br>Give correct change to build a tip streak. Discard expired food; ice cream needs the freezer. You can hand shoppers an item they ask for or toss it to them.<br><br>Out on the street: pass out flyers, ride a shopping cart, kick a hydrant, or bother 7-Twelve. Grab prank gear at the PC. Annoy the neighborhood and the aunties will come after you.';
const HELP_TOUCH_EN = '<b>Move:</b> drag on the lower left. Push farther to run.<br><b>Look:</b> drag the right half. Adjust sensitivity in Camera settings.<br><b>Red:</b> scan, stock, hand over an item, or use a tool. Hold and release to throw.<br><b>Grab / Use:</b> pick up anything, use the PC, flip the sign, or ride a cart.<br><b>Set price / Half-off:</b> aim at a tag. <b>Stop:</b> call out a shoplifter.<br><br>Give correct change to build a tip streak. Get rid of expired food and keep ice cream in the freezer. Try handing or tossing a requested item to a shopper.<br><br>Go outside for flyers, shopping-cart rides, hydrants and 7-Twelve pranks. Annoy the neighborhood and the aunties will chase you.';
const snapshots = new WeakMap();
const attrs = ['title', 'aria-label'];
const watched = { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attrs };
const buttons = [], helpOriginal = [];
let observer;
function patch(node, key, source, set) {
  if (!hasChinese.test(source)) return;
  const leading = source.match(/^\s*/)[0], trailing = source.match(/\s*$/)[0], mid = source.trim();
  const translated = translate(mid);
  if (translated === mid) return;
  let st = snapshots.get(node);
  if (!st) { st = {}; snapshots.set(node, st); }
  const out = leading + translated + trailing;
  st[key] = [source, out];
  set(out);
}
function update(node, enable) {
  if (node.nodeType === 3) {
    if (node.parentElement?.closest('script,style,[data-cm-lang-ignore]')) return;
    if (enable) patch(node, 'text', node.data, v => node.data = v);
    else { const prev = snapshots.get(node)?.text; if (prev && prev[1] === node.data) node.data = prev[0]; snapshots.delete(node); }
    return;
  }
  if (node.nodeType !== 1 || node.matches('script,style,[data-cm-lang-ignore]')) return;
  for (const a of attrs) {
    const value = node.getAttribute(a);
    if (!value) continue;
    if (enable) patch(node, a, value, v => node.setAttribute(a, v));
    else { const prev = snapshots.get(node)?.[a]; if (prev && value === prev[1]) node.setAttribute(a, prev[0]); }
  }
  for (const child of node.childNodes) update(child, enable);
  if (!enable) snapshots.delete(node);
}
function applyLanguage() {
  observer?.disconnect();
  document.documentElement.lang = english ? 'en' : 'zh-CN';
  document.title = bi('街角超市 · 第一视角经营模拟', 'Corner Mart · First-person shop sim');
  for (const [el, copy] of helpOriginal) el.innerHTML = english ? document.body.classList.contains('touch') ? HELP_TOUCH_EN : HELP_DESKTOP_EN : copy;
  update(document.body, english);
  for (const b of buttons) {
    b.textContent = english ? '中文' : 'English';
    b.lang = english ? 'zh-CN' : 'en';
    b.setAttribute('aria-label', english ? '切换到中文' : 'Switch to English');
  }
  if (english) observer?.observe(document.body, watched);
  dispatchEvent(new Event('cm-languagechange'));
}
export function initLanguage() {
  if (observer) return;
  for (const id of ['helpTxt', 'pHelpTxt']) {
    const el = document.getElementById(id); if (!el) continue;
    el.dataset.cmLangIgnore = ''; helpOriginal.push([el, el.innerHTML]);
  }
  for (const [parent, position, id] of [
    ['#start','beforeend','langStart'],
    ['#rotateHint','beforeend','langRotate'],
    ['#pause .pgrid','beforeend','langPause'],
    ['#setPanel h4','afterend','langSettings'],
  ]) {
    const mount = document.querySelector(parent); if (!mount) continue;
    const b = document.createElement('button');
    b.id = id; b.type = 'button'; b.className = 'languageSwitch'; b.dataset.cmLangIgnore = '';
    b.onclick = () => {
      english = !english;
      try { localStorage.setItem(KEY, english ? 'en' : 'zh-CN'); } catch {}
      applyLanguage();
    };
    mount.insertAdjacentElement(position, b); buttons.push(b);
  }
  observer = new MutationObserver(records => {
    // The game writes Chinese source strings. Translate only changed nodes and
    // disconnect while applying translations, so our own writes never loop.
    observer.disconnect();
    for (const r of records) {
      if (r.type === 'childList') for (const n of r.addedNodes) { if (n.isConnected) update(n, true); }
      else if (r.target.isConnected) update(r.target, true);
    }
    observer.observe(document.body, watched);
  });
  applyLanguage();
}

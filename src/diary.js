// 記帳、報表和固定支出的計算。全部用台灣時間。
import { dayNumber, taiwan, taiwanMidnight } from './time.js';

export const CATS = [['food', '吃喝'], ['ride', '交通'], ['shop', '購物'], ['fun', '娛樂'], ['life', '生活'], ['meet', '聚會'], ['other', '其他']];
export const IN_CATS = [['pay', '薪資'], ['bonus', '獎金'], ['invest', '投資'], ['gift', '禮金'], ['income', '其他收入']];
export const catName = (id) => ([...CATS, ...IN_CATS].find(([key]) => key === id) || CATS.at(-1))[1];
const IN_WORDS = [['pay', /薪|打工|工讀|家教|時薪/], ['bonus', /獎|分紅|年終/], ['invest', /股|利息|配息|投資/], ['gift', /紅包|禮金|零用|生活費/]];
export const guessInCat = (name) => IN_WORDS.find(([, re]) => re.test(name))?.[0] || 'income';
const WORDS = [
  ['food', /早餐|午餐|晚餐|宵夜|飲料|咖啡|奶茶|便當|飯|麵|鍋|餐|水果|點心|零食|蛋糕|燒烤|壽司|吃|喝/],
  ['ride', /交通|捷運|公車|火車|高鐵|計程車|加油|停車|悠遊卡|機車|車票|機票|YouBike|Uber/i],
  ['fun', /電影|唱歌|卡拉|KTV|遊戲|演唱會|展覽|門票|桌遊|旅遊|住宿|Netflix|Spotify/i],
  ['life', /房租|水電|電費|水費|瓦斯|網路|電話費|手機費|衛生紙|洗衣|剪髮|看醫生|藥|學費|保險/],
  ['shop', /衣|鞋|褲|包包|書|文具|蝦皮|禮物|保養|化妝/],
];
/** 照名稱猜分類，猜不到就是「其他」；使用者可以自己改。 */
export const guessCat = (name) => WORDS.find(([, re]) => re.test(name))?.[0] || 'other';

export const monthKey = (ms) => { const { year, month } = taiwan(ms); return year * 12 + month - 1; };
export const monthParts = (key) => ({ year: Math.floor(key / 12), month: (key % 12) + 1 });
export const daysIn = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();
const two = (n) => String(n).padStart(2, '0');
/** 給日期欄位用的 2026-12-22 */
export const dateInput = (ms) => { const { year, month, day } = taiwan(ms); return `${year}-${two(month)}-${two(day)}`; };
/** 日期欄位的值換成那天中午；不是真的日期就回傳 NaN。 */
export const noonOf = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(`${value}T12:00:00+08:00`) : NaN);

/** 真的花掉的錢，收入不算。 */
export const isSpend = (e) => !e.kind;
const sum = (list) => list.reduce((total, e) => total + e.amount, 0);

/** 某個月的整理：總額、每天、各分類，以及跟上個月同一天為止的比較。 */
export function monthReport(entries, key, now = Date.now(), limit = 0) {
  const inMonth = entries.filter((e) => monthKey(e.createdAt) === key);
  const spends = inMonth.filter(isSpend);
  const spent = sum(spends);
  const { year, month } = monthParts(key);
  const today = taiwan(now);
  const current = key === monthKey(now);
  const days = [...new Set(inMonth.map((e) => dayNumber(e.createdAt)))].sort((a, b) => b - a).map((day) => {
    const items = inMonth.filter((e) => dayNumber(e.createdAt) === day).reverse();
    return { day, at: items[0].createdAt, items, total: sum(items.filter(isSpend)) };
  });
  const cats = CATS.map(([id, name]) => ({ id, name, total: sum(spends.filter((e) => (e.cat || 'other') === id)) })).filter((c) => c.total > 0).sort((a, b) => b.total - a.total);
  const last = entries.filter((e) => isSpend(e) && monthKey(e.createdAt) === key - 1 && (!current || taiwan(e.createdAt).day <= today.day));
  const restDays = daysIn(year, month) - today.day + 1;
  return {
    spent, earned: sum(inMonth.filter((e) => e.kind === 'in')), days, cats, last: sum(last),
    today: current ? sum(spends.filter((e) => dayNumber(e.createdAt) === dayNumber(now))) : 0,
    left: limit ? limit - spent : null,
    perDay: limit && current ? Math.max(0, Math.floor((limit - spent) / restDays)) : 0,
  };
}

/** 最近幾個月的收入和支出，由舊到新；以 key 那個月為最後一個月。 */
export function incomeVsSpend(entries, key, count = 6) {
  return Array.from({ length: count }, (_, i) => key - count + 1 + i).map((k) => {
    const list = entries.filter((e) => monthKey(e.createdAt) === k);
    return { key: k, month: monthParts(k).month, earned: sum(list.filter((e) => e.kind === 'in')), spent: sum(list.filter(isSpend)) };
  });
}

/** 最近常記的項目，點一下就填好。 */
export function frequent(entries, now = Date.now()) {
  const map = new Map();
  for (const e of entries) {
    if (!isSpend(e) || e.fixed || e.createdAt < now - 60 * 86400000) continue;
    map.set(e.name, { name: e.name, amount: e.amount, cat: e.cat || 'other', count: (map.get(e.name)?.count || 0) + 1 });
  }
  return [...map.values()].filter((x) => x.count > 1).sort((a, b) => b.count - a.count).slice(0, 4);
}

/** 固定支出這個月的狀態。每月 31 號的項目，在小月算最後一天。 */
export function fixedState(fix, entries, now = Date.now()) {
  const key = monthKey(now);
  const { year, month, day } = taiwan(now);
  const due = Math.min(fix.day, daysIn(year, month));
  const paid = entries.some((e) => e.fixed === fix.id && monthKey(e.createdAt) === key);
  return { paid, due, left: due - day, at: due < day ? taiwanMidnight(year, month, due) + 12 * 3600000 : now };
}

/** 搜尋和篩選：文字比對項目和分類，也可以直接打金額；cat 是分類、收入（in）或全部（空白）。由新到舊。 */
export function findEntries(entries, { text = '', cat = '' } = {}) {
  const words = text.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (e) => {
    const all = `${e.name} ${catName(e.cat)} ${e.kind === 'in' ? '收入' : '支出'}`.normalize('NFKC').toLowerCase();
    return words.every((w) => all.includes(w) || String(e.amount) === w.replace(/,/g, ''));
  };
  return entries.filter((e) => (!cat || (cat === 'in' ? e.kind === 'in' : isSpend(e) && (e.cat || 'other') === cat)) && hit(e)).sort((a, b) => b.createdAt - a.createdAt);
}

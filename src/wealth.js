// 股票、外幣、分期和資產總覽的計算，不碰資料庫，方便測試。
import { dateInput, daysIn, isSpend } from './diary.js';
import { currencyName, digitsOf, fromMinor } from './rates.js';
import { dayNumber } from './time.js';

export const MARKETS = [['TW', '台股', 'TWD'], ['US', '美股', 'USD']];
export const moneyOf = (market) => (market === 'US' ? 'USD' : 'TWD');
export const quoteId = (x) => `${x.market}:${x.symbol}`;

/** 整理代號：台股 4 到 6 碼數字（可帶一個英文字），美股是英文。不對就回傳空字串。 */
export function cleanSymbol(market, text) {
  const s = text.normalize('NFKC').trim().toUpperCase().replace(/\.(TW|TWO)$/, '');
  return (market === 'TW' ? /^\d{4,6}[A-Z]?$/ : /^[A-Z]{1,5}([.-][A-Z]{1,2})?$/).test(s) ? s : '';
}
const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);

/**
 * 把分批買進的紀錄合成一檔一列。
 * quotes：{ 'TW:2330': { price, at } }；rate：現在 1 美元等於多少台幣，沒有就是 null。
 * 損益拆成兩塊：股價漲跌（用現在匯率換算）和匯率漲跌（買進到現在的匯差），兩塊相加就是台幣總損益。
 */
export function holdings(lots, quotes = {}, rate = null) {
  const ids = [...new Set(lots.map(quoteId))];
  return ids.map((id) => {
    const mine = lots.filter((l) => quoteId(l) === id).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt));
    const { market, symbol } = mine[0];
    const now = market === 'US' ? rate : 1;
    const shares = sum(mine, (l) => l.shares);
    const cost = sum(mine, (l) => l.shares * l.price);
    const quote = quotes[id] || null;
    const price = quote?.price ?? null;
    const value = price === null ? null : price * shares;
    const costTwd = now === null ? null : sum(mine, (l) => l.shares * l.price * (market === 'US' ? l.fx || now : 1));
    const gain = value === null ? null : value - cost;
    const valueTwd = value === null || now === null ? null : value * now;
    return {
      id, market, symbol, name: mine.at(-1).name || symbol, currency: moneyOf(market), lots: mine, shares, cost, avg: cost / shares, quote, price, value,
      gain, percent: gain === null ? null : (gain / cost) * 100, costTwd, valueTwd,
      gainTwd: valueTwd === null ? null : valueTwd - costTwd,
      priceGain: gain === null || now === null ? null : gain * now,
      fxGain: now === null ? null : cost * now - costTwd,
    };
  });
}

/** 外幣：同一種幣別合在一起。amount 是最小單位整數，cost 是買進時的匯率（可以不填）。 */
export function foreignCash(list, twd) {
  return [...new Set(list.map((x) => x.currency))].map((currency) => {
    const mine = list.filter((x) => x.currency === currency);
    const amount = sum(mine, (x) => x.amount);
    const rate = twd?.[currency] ?? null;
    const known = mine.filter((x) => x.cost > 0);
    return {
      currency, items: mine, amount, rate, valueTwd: rate === null ? null : fromMinor(amount, currency) * rate,
      gainTwd: rate === null || !known.length ? null : sum(known, (x) => fromMinor(x.amount, currency) * (rate - x.cost)),
    };
  });
}

/** 加幾個月；31 號遇到小月就用那個月最後一天。 */
export function addMonths(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  const key = y * 12 + m - 1 + n;
  const year = Math.floor(key / 12);
  const month = (key % 12) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(Math.min(d, daysIn(year, month))).padStart(2, '0')}`;
}

/**
 * 分期：有利率時用「本息平均攤還」，每期付一樣多，利息四捨五入到元，最後一期補齊尾差；
 * 零利率時平均分，除不盡的放第一期。start 是第一期的付款日。
 */
export function loanPlan({ principal, months, apr = 0, fee = 0, start }) {
  const r = apr / 1200;
  const level = r ? Math.round((principal * r) / (1 - (1 + r) ** -months)) : Math.floor(principal / months);
  const rows = [];
  let left = principal;
  for (let i = 1; i <= months; i += 1) {
    const interest = Math.round(left * r);
    const capital = i === months ? left : r ? Math.min(left, level - interest) : level + (i === 1 ? principal - level * months : 0);
    left -= capital;
    rows.push({ no: i, date: start ? addMonths(start, i - 1) : '', pay: capital + interest, capital, interest, left });
  }
  const interest = sum(rows, (x) => x.interest);
  return { rows, monthly: rows[Math.min(1, months - 1)].pay, first: rows[0].pay, last: rows.at(-1).pay, interest, total: principal + interest + fee, extra: interest + fee };
}
/** 到今天為止付了幾期、還欠多少本金、下一期是什麼時候。 */
export function loanState(loan, now = Date.now()) {
  const { rows } = loanPlan(loan);
  const today = dateInput(now);
  const paid = rows.filter((x) => x.date <= today).length;
  return { paid, left: paid ? rows[paid - 1].left : loan.principal, next: rows[paid] || null };
}

export function checkLoan({ principal, months, apr, fee }) {
  if (!Number.isInteger(principal) || principal <= 0) return '請輸入大於 0 的整數金額';
  if (!Number.isInteger(months) || months < 1 || months > 480) return '期數請輸入 1 到 480 的整數';
  if (!(apr >= 0 && apr <= 30)) return '年利率請輸入 0 到 30 之間的數字';
  if (!Number.isInteger(fee) || fee < 0) return '手續費請輸入 0 以上的整數';
  if (principal < months) return '金額太小，不夠分這麼多期';
  return '';
}

/** 記帳的結餘：收入減支出。 */
export const ledgerNet = (entries) => entries.reduce((t, e) => t + (e.kind === 'in' ? e.amount : isSpend(e) ? -e.amount : 0), 0);

/** 資產總覽。查不到股價的，先用買進成本算；查不到匯率的外幣先不算，兩種都會列出來提醒。 */
export function overview({ entries, assets, quotes, twd, now = Date.now() }) {
  const of = (kind) => assets.filter((a) => a.kind === kind);
  const opening = of('open').at(-1)?.amount || 0;
  const cash = opening + ledgerNet(entries);
  const stocks = holdings(of('lot'), quotes, twd?.USD ?? null);
  const foreign = foreignCash(of('fx'), twd);
  const loans = of('loan').map((loan) => ({ loan, ...loanState(loan, now) }));
  const stockTwd = (h) => Math.round(h.valueTwd ?? h.costTwd ?? 0);
  const parts = [
    { id: 'cash', name: '現金', amount: cash },
    { id: 'tw', name: '台股', amount: sum(stocks.filter((h) => h.market === 'TW'), stockTwd) },
    { id: 'us', name: '美股', amount: sum(stocks.filter((h) => h.market === 'US'), stockTwd) },
    { id: 'fx', name: '外幣', amount: sum(foreign, (f) => Math.round(f.valueTwd || 0)) },
  ];
  const assetsTotal = sum(parts, (p) => p.amount);
  const debt = sum(loans, (l) => l.left);
  const priced = stocks.filter((h) => h.gainTwd !== null);
  return {
    opening, cash, stocks, foreign, loans, parts, total: assetsTotal, debt, net: assetsTotal - debt,
    gain: sum(priced, (h) => Math.round(h.gainTwd)), costPriced: sum(priced, (h) => Math.round(h.costTwd)),
    missing: [...new Set([...stocks.filter((h) => h.price === null).map((h) => `${h.symbol} 的股價`), ...foreign.filter((f) => f.rate === null).map((f) => `${currencyName(f.currency)}的匯率`), ...(stocks.some((h) => h.costTwd === null) ? ['美元的匯率'] : [])])],
  };
}

/**
 * 手上的股票近一個月每天值多少台幣：[[時間, 金額]]，由舊到新。
 * 股數和匯率都用現在的，只看股價的影響。某一檔那天沒開盤就用前一次的收盤價；有任何一檔沒有收盤價紀錄，就不畫。
 */
export function stockTrend(stocks, rate) {
  const lines = stocks.map((h) => ({ closes: h.quote?.closes || [], times: h.shares * (h.market === 'US' ? rate || 0 : 1) }));
  if (!lines.length || lines.some((l) => l.closes.length < 2 || !l.times)) return [];
  const first = Math.max(...lines.map((l) => dayNumber(l.closes[0][0])));
  const days = [...new Set(lines.flatMap((l) => l.closes.map(([t]) => dayNumber(t))))].filter((d) => d >= first).sort((a, b) => a - b);
  return days.map((d) => [(d * 24 + 4) * 3600000, Math.round(sum(lines, (l) => l.closes.filter(([t]) => dayNumber(t) <= d).at(-1)[1] * l.times))]); // 台灣中午 12 點
}

/**
 * 近一個月每天的淨資產：[[時間, 金額]]。每一天都用總覽同一套算法，所以最後一天一定等於總覽的數字。
 * 記帳看日期、股票看買進日和那天的收盤價；外幣和匯率用現在的。分期從借的那個月開始算負債。
 */
export function netTrend({ entries, assets, quotes, twd, now = Date.now(), days = 30 }) {
  const today = dateInput(now);
  return Array.from({ length: days + 1 }, (_, i) => {
    const at = now - (days - i) * 86400000;
    const day = dateInput(at);
    const then = Object.fromEntries(Object.entries(quotes).map(([id, q]) => {
      const closes = q.closes || [];
      const close = closes.filter(([t]) => dateInput(t) <= day).at(-1) || closes[0];
      return [id, day === today || !close ? q : { ...q, price: close[1] }];
    }));
    const had = assets.filter((a) => (a.kind === 'lot' ? a.date <= day : a.kind === 'loan' ? day === today || dateInput(a.createdAt || now) <= day || addMonths(a.start, -1) <= day : true));
    return [at, overview({ entries: entries.filter((e) => dateInput(e.createdAt) <= day), assets: had, quotes: then, twd, now: at }).net];
  });
}

export const showShares = (n) => n.toLocaleString('zh-TW', { maximumFractionDigits: 4 });
export const showPrice = (n, currency) => n.toLocaleString('zh-TW', { minimumFractionDigits: digitsOf(currency), maximumFractionDigits: 2 });

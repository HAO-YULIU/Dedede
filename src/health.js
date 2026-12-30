// 理財健檢：用自己記的資料算 5 個常見的指標。標準是一般理財書常用的參考值，不是投資建議。
import { incomeVsSpend, isSpend, monthKey } from './diary.js';
import { loanPlan } from './wealth.js';

const pc = (n) => `${Math.round(n * 100)}%`;
/** 平均看最近 3 個完整月份，支出不到 3 筆的月份不算（還沒認真記，平均會失真）；都沒有就先看這個月。 */
export function monthlyAverage(entries, now) {
  const key = monthKey(now);
  const full = incomeVsSpend(entries, key - 1, 3).filter((m) => entries.filter((e) => isSpend(e) && monthKey(e.createdAt) === m.key).length >= 3);
  const months = full.length ? full : incomeVsSpend(entries, key, 1).filter((m) => m.earned || m.spent);
  const avg = (k) => (months.length ? months.reduce((t, m) => t + m[k], 0) / months.length : 0);
  return { earned: avg('earned'), spent: avg('spent'), months: months.length, partial: !full.length };
}

/** 回傳 [{ id, name, value（給人看的數字）, level: good | watch | none, text }] */
export function healthCheck({ entries, sum, now }) {
  const { earned, spent, months, partial } = monthlyAverage(entries, now);
  const none = (id, name, text) => ({ id, name, value: '—', level: 'none', text });
  const list = [];
  if (!spent) list.push(none('cash', '緊急預備金', '記幾筆支出，就能算出現金夠用幾個月。'));
  else {
    const n = Math.max(0, sum.cash) / spent;
    list.push({ id: 'cash', name: '緊急預備金', value: `${n >= 100 ? '超過 99' : n.toFixed(1)} 個月`, level: n >= 3 ? 'good' : 'watch', text: n >= 3 ? '現金夠付 3 個月以上的開銷，遇到意外不用急著賣股票。' : '建議先存到 3 個月的開銷，再多買股票。' });
  }
  if (!earned) list.push(none('save', '存錢比例', '記一筆收入，就能算出存下多少。'));
  else {
    const n = (earned - spent) / earned;
    list.push({ id: 'save', name: '存錢比例', value: pc(n), level: n >= 0.2 ? 'good' : 'watch', text: n >= 0.2 ? '每個月存下收入的 2 成以上，很穩。' : n < 0 ? '花得比賺得多，先從最大的支出分類開始減。' : '試著存到收入的 2 成，可以先設每月上限。' });
  }
  if (sum.total <= 0) list.push(none('debt', '負債比例', '加上存款或股票，就能算出負債佔多少。'));
  else { const n = sum.debt / sum.total; list.push({ id: 'debt', name: '負債比例', value: pc(n), level: n <= 0.4 ? 'good' : 'watch', text: !sum.debt ? '現在沒有負債。' : n <= 0.4 ? '負債不到資產的 4 成，在安全範圍。' : '負債超過資產的 4 成，先還利率最高的那一筆。' }); }
  const pay = sum.loans.filter((l) => l.next).reduce((t, l) => t + loanPlan(l.loan).monthly, 0);
  if (pay && earned) { const n = pay / earned; list.push({ id: 'loan', name: '每月還款', value: pc(n), level: n <= 1 / 3 ? 'good' : 'watch', text: n <= 1 / 3 ? '還款不到收入的三分之一，負擔不重。' : '還款超過收入的三分之一，先不要再加新的分期。' }); }
  const values = sum.stocks.map((h) => ({ name: h.name, v: h.valueTwd ?? h.costTwd ?? 0 })).sort((a, b) => b.v - a.v);
  if (values.length && sum.total > 0) { const n = values[0].v / sum.total; list.push({ id: 'mix', name: '最大的一檔', value: pc(n), level: n <= 0.4 ? 'good' : 'watch', text: n <= 0.4 ? `${values[0].name}佔資產不到 4 成，有分散開來。` : `${values[0].name}佔了資產的 ${pc(n)}，它一跌影響就很大，可以慢慢分散。` }); }
  return { list, months, partial };
}

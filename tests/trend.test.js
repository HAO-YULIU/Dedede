import test from 'node:test';
import assert from 'node:assert/strict';
import { noonOf } from '../src/diary.js';
import { healthCheck } from '../src/health.js';
import { netTrend, overview } from '../src/wealth.js';

const now = noonOf('2026-12-30');
const at = noonOf;
const entries = [{ kind: 'in', amount: 60000, createdAt: at('2026-11-05') }, { amount: 12000, createdAt: at('2026-11-06') }, { amount: 5000, createdAt: at('2026-11-12') }, { amount: 2900, createdAt: at('2026-11-20') }, { amount: 100, createdAt: at('2026-10-05') }, { amount: 1000, createdAt: at('2026-12-20') }];
const quotes = { 'TW:2330': { price: 2300, at: now, closes: [[at('2026-12-01'), 2000], [at('2026-12-15'), 2100], [at('2026-12-29'), 2280]] } };
const assets = [
  { id: 'o', kind: 'open', amount: 10000 }, { id: 'l', kind: 'lot', market: 'TW', symbol: '2330', shares: 10, price: 2050, date: '2026-12-10', createdAt: now },
  { id: 'f', kind: 'fx', currency: 'USD', amount: 100000, createdAt: now }, { id: 'n', kind: 'loan', name: '手機', principal: 12000, months: 12, apr: 0, fee: 0, start: '2027-01-10', createdAt: now },
];

test('淨資產走勢：最後一天等於總覽，買股票和借錢從那一天開始算', () => {
  const twd = { USD: 32 };
  const line = netTrend({ entries, assets, quotes, twd, now });
  const on = (day) => line.find(([t]) => t === at(day))[1];
  assert.equal(line.length, 31);
  assert.equal(line.at(-1)[1], overview({ entries, assets, quotes, twd, now }).net);
  assert.equal(on('2026-12-05'), 50000 + 32000, '還沒買股票、還沒借錢');
  assert.equal(on('2026-12-09'), 50000 + 32000);
  assert.equal(on('2026-12-10'), 50000 + 32000 + 20000 - 12000, '用 12/1 的收盤價');
  assert.equal(on('2026-12-20'), 49000 + 32000 + 21000 - 12000);
  assert.equal(on('2026-12-30'), 49000 + 32000 + 23000 - 12000);
});

test('走勢：查不到股價或匯率也不會壞', () => {
  assert.ok(netTrend({ entries, assets, quotes: {}, twd: null, now }).every(([, v]) => Number.isFinite(v)));
});

test('理財健檢：用最近的完整月份算，超過標準就提醒', () => {
  const sum = overview({ entries, assets, quotes, twd: { USD: 32 }, now });
  const { list, months, partial } = healthCheck({ entries, sum, now });
  const by = Object.fromEntries(list.map((x) => [x.id, x]));
  assert.deepEqual([months, partial], [1, false]);
  assert.equal(by.cash.value, '2.5 個月'); // 49,000 ÷ 19,900，10 月只有 1 筆所以不算
  assert.equal(by.cash.level, 'watch');
  assert.equal(by.save.value, '67%');
  assert.equal(by.save.level, 'good');
  assert.equal(by.debt.value, '12%'); // 12,000 ÷ 104,000
  assert.equal(by.loan.value, '2%');
  assert.equal(by.mix.level, 'good');
});

test('理財健檢：剛開始用時說明缺什麼，不亂給分數', () => {
  const sum = overview({ entries: [], assets: [], quotes: {}, twd: null, now });
  const { list, months } = healthCheck({ entries: [], sum, now });
  assert.equal(months, 0);
  assert.ok(list.every((x) => x.level === 'none' && x.value === '—'));
});

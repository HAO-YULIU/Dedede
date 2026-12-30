import test from 'node:test';
import assert from 'node:assert/strict';
import { findEntries, fixedState, frequent, guessCat, guessInCat, monthKey, monthReport, noonOf } from '../src/diary.js';
import { cleanEmail, goodEmail, toCsv } from '../src/tools.js';

const now = noonOf('2026-12-22');
const e = (date, amount, more) => ({ id: date + amount, name: '早餐', amount, createdAt: noonOf(date), ...more });

test('分類照名稱猜，猜不到算其他', () => {
  assert.deepEqual(['早餐', '捷運', 'Netflix', '房租', '球鞋', '阿伯'].map(guessCat), ['food', 'ride', 'fun', 'life', 'shop', 'other']);
});

test('月報：收入不算花費，並算出還能花多少', () => {
  const list = [e('2026-12-01', 300), e('2026-12-22', 65), e('2026-12-22', 5000, { kind: 'in' }), e('2026-11-10', 100), e('2026-11-25', 700)];
  const r = monthReport(list, monthKey(now), now, 1365);
  assert.equal(r.spent, 365); assert.equal(r.earned, 5000); assert.equal(r.today, 65);
  assert.equal(r.left, 1000); assert.equal(r.perDay, 100); // 22 到 31 號剩 10 天
  assert.equal(r.last, 100); // 上個月只比到 22 號
  assert.equal(r.days.length, 2); assert.equal(r.days[0].total, 65);
  assert.equal(monthReport(list, monthKey(now) - 1, now).spent, 800);
  assert.equal(monthReport(list, monthKey(now), now, 100).perDay, 0);
});

test('台灣時間跨月：11/30 半夜 12 點後就是 12 月', () => {
  assert.equal(monthKey(Date.parse('2026-11-30T16:00:00Z')), monthKey(now));
  assert.equal(monthKey(Date.parse('2026-11-30T15:59:00Z')), monthKey(now) - 1);
});

test('常記的項目要記過兩次以上', () => {
  assert.deepEqual(frequent([e('2026-12-20', 60), e('2026-12-21', 65), { ...e('2026-12-21', 30), name: '茶' }], now).map((x) => [x.name, x.amount]), [['早餐', 65]]);
});

test('固定支出：31 號在小月算最後一天，記過就算付了', () => {
  const fix = { id: 'f', day: 31 };
  assert.deepEqual([fixedState(fix, [], noonOf('2026-02-28')).left, fixedState(fix, [], now).left], [0, 9]);
  assert.equal(fixedState({ id: 'f', day: 5 }, [], now).left, -17);
  assert.equal(fixedState(fix, [e('2026-12-20', 1, { fixed: 'f' })], now).paid, true);
  assert.equal(fixedState(fix, [e('2026-11-30', 1, { fixed: 'f' })], now).paid, false);
});

test('找紀錄：文字、金額和分類都能找，由新到舊', () => {
  const list = [e('2026-11-03', 560, { name: '晚餐', cat: 'food' }), e('2026-12-01', 65600, { name: '薪資', kind: 'in', cat: 'pay' }), e('2026-12-06', 560, { name: '晚餐', cat: 'food' }), e('2026-12-10', 5000, { name: '卡拉OK', cat: 'fun' })];
  const names = (q) => findEntries(list, q).map((x) => x.id);
  assert.deepEqual(names({ text: '晚餐' }), ['2026-12-06560', '2026-11-03560']);
  assert.deepEqual(names({ text: '5,000' }), ['2026-12-105000']);
  assert.deepEqual(names({ text: '卡拉ok' }), ['2026-12-105000']);
  assert.deepEqual(names({ text: '收入' }), ['2026-12-0165600']);
  assert.deepEqual(names({ cat: 'in' }), ['2026-12-0165600']);
  assert.deepEqual(names({ text: '晚餐', cat: 'fun' }), []);
  assert.equal(names({}).length, 4);
});

test('收入分類照名稱猜', () => assert.deepEqual(['薪資', '年終獎金', '股利', '紅包', '退稅'].map(guessInCat), ['pay', 'bonus', 'invest', 'gift', 'income']));

test('Email：全形和大寫會整理，格式不對會擋', () => {
  assert.equal(cleanEmail(' Friend@Gmail.com '), 'friend@gmail.com');
  assert.deepEqual(['a@b.co', 'a@b', 'a b@c.com', 'a@b.com,c@d.com'].map(goodEmail), [true, false, false, false]);
});

test('匯出：像公式的文字會加單引號', () => assert.equal(toCsv([['=1+1', 'a,b', 5]]), '\'=1+1,"a,b",5'));

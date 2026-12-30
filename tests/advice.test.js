import test from 'node:test';
import assert from 'node:assert/strict';
import { adviceAsk, readAdvice } from '../src/advice.js';

const list = [{ id: 'mix', name: '最大的一檔', value: '86%', level: 'watch', text: '台積電佔了資產的 86%' }, { id: 'save', name: '存錢比例', value: '64%', level: 'good', text: '' }];
test('AI 建議：只送比例和分類，不送股票名稱和金額', () => {
  const text = adviceAsk(list, [{ name: '生活', total: 12000 }, { name: '娛樂', total: 8000 }], 20000);
  assert.ok(text.includes('最大的一檔：86%。沒有達到標準，需要改善') && text.includes('生活 60%、娛樂 40%'));
  assert.ok(!text.includes('台積電') && !text.includes('12000') && !text.includes('20000'));
  assert.match(adviceAsk([{ id: 'cash', name: '緊急預備金', value: '1.8 個月', level: 'watch' }], [], 0), /1\.8 個月。沒有達到標準，需要改善。（.*3 個月以上/, '預備金不夠不能寫成超過標準');
  assert.ok(adviceAsk(list, [], 0).includes('還沒有支出'));
});
test('AI 建議：答案不完整就說明，不顯示半套', () => {
  const tip = { title: '先存預備金', text: '每個月存一成' };
  assert.equal(readAdvice({ summary: '很穩', tips: [tip, tip, tip, tip] }).tips.length, 3);
  for (const bad of [null, {}, { summary: '好', tips: [] }, { summary: '', tips: [tip] }, { summary: '好', tips: '不是清單' }]) assert.throws(() => readAdvice(bad), { userMessage: /再試一次/ });
});

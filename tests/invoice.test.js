import test from 'node:test';
import assert from 'node:assert/strict';
import { lottery, parseLottery } from '../api/lottery.js';
import { checkPrize, invoiceEntry, maybePrize, parseInvoice, periodDays, periodOf } from '../src/invoice.js';

// 財政部 2026/11/25 公布的真實內容
const XML = `<rss><channel><title><![CDATA[統一發票中獎號碼]]></title>
<item><title><![CDATA[115年 09~10月]]></title><description><![CDATA[<p>特別獎：97606522</p><p>特獎：76160702</p><p>頭獎：02096005、28745017、76740352</p>]]></description></item>
<item><title><![CDATA[115年 07~08月]]></title><description><![CDATA[<p>特別獎：89996565</p><p>特獎：91098182</p><p>頭獎：54348835、44991397、06595111</p>]]></description></item></channel></rss>`;
const [fall] = parseLottery(XML);
const head = (total, rest) => `AB123456781151005${'1234'}${'0'.repeat(8)}${total.toString(16).padStart(8, '0')}${'0'.repeat(8)}12345678${'x'.repeat(22)}==${rest}`;
const utf8 = (text) => new TextEncoder().encode(text);

test('中獎號碼：看懂財政部的格式', async () => {
  assert.deepEqual(fall, { id: '2026-09', name: '115年 09~10月', special: '97606522', grand: '76160702', first: ['02096005', '28745017', '76740352'] });
  assert.equal(parseLottery(XML).length, 2);
  assert.throws(() => parseLottery('<rss/>'));
  await assert.rejects(lottery(async () => ({ ok: false, status: 503 })));
});

test('對獎：每一種獎都對得到，差一碼就不算', () => {
  for (const [number, name, money] of [['AB97606522', '特別獎', 10000000], ['AB76160702', '特獎', 2000000], ['AB02096005', '頭獎', 200000], ['AB12096005', '二獎', 40000], ['AB11096005', '三獎', 10000], ['AB11196005', '四獎', 4000], ['AB11186005', '五獎', 1000], ['AB11187005', '六獎', 200]]) assert.deepEqual(checkPrize(number, fall), { name, money }, number);
  assert.equal(checkPrize('AB11187015', fall), null);
  assert.equal(checkPrize('AB17606522', fall), null, '特別獎要 8 碼全中');
  assert.ok(maybePrize('522', fall) && maybePrize('017', fall) && !maybePrize('123', fall));
});

test('發票期別：兩個月一期，開獎和領獎日期', () => {
  assert.equal(periodOf('2026-10-05'), '2026-09');
  assert.equal(periodOf('2026-09-30'), '2026-09');
  assert.deepEqual(periodDays('2026-09'), { draw: '2026-11-25', from: '2026-12-06', until: '2027-03-05' });
  assert.deepEqual(periodDays('2026-11'), { draw: '2027-01-25', from: '2027-02-06', until: '2027-05-05' });
});

test('掃發票：UTF-8、Base64、Big5 三種編碼', () => {
  const plain = parseInvoice(utf8(head(185, ':**********:2:3:1:拿鐵咖啡:1:65:三明治:2:60')));
  assert.deepEqual(plain, { number: 'AB12345678', date: '2026-10-05', amount: 185, seller: '12345678', items: [{ name: '拿鐵咖啡', count: 1, price: 65 }, { name: '三明治', count: 2, price: 60 }], count: 3 });
  assert.deepEqual(invoiceEntry(plain), { name: '拿鐵咖啡 等 3 項', amount: 185, cat: 'food', inv: 'AB12345678' });
  const b64 = parseInvoice(utf8(head(49, `:**********:1:1:2:${Buffer.from('高鐵車票:1:49').toString('base64')}`)));
  assert.equal(b64.items[0].name, '高鐵車票');
  const big5 = parseInvoice([...utf8(head(30, ':**********:1:1:0:')), 0xaf, 0xf9, 0xa4, 0xf4, ...utf8(':1:30')]);
  assert.equal(big5.items[0].name, '茶水');
});

test('掃發票：右邊的 QR、別的 QR、沒有品名都不會壞', () => {
  assert.deepEqual(parseInvoice(utf8('**:三明治:1:60')), { right: true });
  assert.equal(parseInvoice(utf8('https://example.com')), null);
  assert.equal(parseInvoice(utf8(head(1, '').replace('1151005', '1159905'))), null);
  assert.equal(invoiceEntry(parseInvoice(utf8(head(99, ':**********:0:0:1:')))).name, '發票消費');
});

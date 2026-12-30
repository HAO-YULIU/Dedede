// 電子發票：看懂左邊的 QR Code、對獎。全部在自己的裝置上處理。
import { guessCat } from './diary.js';

const decode = (bytes, encoding) => new TextDecoder(encoding).decode(bytes);
/**
 * 左邊 QR Code 的內容（財政部的格式）：
 * 發票號碼 10 碼、民國日期 7 碼、隨機碼 4 碼、銷售額 8 碼、總計 8 碼（十六進位）、買方 8 碼、賣方 8 碼、加密 24 碼，
 * 之後用冒號隔開：自行使用區、這個 QR 有幾項、總共幾項、編碼（0 Big5、1 UTF-8、2 Base64）、品名、數量、單價……
 * 回傳 null 表示不是發票；右邊的 QR Code 是 ** 開頭，回傳 { right: true }。
 */
export function parseInvoice(bytes) {
  const data = Uint8Array.from(bytes);
  const head = decode(data, 'utf-8');
  if (head.startsWith('**')) return { right: true };
  const m = /^([A-Z]{2}\d{8})(\d{3})(\d{2})(\d{2})(\d{4})([0-9A-Fa-f]{8})([0-9A-Fa-f]{8})(\d{8})(\d{8})/.exec(head);
  if (!m) return null;
  const date = `${+m[2] + 1911}-${m[3]}-${m[4]}`;
  const amount = parseInt(m[7], 16);
  if (Number.isNaN(Date.parse(date)) || !(amount >= 0)) return null;
  const rest = head.slice(77).split(':');
  const [count, encoding] = [+rest[3] || 0, rest[4]];
  let parts = [];
  try {
    if (encoding === '2') parts = decode(Uint8Array.from(atob(rest.slice(5).join(':')), (c) => c.charCodeAt(0)), 'utf-8').split(':');
    else parts = decode(data, encoding === '0' ? 'big5' : 'utf-8').slice(77).split(':').slice(5);
  } catch { /* 品名看不懂沒關係，金額和日期還是對的 */ }
  const items = [];
  for (let i = 0; i + 2 < parts.length; i += 3) if (parts[i].trim()) items.push({ name: parts[i].trim(), count: +parts[i + 1] || 1, price: +parts[i + 2] || 0 });
  return { number: m[1], date, amount, seller: m[9], items, count: Math.max(count, items.length) };
}
/** 變成一筆記帳：用第一項當名稱，分類看所有品名。 */
export function invoiceEntry({ number, amount, items, count }) {
  const name = items.length ? `${items[0].name.slice(0, 30)}${count > 1 ? ` 等 ${count} 項` : ''}` : '發票消費';
  const cat = items.map((x) => guessCat(x.name)).find((c) => c !== 'other') || 'other';
  return { name, amount, cat, inv: number };
}

/** 發票是哪一期：兩個月一期，從單數月開始。2026-10-05 → 2026-09。 */
export const periodOf = (day) => { const [y, m] = day.split('-').map(Number); return `${y}-${String(m % 2 ? m : m - 1).padStart(2, '0')}`; };
export const periodName = (id) => { const [y, m] = id.split('-').map(Number); return `${y - 1911} 年 ${m}、${m + 1} 月`; };
/** 開獎日：下一個單數月的 25 號。領獎：開獎後次月 6 號起三個月。 */
export function periodDays(id) {
  const [y, m] = id.split('-').map(Number);
  const at = (n, d) => { const k = y * 12 + m - 1 + n; return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };
  return { draw: at(2, 25), from: at(3, 6), until: at(6, 5) };
}

const FIRST = [[8, '頭獎', 200000], [7, '二獎', 40000], [6, '三獎', 10000], [5, '四獎', 4000], [4, '五獎', 1000], [3, '六獎', 200]];
/** 對一張發票。period 是那一期的中獎號碼；沒中回傳 null。number 可以帶英文字軌，也可以只有末 3 碼。 */
export function checkPrize(number, period) {
  const digits = number.replace(/\D/g, '');
  if (digits.length === 8) {
    if (digits === period.special) return { name: '特別獎', money: 10000000 };
    if (digits === period.grand) return { name: '特獎', money: 2000000 };
  }
  for (const [n, name, money] of FIRST) if (digits.length >= n && period.first.some((f) => f.slice(-n) === digits.slice(-n))) return { name, money };
  return null;
}
/** 只有末 3 碼時：可能中六獎以上，或跟特別獎、特獎的末 3 碼一樣，都要拿整張發票再對一次。 */
export const maybePrize = (last3, period) => [...period.first, period.special, period.grand].some((n) => n.endsWith(last3));

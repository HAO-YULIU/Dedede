// 跟畫面無關的小工具：CSV 和 Email。

/** 二維陣列轉成 CSV。開頭是 = + - @ 的文字，Excel 會當公式執行，所以前面加單引號。 */
export function toCsv(rows) {
  const cell = (v) => {
    const text = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return rows.map((row) => row.map(cell).join(',')).join('\r\n');
}

export const cleanEmail = (text) => text.normalize('NFKC').trim().toLowerCase();
export const goodEmail = (text) => /^[^\s@,;"<>]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(text);

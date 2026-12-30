import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { errorText } from './auth.js';
import { Disc, HOW } from './icons.jsx';

export const Toast = createContext(() => {});

/**
 * 執行寫入；失敗時顯示原因。回傳是否成功。
 * run.once 給「新增一筆」用：上一次還沒送完就不再送，連點也不會記兩筆；run.busy 表示正在送。
 */
export function useAction() {
  const toast = useContext(Toast);
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = async (work, done) => {
    try {
      await work();
      if (done) toast(done);
      return true;
    } catch (error) {
      console.error(error);
      toast(errorText(error));
      return false;
    }
  };
  run.once = async (work, done) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    try { return await run(work, done); } finally { lock.current = false; setBusy(false); }
  };
  run.busy = busy;
  return run;
}

/** 每 20 秒更新一次的現在時間，倒數和截止才會自動變化。 */
export function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20000); return () => clearInterval(t); }, []);
  return now;
}

export const Tick = () => <svg className="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l6 7L21 4" pathLength="1" /></svg>;

export const Slip = ({ id, title, note, tone = '', children }) => (
  <section id={id} className={`slip ${tone}`}>
    {title && <header className="slip-head">{HOW[id] && <Disc name={id} />}<h2>{title}</h2>{note && <span>{note}</span>}</header>}
    {HOW[id] && <p className="how">{HOW[id]}</p>}
    {children}
  </section>
);

/** 可以打勾的格子 */
export const Check = ({ checked, onChange, children, disabled }) => (
  <label className="check">
    <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    <span className="box">{checked && <Tick />}</span>{children}
  </label>
);

/** 等太久就說明可能的原因，不讓人一直空等。 */
export function Loading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 12000); return () => clearTimeout(t); }, []);
  return <div className="loading"><p>讀取中…</p>{slow && <><p>比平常久，請確認網路有連上。</p><button className="btn" onClick={() => location.reload()}>重新整理</button></>}</div>;
}
export const money = (n) => n.toLocaleString('zh-TW');
export const dateText = (ms) => new Intl.DateTimeFormat('zh-TW', {
  month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Taipei',
}).format(ms);
/** 金額欄位：全形數字、逗號、空格、「元」都自動整理掉，小數點留著才能提醒。 */
export const tidy = (text) => text.normalize('NFKC').replace(/[\s,$元]/g, '');
/** 下載 CSV。開頭加 BOM，Excel 才會用 UTF-8 顯示中文。 */
export function saveCsv(name, text) {
  const url = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name.replace(/[\\/:*?"<>|]/g, '_')}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** 存好後清空欄位；存檔期間又打了新的內容，就留著。 */
export const clear = (sent, blank = '') => (now) => (now === sent ? blank : now);
export const dayText = (ms) => new Intl.DateTimeFormat('zh-TW', { month: 'numeric', day: 'numeric', weekday: 'short', timeZone: 'Asia/Taipei' }).format(ms);

/** 匯率的來源。ExchangeRate-API 免費使用的條件是附上連結。 */
export const RateSource = ({ rates }) => (rates.source === 'ExchangeRate-API' ? <a className="plain-link" href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">Rates By Exchange Rate API</a> : <span className="nowrap">{rates.source}</span>);

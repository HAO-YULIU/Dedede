// 統一發票對獎：記帳時掃過的發票自動對，紙本的輸入末 3 碼。
import { useEffect, useState } from 'react';
import { dateInput, noonOf } from './diary.js';
import { Say } from './icons.jsx';
import { checkPrize, maybePrize, periodDays, periodName, periodOf } from './invoice.js';
import { SAVED } from './lottery-saved.js';
import { addMonths } from './wealth.js';
import { Stamp } from './passbook.jsx';
import { API } from './site.js';
import { Slip, dayText, money } from './ui.jsx';

const KEY = 'dedede-lottery';
const good = (list) => Array.isArray(list) && list.length > 0 && list.every((p) => /^\d{4}-\d{2}$/.test(p.id) && Array.isArray(p.first));
const read = () => { try { const list = JSON.parse(localStorage.getItem(KEY)); return good(list) ? list : SAVED; } catch { return SAVED; } };
export async function getLottery(fetcher = fetch) {
  try {
    const res = await fetcher(`${API}/api/lottery`, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { periods } = await res.json();
    if (!good(periods)) throw new Error('沒有中獎號碼');
    try { localStorage.setItem(KEY, JSON.stringify(periods)); } catch { /* 無法儲存就算了 */ }
    return periods;
  } catch (error) { console.warn('中獎號碼讀取失敗', error.message); return null; }
}
const Digits = ({ n }) => <b className="num">{n.slice(0, 5)}<i>{n.slice(5)}</i></b>;
const short = (day) => day.slice(5).split('-').map(Number).join('/');

export function Prize({ entries, now, base }) {
  const [state, setState] = useState(() => ({ list: read() }));
  const [pick, setPick] = useState('');
  const [text, setText] = useState('');
  useEffect(() => { let live = true; getLottery().then((list) => live && setState((old) => ({ list: list || old.list, failed: !list }))); return () => { live = false; }; }, []);
  // 已經開獎的，加上還沒開獎、但已經可以拿到發票的那幾期
  const waiting = [];
  for (let id = addMonths(`${state.list[0].id}-01`, 2).slice(0, 7); id <= periodOf(dateInput(now)); id = addMonths(`${id}-01`, 2).slice(0, 7)) waiting.unshift(id);
  const id = pick || state.list[0].id;
  const period = state.list.find((p) => p.id === id);
  const days = periodDays(id);
  const mine = entries.filter((e) => e.inv && periodOf(dateInput(e.createdAt)) === id).map((e) => ({ e, prize: period && checkPrize(e.inv, period) })).sort((a, b) => (b.prize?.money || 0) - (a.prize?.money || 0));
  const won = mine.reduce((t, x) => t + (x.prize?.money || 0), 0);
  const digits = text.replace(/\D/g, '');
  const hit = period && digits.length === 8 ? checkPrize(digits, period) : null;
  const answer = !period || digits.length < 3 ? null
    : digits.length === 8 ? (hit ? ['win', `中了${hit.name}，${money(hit.money)} 元`] : ['no', '沒有中獎'])
      : digits.length === 3 ? (maybePrize(digits, period) ? ['maybe', '有機會！請接著輸入完整的 8 個數字'] : ['no', '沒有中獎，換下一張']) : ['wait', `還差 ${8 - digits.length} 個數字`];
  return (
    <>
      <Slip id="prize" title="發票對獎">
        <label>哪一期<select value={id} onChange={(e) => { setPick(e.target.value); setText(''); }}>{waiting.map((x) => <option key={x} value={x}>{periodName(x)}（{short(periodDays(x).draw)} 開獎）</option>)}{state.list.map((p) => <option key={p.id} value={p.id}>{periodName(p.id)}</option>)}</select></label>
        {period ? <dl className="lottery">
          <div><dt>特別獎<small>1,000 萬元</small></dt><dd><Digits n={period.special} /></dd></div>
          <div><dt>特獎<small>200 萬元</small></dt><dd><Digits n={period.grand} /></dd></div>
          <div><dt>頭獎<small>20 萬元</small></dt><dd>{period.first.map((n) => <Digits key={n} n={n} />)}</dd></div>
        </dl> : <Say icon="prize">這一期 {dayText(noonOf(days.draw))} 開獎，開獎後會自動對。</Say>}
        {period && <p className="muted"><small>特別獎和特獎要 8 個數字全中。頭獎末 7 碼中 4 萬、末 6 碼 1 萬、末 5 碼 4,000、末 4 碼 1,000、末 3 碼 200 元。領獎期間 {short(days.from)} 到 {short(days.until)}。</small></p>}
      </Slip>
      {period && <Slip title="對紙本發票">
        <label className="last3">輸入末 3 碼<input value={text} inputMode="numeric" maxLength={8} autoComplete="off" placeholder="000" onChange={(e) => setText(e.target.value.replace(/\D/g, ''))} /></label>
        <p className="answer" role="status" data-kind={answer?.[0]}>{answer ? answer[1] : '末 3 碼有對到，再輸入完整的 8 個數字'}</p>
        {digits.length > 0 && <button className="btn" onClick={() => { setText(''); document.querySelector('.last3 input')?.focus(); }}>下一張</button>}
      </Slip>}
      <Slip title="掃過的發票" note={mine.length ? `${mine.length} 張` : ''}>
        {!mine.length && <><p className="muted">這一期還沒有。記帳時按「掃發票」，發票會自動存在這裡，開獎後幫你對。</p><a className="btn" href={`${base}/spend`}>去掃發票</a></>}
        {period && mine.length > 0 && <p className={won ? 'won' : 'muted'}>{won ? <>中了 <b className="num">{money(won)}</b> 元！記得在 {short(days.until)} 前領獎。</> : '這一期都沒有中，下一期再加油。'}</p>}
        <ul className="lines">{mine.map(({ e, prize }) => <li key={e.id}><span className="grow num inv-no">{e.inv.slice(0, 2)}-{e.inv.slice(2)}<small>{short(dateInput(e.createdAt))}，{e.name}，{money(e.amount)} 元</small></span>{prize ? <><b className="late">{prize.name}<small className="num">{money(prize.money)} 元</small></b><Stamp>中獎</Stamp></> : <small>{period ? '沒中' : '等開獎'}</small>}</li>)}</ul>
      </Slip>
      <p className="muted sources"><small>號碼來自<a className="plain-link" href="https://www.etax.nat.gov.tw/etw-main/ETW183W1" target="_blank" rel="noreferrer">財政部稅務入口網</a>{state.failed && '，現在連不上，先用上次存的'}。你的發票號碼不會送出去，只在你的裝置上比對。</small></p>
    </>
  );
}

import { useState } from 'react';
import { Slip, dayText, money } from './ui.jsx';

/** 橫條比大小：一種顏色，數字直接寫在旁邊。有 total 時加上百分比。 */
export function Bars({ rows, total, show = money }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="hbars">{rows.map((r) => (
      <li key={r.id} title={`${r.name}：${show(r.value)}`}>
        <span>{r.name}</span><i><i style={{ width: `${(Math.max(0, r.value) / max) * 100}%` }} /></i>
        <b className="num">{show(r.value)}{total > 0 && <small>{Math.round((r.value / total) * 100)}%</small>}</b>
      </li>))}</ul>
  );
}

// 分類用的顏色，順序固定（相鄰的顏色色弱的人也分得出來）；每一塊旁邊都有名稱和數字，不只靠顏色。
const HUES = ['#187a57', '#c9861a', '#3f6fd0', '#b3508a'];
/** 一條分成幾塊，看各佔多少。負的或 0 的不畫，但還是會列在下面。 */
export function Split({ rows, label }) {
  const total = rows.reduce((t, r) => t + Math.max(0, r.value), 0);
  return (
    <figure className="split" aria-label={label}>
      {total > 0 && <div className="split-bar" aria-hidden="true">{rows.map((r, i) => r.value > 0 && <i key={r.id} title={`${r.name}：${money(r.value)} 元`} style={{ flexGrow: r.value / total, background: HUES[i] }} />)}</div>}
      <ul>{rows.map((r, i) => { const body = <><i style={{ background: HUES[i] }} aria-hidden="true" /><span className="grow">{r.name}</span><small className="num">{total > 0 && r.value > 0 ? `${((r.value / total) * 100).toFixed(1)}%` : ''}</small><b className={`num ${r.value < 0 ? 'late' : ''}`}>{money(r.value)}</b></>;
        return <li key={r.id}>{r.href ? <a href={r.href}>{body}</a> : body}</li>; })}</ul>
    </figure>
  );
}

/** 每個月的收入和支出並排。 */
export function TwoBars({ months }) {
  const max = Math.max(...months.flatMap((m) => [m.earned, m.spent]));
  if (!max) return null;
  return (
    <figure className="two-bars">
      <figcaption><span><i data-in />收入</span><span><i />支出</span></figcaption>
      <ol>{months.map((m) => (
        <li key={m.key} title={`${m.month} 月：收入 ${money(m.earned)}，支出 ${money(m.spent)}`}><div><i data-in style={{ height: `${(m.earned / max) * 120}px` }} /><i style={{ height: `${(m.spent / max) * 120}px` }} /></div><span>{m.month} 月</span></li>))}</ol>
      <details className="fold"><summary>看數字</summary><table className="matrix wide-table"><thead><tr><th>月份</th><th>收入</th><th>支出</th><th>結餘</th></tr></thead><tbody>{months.map((m) => <tr key={m.key}><th scope="row">{m.month} 月</th><td>{money(m.earned)}</td><td>{money(m.spent)}</td><td>{money(m.earned - m.spent)}</td></tr>)}</tbody></table></details>
    </figure>
  );
}

/** 近一個月收盤價的小折線。closes：[[時間, 價格]] */
export function Spark({ closes }) {
  if (!closes || closes.length < 2) return null;
  const prices = closes.map(([, p]) => p);
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  const at = (p, i) => `${(i / (prices.length - 1)) * 116 + 2},${34 - ((p - low) / (high - low || 1)) * 30}`;
  return <svg className="spark" viewBox="0 0 120 38" role="img" aria-label={`近一個月最低 ${low.toFixed(2)}，最高 ${high.toFixed(2)}`}><polyline points={prices.map(at).join(' ')} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /><circle cx={at(prices.at(-1), prices.length - 1).split(',')[0]} cy={at(prices.at(-1), prices.length - 1).split(',')[1]} r="3" fill="currentColor" /></svg>;
}

const shortDay = (ms) => dayText(ms).replace(/（.*/, '');
/** 折線：近一個月的變化。滑過去或用左右鍵看每一天。points：[[時間, 數字]]；show 把數字寫成給人看的樣子。 */
export function Trend({ points, title = '持股市值走勢', what = '市值', unit = ' 元', show = money, foot, children }) {
  const [on, setOn] = useState(null);
  if (points.length < 2) return null;
  const values = points.map(([, v]) => v);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const x = (i) => 6 + (i / (points.length - 1)) * 308;
  const y = (v) => 96 - ((v - low) / (high - low || 1)) * 80;
  const last = points.length - 1;
  const at = on === null || on > last ? last : on;
  const [when, value] = points[at];
  const change = value - values[0];
  const pick = (e) => { const box = e.currentTarget.getBoundingClientRect(); setOn(Math.max(0, Math.min(last, Math.round((((e.clientX - box.left) / box.width) * 320 - 6) / 308 * last)))); };
  const key = (e) => { const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (step) { e.preventDefault(); setOn(Math.max(0, Math.min(last, at + step))); } };
  return (
    <Slip title={title} note="近一個月">
      {children}
      <figure className="trend">
        <figcaption aria-live="polite"><span>{dayText(when)}</span><b className="num">{show(value)}{unit}</b>{at > 0 && <small className={change > 0 ? 'rise' : change < 0 ? 'fall' : ''}>比 {dayText(points[0][0])}{change === 0 ? '一樣' : `${change > 0 ? '多' : '少'} ${show(Math.abs(change))}${unit}`}</small>}</figcaption>
        <svg viewBox="0 0 320 104" preserveAspectRatio="none" tabIndex="0" role="img" aria-label={`近一個月最低 ${show(low)}${unit}，最高 ${show(high)}${unit}，左右鍵看每一天`} onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setOn(null)} onKeyDown={key} onBlur={() => setOn(null)}>
          <path d="M6 16h308M6 96h308" stroke="var(--line)" vectorEffect="non-scaling-stroke" />
          {on !== null && <path d={`M${x(at)} 8v92`} stroke="var(--field)" vectorEffect="non-scaling-stroke" />}
          <polyline points={points.map(([, v], i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {[[13, 'var(--paper)'], [9, 'var(--accent)']].map(([size, color]) => <path key={size} d={`M${x(at)} ${y(value)}h.01`} stroke={color} strokeWidth={size} strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
        </svg>
        <p className="ends"><span>{shortDay(points[0][0])}</span><span>最低 {show(low)}，最高 {show(high)}</span><span>{shortDay(points[last][0])}</span></p>
        <details className="fold"><summary>看數字</summary><table className="matrix wide-table"><thead><tr><th>日期</th><th>{what}{unit && `（${unit.trim()}）`}</th></tr></thead><tbody>{points.map(([t, v]) => <tr key={t}><th scope="row">{dayText(t)}</th><td>{show(v)}</td></tr>).reverse()}</tbody></table></details>
      </figure>
      <p className="muted"><small>{foot || '用現在的股數和今天的匯率計算，只看股價漲跌的影響。'}</small></p>
    </Slip>
  );
}

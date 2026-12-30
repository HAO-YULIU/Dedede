// 存摺的樣子：封面、燙金的防偽花紋和「付訖」章。
import { memo } from 'react';

/** 一圈花瓣線。很多圈稍微錯開，疊起來就是鈔票和存摺上的防偽花紋。 */
const ring = (radius, wave, petals, turn) => `M${Array.from({ length: 145 }, (_, i) => {
  const angle = (i / 144) * Math.PI * 2;
  const r = radius + wave * Math.cos(petals * angle + turn);
  return `${(100 + r * Math.cos(angle)).toFixed(1)} ${(100 + r * Math.sin(angle)).toFixed(1)}`;
}).join('L')}Z`;
const LINES = [
  ...Array.from({ length: 10 }, (_, i) => ring(74, 20, 12, (i / 10) * Math.PI * 2)),
  ...Array.from({ length: 6 }, (_, i) => ring(42, 11, 8, (i / 6) * Math.PI * 2)),
];
export const Rosette = memo(() => <svg className="rosette" viewBox="0 0 200 200" aria-hidden="true">{LINES.map((d) => <path key={d.slice(0, 40)} d={d} pathLength="1" />)}</svg>);

/** 頁首的小圖案。 */
export const Emblem = () => <svg className="emblem" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="7" /><path d="M12.500 29V21M20 29V15.500M27.500 29V10" /></svg>;

/** 登入頁的存摺封面。 */
export const Booklet = ({ title }) => (
  <div className="booklet"><div className="cover">
    <h1>{title}</h1>
    <div className="crest"><Rosette /><svg className="bars" viewBox="0 0 40 40" aria-hidden="true"><path d="M8 32V22M20 32V14M32 32V6" /></svg></div>
    <p>記帳<i />股票<i />外幣<i />分期</p>
  </div></div>
);

/** 總覽最上面：打開的存摺，上半是封面，下半是印好欄位的內頁。 */
export const Passbook = ({ label, amount, date, children }) => (
  <section className="passbook">
    <div className="cover"><Rosette /><p><b>{label}</b><span>{date}</span></p><h1 className="num" data-testid="net">{amount}<small> 元</small></h1></div>
    <dl className="leaf">{children}</dl>
  </section>
);

/** 繳費單上的章。旁邊一定還有文字說明，所以讀螢幕的軟體不用唸。 */
export const Stamp = ({ children = '付訖' }) => <span className="stamp" aria-hidden="true">{children}</span>;

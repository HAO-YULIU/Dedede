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

// 每種外幣的紙色和墨色，照真的鈔票大概的樣子。
const NOTES = {
  JPY: ['#f1e8d4', '#6b4a22'], USD: ['#dfeadb', '#2c5638'], EUR: ['#dce8f5', '#21497d'], KRW: ['#f8ebcd', '#74500f'], CNY: ['#f8dfdb', '#8c2727'], HKD: ['#f5dfe7', '#862b51'],
  THB: ['#dff0ea', '#1f584e'], SGD: ['#ebe1f4', '#573a82'], GBP: ['#e4e0f2', '#46367a'], AUD: ['#f8edc6', '#6a500f'], VND: ['#daecf1', '#1b5566'], MYR: ['#dcf0e1', '#1f5b36'],
};
/** 手上的外幣，畫成一張鈔票：防偽花紋、幣別和金額。 */
export const Banknote = ({ code, name, amount, children }) => {
  const [paper, ink] = NOTES[code] || NOTES.USD;
  return (
    <article className="banknote" style={{ '--note': paper, '--print': ink }}>
      <Rosette /><header><b>{name}</b><span className="num">{code}</span></header>
      <strong className="num">{amount}</strong><p>{children}</p>
    </article>
  );
};

const md = (day) => day.slice(5).split('-').map(Number).join('/');
/** 分期的集點卡：一期一格，付過的蓋章。期數太多就改成一條進度。 */
export const StampCard = ({ paid, rows }) => {
  const label = `付了 ${paid} 期，共 ${rows.length} 期`;
  if (rows.length > 36) return <div className="meter" role="img" aria-label={label}><i style={{ width: `${(paid / rows.length) * 100}%` }} /></div>;
  return <ol className="stamp-card" role="img" aria-label={label}>{rows.map((x) => <li key={x.no} data-paid={x.no <= paid || undefined} data-next={x.no === paid + 1 || undefined}>{x.no <= paid ? <b>付訖</b> : null}<span>{md(x.date)}</span></li>)}</ol>;
};

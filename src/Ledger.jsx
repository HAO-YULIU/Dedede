// 記帳和固定支出。
import { useRef, useState } from 'react';
import { ask, askDelete } from './ask.jsx';
import { CATS, IN_CATS, catName, dateInput, findEntries, fixedState, frequent, guessCat, guessInCat, isSpend, monthKey, monthParts, monthReport, noonOf } from './diary.js';
import { toCsv } from './tools.js';
import { drop, put, swap } from './store.js';
import { Icon, Say } from './icons.jsx';
import { Stamp } from './passbook.jsx';
import { invoiceEntry } from './invoice.js';
import Scan, { Receipt } from './Scan.jsx';
import { Slip, clear, dayText, money, saveCsv, tidy, useAction, useNow } from './ui.jsx';

const BLANK = { kind: 'out', name: '', amount: '', cat: '', date: '', invoice: null };
export const wrongAmount = (text) => (!/^\d{1,8}$/.test(text) || +text <= 0) && '請輸入大於 0 的整數金額';
/** 金額很大時多問一次，防止多打一個 0。 */
export const sure = (amount, most = 50000) => amount < most || ask({ title: `${money(amount)} 元，對嗎？`, text: '金額有點大，確認一下有沒有多打一個 0。', yes: '沒有錯', no: '我再看看' });

export const Meter = ({ value, max, label }) => (
  <div className="meter" data-over={value > max} role="img" aria-label={label}><i style={{ width: `${Math.min(100, Math.max(0, (value / max) * 100))}%` }} /></div>
);
export const Choice = ({ label, options, value, onPick }) => (
  <div className="choice" role="group" aria-label={label}>{options.map(([id, name]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onPick(id)}>{name}</button>)}</div>
);

/** 以前記的收入沒有分類，算「其他收入」。 */
const inName = (cat) => catName(IN_CATS.some(([c]) => c === cat) ? cat : 'income');
const catIcon = (e) => (e.kind === 'in' ? (IN_CATS.some(([c]) => c === e.cat) ? e.cat : 'income') : CATS.some(([c]) => c === e.cat) ? e.cat : 'other');
/** 匯出成 CSV，由舊到新。 */
export const exportLedger = (entries) => saveCsv('收支紀錄', toCsv([
  ['日期', '項目', '分類', '支出', '收入'],
  ...entries.map((e) => [dateInput(e.createdAt), e.name, e.kind === 'in' ? inName(e.cat) : catName(e.cat), isSpend(e) ? e.amount : '', e.kind === 'in' ? e.amount : '']),
]));

/** readOnly：只能看。shared：看的是別人分享的資料，不顯示他私人的每月上限。 */
export function Ledger({ id, box, entries, notes, readOnly, shared }) {
  const run = useAction();
  const now = useNow();
  const top = useRef();
  const [f, setF] = useState(BLANK);
  const [editing, setEditing] = useState(null);
  const [back, setBack] = useState(0);
  const [find, setFind] = useState({ text: '', cat: '' });
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);
  const set = (more) => { setF((old) => ({ ...old, ...more })); setError(''); };
  const cats = f.kind === 'in' ? IN_CATS : CATS;
  const cat = f.cat || (f.kind === 'in' ? guessInCat : guessCat)(f.name);
  const today = dateInput(now);

  const key = monthKey(now) - back;
  const { year, month } = monthParts(key);
  const limits = notes.filter((n) => n.kind === 'limit');
  const limit = limits.at(-1)?.amount || 0;
  const r = monthReport(entries, key, now, limit);
  const often = frequent(entries, now);
  const finding = !!(find.text.trim() || find.cat);
  const found = finding ? findEntries(entries, find) : [];

  const save = async (e) => {
    e.preventDefault();
    if (run.busy) return;
    if (!f.name.trim()) return setError('請輸入項目');
    const wrong = wrongAmount(f.amount);
    if (wrong) return setError(wrong);
    const amount = +f.amount;
    const date = f.date || today;
    const noon = noonOf(date);
    if (Number.isNaN(noon)) return setError('請選日期');
    if (date > today) return setError('這個日期還沒到，請選今天或以前');
    if (!await sure(amount, f.kind === 'in' ? 300000 : 50000)) return; // 薪水超過 5 萬很正常，不用每次都問
    const sameDay = editing && dateInput(editing.createdAt) === date;
    const data = {
      name: f.name.trim(), amount, cat, createdAt: sameDay ? editing.createdAt : date === today ? Date.now() : noon,
      ...(f.kind === 'in' && { kind: 'in' }), ...(editing?.fixed && { fixed: editing.fixed }), ...((editing?.inv || f.invoice) && { inv: editing?.inv || f.invoice.number }),
    };
    if (await run.once(() => (editing ? swap(box, 'spends', editing.id, data) : put(box, 'spends', data)), editing ? '改好了' : '記好了')) {
      setF(clear(f, { ...BLANK, kind: f.kind, date: f.invoice ? '' : f.date })); // 補記好幾天前的帳時，不用每筆重選日期
      setEditing((old) => (old === editing ? null : old));
      setBack(monthKey(now) - monthKey(data.createdAt));
    }
  };
  const scanned = (invoice) => {
    setScanning(false);
    if (entries.some((e) => e.inv === invoice.number)) return setError(`發票 ${invoice.number} 已經記過了`);
    if (!invoice.amount) return setError('這張發票的金額是 0 元，不用記帳');
    const { name, amount, cat: c } = invoiceEntry(invoice);
    set({ kind: 'out', name, amount: String(amount), cat: c, date: invoice.date, quick: false, invoice });
  };
  const edit = (e) => {
    setEditing(e);
    setF({ kind: e.kind || 'out', name: e.name, amount: String(e.amount), cat: e.kind === 'in' && !IN_CATS.some(([c]) => c === e.cat) ? 'income' : e.cat || 'other', date: dateInput(e.createdAt), invoice: null });
    setError('');
    top.current?.scrollIntoView({ block: 'start' });
  };
  const stop = () => { setEditing(null); setF(BLANK); setError(''); };
  const setLimit = async () => {
    const text = await ask({ title: '每月上限', text: '這個月最多想花多少元？填 0 就是不設上限。', label: '上限（元）', input: String(limit || ''), max: 9, yes: '儲存' });
    if (!text) return;
    if (!/^\d{1,8}$/.test(tidy(text))) return setError('上限請輸入整數');
    run.once(() => swap(box, 'notes', limits.map((n) => n.id), { kind: 'limit', name: '每月上限', amount: +tidy(text) }), +tidy(text) ? '上限設好了' : '已取消上限');
  };
  const row = (e, withDay) => (
    <li key={e.id} className="entry"><span className="cat" data-in={e.kind === 'in' || undefined}><Icon name={catIcon(e)} /></span><span className="grow">{e.name}<small>{withDay && `${dateInput(e.createdAt).replaceAll('-', '/')}，`}{e.kind === 'in' ? inName(e.cat) : catName(e.cat)}{e.inv && '，有發票'}</small></span>
      <b className={`num ${e.kind === 'in' ? 'fine' : ''}`}>{e.kind === 'in' && '+'}{money(e.amount)}</b>
      {!readOnly && <span className="acts"><button className="tool" aria-label={`修改 ${e.name}`} onClick={() => edit(e)}><Icon name="edit" /></button>
        <button className="tool" aria-label={`刪除 ${e.name}`} onClick={async () => { if (await askDelete(e.name)) { await run(() => drop(box, 'spends', e.id), '已刪除'); if (editing?.id === e.id) stop(); } }}><Icon name="trash" /></button></span>}</li>
  );

  return (
    <>
      {!readOnly && <Slip id={id} title="記帳" note={`本月 ${money(monthReport(entries, monthKey(now), now).spent)} 元`}>
        <form className="stack" ref={top} onSubmit={save} noValidate>
          {editing && <p className="hint">正在修改「{editing.name}」</p>}
          <Choice label="種類" options={[['out', '支出'], ['in', '收入']]} value={f.kind} onPick={(kind) => set({ kind, cat: '', invoice: null })} />
          {!editing && f.kind === 'out' && (f.invoice ? <Receipt invoice={f.invoice} onClear={() => set(BLANK)} /> : <button type="button" className="btn scan-btn" onClick={() => { setError(''); setScanning(true); }}><Icon name="scan" />掃發票</button>)}
          {!editing && f.kind === 'out' && often.length > 0 && <div className="chips" role="group" aria-label="常記的">{often.map((x) => <button key={x.name} type="button" onClick={() => set({ name: x.name, amount: String(x.amount), cat: x.cat, quick: true })}>{x.name} {money(x.amount)}</button>)}</div>}
          <div className="dish-line money-line">
            <label>項目<input value={f.name} maxLength={40} placeholder={f.kind === 'in' ? '例如：薪水' : '例如：早餐'} onChange={(e) => set({ name: e.target.value, ...(f.quick && { cat: '', quick: false }) })} /></label>
            <label>金額<input value={f.amount} inputMode="numeric" placeholder="0" onChange={(e) => set({ amount: tidy(e.target.value) })} /></label>
          </div>
          <div className="chips cats" role="group" aria-label="分類">{cats.map(([c, name]) => <button key={c} type="button" aria-pressed={!!(f.cat || f.name.trim()) && cat === c} onClick={() => set({ cat: c })}><Icon name={c} />{name}</button>)}</div>
          <label className="inline">日期<input type="date" max={today} value={f.date || today} onChange={(e) => set({ date: e.target.value })} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row"><button className="btn primary grow" disabled={run.busy}>{editing ? '存好修改' : '記下來'}</button>
            {editing && <button type="button" className="btn" onClick={stop}>取消</button>}</div>
        </form>
        {scanning && <Scan onFound={scanned} onClose={() => setScanning(false)} />}
      </Slip>}

      {entries.length > 0 && <Slip title="找紀錄">
        <div className="dish-line find"><label>關鍵字或金額<input type="search" value={find.text} maxLength={40} placeholder="例如：晚餐" onChange={(e) => setFind({ ...find, text: e.target.value })} /></label>
          <label>分類<select value={find.cat} onChange={(e) => setFind({ ...find, cat: e.target.value })}><option value="">全部</option><option value="in">收入</option>{CATS.map(([c, name]) => <option key={c} value={c}>{name}</option>)}</select></label></div>
        {finding && <>
          <p className="muted found" role="status"><span>{found.length ? <>找到 {found.length} 筆{found.some(isSpend) && `，支出共 ${money(found.filter(isSpend).reduce((t, e) => t + e.amount, 0))} 元`}{found.some((e) => e.kind === 'in') && `，收入共 ${money(found.filter((e) => e.kind === 'in').reduce((t, e) => t + e.amount, 0))} 元`}</> : '沒有符合的紀錄，換個字試試。'}</span><button className="link end-link" onClick={() => setFind({ text: '', cat: '' })}>清除</button></p>
          <ul className="lines">{found.slice(0, 100).map((e) => row(e, true))}</ul>
          {found.length > 100 && <p className="muted">只列出最近 100 筆。</p>}
        </>}
      </Slip>}

      {!finding && <section className="slip book-page">
        <header className="month-nav">
          <button className="round-btn" aria-label="上個月" onClick={() => setBack(back + 1)}><Icon name="back" /></button>
          <h2>{year === monthParts(monthKey(now)).year ? '' : `${year} 年 `}{month} 月</h2>
          <button className="round-btn" aria-label="下個月" disabled={back === 0} onClick={() => setBack(back - 1)}><Icon name="next" /></button>
        </header>
        <dl className="figures">
          <div><dt>支出</dt><dd className="num yuan">{money(r.spent)}</dd></div>
          {r.earned > 0 && <><div><dt>收入</dt><dd className="num fine yuan">{money(r.earned)}</dd></div><div><dt>結餘</dt><dd className={`num yuan ${r.earned < r.spent ? 'late' : ''}`}>{money(r.earned - r.spent)}</dd></div></>}
        </dl>
        {back === 0 && !shared && (limit > 0
          ? <div className="limit"><Meter value={r.spent} max={limit} label={`上限 ${money(limit)} 元，已花 ${money(r.spent)} 元`} />
            <p>{r.left < 0 ? <b className="late">超過上限 {money(-r.left)} 元</b> : <><b>還能花 {money(r.left)} 元</b>，平均每天 {money(r.perDay)} 元</>}<button className="link" onClick={setLimit}>改上限</button></p></div>
          : <button className="link" onClick={setLimit}>設定每月上限</button>)}
        {r.last > 0 && r.spent > 0 && <p className="muted">比上個月{back === 0 ? '同一天' : ''}{r.spent === r.last ? '一樣多' : `${r.spent > r.last ? '多' : '少'}花 ${money(Math.abs(r.spent - r.last))} 元`}。</p>}
        {!r.days.length && <Say icon="spend">{back ? '這個月沒有紀錄。' : '這個月還沒有紀錄。'}</Say>}
        {r.days.map((d) => (
          <div key={d.day}>
            <h3 className="sub day"><span>{dayText(d.at)}</span>{d.total > 0 && <b className="num">{money(d.total)}</b>}</h3>
            <ul className="lines">{d.items.map((e) => row(e))}</ul>
          </div>
        ))}
      </section>}
      {entries.length > 0 && <button className="btn" onClick={() => exportLedger(entries)}>匯出全部紀錄（Excel 可開）</button>}
    </>
  );
}

/** 每月固定要付的錢；按下去就記進帳裡，同一個月只會記一次。 */
export function Fixed({ box, entries, notes }) {
  const run = useAction();
  const now = useNow();
  const [f, setF] = useState({ name: '', amount: '', day: '1' });
  const [error, setError] = useState('');
  const list = notes.filter((n) => n.kind === 'fixed').map((fix) => ({ fix, s: fixedState(fix, entries, now) })).sort((a, b) => a.s.paid - b.s.paid || a.fix.day - b.fix.day);
  const add = async (e) => {
    e.preventDefault();
    if (!f.name.trim()) return setError('請輸入項目');
    const wrong = wrongAmount(f.amount);
    if (wrong) return setError(wrong);
    setError('');
    if (!await sure(+f.amount)) return;
    if (await run.once(() => put(box, 'notes', { kind: 'fixed', name: f.name.trim(), amount: +f.amount, day: +f.day, cat: guessCat(f.name) }), '加好了')) setF(clear(f, { name: '', amount: '', day: '1' }));
  };
  const pay = ({ fix, s }) => run.once(async () => {
    const id = `fx-${fix.id}-${monthKey(now)}`;
    await put(box, 'spends', { name: fix.name, amount: fix.amount, cat: fix.cat, fixed: fix.id, createdAt: s.at }, id);
  }, '已記進帳裡');
  const total = list.reduce((t, x) => t + x.fix.amount, 0);
  return (
    <>
    <Slip id="fixed" title="固定支出" note={total ? `每月 ${money(total)} 元` : ''}>
      {!list.length && <Say icon="fixed">還沒有項目。像房租、手機費、影音訂閱，加進來就不會忘記。</Say>}
      <ul className="lines">{list.map((x) => (
        <li key={x.fix.id}><span className="grow"><b>{x.fix.name}</b><small>每月 {x.fix.day} 號，<span className={!x.s.paid && x.s.left <= 0 ? 'late' : ''}>{x.s.paid ? '這個月付了' : x.s.left < 0 ? `過了 ${-x.s.left} 天` : x.s.left === 0 ? '今天要付' : `還有 ${x.s.left} 天`}</span></small></span>{x.s.paid && <Stamp />}<b className="num yuan">{money(x.fix.amount)}</b>
          <span className="acts">{!x.s.paid && <button className="pill" disabled={run.busy} onClick={() => pay(x)}>這個月付了</button>}
            <button className="tool" aria-label={`刪除 ${x.fix.name}`} onClick={async () => { if (await askDelete(x.fix.name, '以後不會再提醒，已經記進帳裡的不受影響。')) run(() => drop(box, 'notes', x.fix.id), '已刪除'); }}><Icon name="trash" /></button></span></li>
      ))}</ul>
    </Slip>
    <Slip title="加一項固定支出">
      <form className="stack" onSubmit={add} noValidate>
        <div className="dish-line">
          <label>項目<input value={f.name} maxLength={40} placeholder="例如：手機費" onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label>金額<input value={f.amount} inputMode="numeric" onChange={(e) => setF({ ...f, amount: tidy(e.target.value) })} /></label>
        </div>
        <label>每月幾號付<select value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })}>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1} 號</option>)}</select></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary" disabled={run.busy}>加入</button>
      </form>
    </Slip>
    </>
  );
}

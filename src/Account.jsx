// 登入、試用和帳號。
import { useState } from 'react';
import { ask } from './ask.jsx';
import { bindEmail, errorText, googleLogin, login, logout, register, resetPassword, startAnonymous } from './auth.js';
import { file } from './site.js';
import { Check, Slip, useAction } from './ui.jsx';

function EmailForm({ button, note, fresh, needEmailOnly, onSubmit, children }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return setError('請輸入 Email');
    if (!needEmailOnly && password.length < 6) return setError('密碼至少要 6 個字');
    setError('');
    setBusy(true);
    try {
      await onSubmit(email.trim(), password);
    } catch (err) {
      console.error(err);
      setError(errorText(err));
    }
    setBusy(false);
  };
  return (
    <form className="stack" onSubmit={submit} noValidate>
      {note && <p>{note}</p>}
      <label>Email<input type="email" value={email} autoComplete="email" onChange={(e) => setEmail(e.target.value)} /></label>
      {!needEmailOnly && <><label>密碼{fresh && '（至少 6 個字）'}<input type={show ? 'text' : 'password'} value={password} autoComplete={fresh ? 'new-password' : 'current-password'} onChange={(e) => setPassword(e.target.value)} /></label>
        <Check checked={show} onChange={setShow}>顯示密碼</Check></>}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary" disabled={busy}>{busy ? '處理中…' : button}</button>
      {children}
    </form>
  );
}

const G = () => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285f4" d="M22.500 12.200q0-1-.2-2H12v4h5.900a5 5 0 0 1-2.200 3.300v2.700h3.500q3.300-3 3.300-8z" /><path fill="#34a853" d="M12 23q4.500 0 7.200-2.800l-3.500-2.700q-1.500 1-3.700 1-4.300-.2-6.200-4.400H2.200v2.800Q5.200 22.800 12 23z" /><path fill="#fbbc05" d="M5.800 14.100a6.600 6.600 0 0 1 0-4.200V7.100H2.200a11 11 0 0 0 0 9.800z" /><path fill="#ea4335" d="M12 5.400q2.400 0 4.200 1.600l3.100-3.100Q16.500 1 12 1 5.200 1.200 2.200 7.100l3.600 2.800Q7.700 5.500 12 5.400z" /></svg>;
/** 用 Google 登入。那個帳號之前就有資料時，先問要不要換過去，不會自己蓋掉。 */
function GoogleButton({ label = '用 Google 登入' }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = async () => {
    setError('');
    setBusy(true);
    try {
      const swap = await googleLogin();
      if (swap && await ask({ title: '這個 Google 帳號已經有資料了', text: '可以換成那個帳號登入。這台裝置上現在的資料不會合併過去。', yes: '換過去', no: '先不要' })) await swap();
    } catch (err) {
      console.error(err);
      setError(errorText(err));
    }
    setBusy(false);
  };
  return <><button type="button" className="btn google wide" disabled={busy} onClick={go}><G />{busy ? '等 Google 回應…' : label}</button>{error && <p className="error" role="alert">{error}</p>}</>;
}

/** 還沒登入時看到的第一頁。invited：從別人分享的連結進來。 */
export function Entrance({ invited }) {
  const run = useAction();
  const [mode, setMode] = useState('login');
  return (
    <main className="entrance">
      <header className="hero">
        <img className="logo" src={file('icon-512.png')} alt="" width="96" height="96" />
        <h1>{invited ? '有人分享資產給你' : '個人資產'}</h1>
        <p>{invited ? '用對方加進名單的那個 Google 帳號登入，就看得到。' : '記帳、股票、外幣和分期放在一起，隨時看到自己的淨資產。'}</p>
      </header>
      <section className="slip"><GoogleButton /><p className="muted center">資料存在雲端，換手機登入都還在。</p></section>
      {mode === 'reset' ? (
        <Slip title="重設密碼">
          <EmailForm button="寄送重設信" needEmailOnly onSubmit={async (email) => { await resetPassword(email); await run(async () => {}, '如果這個 Email 申請過，重設信會寄到信箱'); setMode('login'); }}>
            <button type="button" className="link center" onClick={() => setMode('login')}>回到登入</button>
          </EmailForm>
        </Slip>
      ) : (
        <details className="slip fold"><summary>改用 Email 和密碼</summary>
          <div className="stack">
            <div className="modes" role="group" aria-label="登入或申請">
              <button type="button" aria-pressed={mode === 'login'} onClick={() => setMode('login')}>我有帳號</button>
              <button type="button" aria-pressed={mode === 'new'} onClick={() => setMode('new')}>申請新帳號</button>
            </div>
            {mode === 'login'
              ? <EmailForm key="login" button="登入" onSubmit={login}><button type="button" className="link center" onClick={() => setMode('reset')}>忘記密碼</button></EmailForm>
              : <EmailForm key="new" fresh button="申請並登入" onSubmit={register} />}
          </div>
        </details>
      )}
      {!invited && <button className="link center" disabled={run.busy} onClick={() => run.once(startAnonymous)}>先不登入，直接試用</button>}
    </main>
  );
}

/** 帳號：別人用 Gmail 把你加進共用名單時，要用 Google 登入才看得到。 */
export function Account({ user }) {
  const run = useAction();
  const out = async () => { if (await ask({ title: '要登出嗎？', text: `之後用 ${user.email} 登入，資料都還在。`, yes: '登出' })) { location.hash = '#/'; run(logout); } };
  return (
    <main className="page">
      <nav className="back"><a href="#/">回總覽</a></nav>
      <Slip title="我的帳號">
        {user.email ? <p>目前登入：{user.email}{user.google && <small>用 Google 登入</small>}</p>
          : <p>你正在試用，資料只存在這台裝置。登入後，換手機也找得回來，現在記的都會留著。</p>}
        {!user.google && <GoogleButton label={user.email ? '綁定 Google 帳號' : '用 Google 登入'} />}
        {!user.google && user.email && <p className="muted">別人用你的 Gmail 分享資產給你時，用 Google 登入才看得到。</p>}
        {!user.email && <details className="fold"><summary>不用 Google，改用 Email 和密碼</summary><EmailForm fresh button="申請帳號" onSubmit={async (email, password) => { await bindEmail(email, password); await run(async () => {}, '帳號申請好了'); }} /></details>}
        {user.email && <button className="btn" onClick={out}>登出</button>}
      </Slip>
    </main>
  );
}

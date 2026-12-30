import { Component, useCallback, useEffect, useRef, useState } from 'react';
import { Account, Entrance } from './Account.jsx';
import { Asker } from './ask.jsx';
import { watchUser } from './auth.js';
import { Icon } from './icons.jsx';
import { file } from './site.js';
import { Loading, Toast } from './ui.jsx';
import Wealth from './Wealth.jsx';

// 網址：#/{分頁}、#/b/{別人的編號}/{分頁}、#/me。#/w/{分頁} 是以前放在《開桌》時的寫法，也認得。
const readRoute = () => {
  const [, page = '', a = '', b = ''] = location.hash.split('/').map((text) => text.match(/^[\w-]*/)[0]);
  return page === 'b' && a ? { owner: a, tab: b } : page === 'w' ? { tab: a } : { me: page === 'me', tab: page };
};

/** 萬一畫面出錯，給一個回得去的按鈕，不要整頁空白。 */
class Safe extends Component {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(error) { console.error(error); }
  render() {
    if (!this.state.broken) return this.props.children;
    return <main className="page"><section className="slip"><h2>這個畫面出了點問題</h2><p>已經存好的資料都還在，回總覽再試一次就好。</p><button className="btn primary" onClick={() => { location.hash = '#/'; location.reload(); }}>回總覽</button></section></main>;
  }
}

function Offline() {
  const [off, setOff] = useState(!navigator.onLine);
  useEffect(() => {
    const check = () => setOff(!navigator.onLine);
    addEventListener('online', check);
    addEventListener('offline', check);
    return () => { removeEventListener('online', check); removeEventListener('offline', check); };
  }, []);
  return off && <p className="offline" role="status">目前沒有網路。先不要關掉網頁，連上後會再送出。</p>;
}

export default function App() {
  const [user, setUser] = useState();
  const [route, setRoute] = useState(readRoute);
  const [message, setMessage] = useState('');
  const timer = useRef();
  const toast = useCallback((text) => {
    clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(''), Math.min(4500, 1700 + text.length * 90));
  }, []);
  useEffect(() => watchUser(setUser), []);
  useEffect(() => {
    const onHash = () => { setRoute(readRoute()); scrollTo(0, 0); };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  return (
    <Toast.Provider value={toast}>
      <Offline />
      <Safe>
        {user === undefined ? <Loading /> : !user ? <Entrance invited={!!route.owner} /> : (
          <>
            <header className="top"><a href="#/"><img src={file('icon-192.png')} alt="" width="36" height="36" /><b>個人資產</b></a>
              <a className="who-am-i" href="#/me" aria-current={route.me ? 'page' : undefined}><Icon name="user" /><span>{user.email || '試用中'}</span></a></header>
            {route.me ? <Account user={user} /> : <Wealth key={`${user.uid}/${route.owner || ''}`} user={user} uid={user.uid} owner={route.owner} tab={route.tab} />}
          </>
        )}
      </Safe>
      <Asker />
      <div className="toast" role="status" data-show={!!message}>{message}</div>
    </Toast.Provider>
  );
}

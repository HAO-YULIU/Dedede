// 需要先執行 npm run emulators。只連本機模擬器，不會碰到正式資料。
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase/app';
import { collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, query, setDoc, setLogLevel, where } from 'firebase/firestore';

setLogLevel('silent');
const run = Date.now().toString(36);
const apps = [];
const as = (name, token) => {
  const app = initializeApp({ projectId: 'momey-84c2d', apiKey: 'x' }, name);
  apps.push(app);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080, name === 'nobody' ? undefined : { mockUserToken: { sub: name + run, ...token } });
  return { uid: name + run, at: (...p) => doc(db, p.join('/')), list: (...p) => collection(db, p.join('/')) };
};
const [host, friend, stranger] = ['host', 'friend', 'stranger'].map((name) => as(name));
const nobody = as('nobody');
const allow = (p) => p;
const deny = (p) => assert.rejects(p, { code: 'permission-denied' });
after(() => Promise.all(apps.map(deleteApp)));

test('個人空間只有本人能讀寫', async () => {
  const mine = ['users', host.uid, 'spends', 'a'];
  await allow(setDoc(host.at(...mine), { name: '早餐', amount: 65, createdAt: 1 }));
  await deny(getDoc(friend.at(...mine)));
  await deny(setDoc(friend.at(...mine), { name: 'x', amount: 1, createdAt: 1 }));
  await deny(setDoc(host.at('users', host.uid, 'spends', 'b'), { name: '早餐', amount: 0, createdAt: 1 }));
});

const mail = (name) => `${name}${run}@gmail.com`.toLowerCase(); // 名單裡都存小寫
/** 用 Google 登入的人；verified 是 false 時，代表 Email 沒有驗證過。 */
const google = (name, verified = true) => as(name, { email: `${name}${run}@Gmail.com`, email_verified: verified });

test('資產共用：可讀只能看，可寫能改，名單外和沒驗證的都看不到', async () => {
  const me = google('bookMe');
  const [reader, writer, other] = ['bookRead', 'bookWrite', 'bookOther'].map((n) => google(n));
  const fake = as('bookFake', { email: mail('bookRead'), email_verified: false }); // 冒用別人的信箱申請，但沒驗證
  const spend = { name: '晚餐', amount: 560, cat: 'food', createdAt: 1 };
  const lot = { kind: 'lot', market: 'TW', symbol: '2330', name: '台積電', shares: 10, price: 2150, date: '2026-11-26', createdAt: 1 };
  const at = (u, kind, id) => u.at('users', me.uid, kind, id);
  await allow(setDoc(at(me, 'spends', 'a'), spend));
  await allow(setDoc(at(me, 'assets', 'l'), lot));
  await deny(getDoc(at(reader, 'spends', 'a'))); // 還沒分享
  const book = { name: '我', emails: [mail('bookRead'), mail('bookWrite')], writers: [mail('bookWrite')], updatedAt: 1 };
  await deny(setDoc(reader.at('books', me.uid), book)); // 不能自己把自己加進去
  await deny(setDoc(me.at('books', me.uid), { ...book, emails: [mail('bookRead')] })); // 可寫的人一定要在名單裡
  await allow(setDoc(me.at('books', me.uid), book));
  for (const u of [reader, writer]) {
    await allow(getDocs(u.list('users', me.uid, 'spends')));
    await allow(getDocs(u.list('users', me.uid, 'assets')));
    await allow(getDocs(query(u.list('books'), where('emails', 'array-contains', mail(u.uid.replace(run, ''))))));
    await deny(getDoc(u.at('users', me.uid)));
    await deny(getDocs(u.list('users', me.uid, 'wishes'))); // 每月上限和固定支出不分享
    await deny(setDoc(u.at('books', me.uid), { ...book, writers: book.emails })); // 不能自己升級權限
  }
  await deny(setDoc(at(reader, 'spends', 'b'), spend));
  await deny(deleteDoc(at(reader, 'spends', 'a')));
  await deny(setDoc(at(reader, 'assets', 'l'), { ...lot, shares: 1 }));
  await allow(setDoc(at(writer, 'spends', 'b'), spend));
  await allow(setDoc(at(writer, 'assets', 'm'), { ...lot, symbol: '0050' }));
  await allow(deleteDoc(at(writer, 'spends', 'b')));
  for (const u of [other, fake, stranger, nobody]) {
    await deny(getDocs(u.list('users', me.uid, 'spends')));
    await deny(getDocs(u.list('users', me.uid, 'assets')));
    await deny(getDoc(u.at('books', me.uid)));
  }
  await allow(setDoc(me.at('books', me.uid), { ...book, emails: [mail('bookRead')], writers: [] })); // 移除可寫的人
  await deny(getDocs(writer.list('users', me.uid, 'spends')));
});

test('資產的內容不對就存不進去', async () => {
  const put = (data, id = 'x') => setDoc(host.at('users', host.uid, 'assets', id), { createdAt: 1, ...data });
  await allow(put({ kind: 'lot', market: 'US', symbol: 'MU', name: 'Micron', shares: 70, price: 770, date: '2026-07-29', fx: 32.1 }));
  await allow(put({ kind: 'fx', currency: 'USD', amount: 185000 }, 'f'));
  await allow(put({ kind: 'loan', name: '手機', principal: 36000, months: 12, apr: 0, fee: 0, start: '2026-12-01' }, 'n'));
  await allow(put({ kind: 'open', amount: -500 }, 'open'));
  await allow(put({ kind: 'open', amount: 500 }, 'open')); // 起始現金可以改
  for (const bad of [{ kind: 'lot', market: 'US', symbol: '<b>', name: 'x', shares: 1, price: 1, date: '2026-07-29' }, { kind: 'lot', market: 'TW', symbol: '2330', name: 'x', shares: 0, price: 1, date: '2026-07-29' },
    { kind: 'fx', currency: 'USD', amount: 1.5 }, { kind: 'loan', name: 'x', principal: 100, months: 0, apr: 0, fee: 0, start: '2026-12-01' }, { kind: 'gold', amount: 1 }]) await deny(put(bad, 'bad'));
});

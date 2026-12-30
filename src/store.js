// 讀寫雲端資料。記帳在 users/{uid}/spends，股票、外幣、分期在 users/{uid}/assets，
// 每月上限和固定支出在 users/{uid}/wishes，共用名單在 books/{uid}。
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, setDoc, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase.js';

const at = (...path) => doc(db, path.join('/'));
const withId = (snap) => ({ id: snap.id, ...snap.data() });
// 網路不穩時，資料庫會先回「這台裝置沒有存過」，那不等於真的沒有；等伺服器確認空的才算。
const LIVE = { includeMetadataChanges: true };
const unsure = (snap) => snap.metadata.fromCache && (snap.docs ? snap.empty : !snap.exists());

/** 讀資料不該出錯；出錯就過一下再試，三次都不行才放棄，免得把「讀不到」當成「沒有」。 */
function listen(start, giveUp) {
  let stop = () => {};
  let timer;
  let left = 3;
  const go = () => {
    stop = start((error) => {
      console.warn('讀取失敗', error.code);
      if (left-- > 0) timer = setTimeout(go, 1000);
      else giveUp();
    }, () => { left = 3; });
  };
  go();
  return () => { clearTimeout(timer); stop(); };
}
export const newId = () => doc(collection(db, 'books')).id;

/** undefined = 載入中，null = 不存在或沒有權限 */
export function useDocument(path) {
  const [state, setState] = useState({});
  useEffect(() => (path ? onSnapshot(
    doc(db, path), LIVE,
    (snap) => { if (!unsure(snap)) setState({ path, value: snap.exists() ? withId(snap) : null }); },
    () => setState({ path, value: null }),
  ) : undefined), [path]);
  return path && state.path === path ? state.value : undefined;
}

/** 依時間由舊到新；undefined = 載入中，null = 讀取失敗。path 空白就不讀。 */
export function useList(path) {
  const [state, setState] = useState({});
  useEffect(() => (path ? listen((fail, ok) => onSnapshot(
    collection(db, path), LIVE,
    (snap) => { ok(); if (!unsure(snap)) setState({ path, value: snap.docs.map(withId).sort((a, b) => a.createdAt - b.createdAt) }); },
    fail,
  ), () => setState({ path, value: null })) : undefined), [path]);
  return path && state.path === path ? state.value : undefined;
}

/* ---------- 新增、修改、刪除 ---------- */
// 記帳的修改是「刪舊的、加新的」一次送出，所以兩個人同時改也不會互相蓋掉。

export const boxOf = (uid) => ({ spends: `users/${uid}/spends`, notes: `users/${uid}/wishes`, assets: `users/${uid}/assets` });
const fresh = (data) => ({ createdAt: Date.now(), ...data });
/** kind 是 spends、notes 或 assets。給固定的 id 時，同一件事不會存兩次。 */
export async function put(box, kind, data, id = newId()) {
  await setDoc(at(box[kind], id), fresh(data));
  return id;
}
export async function swap(box, kind, oldIds, data, id = newId()) {
  const batch = writeBatch(db);
  [oldIds].flat().forEach((old) => batch.delete(at(box[kind], old)));
  batch.set(at(box[kind], id), fresh(data));
  await batch.commit();
  return id;
}
export async function drop(box, kind, ids) {
  const batch = writeBatch(db);
  [ids].flat().forEach((id) => batch.delete(at(box[kind], id)));
  await batch.commit();
}

/* ---------- 共用名單 ---------- */

/** 別人分享給我看的資料。只有驗證過的 Email（例如 Google 登入）才查得到。 */
export function useSharedBooks(user) {
  const mail = user.verified && user.email ? user.email.toLowerCase() : '';
  const [state, setState] = useState({ mail: '', list: [] });
  useEffect(() => (mail ? listen((fail, ok) => onSnapshot(query(collection(db, 'books'), where('emails', 'array-contains', mail)), LIVE,
    (snap) => { ok(); if (!unsure(snap)) setState({ mail, list: snap.docs.map(withId) }); }, fail), () => setState({ mail, list: [] })) : undefined), [mail]);
  return state.mail === mail ? state.list.filter((b) => b.id !== user.uid) : [];
}
export const saveBook = (uid, { name, emails, writers }) => setDoc(at('books', uid), { name, emails, writers, updatedAt: Date.now() });

// 掃電子發票：開相機掃，或選一張照片。畫面只在這台裝置上處理，不會上傳。
import { useEffect, useRef, useState } from 'react';
import { Icon } from './icons.jsx';
import { readPhoto, watchVideo } from './qr.js';
import { money } from './ui.jsx';

export default function Scan({ onFound, onClose }) {
  const box = useRef();
  const video = useRef();
  const [note, setNote] = useState('對準發票左邊的 QR Code');
  const [camera, setCamera] = useState('wait');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    let stream; let stop = () => {};
    box.current.showModal();
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera');
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } });
      if (!live) return stream.getTracks().forEach((t) => t.stop());
      video.current.srcObject = stream;
      await video.current.play();
      setCamera('on');
      stop = watchVideo(video.current, { onFound, onRight: () => setNote('這是右邊的，請往左移一點') });
    };
    start().catch((error) => { console.warn('相機打不開', error.name); if (live) { setCamera('off'); setNote('相機沒有打開。可以選一張發票的照片，或到瀏覽器設定允許使用相機。'); } });
    return () => { live = false; stop(); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  const photo = async (e) => {
    const [file] = e.target.files;
    e.target.value = '';
    if (!file) return;
    setBusy(true); setNote('正在找 QR Code…');
    const found = await readPhoto(file).catch(() => null);
    setBusy(false);
    if (found?.number) return onFound(found);
    setNote(found?.right ? '只看到右邊的 QR Code，請拍到左邊那一個' : '這張照片裡找不到發票的 QR Code，請靠近一點、拍清楚再試');
  };
  return (
    <dialog className="scan" ref={box} onClose={onClose} aria-label="掃發票">
      <div className="finder" data-camera={camera}><video ref={video} muted playsInline aria-hidden="true" /><i aria-hidden="true" /></div>
      <p role="status">{note}</p>
      <div className="row"><label className="btn">{busy ? '正在找…' : '選照片'}<input type="file" accept="image/*" disabled={busy} onChange={photo} /></label><button className="btn" onClick={() => box.current.close()}>取消</button></div>
    </dialog>
  );
}

/** 掃到的發票：長得像發票，讓人核對。 */
export const Receipt = ({ invoice, onClear }) => (
  <section className="receipt" aria-label="掃到的發票">
    <header><b>電子發票</b><strong className="num">{invoice.number.slice(0, 2)}-{invoice.number.slice(2)}</strong><span className="num">{invoice.date.replaceAll('-', '/')}</span></header>
    {invoice.items.length > 0 && <ul>{invoice.items.slice(0, 8).map((x, i) => <li key={i}><span className="grow">{x.name}</span><span className="num">{x.count > 1 && `${x.count} × `}{money(x.price)}</span></li>)}</ul>}
    {invoice.count > Math.min(8, invoice.items.length) && <small>共 {invoice.count} 項，其他的寫在右邊的 QR Code。</small>}
    <p><span>總計</span><b className="num yuan">{money(invoice.amount)}</b></p>
    <button type="button" className="tool" aria-label="不用這張發票" onClick={onClear}><Icon name="close" /></button>
  </section>
);

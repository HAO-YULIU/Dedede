// 從相機畫面或照片裡找發票的 QR Code。發票上左右各有一個，靠得很近，整張一起找常常會認錯，
// 所以：手機瀏覽器有內建的條碼功能就先用它找位置，沒有的話就用大小不同的框一格一格找。
import { parseInvoice } from './invoice.js';

let engine;
const load = () => { engine ||= import('jsqr').then((m) => (typeof m.default === 'function' ? m.default : m.default.default)); return engine; };
let detector;
const native = () => {
  detector ||= (async () => { try { return 'BarcodeDetector' in globalThis && (await BarcodeDetector.getSupportedFormats()).includes('qr_code') ? new BarcodeDetector({ formats: ['qr_code'] }) : null; } catch { return null; } })();
  return detector;
};
const sheet = () => document.createElement('canvas');

/** 只看畫面的一塊。box 用像素；回傳 { found, edge }，edge 是這個 QR Code 左邊的位置。 */
function readBox(jsQR, source, [x, y, w, h], size, paper) {
  const scale = Math.min(2, size / Math.max(w, h));
  paper.width = Math.max(1, Math.round(w * scale)); paper.height = Math.max(1, Math.round(h * scale));
  const pen = paper.getContext('2d', { willReadFrequently: true });
  pen.drawImage(source, x, y, w, h, 0, 0, paper.width, paper.height);
  const image = pen.getImageData(0, 0, paper.width, paper.height);
  const code = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' });
  return code ? { found: parseInvoice(code.binaryData), edge: x + Math.min(code.location.topLeftCorner.x, code.location.bottomLeftCorner.x) / scale } : {};
}
async function byNative(jsQR, source, paper) {
  const eye = await native();
  const codes = eye ? await eye.detect(source).catch(() => []) : [];
  let right = null;
  for (const { boundingBox: b, rawValue } of codes) {
    const gap = b.width * 0.06; // 四周留一點白邊，但不要碰到旁邊那個
    const found = readBox(jsQR, source, [Math.max(0, b.x - gap), Math.max(0, b.y - gap), b.width + gap * 2, b.height + gap * 2], 700, paper).found || parseInvoice(new TextEncoder().encode(rawValue));
    if (found?.number) return found;
    right ||= found;
  }
  return right;
}

/** 照片：框的大小從整張到四分之一，由左到右、由上到下找。先看到右邊的，就只找它左邊那一塊。 */
export async function readPhoto(file) {
  const jsQR = await load();
  const image = await createImageBitmap(file);
  const { width: W, height: H } = image;
  const paper = sheet();
  let right = await byNative(jsQR, image, paper);
  if (right?.number) return right;
  const boxes = [[0, 0, W, H]];
  for (const share of [0.6, 0.45, 0.34, 0.25]) {
    const side = Math.min(W * share, H);
    const step = side / 3;
    for (let y = Math.max(0, H - side); y >= 0; y = y > 0 && y - step * 1.5 < 0 ? 0 : y - step * 1.5) for (let x = 0; x + side <= W + step / 2; x += step) boxes.push([x, y, Math.min(side, W - x), Math.min(side, H - y)]);
  }
  const until = performance.now() + 9000;
  for (let i = 0; i < boxes.length && performance.now() < until; i += 1) {
    const { found, edge } = readBox(jsQR, image, boxes[i], i ? 640 : 1400, paper);
    if (found?.number) return found;
    if (found?.right && !right) { right = found; boxes.splice(i + 1, 0, ...[1, 0.8, 0.6, 0.45].map((k) => [Math.max(0, edge * (1 - k)), 0, Math.min(edge, edge * k) - 2, H]).filter((b) => b[2] > 30)); }
    if (i % 6 === 5) await new Promise((r) => { setTimeout(r); }); // 讓畫面有空更新
  }
  return right;
}

/** 開著相機一直找，找到就停。回傳 stop；onRight 是只看到右邊那個 QR Code。 */
export function watchVideo(video, { onFound, onRight }) {
  let live = true;
  let turn = 0;
  const paper = sheet();
  const step = async () => {
    if (!live) return;
    const [W, H] = [video.videoWidth, video.videoHeight];
    if (video.readyState >= 2 && W > 50) {
      try {
        const jsQR = await load();
        // 畫面上的框在正中間；輪流用大小不同、稍微偏左的框找
        const side = Math.min(W, H) * [0.62, 0.8, 0.5, 1][turn % 4];
        const shift = [0, -0.18, 0.1][Math.floor(turn / 4) % 3] * W;
        const x = Math.max(0, Math.min(W - side, (W - side) / 2 + shift));
        const found = await byNative(jsQR, video, paper) || readBox(jsQR, video, [x, (H - side) / 2, side, side], 640, paper).found;
        turn += 1;
        if (!live) return;
        if (found?.number) { live = false; onFound(found); return; }
        if (found?.right) onRight();
      } catch (error) { console.warn('這一格讀不到', error.message); }
    }
    setTimeout(step, 80);
  };
  step();
  return () => { live = false; };
}

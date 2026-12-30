# 個人資產：個人金融與資產管理系統

記帳、股票、外幣和分期放在一起，隨時看到自己的淨資產。

- 網址：https://hao-yuliu.github.io/Dedede/
- 規格書：[PRD.md](PRD.md)

## 有哪些功能

| 分頁 | 內容 |
| --- | --- |
| 總覽 | 總資產、負債、淨資產，錢放在哪裡 |
| 記帳 | 收入和支出，分類自動猜；掃電子發票、搜尋、篩選、每月上限、匯出 CSV |
| 報表 | 每月收支、分類比例、6 個月比較、理財健檢 |
| 對獎 | 掃過的發票自動對獎，紙本輸入末 3 碼 |
| 股票 | 台股、美股分批買進，股價自動更新，損益分成股價和匯率兩塊，近一個月走勢 |
| 外幣 | 持有的外幣換成台幣，近一個月匯率走勢，匯率換算 |
| 分期 | 每月付款、總利息、每一期明細，可以加進負債 |
| 固定支出 | 每月到期提醒，按一下就記進帳裡 |
| 共用 | 用 Gmail 分享，分成「可讀」和「可寫」 |

## 在自己的電腦執行

```bash
npm install
npm run dev          # 打開 http://localhost:5173
npm test             # 測試計算和股價小程式，不連網路
npm run emulators    # 開本機的 Firebase 模擬器（需要 Java）
npm run test:rules   # 另開一個視窗，測試權限規則，不會碰到正式資料
```

想用模擬器操作畫面：`VITE_EMULATOR=1 npm run dev`。

## 程式放在哪裡

| 檔案 | 內容 |
| --- | --- |
| `src/Wealth.jsx`、`src/Ledger.jsx`、`src/Chart.jsx` | 各分頁的畫面和圖表 |
| `src/wealth.js`、`src/diary.js`、`src/rates.js` | 損益、分期、報表和匯率的計算 |
| `src/store.js`、`firestore.rules` | 讀寫雲端資料；權限規則 |
| `src/qr.js`、`src/invoice.js`、`src/Prize.jsx` | 讀發票 QR Code、對獎 |
| `src/health.js` | 理財健檢 |
| `api/quote.js`、`api/lottery.js` | 查股價和中獎號碼的小程式。瀏覽器不能直接問那些網站，所以放在 Vercel 代問 |
| `tests/` | 自動測試 |

## 發布

推到 `main`，GitHub Actions 會先跑測試，通過才更新 GitHub Pages。

注意：資料庫和《開桌》（旅遊分帳系統）共用，`firestore.rules` 是兩個系統完整的規則，一個專案只能有一份。要改規則時，兩個儲存庫的檔案要一起改，不能只留一邊的內容。`api/` 的兩支小程式現在由《開桌》的 Vercel 專案提供，兩邊也要一致。

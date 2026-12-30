// 線條圖示，和每一頁標題下面那句「怎麼操作」。
const ICONS = {
  spend: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9.5 8h5M9.5 12h5" /></>,
  report: <path d="M4 20h16M7 20v-7M12 20V5M17 20v-10" />,
  stock: <><path d="M4 17l5-6 4 3 7-9" /><path d="M15 5h5v5" /></>,
  fx: <><circle cx="12" cy="12" r="9" /><path d="M8.500 7l3.500 5 3.500-5M12 12v5.500M9 13h6M9 15.500h6" /></>,
  loan: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10.500h18M7 15h4" /></>,
  fixed: <><path d="M4 12a8 8 0 0 1 14-5.300L20 9M20 12a8 8 0 0 1-14 5.300L4 15" /><path d="M20 4v5h-5M4 20v-5h5" /></>,
  share: <><circle cx="9" cy="8" r="3.500" /><path d="M3 20q0-6 6-6t6 6M17 8v6M14 11h6" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21q0-7 8-7t8 7" /></>,
};
export const HOW = {
  spend: '輸入項目和金額，按「記下來」。分類會自動猜，也可以自己改。',
  report: '看每個月的收入、支出和結餘，錢都花到哪裡。',
  stock: '記下買進的股數和價格，股價會自動更新並算出損益。',
  fx: '記下手上的外幣，照每天的匯率換成台幣。',
  loan: '填金額和期數，馬上算出每個月要付多少。',
  fixed: '先加項目。每個月付了就按「這個月付了」，會自動記進帳裡。',
  share: '加入對方的 Gmail，選他只能看，還是也能改。',
};
export const Icon = ({ name }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>;
export const Disc = ({ name }) => <span className="disc"><Icon name={name} /></span>;
/** 還沒有資料時，說明下一步。 */
export const Say = ({ icon, children }) => <div className="say"><Disc name={icon} /><p>{children}</p></div>;

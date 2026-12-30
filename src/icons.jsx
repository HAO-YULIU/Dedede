// 線條圖示，和每一頁標題下面那句「怎麼操作」。
const ICONS = {
  spend: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9.5 8h5M9.5 12h5" /></>,
  report: <path d="M4 20h16M7 20v-7M12 20V5M17 20v-10" />,
  stock: <><path d="M4 17l5-6 4 3 7-9" /><path d="M15 5h5v5" /></>,
  fx: <><circle cx="12" cy="12" r="9" /><path d="M8.500 7l3.500 5 3.500-5M12 12v5.500M9 13h6M9 15.500h6" /></>,
  loan: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10.500h18M7 15h4" /></>,
  fixed: <><path d="M4 12a8 8 0 0 1 14-5.300L20 9M20 12a8 8 0 0 1-14 5.300L4 15" /><path d="M20 4v5h-5M4 20v-5h5" /></>,
  share: <><circle cx="9" cy="8" r="3.500" /><path d="M3 20q0-6 6-6t6 6M17 8v6M14 11h6" /></>,
  home: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8.500 3v18M12 8h4M12 11.500h4" /></>,
  food: <><path d="M3.500 11h17a8.500 8.500 0 0 1-17 0zM8 21h8M12 7.500l7-5M9 7.500l6-6" /></>,
  ride: <><rect x="5" y="3" width="14" height="14" rx="3" /><path d="M5 11h14M9 17l-2 4M15 17l2 4M9 14h.01M15 14h.01" /></>,
  shop: <><path d="M5 8h14l1 13H4z" /><path d="M9 11V6.500a3 3 0 0 1 6 0V11" /></>,
  fun: <><path d="M9 18V5.500L19 3v13" /><circle cx="6.500" cy="18" r="2.500" /><circle cx="16.500" cy="16" r="2.500" /></>,
  life: <path d="M4 11l8-7 8 7v9.500H4zM10 20.500V14h4v6.500" />,
  meet: <><circle cx="8.500" cy="8.500" r="3" /><path d="M2.500 20q0-6 6-6t6 6M15 5.700a3 3 0 0 1 0 5.600M17.500 14.300q4 1 4 5.700" /></>,
  other: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3.500" />,
  pay: <><rect x="2.500" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.800" /><path d="M6 12h.01M18 12h.01" /></>,
  bonus: <path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.8z" />,
  invest: <><path d="M4 17l5-6 4 3 7-9" /><path d="M15 5h5v5" /></>,
  gift: <><path d="M4.500 11h15v9.500h-15zM3 7.500h18V11H3zM12 7.500v13" /><path d="M12 7.500q-5.500 0-4.500-3t4.500 3q5.500 0 4.500-3t-4.500 3" /></>,
  income: <><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>,
  edit: <path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500" />,
  trash: <path d="M5 7h14M10 7V4h4v3M7 7l1 13.500h8L17 7" />,
  back: <path d="M14.500 5.500L8 12l6.500 6.500" />,
  next: <path d="M9.500 5.500L16 12l-6.500 6.500" />,
  swap: <path d="M4 9h15l-4-4M20 15H5l4 4" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  scan: <><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4" /><path d="M8 8h3v3H8zM13.500 8H16v2.500M8 13.500V16h2.500M13 13h3v3h-3z" /></>,
  prize: <><path d="M5 3h14v18l-2.500-1.800L14.300 21 12 19.200 9.700 21l-2.200-1.800L5 21z" /><path d="M12 6.500l1.200 2.500 2.800.4-2 1.900.5 2.700-2.500-1.300-2.500 1.300.5-2.700-2-1.900 2.800-.4z" /></>,
  add: <path d="M12 5v14M5 12h14" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21q0-7 8-7t8 7" /></>,
};
export const HOW = {
  spend: '輸入項目和金額，按「記下來」。分類會自動猜，也可以自己改。',
  report: '看每個月的收入、支出和結餘，錢都花到哪裡。',
  stock: '記下買進的股數和價格，股價會自動更新並算出損益。',
  fx: '記下手上的外幣，照每天的匯率換成台幣。',
  loan: '填金額和期數，馬上算出每個月要付多少。',
  fixed: '先加項目。每個月付了就按「這個月付了」，會自動記進帳裡。',
  prize: '掃過的發票會自動對獎，紙本的輸入末 3 碼就好。',
  share: '加入對方的 Gmail，選他只能看，還是也能改。',
};
export const Icon = ({ name }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>;
export const Disc = ({ name }) => <span className="disc"><Icon name={name} /></span>;
/** 還沒有資料時，說明下一步。 */
export const Say = ({ icon, children }) => <div className="say"><Disc name={icon} /><p>{children}</p></div>;

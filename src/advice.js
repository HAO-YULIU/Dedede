// 請 AI 看健檢的結果，寫三個做得到的建議。只送出比例和分類，不送姓名、帳號、股票名稱或每一筆紀錄。
// 每一項都寫清楚標準和好壞：只寫「超過標準」，AI 會把預備金不夠看成很充足。
const GOAL = { cash: '現金夠付幾個月開銷，標準是 3 個月以上，越多越好', save: '存下收入的多少，標準是 20% 以上，越高越好', debt: '負債佔資產的多少，標準是 40% 以下，越低越好', loan: '每月還款佔收入的多少，標準是 33% 以下，越低越好', mix: '最大的一檔股票佔資產的多少，標準是 40% 以下，越低越分散' };
const LEVEL = { good: '達到標準，很好', watch: '沒有達到標準，需要改善', none: '資料不夠，不要評論' };
export function adviceAsk(list, cats, spent) {
  const checks = list.map((x) => `- ${x.name}：${x.value}。${LEVEL[x.level]}。（${GOAL[x.id]}）`).join('\n');
  const share = spent > 0 ? cats.slice(0, 5).map((c) => `${c.name} ${Math.round((c.total / spent) * 100)}%`).join('、') : '還沒有支出';
  return `你是溫和、務實的理財老師，對象是台灣的大學生或剛工作的人。照下面的數字，用繁體中文寫。
健檢結果：
${checks}
這個月的支出分類：${share}

summary：一句話說現在的狀況，30 個字以內，先講做得好的地方，再講最需要改善的一項。
tips：剛好 3 個建議，「需要改善」的項目排最前面；都很好的話，就從支出分類找可以省的地方。title 是 10 個字以內的行動；text 是 45 個字以內，說明怎麼做，要用到上面的數字。
只能用上面有的數字，不要編造。不要推薦買賣任何股票、基金或金融商品，也不要保證報酬。`;
}
export const adviceSchema = (Schema) => Schema.object({ properties: { summary: Schema.string(), tips: Schema.array({ items: Schema.object({ properties: { title: Schema.string(), text: Schema.string() } }) }) } });
/** AI 的答案要有內容才顯示；太長就截短。 */
export function readAdvice(json) {
  const tips = (Array.isArray(json?.tips) ? json.tips : []).filter((t) => t?.title && t?.text).slice(0, 3).map((t) => ({ title: String(t.title).slice(0, 24), text: String(t.text).slice(0, 120) }));
  if (!json?.summary || !tips.length) throw Object.assign(new Error('AI 沒有寫完'), { userMessage: 'AI 沒有寫完，請再試一次' });
  return { summary: String(json.summary).slice(0, 100), tips };
}

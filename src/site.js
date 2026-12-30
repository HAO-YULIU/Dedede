// 網站放在哪裡：Vercel 在網域最上層，GitHub Pages 在 /Dedede/ 底下，圖片和連結都從這裡算。
export const BASE = import.meta.env?.BASE_URL || '/';
export const file = (name) => BASE + name;
/** 查股價的小程式在 Vercel；GitHub Pages 只能放網頁，所以要連過去。 */
export const API = import.meta.env?.VITE_API || '';

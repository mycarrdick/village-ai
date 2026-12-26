// Báo cáo một lần cho sogia: đơn Accesstrade 90 ngày gần nhất và điều kiện 3 chiến dịch.
// Kết quả ghi vào thư mục OUT rồi được mã hóa trước khi đẩy lên, log chỉ in số dòng, không in số tiền.
import { mkdirSync, writeFileSync } from "node:fs";
const KEY = process.env.ACCESSTRADE_KEY;
const OUT = process.env.OUT || "out";
const API = "https://api.accesstrade.vn/v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path, params) {
  const qs = new URLSearchParams(params);
  for (let i = 0; ; i++) {
    const res = await fetch(`${API}${path}?${qs}`, { headers: { Authorization: `Token ${KEY}` } });
    const text = await res.text();
    if (res.status === 429 && i < 6) { await sleep(7000 * (i + 1)); continue; }
    if (!res.ok) throw new Error(`${path} ${res.status}: ${text.slice(0, 200)}`);
    let j = JSON.parse(text.replace(/:\s*NaN\b/g, ": null"));
    if (typeof j === "string") j = JSON.parse(j);
    await sleep(6500); // 10 lượt/phút
    return j;
  }
}
mkdirSync(OUT, { recursive: true });
const until = new Date();
const since = new Date(until.getTime() - 90 * 864e5);
const tx = [];
for (let page = 1; page <= 30; page++) {
  const r = await get("/transactions", { since: since.toISOString().slice(0, 19) + "Z", until: until.toISOString().slice(0, 19) + "Z", page, limit: 300 });
  tx.push(...(r.data ?? []));
  if (!r.data?.length || tx.length >= (r.total ?? 0)) break;
}
writeFileSync(`${OUT}/transactions.json`, JSON.stringify({ since, until, items: tx }, null, 1));
let orders = [];
try {
  for (let page = 1; page <= 10; page++) {
    const r = await get("/order-list", { since: since.toISOString().slice(0, 19) + "Z", until: until.toISOString().slice(0, 19) + "Z", page, limit: 300 });
    orders.push(...(r.data ?? []));
    if (!r.data?.length || orders.length >= (r.total ?? 0)) break;
  }
} catch (e) { orders = { error: e.message }; }
writeFileSync(`${OUT}/orders.json`, JSON.stringify(orders, null, 1));
const camps = {};
for (const id of ["5229340396064683522", "6476681531370088246", "6614278186208373230"]) {
  try { camps[id] = await get("/campaigns", { campaign_id: id }); } catch (e) { camps[id] = { error: e.message }; }
}
writeFileSync(`${OUT}/campaigns.json`, JSON.stringify(camps, null, 1));
console.log(`transactions: ${tx.length} dòng, orders: ${Array.isArray(orders) ? orders.length : "lỗi"}`);

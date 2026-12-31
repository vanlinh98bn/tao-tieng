// So cách đọc: có ngắt từ hay không, và tốc độ gốc. node thi-nhip.mjs <phần> <tổng>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pinyin } from "pinyin-pro";
import { ghepTu, nap, nghe } from "./thi.mjs";
import { chinh } from "./chinh.mjs";
const phan = Number(process.argv[2]);
const [tu, toc] = [[0, 0.93], [1, 0.93], [0, 1.1], [1, 1.1], [0, 1.2], [1, 1.2], [0, 1.3], [1, 1.3]][phan];
const lech = (p, q) => { let d = q.map((_, i) => i).concat(q.length); for (let i = 1; i <= p.length; i++) { const n = [i]; for (let j = 1; j <= q.length; j++) n[j] = Math.min(n[j - 1] + 1, d[j] + 1, d[j - 1] + (p[i - 1] === q[j - 1] ? 0 : 1)); d = n; } return d[q.length]; };
const am = (t, k) => pinyin(t, { type: "array", toneType: k }).map((z) => z.replace("ü", "v"));
const g = nap("koko");
for (const giong of ["nu", "nam"]) {
  let so = 0, giay = 0, e1 = 0, e2 = 0, th = 0, ngat = 0, dauCau = 0, tron = 0; const sai = [];
  const T = JSON.parse(readFileSync("nhip.json", "utf8")).filter((x) => x[1] === giong);
  for (const [, , a, zh, goc, noi] of T) {
    let k = a.split(" "); if (tu) k = ghepTu(k, noi); if (!/[。！？]/.test(k.at(-1))) k.push("。");
    const y = chinh(g.tieng(k, giong === "nu" ? 7 : 58, toc), 1, g.hz);
    const d = goc.split(" ").filter((z) => /^[a-z]/.test(z)); so += d.length; giay += y.length / g.hz;
    const o = nghe(y, g.hz).map((t) => t === zh.replace(/[^\p{Script=Han}]/gu, "") ? [0, 0, t] : [lech(am(t, "none"), d.map((z) => z.replace(/\d/, ""))), lech(am(t, "num"), d), t]);
    e1 += Math.min(o[0][0], o[1][0]); e2 += (o[0][0] + o[1][0]) / 2; th += Math.min(o[0][1], o[1][1]);
    if (o[0][0] === 0 && o[1][0] === 0) tron++; else sai.push(zh + "→" + o.map((z) => z[2]).join("/"));
    const n = Math.floor(g.hz * 0.01); const nl = []; for (let i = 0; i + n <= y.length; i += n) { let s = 0; for (let j = 0; j < n; j++) s += y[i + j] ** 2; nl.push(Math.sqrt(s / n)); }
    let l = 0; nl.slice(6, -14).forEach((v) => { if (v < 0.006) l++; else { if (l >= 9) ngat++; l = 0; } });
    dauCau += a.split(" ").slice(0, -1).filter((z) => /[，。！？]/.test(z)).length;
  }
  console.log(`KQ ngắt từ ${tu} tốc ${toc} ${giong}: ${T.length} câu | sai ít ${(100 * e1 / so).toFixed(1)}% tb ${(100 * e2 / so).toFixed(1)}% thanh ${(100 * th / so).toFixed(1)}% trọn ${tron} | ${(so / giay).toFixed(2)} âm/s | khoảng lặng ${ngat}, dấu câu ${dauCau} | ${sai.slice(0, 8).join(" ; ")}`);
}
mkdirSync("am", { recursive: true }); writeFileSync(`am/nhip-${phan}.txt`, "");

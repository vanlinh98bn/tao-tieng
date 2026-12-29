// Tạo tiếng có tự kiểm tra: mỗi câu đọc thử nhiều lần, hai máy nghe chấm, giữ bản đúng nhất.
// node tao2.mjs <phần> <tổng>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pinyin } from "pinyin-pro";
import { nap, nghe } from "./thi.mjs";
import { chinh } from "./chinh.mjs";
import CAU_HINH from "./cau-hinh.json" with { type: "json" };
const { createMp3Encoder } = createRequire(import.meta.url)("wasm-media-encoders");
const [phan, tong] = process.argv.slice(2).map(Number);
const coNguoi = new Set(JSON.parse(readFileSync("nguoi-tot.json", "utf8")).map((x) => x[0]));
const ds = JSON.parse(readFileSync("cau.json", "utf8")).filter((x) => !coNguoi.has(x[0])).filter((_, i) => i % tong === phan);
const lech = (p, q) => { let d = q.map((_, i) => i).concat(q.length); for (let i = 1; i <= p.length; i++) { const n = [i]; for (let j = 1; j <= q.length; j++) n[j] = Math.min(n[j - 1] + 1, d[j] + 1, d[j - 1] + (p[i - 1] === q[j - 1] ? 0 : 1)); d = n; } return d[q.length]; };
const am0 = (t) => pinyin(t, { type: "array", toneType: "none" }).map((z) => z.replace("ü", "v"));
const am1 = (t) => pinyin(t, { type: "array", toneType: "num" }).map((z) => z.replace("ü", "v"));
const han = (t) => t.replace(/[^\p{Script=Han}]/gu, "");
/** Số âm sai theo từng máy nghe; cộng một ít nếu thanh điệu nghe ra khác. */
function cham(x, hz, zh, k) {
  const goc = k.filter((y) => /^[a-z]/.test(y)); const d0 = goc.map((y) => y.replace(/\d/, "")); const d1 = goc.map((y) => y);
  const o = nghe(x, hz).map((t) => (t === han(zh) ? { sai: 0, thanh: 0, t } : { sai: lech(am0(t), d0), thanh: lech(am1(t), d1), t }));
  const it = Math.min(...o.map((y) => y.sai)); const nhieu = Math.max(...o.map((y) => y.sai)); const th = Math.min(...o.map((y) => y.thanh));
  return { diem: it * 3 + nhieu + th * 0.25, it, nhieu, th, t: o.map((y) => y.t).join("/") };
}
const bo = {}; const ma = await createMp3Encoder(); const kq = []; let n = 0; const t0 = Date.now();
for (const [m, giong, am, zh, goc] of ds) {
  const k = am.split(" "); const c = CAU_HINH[giong]; const cuoi = /[。！？]$/.test(k.at(-1)); const ngan = k.length <= 5; let hay = null; let lan = 0;
  for (const thu of c.thu) {
    const g = (bo[thu.bo] ??= nap(thu.bo)); const ds2 = (thu.bo === "nam" ? goc : am).split(" ");
    let x;
    try { x = g.tieng([...(thu.dau ? ["，"] : []), ...ds2, ...(cuoi ? [] : ["。"])], thu.sid ?? 0, thu.toc / (thu.cao ?? 1)); } catch (e) { console.log("LỖI", zh, e.message); continue; }
    const y = chinh(x, thu.cao ?? 1, g.hz); lan++;
    const d = cham(y, g.hz, zh, goc.split(" ")); if (thu.phat) d.diem += thu.phat;
    if (!hay || d.diem < hay.diem) hay = { ...d, y, hz: g.hz };
    if (hay.nhieu === 0 && (hay.th === 0 || !ngan || lan >= 3)) break;
    if (hay.it === 0 && lan >= 5) break;
  }
  if (!hay) { console.log("KHÔNG CÓ", zh); continue; }
  ma.configure({ sampleRate: hay.hz, channels: 1, bitrate: 40 });
  const thu = `am/${m.slice(-2)}`; mkdirSync(thu, { recursive: true });
  writeFileSync(`${thu}/${m}.mp3`, Buffer.concat([Buffer.from(ma.encode([hay.y])), Buffer.from(ma.finalize())]));
  kq.push([m, giong, zh, hay.it, hay.nhieu, hay.th, lan, hay.t]);
  if (++n % 25 === 0) console.log(`${n}/${ds.length} ${((Date.now() - t0) / 1000).toFixed(0)}s chưa khớp ${kq.filter((x) => x[3]).length}`);
}
mkdirSync("am", { recursive: true }); writeFileSync(`am/kq-${phan}.json`, JSON.stringify(kq));
console.log("xong", n, "chưa khớp", kq.filter((x) => x[3]).length);

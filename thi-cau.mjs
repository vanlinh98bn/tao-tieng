// Thi giọng trên câu thật. node thi-cau.mjs <bộ> <giọng đầu> <giọng cuối> <số câu> <giọng trong app>
import { readFileSync } from "node:fs";
import { pinyin } from "pinyin-pro";
import { nap, nghe } from "./thi.mjs";
const [bo, a, b, so, app] = [process.argv[2], +process.argv[3], +process.argv[4], +process.argv[5], process.argv[6]];
const ds = JSON.parse(readFileSync("cau.json", "utf8")).filter((x) => x[1].startsWith(app) && x[2].split(" ").length > 7);
const T = ds.filter((_, i) => i % Math.floor(ds.length / so) === 0).slice(0, so);
const lech = (p, q) => { let d = q.map((_, i) => i).concat(q.length); for (let i = 1; i <= p.length; i++) { const n = [i]; for (let j = 1; j <= q.length; j++) n[j] = Math.min(n[j - 1] + 1, d[j] + 1, d[j - 1] + (p[i - 1] === q[j - 1] ? 0 : 1)); d = n; } return d[q.length]; };
/** Cao độ trung vị (Hz) bằng tự tương quan. */
function caoDo(x, hz) {
  const f = []; const n = Math.floor(hz * 0.04);
  for (let i = 0; i + 2 * n < x.length; i += n) {
    let e = 0; for (let j = 0; j < n; j++) e += x[i + j] ** 2;
    if (e / n < 0.0025) continue;
    let hay = 0, l = 0;
    for (let t = Math.floor(hz / 400); t < Math.min(n, hz / 70); t++) {
      let c = 0, e1 = 0, e2 = 0;
      for (let j = 0; j < n; j += 2) { c += x[i + j] * x[i + j + t]; e1 += x[i + j] ** 2; e2 += x[i + j + t] ** 2; }
      c /= Math.sqrt(e1 * e2) || 1;
      if (c > hay + 0.02) { hay = c; l = t; }
    }
    if (hay > 0.8) f.push(hz / l);
  }
  f.sort((p, q) => p - q);
  return f[f.length >> 1] ?? 0;
}
const g = nap(bo);
for (let sid = a; sid <= b; sid++) {
  const cd = []; let it = 0, tb = 0, n = 0, tron = 0, giay = 0; const sai = []; const t0 = Date.now();
  for (const [, , am, zh, goc] of T) {
    const k = (bo === "nam" ? goc : am).split(" ");
    let x; try { x = g.tieng(/[。！？]$/.test(k.at(-1)) ? k : [...k, "。"], sid, bo === "koko" ? 0.95 : 0.92); } catch (e) { console.log(e.message); continue; }
    giay += x.length / g.hz; if (cd.length < 8) cd.push(caoDo(x, g.hz));
    const d = k.filter((y) => /^[a-z]/.test(y)).map((y) => y.replace(/\d/, ""));
    const o = nghe(x, g.hz).map((t) => [lech(pinyin(t, { type: "array", toneType: "none" }).map((z) => z.replace("ü", "v")), d), t]);
    n += d.length; it += Math.min(o[0][0], o[1][0]); tb += (o[0][0] + o[1][0]) / 2; if (Math.min(o[0][0], o[1][0]) === 0) tron++; else sai.push(zh + "→" + o.sort((p, q) => p[0] - q[0])[0][1]);
  }
  console.log(`KC ${bo} ${sid} sai âm ${(100 * it / n).toFixed(1)}% tb ${(100 * tb / n).toFixed(1)}% câu trọn ${tron}/${T.length} | ${(giay / n).toFixed(3)}s/âm ${cd.sort((p, q) => p - q)[4]?.toFixed(0)}Hz mất ${((Date.now() - t0) / 1000).toFixed(0)}s | ${sai.slice(0, 12).join(" ; ")}`);
}

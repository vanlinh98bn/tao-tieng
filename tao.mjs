import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { can, napGiong } from "./bo-giong.mjs";
const { createMp3Encoder } = can("wasm-media-encoders");
const KIEU = { nu: { bo: "nu", cao: 1, toc: 0.94 }, nu2: { bo: "nu", cao: 1.09, toc: 0.92 }, nam: { bo: "nam", cao: 1, toc: 0.92 }, nam2: { bo: "nam", cao: 0.92, toc: 0.96 } };
function chinh(x, cao) {
  let s = x;
  if (cao !== 1) {
    s = new Float32Array(Math.floor(x.length / cao));
    for (let i = 0; i < s.length; i++) {
      const p = i * cao;
      const k = Math.floor(p);
      s[i] = x[k] + (p - k) * ((x[k + 1] ?? 0) - x[k]);
    }
  }
  // Cắt khoảng lặng hai đầu, đưa mọi câu về cùng độ to.
  const nguong = 0.012;
  let a = 0;
  let b = s.length - 1;
  while (a < b && Math.abs(s[a]) < nguong) a++;
  while (b > a && Math.abs(s[b]) < nguong) b--;
  s = s.slice(Math.max(0, a - 1100), Math.min(s.length, b + 2600));
  let nang = 0;
  let n = 0;
  let dinh = 0;
  for (const v of s) {
    dinh = Math.max(dinh, Math.abs(v));
    if (Math.abs(v) > 0.02) { nang += v * v; n++; }
  }
  const he = Math.min(0.13 / Math.sqrt(nang / Math.max(1, n)), 0.95 / dinh);
  return s.map((v) => v * he);
}

const [phan, tong] = process.argv.slice(2).map(Number);
const ds = JSON.parse(readFileSync("cau.json", "utf8")).filter((_, i) => i % tong === phan);
const doi = (s) => s.split(" ").map((x) => (/^[a-z]/.test(x) ? { am: x.slice(0, -1), thanh: Number(x.at(-1)) } : { dau: x }));
const bo = {};
const ma = await createMp3Encoder();
let n = 0;
for (const [m, giong, am] of ds) {
  const k = KIEU[giong];
  bo[k.bo] ??= napGiong(k.bo);
  const s = chinh(bo[k.bo].doc(doi(am), k.toc / k.cao), k.cao);
  ma.configure({ sampleRate: bo[k.bo].hz, channels: 1, bitrate: 32 });
  const thu = `am/${m.slice(-2)}`;
  mkdirSync(thu, { recursive: true });
  writeFileSync(`${thu}/${m}.mp3`, Buffer.concat([Buffer.from(ma.encode([s])), Buffer.from(ma.finalize())]));
  if (++n % 50 === 0) console.log(`${n}/${ds.length}`);
}
console.log(`xong ${n}/${ds.length}`);

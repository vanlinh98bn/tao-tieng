// Thi giọng: đọc từ rời rồi cho hai máy nghe chấm. node thi.mjs <bộ> <giọng đầu> <giọng cuối> <số từ>
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { pinyin } from "pinyin-pro";
const s = createRequire(import.meta.url)("sherpa-onnx-node");
const DAU = { ā: "a1", á: "a2", ǎ: "a3", à: "a4", ē: "e1", é: "e2", ě: "e3", è: "e4", ī: "i1", í: "i2", ǐ: "i3", ì: "i4", ō: "o1", ó: "o2", ǒ: "o3", ò: "o4", ū: "u1", ú: "u2", ǔ: "u3", ù: "u4", ǖ: "v1", ǘ: "v2", ǚ: "v3", ǜ: "v4", ü: "v0" };
const soHoa = (py) => { let t = 0; const am = [...py.normalize("NFC")].map((c) => (DAU[c] ? ((t ||= Number(DAU[c][1])), DAU[c][0]) : c)).join(""); return am + t; };
const chu = (i) => String.fromCodePoint(0x4e00 + i * 2);
/** Từ điển ép âm: mỗi âm tiết có thanh gắn một chữ, lấy cách ghi âm của chính bộ giọng. */
export function epAm(tep, nhieu) {
  const phieu = new Map();
  for (const d of readFileSync(tep, "utf8").split("\n")) {
    const [c, ...t] = d.trim().split(/\s+/);
    if ([...c].length !== 1 || !/\p{Script=Han}/u.test(c) || !t.length) continue;
    const am = soHoa(pinyin(c)).slice(0, -1);
    const k = nhieu === "piper" ? t.slice(0, -2).join(" ") : nhieu ? t.slice(0, t.length / 2).join(" ") : t.slice(0, -1).join(" ");
    const m = phieu.get(am) ?? phieu.set(am, new Map()).get(am);
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  // Hai âm bộ Kokoro không ghi sẵn: 谁 shéi và 得 děi.
  if (tep.startsWith("koko")) for (const [a, k] of [["shei", "ㄕ ㄟ"], ["dei", "ㄉ ㄟ"], ["me", "ㄇ ㄜ"], ["o", "ㄡ"], ["n", "ㄣ"], ["ng", "ㄣ"], ["m", "ㄣ"]]) phieu.set(a, new Map([[k, 1]]));
  const b = new Map(); const ds = []; let i = 0;
  for (const [am, m] of phieu) {
    if (!/^[a-z]+$/.test(am)) continue;
    const k = [...m].sort((x, y) => y[1] - x[1])[0][0];
    for (const t of [1, 2, 3, 4, 5]) { const c = chu(i++); b.set(am + (t === 5 ? 0 : t), c); if (!nhieu) { const v = t === 5 ? 0 : t; const them = (duoi, am2) => { const c2 = chu(i++); b.set(am + duoi + v, c2); ds.push(`${c2} ${am2}`); }; them("/", `${k} ${t} /`); them("r", `${k} R ${t}`); them("r/", `${k} R ${t} /`); }
      ds.push(nhieu === "piper" ? `${c} ${k} ${t} _` : nhieu ? `${c} ${k} ${k.split(" ").map(() => t).join(" ")}` : `${c} ${k} ${t}`); }
  }
  writeFileSync("ep.txt", ds.join("\n") + "\n");
  return b;
}
const luong = 4;
export function nap(bo) {
  let model, b;
  if (bo === "koko") { b = epAm("koko/lexicon-zh.txt"); model = { kokoro: { model: "koko/model.onnx", voices: "koko/voices.bin", tokens: "koko/tokens.txt", dataDir: "koko/espeak-ng-data", dictDir: "koko/dict", lexicon: "ep.txt", lang: "zh" } }; }
  else if (bo === "melo") { b = epAm("melo/lexicon.txt", true); model = { vits: { model: "melo/model.onnx", tokens: "melo/tokens.txt", lexicon: "ep.txt", dictDir: "melo/dict" } }; }
  else if (bo === "nu") {
    b = new Map(); const ds = []; let i = 0;
    for (const x of readFileSync("nu/tokens.txt", "utf8").split("\n").map((x) => x.split(" ")[0]).filter((x) => /^[a-z]+[1-4]?$/.test(x))) { const c = chu(i++); b.set(/\d$/.test(x) ? x : x + "0", c); ds.push(`${c} ${x}`); }
    writeFileSync("ep.txt", ds.join("\n") + "\n");
    model = { matcha: { acousticModel: "nu/model-steps-3.onnx", vocoder: "vocos.onnx", lexicon: "ep.txt", tokens: "nu/tokens.txt", dictDir: "nu/dict" } };
  } else { b = null; const f = { xiaoya: "zh_CN-xiao_ya-medium.onnx", nam: "zh_CN-chaowen-medium.onnx" }[bo]; b = epAm(`${bo}/lexicon.txt`, "piper"); model = { vits: { model: `${bo}/${f}`, tokens: `${bo}/tokens.txt`, lexicon: "ep.txt", noiseScale: 0.5, noiseScaleW: 0.6 } }; }
  const tts = new s.OfflineTts({ model: { ...model, numThreads: luong, provider: "cpu" }, maxNumSentences: 1 });
  return { hz: tts.sampleRate, so: tts.numSpeakers, tieng: (am, sid, speed) => Float32Array.from(tts.generate({ text: am.map((x) => { if (!/^[a-z]/.test(x)) return x; const c = b.get(x) ?? b.get(x.replace(/0$/, "1")); if (!c) throw new Error("thiếu " + x); return c; }).join(""), sid, speed }).samples) };
}
/** Gộp 儿 vào âm trước và đánh dấu hết từ (/) giữa hai từ liền nhau, đúng cách ghi khi bộ Kokoro được dạy. */
export function ghepTu(am, noi) {
  const kq = [];
  am.forEach((x, i) => { if (noi[i] === "r") kq[kq.length - 1] = kq.at(-1).replace(/(\d)$/, "r$1"); else kq.push(x); if (/^[a-z]/.test(x) && /^[a-z]/.test(am[i + 1] ?? "") && noi[i + 1] === "0") kq[kq.length - 1] = kq.at(-1).replace(/(\d)$/, "/$1"); });
  return kq;
}
/** Cắt lấy lần đọc thứ hai của "từ，từ。": chỗ lặng dài nhất ở khúc giữa. */
export function latHai(x, hz) {
  const n = Math.floor(hz * 0.01); const e = [];
  for (let i = 0; i + n <= x.length; i += n) { let t = 0; for (let j = 0; j < n; j++) t += x[i + j] ** 2; e.push(Math.sqrt(t / n)); }
  const ng = Math.max(...e) * 0.03; let tot = [0, 0];
  for (let i = Math.floor(e.length * 0.25); i < e.length * 0.75; i++) { let j = i; while (j < e.length && e[j] < ng) j++; if (j - i > tot[1] - tot[0]) tot = [i, j]; i = Math.max(i, j); }
  return tot[1] - tot[0] < 5 ? null : x.slice(Math.max(0, tot[1] - 4) * n);
}
const asr = [
  new s.OfflineRecognizer({ featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { senseVoice: { model: "sv/model.int8.onnx", language: "zh", useInverseTextNormalization: 0 }, tokens: "sv/tokens.txt", numThreads: luong } }),
  new s.OfflineRecognizer({ featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { paraformer: { model: "pf/model.int8.onnx" }, tokens: "pf/tokens.txt", numThreads: luong } }),
];
export const nghe = (x, hz) => asr.map((a) => { const st = a.createStream(); const y = new Float32Array(x.length + hz); y.set(x, hz >> 1); st.acceptWaveform({ samples: y, sampleRate: hz }); a.decode(st); return a.getResult(st).text.replace(/[^\p{Script=Han}]/gu, ""); });
const pyCua = (t, thanh) => pinyin(t, { type: "array", toneType: "num" }).map((x) => x.replace("ü", "v")).map((x) => (thanh ? x : x.replace(/\d/, ""))).join(" ");
if (process.argv[1].endsWith("thi.mjs")) {
  const [bo, a, b, soTu] = [process.argv[2], ...process.argv.slice(3).map(Number)];
  const tu = JSON.parse(readFileSync("tu.json", "utf8")); const T = tu.filter((_, i) => i % Math.ceil(tu.length / soTu) === 0);
  const g = nap(bo); console.log("số giọng", g.so, "hz", g.hz);
  for (let sid = a; sid <= b; sid++) for (const kieu of ["1", "2"]) {
    let dung = 0, ca2 = 0, thanh = 0, giay = 0; const sai = []; const t0 = Date.now();
    for (const [w, am] of T) {
      const k = am.split(" "); const x0 = g.tieng(kieu === "1" ? [...k, "。"] : [...k, "，", ...k, "。"], sid, bo === "koko" ? 0.9 : 0.94);
      const x = kieu === "1" ? x0 : latHai(x0, g.hz) ?? x0; giay += x.length / g.hz;
      const n = nghe(x, g.hz); const d = k.map((y) => y.replace(/\d/, "")).join(" "); const o = n.map((y) => pyCua(y) === d);
      if (o[0] || o[1]) dung++; else sai.push(`${w}→${n.join("/")}`); if (o[0] && o[1]) ca2++; if (n.some((y) => y === w || pyCua(y, true) === k.join(" "))) thanh++;
    }
    console.log(`KQ ${bo} ${sid} kiểu${kieu} đúngâm ${dung}/${T.length} cảhai ${ca2} đúngthanh ${thanh} | ${(giay / T.length).toFixed(2)}s/từ mất ${((Date.now() - t0) / 1000).toFixed(0)}s | ${sai.slice(0, 40).join(" ")}`);
  }
}

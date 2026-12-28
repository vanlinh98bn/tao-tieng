// Nạp hai giọng nguồn mở và ép chúng đọc đúng từng âm tiết: mỗi âm tiết được gán một chữ Hán riêng trong từ điển của bộ đọc.
import { createRequire } from "node:module";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pinyin } from "pinyin-pro";
const DAU = { ā: "a1", á: "a2", ǎ: "a3", à: "a4", ē: "e1", é: "e2", ě: "e3", è: "e4", ī: "i1", í: "i2", ǐ: "i3", ì: "i4", ō: "o1", ó: "o2", ǒ: "o3", ò: "o4", ū: "u1", ú: "u2", ǔ: "u3", ù: "u4", ǖ: "v1", ǘ: "v2", ǚ: "v3", ǜ: "v4", ü: "v0", ń: "n2", ň: "n3", ǹ: "n4" };
function soHoa(py) {
  let thanh = 0;
  const am = [...py.normalize("NFC")].map((c) => (DAU[c] ? ((thanh ||= Number(DAU[c][1])), DAU[c][0]) : c)).join("");
  return { am, thanh };
}

export const GOC = path.dirname(fileURLToPath(import.meta.url));
export const KHO = GOC;
export const can = createRequire(path.join(KHO, "package.json"));
const chuCua = (i) => String.fromCodePoint(0x4e00 + i * 9);
const dong = (f) => readFileSync(f, "utf8").split(/\r?\n/).filter(Boolean);

function tuDienNu() {
  const am = dong(`${KHO}/nu/tokens.txt`).map((x) => x.split(" ")[0]).filter((x) => /^[a-z]+[1-4]?$/.test(x));
  return { bang: new Map(am.map((x, i) => [x, chuCua(i)])), dong: am.map((x, i) => `${chuCua(i)} ${x}`) };
}
function tuDienNam() {
  const phieu = new Map();
  for (const d of dong(`${KHO}/nam/lexicon.txt`)) {
    const [c, ...t] = d.split(" ");
    if ([...c].length !== 1 || t.length !== 4) continue;
    const { am } = soHoa(pinyin(c));
    const k = `${t[0]} ${t[1]}`;
    const m = phieu.get(am) ?? phieu.set(am, new Map()).get(am);
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  // Âm mà từ điển kèm theo không có (谁 đọc shéi…): ghép thẳng từ phụ âm đầu và vần.
  const coVan = new Set(dong(`${KHO}/nam/tokens.txt`).map((x) => x.split(" ")[0]));
  for (const am of ["shei", "dei", "zhei", "nei", "zei", "lo", "yo", "ei"]) {
    const [, d, v] = am.match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(.+)$/);
    if (!phieu.has(am) && coVan.has(v)) phieu.set(am, new Map([[`${d ?? "Ø"} ${v}`, 1]]));
  }
  const bang = new Map();
  const ds = [];
  let i = 0;
  for (const [am, m] of phieu) {
    if (!/^[a-z]+$/.test(am)) continue;
    const [k] = [...m].sort((a, b) => b[1] - a[1])[0];
    for (const t of [1, 2, 3, 4, 5]) {
      const c = chuCua(i++);
      bang.set(am + (t === 5 ? "" : t), c);
      ds.push(`${c} ${k} ${t} _`);
    }
  }
  return { bang, dong: ds };
}
export function napGiong(ten) {
  const s = can("sherpa-onnx-node");
  const nu = ten === "nu";
  const td = nu ? tuDienNu() : tuDienNam();
  const lexicon = `${KHO}/${ten}/lexicon-am.txt`;
  if (!existsSync(lexicon) || readFileSync(lexicon, "utf8") !== td.dong.join("\n") + "\n") writeFileSync(lexicon, td.dong.join("\n") + "\n");
  const chung = { lexicon, tokens: `${KHO}/${ten}/tokens.txt` };
  const model = nu
    ? { matcha: { acousticModel: `${KHO}/nu/model-steps-3.onnx`, vocoder: `${KHO}/vocos.onnx`, dictDir: `${KHO}/nu/dict`, ...chung } }
    : { vits: { model: `${KHO}/nam/zh_CN-chaowen-medium.onnx`, noiseScale: 0.5, noiseScaleW: 0.6, ...chung } };
  const tts = new s.OfflineTts({ model: { ...model, numThreads: Number(process.env.LUONG ?? 2), provider: "cpu" }, maxNumSentences: 1 });
  // Giọng nữ không có shéi và ng: đọc shuí (cũng là âm chuẩn của 谁) và èn.
  const thay = nu ? { shei: "shui", ng: "en" } : { ng: "en" };
  const am = ({ am: a, thanh }) => td.bang.get((thay[a] ?? a) + (thanh || "")) ?? td.bang.get((thay[a] ?? a) + "1");
  return {
    co: (x) => Boolean(x.dau || am(x)),
    hz: tts.sampleRate,
    /** Lỗi nếu có âm tiết bộ giọng không biết, để không bao giờ nuốt chữ. */
    doc(ds, toc) {
      const chu = ds.map((x) => {
        if (x.dau) return x.dau;
        const c = am(x);
        if (!c) throw new Error(`thiếu âm ${x.am}${x.thanh}`);
        return c;
      }).join("");
      return Float32Array.from(tts.generate({ text: /[。！？]$/.test(chu) ? chu : chu + "。", sid: 0, speed: toc }).samples);
    },
  };
}

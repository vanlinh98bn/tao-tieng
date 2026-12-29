// Bản thu người thật: tải, chấm, đưa về cùng độ to.
import { execFileSync } from "node:child_process"; import { mkdirSync, readFileSync, writeFileSync } from "node:fs"; import { createRequire } from "node:module"; import { pinyin } from "pinyin-pro";
import { nghe } from "./thi.mjs"; import { chinh } from "./chinh.mjs";
const { createMp3Encoder } = createRequire(import.meta.url)("wasm-media-encoders"); const ma = await createMp3Encoder(); const kq = [];
const am = (t, k) => pinyin(t, { type: "array", toneType: k }).map((z) => z.replace("ü", "v")).join(" "); const hz = 24000;
const hs = async (x) => { const r = await fetch("https://raw.githubusercontent.com/hugolpz/audio-cmn/master/64k/" + encodeURI(x) + ".mp3"); if (!r.ok) throw new Error(x + r.status); return Buffer.from(await r.arrayBuffer()); };
for (const [m, tep, a, zh] of JSON.parse(readFileSync("nguoi.json", "utf8"))) {
  writeFileSync("t.mp3", await hs(tep)); const raw = execFileSync("ffmpeg", ["-v", "error", "-i", "t.mp3", "-ac", "1", "-ar", String(hz), "-f", "f32le", "-"], { maxBuffer: 1e8 });
  const y = chinh(new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), 1, hz); const o = nghe(y, hz); const d = a.replace(/\d/g, "");
  ma.configure({ sampleRate: hz, channels: 1, bitrate: 48 }); mkdirSync(`am/${m.slice(-2)}`, { recursive: true });
  writeFileSync(`am/${m.slice(-2)}/${m}.mp3`, Buffer.concat([Buffer.from(ma.encode([y])), Buffer.from(ma.finalize())]));
  kq.push([m, "nguoi", zh, o.some((t) => t === zh || am(t, "none") === d) ? 0 : 1, o.every((t) => t === zh || am(t, "none") === d) ? 0 : 1, 0, 1, o.join("/"), +(y.length / hz).toFixed(2)]);
}
writeFileSync("am/kq-nguoi.json", JSON.stringify(kq)); console.log("xong", kq.length, "chưa khớp", kq.filter((x) => x[3]).length); for (const x of kq.filter((x) => x[3])) console.log(x[2], x[7]);

/** Đổi cao độ, cắt lặng hai đầu, đưa về cùng độ to. */
export function chinh(x, cao, hz) {
  let s = x;
  if (cao !== 1) { s = new Float32Array(Math.floor(x.length / cao)); for (let i = 0; i < s.length; i++) { const p = i * cao, k = Math.floor(p); s[i] = x[k] + (p - k) * ((x[k + 1] ?? 0) - x[k]); } }
  let dinh = 0; for (const v of s) dinh = Math.max(dinh, Math.abs(v));
  const ng = Math.min(0.012, dinh * 0.03); let a = 0, b = s.length - 1;
  while (a < b && Math.abs(s[a]) < ng) a++; while (b > a && Math.abs(s[b]) < ng) b--;
  const dau = Math.max(0, a - Math.round(hz * 0.05)), het = Math.min(s.length, b + Math.round(hz * 0.12)); s = s.slice(dau, het);
  let e = 0, n = 0; for (const v of s) if (Math.abs(v) > dinh * 0.05) { e += v * v; n++; }
  const he = Math.min(0.13 / Math.sqrt(e / Math.max(1, n)), 0.95 / dinh); s = s.map((v) => v * he);
  const mo = Math.round(hz * 0.01); for (let i = 0; i < mo && i < s.length; i++) { s[i] *= i / mo; s[s.length - 1 - i] *= i / mo; } return s;
}

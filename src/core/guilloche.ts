/** Security-print line work, drawn from a code so that the same hotel or voucher always carries the same rosette. */
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; };
type P = [number, number];
const f = (n: number) => String(Math.round(n * 10) / 10);
/** Smooth cubic path through points (Catmull-Rom). */
export function smooth(p: P[], closed: boolean) {
  const n = p.length, at = (i: number) => (closed ? p[(i + n) % n] : p[Math.min(n - 1, Math.max(0, i))]);
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d + (closed ? "Z" : "");
}
export type Ring = { d: string; copies: number; step: number };
/** One or two interlaced rings on a 200 by 200 field centred on zero. */
export function rosette(seed: string, detail: "seal" | "full" = "full"): Ring[] {
  const h = hash(seed), pick = (shift: number, xs: number[]) => xs[(h >>> shift) % xs.length];
  const ring = (lobes: number, r: number, a: number, b: number, k: number, copies: number): Ring => {
    const N = lobes * 8, pts: P[] = [];
    for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2, q = r + a * Math.sin(lobes * t) + b * Math.sin(lobes * k * t + 1); pts.push([q * Math.cos(t), q * Math.sin(t)]); }
    return { d: smooth(pts, true), copies, step: 360 / lobes / copies };
  };
  const l = pick(2, [6, 7, 8, 9, 10, 12]), a = pick(6, [16, 19, 22]), b = pick(10, [0, 4, 7]);
  if (detail === "seal") return [ring(l, 78, a * 0.9, b * 0.6, 2, 5)];
  return [ring(l, 74, a, b, 2, 9), ring(pick(14, [5, 6, 8, 9]), 38, pick(18, [14, 18, 22]), 0, 2, 8)];
}

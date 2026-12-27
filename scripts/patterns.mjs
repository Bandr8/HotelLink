// Draws the static line work used behind headers: node scripts/patterns.mjs
import { writeFileSync, mkdirSync } from "node:fs";
const out = new URL("../public/brand/", import.meta.url);
mkdirSync(out, { recursive: true });
const f = (n) => Math.round(n * 10) / 10;
const smooth = (p) => p.slice(1).reduce((d, b, i) => { const a = p[i], z = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 2)]; return `${d}C${f(a[0] + (b[0] - z[0]) / 6)} ${f(a[1] + (b[1] - z[1]) / 6)} ${f(b[0] - (c[0] - a[0]) / 6)} ${f(b[1] - (c[1] - a[1]) / 6)} ${f(b[0])} ${f(b[1])}`; }, `M${f(p[0][0])} ${f(p[0][1])}`);
const svg = (w, h, body, sw) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><g fill="none" stroke="#000" stroke-width="${sw}">${body}</g></svg>\n`;
let s = "";
const N = 27, W = 1400, H = 400;
// A bundle of threads that all cross at the same knots, wide at the edges and tighter in the middle.
for (let k = 0; k < N; k++) {
  const q = (k / (N - 1)) * 2 - 1, p = [];
  for (let i = 0; i <= 112; i++) { const u = i / 112, a = u * Math.PI * 13 + 1.1, e = 192 * (0.42 + 0.58 * Math.pow(Math.abs(u - 0.47) * 1.9, 1.3)); p.push([u * W, H / 2 + e * (0.72 * q * Math.cos(a) + 0.28 * Math.sin(a * 0.98 + q * 0.9)) + 26 * Math.sin(u * Math.PI * 2 + 0.4) * (1 - u)]); }
  s += `<path vector-effect="non-scaling-stroke" d="${smooth(p)}"/>`;
}
writeFileSync(new URL("guilloche.svg", out), svg(W, H, s, 0.9));
s = "";
for (let k = 0; k < 6; k++) { const p = []; for (let i = -2; i <= 18; i++) p.push([i * 3, 10 + 8 * Math.sin((i / 16) * Math.PI * 2 + (k / 6) * Math.PI * 2)]); s += `<path d="${smooth(p)}"/>`; }
writeFileSync(new URL("wave.svg", out), svg(48, 20, s, 1).replace(' preserveAspectRatio="none"', ' width="48" height="20"'));

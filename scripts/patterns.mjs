// Draws the static line work used behind headers: node scripts/patterns.mjs
import { writeFileSync, mkdirSync } from "node:fs";
const out = new URL("../public/brand/", import.meta.url);
mkdirSync(out, { recursive: true });
const f = (n) => Math.round(n * 10) / 10;
const smooth = (p) => p.slice(1).reduce((d, b, i) => { const a = p[i], z = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 2)]; return `${d}C${f(a[0] + (b[0] - z[0]) / 6)} ${f(a[1] + (b[1] - z[1]) / 6)} ${f(b[0] - (c[0] - a[0]) / 6)} ${f(b[1] - (c[1] - a[1]) / 6)} ${f(b[0])} ${f(b[1])}`; }, `M${f(p[0][0])} ${f(p[0][1])}`);
const svg = (w, h, body, sw) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><g fill="none" stroke="#000" stroke-width="${sw}">${body}</g></svg>\n`;
let s = "";
const N = 26, W = 1400, H = 400;
for (let k = 0; k < N; k++) {
  const ph = (k / N) * Math.PI * 2, p = [];
  for (let i = 0; i <= 84; i++) { const u = i / 84, e = 178 * (0.26 + 0.74 * Math.pow(Math.abs(Math.cos(u * Math.PI * 1.5 + 0.35)), 1.4)); p.push([u * W, H / 2 + e * Math.sin(u * Math.PI * 7 + ph) * (0.72 + 0.28 * Math.cos(u * Math.PI * 11 - ph))]); }
  s += `<path vector-effect="non-scaling-stroke" d="${smooth(p)}"/>`;
}
writeFileSync(new URL("guilloche.svg", out), svg(W, H, s, 0.9));
s = "";
for (let k = 0; k < 6; k++) { const p = []; for (let i = -2; i <= 18; i++) p.push([i * 3, 10 + 8 * Math.sin((i / 16) * Math.PI * 2 + (k / 6) * Math.PI * 2)]); s += `<path d="${smooth(p)}"/>`; }
writeFileSync(new URL("wave.svg", out), svg(48, 20, s, 1).replace(' preserveAspectRatio="none"', ' width="48" height="20"'));

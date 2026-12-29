// Draws the demo hotels as voucher vignettes: one blue ink on pale paper, shaded with ruled lines like an engraving.
// Run: node scripts/art.mjs
import { writeFileSync } from "node:fs";
const INK = "#1d329f", PAPER = "#eef5fe", WHITE = "#fff", LIT = "#f9dd80", TINT = "#c4dcf4";
const W = 960, H = 640, G = 540;
const hotels = [
  ["nakheel", "tower", "arch", "slats"], ["sidra", "block", "lattice", "buttons"], ["suites", "balcony", "flat", "arches"],
  ["wadi", "najdi", "arch", "triangles"], ["murabba", "court", "lattice", "slats"], ["rukn", "balcony", "arch", "arches"],
  ["marsa", "sail", "flat", "buttons"], ["rawdah", "najdi", "lattice", "triangles"], ["qurtubah", "court", "arch", "arches"],
  ["malqa", "tower", "flat", "buttons"], ["yasmin", "block", "arch", "triangles"], ["malaz", "court", "flat", "arches"], ["obhur", "sail", "lattice", "slats"],
];
const r1 = (n) => Math.round(n * 10) / 10;
const line = (d, w = 1.6, e = "") => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" ${e}/>`;
const box = (x, y, w, h, f = WHITE, s = 2.4) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" fill="${f}"${s ? ` stroke="${INK}" stroke-width="${s}"` : ""}/>`;
const poly = (p, f = WHITE, s = 2.4) => `<path d="M${p.map((q) => q.map(r1).join(" ")).join("L")}Z" fill="${f}"${s ? ` stroke="${INK}" stroke-width="${s}"` : ""} stroke-linejoin="miter"/>`;
const arch = (x, y, w, h, f = INK, s = 0) => `<path d="M${r1(x)} ${r1(y + h)}V${r1(y + w / 2)}A${r1(w / 2)} ${r1(w / 2)} 0 0 1 ${r1(x + w)} ${r1(y + w / 2)}V${r1(y + h)}Z" fill="${f}"${s ? ` stroke="${INK}" stroke-width="${s}"` : ""}/>`;
const DEFS = `<defs>${[["h1", 45, 6, 1.3], ["h2", 45, 4, 1.5], ["v1", 0, 7, 1.1], ["v2", 0, 4.5, 1.5], ["g1", 90, 6, 1.3]].map(([id, a, p, w]) => `<pattern id="${id}" width="${p}" height="${p}" patternUnits="userSpaceOnUse" patternTransform="rotate(${a})"><path d="M${w / 2} 0V${p}" stroke="${INK}" stroke-width="${w}"/></pattern>`).join("")}</defs>`;
const svg = (s) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${DEFS}<rect width="${W}" height="${H}" fill="${PAPER}"/>${s}</svg>\n`;
const rnd = (seed) => { let s = seed * 7919 + 13; return () => ((s = (s * 48271) % 2147483647) / 2147483647); };

/** Horizontal rules for the sky, broken wherever a cloud or the sun sits. */
function sky(k) {
  const q = rnd(k), sun = [790 + q() * 70, 84 + q() * 40, 46], cl = [];
  for (let i = 0; i < 3; i++) { const cx = 120 + i * 340 + q() * 90, cy = 70 + q() * 170; cl.push([cx, cy, 96, 17], [cx - 34, cy - 15, 44, 17], [cx + 26, cy - 22, 52, 23]); }
  let d = "";
  for (let y = 26; y < G; y += 7 + (y / G) * 6) {
    let cuts = [];
    for (const [cx, cy, a, b] of [...cl, [sun[0], sun[1], sun[2], sun[2]]]) { const t = 1 - ((y - cy) / b) ** 2; if (t > 0) { const w = a * Math.sqrt(t); cuts.push([cx - w, cx + w]); } }
    cuts.sort((a, b) => a[0] - b[0]);
    let x = 0;
    for (const [a, b] of cuts) { if (a > x) d += `M${r1(x)} ${r1(y)}H${r1(a)}`; x = Math.max(x, b); }
    if (x < W) d += `M${r1(x)} ${r1(y)}H${W}`;
  }
  return line(d, 1, 'opacity=".6"') + `<circle cx="${sun[0]}" cy="${r1(sun[1])}" r="46" fill="${LIT}" stroke="${INK}" stroke-width="2"/>`;
}
function skyline(k) {
  const q = rnd(k + 40); let s = "";
  for (let x = -20; x < W; ) { const w = 50 + q() * 70, h = 70 + q() * 130; s += box(x, G - h, w, h, PAPER, 0) + `<rect x="${r1(x)}" y="${r1(G - h)}" width="${r1(w)}" height="${r1(h)}" fill="url(#v1)" opacity=".75"/>` + line(`M${r1(x)} ${G}V${r1(G - h)}h${r1(w)}V${G}`, 1.4); x += w + (q() > 0.6 ? 14 : 0); }
  return s;
}
function palm(x, y, s, flip = 1) {
  const top = -176; let leaves = "", spines = "", bark = "";
  for (let i = 0; i < 15; i++) bark += `M${-7 + i * 0.12} ${-i * 11.5}l${14 - i * 0.35} -6`;
  for (const [a, len, drop] of [[-172, 88, 52], [-150, 98, 44], [-122, 92, 22], [-92, 84, 6], [-62, 92, 22], [-32, 98, 44], [-8, 88, 52]]) {
    const t = (a * Math.PI) / 180, p1 = [Math.cos(t) * len * 0.55, top + Math.sin(t) * len * 0.75 - 8], p2 = [Math.cos(t) * len, top + Math.sin(t) * len * 0.35 + drop];
    spines += `M0 ${top}Q${r1(p1[0])} ${r1(p1[1])} ${r1(p2[0])} ${r1(p2[1])}`;
    for (let i = 2; i <= 13; i++) { const u = i / 13, m = 1 - u, bx = 2 * m * u * p1[0] + u * u * p2[0], by = m * m * top + 2 * m * u * p1[1] + u * u * p2[1], l = 26 * Math.sin(Math.min(1, u + 0.18) * Math.PI * 0.82) + 5, dir = Math.sign(Math.cos(t)) || 1; leaves += `M${r1(bx)} ${r1(by)}l${r1(dir * 7)} ${r1(l)}M${r1(bx)} ${r1(by)}l${r1(dir * 11)} ${r1(-l * 0.42)}`; }
  }
  return `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})"><path d="M-7 0Q-3 -90 -4 ${top}h8Q6 -90 9 0Z" fill="${WHITE}" stroke="${INK}" stroke-width="2"/>${line(bark, 1.8)}${line(leaves, 2)}${line(spines, 3)}</g>`;
}
/** A window: dark, or lit for the guests who are in. */
let lit = 0.22;
const win = (q, x, y, w, h, arched) => { const f = q() < lit ? LIT : INK; return (arched ? arch(x, y, w, h, f, 1.4) : box(x, y, w, h, f, 1.4)) + (f === INK ? `<path d="M${r1(x + w / 2)} ${r1(y + (arched ? w / 2 : 2))}V${r1(y + h - 1)}" stroke="${WHITE}" stroke-width="1.4"/>` : ""); };
const rows = (q, x, y, c, r, w, h, gx, gy, arched) => { let o = ""; for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) o += win(q, x + i * gx, y + j * gy, w, h, arched); return o; };
/** Front face, a shaded return on the left, and a cornice. */
const mass = (x, y, w, h, d = 56, up = 20) => poly([[x, y], [x - d, y - up], [x - d, y + h], [x, y + h]]) + `<path d="M${x} ${y}L${x - d} ${y - up}V${y + h}H${x}Z" fill="url(#h2)"/>` + box(x, y, w, h) + box(x - 6, y - 14, w + 12, 14) + poly([[x - 6, y - 14], [x - d - 4, y - up - 14], [x - d - 4, y - up], [x - 6, y]], WHITE) + line(`M${x} ${y + 9}h${w}`, 1.4);
const cast = (x, w, h) => `<path d="M${x} ${G}l-${h} 34h${w}l${h} -34Z" fill="url(#h2)" opacity=".85"/>`;
const door = (cx, w, h) => box(cx - w * 0.8, G - h - 26, w * 1.6, 14) + `<path d="M${cx - w * 0.72} ${G - h - 12}h${w * 1.44}" stroke="${INK}" stroke-width="5"/>` + line(`M${cx - w * 0.68} ${G}V${G - h - 12}M${cx + w * 0.68} ${G}V${G - h - 12}`, 5) + arch(cx - w / 2, G - h, w, h, LIT, 2.4) + line(`M${cx} ${G}V${G - h + 4}M${cx - w / 2} ${G - h * 0.45}h${w}`, 2);
const steps = (cx, w) => box(cx - w / 2, G - 4, w, 8) + box(cx - w / 2 - 14, G + 4, w + 28, 8);
const facade = {
  tower: (q) => cast(300, 300, 150) + mass(350, 96, 290, G - 96, 74, 26) + rows(q, 372, 128, 7, 8, 22, 26, 38, 41) + mass(270, 452, 460, G - 452, 50, 12) + rows(q, 292, 478, 4, 1, 26, 42, 40, 0, true) + rows(q, 584, 478, 4, 1, 26, 42, 36, 0, true) + door(500, 62, 62),
  block: (q) => cast(170, 540, 90) + mass(210, 214, 560, G - 214, 66, 20) + rows(q, 236, 248, 5, 4, 28, 38, 40, 62) + rows(q, 556, 248, 5, 4, 28, 38, 40, 62) + mass(444, 150, 96, G - 150, 0, 0) + `<rect x="452" y="172" width="80" height="246" fill="url(#v2)"/>` + line("M452 172h80v246h-80Z", 2) + door(492, 70, 76),
  balcony: (q) => { let s = cast(200, 460, 110) + mass(250, 158, 480, G - 158, 64, 22); for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) if (j < 4 || i < 1 || i > 2) { const x = 274 + i * 112, y = 188 + j * 70; s += win(q, x + 6, y, 30, 40) + win(q, x + 48, y, 30, 40) + box(x - 6, y + 28, 96, 22) + `<rect x="${x - 6}" y="${y + 28}" width="96" height="22" fill="url(#v1)"/>` + `<path d="M${x - 6} ${y + 53}h96l-10 7h-96Z" fill="url(#h2)"/>`; } return s + door(490, 72, 74); },
  najdi: (q) => { const saw = (x, y, n, w = 26, h = 22) => { let d = `M${x} ${y}`; for (let i = 0; i < n; i++) d += `l${w / 2} -${h}l${w / 2} ${h}`; return `<path d="${d}Z" fill="${WHITE}" stroke="${INK}" stroke-width="2.4"/>`; }; const tri = (x, y, n, g = 26) => { let s = ""; for (let i = 0; i < n; i++) s += `<path d="M${x + i * g} ${y}l8 -14l8 14Z" fill="${INK}"/>`; return s; };
    const wall = (x, y, w, h, d = 0) => (d ? poly([[x, y], [x - d, y - 14], [x - d, y + h], [x, y + h]]) + `<path d="M${x} ${y}L${x - d} ${y - 14}V${y + h}H${x}Z" fill="url(#h2)"/>` : "") + box(x, y, w, h);
    return cast(130, 640, 70) + saw(250, 196, 7) + wall(250, 196, 182, 130, 44) + tri(262, 236, 6) + rows(q, 278, 252, 3, 1, 26, 48, 50, 0, true) + saw(160, 304, 25) + wall(160, 304, 650, G - 304, 60) + tri(178, 346, 24) + tri(191, 366, 23) + rows(q, 192, 400, 4, 1, 40, 96, 60, 0, true) + rows(q, 598, 400, 3, 1, 40, 96, 66, 0, true) + saw(440, 276, 6) + wall(440, 276, 156, G - 276) + tri(456, 318, 5) + tri(469, 338, 4) + door(518, 78, 118); },
  court: (q) => { let s = cast(150, 560, 80) + mass(190, 250, 600, G - 250, 60, 18); for (let i = 0; i < 9; i++) if (i < 3 || i > 5) s += arch(212 + i * 64, 404, 44, G - 404, WHITE, 2.4) + `<path d="M${212 + i * 64} ${G}V426A22 22 0 0 1 ${256 + i * 64} 426V${G}Z" fill="url(#h1)"/>` + arch(222 + i * 64, 424, 24, G - 424, q() < lit ? LIT : INK, 1.4); s += line("M190 384h600M190 392h600", 1.6) + rows(q, 216, 286, 3, 1, 36, 62, 64, 0, true) + rows(q, 600, 286, 3, 1, 36, 62, 64, 0, true); s += mass(398, 176, 184, G - 176, 40, 14) + rows(q, 424, 212, 3, 2, 34, 60, 50, 86, true); return s + door(490, 84, 96); },
  sail: (q) => { let s = cast(300, 260, 140); s += `<path d="M352 ${G}V120Q560 170 640 ${G}Z" fill="${WHITE}" stroke="${INK}" stroke-width="2.6"/><path d="M352 ${G}V120L306 102V${G}Z" fill="${WHITE}" stroke="${INK}" stroke-width="2.4"/><path d="M352 ${G}V120L306 102V${G}Z" fill="url(#h2)"/>`; for (let j = 0; j < 10; j++) { const y = 176 + j * 34, u = (y - 120) / (G - 120), right = 352 + 288 * Math.pow(u, 0.52) - 26; s += line(`M352 ${y + 27}H${r1(right + 20)}`, 1.3); for (let x = 370; x + 20 < right; x += 32) s += win(q, x, y, 20, 20); } s += mass(280, 462, 460, G - 462, 46, 12) + rows(q, 300, 486, 4, 1, 26, 36, 40, 0) + rows(q, 580, 486, 4, 1, 26, 36, 38, 0) + door(512, 64, 56); let d = ""; for (let i = 0; i < 6; i++) d += `M0 ${G + 40 + i * 10}q20 -7 40 0t40 0t40 0t40 0t40 0t40 0`; return s; },
};
const street = `<rect y="${G}" width="${W}" height="${H - G}" fill="${WHITE}"/>`;
const kerb = line(`M0 ${G}H${W}`, 2.6) + line(Array.from({ length: 7 }, (_, i) => `M0 ${G + 40 + i * (7 + i)}H${W}`).join(""), 1.2, 'opacity=".7"');
/** Room box in one-point perspective: back wall, floor and ceiling lines. */
function room(bx, by, bw, bh) {
  const fl = [[bx, by + bh], [bx + bw, by + bh], [W, H], [0, H]]; let d = "", t = "";
  for (let i = 0; i <= 12; i++) d += `M${r1(bx + (bw * i) / 12)} ${by + bh}L${r1(-240 + ((W + 480) * i) / 12)} ${H}`;
  for (const u of [0.12, 0.28, 0.5, 0.76]) t += `M0 ${r1(by + bh + (H - by - bh) * u)}H${W}`;
  return box(0, 0, W, H, WHITE, 0) + poly([[0, 0], [bx, by], [bx, by + bh], [0, H]], PAPER) + `<path d="M0 0L${bx} ${by}V${by + bh}L0 ${H}Z" fill="url(#h1)" opacity=".75"/>` + poly([[W, 0], [bx + bw, by], [bx + bw, by + bh], [W, H]], PAPER) + poly(fl, WHITE) + `<g clip-path="inset(0)">${line(d, 1.3)}${line(t, 1.3)}</g>` + box(bx, by, bw, bh, WHITE) + line(`M${bx} ${by + 12}h${bw}`, 1.5);
}
const lattice = (x, y, w, h, s = 22) => { let d = ""; for (let i = 0; i < w / s; i++) for (let j = 0; j < h / s; j++) { const a = x + i * s, b = y + j * s, c = s / 2; if (a + s <= x + w + 1 && b + s <= y + h + 1) d += `M${r1(a + c)} ${r1(b)}L${r1(a + s)} ${r1(b + c)}L${r1(a + c)} ${r1(b + s)}L${r1(a)} ${r1(b + c)}ZM${r1(a + c)} ${r1(b + s * 0.26)}V${r1(b + s * 0.74)}M${r1(a + s * 0.26)} ${r1(b + c)}H${r1(a + s * 0.74)}`; } return box(x, y, w, h, PAPER) + line(d, 1.5); };
const lamp = (x, y, l) => line(`M${x} 0V${y}`, 2) + `<path d="M${x - l} ${y + l * 0.9}Q${x - l} ${y} ${x} ${y}T${x + l} ${y + l * 0.9}Z" fill="${INK}"/><path d="M${x - l * 0.5} ${y + l * 0.9}a${l * 0.5} ${l * 0.42} 0 0 0 ${l} 0Z" fill="${LIT}" stroke="${INK}" stroke-width="1.6"/>`;
const plant = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${line([-70, -48, -24, 0, 24, 48, 70].map((a) => `M0 -44Q${a * 0.4} -120 ${a} ${-150 + Math.abs(a) * 0.9}`).join(""), 3)}${[-70, -48, -24, 0, 24, 48, 70].map((a) => `<path d="M${a * 0.3} -92Q${a * 0.55 - 12} -130 ${a} ${-150 + Math.abs(a) * 0.9}Q${a * 0.75 + 12} -116 ${a * 0.3} -92Z" fill="${INK}"/>`).join("")}<path d="M-26 -48h52l-7 48h-38Z" fill="${WHITE}" stroke="${INK}" stroke-width="2.4"/><path d="M2 -48h24l-7 48h-17Z" fill="url(#h2)"/></g>`;
function lobby(k, back) {
  const q = rnd(k + 90); let s = room(150, 90, 660, 330);
  if (back === "arch") for (let i = 0; i < 3; i++) s += arch(186 + i * 210, 134, 168, 286, PAPER, 2.4) + `<path d="M${186 + i * 210} 420V218A84 84 0 0 1 ${354 + i * 210} 218V420Z" fill="url(#g1)" opacity=".7"/>` + (i === 1 ? "" : palm(270 + i * 210, 420, 1.02));
  if (back === "lattice") s += lattice(180, 122, 176, 264) + lattice(604, 122, 176, 264);
  if (back === "flat") s += box(180, 130, 170, 220, PAPER) + `<rect x="180" y="130" width="170" height="220" fill="url(#g1)" opacity=".7"/>` + line("M265 130V350M180 240H350", 2.4) + box(610, 130, 170, 220, PAPER) + `<rect x="610" y="130" width="170" height="220" fill="url(#g1)" opacity=".7"/>` + line("M695 130V350M610 240H780", 2.4);
  s += box(376, 128, 208, 176, WHITE);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { const x = 384 + i * 32.6, y = 136 + j * 33; s += box(x, y, 28, 28, q() > 0.6 ? PAPER : WHITE, 1.6); if (q() > 0.35) s += line(`M${r1(x + 14)} ${r1(y + 9)}V${r1(y + 21)}m0 -4h4`, 1.8) + `<circle cx="${r1(x + 14)}" cy="${r1(y + 7)}" r="3" fill="none" stroke="${INK}" stroke-width="1.6"/>`; }
  s += `<ellipse cx="480" cy="520" rx="330" ry="22" fill="url(#h2)" opacity=".8"/>` + box(236, 392, 488, 124) + `<rect x="236" y="392" width="488" height="124" fill="url(#v1)" opacity=".55"/>` + box(220, 372, 520, 22);
  for (let i = 0; i < 4; i++) s += box(256 + i * 116, 412, 100, 84, WHITE, 2) + line(`M${306 + i * 116} 418l40 36l-40 36l-40 -36Z`, 1.6);
  s += `<path d="M640 372a24 22 0 0 1 48 0Z" fill="${LIT}" stroke="${INK}" stroke-width="2.4"/><circle cx="664" cy="346" r="4.500" fill="${INK}"/>` + box(300, 336, 54, 36, INK) + line("M327 372v-4M310 372h34", 3);
  return s + lamp(270, 60, 30) + lamp(480, 44, 36) + lamp(690, 60, 30) + plant(92, 560, 1.15) + plant(872, 560, 1.15);
}
function bedroom(k, head) {
  let s = room(130, 80, 700, 350);
  s += box(170, 126, 210, 230, PAPER) + `<rect x="170" y="126" width="210" height="230" fill="url(#g1)" opacity=".55"/>`;
  const q = rnd(k + 7); for (let i = 0; i < 6; i++) { const h = 40 + q() * 90; s += box(174 + i * 34, 356 - h, 34, h, WHITE, 1.4) + `<rect x="${174 + i * 34}" y="${r1(356 - h)}" width="14" height="${r1(h)}" fill="url(#v2)"/>`; }
  s += line("M275 126V356", 4) + box(158, 114, 234, 14) + box(158, 354, 234, 12);
  for (const [x, d] of [[146, 1], [404, -1]]) s += `<path d="M${x} 106h${d * 46}q${d * 8} 130 ${-d * 16} 304h${-d * 30}Z" fill="${WHITE}" stroke="${INK}" stroke-width="2.2"/>` + line([10, 20, 30, 38].map((o) => `M${x + d * o} 106q${d * 4} 140 ${-d * o * 0.35} 300`).join(""), 1.6);
  s += box(120, 98, 310, 8, INK);
  // Bed
  const bx = 470, bw = 330; s += box(bx, 214, bw, 200);
  if (head === "slats") s += `<rect x="${bx}" y="214" width="${bw}" height="150" fill="url(#v1)"/>`;
  if (head === "buttons") for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) s += box(bx + i * 55, 214 + j * 48, 55, 48, WHITE, 1.6) + `<circle cx="${bx + i * 55 + 27.5}" cy="${238 + j * 48}" r="3.500" fill="${INK}"/>`;
  if (head === "arches") for (let i = 0; i < 6; i++) s += arch(bx + 6 + i * 53.5, 228, 48, 150, PAPER, 1.8) + arch(bx + 16 + i * 53.5, 244, 28, 134, WHITE, 1.4);
  if (head === "triangles") for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) s += `<path d="M${bx + 6 + i * 27} ${246 + j * 34}l11 -20l11 20Z" fill="${j % 2 ? "none" : INK}" stroke="${INK}" stroke-width="1.6"/>`;
  s += line(`M${bx} 214h${bw}v200h-${bw}Z`, 2.6) + `<path d="M${bx - 30} 556l24 -170h${bw + 12}l24 170Z" fill="${WHITE}" stroke="${INK}" stroke-width="2.6"/>` + `<path d="M${bx - 24} 512l11 -76h${bw + 26}l11 76Z" fill="${INK}"/>` + line(Array.from({ length: 9 }, (_, i) => `M${bx + 8 + i * 39} 436l${(i - 4) * 2.4} 76`).join(""), 1.4, `style="stroke:${WHITE}"`) + `<path d="M${bx - 30} 556h${bw + 60}v26h-${bw + 60}Z" fill="${WHITE}" stroke="${INK}" stroke-width="2.4"/><path d="M${bx - 30} 556h${bw + 60}v26h-${bw + 60}Z" fill="url(#h2)"/>`;
  for (const x of [bx + 26, bx + 180]) s += `<path d="M${x} 400q-8 -46 14 -52q48 -8 96 0q22 6 14 52q-62 10 -124 0Z" fill="${WHITE}" stroke="${INK}" stroke-width="2.4"/>` + line(`M${x + 14} 392q50 6 98 0M${x + 22} 362q12 8 10 18`, 1.4);
  // Side table and lamp
  s += box(408, 400, 54, 116) + `<path d="M408 400h16v116h-16Z" fill="url(#h2)"/>` + line("M408 440h54M432 420h8M432 462h8", 2) + line("M435 400V352", 4) + `<path d="M412 354l10 -42h26l10 42Z" fill="${LIT}" stroke="${INK}" stroke-width="2.4"/>`;
  // Framed rosette above the bed, a different one in every hotel
  const n = 6 + (k % 6), pts = Array.from({ length: 181 }, (_, i) => { const t = (i / 180) * Math.PI * 2, rr = 24 + 9 * Math.sin(n * t); return [rr * Math.cos(t), rr * Math.sin(t)].map(r1).join(" "); }).join("L");
  s += box(590, 116, 90, 82) + `<g transform="translate(635 157)">${Array.from({ length: 5 }, (_, i) => `<path d="M${pts}Z" fill="none" stroke="${INK}" stroke-width="1" transform="rotate(${r1((360 / n / 5) * i)})"/>`).join("")}</g>`;
  return s;
}
hotels.forEach(([slug, type, back, head], i) => {
  const k = i + 1, q = rnd(k + 3), low = ["najdi", "court"].includes(type);
  const trees = palm(92, G + 14, low ? 1.3 : 1.45) + palm(188, G + 22, 0.95, -1) + palm(872, G + 14, low ? 1.25 : 1.4, -1) + palm(792, G + 24, 0.9);
  writeFileSync(`public/demo/${slug}-1.svg`, svg(sky(k) + skyline(k) + street + kerb + facade[type](q) + steps(type === "tower" ? 500 : type === "sail" ? 512 : type === "najdi" ? 518 : 490, 130) + trees));
  writeFileSync(`public/demo/${slug}-2.svg`, svg(lobby(k, back)));
  writeFileSync(`public/demo/${slug}-3.svg`, svg(bedroom(k, head)));
});
// The About page tells the whole idea with two houses at night: every window lit in one, almost none in the other.
for (const [name, type, share, k] of [["full", "tower", 1, 21], ["free", "court", 0.08, 22]]) {
  lit = share;
  writeFileSync(`public/brand/hotel-${name}.svg`, svg(sky(k) + skyline(k) + street + kerb + facade[type](rnd(k)) + steps(type === "tower" ? 500 : 490, 130) + palm(92, G + 14, 1.4) + palm(872, G + 14, 1.35, -1)));
}

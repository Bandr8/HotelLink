import { rosette } from "@/core/guilloche";
import { cn } from "./cn";

/** Two hotels on one ground, joined by the referral that passes between them. Drawn on a 415-unit square. */
export const MARK = { ink: "#1d329f", link: "#f9dd80", from: "#ffffff", to: "#c4dcf4", ground: "#f6c0c4" };
export const WINDOWS = [[101, 158.5], [101, 222.5], [101, 287], [259.5, 217.5], [259.5, 282]];
const Glyph = () => (
  <><path d="M165.5 110Q216 117 265 147" fill="none" stroke={MARK.link} strokeWidth="17" />
    <rect x="71.5" y="128.5" width="118" height="237" rx="36" fill={MARK.from} /><rect x="229.5" y="188" width="118.5" height="177.5" rx="36" fill={MARK.to} />
    {WINDOWS.map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="59" height="33" rx="16.5" fill={MARK.ink} />)}
    <rect x="71.5" y="346.5" width="276.5" height="19" rx="9.5" fill={MARK.ground} /><circle cx="165.5" cy="110" r="35" fill={MARK.link} /><circle cx="265" cy="147" r="35" fill={MARK.link} /></>
);
/** On navy the drawing stands alone; anywhere else it keeps its navy square, because the first hotel is white. */
export const Mark = ({ className, onInk }: { className?: string; onInk?: boolean }) => (
  <svg viewBox={onInk ? "64 73 292 294" : "0 0 415 415"} className={cn("h-7 w-auto shrink-0", className)} aria-hidden>{!onInk && <rect width="415" height="415" rx="64" fill={MARK.ink} />}<Glyph /></svg>
);
/** The name as outlines, so it is the same drawing on every device and never waits for a font. */
export const WORD = "M3.3 72V69.2L12 65.2V6.8L3.3 2.7V0H23.5L61.3 46V6.8L51.2 2.8V0H78.8V2.8L70.1 6.8V72.8H62.8L20.8 21.9V65.2L30.9 69.2V72ZM104.7 73.8Q98.7 73.8 94.7 70.3Q90.7 66.8 90.7 60.4V28.5L83.1 24.7V21.9L103.9 17.4H107.5L106.3 33.4V54Q106.3 57.9 107.7 60.2Q109 62.5 111.2 63.6Q113.4 64.6 115.8 64.6Q117.5 64.6 119.4 64.2Q121.3 63.8 123.6 62.8V28.5L116.5 24.7V21.9L136.7 17.4H140.3L139.1 33.4V64.5L147.3 66.8V69.7L127.2 73.8H123.6V67Q117.7 70.9 113.2 72.4Q108.7 73.8 104.7 73.8ZM151.1 72V67.9L180.6 23.9H166.3L154.1 39H151.5L154.7 19.1H197.8V23.4L168.4 67.2H184.3L197.3 50.6H200L196.5 72ZM224.7 73.8Q218.7 73.8 214.7 70.3Q210.7 66.8 210.7 60.4V28.5L203.1 24.7V21.9L223.9 17.4H227.5L226.3 33.4V54Q226.3 57.9 227.7 60.2Q229 62.5 231.2 63.6Q233.4 64.6 235.8 64.6Q237.5 64.6 239.4 64.2Q241.3 63.8 243.6 62.8V28.5L236.5 24.7V21.9L256.7 17.4H260.3L259.1 33.4V64.5L267.3 66.8V69.7L247.2 73.8H243.6V67Q237.7 70.9 233.2 72.4Q228.7 73.8 224.7 73.8ZM270.7 72V69.3L277.5 65.1V0.1L269.2 -2.1V-5.2L291 -9.5H294.6L293.2 3.9V65.1L300.7 69.3V72ZM306.7 72V69.2L315.4 65.2V6.8L306.7 2.7V0H341.5V2.8L331.7 6.8V66.5H348.6L361.6 49H365L361.2 72ZM369.2 72V69.3L376 65.1V28.5L368.4 24.6V21.8L388 17.2H391.6V65.1L399.1 69.3V72ZM384.5 11.1Q383.2 11.1 381.5 10.3Q379.7 9.6 378 8.4Q376.3 7.3 375.1 5.9Q374 4.5 374 3.3Q374 2 375 0.4Q375.9 -1.2 377.4 -2.6Q379 -4.1 380.6 -5Q382.2 -6 383.4 -6Q384.6 -6 386.4 -5.3Q388.1 -4.5 389.9 -3.3Q391.6 -2.1 392.7 -0.8Q393.9 0.6 393.9 2Q393.9 3.2 392.9 4.8Q391.8 6.3 390.3 7.8Q388.8 9.2 387.2 10.2Q385.6 11.1 384.5 11.1ZM403.6 72V69.3L410.5 65.1V28.5L402.8 24.6V21.8L422.5 17.2H426.1V24.1Q432.1 20.1 437 18.6Q441.8 17.2 444.6 17.2Q448.9 17.2 452.1 18.8Q455.3 20.4 457.1 23.4Q458.9 26.4 458.9 30.6V65.1L465.8 69.3V72H440.5V69.3L443.3 65.1V37Q443.3 33.1 442 30.8Q440.6 28.5 438.5 27.5Q436.4 26.4 433.9 26.4Q432 26.4 429.9 26.9Q427.9 27.3 426.1 28.2V65.1L431.6 69.3V72ZM469.9 72V69.3L476.7 65.1V0.1L468.4 -2.1V-5.2L490.1 -9.5H493.8L492.4 3.9V43.2L511.8 26L504.8 21.8V19.1H530.1V21.8L521.7 25.8L508.4 36.7L526.1 65.1L532 69.3V72H512.6L497.3 45.5L492.4 49.5V65.1L499.9 69.3V72Z";
/** The mark leads the name in the reading direction: on the right in Arabic, on the left in English. */
export const Logo = ({ light, className }: { light?: boolean; className?: string }) => (
  <span role="img" aria-label="NuzulLink" className={cn("inline-flex h-9 shrink-0 items-center gap-2.5", light ? "text-white" : "text-brand", className)}>
    <Mark onInk={light} className="h-full" /><svg viewBox="3 -10 530 84" className="block h-[56%] w-auto" aria-hidden><path d={WORD} fill="currentColor" /></svg>
  </span>
);

export function Rosette({ seed, className, detail = "full", width = 0.7 }: { seed: string; className?: string; detail?: "seal" | "full"; width?: number }) {
  return (
    <svg viewBox="-104 -104 208 208" className={cn("pointer-events-none", className)} aria-hidden fill="none" stroke="currentColor" strokeWidth={width}>
      {rosette(seed, detail).map((r, k) => { const id = `r${seed.replace(/[^a-zA-Z0-9]/g, "")}${detail[0]}${k}`; return <g key={k}><path id={id} d={r.d} />{Array.from({ length: r.copies - 1 }, (_, i) => <use key={i} href={`#${id}`} transform={`rotate(${(r.step * (i + 1)).toFixed(2)})`} />)}</g>; })}
    </svg>
  );
}
/** The engraved ring printed behind titles: one circle turned about the centre. */
export const Ring = ({ className }: { className?: string }) => (
  <svg viewBox="-100 -100 200 200" className={cn("pointer-events-none", className)} aria-hidden fill="none" stroke="currentColor" strokeWidth={0.5}>
    {Array.from({ length: 56 }, (_, i) => { const a = (i / 56) * Math.PI * 2; return <circle key={i} cx={(41 * Math.cos(a)).toFixed(2)} cy={(41 * Math.sin(a)).toFixed(2)} r="58.5" />; })}
  </svg>
);
/** A hotel's seal: its own rosette around the first letter of its name. */
export function Seal({ seed, name, className }: { seed: string; name: string; className?: string }) {
  const word = name.replace(/^(فندق|منتجع|أجنحة|شقق)\s+/, "").replace(/^(The|Hotel)\s+/i, "").replace(/^ال(?=\S{3})/, "");
  return <span aria-hidden className={cn("relative grid size-12 shrink-0 place-items-center text-brand", className)}><Rosette seed={seed} detail="seal" width={3} className="absolute inset-0 size-full" /><span className="relative font-display text-[1.05em] leading-none font-bold">{word.slice(0, 1)}</span></span>;
}

import { rosette } from "@/core/guilloche";
import { cn } from "./cn";

/** Two hotels held by one voucher: the tear notches of a ticket leave the letter H. */
export const H1 = "M0 0H33V13A15 15 0 0 0 48 28V44A15 15 0 0 0 33 59V72H0Z", H2 = "M96 0H63V13A15 15 0 0 1 48 28V44A15 15 0 0 1 63 59V72H96Z";
const Halves = () => <><path d={H1} fill="var(--color-brass)" /><path d={H2} fill="#fff" /></>;
/** Both halves in one outline, for a single ink: two shapes side by side would show a hairline between them. */
export const H = "M0 0H33V13A15 15 0 0 0 63 13V0H96V72H63V59A15 15 0 0 0 33 59V72H0Z";
export const Mark = ({ className, tone = "ink" }: { className?: string; tone?: "ink" | "copies" }) => (
  <svg viewBox="0 0 96 72" className={cn("h-7 w-auto shrink-0", className)} aria-hidden>{tone === "copies" ? <Halves /> : <path d={H} fill="currentColor" />}</svg>
);
/** The name as outlines, so it is the same drawing on every device and never waits for a font. */
export const WORD = "M4.3 72V69.2L13 65.2V6.8L4.3 2.7V0H37.4V2.8L29.3 6.8V31.4H56.8V6.8L48.8 2.7V0H81.8V2.8L73.1 6.8V65.2L81.8 69.2V72H48.8V69.2L56.8 65.2V37.8H29.3V65.2L37.4 69.2V72ZM113.1 73.8Q105.6 73.8 100.3 70.8Q94.9 67.8 92.1 61.8Q89.2 55.8 89.2 46.8Q89.2 37.6 92.8 31Q96.4 24.4 103.1 20.8Q109.8 17.2 118.9 17.2Q126.4 17.2 131.7 20.2Q137 23.2 139.8 29.3Q142.7 35.3 142.7 44.2Q142.7 53.4 139.1 60Q135.5 66.6 128.9 70.2Q122.3 73.8 113.1 73.8ZM117.8 66.9Q121.2 66.9 123.1 65.3Q125.1 63.7 125.9 59.3Q126.7 54.9 126.7 46.6Q126.7 35.1 123.4 29.5Q120.1 24 114 24Q110.8 24 108.8 25.7Q106.9 27.3 106 31.7Q105.1 36.1 105.1 44.5Q105.1 56 108.6 61.4Q112 66.9 117.8 66.9ZM170.2 73.8Q165.7 73.8 162 72.1Q158.3 70.3 156.3 66.6Q154.2 62.8 154.4 57.1L155.2 24.2H147.3V20.9L167 8.8H170.7L170.5 19.1H175.7L188.4 18.5L186.8 25.2L175.7 24.2H170.5L170 54.4Q169.9 59.7 172.4 62Q174.9 64.4 178.8 64.4Q181.4 64.4 183.4 63.8Q185.4 63.2 187 62.6L188.6 66.2Q186.3 67.7 183.3 69.5Q180.2 71.3 176.9 72.6Q173.5 73.8 170.2 73.8ZM217.2 73.8Q210.2 73.8 204.4 71Q198.6 68.2 195.2 62.3Q191.8 56.4 191.8 47.2Q191.8 39.4 194 33.8Q196.1 28.1 199.9 24.5Q203.6 20.8 208.4 19Q213.2 17.2 218.3 17.2Q225.1 17.2 229.4 19.7Q233.8 22.1 236 26Q238.2 29.9 238.7 34.6Q239.3 39.3 238.5 43.8H206.5Q206.8 51.2 209.3 55.7Q211.8 60.1 215.8 62Q219.8 63.9 224.4 63.9Q228.4 63.9 231.3 63.1Q234.2 62.3 237.5 60.6L239.6 64.4Q234.7 68.2 229 71Q223.3 73.8 217.2 73.8ZM206.5 39.3H224.1Q224.1 33.7 222.7 30.3Q221.4 26.9 219 25.3Q216.6 23.6 213.3 23.6Q211 23.6 209.6 24.8Q208.1 26 207.4 29.4Q206.7 32.7 206.5 39.3ZM245.2 72V69.3L252 65.1V0.1L243.7 -2.1V-5.2L265.4 -9.5H269.1L267.6 3.9V65.1L275.2 69.3V72ZM281.2 72V69.2L289.9 65.2V6.8L281.2 2.7V0H315.9V2.8L306.1 6.8V66.5H323.1L336.1 49H339.5L335.6 72ZM343.6 72V69.3L350.5 65.1V28.5L342.8 24.6V21.8L362.5 17.2H366.1V65.1L373.6 69.3V72ZM358.9 11.1Q357.7 11.1 355.9 10.3Q354.2 9.6 352.5 8.4Q350.8 7.3 349.6 5.9Q348.5 4.5 348.5 3.3Q348.5 2 349.4 0.4Q350.4 -1.2 351.9 -2.6Q353.4 -4.1 355.1 -5Q356.7 -6 357.9 -6Q359.1 -6 360.8 -5.3Q362.6 -4.5 364.3 -3.3Q366 -2.1 367.2 -0.8Q368.4 0.6 368.4 2Q368.4 3.2 367.3 4.8Q366.3 6.3 364.8 7.8Q363.3 9.2 361.6 10.2Q360 11.1 358.9 11.1ZM378.1 72V69.3L384.9 65.1V28.5L377.3 24.6V21.8L396.9 17.2H400.6V24.1Q406.6 20.1 411.4 18.6Q416.2 17.2 419 17.2Q423.3 17.2 426.6 18.8Q429.8 20.4 431.6 23.4Q433.4 26.4 433.4 30.6V65.1L440.2 69.3V72H415V69.3L417.8 65.1V37Q417.8 33.1 416.4 30.8Q415.1 28.5 413 27.5Q410.8 26.4 408.3 26.4Q406.5 26.4 404.4 26.9Q402.3 27.3 400.6 28.2V65.1L406.1 69.3V72ZM444.4 72V69.3L451.2 65.1V0.1L442.8 -2.1V-5.2L464.6 -9.5H468.2L466.8 3.9V43.2L486.2 26L479.2 21.8V19.1H504.6V21.8L496.2 25.8L482.9 36.7L500.6 65.1L506.5 69.3V72H487.1L471.8 45.5L466.8 49.5V65.1L474.3 69.3V72Z", LOCKUP = "translate(120 15.1) scale(.58)";
export const Logo = ({ light, className }: { light?: boolean; className?: string }) => (
  <svg viewBox="0 0 414 72" role="img" aria-label="HotelLink" className={cn("h-7 w-auto shrink-0", light ? "text-white" : "text-brand", className)}>{light ? <Halves /> : <path d={H} fill="currentColor" />}<path d={WORD} transform={LOCKUP} fill="currentColor" /></svg>
);

export function Rosette({ seed, className, detail = "full", width = 0.7 }: { seed: string; className?: string; detail?: "seal" | "full"; width?: number }) {
  return (
    <svg viewBox="-104 -104 208 208" className={cn("pointer-events-none", className)} aria-hidden fill="none" stroke="currentColor" strokeWidth={width}>
      {rosette(seed, detail).map((r, k) => { const id = `r${seed.replace(/[^a-zA-Z0-9]/g, "")}${detail[0]}${k}`; return <g key={k}><path id={id} d={r.d} />{Array.from({ length: r.copies - 1 }, (_, i) => <use key={i} href={`#${id}`} transform={`rotate(${(r.step * (i + 1)).toFixed(2)})`} />)}</g>; })}
    </svg>
  );
}
/** A hotel's seal: its own rosette around the first letter of its name. */
export function Seal({ seed, name, className }: { seed: string; name: string; className?: string }) {
  const word = name.replace(/^(فندق|منتجع|أجنحة|شقق)\s+/, "").replace(/^(The|Hotel)\s+/i, "").replace(/^ال(?=\S{3})/, "");
  return <span aria-hidden className={cn("relative grid size-12 shrink-0 place-items-center text-brand", className)}><Rosette seed={seed} detail="seal" width={3} className="absolute inset-0 size-full" /><span className="relative font-display text-[1.05em] leading-none font-bold">{word.slice(0, 1)}</span></span>;
}

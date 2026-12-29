import type { ReactNode } from "react";
import { cn } from "./cn";
/** Working glyphs only, on a 20-unit grid with square ends, so they sit with ruled lines and not beside them. */
type Props = { className?: string };
const glyph = (d: ReactNode) => ({ className }: Props) => (
  <svg viewBox="0 0 20 20" className={cn("size-5 shrink-0", className)} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" strokeLinejoin="miter" aria-hidden>{d}</svg>
);
export const Check = glyph(<path d="m3.5 10.5 4 4 9-9.5" />);
export const X = glyph(<path d="m4.5 4.5 11 11m0-11-11 11" />);
export const Plus = glyph(<path d="M10 3.5v13M3.5 10h13" />);
export const Minus = glyph(<path d="M4 10h12" />);
export const Menu = glyph(<path d="M2.5 5h15M2.5 10h15M2.5 15h15" />);
export const Search = glyph(<><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" /></>);
export const Bell = glyph(<><path d="M4.5 14.5v-5a5.5 5.5 0 0 1 11 0v5M2.5 14.5h15" /><path d="M8.5 17.5h3" /></>);
export const Exit = glyph(<><path d="M11.5 3H4v14h7.5" /><path d="M9 10h8.5m-3-3 3 3-3 3" /></>);
export const Copy = glyph(<><path d="M7 7h10v10H7z" /><path d="M13 3H3v10" /></>);
export const External = glyph(<><path d="M8.5 4H3.5v12.5H16v-5" /><path d="M11.5 3.5h5v5m0-5-7 7" /></>);
export const Swap = glyph(<path d="M3 7h13.5M13 3.5 16.5 7 13 10.5M17 13H3.5M7 9.5 3.5 13 7 16.5" />);
export const Send = glyph(<path d="M3 10h13.5m-5.5-5.5L16.5 10 11 15.5" />);
export const ChevronLeft = glyph(<path d="m12.5 4-6 6 6 6" />);
export const ChevronRight = glyph(<path d="m7.5 4 6 6-6 6" />);
export const Calendar = glyph(<><path d="M3 5h14v12H3zM3 9h14" /><path d="M7 3v2m6-2v2" /></>);
export const Clock = glyph(<><circle cx="10" cy="10" r="7" /><path d="M10 6v4.5h3.5" /></>);
export const Pin = glyph(<><path d="M10 17.5 4.5 10a6.3 6.3 0 1 1 11 0z" /><circle cx="10" cy="7.5" r="1.4" /></>);
export const Phone = glyph(<path d="M6 2.5h8v15H6zM9 14.8h2" />);
export const Chat = glyph(<path d="M3 3.5h14v10H9l-3.5 3.5v-3.5H3z" />);
export const Photo = glyph(<><path d="M2.5 4h15v12h-15z" /><path d="m3 14.5 4.5-4.5 3 3 2.5-2.5 4 4" /></>);
export const Trash = glyph(<path d="M3 5.5h14M7.5 5V3h5v2M5 6v11h10V6M8.3 9v5m3.4-5v5" />);
export const Locate = glyph(<><circle cx="10" cy="10" r="4.5" /><path d="M10 2v3.5M10 14.5V18M2 10h3.5M14.5 10H18" /></>);
export const Hidden = glyph(<path d="M2.5 6h15v8h-15zM5 14l4-8m2 8 4-8" />);
export const UserPlus = glyph(<><circle cx="8" cy="6.5" r="3" /><path d="M2.5 17v-4h11v4M16 4.5v5M13.5 7h5" /></>);
export const Star = ({ className }: Props) => <svg viewBox="0 0 20 20" className={cn("size-3.5 shrink-0", className)} fill="currentColor" aria-hidden><path d="M10 1.5 12.4 7.6 18.8 8 13.8 12.2 15.4 18.5 10 15 4.6 18.5 6.2 12.2 1.2 8 7.6 7.6Z" /></svg>;
/** Work in progress: a perforation being stamped along. */
export const Spinner = ({ className }: Props) => <svg viewBox="0 0 20 20" className={cn("size-5 shrink-0", className)} fill="currentColor" aria-hidden>{[3, 10, 17].map((x, i) => <circle key={x} cx={x} cy="10" r="2.2" className="beat" style={{ animationDelay: `${i * 0.16}s` }} />)}</svg>;

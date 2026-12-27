import { TZ } from "./dates";
export type Lang = "ar" | "en";
const loc = (l: Lang) => (l === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB");

export const num = (n: number, l: Lang, max = 0) => new Intl.NumberFormat(loc(l), { maximumFractionDigits: max }).format(n);
export function money(halalas: number, l: Lang) {
  const whole = halalas % 100 === 0;
  const s = new Intl.NumberFormat("en-US", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(halalas / 100);
  return l === "ar" ? `\u2066${s}\u2069 ر.س` : `SAR ${s}`;
}
/** Between two facts on one line. */
export const sep = (_: Lang) => " \u25aa ";
/** Arabic writes the sign after the number, which is on its left: the mark keeps it there. */
const sign = (s: string, l: Lang) => (l === "ar" ? `${s}\u200f٪` : `${s}%`);
export const pct = (x: number | null, l: Lang) => (x === null ? "–" : sign(num(x * 100, l, 1), l));
export const day = (d: string, l: Lang, style: "short" | "long" = "short") =>
  new Intl.DateTimeFormat(loc(l), style === "long" ? { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" } : { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(d + "T00:00:00Z"));
export const dateTime = (d: Date | string, l: Lang) => new Intl.DateTimeFormat(loc(l), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: TZ }).format(new Date(d));
export const hour = (d: Date | string, l: Lang) => new Intl.DateTimeFormat(loc(l), { hour: "numeric", hour12: true, timeZone: TZ }).format(new Date(d));
export const monthName = (d: string, l: Lang) => new Intl.DateTimeFormat(loc(l), { month: "short", timeZone: "UTC" }).format(new Date(d + "T00:00:00Z"));

const NOUNS = {
  room: ["غرفة واحدة", "غرفتان", "غرف", "غرفة", "room", "rooms"], night: ["ليلة واحدة", "ليلتان", "ليالٍ", "ليلة", "night", "nights"],
  guest: ["ضيف واحد", "ضيفان", "ضيوف", "ضيفًا", "guest", "guests"], hotel: ["فندق واحد", "فندقان", "فنادق", "فندقًا", "hotel", "hotels"],
  offer: ["عرض واحد", "عرضان", "عروض", "عرضًا", "offer", "offers"], referral: ["إحالة واحدة", "إحالتان", "إحالات", "إحالة", "referral", "referrals"],
  booking: ["حجز واحد", "حجزان", "حجوزات", "حجزًا", "booking", "bookings"], hour: ["ساعة", "ساعتان", "ساعات", "ساعة", "hour", "hours"], minute: ["دقيقة", "دقيقتان", "دقائق", "دقيقة", "minute", "minutes"],
  star: ["نجمة واحدة", "نجمتان", "نجوم", "نجمة", "star", "stars"],
  day: ["يوم", "يومان", "أيام", "يومًا", "day", "days"], request: ["طلب واحد", "طلبان", "طلبات", "طلبًا", "request", "requests"], record: ["سجل واحد", "سجلان", "سجلات", "سجلًا", "record", "records"],
} as const;
export function count(n: number, noun: keyof typeof NOUNS, l: Lang) {
  const w = NOUNS[noun];
  if (l === "en") return `${num(n, l)} ${n === 1 ? w[4] : w[5]}`;
  if (n === 1) return w[0];
  if (n === 2) return w[1];
  const r = n % 100;
  return `${num(n, l)} ${r >= 3 && r <= 10 ? w[2] : w[3]}`;
}
/** "for two nights", with the Arabic dual in its right case. */
export const forNights = (n: number, l: Lang) => (l === "en" ? `for ${count(n, "night", l)}` : n === 1 ? "لليلة واحدة" : n === 2 ? "لليلتين" : `لـ ${count(n, "night", l)}`);
export const km = (x: number, l: Lang) => `${num(x, l, 1)}\u00a0${l === "ar" ? "كم" : "km"}`;
export const duration = (mins: number | null, l: Lang) => (mins === null ? "–" : mins < 90 ? count(Math.max(1, Math.round(mins)), "minute", l) : count(Math.round(mins / 60), "hour", l));
export function until(d: Date | string, l: Lang) {
  const m = Math.round((new Date(d).getTime() - Date.now()) / 60000);
  if (m <= 0) return l === "ar" ? "انتهى" : "ended";
  return m < 90 ? count(m, "minute", l) : m < 2880 ? count(Math.round(m / 60), "hour", l) : count(Math.round(m / 1440), "day", l);
}
/** Terms in one readable phrase, e.g. "10%" or "SAR 60 per room-night". */
export function rate(kind: string, value: number, l: Lang) {
  if (kind === "percentage") return sign(num(value / 100, l, 2), l);
  return `${money(value, l)} ${kind === "fixed_booking" ? (l === "ar" ? "لكل حجز" : "per booking") : l === "ar" ? "لكل ليلة غرفة" : "per room-night"}`;
}

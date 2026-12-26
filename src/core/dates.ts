/** Stay dates are calendar days in Riyadh, stored as YYYY-MM-DD. */
export const TZ = "Asia/Riyadh";
export const today = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now);
export const addDays = (day: string, n: number) => new Date(Date.parse(day + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const nightsBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
/** Check-in is taken as 15:00 Riyadh time (UTC+3, no daylight saving). */
export const checkInMoment = (day: string) => new Date(day + "T15:00:00+03:00");

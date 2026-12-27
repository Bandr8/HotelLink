import { AMENITIES } from "./labels";
import { checkInMoment, today } from "./dates";
import { count, day, hour, type Lang } from "./format";

type Policy = { cancel_policy: string; free_cancel_hours: number; late_cancel_penalty: string };
export function policyText(o: Policy, l: Lang) {
  if (o.cancel_policy === "non_refundable") return l === "ar" ? "غير قابل للاسترداد" : "Non-refundable";
  const late = lateText(o, l);
  const h = o.free_cancel_hours % 24 === 0 && o.free_cancel_hours > 24 ? count(o.free_cancel_hours / 24, "day", l) : count(o.free_cancel_hours, "hour", l);
  return l === "ar" ? `إلغاء مجاني حتى ${h} قبل الوصول، ${late}` : `Free cancellation until ${h} before check-in; ${late}`;
}
/** What cancelling costs once the free period is over, worded for before (`ended` false) and after that moment. */
export function lateText(o: Policy, l: Lang, ended = false) {
  const all = o.late_cancel_penalty === "full";
  if (ended) return l === "ar" ? (all ? "ولا يُسترد المبلغ عند الإلغاء" : "وتُخصم الليلة الأولى عند الإلغاء") : all ? "and nothing is refunded if you cancel" : "and cancelling costs the first night";
  return l === "ar" ? (all ? "وبعدها لا يُسترد المبلغ" : "وبعدها تُخصم الليلة الأولى") : all ? "after that nothing is refunded" : "after that the first night is charged";
}
/** The last moment a guest can cancel for nothing, as a day and an hour. Null when the stay is not refundable. */
export function freeUntil(o: Policy, checkIn: string, l: Lang) {
  if (o.cancel_policy === "non_refundable") return null;
  const at = new Date(checkInMoment(checkIn).getTime() - o.free_cancel_hours * 36e5);
  return { at, day: day(today(at), l), hour: hour(at, l), past: at.getTime() < Date.now() };
}
export function freeUntilText(o: Policy, checkIn: string, l: Lang) {
  const f = freeUntil(o, checkIn, l);
  if (!f) return l === "ar" ? "غير قابل للاسترداد" : "Non-refundable";
  if (f.past) return l === "ar" ? "انتهت مهلة الإلغاء المجاني" : "The free cancellation period has ended";
  return l === "ar" ? `إلغاء مجاني حتى ${f.day}، الساعة ${f.hour}` : `Free cancellation until ${f.day}, ${f.hour}`;
}
/** What the price covers, in one short line. */
export function includesText(o: { breakfast: string; includes: string[] }, l: Lang) {
  const list = [o.breakfast === "included" && (l === "ar" ? "إفطار" : "Breakfast"), ...o.includes.map((k) => AMENITIES[k]?.[l])].filter(Boolean);
  return list.length ? list.join(l === "ar" ? "، " : ", ") : l === "ar" ? "الغرفة فقط" : "Room only";
}

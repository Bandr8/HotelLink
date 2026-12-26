import type { Lang } from "./format";
import { count } from "./format";
export function policyText(o: { cancel_policy: string; free_cancel_hours: number; late_cancel_penalty: string }, l: Lang) {
  if (o.cancel_policy === "non_refundable") return l === "ar" ? "غير قابل للاسترداد" : "Non-refundable";
  const late = o.late_cancel_penalty === "full" ? (l === "ar" ? "وبعدها لا يُسترد المبلغ" : "after that nothing is refunded") : l === "ar" ? "وبعدها تُخصم الليلة الأولى" : "after that the first night is charged";
  const h = o.free_cancel_hours % 24 === 0 && o.free_cancel_hours > 24 ? count(o.free_cancel_hours / 24, "day", l) : count(o.free_cancel_hours, "hour", l);
  return l === "ar" ? `إلغاء مجاني حتى ${h} قبل الوصول، ${late}` : `Free cancellation until ${h} before check-in; ${late}`;
}

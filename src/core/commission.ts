import { fail } from "./util";

export type RateKind = "percentage" | "fixed_booking" | "fixed_room_night";
export type Terms = {
  commission_kind: RateKind; commission_value: number;
  fee_kind: RateKind; fee_value: number;
  base: "gross" | "net_of_vat"; eligible_on: "payment" | "completion"; eligibility_days: number;
};
export type Split = { base: number; commission: number; fee: number; net: number };

export const vatIncluded = (total: number, vatBps: number) => total - Math.round((total * 10000) / (10000 + vatBps));

function rate(kind: RateKind, value: number, base: number, rooms: number, nights: number) {
  if (kind === "percentage") return Math.round((base * value) / 10000);
  return kind === "fixed_booking" ? value : value * rooms * nights;
}

/** The only place where a booking amount is split. All values in halalas, and the parts always add up to the total. */
export function splitBooking(t: Terms, total: number, rooms: number, nights: number, vatBps: number): Split {
  const base = t.base === "gross" ? total : total - vatIncluded(total, vatBps);
  const commission = rate(t.commission_kind, t.commission_value, base, rooms, nights);
  const fee = rate(t.fee_kind, t.fee_value, base, rooms, nights);
  if (commission < 0 || fee < 0 || commission + fee > total)
    fail("agreement_exceeds_booking", "اتفاقية العمولة تتجاوز قيمة الحجز. راجع إدارة المنصة قبل إرسال العرض.", "The commission agreement exceeds the booking value. Contact the platform before sending this offer.");
  return { base, commission, fee, net: total - commission - fee };
}

/** Rejects terms that could never be commercially valid. `maxBps` caps combined percentages. */
export function checkTerms(t: Terms, maxBps: number) {
  for (const v of [t.commission_value, t.fee_value]) if (!Number.isInteger(v) || v < 0) fail("bad_terms", "قيم العمولة يجب أن تكون أرقامًا موجبة.", "Commission values must be positive numbers.");
  const pct = (t.commission_kind === "percentage" ? t.commission_value : 0) + (t.fee_kind === "percentage" ? t.fee_value : 0);
  if (pct > maxBps) fail("terms_over_cap", `مجموع النسب ${pct / 100}% يتجاوز الحد المسموح ${maxBps / 100}%.`, `Combined rates of ${pct / 100}% exceed the ${maxBps / 100}% cap.`);
}

/** What a cancelled guest gets back under the offer's own policy. */
export function refundDue(o: { cancel_policy: string; free_cancel_hours: number; late_cancel_penalty: string; price_per_night: number; rooms: number; total: number }, checkIn: Date, now: Date) {
  if (o.cancel_policy === "non_refundable") return 0;
  if (now.getTime() <= checkIn.getTime() - o.free_cancel_hours * 36e5) return o.total;
  return o.late_cancel_penalty === "full" ? 0 : Math.max(0, o.total - o.price_per_night * o.rooms);
}

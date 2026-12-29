import { fail } from "./util";

export type RateKind = "percentage" | "fixed_booking" | "fixed_room_night";
export type Terms = {
  commission_kind: RateKind; commission_value: number;
  fee_kind: RateKind; fee_value: number;
  /** What the guest saves. Paid for by the hosting hotel, out of its own price. */
  discount_kind: RateKind; discount_value: number;
  base: "gross" | "net_of_vat"; eligible_on: "payment" | "completion"; eligibility_days: number;
};
export type Split = { base: number; commission: number; fee: number; net: number };

export const vatIncluded = (total: number, vatBps: number) => total - Math.round((total * 10000) / (10000 + vatBps));

function rate(kind: RateKind, value: number, base: number, rooms: number, nights: number) {
  if (kind === "percentage") return Math.round((base * value) / 10000);
  return kind === "fixed_booking" ? value : value * rooms * nights;
}

/** What the agreement takes off for the guest. Nothing comes off an offer priced above the hotel's own registered price, so a raised price can never pass for a discount. */
export function guestDiscount(t: Terms, price: number, listPrice: number, rooms: number, nights: number) {
  if (!t.discount_value || price > listPrice) return 0;
  return rate(t.discount_kind, t.discount_value, price * rooms * nights, rooms, nights);
}

/**
 * The only place where a booking amount is split. All values in halalas. Rates apply to the offered price before the guest's discount,
 * so the referring hotel loses nothing to it, and commission + fee + net always equals what the guest pays.
 */
export function splitBooking(t: Terms, total: number, rooms: number, nights: number, vatBps: number, discount = 0): Split {
  const base = t.base === "gross" ? total : total - vatIncluded(total, vatBps);
  const commission = rate(t.commission_kind, t.commission_value, base, rooms, nights);
  const fee = rate(t.fee_kind, t.fee_value, base, rooms, nights);
  if (commission < 0 || fee < 0 || discount < 0 || discount >= total || commission + fee + discount > total)
    fail("agreement_exceeds_booking", "العمولة والرسوم والخصم تتجاوز قيمة الحجز. راجع إدارة المنصة قبل إرسال العرض.", "The commission, fee and discount exceed the booking value. Contact the platform before sending this offer.");
  return { base, commission, fee, net: total - discount - commission - fee };
}

/** Rejects terms that could never be commercially valid. `maxBps` caps combined percentages. */
export function checkTerms(t: Terms, maxBps: number) {
  for (const v of [t.commission_value, t.fee_value, t.discount_value]) if (!Number.isInteger(v) || v < 0) fail("bad_terms", "قيم العمولة والرسوم والخصم يجب أن تكون أرقامًا موجبة.", "Commission, fee and discount values must be positive numbers.");
  const pct = ([[t.commission_kind, t.commission_value], [t.fee_kind, t.fee_value], [t.discount_kind, t.discount_value]] as const).reduce((n, [k, v]) => n + (k === "percentage" ? v : 0), 0);
  if (pct > maxBps) fail("terms_over_cap", `مجموع النسب ${pct / 100}% يتجاوز الحد المسموح ${maxBps / 100}%.`, `Combined rates of ${pct / 100}% exceed the ${maxBps / 100}% cap.`);
}

/** What a cancelled guest gets back out of what they paid, under the offer's own policy. */
export function refundDue(o: { cancel_policy: string; free_cancel_hours: number; late_cancel_penalty: string; nights: number }, paid: number, checkIn: Date, now: Date) {
  if (o.cancel_policy === "non_refundable") return 0;
  if (now.getTime() <= checkIn.getTime() - o.free_cancel_hours * 36e5) return paid;
  return o.late_cancel_penalty === "full" ? 0 : paid - Math.round(paid / o.nights);
}

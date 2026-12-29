import { z } from "zod";
import type { Database, Db } from "./db";
import { adminActor, audit, byUser, fail, getSettings, hotelActor, mustUuid, notFound, rateLimit, SYSTEM, type Actor, type By } from "./core";
import { notify, queueEmail } from "./notify";
import { linkFromToken } from "./links";
import { closeOffers, closeRecipients } from "./referrals";
import { freeRooms } from "./offers";
import { getProvider } from "./payments";
import type { ProviderResult } from "./payments/types";
import { refundDue, splitBooking, vatIncluded } from "@/core/commission";
import { checkInMoment, today } from "@/core/dates";
import { makeCode } from "@/core/codes";
import { saPhone } from "./hotels";

const GRACE_MS = 10 * 60_000;
const PENDING_HOURS = 2;
const LIVE_PAID = ["paid", "confirmed"];
const GUEST = (name: string): By => ({ type: "guest", name });

const event = (q: Db, id: string, status: string, note: string | null = null) => q.query("insert into booking_events(booking_id,status,note) values ($1,$2,$3)", [id, status, note]);
const lock = async (q: Db, id: string) => (await q.one("select * from bookings where id=$1 for update", [mustUuid(id)])) ?? notFound();
const setAvailability = (q: Db, offerId: string, until: string) =>
  q.query("update availability_confirmations set valid_until=$2, released_at=null where id=(select availability_id from hotel_offers where id=$1)", [offerId, until]);
const release = (q: Db, offerId: string) => q.query("update availability_confirmations set released_at=now() where released_at is null and id=(select availability_id from hotel_offers where id=$1)", [offerId]);
const stayEnd = (b: any) => `${b.check_out}T12:00:00+03:00`;

// ---------- Guest side ----------

const selectInput = z.object({
  offer_id: z.string(), name: z.string().trim().min(3).max(120), phone: z.union([z.literal(""), saPhone]).default(""), email: z.union([z.literal(""), z.email().max(200)]).default(""),
  note: z.string().trim().max(300).default(""), accept: z.literal(true),
});

/** Guest accepts the recommended offer. The number the hotel wrote down is used unless they type another. Safe to repeat: the same live choice returns the same booking. */
export async function selectOffer(d: Database, token: string, raw: unknown) {
  const link = await linkFromToken(d, token);
  await rateLimit(d, `select:${link.id}`, 20, 3600);
  const v = selectInput.parse(raw);
  const s = await getSettings(d);
  return d.tx(async (q) => {
    const r = await q.one("select * from referral_requests where id=$1 for update", [link.referral_id]);
    if (link.revoked_at || new Date(link.expires_at) <= new Date()) fail("link_expired", "انتهت صلاحية الرابط. اطلب رابطًا جديدًا من الفندق.", "This link has expired. Ask the hotel for a new one.");
    if (r.status !== "sent_to_guest" || r.check_in < today()) fail("not_bookable", "لم يعد هذا الطلب متاحًا للحجز.", "This request is no longer available to book.");
    const live = await q.one("select * from bookings where referral_id=$1 and status not in ('cancelled','refunded') for update", [r.id]);
    if (live && live.offer_id === v.offer_id) return live.id as string;
    if (live) {
      if (!["pending_availability", "awaiting_payment"].includes(live.status)) fail("already_booked", "يوجد حجز مدفوع لهذا الطلب.", "This request already has a paid booking.");
      await endUnpaid(q, live, "guest", "changed_offer");
    }
    const o = await q.one("select o.*, ac.confirmed_at from hotel_offers o join availability_confirmations ac on ac.id=o.availability_id where o.id=$1 and o.referral_id=$2 and o.shared for update of o", [mustUuid(v.offer_id), r.id]);
    if (!o || o.status !== "active" || new Date(o.expires_at) <= new Date()) return fail("offer_unavailable", "انتهى هذا العرض أو سُحب. اختر عرضًا آخر.", "This offer has expired or was withdrawn. Choose another one.");
    const h = await q.one("select status from hotels where id=$1", [o.hotel_id]);
    if (h.status !== "verified") fail("offer_unavailable", "هذا العرض غير متاح الآن.", "This offer is not available now.");
    const ready = !!o.confirmed_at;
    const hold = new Date(ready ? Math.min(Date.now() + s.payment_window_minutes * 60_000, Date.parse(o.expires_at)) : Date.now() + PENDING_HOURS * 36e5);
    const status = ready ? "awaiting_payment" : "pending_availability";
    const b = await q.one(
      `insert into bookings(code,referral_id,offer_id,referring_hotel_id,receiving_hotel_id,guest_name,guest_phone,guest_email,guest_note,rooms,room_type_id,check_in,check_out,total,vat_rate_bps,vat_amount,status,hold_expires_at,terms_accepted_at,terms_version,discount_amount)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,now(),$19,$20) returning id, code`,
      [makeCode("BK"), r.id, o.id, r.hotel_id, o.hotel_id, v.name, v.phone || (await q.one("select phone from guests where id=$1", [r.guest_id])).phone, v.email || null, v.note, o.rooms, o.room_type_id, r.check_in, r.check_out, o.guest_total, s.vat_rate_bps, vatIncluded(o.guest_total, s.vat_rate_bps), status, hold.toISOString(), s.terms_version, o.discount_amount]);
    await q.query("update hotel_offers set status='accepted', updated_at=now() where id=$1", [o.id]);
    await q.query("update guests set name=$2 where id=$1 and name=''", [r.guest_id, v.name]);
    if (ready) await setAvailability(q, o.id, new Date(hold.getTime() + GRACE_MS).toISOString());
    await event(q, b.id, status);
    await notify(q, o.hotel_id, ready ? "offer_selected" : "offer_needs_confirmation", { code: b.code }, `/app/bookings/${b.id}`, "booking.view");
    await audit(q, GUEST(v.name), "booking.created", "booking", b.id, { code: b.code, referral: r.code, total: o.guest_total, discount: o.discount_amount });
    return b.id as string;
  });
}

/** Ends an unpaid booking and puts its offer back on the table when it is still valid. */
async function endUnpaid(q: Db, b: any, by: string, reason: string) {
  await q.query("update payments set status='failed', failure_code=$2, settled_at=now() where booking_id=$1 and status='initiated'", [b.id, "booking_ended"]);
  await q.query("update bookings set status='cancelled', cancelled_at=now(), cancelled_by=$2, cancel_reason=$3, updated_at=now() where id=$1", [b.id, by, reason]);
  await event(q, b.id, "cancelled", reason);
  const back = reason !== "hotel_unavailable";
  const o = await q.one("update hotel_offers set status = case when not $2 then 'withdrawn' when expires_at > now() then 'active' else 'expired' end, updated_at=now() where id=$1 returning status, expires_at", [b.offer_id, back]);
  if (o.status === "active") await setAvailability(q, b.offer_id, new Date(o.expires_at).toISOString());
  else await release(q, b.offer_id);
}

export async function guestBooking(q: Db, token: string, bookingId: string) {
  const link = await linkFromToken(q, token);
  const b = await q.one("select * from bookings where id=$1 and referral_id=$2", [mustUuid(bookingId), link.referral_id]);
  return b ?? notFound();
}

export async function startPayment(d: Database, token: string, bookingId: string, origin: string): Promise<string> {
  await guestBooking(d, token, bookingId);
  await rateLimit(d, `pay:${bookingId}`, 15, 3600);
  const provider = getProvider();
  const step = await d.tx(async (q) => {
    const b = await lock(q, bookingId);
    if (LIVE_PAID.includes(b.status) || b.status === "completed") fail("already_paid", "هذا الحجز مدفوع بالفعل. لن يُخصم المبلغ مرة أخرى.", "This booking is already paid. You will not be charged again.");
    if (b.status !== "awaiting_payment") fail("not_payable", "لا يمكن الدفع لهذا الحجز الآن.", "This booking cannot be paid now.");
    if (new Date(b.hold_expires_at) <= new Date()) fail("hold_expired", "انتهت مهلة الدفع. اختر عرضًا من جديد.", "The payment window has ended. Choose an offer again.");
    const open = await q.one("select * from payments where booking_id=$1 and status='initiated'", [b.id]);
    if (open?.checkout_url) return { url: open.checkout_url as string };
    if (open && Date.now() - new Date(open.created_at).getTime() < 60_000) fail("payment_in_progress", "طلب الدفع قيد التجهيز. انتظر لحظات.", "The payment is being prepared. Wait a moment.");
    if (open) await q.query("update payments set status='failed', failure_code='not_started', settled_at=now() where id=$1", [open.id]);
    const p = await q.one("insert into payments(booking_id,provider,mode,amount) values ($1,$2,$3,$4) returning id", [b.id, provider.id, provider.mode, b.total]);
    return { paymentId: p.id as string, b };
  });
  if (step.url) return step.url;
  try {
    const page = `${origin}/b/${token}`;
    const c = await provider.createCheckout({
      paymentId: step.paymentId!, amount: step.b.total, description: `NuzulLink ${step.b.code}`, returnUrl: `${page}/confirmation`, backUrl: page,
      webhookUrl: `${origin}/api/payments/webhook/${provider.id}`, expiresAt: new Date(step.b.hold_expires_at),
    });
    await d.query("update payments set checkout_ref=$2, checkout_url=$3 where id=$1", [step.paymentId, c.checkoutRef, c.url]);
    return c.url;
  } catch (e) {
    console.error("checkout failed", e);
    await d.query("update payments set status='failed', failure_code='provider_unreachable', settled_at=now() where id=$1", [step.paymentId]);
    return fail("provider_unreachable", "تعذر فتح صفحة الدفع. لم يُخصم أي مبلغ، أعد المحاولة.", "The payment page could not be opened. Nothing was charged. Try again.");
  }
}

/**
 * Single entry point for payment outcomes (webhook, return page or sandbox). Idempotent by provider event and by payment state.
 * Money that arrives for a booking that can no longer take it is sent straight back.
 */
export async function settlePayment(d: Database, providerId: string, r: ProviderResult) {
  if (r.outcome === "pending") return "pending";
  const found = await d.one("select id, booking_id from payments where provider=$1 and checkout_ref=$2", [providerId, r.checkoutRef]);
  if (!found) return notFound();
  const res = await d.tx(async (q) => {
    const b = await lock(q, found.booking_id);
    const p = await q.one("select * from payments where id=$1 for update", [found.id]);
    const fresh = await q.query("insert into payment_events(provider,event_id,payment_id,outcome) values ($1,$2,$3,$4) on conflict do nothing returning event_id", [providerId, r.eventId, p.id, r.outcome]);
    if (!fresh.length) return { result: "duplicate" as const };
    const by: By = { type: "provider", name: providerId };
    if (r.outcome === "failed") {
      if (p.status !== "initiated") return { result: "ignored" as const };
      await q.query("update payments set status='failed', failure_code=$2, method=$3, card_last4=$4, settled_at=now() where id=$1", [p.id, r.failure, r.method, r.last4]);
      await notify(q, b.referring_hotel_id, "payment_failed", { code: b.code }, `/app/bookings/${b.id}`, "booking.view");
      await audit(q, by, "payment.failed", "payment", p.id, { booking: b.code, code: r.failure });
      return { result: "failed" as const };
    }
    if (!["initiated", "failed"].includes(p.status)) return { result: "ignored" as const };
    if (r.amount !== p.amount || r.currency !== p.currency) {
      await audit(q, by, "payment.amount_mismatch", "payment", p.id, { expected: p.amount, got: r.amount, currency: r.currency });
      return { result: "mismatch" as const };
    }
    if (b.status !== "awaiting_payment") {
      await q.query("update payments set status='failed', failure_code='arrived_too_late', provider_ref=$2, method=$3, card_last4=$4, settled_at=now() where id=$1", [p.id, r.providerRef, r.method, r.last4]);
      const rf = await q.one("insert into refunds(payment_id,booking_id,amount,reason) values ($1,$2,$3,'late_or_duplicate_payment') returning id", [p.id, b.id, p.amount]);
      await audit(q, by, "payment.returned", "payment", p.id, { booking: b.code });
      return { result: "returned" as const, refundId: rf.id as string };
    }
    await q.query("update payments set status='succeeded', failure_code=null, provider_ref=$2, method=$3, card_last4=$4, settled_at=now() where id=$1", [p.id, r.providerRef, r.method, r.last4]);
    await q.query("update bookings set status='paid', updated_at=now() where id=$1", [b.id]);
    await event(q, b.id, "paid");
    await createCommission(q, b);
    await audit(q, by, "payment.succeeded", "payment", p.id, { booking: b.code, amount: p.amount, mode: p.mode });
    // Rooms were confirmed by the hotel for this window, so payment confirms the booking. If the window lapsed, the hotel confirms again.
    if (Date.now() <= new Date(b.hold_expires_at).getTime() + GRACE_MS) await confirmTx(q, b, null);
    else {
      await setAvailability(q, b.offer_id, stayEnd(b));
      await notify(q, b.receiving_hotel_id, "booking_paid", { code: b.code }, `/app/bookings/${b.id}`, "booking.manage");
    }
    return { result: "succeeded" as const };
  });
  if ("refundId" in res && res.refundId) await runRefund(d, res.refundId);
  return res.result;
}

/** Pulls the state of an open payment from the gateway, for providers that support it. */
export async function syncPayment(d: Database, bookingId: string) {
  const p = await d.one("select * from payments where booking_id=$1 and status='initiated' and checkout_ref is not null and provider <> 'sandbox'", [bookingId]);
  if (p) await settlePayment(d, p.provider, await getProvider(p.provider).fetchResult(p.checkout_ref)).catch((e) => console.error("payment sync", e));
}

async function confirmTx(q: Db, b: any, userId: string | null) {
  await q.query("update bookings set status='confirmed', confirmed_at=now(), confirmed_by=$2, updated_at=now() where id=$1", [b.id, userId]);
  await setAvailability(q, b.offer_id, stayEnd(b));
  await event(q, b.id, "confirmed");
  const r = await q.one("update referral_requests set status='booked', closed_at=now(), updated_at=now() where id=$1 returning id, code", [b.referral_id]);
  await closeOffers(q, b.referral_id, "rejected", b.offer_id);
  await closeRecipients(q, r, b.receiving_hotel_id);
  await q.query("update booking_links set expires_at = greatest(expires_at, $2::timestamptz + interval '30 days') where referral_id=$1 and revoked_at is null", [b.referral_id, stayEnd(b)]);
  for (const h of [b.referring_hotel_id, b.receiving_hotel_id]) await notify(q, h, "booking_confirmed", { code: b.code }, `/app/bookings/${b.id}`, "booking.view");
  if (b.guest_email) {
    const h = await q.one("select name_ar, name_en, address, phone from hotels where id=$1", [b.receiving_hotel_id]);
    await queueEmail(q, b.guest_email, `تأكيد الحجز ${b.code}`, `تأكد حجزك ${b.code} في ${h.name_ar}\nالوصول ${b.check_in}، المغادرة ${b.check_out}\n${h.address}\n${h.phone}\n\nYour booking ${b.code} at ${h.name_en} is confirmed.`);
  }
}

// ---------- Commission records ----------

async function createCommission(q: Db, b: any) {
  const o = await q.one("select * from hotel_offers where id=$1", [b.offer_id]);
  const s = splitBooking(o.terms, b.total + b.discount_amount, o.rooms, o.nights, b.vat_rate_bps, b.discount_amount);
  const at = o.terms.eligible_on === "payment" ? new Date(Date.now() + o.terms.eligibility_days * 864e5).toISOString() : null;
  await q.query(
    `insert into commissions(code,booking_id,referral_id,referring_hotel_id,receiving_hotel_id,agreement_id,terms,booking_amount,commission_amount,platform_fee,receiving_net,eligible_at)
     values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12)`,
    [makeCode("CM"), b.id, b.referral_id, b.referring_hotel_id, b.receiving_hotel_id, o.agreement_id, JSON.stringify(o.terms), b.total, s.commission, s.fee, s.net, at]);
}
/** A refunded booking earns nothing. Unsettled records are cancelled; settled ones get an equal negative adjustment. */
async function voidCommission(q: Db, b: any, reason: string, retained: number) {
  const c = await q.one("select * from commissions where booking_id=$1 and kind='referral' for update", [b.id]);
  if (!c) return;
  const adj = (amount: number, commission: number, fee: number) =>
    q.query(`insert into commissions(code,kind,booking_id,referral_id,referring_hotel_id,receiving_hotel_id,agreement_id,terms,booking_amount,commission_amount,platform_fee,receiving_net,status,eligible_at,cancel_reason)
             values ($1,'adjustment',$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,'eligible',now(),$12)`,
      [makeCode("CM"), b.id, c.referral_id, c.referring_hotel_id, c.receiving_hotel_id, c.agreement_id, JSON.stringify(c.terms), amount, commission, fee, amount - commission - fee, reason]);
  if (c.settlement_id || c.payout_settlement_id) await adj(-c.booking_amount, -c.commission_amount, -c.platform_fee);
  else await q.query("update commissions set status='cancelled', cancel_reason=$2 where id=$1", [c.id, reason]);
  // A cancellation penalty belongs to the hosting hotel; no referral commission or fee is taken from it.
  if (retained > 0) await adj(retained, 0, 0);
}

// ---------- Cancellation and refunds ----------

type CancelKind = "guest_request" | "hotel_fault" | "no_show" | "platform";

async function cancelTx(q: Db, b: any, by: By, kind: CancelKind, reason: string, forceAmount?: number): Promise<string | null> {
  if (["pending_availability", "awaiting_payment"].includes(b.status)) {
    await endUnpaid(q, b, by.type === "guest" ? "guest" : by.name, kind === "hotel_fault" ? "hotel_unavailable" : reason || kind);
    await tellBoth(q, b, "booking_cancelled");
    await audit(q, by, "booking.cancelled", "booking", b.id, { code: b.code, kind });
    return null;
  }
  const done = b.status === "completed";
  if (!LIVE_PAID.includes(b.status) && !(done && kind === "platform")) fail("bad_state", "لا يمكن إلغاء هذا الحجز.", "This booking cannot be cancelled.");
  const o = await q.one("select * from hotel_offers where id=$1", [b.offer_id]);
  const amount = forceAmount ?? (kind === "hotel_fault" || kind === "platform" ? b.total : refundDue(o, b.total, checkInMoment(b.check_in), new Date()));
  await q.query("update bookings set status='cancelled', cancelled_at=now(), cancelled_by=$2, cancel_reason=$3, updated_at=now() where id=$1", [b.id, by.type === "guest" ? "guest" : by.name, reason || kind]);
  await event(q, b.id, "cancelled", kind);
  await release(q, b.offer_id);
  await q.query("update hotel_offers set status=$2, updated_at=now() where id=$1", [b.offer_id, kind === "hotel_fault" ? "withdrawn" : "rejected"]);
  await voidCommission(q, b, kind, b.total - amount);
  // If the hotel backed out, the referral reopens so the guest can still be placed elsewhere.
  const reopen = kind === "hotel_fault" && b.check_in >= today();
  await q.query("update referral_requests set status=$2, closed_at=case when $3 then null else now() end, offers_deadline=case when $3 then now() + interval '24 hours' else offers_deadline end, cancel_reason=$4, updated_at=now() where id=$1", [b.referral_id, reopen ? "searching" : "cancelled", reopen, reopen ? null : kind]);
  await q.query("update referral_recipients set status='closed' where referral_id=$1 and hotel_id=$2", [b.referral_id, b.receiving_hotel_id]);
  await tellBoth(q, b, "booking_cancelled");
  await audit(q, by, "booking.cancelled", "booking", b.id, { code: b.code, kind, refund: amount });
  if (amount <= 0) return null;
  const p = await q.one("select id from payments where booking_id=$1 and status='succeeded' for update", [b.id]);
  return (await q.one("insert into refunds(payment_id,booking_id,amount,reason,created_by) values ($1,$2,$3,$4,$5) returning id", [p.id, b.id, amount, kind, by.type === "user" ? by.id : null])).id;
}
const tellBoth = async (q: Db, b: any, type: string) => {
  for (const h of [b.referring_hotel_id, b.receiving_hotel_id]) await notify(q, h, type, { code: b.code }, `/app/bookings/${b.id}`, "booking.view");
};

/** Talks to the gateway outside any transaction, then records the outcome. A failed refund stays visible and can be retried. */
export async function runRefund(d: Database, refundId: string) {
  const r = await d.one("select rf.*, p.provider, p.provider_ref payment_ref, p.amount paid from refunds rf join payments p on p.id=rf.payment_id where rf.id=$1 and rf.status='pending'", [refundId]);
  if (!r) return;
  let ref: string | null = null;
  try {
    ref = (await getProvider(r.provider).refund({ providerRef: r.payment_ref, amount: r.amount, refundId })).ref;
  } catch (e) {
    console.error("refund failed", e);
  }
  await d.tx(async (q) => {
    const b = await lock(q, r.booking_id);
    const u = await q.query("update refunds set status=$2, provider_ref=$3, settled_at=now() where id=$1 and status='pending' returning id", [refundId, ref ? "succeeded" : "failed", ref]);
    if (!u.length) return;
    if (ref) {
      await q.query("update payments set status=$2 where id=$1", [r.payment_id, r.amount >= r.paid ? "refunded" : "partially_refunded"]);
      if (b.status === "cancelled" && r.reason !== "late_or_duplicate_payment") {
        await q.query("update bookings set status='refunded', updated_at=now() where id=$1", [b.id]);
        await event(q, b.id, "refunded");
        await tellBoth(q, b, "refund_done");
      }
    } else await notify(q, null, "refund_failed", { code: b.code }, "/admin/bookings?status=cancelled", "admin.refunds");
    await audit(q, { type: "provider", name: r.provider }, ref ? "refund.succeeded" : "refund.failed", "refund", refundId, { booking: b.code, amount: r.amount });
  });
}
export async function retryRefund(d: Database, a: Actor, refundId: string) {
  adminActor(a, "admin.refunds");
  const u = await d.query("update refunds set status='pending' where id=$1 and status='failed' returning id", [mustUuid(refundId)]);
  if (!u.length) notFound();
  await audit(d, byUser(a), "refund.retried", "refund", refundId);
  await runRefund(d, refundId);
}

export async function guestCancel(d: Database, token: string, bookingId: string) {
  const g = await guestBooking(d, token, bookingId);
  const id = await d.tx(async (q) => {
    const b = await lock(q, g.id);
    if (b.checked_in_at) fail("stay_started", "سُجّل وصولك. لأي تغيير، تواصل مع الفندق.", "Your arrival is recorded. Contact the hotel for any change.");
    if (b.status === "confirmed" && today() >= b.check_out) fail("bad_state", "انتهت مدة الإقامة.", "The stay has already ended.");
    return cancelTx(q, b, GUEST(b.guest_name), "guest_request", "");
  });
  if (id) await runRefund(d, id);
}

export async function hotelCancel(d: Database, a: Actor, bookingId: string, kind: "guest_request" | "hotel_fault" | "no_show", reason: string) {
  const me = hotelActor(a, "booking.manage", { anyStatus: true });
  const id = await d.tx(async (q) => {
    const b = await lock(q, bookingId);
    const sender = b.referring_hotel_id === me.hotelId, receiver = b.receiving_hotel_id === me.hotelId;
    if (!sender && !receiver) notFound();
    // The sender may only pass on the guest's request; the hosting hotel may only report its own fault or a no-show.
    if ((sender && kind !== "guest_request") || (receiver && kind === "guest_request")) fail("forbidden", "هذا الإجراء غير متاح لفندقكم.", "This action is not available to your hotel.");
    if (b.checked_in_at && kind !== "hotel_fault") fail("stay_started", "سُجّل وصول الضيف، فلا يمكن إلغاء الحجز بهذا السبب.", "The guest's arrival is recorded, so the booking cannot be cancelled for this reason.");
    if (kind === "no_show" && (b.status !== "confirmed" || today() <= b.check_in)) fail("too_early", "يمكن تسجيل عدم الحضور بعد يوم الوصول.", "A no-show can be recorded after the arrival day.");
    return cancelTx(q, b, byUser(a), kind, reason.trim().slice(0, 300));
  });
  if (id) await runRefund(d, id);
}
export async function adminCancel(d: Database, a: Actor, bookingId: string, reason: string) {
  adminActor(a, "admin.refunds");
  if (reason.trim().length < 5) fail("reason_required", "اكتب سبب الإلغاء والاسترداد.", "Write a reason for the cancellation and refund.");
  const id = await d.tx(async (q) => cancelTx(q, await lock(q, bookingId), byUser(a), "platform", reason.trim().slice(0, 300)));
  if (id) await runRefund(d, id);
}

// ---------- Hosting hotel ----------

export async function confirmBooking(d: Database, a: Actor, bookingId: string) {
  const me = hotelActor(a, "booking.manage");
  const s = await getSettings(d);
  await d.tx(async (q) => {
    const b = await lock(q, bookingId);
    if (b.receiving_hotel_id !== me.hotelId) notFound();
    const o = await q.one("select * from hotel_offers where id=$1", [b.offer_id]);
    await q.one("select 1 from room_types where id=$1 for update", [b.room_type_id]);
    if ((await freeRooms(q, b.room_type_id, b.check_in, b.check_out, o.availability_id)) < b.rooms) fail("insufficient_rooms", "الغرف المتبقية لا تكفي هذا الحجز.", "Not enough rooms remain for this booking.");
    if (b.status === "pending_availability") {
      if (new Date(b.hold_expires_at) <= new Date()) fail("hold_expired", "انتهت مهلة تأكيد التوفر.", "The time to confirm availability has passed.");
      const hold = new Date(Date.now() + Math.max(s.payment_window_minutes, 60) * 60_000);
      await q.query("update availability_confirmations set confirmed_at=now(), confirmed_by=$2 where id=$1", [o.availability_id, a.userId]);
      await setAvailability(q, o.id, new Date(hold.getTime() + GRACE_MS).toISOString());
      await q.query("update bookings set status='awaiting_payment', hold_expires_at=$2, updated_at=now() where id=$1", [b.id, hold.toISOString()]);
      await event(q, b.id, "awaiting_payment");
      await audit(q, byUser(a), "booking.availability_confirmed", "booking", b.id, { code: b.code });
    } else if (b.status === "paid") {
      await confirmTx(q, b, a.userId);
      await audit(q, byUser(a), "booking.confirmed", "booking", b.id, { code: b.code });
    } else fail("bad_state", "الحجز لا ينتظر تأكيدًا.", "This booking is not waiting for confirmation.");
  });
}
export async function setConfirmationRef(d: Database, a: Actor, bookingId: string, ref: string) {
  const me = hotelActor(a, "booking.manage");
  const u = await d.query("update bookings set confirmation_ref=$3 where id=$1 and receiving_hotel_id=$2 and status in ('confirmed','completed') returning id", [mustUuid(bookingId), me.hotelId, ref.trim().slice(0, 60) || null]);
  if (!u.length) notFound();
  await audit(d, byUser(a), "booking.reference_set", "booking", bookingId, { ref });
}
/** The guest is at the desk. Arrival comes before departure, so a stay cannot be completed without it. */
export async function checkInBooking(d: Database, a: Actor, bookingId: string) {
  const me = hotelActor(a, "booking.manage");
  const s = await getSettings(d);
  await d.tx(async (q) => {
    const b = await lock(q, bookingId);
    if (b.receiving_hotel_id !== me.hotelId) notFound();
    if (b.status !== "confirmed") fail("bad_state", "يُسجّل الوصول للحجز المؤكد فقط.", "Arrival can be recorded for a confirmed booking only.");
    if (b.checked_in_at) fail("bad_state", "سُجّل وصول الضيف من قبل.", "The guest's arrival is already recorded.");
    const early = today() < b.check_in;
    if (early && !s.allow_early_completion) fail("too_early", "يُسجّل الوصول من يوم الوصول.", "Arrival can be recorded from the check-in day.");
    await q.query("update bookings set checked_in_at=now(), updated_at=now() where id=$1", [b.id]);
    await event(q, b.id, "checked_in", early ? "early_demo" : null);
    await notify(q, b.referring_hotel_id, "guest_arrived", { code: b.code, hotel_ar: me.hotelName!.ar, hotel_en: me.hotelName!.en }, `/app/bookings/${b.id}`, "booking.view");
    await audit(q, byUser(a), "booking.checked_in", "booking", b.id, { code: b.code, early });
  });
}
export async function completeBooking(d: Database, a: Actor, bookingId: string) {
  const me = hotelActor(a, "booking.manage");
  const s = await getSettings(d);
  await d.tx(async (q) => {
    const b = await lock(q, bookingId);
    if (b.receiving_hotel_id !== me.hotelId) notFound();
    if (b.status !== "confirmed") fail("bad_state", "يمكن إكمال الحجز المؤكد فقط.", "Only a confirmed booking can be completed.");
    const early = today() < b.check_out;
    if (!b.checked_in_at) fail("not_checked_in", "سجّل وصول الضيف أولًا.", "Record the guest's arrival first.");
    if (early && !s.allow_early_completion) fail("stay_not_over", "لا يمكن إكمال الإقامة قبل تاريخ المغادرة.", "A stay cannot be completed before its check-out date.");
    await q.query("update bookings set status='completed', completed_at=now(), completed_early=$2, updated_at=now() where id=$1", [b.id, early]);
    await event(q, b.id, "completed", early ? "early_demo" : null);
    await q.query("update commissions set eligible_at = now() + make_interval(days => (terms->>'eligibility_days')::int) where booking_id=$1 and kind='referral' and status in ('pending','disputed') and eligible_at is null", [b.id]);
    await tellBoth(q, b, "booking_completed");
    await audit(q, byUser(a), "booking.completed", "booking", b.id, { code: b.code, early });
    await ripenCommissions(q);
  });
}

export async function ripenCommissions(q: Db) {
  const rows = await q.query("update commissions c set status='eligible' from bookings b where b.id=c.booking_id and c.status='pending' and c.eligible_at <= now() returning c.referring_hotel_id, b.code");
  for (const r of rows) await notify(q, r.referring_hotel_id, "commission_eligible", { code: r.code }, "/app/commissions", "finance.view");
}

/** Time-based transitions. Every write path also checks times itself, so a late sweep can never make a stale offer bookable. */
export async function sweep(d: Database) {
  await d.tx(async (q) => {
    if (d.kind === "server" && !(await q.one("select pg_try_advisory_xact_lock(724002) ok")).ok) return;
    const due = await q.query("select * from bookings where status in ('awaiting_payment','pending_availability') and hold_expires_at + interval '10 minutes' < now() for update skip locked");
    for (const b of due) {
      await endUnpaid(q, b, "system", b.status === "pending_availability" ? "hotel_no_answer" : "payment_timeout");
      await tellBoth(q, b, "booking_cancelled");
      await audit(q, SYSTEM, "booking.expired", "booking", b.id, { code: b.code });
    }
    await q.query("update availability_confirmations set released_at=now() where released_at is null and id in (select availability_id from hotel_offers where status='active' and expires_at <= now())");
    await q.query("update hotel_offers set status='expired', updated_at=now() where status='active' and expires_at <= now()");
    const dead = await q.query(
      `select r.id, r.code from referral_requests r where r.status in ('submitted','searching','offers_received','sent_to_guest')
         and (r.check_in < $1 or (r.offers_deadline < now() and not exists (select 1 from hotel_offers o where o.referral_id=r.id and o.status in ('active','accepted'))))
         and not exists (select 1 from bookings b where b.referral_id=r.id and b.status not in ('cancelled','refunded')) for update of r skip locked`, [today()]);
    for (const r of dead) {
      await closeOffers(q, r.id, "rejected");
      await closeRecipients(q, r);
      await q.query("update referral_requests set status='expired', closed_at=now(), updated_at=now() where id=$1", [r.id]);
      await audit(q, SYSTEM, "referral.expired", "referral", r.id, { code: r.code });
    }
    await ripenCommissions(q);
    await q.query("delete from rate_limits where reset_at < now()");
  });
}

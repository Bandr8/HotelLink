import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/server/db";
import { act, admin, befriend, freshDb, hotel, offer, pay, pick, PW, request, row, toConfirmed, toShared, type TestHotel } from "./helpers";
import { addRecipients, cancelReferral, declineIncoming, getIncoming, getReferral, markOffersSeen, previewMatches, referralOffers, saveReferral } from "@/server/referrals";
import { submitOffer, withdrawOffer } from "@/server/offers";
import { linkFromToken, requestAlternative, revokeLink, shareWithGuest } from "@/server/links";
import { adminCancel, checkInBooking, completeBooking, confirmBooking, guestCancel, hotelCancel, retryRefund, runRefund, selectOffer, settlePayment, startPayment, sweep } from "@/server/bookings";
import { getProvider, sandboxResult } from "@/server/payments";
import { approveCommissions, createAgreement, decideDispute, endAgreement, openDispute, recordSettlement } from "@/server/commissions";
import { addStaff, decideHotel, registerHotel, updateProfile, updateStaff } from "@/server/hotels";
import { setPartnerPreference } from "@/server/partners";
import { setRolePermission } from "@/server/admin";
import { actorFromToken, login, logout } from "@/server/auth";
import { addDays, today } from "@/core/dates";
import type { Actor } from "@/server/core";

let d: Database, A: TestHotel, B: TestHotel, C: TestHotel, boss: Actor;
const reload = async (h: TestHotel, slug: string) => { h.actor = await act(d, `${slug}@t.test`); };
const commission = (booking: string) => d.one("select * from commissions where booking_id=$1 and kind='referral'", [booking]);

beforeAll(async () => {
  process.env.PAYMENT_PROVIDER = "sandbox";
  d = await freshDb();
  boss = await admin(d);
  A = await hotel(d, "alpha"); B = await hotel(d, "bravo"); C = await hotel(d, "charlie", { rooms: [{ name_ar: "غرفة", name_en: "Double", kind: "standard", capacity: 2, total_rooms: 60, base_price: 450 }] });
  await d.query("update room_types set total_rooms=200 where hotel_id=$1", [B.id]);
  await befriend(d, A, B); await befriend(d, A, C);
  await createAgreement(d, boss, { label: "A to B", referring_hotel_id: A.id, receiving_hotel_id: B.id, commission_kind: "percentage", commission_value: 10, fee_kind: "percentage", fee_value: 3, base: "gross", eligible_on: "completion", eligibility_days: 0, valid_from: today(), valid_to: null });
});
afterAll(() => d.close());

describe("the 16-step business journey", () => {
  it("runs from registration to settled commission", async () => {
    const N = await hotel(d, "newbie", {}, false);
    expect(N.actor.hotelStatus).toBe("pending");
    await expect(saveReferral(d, N.actor, request())).rejects.toThrow(/hotel_not_verified/);
    await decideHotel(d, boss, N.id, "verified");
    await reload(N, "newbie");
    await befriend(d, N, B);
    const r = await saveReferral(d, N.actor, request());
    expect(r.code).toMatch(/^\d{6}$/); expect(r.sent).toBe(1);
    expect((await row(d, "referral_requests", r.id)).status).toBe("searching");
    expect(await getIncoming(d, B.id, r.id)).toMatchObject({ rooms: 3, nights: 2 });
    const o = await submitOffer(d, B.actor, r.id, offer(B.room));
    expect(await referralOffers(d, r.id)).toMatchObject([{ id: o, total: 288000, mode: "held" }]);
    expect((await row(d, "referral_requests", r.id)).status).toBe("offers_received");
    const token = await shareWithGuest(d, N.actor, r.id, [o]);
    expect((await row(d, "referral_requests", r.id)).status).toBe("sent_to_guest");
    const b = await selectOffer(d, token, pick(o));
    expect((await row(d, "bookings", b)).status).toBe("awaiting_payment");
    expect(await commission(b)).toBeUndefined();
    expect((await pay(d, token, b)).result).toBe("succeeded");
    const bk = await row(d, "bookings", b);
    expect(bk).toMatchObject({ status: "confirmed", referral_id: r.id, total: 273600, discount_amount: 14400, vat_amount: 35687 });
    expect((await row(d, "referral_requests", r.id)).status).toBe("booked");
    // Network default terms: 6% to the referrer, 4% to the platform and 5% off for the guest, all on the offered price
    expect(await commission(b)).toMatchObject({ status: "pending", commission_amount: 17280, platform_fee: 11520, receiving_net: 244800 });
    await expect(checkInBooking(d, B.actor, b)).rejects.toThrow(/too_early/);
    await d.query("update bookings set check_in=$2, check_out=$3 where id=$1", [b, addDays(today(), -1), addDays(today(), 1)]);
    await expect(completeBooking(d, B.actor, b)).rejects.toThrow(/not_checked_in/);
    await expect(checkInBooking(d, A.actor, b)).rejects.toThrow(/not_found/);
    await checkInBooking(d, B.actor, b);
    await expect(checkInBooking(d, B.actor, b)).rejects.toThrow(/bad_state/);
    expect((await commission(b)).status).toBe("pending");
    await expect(completeBooking(d, B.actor, b)).rejects.toThrow(/stay_not_over/);
    await d.query("update bookings set check_out=$2 where id=$1", [b, today()]);
    await completeBooking(d, B.actor, b);
    const c = await commission(b);
    expect(c.status).toBe("eligible");
    await expect(recordSettlement(d, boss, "commission", N.id, "test", "TRF-1")).rejects.toThrow(/nothing_due/);
    await approveCommissions(d, boss, [c.id]);
    await recordSettlement(d, boss, "commission", N.id, "test", "TRF-1");
    expect((await commission(b)).status).toBe("paid");
    await expect(recordSettlement(d, boss, "commission", N.id, "test", "TRF-1")).rejects.toThrow(/nothing_due/);
    const log = await d.query("select action from audit_logs");
    for (const x of ["hotel.registered", "hotel.verified", "partner.accepted", "referral.submitted", "offer.submitted", "booking.created", "payment.succeeded", "booking.checked_in", "booking.completed", "commission.approved", "settlement.recorded"]) expect(log.map((l) => l.action)).toContain(x);
  });
  it("uses the pair's own agreement and freezes it at offer time", async () => {
    const s = await toShared(d, A, B);
    await createAgreement(d, boss, { label: "A to B v2", referring_hotel_id: A.id, receiving_hotel_id: B.id, commission_kind: "percentage", commission_value: 20, fee_kind: "percentage", fee_value: 3, base: "gross", eligible_on: "completion", eligibility_days: 0, valid_from: today(), valid_to: null });
    const b = await selectOffer(d, s.token, pick(s.offer)); await pay(d, s.token, b);
    expect((await commission(b)).commission_amount).toBe(28800);
    expect((await commission((await toConfirmed(d, A, B)).booking)).commission_amount).toBe(57600);
  });
});

describe("availability and offers", () => {
  it("refuses more rooms than the hotel has left, counting holds and bookings", async () => {
    const S = await hotel(d, "small", { rooms: [{ name_ar: "غرفة", name_en: "Double", kind: "standard", capacity: 2, total_rooms: 5, base_price: 480 }] });
    await befriend(d, A, S);
    const r1 = await saveReferral(d, A.actor, request({ match_mode: "manual", recipients: [S.id] })), r2 = await saveReferral(d, A.actor, request({ match_mode: "manual", recipients: [S.id] }));
    const o1 = await submitOffer(d, S.actor, r1.id, offer(S.room));
    await expect(submitOffer(d, S.actor, r2.id, offer(S.room))).rejects.toThrow(/insufficient_rooms/);
    expect((await previewMatches(d, A.actor, request())).matches.find((m) => m.id === S.id)!.reasons).toContain("no_rooms");
    expect((await previewMatches(d, A.actor, request({ check_in: addDays(today(), 7), check_out: addDays(today(), 8) }))).matches.find((m) => m.id === S.id)!.eligible).toBe(true);
    await withdrawOffer(d, S.actor, o1);
    await submitOffer(d, S.actor, r2.id, offer(S.room));
  });
  it("requires explicit confirmation before calling rooms held", async () => {
    const r = await saveReferral(d, A.actor, request());
    await expect(submitOffer(d, B.actor, r.id, offer(B.room, { confirmed: false }))).rejects.toThrow(/confirm_availability/);
  });
  it("takes several offers and closes the losers when one is booked", async () => {
    const r = await saveReferral(d, A.actor, request());
    const ob = await submitOffer(d, B.actor, r.id, offer(B.room)), oc = await submitOffer(d, C.actor, r.id, offer(C.room, { price_per_night: 450 }));
    await expect(submitOffer(d, B.actor, r.id, offer(B.room))).rejects.toThrow(/duplicate_offer/);
    const token = await shareWithGuest(d, A.actor, r.id, [ob, oc]);
    const b = await selectOffer(d, token, pick(oc)); await pay(d, token, b);
    expect((await row(d, "hotel_offers", ob)).status).toBe("rejected");
    expect((await d.one("select released_at from availability_confirmations where id=(select availability_id from hotel_offers where id=$1)", [ob])).released_at).not.toBeNull();
    await expect(selectOffer(d, token, pick(ob))).rejects.toThrow(/not_bookable/);
  });
  it("gives no discount on a price above the hotel's registered one", async () => {
    const N = await hotel(d, "pricey"); await befriend(d, A, N);
    const r = await saveReferral(d, A.actor, request({ match_mode: "manual", recipients: [N.id] }));
    const o = await submitOffer(d, N.actor, r.id, offer(N.room, { price_per_night: 500 }));
    expect(await row(d, "hotel_offers", o)).toMatchObject({ total: 300000, discount_amount: 0, guest_total: 300000, list_price: 48000 });
    await submitOffer(d, N.actor, r.id, offer(N.room), o);
    expect(await row(d, "hotel_offers", o)).toMatchObject({ total: 288000, discount_amount: 14400, guest_total: 273600 });
  });
  it("marks an offer as seen by the desk, and as new again after the hotel changes it", async () => {
    const r = await saveReferral(d, A.actor, request());
    const o = await submitOffer(d, B.actor, r.id, offer(B.room));
    expect((await row(d, "hotel_offers", o)).seen_at).toBeNull();
    await markOffersSeen(d, r.id);
    expect((await row(d, "hotel_offers", o)).seen_at).not.toBeNull();
    await submitOffer(d, B.actor, r.id, offer(B.room, { price_per_night: 470 }), o);
    expect((await row(d, "hotel_offers", o)).seen_at).toBeNull();
  });
  it("lets the guest choose among the offers sent, and only those", async () => {
    const r = await saveReferral(d, A.actor, request());
    const ob = await submitOffer(d, B.actor, r.id, offer(B.room)), oc = await submitOffer(d, C.actor, r.id, offer(C.room, { price_per_night: 450 }));
    const token = await shareWithGuest(d, A.actor, r.id, [ob]);
    await expect(selectOffer(d, token, pick(oc))).rejects.toThrow();
    const both = await shareWithGuest(d, A.actor, r.id, [ob, oc]);
    expect(await selectOffer(d, both, pick(oc))).toBeTruthy();
  });
  it("lets the hotel edit until the guest chooses", async () => {
    const s = await toShared(d, A, B);
    await submitOffer(d, B.actor, s.ref, offer(B.room, { price_per_night: 460 }), s.offer);
    expect(await row(d, "hotel_offers", s.offer)).toMatchObject({ total: 276000, revision: 2 });
    await selectOffer(d, s.token, pick(s.offer));
    await expect(submitOffer(d, B.actor, s.ref, offer(B.room), s.offer)).rejects.toThrow(/offer_locked/);
    await expect(withdrawOffer(d, B.actor, s.offer)).rejects.toThrow(/offer_locked/);
  });
  it("never books an expired offer, even before the sweep runs", async () => {
    const s = await toShared(d, A, B);
    await d.query("update hotel_offers set expires_at=now() - interval '1 second' where id=$1", [s.offer]);
    await expect(selectOffer(d, s.token, pick(s.offer))).rejects.toThrow(/offer_unavailable/);
    await sweep(d);
    expect((await row(d, "hotel_offers", s.offer)).status).toBe("expired");
  });
  it("does not take payment for unconfirmed rooms", async () => {
    const s = await toShared(d, A, B, {}, { availability: "on_request", confirmed: false });
    const b = await selectOffer(d, s.token, pick(s.offer));
    expect((await row(d, "bookings", b)).status).toBe("pending_availability");
    await expect(startPayment(d, s.token, b, "http://t")).rejects.toThrow(/not_payable/);
    await expect(confirmBooking(d, A.actor, b)).rejects.toThrow(/not_found/);
    await confirmBooking(d, B.actor, b);
    await pay(d, s.token, b);
    expect((await row(d, "bookings", b)).status).toBe("confirmed");
  });
  it("expires requests nobody answered", async () => {
    const r = await saveReferral(d, A.actor, request());
    await d.query("update referral_requests set offers_deadline=now() - interval '1 minute' where id=$1", [r.id]);
    await expect(submitOffer(d, B.actor, r.id, offer(B.room))).rejects.toThrow(/deadline/);
    await sweep(d);
    expect((await row(d, "referral_requests", r.id)).status).toBe("expired");
  });
});

describe("one recommended hotel for the guest", () => {
  it("numbers every referral differently", async () => {
    const codes = [];
    for (let i = 0; i < 12; i++) codes.push((await saveReferral(d, A.actor, request())).code);
    expect(new Set(codes).size).toBe(12);
  });
  it("sends a request without a guest name, and the guest fills it in", async () => {
    const s = await toShared(d, A, B, { guest_name: "" });
    const b = await selectOffer(d, s.token, { offer_id: s.offer, name: "Guest Private Name", accept: true });
    expect(await d.one("select guest_name name, guest_phone phone from bookings where id=$1", [b])).toEqual({ name: "Guest Private Name", phone: (await d.one("select phone from guests g join referral_requests r on r.guest_id=g.id where r.id=$1", [s.ref])).phone });
    await expect(saveReferral(d, A.actor, request({ guest_phone: "" }))).rejects.toThrow();
  });
  it("lets the guest ask for another hotel once, then the desk recommends the next one", async () => {
    const r = await saveReferral(d, A.actor, request());
    const ob = await submitOffer(d, B.actor, r.id, offer(B.room)), oc = await submitOffer(d, C.actor, r.id, offer(C.room, { price_per_night: 450 }));
    const token = await shareWithGuest(d, A.actor, r.id, [ob]);
    await expect(selectOffer(d, token, pick(oc))).rejects.toThrow(/offer_unavailable/);
    await requestAlternative(d, token, "closer to the centre");
    expect(await row(d, "referral_requests", r.id)).toMatchObject({ status: "offers_received", alternative_note: "closer to the centre" });
    await expect(requestAlternative(d, token, "")).rejects.toThrow(/bad_state/);
    await expect(selectOffer(d, token, pick(ob))).rejects.toThrow(/not_bookable/);
    expect(await shareWithGuest(d, A.actor, r.id, [oc])).toBe(token);
    await selectOffer(d, token, pick(oc));
    await expect(requestAlternative(d, token, "")).rejects.toThrow(/has_booking/);
  });
});

describe("payments", () => {
  it("keeps the booking open after a failed payment and accepts a retry", async () => {
    const s = await toShared(d, A, B), b = await selectOffer(d, s.token, pick(s.offer));
    expect((await pay(d, s.token, b, "declined")).result).toBe("failed");
    expect((await row(d, "bookings", b)).status).toBe("awaiting_payment");
    expect(await commission(b)).toBeUndefined();
    expect((await pay(d, s.token, b)).result).toBe("succeeded");
  });
  it("charges once under repeated and parallel attempts", async () => {
    const s = await toShared(d, A, B);
    const [b, b2] = await Promise.all([selectOffer(d, s.token, pick(s.offer)), selectOffer(d, s.token, pick(s.offer))]);
    expect(b2).toBe(b);
    const urls = await Promise.allSettled([1, 2, 3].map(() => startPayment(d, s.token, b, "http://t")));
    const ok = urls.filter((u) => u.status === "fulfilled").map((u: any) => u.value);
    expect(new Set(ok).size).toBe(1);
    const res = await sandboxResult(d, ok[0].split("/").pop(), "success_mada");
    const out = await Promise.all([1, 2, 3, 4].map((i) => settlePayment(d, "sandbox", i > 2 ? { ...res, eventId: "other-" + i } : res)));
    expect(out.filter((x) => x === "succeeded")).toHaveLength(1);
    expect((await d.query("select 1 from payments where booking_id=$1 and status='succeeded'", [b])).length).toBe(1);
    expect((await d.query("select 1 from commissions where booking_id=$1", [b])).length).toBe(1);
    await expect(startPayment(d, s.token, b, "http://t")).rejects.toThrow(/already_paid/);
  });
  it("ignores a success with the wrong amount", async () => {
    const s = await toShared(d, A, B), b = await selectOffer(d, s.token, pick(s.offer));
    const ref = (await startPayment(d, s.token, b, "http://t")).split("/").pop()!;
    expect(await settlePayment(d, "sandbox", { ...(await sandboxResult(d, ref, "success_mada")), amount: 100 })).toBe("mismatch");
    expect((await row(d, "bookings", b)).status).toBe("awaiting_payment");
  });
  it("returns money that lands after the booking lapsed", async () => {
    const s = await toShared(d, A, B), b = await selectOffer(d, s.token, pick(s.offer));
    const ref = (await startPayment(d, s.token, b, "http://t")).split("/").pop()!;
    await d.query("update bookings set hold_expires_at=now() - interval '11 minutes' where id=$1", [b]);
    await sweep(d);
    expect((await row(d, "bookings", b)).status).toBe("cancelled");
    expect((await row(d, "hotel_offers", s.offer)).status).toBe("active");
    expect(await settlePayment(d, "sandbox", await sandboxResult(d, ref, "success_mada"))).toBe("returned");
    expect(await d.one("select r.status, p.status pay from refunds r join payments p on p.id=r.payment_id where r.booking_id=$1", [b])).toEqual({ status: "succeeded", pay: "refunded" });
    const again = await selectOffer(d, s.token, pick(s.offer));
    expect(again).not.toBe(b);
  });
  it("shows a failed refund and lets the platform retry it", async () => {
    const x = await toConfirmed(d, A, B), real = getProvider("sandbox").refund;
    getProvider("sandbox").refund = async () => { throw new Error("gateway down"); };
    await guestCancel(d, x.token, x.booking);
    getProvider("sandbox").refund = real;
    expect((await row(d, "bookings", x.booking)).status).toBe("cancelled");
    const rf = await d.one("select * from refunds where booking_id=$1", [x.booking]);
    expect(rf.status).toBe("failed");
    await retryRefund(d, boss, rf.id); await runRefund(d, rf.id);
    expect((await row(d, "bookings", x.booking)).status).toBe("refunded");
  });
});

describe("cancellations, refunds and commission", () => {
  it("cancels the commission when a guest cancels in the free window", async () => {
    const x = await toConfirmed(d, A, B);
    await guestCancel(d, x.token, x.booking);
    expect((await row(d, "bookings", x.booking)).status).toBe("refunded");
    expect((await commission(x.booking)).status).toBe("cancelled");
    await expect(guestCancel(d, x.token, x.booking)).rejects.toThrow(/bad_state/);
  });
  it("keeps the late penalty for the hosting hotel without a commission", async () => {
    const x = await toConfirmed(d, A, B, {}, { free_cancel_hours: 336 });
    await guestCancel(d, x.token, x.booking);
    expect((await d.one("select amount from refunds where booking_id=$1", [x.booking])).amount).toBe(144000);
    expect(await d.one("select commission_amount c, platform_fee f, receiving_net n from commissions where booking_id=$1 and kind='adjustment'", [x.booking])).toEqual({ c: 0, f: 0, n: 144000 });
  });
  it("reopens the referral when the hosting hotel backs out", async () => {
    const x = await toConfirmed(d, A, B);
    await expect(hotelCancel(d, B.actor, x.booking, "no_show", "")).rejects.toThrow(/too_early/);
    await expect(hotelCancel(d, B.actor, x.booking, "guest_request", "")).rejects.toThrow(/forbidden/);
    await hotelCancel(d, B.actor, x.booking, "hotel_fault", "maintenance");
    expect((await row(d, "bookings", x.booking)).status).toBe("refunded");
    expect((await row(d, "referral_requests", x.ref)).status).toBe("searching");
    expect(await addRecipients(d, A.actor, x.ref, [C.id])).toBe(1);
    const o = await submitOffer(d, C.actor, x.ref, offer(C.room));
    expect(await shareWithGuest(d, A.actor, x.ref, [o])).toBe(x.token);
    await selectOffer(d, x.token, pick(o));
  });
  it("writes an equal negative record when a settled booking is refunded", async () => {
    const x = await toConfirmed(d, A, B);
    await d.query("update bookings set check_in=$2, check_out=$3 where id=$1", [x.booking, addDays(today(), -2), today()]);
    await checkInBooking(d, B.actor, x.booking);
    await completeBooking(d, B.actor, x.booking);
    await approveCommissions(d, boss, [(await commission(x.booking)).id]);
    await recordSettlement(d, boss, "commission", A.id, "test", "TRF-9");
    await adminCancel(d, boss, x.booking, "agreed refund");
    const s = await d.one("select sum(commission_amount)::bigint c, sum(platform_fee)::bigint f, sum(receiving_net)::bigint n from commissions where booking_id=$1", [x.booking]);
    expect(s).toEqual({ c: 0, f: 0, n: 0 });
  });
  it("puts a disputed commission on hold until the platform decides", async () => {
    const x = await toConfirmed(d, A, B);
    await openDispute(d, B.actor, x.booking, { category: "commission_amount", description: "The guest left one night early." });
    expect((await commission(x.booking)).status).toBe("disputed");
    await expect(openDispute(d, A.actor, x.booking, { category: "other", description: "second dispute text" })).rejects.toThrow(/dispute_exists/);
    const ds = await d.one("select id from disputes where booking_id=$1", [x.booking]);
    await expect(decideDispute(d, B.actor, ds.id, { outcome: "cancel", upheld: true, resolution: "mine" })).rejects.toThrow(/forbidden/);
    await decideDispute(d, boss, ds.id, { outcome: "correct", upheld: true, resolution: "One night only", amount: 144 });
    const c = await commission(x.booking);
    expect(c).toMatchObject({ status: "pending", commission_amount: 14400 });
    expect(c.commission_amount + c.platform_fee + c.receiving_net).toBe(c.booking_amount);
  });
});

describe("commission agreements", () => {
  const base = { label: "test terms", referring_hotel_id: null, receiving_hotel_id: null, commission_kind: "percentage", commission_value: 5, fee_kind: "percentage", fee_value: 2, base: "gross", eligible_on: "completion", eligibility_days: 0, valid_from: today(), valid_to: null };
  it("rejects invalid terms", async () => {
    await expect(createAgreement(d, boss, { ...base, commission_value: 60 })).rejects.toThrow(/terms_over_cap/);
    await expect(createAgreement(d, boss, { ...base, commission_value: -1 })).rejects.toThrow();
    await expect(createAgreement(d, boss, { ...base, referring_hotel_id: A.id })).rejects.toThrow(/need_receiver/);
    await expect(createAgreement(d, boss, { ...base, referring_hotel_id: A.id, receiving_hotel_id: A.id })).rejects.toThrow(/same_hotel/);
    await expect(createAgreement(d, boss, { ...base, receiving_hotel_id: B.id, valid_to: addDays(today(), -1) })).rejects.toThrow(/bad_dates/);
    await expect(createAgreement(d, A.actor, base)).rejects.toThrow(/forbidden/);
    const def = await d.one("select id from commission_agreements where receiving_hotel_id is null and is_active");
    await expect(endAgreement(d, boss, def.id)).rejects.toThrow(/keep_default/);
  });
  it("blocks an offer whose fixed commission exceeds the booking", async () => {
    const X = await hotel(d, "xray"); await befriend(d, A, X);
    await createAgreement(d, boss, { ...base, receiving_hotel_id: X.id, commission_kind: "fixed_booking", commission_value: 90000 });
    const r = await saveReferral(d, A.actor, request({ match_mode: "manual", recipients: [X.id] }));
    await expect(submitOffer(d, X.actor, r.id, offer(X.room))).rejects.toThrow(/agreement_exceeds_booking/);
  });
});

describe("isolation and permissions", () => {
  it("hides the guest from the hosting hotel until the booking", async () => {
    const r = await saveReferral(d, A.actor, request());
    const seen = JSON.stringify(await getIncoming(d, B.id, r.id)) + JSON.stringify(await d.query("select params from notifications where hotel_id=$1", [B.id])) + JSON.stringify(await d.query("select body from email_outbox"));
    expect(seen).not.toContain("Private"); expect(seen).not.toContain("512345678");
  });
  it("blocks other hotels from reading or changing records", async () => {
    const x = await toConfirmed(d, A, B);
    await expect(getReferral(d, B.id, x.ref)).rejects.toThrow(/not_found/);
    await expect(getReferral(d, C.id, x.ref)).rejects.toThrow(/not_found/);
    await expect(cancelReferral(d, C.actor, x.ref, "")).rejects.toThrow(/not_found/);
    const Z = await hotel(d, "zulu");
    await expect(getIncoming(d, Z.id, x.ref)).rejects.toThrow(/not_found/);
    await expect(submitOffer(d, Z.actor, x.ref, offer(Z.room))).rejects.toThrow(/not_found/);
    for (const f of [() => completeBooking(d, C.actor, x.booking), () => hotelCancel(d, C.actor, x.booking, "hotel_fault", ""), () => openDispute(d, C.actor, x.booking, { category: "other", description: "not my booking" }), () => shareWithGuest(d, C.actor, x.ref, [x.offer]), () => revokeLink(d, C.actor, x.ref)]) await expect(f()).rejects.toThrow(/not_found/);
    const r = await saveReferral(d, A.actor, request());
    await expect(submitOffer(d, B.actor, r.id, offer(C.room))).rejects.toThrow(/not_found/);
  });
  it("only dispatches to eligible, authorised hotels", async () => {
    const S = await hotel(d, "stranger");
    await expect(saveReferral(d, A.actor, request({ match_mode: "manual", recipients: [S.id] }))).rejects.toThrow(/not_eligible/);
    await setPartnerPreference(d, C.actor, A.id, "block");
    const r = await saveReferral(d, A.actor, request());
    expect((await d.query("select hotel_id from referral_recipients where referral_id=$1", [r.id])).map((x) => x.hotel_id)).not.toContain(C.id);
    expect((await previewMatches(d, A.actor, request())).matches.map((m) => m.id)).not.toContain(C.id);
    await setPartnerPreference(d, C.actor, A.id, "unblock");
    await expect(saveReferral(d, A.actor, request({ consent: false }))).rejects.toThrow(/consent/);
  });
  it("enforces roles", async () => {
    const temp = await addStaff(d, A.actor, { name: "Front Desk", email: "desk@t.test", phone: "", role: "receptionist" });
    const t = await login(d, "desk@t.test", temp, null, null), desk = (await actorFromToken(d, t.token))!;
    expect(desk.mustChange).toBe(true); expect(desk.perms.has("finance.view")).toBe(false);
    await saveReferral(d, desk, request());
    await expect(addStaff(d, desk, { name: "X Y Z", email: "x@t.test", role: "owner" })).rejects.toThrow(/forbidden/);
    await expect(updateProfile(d, desk, {})).rejects.toThrow(/forbidden/);
    await expect(decideHotel(d, A.actor, B.id, "suspended", "because")).rejects.toThrow(/forbidden/);
    await expect(updateStaff(d, A.actor, A.actor.userId, { active: false })).rejects.toThrow(/last_owner/);
    await expect(updateStaff(d, B.actor, desk.userId, { role: "owner" })).rejects.toThrow(/not_found/);
    await setRolePermission(d, boss, "receptionist", "referral.create", false);
    await expect(saveReferral(d, (await actorFromToken(d, t.token))!, request())).rejects.toThrow(/forbidden/);
    await setRolePermission(d, boss, "receptionist", "referral.create", true);
    await expect(setRolePermission(d, boss, "owner", "finance.view", false)).rejects.toThrow(/fixed_role/);
    await updateStaff(d, A.actor, desk.userId, { active: false });
    expect(await actorFromToken(d, t.token)).toBeNull();
  });
  it("stops a suspended hotel at once", async () => {
    const S = await hotel(d, "suspendme"); await befriend(d, A, S);
    const r = await saveReferral(d, A.actor, request({ match_mode: "manual", recipients: [S.id] }));
    const o = await submitOffer(d, S.actor, r.id, offer(S.room)), token = await shareWithGuest(d, A.actor, r.id, [o]);
    await decideHotel(d, boss, S.id, "suspended", "licence expired");
    await expect(selectOffer(d, token, pick(o))).rejects.toThrow(/offer_unavailable/);
    await reload(S, "suspendme");
    await expect(saveReferral(d, S.actor, request())).rejects.toThrow(/hotel_not_verified/);
  });
  it("rejects forged, revoked and expired guest links", async () => {
    const s = await toShared(d, A, B), bad = s.token.slice(0, -2) + (s.token.endsWith("AA") ? "BB" : "AA");
    await expect(linkFromToken(d, bad)).rejects.toThrow(/not_found/);
    await expect(linkFromToken(d, "x")).rejects.toThrow(/not_found/);
    await d.query("update booking_links set expires_at=now() where referral_id=$1", [s.ref]);
    await expect(selectOffer(d, s.token, pick(s.offer))).rejects.toThrow(/link_expired/);
    const t2 = await shareWithGuest(d, A.actor, s.ref, [s.offer]);
    expect(t2).not.toBe(s.token);
    await revokeLink(d, A.actor, s.ref);
    await expect(selectOffer(d, t2, pick(s.offer))).rejects.toThrow(/link_expired/);
  });
  it("does not let one guest's link touch another booking", async () => {
    const x = await toShared(d, A, B), y = await toConfirmed(d, A, B);
    await expect(guestCancel(d, x.token, y.booking)).rejects.toThrow(/not_found/);
    await expect(selectOffer(d, x.token, pick(y.offer))).rejects.toThrow(/offer_unavailable/);
  });
  it("limits password guessing, validates sign-up and protects the audit log", async () => {
    for (let i = 0; i < 8; i++) await expect(login(d, "bravo@t.test", "wrong-password", null, null)).rejects.toThrow(/bad_login/);
    await expect(login(d, "bravo@t.test", PW, null, null)).rejects.toThrow(/rate_limited/);
    await expect(hotel(d, "alpha", {}, false)).rejects.toThrow(/email_exists/);
    await expect(registerHotel(d, { name_ar: "x" })).rejects.toThrow();
    const t = await login(d, "alpha@t.test", PW, null, null);
    await logout(d, t.token);
    expect(await actorFromToken(d, t.token)).toBeNull();
    await expect(d.query("delete from audit_logs")).rejects.toThrow(/append-only/);
  });
  it("lets a hotel decline and then stops it from offering", async () => {
    const r = await saveReferral(d, A.actor, request());
    await declineIncoming(d, B.actor, r.id, "full");
    await expect(submitOffer(d, B.actor, r.id, offer(B.room))).rejects.toThrow(/referral_closed/);
  });
});

import { z } from "zod";
import type { Database, Db } from "./db";
import { audit, byUser, fail, getSettings, hotelActor, mustUuid, notFound, type Actor } from "./core";
import { notify } from "./notify";
import { guestDiscount, splitBooking, type Terms } from "@/core/commission";
import { AMENITIES } from "@/core/labels";
import { makeCode } from "@/core/codes";
import { today } from "@/core/dates";
import { FREE_ROOMS } from "./referrals";

export const offerInput = z.object({
  room_type_id: z.string(), price_per_night: z.coerce.number().positive().max(100000).transform((n) => Math.round(n * 100)),
  breakfast: z.enum(["none", "included", "extra"]), includes: z.array(z.enum(Object.keys(AMENITIES) as [string, ...string[]])).max(12).default([]),
  cancel_policy: z.enum(["free_until", "non_refundable"]), free_cancel_hours: z.coerce.number().int().min(0).max(336).default(24),
  late_cancel_penalty: z.enum(["first_night", "full"]).default("first_night"), notes: z.string().trim().max(300).default(""),
  valid_hours: z.coerce.number().int().min(1).max(72), availability: z.enum(["held", "on_request"]), confirmed: z.boolean().default(false),
});

/** Most specific active agreement wins: this exact pair, then the hosting hotel's own terms, then the network default. */
export async function findAgreement(q: Db, referring: string, receiving: string) {
  const r = await q.one(
    `select * from commission_agreements where is_active and valid_from <= $3::date and (valid_to is null or valid_to >= $3::date)
       and ((referring_hotel_id=$1 and receiving_hotel_id=$2) or (referring_hotel_id is null and receiving_hotel_id=$2) or (referring_hotel_id is null and receiving_hotel_id is null))
     order by (referring_hotel_id is not null) desc, (receiving_hotel_id is not null) desc, created_at desc limit 1`, [referring, receiving, today()]);
  return r ?? fail("no_agreement", "لا توجد اتفاقية عمولة سارية بين الفندقين. تواصل مع إدارة المنصة.", "There is no active commission agreement between these hotels. Contact the platform team.");
}
export const termsOf = (g: any): Terms => ({ commission_kind: g.commission_kind, commission_value: g.commission_value, fee_kind: g.fee_kind, fee_value: g.fee_value, discount_kind: g.discount_kind ?? "percentage", discount_value: g.discount_value ?? 0, base: g.base, eligible_on: g.eligible_on, eligibility_days: g.eligibility_days });

export async function freeRooms(q: Db, roomTypeId: string, from: string, to: string, except: string | null = null): Promise<number> {
  return (await q.one(`select ${FREE_ROOMS("r", "$2", "$3", "$4::uuid")} free from room_types r where r.id=$1`, [roomTypeId, from, to, except]))?.free ?? 0;
}

export async function submitOffer(d: Database, a: Actor, referralId: string, raw: unknown, offerId: string | null = null) {
  const me = hotelActor(a, "offer.manage");
  const v = offerInput.parse(raw);
  if (v.availability === "held" && !v.confirmed) fail("confirm_availability", "أكّد توفر الغرف وحجزها للضيف حتى انتهاء العرض.", "Confirm the rooms are available and held until the offer expires.");
  const s = await getSettings(d);
  return d.tx(async (q) => {
    const r = (await q.one("select * from referral_requests where id=$1 for update", [mustUuid(referralId)])) ?? notFound();
    const rr = (await q.one("select * from referral_recipients where referral_id=$1 and hotel_id=$2 for update", [referralId, me.hotelId])) ?? notFound();
    if (!["searching", "offers_received", "sent_to_guest"].includes(r.status) || ["closed", "declined"].includes(rr.status)) fail("referral_closed", "طلب الإحالة لم يعد يستقبل عروضًا.", "This referral no longer accepts offers.");
    if (r.check_in < today()) fail("referral_closed", "تاريخ الوصول مضى.", "The check-in date has passed.");
    let old: any = null;
    if (offerId) {
      old = (await q.one("select * from hotel_offers where id=$1 and hotel_id=$2 and referral_id=$3 for update", [mustUuid(offerId), me.hotelId, referralId])) ?? notFound();
      if (old.status !== "active" || new Date(old.expires_at) <= new Date()) fail("offer_locked", "لا يمكن تعديل العرض بعد اختياره أو انتهائه.", "An offer cannot be edited once chosen or expired.");
    } else if (new Date(r.offers_deadline) < new Date()) fail("deadline", "انتهت مهلة استقبال العروض.", "The deadline for offers has passed.");
    const rt = (await q.one("select * from room_types where id=$1 and hotel_id=$2 and is_active for update", [mustUuid(v.room_type_id), me.hotelId])) ?? notFound();
    if (rt.capacity * r.rooms < r.guests_count) fail("no_capacity", "سعة هذا النوع لا تكفي عدد الضيوف.", "This room type cannot fit the number of guests.");
    const free = await freeRooms(q, rt.id, r.check_in, r.check_out, old?.availability_id ?? null);
    if (free < r.rooms) fail("insufficient_rooms", `المتاح ${free} من أصل ${r.rooms} غرف مطلوبة، بعد خصم الغرف الملتزم بها في المنصة.`, `Only ${free} of the ${r.rooms} rooms needed are free after rooms already committed on the platform.`);
    if (await q.one("select 1 from hotel_offers where referral_id=$1 and room_type_id=$2 and status in ('active','accepted') and id is distinct from $3::uuid", [referralId, rt.id, offerId])) fail("duplicate_offer", "لديكم عرض سارٍ لنوع الغرفة نفسه. عدّله بدل إضافة عرض جديد.", "You already have an active offer for this room type. Edit it instead.");

    const total = v.price_per_night * r.rooms * r.nights;
    const g = await findAgreement(q, r.hotel_id, me.hotelId);
    const terms = termsOf(g);
    const discount = guestDiscount(terms, v.price_per_night, rt.base_price, r.rooms, r.nights);
    const split = splitBooking(terms, total, r.rooms, r.nights, s.vat_rate_bps, discount);
    const expires = new Date(Math.min(Date.now() + v.valid_hours * 36e5, Date.parse(r.check_in + "T23:59:59+03:00")));
    const held = v.availability === "held";
    if (old) await q.query("update availability_confirmations set released_at=now() where id=$1 and released_at is null", [old.availability_id]);
    const ac = await q.one(
      `insert into availability_confirmations(referral_id,hotel_id,room_type_id,rooms,check_in,check_out,mode,confirmed_by,confirmed_at,valid_until)
       values ($1,$2,$3,$4,$5,$6,$7,$8,case when $9 then now() end,$10) returning id`,
      [referralId, me.hotelId, rt.id, r.rooms, r.check_in, r.check_out, v.availability, held ? a.userId : null, held, expires.toISOString()]);
    const vals = [rt.id, ac.id, v.price_per_night, total, v.includes, v.breakfast, v.cancel_policy, v.free_cancel_hours, v.late_cancel_penalty, v.notes, expires.toISOString(), g.id, JSON.stringify(terms), split.commission, split.fee, discount, rt.base_price];
    let id = offerId;
    if (old) {
      await q.query(`update hotel_offers set room_type_id=$2,availability_id=$3,price_per_night=$4,total=$5,includes=$6,breakfast=$7,cancel_policy=$8,free_cancel_hours=$9,late_cancel_penalty=$10,notes=$11,expires_at=$12,
        agreement_id=$13,terms=$14::jsonb,commission_amount=$15,platform_fee=$16,discount_amount=$17,list_price=$18,seen_at=null,revision=revision+1,updated_at=now() where id=$1`, [offerId, ...vals]);
    } else {
      id = (await q.one(
        `insert into hotel_offers(code,referral_id,hotel_id,recipient_id,rooms,nights,created_by,room_type_id,availability_id,price_per_night,total,includes,breakfast,cancel_policy,free_cancel_hours,late_cancel_penalty,notes,expires_at,agreement_id,terms,commission_amount,platform_fee,discount_amount,list_price)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20::jsonb,$21,$22,$23,$24) returning id`,
        [makeCode("OF"), referralId, me.hotelId, rr.id, r.rooms, r.nights, a.userId, ...vals])).id;
      await q.query("update referral_recipients set status='offered', responded_at=coalesce(responded_at,now()) where id=$1", [rr.id]);
      await q.query("update referral_requests set status='offers_received', updated_at=now() where id=$1 and status='searching'", [referralId]);
    }
    await notify(q, r.hotel_id, old ? "offer_updated" : "offer_received", { code: r.code, hotel_ar: me.hotelName!.ar, hotel_en: me.hotelName!.en }, `/app/referrals/${referralId}`, "referral.view");
    await audit(q, byUser(a), old ? "offer.updated" : "offer.submitted", "offer", id, { referral: r.code, total, discount, availability: v.availability });
    return id as string;
  });
}

export async function withdrawOffer(d: Database, a: Actor, offerId: string) {
  const me = hotelActor(a, "offer.manage");
  await d.tx(async (q) => {
    const o = (await q.one("select referral_id from hotel_offers where id=$1 and hotel_id=$2", [mustUuid(offerId), me.hotelId])) ?? notFound();
    const r = await q.one("select * from referral_requests where id=$1 for update", [o.referral_id]);
    const u = await q.query("update hotel_offers set status='withdrawn', updated_at=now() where id=$1 and status='active' returning availability_id", [offerId]);
    if (!u.length) fail("offer_locked", "لا يمكن سحب العرض بعد اختياره أو انتهائه.", "An offer cannot be withdrawn once chosen or expired.");
    await q.query("update availability_confirmations set released_at=now() where id=$1", [u[0].availability_id]);
    if (!(await q.one("select 1 from hotel_offers where referral_id=$1 and status in ('active','accepted')", [r.id])))
      await q.query("update referral_requests set status='searching' where id=$1 and status='offers_received'", [r.id]);
    await notify(q, r.hotel_id, "offer_withdrawn", { code: r.code, hotel_ar: me.hotelName!.ar, hotel_en: me.hotelName!.en }, `/app/referrals/${r.id}`, "referral.view");
    await audit(q, byUser(a), "offer.withdrawn", "offer", offerId, { referral: r.code });
  });
}

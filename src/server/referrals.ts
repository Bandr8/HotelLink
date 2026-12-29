import { z } from "zod";
import type { Database, Db } from "./db";
import { audit, byUser, fail, hotelActor, mustUuid, notFound, type Actor, type HotelActor } from "./core";
import { notify } from "./notify";
import { rankHotels, type Candidate, type MatchRequest, type SenderPrefs } from "@/core/matching";
import { AMENITIES, ROOM_KINDS } from "@/core/labels";
import { addDays, isDay, nightsBetween, today } from "@/core/dates";
import { referralNumber } from "@/core/codes";
import { saPhone } from "./hotels";

const day = z.string().refine(isDay, "date");
const stay = z.object({
  rooms: z.coerce.number().int().min(1).max(50), guests_count: z.coerce.number().int().min(1).max(200),
  check_in: day, check_out: day, room_kind: z.enum(["any", ...Object.keys(ROOM_KINDS)] as [string, ...string[]]),
  budget: z.coerce.number().positive().max(10_000_000).transform((n) => Math.round(n * 100)), budget_basis: z.enum(["total", "per_room"]),
  city_id: z.string().min(1).max(40), neighborhood_id: z.string().max(40).nullish().transform((s) => s || null),
  radius_km: z.coerce.number().int().min(1).max(500), min_stars: z.coerce.number().int().min(1).max(5),
  needs: z.array(z.enum(Object.keys(AMENITIES) as [string, ...string[]])).max(12).default([]),
});
export const referralInput = stay.extend({
  // The name may wait until the guest books: the desk only needs a number to send the link to.
  guest_name: z.string().trim().max(120).refine((x) => !x || x.length > 1).default(""), guest_phone: saPhone, guest_email: z.union([z.literal(""), z.email().max(200)]).default(""),
  notes: z.string().trim().max(500).default(""), response_hours: z.coerce.number().int().min(1).max(72).default(6),
  match_mode: z.enum(["auto", "manual"]).default("auto"), recipients: z.array(z.string()).max(50).default([]), consent: z.boolean().default(false),
});
type Stay = z.infer<typeof stay>;

function checkStay(v: Stay) {
  if (v.check_in < today()) fail("past_date", "تاريخ الوصول في الماضي.", "The check-in date is in the past.");
  const n = nightsBetween(v.check_in, v.check_out);
  if (n < 1) fail("bad_dates", "تاريخ المغادرة يجب أن يكون بعد الوصول.", "Check-out must be after check-in.");
  if (n > 60) fail("too_long", "الحد الأعلى للإقامة 60 ليلة.", "The maximum stay is 60 nights.");
  if (v.guests_count < v.rooms) fail("few_guests", "عدد الضيوف أقل من عدد الغرف.", "There are fewer guests than rooms.");
}

/** Rooms not yet committed through NuzulLink on the busiest night of the stay. This is an upper bound, not live availability. */
export const FREE_ROOMS = (rt: string, from: string, to: string, except = "null::uuid") => `greatest(0, ${rt}.total_rooms - coalesce((
  select max(n) from (select sum(ac.rooms) n from generate_series(${from}::date, ${to}::date - 1, interval '1 day') night
    join availability_confirmations ac on ac.room_type_id = ${rt}.id and ac.released_at is null and ac.confirmed_at is not null
      and ac.valid_until > now() and ac.check_in <= night::date and ac.check_out > night::date and ac.id is distinct from ${except}
    group by night) busy), 0))::int`;

/** A hotel's first photo, as an address the browser can open. */
export const PHOTO = (hotel: string) => `(select coalesce(p.static_path, '/api/photos/' || p.id) from hotel_photos p where p.hotel_id=${hotel} and p.kind='photo' order by p.sort limit 1)`;

async function candidates(q: Db, me: string, v: { check_in: string; check_out: string }): Promise<(Candidate & Record<string, any>)[]> {
  const hotels = await q.query(
    `select h.id, h.status, h.city_id, h.lat, h.lng, h.stars, h.amenities, h.name_ar, h.name_en, h.category, n.name_ar hood_ar, n.name_en hood_en, ${PHOTO("h.id")} photo,
            (select count(*) from referral_recipients x join referral_requests y on y.id = x.referral_id where y.hotel_id = h.id and x.hotel_id = $1 and x.sent_at > now() - interval '30 days') returned,
            pr.accepting_referrals, coalesce(p.status,'none') pstatus, coalesce(mine.is_preferred,false) preferred,
            (coalesce(mine.is_blocked,false) or coalesce(theirs.is_blocked,false)) blocked
     from hotels h join hotel_preferences pr on pr.hotel_id = h.id join neighborhoods n on n.id = h.neighborhood_id
     left join hotel_partnerships p on p.hotel_a = least(h.id,$1::uuid) and p.hotel_b = greatest(h.id,$1::uuid)
     left join partner_preferences mine on mine.hotel_id = $1 and mine.partner_id = h.id
     left join partner_preferences theirs on theirs.hotel_id = h.id and theirs.partner_id = $1
     where h.id <> $1 and h.status = 'verified'`, [me]);
  const rooms = await q.query(`select r.hotel_id, r.kind, r.capacity, r.base_price, ${FREE_ROOMS("r", "$1", "$2")} free from room_types r where r.is_active`, [v.check_in, v.check_out]);
  return hotels.map((h) => ({
    id: h.id, status: h.status, cityId: h.city_id, point: { lat: h.lat, lng: h.lng }, stars: h.stars, accepting: h.accepting_referrals, amenities: h.amenities,
    partnership: h.pstatus === "active" ? "active" : h.pstatus === "pending" ? "pending" : "none", preferred: h.preferred, blocked: h.blocked,
    name_ar: h.name_ar, name_en: h.name_en, hood_ar: h.hood_ar, hood_en: h.hood_en, lat: h.lat, lng: h.lng, photo: h.photo as string | null, returned: h.returned,
    rooms: rooms.filter((r) => r.hotel_id === h.id).map((r) => ({ kind: r.kind, capacity: r.capacity, free: r.free, basePrice: r.base_price })),
  }));
}

export async function matchFor(q: Db, me: string, v: Stay) {
  const c = await q.one("select * from cities where id = $1", [v.city_id]);
  if (!c) return notFound();
  const n = v.neighborhood_id ? await q.one("select * from neighborhoods where id = $1 and city_id = $2", [v.neighborhood_id, v.city_id]) : null;
  if (v.neighborhood_id && !n) fail("bad_place", "اختر حيًا من المدينة نفسها.", "Choose a neighborhood in the same city.");
  const p = await q.one("select * from hotel_preferences where hotel_id = $1", [me]);
  const origin = { lat: (n ?? c).lat, lng: (n ?? c).lng };
  const req: MatchRequest = {
    hotelId: me, cityId: v.city_id, origin, radiusKm: v.radius_km, minStars: v.min_stars, rooms: v.rooms, guests: v.guests_count, roomKind: v.room_kind,
    budgetPerRoom: v.budget_basis === "total" ? Math.floor(v.budget / v.rooms) : v.budget, needs: v.needs,
  };
  const prefs: SenderPrefs = { maxRadiusKm: p.max_radius_km, minPartnerStars: p.min_partner_stars, relationship: p.preferred_relationship };
  const list = await candidates(q, me, v);
  const info = new Map(list.map((x) => [x.id, x]));
  return {
    origin, radius: Math.min(v.radius_km, p.max_radius_km),
    matches: rankHotels(req, prefs, list).map((m) => {
      const h = info.get(m.id)!;
      return { ...m, name_ar: h.name_ar as string, name_en: h.name_en as string, hood_ar: h.hood_ar as string, hood_en: h.hood_en as string, stars: h.stars, preferred: h.preferred, partnership: h.partnership, lat: h.lat as number, lng: h.lng as number, photo: h.photo as string | null, returned: h.returned as number };
    // Blocks are private: the other side only ever sees "not available".
    }).filter((m) => !m.reasons.includes("blocked")),
  };
}
export type MatchList = Awaited<ReturnType<typeof matchFor>>;

export async function previewMatches(d: Database, a: Actor, raw: unknown) {
  const me = hotelActor(a, "referral.create");
  const v = stay.parse(raw);
  checkStay(v);
  return matchFor(d, me.hotelId, v);
}

async function dispatch(q: Db, me: HotelActor, ref: { id: string; code: string; rooms: number; nights: number }, v: Stay, mode: "auto" | "manual", chosen: string[]) {
  const { matches } = await matchFor(q, me.hotelId, v);
  const ok = matches.filter((m) => m.eligible);
  if (mode === "manual") {
    if (!chosen.length) fail("no_recipients", "اختر فندقًا واحدًا على الأقل.", "Choose at least one hotel.");
    // Re-checked on the server: a tampered form cannot reach a hotel that is not authorised to get the request.
    if (chosen.some((id) => !ok.find((m) => m.id === id))) fail("not_eligible", "أحد الفنادق المختارة لم يعد مؤهلًا لاستقبال الطلب.", "One of the chosen hotels is no longer eligible for this request.");
  }
  const targets = mode === "auto" ? ok : ok.filter((m) => chosen.includes(m.id));
  let sent = 0;
  for (const m of targets) {
    const r = await q.query(
      `insert into referral_recipients(referral_id,hotel_id,source,score,score_detail,distance_km) values ($1,$2,$3,$4,$5::jsonb,$6)
       on conflict (referral_id,hotel_id) do update set status='sent', sent_at=now(), viewed_at=null, responded_at=null, decline_reason=null, source=excluded.source
       where referral_recipients.status = 'closed' returning id`,
      [ref.id, m.id, mode, m.score, JSON.stringify(m.parts), m.distanceKm]);
    if (!r.length) continue;
    sent++;
    await notify(q, m.id, "referral_received", { code: ref.code, hotel_ar: me.hotelName!.ar, hotel_en: me.hotelName!.en, rooms: ref.rooms, nights: ref.nights }, `/app/inbox/${ref.id}`, "offer.manage");
  }
  if (sent) await q.query("update referral_requests set status = case when status in ('submitted','expired') then 'searching' else status end, updated_at = now() where id = $1", [ref.id]);
  return sent;
}

async function freeNumber(q: Db) {
  for (;;) {
    const n = referralNumber();
    if (!(await q.one("select 1 from referral_requests where code = $1", [n]))) return n;
  }
}

export async function saveReferral(d: Database, a: Actor, raw: unknown, opts: { draft?: boolean; id?: string | null } = {}) {
  const me = hotelActor(a, "referral.create");
  const v = referralInput.parse(raw);
  checkStay(v);
  if (!opts.draft && !v.consent) fail("consent", "أكّد موافقة الضيف على مشاركة بياناته قبل الإرسال.", "Confirm the guest agreed to share their details before sending.");
  return d.tx(async (q) => {
    let guestId: string, id: string, code: string;
    const cols = [v.rooms, v.guests_count, v.check_in, v.check_out, v.room_kind, v.budget, v.budget_basis, v.city_id, v.neighborhood_id, v.radius_km, v.min_stars, v.needs, v.notes, v.match_mode];
    const status = opts.draft ? "draft" : "submitted";
    if (opts.id) {
      const old = (await q.one("select * from referral_requests where id = $1 and hotel_id = $2 for update", [mustUuid(opts.id), me.hotelId])) ?? notFound();
      if (old.status !== "draft") fail("bad_state", "لا يمكن تعديل الطلب بعد إرساله.", "A submitted request cannot be edited.");
      ({ id, code, guest_id: guestId } = old);
      await q.query("update guests set name=$2,phone=$3,email=$4 where id=$1", [guestId, v.guest_name, v.guest_phone, v.guest_email || null]);
      await q.query(`update referral_requests set rooms=$2,guests_count=$3,check_in=$4,check_out=$5,room_kind=$6,budget=$7,budget_basis=$8,city_id=$9,neighborhood_id=$10,radius_km=$11,min_stars=$12,needs=$13,notes=$14,match_mode=$15,
        guest_consent_at=case when $16 then now() end, status=$17, updated_at=now() where id=$1`, [id, ...cols, v.consent, status]);
    } else {
      guestId = (await q.one("insert into guests(hotel_id,name,phone,email) values ($1,$2,$3,$4) returning id", [me.hotelId, v.guest_name, v.guest_phone, v.guest_email || null])).id;
      code = await freeNumber(q);
      id = (await q.one(
        `insert into referral_requests(code,hotel_id,created_by,guest_id,rooms,guests_count,check_in,check_out,room_kind,budget,budget_basis,city_id,neighborhood_id,radius_km,min_stars,needs,notes,match_mode,guest_consent_at,status)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,case when $19 then now() end,$20) returning id`,
        [code, me.hotelId, a.userId, guestId, ...cols, v.consent, status])).id;
    }
    let sent = 0;
    if (!opts.draft) {
      await q.query("update referral_requests set submitted_at = now(), offers_deadline = now() + make_interval(hours => $2) where id = $1", [id, v.response_hours]);
      sent = await dispatch(q, me, { id, code, rooms: v.rooms, nights: nightsBetween(v.check_in, v.check_out) }, v, v.match_mode, v.recipients);
    }
    await audit(q, byUser(a), opts.draft ? "referral.draft_saved" : "referral.submitted", "referral", id, { code, recipients: sent });
    return { id, code, sent };
  });
}

const LIVE = ["submitted", "searching", "offers_received", "sent_to_guest"];
/** Send an open request to more partners, or reopen one whose hotel cancelled. */
export async function addRecipients(d: Database, a: Actor, id: string, chosen: string[]) {
  const me = hotelActor(a, "referral.create");
  return d.tx(async (q) => {
    const r = (await q.one("select * from referral_requests where id=$1 and hotel_id=$2 for update", [mustUuid(id), me.hotelId])) ?? notFound();
    if (![...LIVE, "expired"].includes(r.status) || r.check_in < today()) fail("bad_state", "لا يمكن إرسال هذا الطلب الآن.", "This request cannot be sent now.");
    const sent = await dispatch(q, me, r, r, "manual", chosen);
    await q.query("update referral_requests set offers_deadline = greatest(offers_deadline, now() + interval '6 hours') where id=$1", [id]);
    await audit(q, byUser(a), "referral.recipients_added", "referral", id, { sent });
    return sent;
  });
}

export async function closeOffers(q: Db, referralId: string, status: "rejected" | "withdrawn", exceptOffer: string | null = null) {
  await q.query("update availability_confirmations set released_at = now() where released_at is null and id in (select availability_id from hotel_offers where referral_id=$1 and status='active' and id is distinct from $2::uuid)", [referralId, exceptOffer]);
  await q.query("update hotel_offers set status=$2, updated_at=now() where referral_id=$1 and status='active' and id is distinct from $3::uuid", [referralId, status, exceptOffer]);
}
export async function closeRecipients(q: Db, r: { id: string; code: string }, exceptHotel: string | null = null) {
  const rows = await q.query("update referral_recipients set status='closed' where referral_id=$1 and status in ('sent','viewed','offered') and hotel_id is distinct from $2::uuid returning hotel_id", [r.id, exceptHotel]);
  for (const x of rows) await notify(q, x.hotel_id, "referral_closed", { code: r.code }, `/app/inbox/${r.id}`, "offer.manage");
}

export async function cancelReferral(d: Database, a: Actor, id: string, reason: string) {
  const me = hotelActor(a, "referral.create");
  await d.tx(async (q) => {
    const r = (await q.one("select * from referral_requests where id=$1 and hotel_id=$2 for update", [mustUuid(id), me.hotelId])) ?? notFound();
    if (![...LIVE, "draft"].includes(r.status)) fail("bad_state", "لا يمكن إلغاء هذا الطلب.", "This request cannot be cancelled.");
    if (await q.one("select 1 from bookings where referral_id=$1 and status not in ('cancelled','refunded')", [id])) fail("has_booking", "ألغِ الحجز المرتبط أولًا.", "Cancel the linked booking first.");
    await closeOffers(q, id, "rejected");
    await closeRecipients(q, r);
    await q.query("update booking_links set revoked_at = now() where referral_id=$1 and revoked_at is null", [id]);
    await q.query("update referral_requests set status='cancelled', cancel_reason=$2, closed_at=now(), updated_at=now() where id=$1", [id, reason.trim().slice(0, 300) || null]);
    await audit(q, byUser(a), "referral.cancelled", "referral", id, { reason });
  });
}

/** Sender's own view, including the guest's contact details. */
export async function getReferral(q: Db, hotelId: string, id: string) {
  const r = await q.one(
    `select r.*, g.name guest_name, g.phone guest_phone, g.email guest_email, c.name_ar city_ar, c.name_en city_en, n.name_ar hood_ar, n.name_en hood_en, u.name created_by_name
     from referral_requests r join guests g on g.id=r.guest_id join cities c on c.id=r.city_id left join neighborhoods n on n.id=r.neighborhood_id left join users u on u.id=r.created_by
     where r.id=$1 and r.hotel_id=$2`, [mustUuid(id), hotelId]);
  return r ?? notFound();
}
export const referralRecipients = (q: Db, id: string) =>
  q.query(`select rr.*, h.name_ar, h.name_en, h.stars, h.lat, h.lng, ${PHOTO("h.id")} photo, (select min(base_price) from room_types t where t.hotel_id=h.id and t.is_active) from_price, n.name_ar hood_ar, n.name_en hood_en, c.name_ar city_ar, c.name_en city_en from referral_recipients rr join hotels h on h.id=rr.hotel_id join neighborhoods n on n.id=h.neighborhood_id join cities c on c.id=h.city_id where rr.referral_id=$1 order by rr.score desc`, [id]);
export const referralOffers = (q: Db, id: string) =>
  q.query(`select o.*, h.name_ar, h.name_en, h.stars, h.category, h.lat, h.lng, ${PHOTO("h.id")} photo, extract(epoch from rr.responded_at - rr.sent_at)::float8 / 60 reply_mins, n.name_ar hood_ar, n.name_en hood_en, c.name_ar city_ar, c.name_en city_en, rt.name_ar room_ar, rt.name_en room_en, rt.kind room_kind, rt.capacity, rr.distance_km, ac.mode, ac.confirmed_at
    from hotel_offers o join hotels h on h.id=o.hotel_id join neighborhoods n on n.id=h.neighborhood_id join cities c on c.id=h.city_id join room_types rt on rt.id=o.room_type_id join referral_recipients rr on rr.id=o.recipient_id
    join availability_confirmations ac on ac.id=o.availability_id where o.referral_id=$1 order by array_position(array['accepted','active','rejected','expired','withdrawn'], o.status), o.guest_total`, [id]);
/** The referring hotel has opened its offers, so each hosting hotel sees that its offer is being reviewed. */
export const markOffersSeen = (q: Db, id: string) => q.query("update hotel_offers set seen_at=now() where referral_id=$1 and status='active' and seen_at is null", [id]);

/** Hosting hotel's view. No guest name, phone or email: those are released only with a confirmed or paid booking. */
export async function getIncoming(q: Db, hotelId: string, id: string) {
  const r = await q.one(
    `select r.id, r.code, r.rooms, r.guests_count, r.check_in, r.check_out, r.nights, r.room_kind, r.budget, r.budget_basis, r.city_id, r.radius_km, r.min_stars, r.needs, r.notes,
            r.status referral_status, r.offers_deadline, rr.id recipient_id, rr.status, rr.score, rr.score_detail, rr.distance_km, rr.sent_at, rr.viewed_at, rr.responded_at, rr.decline_reason,
            h.name_ar, h.name_en, h.stars, h.id sender_id, c.name_ar city_ar, c.name_en city_en, n.name_ar hood_ar, n.name_en hood_en
     from referral_recipients rr join referral_requests r on r.id=rr.referral_id join hotels h on h.id=r.hotel_id join cities c on c.id=r.city_id left join neighborhoods n on n.id=r.neighborhood_id
     where rr.referral_id=$1 and rr.hotel_id=$2`, [mustUuid(id), hotelId]);
  return r ?? notFound();
}
export const markViewed = (q: Db, id: string, hotelId: string) =>
  q.query("update referral_recipients set status='viewed', viewed_at=now() where referral_id=$1 and hotel_id=$2 and status='sent'", [id, hotelId]);

export async function declineIncoming(d: Database, a: Actor, id: string, reason: string) {
  const me = hotelActor(a, "offer.manage");
  await d.tx(async (q) => {
    const r = (await q.one("select r.code, r.hotel_id, rr.* from referral_recipients rr join referral_requests r on r.id=rr.referral_id where rr.referral_id=$1 and rr.hotel_id=$2 for update of rr", [mustUuid(id), me.hotelId])) ?? notFound();
    if (!["sent", "viewed"].includes(r.status)) fail("bad_state", "لا يمكن الاعتذار عن هذا الطلب الآن.", "This request cannot be declined now.");
    await q.query("update referral_recipients set status='declined', responded_at=now(), decline_reason=$2 where id=$1", [r.id, reason.trim().slice(0, 300) || null]);
    const owner = await q.one("select hotel_id from referral_requests where id=$1", [id]);
    await notify(q, owner.hotel_id, "referral_declined", { code: r.code, hotel_ar: me.hotelName!.ar, hotel_en: me.hotelName!.en }, `/app/referrals/${id}`, "referral.view");
    await audit(q, byUser(a), "referral.declined", "referral", id, { reason });
  });
}
export const defaultDates = () => ({ from: today(), to: addDays(today(), 1) });

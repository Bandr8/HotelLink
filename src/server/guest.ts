import type { Db } from "./db";
import { linkFromToken } from "./links";
import { today } from "@/core/dates";

/** Everything the public booking page may show. Hotel contacts, commission and platform figures are never selected here. */
export async function guestView(q: Db, token: string, opened = false) {
  const link = await linkFromToken(q, token);
  if (opened) await q.query("update booking_links set open_count=open_count+1, first_opened_at=coalesce(first_opened_at,now()) where id=$1", [link.id]);
  const r = await q.one(
    `select r.code, r.rooms, r.guests_count, r.check_in, r.check_out, r.nights, r.status, split_part(g.name,' ',1) first_name, g.name guest_name, right(g.phone,3) phone_end, r.alternative_requested_at, h.name_ar host_ar, h.name_en host_en, h.phone host_phone, c.name_ar city_ar, c.name_en city_en
     from referral_requests r join guests g on g.id=r.guest_id join hotels h on h.id=r.hotel_id join cities c on c.id=r.city_id where r.id=$1`, [link.referral_id]);
  const b = await q.one(
    `select b.id, b.code, b.offer_id, b.status, b.total, b.discount_amount, b.vat_amount, b.vat_rate_bps, b.hold_expires_at, b.guest_name, b.guest_phone, b.guest_email, b.check_in, b.check_out, b.rooms, b.confirmation_ref, b.confirmed_at, b.checked_in_at, b.cancel_reason, b.created_at,
            p.status pay_status, p.mode pay_mode, p.method, p.card_last4, p.provider_ref, p.settled_at paid_at
     from bookings b left join payments p on p.booking_id=b.id and p.status in ('succeeded','refunded','partially_refunded') and p.failure_code is null
     where b.referral_id=$1 order by (b.status not in ('cancelled','refunded')) desc, (p.id is not null) desc, b.created_at desc limit 1`, [link.referral_id]);
  const refund = b && (await q.one("select amount, status from refunds where booking_id=$1 and reason<>'late_or_duplicate_payment' order by created_at desc limit 1", [b.id]));
  const linkOk = !link.revoked_at && new Date(link.expires_at) > new Date();
  const offers = await q.query(
    `select o.id, o.price_per_night, o.total, o.discount_amount, o.guest_total, o.rooms, o.nights, o.includes, o.breakfast, o.cancel_policy, o.free_cancel_hours, o.late_cancel_penalty, o.notes, o.expires_at, o.status, (ac.confirmed_at is not null) confirmed,
            h.id hotel_id, h.name_ar, h.name_en, h.stars, h.category, h.lat, h.lng, h.about_ar, h.about_en, h.is_demo, n.name_ar hood_ar, n.name_en hood_en, c.name_ar city_ar, c.name_en city_en, rt.name_ar room_ar, rt.name_en room_en, rt.capacity, rr.distance_km
     from hotel_offers o join availability_confirmations ac on ac.id=o.availability_id join hotels h on h.id=o.hotel_id join neighborhoods n on n.id=h.neighborhood_id join cities c on c.id=h.city_id
     join room_types rt on rt.id=o.room_type_id join referral_recipients rr on rr.id=o.recipient_id
     where o.referral_id=$1 and o.shared and h.status='verified' and ((o.status='active' and o.expires_at > now() and $2) or o.id=$3::uuid) order by o.guest_total`, [link.referral_id, linkOk && r.status === "sent_to_guest" && r.check_in >= today(), b?.offer_id ?? null]);
  const photos = await q.query("select id, hotel_id, static_path from hotel_photos where kind='photo' and hotel_id=any($1::uuid[]) order by sort", [offers.map((o) => o.hotel_id)]);
  for (const o of offers) o.photos = photos.filter((p) => p.hotel_id === o.hotel_id).map((p) => p.static_path ?? `/api/photos/${p.id}`);
  const paid = b && !["awaiting_payment", "pending_availability"].includes(b.status) && !!b.pay_status;
  // The hotel's address and phone are useful only to a guest who has actually booked it.
  const stay = paid ? await q.one("select h.name_ar, h.name_en, h.stars, h.address, h.phone, h.lat, h.lng from hotels h join bookings b on b.receiving_hotel_id=h.id where b.id=$1", [b.id]) : null;
  const chosen = b && offers.find((o) => o.id === b.offer_id);
  return { link: { expires_at: link.expires_at as Date, ok: linkOk }, r, booking: b ?? null, paid: !!paid, refund: refund ?? null, offers: offers.filter((o) => o.status === "active" || o.id === b?.offer_id), chosen: chosen ?? null, stay };
}
export type GuestView = Awaited<ReturnType<typeof guestView>>;

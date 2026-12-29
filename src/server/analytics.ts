import type { Db } from "./db";
import { addDays, today } from "@/core/dates";

export type Range = { from: string; to: string };
export function parseRange(p: { from?: string; to?: string; range?: string }): Range & { key: string } {
  const t = today();
  const ok = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
  if (ok(p.from) && ok(p.to) && p.from! <= p.to!) return { from: p.from!, to: p.to!, key: "custom" };
  const days = { "30": 30, "90": 90, "365": 365 }[p.range ?? ""] ?? 180;
  return { from: addDays(t, 1 - days), to: t, key: String(days) };
}
const inRange = (col: string, i = 2) => `(${col} at time zone 'Asia/Riyadh')::date between $${i} and $${i + 1}`;
const EARNED = "('booked')";

export async function hotelStats(q: Db, hotelId: string, r: Range) {
  const p = [hotelId, r.from, r.to];
  const [sent, recv, money, resp, offers, trips] = await Promise.all([
    q.one(`select count(*) filter (where status<>'draft') total, count(*) filter (where status in ${EARNED}) won, count(*) filter (where status in ('submitted','searching')) fresh, count(*) filter (where status in ('offers_received','sent_to_guest')) pending, count(*) filter (where status in ('expired','cancelled')) ended from referral_requests where hotel_id=$1 and ${inRange("created_at")}`, p),
    q.one(`select count(*) total, count(*) filter (where status='offered' or responded_at is not null and status<>'declined') offered from referral_recipients where hotel_id=$1 and ${inRange("sent_at")}`, p),
    q.one(
      `select coalesce(sum(booking_amount) filter (where receiving_hotel_id=$1),0)::bigint revenue,
              coalesce(sum((select b.discount_amount from bookings b where b.id=booking_id)) filter (where kind='referral' and receiving_hotel_id=$1),0)::bigint discount_in, coalesce(sum((select b.discount_amount from bookings b where b.id=booking_id)) filter (where kind='referral' and referring_hotel_id=$1),0)::bigint discount_out, coalesce(sum(receiving_net) filter (where receiving_hotel_id=$1),0)::bigint net,
              coalesce(sum(commission_amount) filter (where referring_hotel_id=$1),0)::bigint earned,  
              coalesce(sum(commission_amount) filter (where receiving_hotel_id=$1),0)::bigint paid_out, coalesce(sum(platform_fee) filter (where receiving_hotel_id=$1),0)::bigint fees,
              count(*) filter (where receiving_hotel_id=$1 and kind='referral') bookings_in
       from commissions where $1::uuid in (referring_hotel_id,receiving_hotel_id) and status<>'cancelled' and ${inRange("created_at")}`, p),
    q.one(`select avg(extract(epoch from responded_at - sent_at))/60 mins from referral_recipients where hotel_id=$1 and responded_at is not null and ${inRange("sent_at")}`, p),
    q.one(`select count(*) filter (where r.hotel_id=$1) got, count(*) filter (where o.hotel_id=$1) made, count(*) filter (where o.hotel_id=$1 and o.status='accepted') taken from hotel_offers o join referral_requests r on r.id=o.referral_id where $1::uuid in (r.hotel_id,o.hotel_id) and ${inRange("o.created_at")}`, p),
    // A successful booking is one the guest paid for and nobody cancelled. Guests are counted from those bookings only.
    q.one(`select count(*) filter (where b.referring_hotel_id=$1) trips_out, count(*) filter (where b.receiving_hotel_id=$1) trips_in, coalesce(sum(r.guests_count) filter (where b.referring_hotel_id=$1),0)::int guests_out, coalesce(sum(r.guests_count) filter (where b.receiving_hotel_id=$1),0)::int guests_in
       from bookings b join referral_requests r on r.id=b.referral_id where $1::uuid in (b.referring_hotel_id,b.receiving_hotel_id) and b.status in ('paid','confirmed','completed') and ${inRange("b.created_at")}`, p),
  ]);
  return { sent: sent.total, won: sent.won, rate: sent.total ? sent.won / sent.total : null, fresh: sent.fresh, pending: sent.pending, ended: sent.ended, received: recv.total, offered: recv.offered, ...offers, ...trips, ...money, responseMins: resp.mins === null ? null : Number(resp.mins) } as {
    sent: number; won: number; fresh: number; pending: number; ended: number; got: number; made: number; taken: number; trips_out: number; trips_in: number; guests_out: number; guests_in: number; discount_in: number; discount_out: number; rate: number | null; received: number; offered: number; revenue: number; net: number; earned: number; paid_out: number; fees: number; bookings_in: number; responseMins: number | null };
}
/** Commission money already transferred to this hotel (kept apart from `received`, which counts referrals). */
export const commissionPaid = async (q: Db, hotelId: string, r: Range) =>
  (await q.one(`select coalesce(sum(commission_amount),0)::bigint n from commissions where referring_hotel_id=$1 and status='paid' and ${inRange("created_at")}`, [hotelId, r.from, r.to])).n as number;

/** Weekly buckets under 100 days, monthly above. */
export async function hotelTrend(q: Db, hotelId: string, r: Range) {
  const unit = (Date.parse(r.to) - Date.parse(r.from)) / 864e5 > 100 ? "month" : "week";
  return q.query(
    `with b as (select generate_series(date_trunc('${unit}',$2::date), $3::date, interval '1 ${unit}')::date d)
     select b.d::text "day",
       (select count(*) from referral_requests x where x.hotel_id=$1 and x.status<>'draft' and date_trunc('${unit}', x.created_at at time zone 'Asia/Riyadh')::date=b.d) sent,
       (select count(*) from referral_requests x where x.hotel_id=$1 and x.status in ${EARNED} and date_trunc('${unit}', x.created_at at time zone 'Asia/Riyadh')::date=b.d) won,
       (select count(*) from referral_recipients x where x.hotel_id=$1 and date_trunc('${unit}', x.sent_at at time zone 'Asia/Riyadh')::date=b.d) received,
       (select coalesce(sum(commission_amount),0)::bigint from commissions x where x.referring_hotel_id=$1 and x.status<>'cancelled' and date_trunc('${unit}', x.created_at at time zone 'Asia/Riyadh')::date=b.d) earned,
       (select coalesce(sum(booking_amount),0)::bigint from commissions x where x.receiving_hotel_id=$1 and x.status<>'cancelled' and date_trunc('${unit}', x.created_at at time zone 'Asia/Riyadh')::date=b.d) revenue
     from b order by b.d`, [hotelId, r.from, r.to]).then((rows) => ({ unit, rows }));
}
export const topPartners = (q: Db, hotelId: string, r: Range) => q.query(
  `select h.id, h.name_ar, h.name_en, count(*) filter (where c.referring_hotel_id=$1) sent, count(*) filter (where c.receiving_hotel_id=$1) received,
     coalesce(sum(c.commission_amount) filter (where c.referring_hotel_id=$1),0)::bigint earned, coalesce(sum(c.booking_amount) filter (where c.receiving_hotel_id=$1),0)::bigint revenue
   from commissions c join hotels h on h.id = case when c.referring_hotel_id=$1 then c.receiving_hotel_id else c.referring_hotel_id end
   where $1::uuid in (c.referring_hotel_id,c.receiving_hotel_id) and c.status<>'cancelled' and c.kind='referral' and ${inRange("c.created_at")} group by h.id order by count(*) desc, earned desc limit 6`, [hotelId, r.from, r.to]);
/** Referrals sent by weekday, Sunday first. */
export const byWeekday = (q: Db, hotelId: string, r: Range) => q.query(
  `select g.d "day", count(x.id) total, count(x.id) filter (where x.status in ${EARNED}) won from generate_series(0,6) g(d)
   left join referral_requests x on extract(dow from x.created_at at time zone 'Asia/Riyadh')=g.d and x.hotel_id=$1 and x.status<>'draft' and ${inRange("x.created_at")} group by g.d order by g.d`, [hotelId, r.from, r.to]);

export async function platformStats(q: Db, r: Range) {
  const p = [r.from, r.to];
  const [h, ref, bk, m, of] = await Promise.all([
    q.one("select count(*) filter (where status='verified') verified, count(*) filter (where status='pending') pending from hotels"),
    q.one(`select count(*) filter (where status<>'draft') total, count(*) filter (where status='booked') won, count(*) filter (where status in ('submitted','searching')) fresh, count(*) filter (where status in ('offers_received','sent_to_guest')) pending from referral_requests where ${inRange("created_at", 1)}`, p),
    q.one(`select count(*) filter (where status in ('paid','confirmed','completed')) n, coalesce(sum(total) filter (where status in ('paid','confirmed','completed')),0)::bigint gmv, coalesce(sum(discount_amount) filter (where status in ('paid','confirmed','completed')),0)::bigint discounts from bookings where ${inRange("created_at", 1)}`, p),
    q.one(`select coalesce(sum(platform_fee),0)::bigint fees, coalesce(sum(platform_fee) filter (where status in ('approved','paid')),0)::bigint secured, coalesce(sum(commission_amount),0)::bigint commissions from commissions where status<>'cancelled' and ${inRange("created_at", 1)}`, p),
    q.one(`select count(*) offers from hotel_offers where ${inRange("created_at", 1)}`, p),
  ]);
  return { ...h, ...of, fresh: ref.fresh, pending_requests: ref.pending, discounts: bk.discounts, referrals: ref.total, won: ref.won, rate: ref.total ? ref.won / ref.total : null, bookings: bk.n, gmv: bk.gmv, ...m } as Record<string, number>;
}
export async function platformTrend(q: Db, r: Range) {
  const unit = (Date.parse(r.to) - Date.parse(r.from)) / 864e5 > 100 ? "month" : "week";
  const rows = await q.query(
    `with b as (select generate_series(date_trunc('${unit}',$1::date), $2::date, interval '1 ${unit}')::date d)
     select b.d::text "day", (select count(*) from referral_requests x where x.status<>'draft' and date_trunc('${unit}', x.created_at at time zone 'Asia/Riyadh')::date=b.d) sent,
       (select count(*) from referral_requests x where x.status='booked' and date_trunc('${unit}', x.created_at at time zone 'Asia/Riyadh')::date=b.d) won,
       (select coalesce(sum(platform_fee),0)::bigint from commissions x where x.status<>'cancelled' and date_trunc('${unit}', x.created_at at time zone 'Asia/Riyadh')::date=b.d) fees,
       (select coalesce(sum(booking_amount),0)::bigint from commissions x where x.status<>'cancelled' and date_trunc('${unit}', x.created_at at time zone 'Asia/Riyadh')::date=b.d) gmv
     from b order by b.d`, [r.from, r.to]);
  return { unit, rows };
}

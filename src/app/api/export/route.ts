import { can } from "@/server/core";
import { currentActor, getDb } from "@/server/web";
import { parseRange } from "@/server/analytics";
import { audit, byUser } from "@/server/core";

// A leading quote stops spreadsheet programs from running a cell as a formula.
const cell = (v: unknown) => { let s = v === null || v === undefined ? "" : v instanceof Date ? v.toISOString() : String(v); if (/^[=+\-@\t\r]/.test(s) && typeof v !== "number") s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
const Q: Record<string, { hotel: string; admin: string; sql: string }> = {
  referrals: { hotel: "referral.view", admin: "admin.view", sql: `select r.code as referral, h.name_en as referring_hotel, r.status, r.rooms, r.nights, r.check_in, r.check_out, r.budget/100.0 as budget_per_night_sar, r.budget_basis, r.created_at from referral_requests r join hotels h on h.id=r.hotel_id where ($1::uuid is null or r.hotel_id=$1) and r.status<>'draft'` },
  bookings: { hotel: "booking.view", admin: "admin.view", sql: `select r.code as booking, q.code as referral, a.name_en as referring_hotel, b.name_en as receiving_hotel, r.status, r.rooms, r.check_in, r.check_out, r.discount_amount/100.0 as guest_discount_sar, r.total/100.0 as total_sar, r.vat_amount/100.0 as vat_sar, (select p.mode from payments p where p.booking_id=r.id order by p.created_at desc limit 1) as payment_mode, r.created_at from bookings r join referral_requests q on q.id=r.referral_id join hotels a on a.id=r.referring_hotel_id join hotels b on b.id=r.receiving_hotel_id where ($1::uuid is null or $1 in (r.referring_hotel_id,r.receiving_hotel_id))` },
  commissions: { hotel: "finance.view", admin: "admin.view", sql: `select r.code as commission, r.kind, k.code as booking, q.code as referral, a.name_en as referring_hotel, b.name_en as receiving_hotel, r.booking_amount/100.0 as booking_sar, r.commission_amount/100.0 as commission_sar, r.platform_fee/100.0 as platform_fee_sar, r.receiving_net/100.0 as receiving_net_sar, r.status, s.code as settlement, s.settled_on, r.created_at from commissions r join bookings k on k.id=r.booking_id join referral_requests q on q.id=r.referral_id join hotels a on a.id=r.referring_hotel_id join hotels b on b.id=r.receiving_hotel_id left join commission_settlements s on s.id=r.settlement_id where ($1::uuid is null or $1 in (r.referring_hotel_id,r.receiving_hotel_id))` },
};
export async function GET(req: Request) {
  const a = await currentActor(), p = new URL(req.url).searchParams, type = p.get("type") ?? "";
  if (!a || a.mustChange) return new Response(null, { status: 401 });
  const q = Object.hasOwn(Q, type) ? Q[type] : null;
  if (!q) return new Response(null, { status: 404 });
  if (!can(a, a.platform ? q.admin : q.hotel) || (!a.platform && !a.hotelId)) return new Response(null, { status: 403 });
  const d = await getDb(), r = p.has("from") || p.has("range") ? parseRange({ from: p.get("from") ?? "", to: p.get("to") ?? "", range: p.get("range") ?? "" }) : { from: "2000-01-01", to: "2100-01-01" };
  const rows = await d.query(`${q.sql} and (r.created_at at time zone 'Asia/Riyadh')::date between $2 and $3 order by r.created_at desc limit 20000`, [a.platform ? null : a.hotelId, r.from, r.to]);
  await audit(d, byUser(a), "report.exported", "report", null, { type, rows: rows.length });
  const head = rows.length ? Object.keys(rows[0]) : ["no_records"];
  return new Response("\ufeff" + [head.join(","), ...rows.map((x) => head.map((k) => cell(x[k])).join(","))].join("\r\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="nuzullink-${type}.csv"`, "cache-control": "private, no-store" } });
}

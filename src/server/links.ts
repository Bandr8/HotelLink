import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Database, Db } from "./db";
import { audit, byUser, fail, getSettings, hotelActor, isUuid, mustUuid, notFound, type Actor } from "./core";
import { today } from "@/core/dates";

/** Env secret in production. In demo mode a random one is generated once and kept with the demo data. */
async function secret(q: Db) {
  const env = process.env.APP_SECRET;
  if (env && env.length >= 32) return env;
  if (process.env.NODE_ENV === "production" && process.env.DEMO_MODE !== "1") throw new Error("APP_SECRET (32+ characters) is required in production");
  await q.query("insert into platform_settings(key,value) values ('app_secret',$1::jsonb) on conflict (key) do nothing", [JSON.stringify(randomBytes(32).toString("base64url"))]);
  return (await q.one("select value from platform_settings where key='app_secret'")).value as string;
}
const mac = (key: string, id: string) => createHmac("sha256", key).update("booking-link:" + id).digest().subarray(0, 16);

/** The token is derived, never stored, so a database leak does not expose working guest links. */
export async function linkToken(q: Db, id: string) {
  return Buffer.concat([Buffer.from(id.replace(/-/g, ""), "hex"), mac(await secret(q), id)]).toString("base64url");
}
export async function linkFromToken(q: Db, token: string) {
  const b = Buffer.from(/^[\w-]{43}$/.test(token) ? token : "", "base64url");
  if (b.length !== 32) return notFound();
  const h = b.subarray(0, 16).toString("hex");
  const id = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  if (!isUuid(id) || !timingSafeEqual(b.subarray(16), mac(await secret(q), id))) return notFound();
  return (await q.one("select * from booking_links where id=$1", [id])) ?? notFound();
}

export async function shareWithGuest(d: Database, a: Actor, referralId: string, offerIds: string[]) {
  const me = hotelActor(a, "referral.create");
  const s = await getSettings(d);
  return d.tx(async (q) => {
    const r = (await q.one("select * from referral_requests where id=$1 and hotel_id=$2 for update", [mustUuid(referralId), me.hotelId])) ?? notFound();
    if (!["offers_received", "sent_to_guest"].includes(r.status) || r.check_in < today()) fail("bad_state", "لا يمكن مشاركة العروض في هذه الحالة.", "Offers cannot be shared in this state.");
    offerIds.forEach(mustUuid);
    const rows = await q.query("update hotel_offers set shared = (id = any($2::uuid[])) where referral_id=$1 and status='active' and expires_at > now() returning id, shared", [referralId, offerIds]);
    if (!rows.some((x) => x.shared)) fail("no_offers", "اختر عرضًا ساريًا واحدًا على الأقل.", "Choose at least one active offer.");
    let link = await q.one("select * from booking_links where referral_id=$1 and revoked_at is null and expires_at > now()", [referralId]);
    if (!link) {
      await q.query("update booking_links set revoked_at=now() where referral_id=$1 and revoked_at is null", [referralId]);
      link = await q.one("insert into booking_links(referral_id,created_by,expires_at) values ($1,$2,now() + make_interval(hours => $3)) returning *", [referralId, a.userId, s.link_hours]);
    }
    await q.query("update referral_requests set status='sent_to_guest', sent_to_guest_at=coalesce(sent_to_guest_at,now()), updated_at=now() where id=$1", [referralId]);
    await audit(q, byUser(a), "referral.shared_with_guest", "referral", referralId, { offers: rows.filter((x) => x.shared).length });
    return linkToken(q, link.id);
  });
}
export async function currentLink(q: Db, referralId: string) {
  const l = await q.one("select * from booking_links where referral_id=$1 and revoked_at is null", [referralId]);
  return l ? { token: await linkToken(q, l.id), expires_at: l.expires_at as Date, open_count: l.open_count as number, first_opened_at: l.first_opened_at as Date | null } : null;
}
export async function revokeLink(d: Database, a: Actor, referralId: string) {
  const me = hotelActor(a, "referral.create");
  await d.tx(async (q) => {
    (await q.one("select 1 from referral_requests where id=$1 and hotel_id=$2 for update", [mustUuid(referralId), me.hotelId])) ?? notFound();
    if (await q.one("select 1 from bookings where referral_id=$1 and status not in ('cancelled','refunded')", [referralId])) fail("has_booking", "بدأ الضيف حجزًا بهذا الرابط، فلا يمكن إيقافه.", "The guest has started a booking with this link, so it cannot be revoked.");
    await q.query("update booking_links set revoked_at=now() where referral_id=$1 and revoked_at is null", [referralId]);
    await audit(q, byUser(a), "referral.link_revoked", "referral", referralId);
  });
}

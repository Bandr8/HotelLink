import { openDatabase, type Database } from "@/server/db";
import { actorFromToken, login } from "@/server/auth";
import { decideHotel, registerHotel } from "@/server/hotels";
import { invitePartner, respondPartner } from "@/server/partners";
import { saveReferral } from "@/server/referrals";
import { submitOffer } from "@/server/offers";
import { shareWithGuest } from "@/server/links";
import { selectOffer, settlePayment, startPayment } from "@/server/bookings";
import { sandboxResult } from "@/server/payments";
import { hashPassword } from "@/server/auth";
import { addDays, today } from "@/core/dates";
import type { Actor } from "@/server/core";

export const PW = "test-password-1";
export async function freshDb(): Promise<Database> {
  const url = process.env.TEST_DATABASE_URL;
  if (url) {
    const boot = new (await import("pg")).default.Client({ connectionString: url });
    await boot.connect();
    await boot.query("drop schema public cascade; create schema public");
    await boot.end();
  }
  return openDatabase(url ?? "memory://");
}
export async function act(d: Database, email: string): Promise<Actor> {
  return (await actorFromToken(d, (await login(d, email, PW, null, null)).token))!;
}
let seq = 1;
export async function admin(d: Database) {
  await d.query("insert into users(name,email,password_hash,platform_role) values ('Admin','admin@t.test',$1,'platform_admin') on conflict do nothing", [await hashPassword(PW)]);
  return act(d, "admin@t.test");
}
export async function hotel(d: Database, slug: string, over: object = {}, verify = true) {
  const n = seq++;
  const r = await registerHotel(d, {
    name_ar: "فندق " + slug, name_en: "Hotel " + slug, category: "hotel", stars: 4, city_id: "riyadh", neighborhood_id: "ruh-olaya", address: "Test street 1", lat: 24.70, lng: 46.69,
    phone: "0110000000", email: `${slug}@t.test`, website: "", rep_name: "Rep " + slug, rep_title: "GM", rep_phone: "0500000000", about_ar: "", about_en: "", amenities: ["wifi", "parking"],
    cr_number: String(1010000000 + n), tourism_license: "LIC-" + n, password: PW,
    rooms: [{ name_ar: "غرفة", name_en: "Double", kind: "standard", capacity: 2, total_rooms: 10, base_price: 480 }], ...over,
  });
  if (verify) await decideHotel(d, await admin(d), r.hotelId, "verified");
  const actor = await act(d, `${slug}@t.test`);
  const room = (await d.one("select id from room_types where hotel_id=$1", [r.hotelId])).id as string;
  return { id: r.hotelId, actor, room };
}
export type TestHotel = Awaited<ReturnType<typeof hotel>>;
export async function befriend(d: Database, a: TestHotel, b: TestHotel) {
  await invitePartner(d, a.actor, b.id);
  const p = await d.one("select id from hotel_partnerships where hotel_a=least($1::uuid,$2::uuid) and hotel_b=greatest($1::uuid,$2::uuid)", [a.id, b.id]);
  await respondPartner(d, b.actor, p.id, true);
  return p.id as string;
}
/** The brief's own example: 3 rooms, 2 nights, Riyadh, SAR 1,500 a night in total, 4-star. */
export const request = (over: object = {}) => ({
  guest_name: "Guest Private Name", guest_phone: "0512345678", guest_email: "", rooms: 3, guests_count: 6, check_in: addDays(today(), 5), check_out: addDays(today(), 7),
  room_kind: "any", budget: 1500, budget_basis: "total", city_id: "riyadh", neighborhood_id: "ruh-olaya", radius_km: 15, min_stars: 4, needs: [], notes: "", consent: true, ...over,
});
export const offer = (room: string, over: object = {}) => ({
  room_type_id: room, price_per_night: 480, breakfast: "included", includes: ["wifi"], cancel_policy: "free_until", free_cancel_hours: 24, late_cancel_penalty: "first_night",
  notes: "", valid_hours: 12, availability: "held", confirmed: true, ...over,
});
export const pick = (offerId: string) => ({ offer_id: offerId, name: "Guest Private Name", phone: "0512345678", email: "", note: "", accept: true });

export async function toShared(d: Database, a: TestHotel, b: TestHotel, req: object = {}, off: object = {}) {
  const r = await saveReferral(d, a.actor, request(req));
  const o = await submitOffer(d, b.actor, r.id, offer(b.room, off));
  const token = await shareWithGuest(d, a.actor, r.id, [o]);
  return { ref: r.id, code: r.code, offer: o, token };
}
export async function pay(d: Database, token: string, booking: string, card = "success_mada") {
  const url = await startPayment(d, token, booking, "http://t");
  const ref = url.split("/").pop()!;
  return { ref, result: await settlePayment(d, "sandbox", await sandboxResult(d, ref, card)) };
}
export async function toConfirmed(d: Database, a: TestHotel, b: TestHotel, req: object = {}, off: object = {}) {
  const s = await toShared(d, a, b, req, off);
  const booking = await selectOffer(d, s.token, pick(s.offer));
  await pay(d, s.token, booking);
  return { ...s, booking };
}
export const row = (d: Database, table: string, id: string) => d.one(`select * from ${table} where id=$1`, [id]);

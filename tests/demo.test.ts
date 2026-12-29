import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/server/db";
import { actorFromToken, hashPassword, hotelsOf, login, switchHotel } from "@/server/auth";
import { dailyReset, DEMO_USERS, demoDesk, demoPassword, ensureDemo, resetDemo } from "@/server/demo";
import { visitor } from "@/server/lock";
import { freshDb } from "./helpers";

let d: Database;
const n = async (table: string) => (await d.one<{ n: number }>(`select count(*) n from ${table}`))!.n;
beforeAll(async () => { process.env.DEMO_MODE = "1"; process.env.PAYMENT_PROVIDER = "sandbox"; d = await freshDb(); });
afterAll(async () => { delete process.env.DEMO_LOCK; delete process.env.DEMO_MODE; await d.close(); });

describe("demo data", () => {
  it("fills an empty database once, even when two copies start together", async () => {
    await (d.kind === "server" ? Promise.all([ensureDemo(d), ensureDemo(d)]) : ensureDemo(d));
    const hotels = await n("hotels"), bookings = await n("bookings");
    expect(hotels).toBeGreaterThan(8); expect(bookings).toBeGreaterThan(20);
    await ensureDemo(d);
    expect(await n("hotels")).toBe(hotels); expect(await n("bookings")).toBe(bookings);
  });
  it("opens every demo account with the site's own password", async () => {
    const password = await demoPassword(d);
    for (const u of DEMO_USERS) expect((await login(d, u.email, password, null, null)).token).toBeTruthy();
  });
  it("gives the journey's two hotels one shared account, and every other hotel one of its own", async () => {
    expect(await d.query("select h.name_ar, count(*) n from hotel_users hu join hotels h on h.id=hu.hotel_id where hu.is_active group by h.id having count(*) <> 1")).toEqual([]);
    const { token } = await login(d, DEMO_USERS[0].email, await demoPassword(d), null, null);
    const a = (await actorFromToken(d, token))!, mine = await hotelsOf(d, a.userId);
    expect(mine.map((h) => h.name_ar)).toEqual(["فندق نخلة العليا", "فندق سدرة السليمانية"]);
    expect(a.hotelId).toBe(mine[0].id);
    for (const h of mine) expect((await demoDesk(d, h.id))!.id).toBe(a.userId);
    await switchHotel(d, a, mine[1].id, token);
    expect((await actorFromToken(d, token))!.hotelId).toBe(mine[1].id);
  });
  it("never moves an account to a hotel it does not work for", async () => {
    const { token } = await login(d, DEMO_USERS[0].email, await demoPassword(d), null, null);
    const a = (await actorFromToken(d, token))!, [first, second] = await hotelsOf(d, a.userId);
    const other = await d.one("select id from hotels where name_ar='فندق ركن العليا'");
    await expect(switchHotel(d, a, other.id, token)).rejects.toMatchObject({ code: "not_found" });
    await expect(switchHotel(d, a, "nonsense", token)).rejects.toMatchObject({ code: "not_found" });
    // Another person's session cannot be moved, and a stopped membership opens nothing.
    const { token: theirs } = await login(d, "owner@rukn.demo", await demoPassword(d), null, null);
    await expect(switchHotel(d, a, second.id, theirs)).rejects.toMatchObject({ code: "not_found" });
    await d.query("update hotel_users set is_active=false where user_id=$1 and hotel_id=$2", [a.userId, second.id]);
    await expect(switchHotel(d, a, second.id, token)).rejects.toMatchObject({ code: "not_found" });
    await d.query("update hotel_users set is_active=true where user_id=$1", [a.userId]);
    expect((await actorFromToken(d, token))!.hotelId).toBe(first.id);
  });
  it("joins the old separate accounts of a copy that was filled before, and keeps its data", async () => {
    const bookings = await n("bookings"), hash = await hashPassword("old-password");
    await d.query("update users set email='reception@nakheel.demo' where email=$1", [DEMO_USERS[0].email]);
    const sidra = await d.one("select id from hotels where name_ar='فندق سدرة السليمانية'");
    const old = await d.one("insert into users(name,email,password_hash) values ('راكان','reception@sidra.demo',$1) returning id", [hash]);
    await d.query("insert into hotel_users(hotel_id,user_id,role_id) values ($1,$2,'receptionist')", [sidra.id, old.id]);
    await ensureDemo(d); await ensureDemo(d);
    expect(await n("bookings")).toBe(bookings);
    const { token } = await login(d, DEMO_USERS[0].email, await demoPassword(d), null, null);
    expect(await hotelsOf(d, (await actorFromToken(d, token))!.userId)).toHaveLength(2);
    await expect(login(d, "reception@sidra.demo", "old-password", null, null)).rejects.toMatchObject({ code: "bad_login" });
    await resetDemo(d);
    expect(await d.query("select 1 from users where email like 'reception@%'")).toEqual([]);
  });
  it("keeps every booking's money adding up", async () => {
    expect(await d.query("select b.code from bookings b join hotel_offers o on o.id=b.offer_id join commissions c on c.booking_id=b.id and c.kind='referral' where b.total <> o.total - o.discount_amount or c.commission_amount + c.platform_fee + c.receiving_net <> b.total")).toEqual([]);
    expect(await d.query("select id from hotel_offers where discount_amount > 0 and price_per_night > list_price")).toEqual([]);
  });
  it("restarts with the same password and keeps real administrators", async () => {
    const password = await demoPassword(d);
    await d.query("insert into users(name,email,password_hash,platform_role) values ('Boss','boss@example.com',$1,'platform_admin')", [await hashPassword("a-real-password")]);
    await d.query("update hotels set name_ar='changed' where is_demo");
    await resetDemo(d);
    expect(await d.query("select 1 from hotels where name_ar='changed'")).toEqual([]);
    expect(await demoPassword(d)).toBe(password);
    expect((await login(d, "boss@example.com", "a-real-password", null, null)).platform).toBe(true);
  });
  it("locks the shared demo for its own accounts only", async () => {
    expect(visitor({ email: "owner@nakheel.demo" })).toBe(false);
    process.env.DEMO_LOCK = "1";
    expect(visitor({ email: "owner@nakheel.demo" })).toBe(true);
    expect(visitor({ email: "boss@example.com" })).toBe(false);
  });
  it("restarts the public demo once a day", async () => {
    expect(await dailyReset(d)).toBe(false);
    await d.query("update platform_settings set value='\"2020-01-01\"'::jsonb where key='demo_seeded'");
    if (d.kind === "server") { expect((await Promise.all([dailyReset(d), dailyReset(d)])).filter(Boolean)).toHaveLength(1); expect(await dailyReset(d)).toBe(false); }
    else expect(await dailyReset(d)).toBe(false);
  });
});

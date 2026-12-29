import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/server/db";
import { hashPassword, login } from "@/server/auth";
import { dailyReset, DEMO_USERS, demoPassword, ensureDemo, resetDemo } from "@/server/demo";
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

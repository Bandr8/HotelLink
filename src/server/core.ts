import type { Db } from "./db";
import { AppError, fail } from "@/core/util";
import { DEFAULT_SETTINGS, type Settings } from "./reference";

export { AppError, fail };

export type Actor = {
  userId: string; name: string; email: string; mustChange: boolean;
  hotelId: string | null; hotelName: { ar: string; en: string } | null; hotelStatus: string | null; hotelCode: string | null;
  role: string; platform: boolean; perms: Set<string>; ip: string | null;
};
export type HotelActor = Actor & { hotelId: string };

export const can = (a: Actor, p: string) => a.perms.has(p);
const denied = () => fail("forbidden", "لا تملك صلاحية تنفيذ هذا الإجراء.", "You do not have permission to do this.");

/** Hotel-side guard: permission, membership, and (by default) a verified hotel. */
export function hotelActor(a: Actor, perm: string, opts: { anyStatus?: boolean } = {}): HotelActor {
  if (!a.hotelId || !can(a, perm)) denied();
  if (!opts.anyStatus && a.hotelStatus !== "verified")
    fail("hotel_not_verified", "لا يمكن المشاركة في الشبكة قبل توثيق الفندق.", "The hotel must be verified before it can take part in the network.");
  return a as HotelActor;
}
export function adminActor(a: Actor, perm: string): Actor {
  if (!a.platform || !can(a, perm)) denied();
  return a;
}

export async function getSettings(q: Db): Promise<Settings> {
  const rows = await q.query<{ key: string; value: any }>("select key, value from platform_settings");
  return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.filter((r) => r.key in DEFAULT_SETTINGS).map((r) => [r.key, r.value])) };
}

export type By = { type: "user" | "guest" | "system" | "provider"; id?: string | null; name: string; hotelId?: string | null; ip?: string | null };
export const byUser = (a: Actor): By => ({ type: "user", id: a.userId, name: a.name, hotelId: a.hotelId, ip: a.ip });
export const SYSTEM: By = { type: "system", name: "NuzulLink" };

export const audit = (q: Db, by: By, action: string, entity: string, entityId: string | null, detail: object = {}) =>
  q.query("insert into audit_logs(actor_type,actor_id,actor_name,hotel_id,action,entity,entity_id,detail,ip) values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9)", [
    by.type, by.id ?? null, by.name, by.hotelId ?? null, action, entity, entityId, JSON.stringify(detail), by.ip ?? null,
  ]);

/** Fixed-window limiter kept in the database, so it holds across processes. */
export async function rateLimit(q: Db, key: string, max: number, seconds: number) {
  const r = await q.one<{ count: number }>(
    `insert into rate_limits(key,count,reset_at) values ($1,1,now() + make_interval(secs => $2))
     on conflict (key) do update set
       count = case when rate_limits.reset_at < now() then 1 else rate_limits.count + 1 end,
       reset_at = case when rate_limits.reset_at < now() then excluded.reset_at else rate_limits.reset_at end
     returning count`, [key, seconds]);
  if (r!.count > max) fail("rate_limited", "محاولات كثيرة. انتظر قليلًا ثم أعد المحاولة.", "Too many attempts. Wait a little and try again.");
}

export const isUuid = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export const mustUuid = (s: unknown): string => (isUuid(s) ? s : notFound());
export const notFound = (): never => fail("not_found", "السجل غير موجود أو لا تملك صلاحية الوصول إليه.", "This record does not exist or you cannot access it.");

import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Db } from "./db";
import { audit, fail, mustUuid, notFound, rateLimit, type Actor } from "./core";
import { LOCKED } from "./lock";

const scrypt = promisify(scryptCb) as (p: string, s: Buffer, n: number, o: object) => Promise<Buffer>;
const COST = { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };
export const SESSION_HOURS = 12;

export async function hashPassword(p: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64url")}$${(await scrypt(p, salt, 32, COST)).toString("base64url")}`;
}
export async function verifyPassword(p: string, stored: string) {
  const [, salt, key] = stored.split("$");
  const a = Buffer.from(key, "base64url");
  return timingSafeEqual(a, await scrypt(p, Buffer.from(salt, "base64url"), a.length, COST));
}
export function checkPassword(p: string) {
  if (p.length < 10 || p.length > 200) fail("weak_password", "كلمة المرور يجب ألا تقل عن 10 خانات.", "The password must be at least 10 characters.");
}
/** For hosts without a terminal: ADMIN_EMAIL and ADMIN_PASSWORD create the first real administrator when the site starts. */
export async function ensureAdmin(d: Db) {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase(), password = process.env.ADMIN_PASSWORD;
  if (!email?.includes("@") || !password || (await d.one("select 1 from users where email=$1", [email]))) return;
  checkPassword(password);
  await d.query("insert into users(name,email,password_hash,platform_role) values ('مدير المنصة',$1,$2,'platform_admin') on conflict do nothing", [email, await hashPassword(password)]);
}
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
let dummy: Promise<string> | undefined;

export async function login(d: Db, email: string, password: string, ip: string | null, ua: string | null) {
  email = email.trim().toLowerCase();
  await rateLimit(d, `login:${sha(email)}`, 8, 900);
  await rateLimit(d, `login-ip:${ip ?? "local"}`, LOCKED() ? 300 : 60, 900);
  const u = await d.one("select * from users where email = $1", [email]);
  // Same work for unknown addresses, so timing does not reveal which emails exist.
  const ok = await verifyPassword(password, u?.password_hash ?? (await (dummy ??= hashPassword("not-a-real-password"))));
  if (!u || !ok) return fail("bad_login", "البريد أو كلمة المرور غير صحيحة.", "The email or password is incorrect.");
  return startSession(d, u.id, ip, ua);
}
/** Everything after the person is known. The demo buttons start here, because their accounts are open to every visitor. */
export async function startSession(d: Db, userId: string, ip: string | null, ua: string | null, hotelId: string | null = null) {
  const u = await d.one("select * from users where id = $1 and is_active", [userId]);
  if (!u) return fail("bad_login", "البريد أو كلمة المرور غير صحيحة.", "The email or password is incorrect.");
  const m = u.platform_role ? null : await d.one("select hotel_id from hotel_users where user_id = $1 and is_active order by (hotel_id = $2) desc nulls last, created_at limit 1", [u.id, hotelId]);
  if (!u.platform_role && !m) return fail("bad_login", "هذا الحساب غير مرتبط بفندق نشط.", "This account is not linked to an active hotel.");
  const token = randomBytes(32).toString("base64url");
  await d.query("delete from sessions where expires_at < now()");
  await d.query("insert into sessions(token_hash,user_id,hotel_id,ip,user_agent,expires_at) values ($1,$2,$3,$4,$5,now() + make_interval(hours => $6))", [sha(token), u.id, m?.hotel_id ?? null, ip, ua?.slice(0, 200) ?? null, SESSION_HOURS]);
  await d.query("update users set last_login_at = now() where id = $1", [u.id]);
  await d.query("delete from rate_limits where key = $1", [`login:${sha(u.email)}`]);
  await audit(d, { type: "user", id: u.id, name: u.name, hotelId: m?.hotel_id, ip }, "auth.login", "user", u.id);
  return { token, platform: !!u.platform_role };
}

export async function actorFromToken(d: Db, token: string | undefined, ip: string | null = null): Promise<Actor | null> {
  if (!token) return null;
  const r = await d.one(
    `select u.id, u.name, u.email, u.platform_role, u.must_change_password, s.hotel_id, hu.role_id, hu.is_active member_active,
            h.name_ar, h.name_en, h.status hotel_status, h.code
     from sessions s join users u on u.id = s.user_id
     left join hotel_users hu on hu.hotel_id = s.hotel_id and hu.user_id = u.id
     left join hotels h on h.id = s.hotel_id
     where s.token_hash = $1 and s.expires_at > now() and u.is_active`, [sha(token)]);
  if (!r) return null;
  const role = r.platform_role ?? (r.member_active ? r.role_id : null);
  if (!role) return null;
  const perms = await d.query<{ permission_id: string }>("select permission_id from role_permissions where role_id = $1", [role]);
  return {
    userId: r.id, name: r.name, email: r.email, mustChange: r.must_change_password,
    hotelId: r.platform_role ? null : r.hotel_id, hotelName: r.hotel_id ? { ar: r.name_ar, en: r.name_en } : null,
    hotelStatus: r.hotel_status, hotelCode: r.code, role, platform: !!r.platform_role, perms: new Set(perms.map((p) => p.permission_id)), ip,
  };
}
/** The hotels one account works for, first joined first. */
export const hotelsOf = (d: Db, userId: string) => d.query<{ id: string; name_ar: string; name_en: string }>(
  "select h.id, h.name_ar, h.name_en from hotel_users hu join hotels h on h.id = hu.hotel_id where hu.user_id = $1 and hu.is_active order by hu.created_at, h.name_ar", [userId]);
/** Moves this session to another hotel of the same account. Pages and actions only ever see the session's current hotel. */
export async function switchHotel(d: Db, a: Actor, hotelId: string, token: string) {
  const r = await d.one(
    `update sessions s set hotel_id = hu.hotel_id from hotel_users hu
     where s.token_hash = $1 and s.user_id = $2 and hu.user_id = s.user_id and hu.hotel_id = $3 and hu.is_active returning s.hotel_id`, [sha(token), a.userId, mustUuid(hotelId)]);
  if (!r) return notFound();
  if (r.hotel_id !== a.hotelId) await audit(d, { type: "user", id: a.userId, name: a.name, hotelId: r.hotel_id, ip: a.ip }, "auth.hotel_switched", "user", a.userId);
}
export const logout = (d: Db, token: string) => d.query("delete from sessions where token_hash = $1", [sha(token)]);

export async function changePassword(d: Db, a: Actor, current: string, next: string, token: string) {
  await rateLimit(d, `pw:${a.userId}`, 8, 900);
  const u = await d.one("select password_hash from users where id = $1", [a.userId]);
  if (!(await verifyPassword(current, u.password_hash))) fail("bad_password", "كلمة المرور الحالية غير صحيحة.", "The current password is incorrect.");
  checkPassword(next);
  await d.query("update users set password_hash = $2, must_change_password = false where id = $1", [a.userId, await hashPassword(next)]);
  await d.query("delete from sessions where user_id = $1 and token_hash <> $2", [a.userId, sha(token)]);
  await audit(d, { type: "user", id: a.userId, name: a.name, hotelId: a.hotelId, ip: a.ip }, "auth.password_changed", "user", a.userId);
}

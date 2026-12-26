import { z } from "zod";
import type { Database } from "./db";
import { adminActor, audit, byUser, fail, mustUuid, type Actor } from "./core";
import { hashPassword } from "./auth";
import { HOTEL_ROLES } from "./reference";
import { randomBytes } from "node:crypto";

const settingsInput = z.object({
  vat_rate_bps: z.number().int().min(0).max(3000), payment_window_minutes: z.number().int().min(5).max(1440), link_hours: z.number().int().min(1).max(168),
  max_combined_bps: z.number().int().min(100).max(10000), allow_early_completion: z.boolean(),
});
export async function saveSettings(d: Database, a: Actor, raw: unknown) {
  adminActor(a, "admin.settings");
  const v = settingsInput.parse(raw);
  if (v.allow_early_completion && process.env.DEMO_MODE !== "1") fail("demo_only", "هذا الخيار متاح في وضع العرض فقط.", "This option is available in demo mode only.");
  await d.tx(async (q) => {
    for (const [k, x] of Object.entries(v)) await q.query("insert into platform_settings(key,value,updated_by) values ($1,$2::jsonb,$3) on conflict (key) do update set value=excluded.value, updated_at=now(), updated_by=excluded.updated_by", [k, JSON.stringify(x), a.userId]);
    await audit(q, byUser(a), "settings.updated", "settings", null, v);
  });
}
export async function setRolePermission(d: Database, a: Actor, role: string, perm: string, on: boolean) {
  adminActor(a, "admin.settings");
  // Owners and platform roles are fixed, so nobody can lock the platform or a hotel out of its own account.
  if (role === "owner" || !(HOTEL_ROLES as readonly string[]).includes(role)) fail("fixed_role", "صلاحيات هذا الدور ثابتة.", "This role's permissions are fixed.");
  if (!(await d.one("select 1 from permissions where id=$1 and scope='hotel'", [perm]))) fail("bad_perm", "صلاحية غير معروفة.", "Unknown permission.");
  if (on) await d.query("insert into role_permissions values ($1,$2) on conflict do nothing", [role, perm]);
  else await d.query("delete from role_permissions where role_id=$1 and permission_id=$2", [role, perm]);
  await audit(d, byUser(a), "role.permission_changed", "role", role, { permission: perm, on });
}
export async function setUserActive(d: Database, a: Actor, id: string, active: boolean) {
  adminActor(a, "admin.settings");
  if (id === a.userId) fail("self", "لا يمكنك إيقاف حسابك.", "You cannot disable your own account.");
  const u = await d.query("update users set is_active=$2 where id=$1 returning id", [mustUuid(id), active]);
  if (u.length && !active) await d.query("delete from sessions where user_id=$1", [id]);
  await audit(d, byUser(a), active ? "user.enabled" : "user.disabled", "user", id);
}
export async function addPlatformUser(d: Database, a: Actor, raw: unknown) {
  adminActor(a, "admin.settings");
  const v = z.object({ name: z.string().trim().min(3).max(120), email: z.email().toLowerCase(), role: z.enum(["platform_admin", "platform_finance"]) }).parse(raw);
  if (await d.one("select 1 from users where email=$1", [v.email])) fail("email_exists", "البريد مستخدم في حساب آخر.", "This email is already in use.");
  const temp = randomBytes(9).toString("base64url");
  const u = await d.one("insert into users(name,email,password_hash,platform_role,must_change_password) values ($1,$2,$3,$4,true) returning id", [v.name, v.email, await hashPassword(temp), v.role]);
  await audit(d, byUser(a), "user.created", "user", u.id, { role: v.role });
  return temp;
}

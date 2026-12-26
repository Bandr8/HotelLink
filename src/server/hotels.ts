import { z } from "zod";
import type { Database, Db } from "./db";
import { adminActor, audit, byUser, fail, hotelActor, mustUuid, notFound, type Actor } from "./core";
import { checkPassword, hashPassword } from "./auth";
import { makeCode } from "@/core/codes";
import { notify } from "./notify";
import { AMENITIES, ROOM_KINDS } from "@/core/labels";
import { HOTEL_ROLES } from "./reference";
import { randomBytes } from "node:crypto";

export const saPhone = z.string().trim().transform((s) => s.replace(/[\s\-()]/g, "").replace(/^00/, "+").replace(/^0(?=5|1)/, "+966").replace(/^966/, "+966"))
  .refine((s) => /^\+\d{9,15}$/.test(s), "phone");
const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const amenity = z.enum(Object.keys(AMENITIES) as [string, ...string[]]);

export const roomTypeInput = z.object({
  name_ar: text(2, 80), name_en: text(2, 80), kind: z.enum(Object.keys(ROOM_KINDS) as [string, ...string[]]),
  capacity: z.coerce.number().int().min(1).max(12), total_rooms: z.coerce.number().int().min(1).max(2000),
  base_price: z.coerce.number().positive().max(100000).transform((n) => Math.round(n * 100)),
});
const profileFields = {
  name_ar: text(3, 120), name_en: text(3, 120), category: z.enum(["hotel", "resort", "serviced_apartments"]), stars: z.coerce.number().int().min(1).max(5),
  city_id: text(2, 40), neighborhood_id: text(2, 40), address: text(5, 300), lat: z.coerce.number().min(15).max(33), lng: z.coerce.number().min(34).max(56),
  phone: saPhone, email: z.email().max(200).toLowerCase(), website: z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(300)]).default(""),
  rep_name: text(3, 120), rep_title: text(2, 120), rep_phone: saPhone, about_ar: z.string().trim().max(1000).default(""), about_en: z.string().trim().max(1000).default(""),
  amenities: z.array(amenity).default([]),
};
export const registerInput = z.object({
  ...profileFields, cr_number: z.string().trim().regex(/^\d{10}$/, "cr"), tourism_license: text(3, 60),
  password: z.string(), rooms: z.array(roomTypeInput).min(1).max(20),
});
export const profileInput = z.object(profileFields);

async function checkPlace(q: Db, city: string, hood: string) {
  if (!(await q.one("select 1 from neighborhoods where id = $1 and city_id = $2", [hood, city]))) fail("bad_place", "اختر حيًا من المدينة نفسها.", "Choose a neighborhood in the same city.");
}
const PROFILE_COLS = ["name_ar", "name_en", "category", "stars", "city_id", "neighborhood_id", "address", "lat", "lng", "phone", "email", "website", "rep_name", "rep_title", "rep_phone", "about_ar", "about_en", "amenities"] as const;

export async function registerHotel(d: Database, raw: unknown, ip: string | null = null, demo = false) {
  const v = registerInput.parse(raw);
  checkPassword(v.password);
  const hash = await hashPassword(v.password);
  return d.tx(async (q) => {
    await checkPlace(q, v.city_id, v.neighborhood_id);
    if (await q.one("select 1 from hotels where cr_number = $1", [v.cr_number])) fail("cr_exists", "رقم السجل التجاري مسجل مسبقًا.", "This commercial registration is already registered.");
    if (await q.one("select 1 from users where email = $1", [v.email])) fail("email_exists", "البريد مستخدم في حساب آخر.", "This email is already in use.");
    const cols = [...PROFILE_COLS, "cr_number", "tourism_license"] as const;
    const h = await q.one(
      `insert into hotels(code,is_demo,${cols.join(",")}) values ($1,$2,${cols.map((_, i) => `$${i + 3}`).join(",")}) returning id`,
      [makeCode("H"), demo, ...cols.map((c) => (v as any)[c])]);
    await q.query("insert into hotel_preferences(hotel_id) values ($1)", [h.id]);
    for (const r of v.rooms) await insertRoom(q, h.id, r);
    const u = await q.one("insert into users(name,email,phone,password_hash) values ($1,$2,$3,$4) returning id", [v.rep_name, v.email, v.rep_phone, hash]);
    await q.query("insert into hotel_users(hotel_id,user_id,role_id) values ($1,$2,'owner')", [h.id, u.id]);
    await notify(q, null, "hotel_registered", { hotel_ar: v.name_ar, hotel_en: v.name_en }, `/admin/verification`, "admin.hotels");
    await audit(q, { type: "user", id: u.id, name: v.rep_name, hotelId: h.id, ip }, "hotel.registered", "hotel", h.id);
    return { hotelId: h.id as string, userId: u.id as string };
  });
}
const insertRoom = (q: Db, hotelId: string, r: z.infer<typeof roomTypeInput>) =>
  q.query("insert into room_types(hotel_id,name_ar,name_en,kind,capacity,total_rooms,base_price) values ($1,$2,$3,$4,$5,$6,$7)", [hotelId, r.name_ar, r.name_en, r.kind, r.capacity, r.total_rooms, r.base_price]);

export async function updateProfile(d: Database, a: Actor, raw: unknown) {
  const me = hotelActor(a, "hotel.edit", { anyStatus: true });
  const v = profileInput.parse(raw);
  await d.tx(async (q) => {
    await checkPlace(q, v.city_id, v.neighborhood_id);
    const old = await q.one("select name_ar,name_en,stars,category,status from hotels where id = $1 for update", [me.hotelId]);
    // Name and classification were what the platform verified, so only an administrator changes them afterwards.
    if (old.status === "verified" && (old.name_ar !== v.name_ar || old.name_en !== v.name_en || old.stars !== v.stars || old.category !== v.category))
      fail("verified_field", "الاسم والتصنيف موثّقان. اطلب تعديلهما من إدارة المنصة.", "The name and classification are verified. Ask the platform team to change them.");
    await q.query(`update hotels set ${PROFILE_COLS.map((c, i) => `${c} = $${i + 2}`).join(", ")}, status = case when status = 'rejected' then 'pending' else status end, updated_at = now() where id = $1`, [me.hotelId, ...PROFILE_COLS.map((c) => (v as any)[c])]);
    if (old.status === "rejected") await notify(q, null, "hotel_registered", { hotel_ar: v.name_ar, hotel_en: v.name_en }, `/admin/verification`, "admin.hotels");
    await audit(q, byUser(a), "hotel.profile_updated", "hotel", me.hotelId);
  });
}

export async function saveRoomType(d: Database, a: Actor, id: string | null, raw: unknown) {
  const me = hotelActor(a, "hotel.edit", { anyStatus: true });
  const v = roomTypeInput.parse(raw);
  await d.tx(async (q) => {
    if (id) {
      const r = await q.query("update room_types set name_ar=$3,name_en=$4,kind=$5,capacity=$6,total_rooms=$7,base_price=$8 where id=$1 and hotel_id=$2 returning id", [mustUuid(id), me.hotelId, v.name_ar, v.name_en, v.kind, v.capacity, v.total_rooms, v.base_price]);
      if (!r.length) notFound();
    } else await insertRoom(q, me.hotelId, v);
    await audit(q, byUser(a), id ? "room.updated" : "room.created", "room_type", id, { name: v.name_en });
  });
}
export async function toggleRoomType(d: Database, a: Actor, id: string) {
  const me = hotelActor(a, "hotel.edit", { anyStatus: true });
  const r = await d.query("update room_types set is_active = not is_active where id=$1 and hotel_id=$2 returning is_active", [mustUuid(id), me.hotelId]);
  if (!r.length) notFound();
  await audit(d, byUser(a), "room.toggled", "room_type", id, { active: r[0].is_active });
}

function sniffImage(b: Buffer) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return fail("bad_image", "ارفع صورة بصيغة JPG أو PNG أو WebP.", "Upload a JPG, PNG or WebP image.");
}
export async function addPhoto(d: Database, a: Actor, kind: "photo" | "logo", data: Buffer) {
  const me = hotelActor(a, "hotel.edit", { anyStatus: true });
  if (data.length > 4 * 1024 * 1024) fail("too_big", "حجم الصورة يتجاوز 4 ميجابايت.", "The image is larger than 4 MB.");
  const mime = sniffImage(data);
  await d.tx(async (q) => {
    await q.query("select 1 from hotels where id = $1 for update", [me.hotelId]);
    if (kind === "logo") await q.query("delete from hotel_photos where hotel_id = $1 and kind = 'logo'", [me.hotelId]);
    const { n } = await q.one("select count(*) n from hotel_photos where hotel_id = $1 and kind = 'photo'", [me.hotelId]);
    if (kind === "photo" && n >= 12) fail("too_many", "الحد الأعلى 12 صورة.", "You can upload up to 12 photos.");
    await q.query("insert into hotel_photos(hotel_id,kind,mime,data,sort) values ($1,$2,$3,$4,$5)", [me.hotelId, kind, mime, data, n]);
    await audit(q, byUser(a), "hotel.photo_added", "hotel", me.hotelId, { kind });
  });
}
export async function deletePhoto(d: Database, a: Actor, id: string) {
  const me = hotelActor(a, "hotel.edit", { anyStatus: true });
  if (!(await d.query("delete from hotel_photos where id = $1 and hotel_id = $2 returning id", [mustUuid(id), me.hotelId])).length) notFound();
  await audit(d, byUser(a), "hotel.photo_deleted", "hotel", me.hotelId);
}

const prefsInput = z.object({
  accepting_referrals: z.boolean(), max_radius_km: z.coerce.number().int().min(1).max(500), min_partner_stars: z.coerce.number().int().min(1).max(5),
  preferred_relationship: z.enum(["any", "preferred_first", "preferred_only"]), default_offer_hours: z.coerce.number().int().min(1).max(72), email_notifications: z.boolean(),
});
export async function updatePreferences(d: Database, a: Actor, raw: unknown) {
  const me = hotelActor(a, "settings.edit", { anyStatus: true });
  const v = prefsInput.parse(raw);
  await d.query("update hotel_preferences set accepting_referrals=$2,max_radius_km=$3,min_partner_stars=$4,preferred_relationship=$5,default_offer_hours=$6,email_notifications=$7 where hotel_id=$1",
    [me.hotelId, v.accepting_referrals, v.max_radius_km, v.min_partner_stars, v.preferred_relationship, v.default_offer_hours, v.email_notifications]);
  await audit(d, byUser(a), "hotel.preferences_updated", "hotel", me.hotelId, v);
}

const staffInput = z.object({ name: text(3, 120), email: z.email().max(200).toLowerCase(), phone: z.union([z.literal(""), saPhone]).default(""), role: z.enum(HOTEL_ROLES) });
/** Returns a one-time temporary password for the owner to hand over; it must be changed at first sign-in. */
export async function addStaff(d: Database, a: Actor, raw: unknown) {
  const me = hotelActor(a, "staff.manage", { anyStatus: true });
  const v = staffInput.parse(raw);
  const temp = randomBytes(9).toString("base64url");
  const hash = await hashPassword(temp);
  await d.tx(async (q) => {
    if (await q.one("select 1 from users where email = $1", [v.email])) fail("email_exists", "البريد مستخدم في حساب آخر.", "This email is already in use.");
    const u = await q.one("insert into users(name,email,phone,password_hash,must_change_password) values ($1,$2,$3,$4,true) returning id", [v.name, v.email, v.phone || null, hash]);
    await q.query("insert into hotel_users(hotel_id,user_id,role_id) values ($1,$2,$3)", [me.hotelId, u.id, v.role]);
    await audit(q, byUser(a), "staff.added", "user", u.id, { role: v.role });
  });
  return temp;
}
export async function updateStaff(d: Database, a: Actor, userId: string, change: { role?: string; active?: boolean }) {
  const me = hotelActor(a, "staff.manage", { anyStatus: true });
  await d.tx(async (q) => {
    await q.query("select 1 from hotels where id = $1 for update", [me.hotelId]);
    const m = (await q.one("select * from hotel_users where hotel_id = $1 and user_id = $2", [me.hotelId, mustUuid(userId)])) ?? notFound();
    const role = change.role ?? m.role_id, active = change.active ?? m.is_active;
    if (!(HOTEL_ROLES as readonly string[]).includes(role)) notFound();
    if (m.role_id === "owner" && m.is_active && (role !== "owner" || !active)) {
      const { n } = await q.one("select count(*) n from hotel_users where hotel_id = $1 and role_id = 'owner' and is_active", [me.hotelId]);
      if (n < 2) fail("last_owner", "لا يمكن إزالة المالك الوحيد للفندق.", "The hotel's only owner cannot be removed.");
    }
    await q.query("update hotel_users set role_id = $3, is_active = $4 where hotel_id = $1 and user_id = $2", [me.hotelId, userId, role, active]);
    if (!active) await q.query("delete from sessions where user_id = $1 and hotel_id = $2", [userId, me.hotelId]);
    await audit(q, byUser(a), "staff.updated", "user", userId, { role, active });
  });
}

export async function decideHotel(d: Database, a: Actor, id: string, decision: "verified" | "rejected" | "suspended", reason = "") {
  adminActor(a, "admin.hotels");
  reason = reason.trim().slice(0, 500);
  if (decision !== "verified" && reason.length < 5) fail("reason_required", "اكتب السبب ليطّلع عليه الفندق.", "Write a reason for the hotel to see.");
  await d.tx(async (q) => {
    const h = (await q.one("select * from hotels where id = $1 for update", [mustUuid(id)])) ?? notFound();
    const allowed: Record<string, string[]> = { verified: ["pending", "suspended", "rejected"], rejected: ["pending"], suspended: ["verified"] };
    if (!allowed[decision].includes(h.status)) fail("bad_state", "حالة الفندق لا تسمح بهذا الإجراء.", "The hotel's status does not allow this.");
    await q.query("update hotels set status = $2, status_reason = $3, verified_at = case when $2 = 'verified' then now() else verified_at end, verified_by = case when $2 = 'verified' then $4::uuid else verified_by end, updated_at = now() where id = $1", [id, decision, reason || null, a.userId]);
    if (decision === "suspended") {
      // Stop new business at once; confirmed bookings are left for the admin to handle one by one.
      await q.query("update availability_confirmations set released_at = now() where released_at is null and id in (select availability_id from hotel_offers where hotel_id = $1 and status = 'active')", [id]);
      await q.query("update hotel_offers set status = 'withdrawn', updated_at = now() where hotel_id = $1 and status = 'active'", [id]);
      await q.query("update booking_links set revoked_at = now() where revoked_at is null and referral_id in (select id from referral_requests where hotel_id = $1 and status <> 'booked')", [id]);
    }
    await notify(q, id, `hotel_${decision}`, { reason }, "/app");
    await audit(q, byUser(a), `hotel.${decision}`, "hotel", id, { reason });
  });
}
const adminHotelInput = z.object({ name_ar: text(3, 120), name_en: text(3, 120), category: profileFields.category, stars: profileFields.stars, tourism_license: text(3, 60) });
export async function adminEditHotel(d: Database, a: Actor, id: string, raw: unknown) {
  adminActor(a, "admin.hotels");
  const v = adminHotelInput.parse(raw);
  const r = await d.query("update hotels set name_ar=$2,name_en=$3,category=$4,stars=$5,tourism_license=$6,updated_at=now() where id=$1 returning id", [mustUuid(id), v.name_ar, v.name_en, v.category, v.stars, v.tourism_license]);
  if (!r.length) notFound();
  await audit(d, byUser(a), "hotel.admin_edited", "hotel", id, v);
}

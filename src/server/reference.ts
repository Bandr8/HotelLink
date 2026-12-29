import type { Database } from "./db";

export const DEFAULT_SETTINGS = {
  vat_rate_bps: 1500,
  payment_window_minutes: 30,
  link_hours: 24,
  max_combined_bps: 4000,
  allow_early_completion: false,
  terms_version: "draft-2026-12",
};
export type Settings = typeof DEFAULT_SETTINGS;

export const HOTEL_ROLES = ["owner", "manager", "receptionist", "finance"] as const;
export const ROLES = [
  ["owner", "hotel", "مالك الفندق", "Hotel owner"],
  ["manager", "hotel", "مدير الفندق", "Hotel manager"],
  ["receptionist", "hotel", "الاستقبال", "Front desk"],
  ["finance", "hotel", "المدير المالي", "Finance manager"],
  ["platform_admin", "platform", "مدير المنصة", "Platform administrator"],
  ["platform_finance", "platform", "مالية المنصة", "Platform finance"],
] as const;
export const PERMISSIONS = [
  ["referral.create", "hotel", "إنشاء الإحالات وإدارتها", "Create and manage referrals"],
  ["referral.view", "hotel", "عرض الإحالات الصادرة", "View sent referrals"],
  ["offer.manage", "hotel", "استقبال الطلبات وتقديم العروض", "Receive requests and submit offers"],
  ["booking.view", "hotel", "عرض الحجوزات", "View bookings"],
  ["booking.manage", "hotel", "تأكيد الحجوزات وإكمالها وإلغاؤها", "Confirm, complete and cancel bookings"],
  ["partner.view", "hotel", "عرض الشركاء", "View partners"],
  ["partner.manage", "hotel", "إدارة الشراكات والحظر والتفضيل", "Manage partnerships, blocks and preferences"],
  ["finance.view", "hotel", "عرض العمولات والتقارير المالية", "View commissions and financial reports"],
  ["dispute.open", "hotel", "فتح النزاعات", "Open disputes"],
  ["hotel.edit", "hotel", "تعديل ملف الفندق والغرف والصور", "Edit hotel profile, rooms and photos"],
  ["settings.edit", "hotel", "تعديل إعدادات المطابقة", "Edit matching settings"],
  ["staff.manage", "hotel", "إدارة الموظفين والصلاحيات", "Manage staff and permissions"],
  ["admin.view", "platform", "متابعة المنصة والتقارير", "Monitor the platform and reports"],
  ["admin.hotels", "platform", "توثيق الفنادق وإدارتها", "Verify and manage hotels"],
  ["admin.commissions", "platform", "إدارة العمولات والتسويات", "Manage commissions and settlements"],
  ["admin.refunds", "platform", "إدارة الاستردادات", "Manage refunds"],
  ["admin.disputes", "platform", "الفصل في النزاعات", "Resolve disputes"],
  ["admin.settings", "platform", "إعدادات المنصة والمستخدمون", "Platform settings and users"],
] as const;
const GRANTS: Record<string, string[]> = {
  owner: PERMISSIONS.filter((p) => p[1] === "hotel").map((p) => p[0]),
  manager: PERMISSIONS.filter((p) => p[1] === "hotel" && p[0] !== "staff.manage").map((p) => p[0]),
  receptionist: ["referral.create", "referral.view", "offer.manage", "booking.view", "booking.manage", "partner.view"],
  finance: ["referral.view", "booking.view", "partner.view", "finance.view", "dispute.open"],
  platform_admin: PERMISSIONS.filter((p) => p[1] === "platform").map((p) => p[0]),
  platform_finance: ["admin.view", "admin.commissions", "admin.refunds"],
};

/** Approximate centre points, good enough to seed a search origin; hotels set their own exact position. */
const CITIES: [string, string, string, number, number, [string, string, string, number, number][]][] = [
  ["riyadh", "الرياض", "Riyadh", 24.7136, 46.6753, [
    ["ruh-olaya", "العليا", "Al Olaya", 24.6946, 46.6837], ["ruh-malqa", "الملقا", "Al Malqa", 24.8066, 46.6109],
    ["ruh-yasmin", "الياسمين", "Al Yasmin", 24.8241, 46.6436], ["ruh-nakheel", "النخيل", "An Nakheel", 24.7464, 46.6386],
    ["ruh-sulaimaniyah", "السليمانية", "As Sulimaniyah", 24.7057, 46.7059], ["ruh-malaz", "الملز", "Al Malaz", 24.6667, 46.7333],
    ["ruh-diriyah", "الدرعية", "Diriyah", 24.7343, 46.5746], ["ruh-qurtubah", "قرطبة", "Qurtubah", 24.8143, 46.7363],
    ["ruh-murabba", "المربع", "Al Murabba", 24.6475, 46.7101], ["ruh-wurud", "الورود", "Al Wurud", 24.7268, 46.6751],
  ]],
  ["jeddah", "جدة", "Jeddah", 21.5433, 39.1728, [
    ["jed-corniche", "الكورنيش", "Corniche", 21.5996, 39.1066], ["jed-rawdah", "الروضة", "Ar Rawdah", 21.5647, 39.1536],
    ["jed-balad", "البلد", "Al Balad", 21.4858, 39.1862], ["jed-salamah", "السلامة", "As Salamah", 21.5903, 39.1522],
    ["jed-obhur", "أبحر", "Obhur", 21.7089, 39.1156],
  ]],
  ["makkah", "مكة المكرمة", "Makkah", 21.4225, 39.8262, [
    ["mak-ajyad", "أجياد", "Ajyad", 21.4165, 39.8284], ["mak-aziziyah", "العزيزية", "Al Aziziyah", 21.4036, 39.8648], ["mak-misfalah", "المسفلة", "Al Misfalah", 21.4112, 39.8205],
  ]],
  ["madinah", "المدينة المنورة", "Madinah", 24.4672, 39.6112, [
    ["med-markaziyah", "المركزية", "Al Markaziyah", 24.4712, 39.6097], ["med-quba", "قباء", "Quba", 24.4393, 39.6173],
  ]],
  ["dammam", "الدمام", "Dammam", 26.4207, 50.0888, [
    ["dmm-shati", "الشاطئ", "Ash Shati", 26.4676, 50.1182], ["dmm-faisaliyah", "الفيصلية", "Al Faisaliyah", 26.3927, 50.0668],
  ]],
  ["khobar", "الخبر", "Al Khobar", 26.2172, 50.1971, [
    ["khb-corniche", "الكورنيش", "Corniche", 26.2905, 50.2185], ["khb-ulaya", "العليا", "Al Ulaya", 26.3014, 50.1902],
  ]],
  ["abha", "أبها", "Abha", 18.2164, 42.5053, [["abh-center", "وسط أبها", "Abha centre", 18.2164, 42.5053], ["abh-soudah", "السودة", "As Soudah", 18.2667, 42.3667]]],
  ["alula", "العلا", "AlUla", 26.6084, 37.9232, [["ula-center", "وسط العلا", "AlUla centre", 26.6084, 37.9232], ["ula-ashar", "عشار", "Ashar", 26.7333, 37.8833]]],
];

export async function seedReference(d: Database) {
  const done = await d.one("select 1 from platform_settings where key = 'reference_seeded'");
  if (done) return;
  await d.tx(async (q) => {
    if (d.kind === "server") await q.query("select pg_advisory_xact_lock(724001)");
    if (await q.one("select 1 from platform_settings where key = 'reference_seeded'")) return;
    for (const [id, ar, en, lat, lng, hoods] of CITIES) {
      await q.query("insert into cities values ($1,$2,$3,$4,$5)", [id, ar, en, lat, lng]);
      for (const h of hoods) await q.query("insert into neighborhoods values ($1,$2,$3,$4,$5,$6)", [h[0], id, h[1], h[2], h[3], h[4]]);
    }
    for (const [i, r] of ROLES.entries()) await q.query("insert into roles values ($1,$2,$3,$4,$5)", [...r, i]);
    for (const [i, p] of PERMISSIONS.entries()) await q.query("insert into permissions values ($1,$2,$3,$4,$5)", [...p, i]);
    for (const [role, perms] of Object.entries(GRANTS)) for (const p of perms) await q.query("insert into role_permissions values ($1,$2)", [role, p]);
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) await q.query("insert into platform_settings(key,value) values ($1,$2::jsonb)", [k, JSON.stringify(v)]);
    await q.query("insert into platform_settings(key,value) values ('reference_seeded','true'::jsonb)");
    // Starting terms only: an administrator edits or replaces them from the commission page.
    await q.query(
      `insert into commission_agreements(label,commission_kind,commission_value,fee_kind,fee_value,discount_kind,discount_value,valid_from)
       values ('الشروط الافتراضية للشبكة','percentage',600,'percentage',400,'percentage',500,'2020-01-01')`,
    );
  });
}

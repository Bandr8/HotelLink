import type { ReactNode } from "react";
import { hotelSwitch, logoutAction } from "@/app/actions";
import { Shell, type NavGroup } from "@/components/shell";
import { DemoStrip } from "@/components/locked";
import { PasswordForm } from "@/components/password";
import { Card } from "@/components/ui";
import { hotelsOf } from "@/server/auth";
import { can } from "@/server/core";
import { unreadCount } from "@/server/inbox";
import { ROLES } from "@/server/reference";
import { DEMO, hotelPage } from "@/server/web";
export default async function HotelLayout({ children }: { children: ReactNode }) {
  const { a, d, t, lang } = await hotelPage(null, { anyStatus: true });
  const ok = a.hotelStatus === "verified";
  const [unread, hotels] = await Promise.all([unreadCount(d, a), hotelsOf(d, a.userId)]);
  const waiting = ok && can(a, "offer.manage") ? (await d.one("select count(*) n from referral_recipients rr join referral_requests r on r.id=rr.referral_id where rr.hotel_id=$1 and rr.status in ('sent','viewed') and r.status in ('searching','offers_received','sent_to_guest')", [a.hotelId])).n : 0;
  const todo = ok ? (await d.one("select count(*) n from bookings where receiving_hotel_id=$1 and status in ('pending_availability','paid')", [a.hotelId])).n : 0;
  const pick = (xs: (NavGroup["items"][number] | false)[]) => xs.filter((x) => !!x) as NavGroup["items"];
  const nav: NavGroup[] = [
    { title: t("لوحة التحكم", "Dashboard"), items: pick([{ href: "/app", label: t("لوحة التحكم", "Dashboard") }]) },
    { title: t("الإحالات الصادرة", "Outgoing"), copy: "refer", items: ok ? pick([can(a, "referral.create") && { href: "/app/referrals/new", label: t("إحالة جديدة", "New referral") }, can(a, "referral.view") && { href: "/app/referrals", label: t("طلبات الإحالة", "Referral requests") }]) : [] },
    { title: t("الإحالات الواردة", "Incoming"), copy: "host", items: ok ? pick([can(a, "offer.manage") && { href: "/app/inbox", label: t("طلبات الفنادق", "Hotel requests"), badge: waiting }, can(a, "offer.manage") && { href: "/app/offers", label: t("عروضي", "My offers") }]) : [] },
    { title: t("الخريطة", "Map"), items: ok ? pick([can(a, "partner.view") && { href: "/app/map", label: t("خريطة الفنادق", "Hotel map") }]) : [] },
    { title: t("الحجوزات", "Bookings"), copy: "refer", items: ok ? pick([can(a, "booking.view") && { href: "/app/bookings", label: t("الحجوزات", "Bookings"), badge: todo }]) : [] },
    { title: t("المالية", "Finance"), items: ok ? pick([can(a, "finance.view") && { href: "/app/commissions", label: t("العمولات", "Commissions") }, can(a, "finance.view") && { href: "/app/reports", label: t("التقارير المالية", "Financial reports") }]) : [] },
    { title: t("إعدادات الفندق", "Hotel settings"), items: pick([{ href: "/app/profile", label: t("ملف الفندق", "Hotel profile") }, ok && can(a, "partner.view") && { href: "/app/partners", label: t("الفنادق الشريكة", "Partner hotels") }, can(a, "staff.manage") && { href: "/app/staff", label: t("الموظفون والصلاحيات", "Staff and permissions") }, { href: "/app/settings", label: t("الإعدادات", "Settings") }]) },
  ];
  const role = ROLES.find((r) => r[0] === a.role)!;
  return (
    <><DemoStrip /><Shell nav={nav} name={a.hotelName![lang]} sub={`${a.name}${t("، ", ", ")}${lang === "ar" ? role[2] : role[3]}`} hotels={hotels.length > 1 ? { list: hotels.map((h) => ({ id: h.id, name: h[`name_${lang}`] })), here: a.hotelId, go: hotelSwitch, note: DEMO() ? t("في نسخة العرض يعمل حساب واحد في الفندقين، حتى تجرّب الإحالة وقبولها بنفسك. في التشغيل الفعلي لكل فندق حسابه.", "In the demo, one account works for both hotels so you can refer a guest and accept the request yourself. In real use, each hotel has its own account.") : undefined } : undefined} unread={unread} bell="/app/notifications" logout={logoutAction} demo={DEMO()} cta={ok && can(a, "referral.create") ? { href: "/app/referrals/new", label: t("إحالة جديدة", "New referral"), short: t("إحالة", "Refer") } : undefined}>
      {a.mustChange ? <Card className="mx-auto mt-10 max-w-md p-6"><h1 className="mb-1 text-2xl">{t("اختر كلمة مرور جديدة", "Choose a new password")}</h1><p className="mb-5 text-sm text-muted">{t("دخلت بكلمة مرور مؤقتة. غيّرها لتتابع.", "You signed in with a temporary password. Change it to continue.")}</p><PasswordForm /></Card> : children}
    </Shell></>
  );
}

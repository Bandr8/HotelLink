import type { ReactNode } from "react";
import { logoutAction } from "@/app/actions";
import { DemoStrip } from "@/components/locked";
import { PasswordForm } from "@/components/password";
import { Shell, type NavGroup } from "@/components/shell";
import { Card } from "@/components/ui";
import { can } from "@/server/core";
import { unreadCount } from "@/server/inbox";
import { adminPage, DEMO } from "@/server/web";
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { a, d, t } = await adminPage();
  const c = await d.one("select (select count(*) from hotels where status='pending') pending, (select count(*) from commissions where status='eligible') eligible, (select count(*) from disputes where status in ('open','under_review')) disputes, (select count(*) from refunds where status='failed') refunds");
  const nav: NavGroup[] = [
    { copy: "office", title: t("نظرة عامة", "Overview"), items: [{ href: "/admin", label: t("نظرة عامة", "Overview") }] },
    { copy: "office", title: t("الشبكة", "Network"), items: [...(can(a, "admin.hotels") ? [{ href: "/admin/verification", label: t("توثيق الفنادق", "Hotel verification"), badge: c.pending } as const] : []), { href: "/admin/hotels", label: t("الفنادق", "Hotels") }, { href: "/admin/partnerships", label: t("الشراكات", "Partnerships") }] },
    { copy: "office", title: t("العمليات", "Operations"), items: [{ href: "/admin/referrals", label: t("الإحالات والعروض", "Referrals and offers") }, { href: "/admin/bookings", label: t("الحجوزات والمدفوعات", "Bookings and payments"), badge: c.refunds }, { href: "/admin/disputes", label: t("النزاعات", "Disputes"), badge: c.disputes }] },
    { copy: "office", title: t("المالية", "Finance"), items: [{ href: "/admin/commissions", label: t("العمولات والتسويات", "Commissions and settlements"), badge: c.eligible }, { href: "/admin/revenue", label: t("إيرادات المنصة", "Platform revenue") }] },
    { copy: "office", title: t("النظام", "System"), items: [...(can(a, "admin.settings") ? [{ href: "/admin/settings", label: t("إعدادات المنصة", "Platform settings") } as const] : []), { href: "/admin/audit", label: t("سجل التدقيق", "Audit log") }] },
  ];
  return <><DemoStrip /><Shell nav={nav} name={t("إدارة المنصة", "Platform administration")} sub={a.name} unread={await unreadCount(d, a)} bell="/admin/notifications" logout={logoutAction} demo={DEMO()}>{a.mustChange ? <Card className="mx-auto mt-10 max-w-md p-6"><h1 className="mb-5 text-2xl">{t("اختر كلمة مرور جديدة", "Choose a new password")}</h1><PasswordForm /></Card> : children}</Shell></>;
}

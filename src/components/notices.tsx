import Link from "next/link";
import { markRead } from "@/app/actions";
import { NOTICE } from "@/server/notify";
import { dateTime } from "@/core/format";
import { getT } from "@/server/web";
import { ActButton } from "./client";
import { Card, Empty, PageHead, cn } from "./ui";
export async function Notices({ rows }: { rows: any[] }) {
  const { t, lang } = await getT();
  return (
    <>
      <PageHead title={t("الإشعارات", "Notifications")}>{rows.some((r) => !r.is_read) && <ActButton variant="secondary" action={markRead}>{t("تحديد الكل كمقروء", "Mark all as read")}</ActButton>}</PageHead>
      <Card>{rows.length ? <ul className="divide-y divide-line">{rows.map((r) => <li key={r.id}><Link href={r.link ?? "#"} className={cn("flex items-center gap-3 px-5 py-3.5 hover:bg-ground", !r.is_read && "font-semibold")}><span className={cn("size-3 shrink-0 border-[1.5px]", r.is_read ? "border-line" : "border-serial bg-serial")} /><span className="flex-1">{NOTICE[r.type]?.(r.params)[lang] ?? r.type}</span><time className="text-xs font-normal whitespace-nowrap text-muted">{dateTime(r.created_at, lang)}</time></Link></li>)}</ul>
        : <Empty title={t("لا إشعارات بعد", "No notifications yet")}>{t("ستظهر هنا الطلبات والعروض والحجوزات فور حدوثها.", "Requests, offers and bookings will appear here as they happen.")}</Empty>}</Card>
    </>
  );
}

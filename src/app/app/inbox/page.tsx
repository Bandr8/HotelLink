import Link from "next/link";
import { AutoRefresh } from "@/components/client";
import { Seal } from "@/components/marks";
import { Card, Empty, KeyTag, LinkButton, PageHead, Pager, Status, Tabs } from "@/components/ui";
import { count, day, money, num, until, sep } from "@/core/format";
import { hotelPage, str, type SP } from "@/server/web";
export const metadata = { title: "الطلبات الواردة" };
const G: Record<string, string[]> = { new: ["sent", "viewed"], offered: ["offered"], closed: ["declined", "closed"] };
const SIZE = 20;
export default async function InboxPage({ searchParams }: { searchParams: SP }) {
  const { a, d, t, lang, n } = await hotelPage("offer.manage");
  const sp = await searchParams, tab = str(sp.tab) in G ? str(sp.tab) : "new", page = Math.max(1, Number(str(sp.page)) || 1);
  const rows = await d.query(
    `select rr.status, rr.distance_km, rr.sent_at, r.id, r.code, r.rooms, r.nights, r.guests_count, r.check_in, r.budget, r.budget_basis, r.offers_deadline, r.status rstatus, h.id hotel_id, h.name_ar, h.name_en
     from referral_recipients rr join referral_requests r on r.id=rr.referral_id join hotels h on h.id=r.hotel_id where rr.hotel_id=$1 and rr.status=any($2) order by rr.sent_at desc limit ${SIZE + 1} offset ${(page - 1) * SIZE}`, [a.hotelId, G[tab]]);
  const { fresh } = await d.one("select count(*) fresh from referral_recipients where hotel_id=$1 and status in ('sent','viewed')", [a.hotelId]);
  return (
    <>
      <AutoRefresh /><PageHead title={t("الطلبات الواردة", "Incoming requests")} hint={t("ضيوف يحتاجون غرفًا، أحالهم شركاؤك. الأسرع ردًا أقرب للحجز.", "Guests who need rooms, sent by your partners. A fast answer wins more bookings.")} />
      <Tabs current={tab} items={[{ key: "new", label: t("بانتظار ردك", "Awaiting your answer"), href: "/app/inbox", count: fresh }, { key: "offered", label: t("قدّمت عرضًا", "Offered"), href: "/app/inbox?tab=offered" }, { key: "closed", label: t("مغلقة", "Closed"), href: "/app/inbox?tab=closed" }]} />
      <Card>{rows.length ? <ul className="divide-y-[1.5px] divide-line-strong">{rows.slice(0, SIZE).map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
          <Seal seed={r.hotel_id} name={n(r)} /><div className="min-w-52 flex-1"><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="font-display text-lg font-bold">{n(r)}</span><KeyTag code={r.code} />{tab !== "new" && <Status of="recipient" value={r.status} lang={lang} />}</div><p className="mt-1 text-sm text-muted">{day(r.check_in, lang)}{sep(lang)}{count(r.nights, "night", lang)}{sep(lang)}{count(r.rooms, "room", lang)}{sep(lang)}{count(r.guests_count, "guest", lang)}</p></div>
          <div className="text-sm"><b className="font-display text-lg font-bold">{money(r.budget, lang)}</b> <span className="text-muted">{r.budget_basis === "total" ? t("لليلة، كل الغرف", "a night, all rooms") : t("لليلة، للغرفة", "a night, per room")}</span><span className="block text-muted">{t(`على بعد ${num(r.distance_km, lang, 1)} كم من طلبه`, `${num(r.distance_km, lang, 1)} km from the requested area`)}</span></div>
          <div className="flex items-center gap-3">{tab === "new" && r.offers_deadline && <span className="text-sm text-wait">{t("باقي", "Left:")} {until(r.offers_deadline, lang)}</span>}<LinkButton size="sm" variant={tab === "new" ? "primary" : "secondary"} href={`/app/inbox/${r.id}`}>{tab === "new" ? t("عرض ورد", "View and answer") : t("التفاصيل", "Details")}</LinkButton></div>
        </li>))}</ul>
        : <Empty title={t("لا طلبات هنا", "Nothing here")} action={tab === "new" && <Link className="font-medium text-brand underline underline-offset-4" href="/app/partners?tab=discover">{t("اكتشف فنادق للشراكة", "Find hotels to partner with")}</Link>}>{tab === "new" && t("تصلك الطلبات من شركائك عندما تناسب موقعك وتصنيفك وغرفك.", "Partners' requests arrive when they fit your location, category and rooms.")}</Empty>}
        <Pager page={page} more={rows.length > SIZE} href={(p) => `/app/inbox?tab=${tab}&page=${p}`} lang={lang} /></Card>
    </>
  );
}

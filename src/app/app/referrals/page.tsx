import Link from "next/link";
import { Search } from "@/components/icons";
import { Button, Card, Empty, KeyTag, LinkButton, PageHead, Pager, Status, Tabs } from "@/components/ui";
import { count, day, money, sep } from "@/core/format";
import { can } from "@/server/core";
import { hotelPage, str, type SP } from "@/server/web";
export const metadata = { title: "طلبات الإحالة" };
const GROUPS: Record<string, string[]> = { open: ["submitted", "searching", "offers_received", "sent_to_guest"], booked: ["booked"], closed: ["expired", "cancelled"], draft: ["draft"] };
const SIZE = 20;
export default async function Referrals({ searchParams }: { searchParams: SP }) {
  const { a, d, t, lang, n } = await hotelPage("referral.view");
  const sp = await searchParams, tab = str(sp.status) in GROUPS ? str(sp.status) : "all", q = str(sp.q).trim().slice(0, 60), page = Math.max(1, Number(str(sp.page)) || 1);
  const rows = await d.query(
    `select r.*, g.name guest_name, c.name_ar city_ar, c.name_en city_en, (select count(*) from referral_recipients x where x.referral_id=r.id) sent, (select count(*) from hotel_offers o where o.referral_id=r.id and o.status in ('active','accepted')) offers
     from referral_requests r join guests g on g.id=r.guest_id join cities c on c.id=r.city_id where r.hotel_id=$1 and ($2::text[] is null or r.status=any($2)) and ($3='' or r.code ilike '%'||$3||'%' or g.name ilike '%'||$3||'%' or g.phone like '%'||$3||'%')
     order by r.created_at desc limit ${SIZE + 1} offset ${(page - 1) * SIZE}`, [a.hotelId, tab === "all" ? null : GROUPS[tab], q]);
  const c = await d.query("select status, count(*) n from referral_requests where hotel_id=$1 group by status", [a.hotelId]);
  const sum = (k: string) => c.filter((x) => GROUPS[k].includes(x.status)).reduce((s, x) => s + x.n, 0);
  const href = (o: object) => "/app/referrals?" + new URLSearchParams({ ...(tab !== "all" && { status: tab }), ...(q && { q }), ...o } as any);
  return (
    <>
      <PageHead title={t("طلبات الإحالة", "Referral requests")} hint={t("الضيوف الذين أحلتهم إلى فنادق أخرى.", "Guests you referred to other hotels.")}><LinkButton href="/api/export?type=referrals" variant="secondary" prefetch={false}>{t("تنزيل CSV", "Download CSV")}</LinkButton></PageHead>
      <Tabs current={tab} items={[{ key: "all", label: t("الكل", "All"), href: "/app/referrals" }, { key: "open", label: t("مفتوحة", "Open"), href: "/app/referrals?status=open", count: sum("open") }, { key: "booked", label: t("محجوزة", "Booked"), href: "/app/referrals?status=booked" }, { key: "closed", label: t("مغلقة", "Closed"), href: "/app/referrals?status=closed" }, { key: "draft", label: t("مسودات", "Drafts"), href: "/app/referrals?status=draft", count: sum("draft") }]} />
      <form className="mb-4 flex max-w-md gap-2">{tab !== "all" && <input type="hidden" name="status" value={tab} />}<input name="q" defaultValue={q} className="field" aria-label={t("بحث", "Search")} placeholder={t("رقم الإحالة أو اسم الضيف أو جواله", "Referral code, guest name or phone")} /><Button variant="secondary"><Search />{t("بحث", "Search")}</Button></form>
      <Card className="overflow-hidden">
        {rows.length ? <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الرقم", "Code")}</th><th>{t("الضيف", "Guest")}</th><th>{t("الإقامة", "Stay")}</th><th>{t("الميزانية لليلة", "Budget per night")}</th><th>{t("الردود", "Responses")}</th><th>{t("الحالة", "Status")}</th></tr></thead>
          <tbody>{rows.slice(0, SIZE).map((r) => <tr key={r.id}><td><Link href={r.status === "draft" && can(a, "referral.create") ? `/app/referrals/new?draft=${r.id}` : `/app/referrals/${r.id}`}><KeyTag code={r.code} /></Link></td><td className="font-medium">{r.guest_name}</td><td>{day(r.check_in, lang)}<span className="block text-muted">{count(r.rooms, "room", lang)}{sep(lang)}{count(r.nights, "night", lang)}{sep(lang)}{n(r, "city")}</span></td><td>{money(r.budget, lang)}</td><td className="text-muted">{r.status === "draft" ? "–" : t(`${r.offers} من ${r.sent}`, `${r.offers} of ${r.sent}`)}</td><td><Status of="referral" value={r.status} lang={lang} /></td></tr>)}</tbody></table></div>
          : <Empty title={q ? t("لا نتائج لهذا البحث", "No results for this search") : t("لا إحالات هنا", "No referrals here")} action={!q && can(a, "referral.create") && <LinkButton href="/app/referrals/new">{t("إحالة جديدة", "New referral")}</LinkButton>}>{!q && t("أنشئ إحالة عندما يصلك ضيف ولا غرف لديك.", "Create one when a guest arrives and you have no rooms.")}</Empty>}
        <Pager page={page} more={rows.length > SIZE} href={(p) => href({ page: p })} lang={lang} />
      </Card>
    </>
  );
}

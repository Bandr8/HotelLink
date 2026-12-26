import Link from "next/link";
import { Search } from "@/components/icons";
import { Button, Card, Empty, KeyTag, LinkButton, PageHead, Pager, Status } from "@/components/ui";
import { count, day, money, sep } from "@/core/format";
import { STATUS } from "@/core/labels";
import { adminPage, str, type SP } from "@/server/web";
export const metadata = { title: "الإحالات" };
const SIZE = 25;
export default async function Referrals({ searchParams }: { searchParams: SP }) {
  const { d, t, lang, n } = await adminPage();
  const sp = await searchParams, q = str(sp.q).trim(), st = str(sp.status), page = Math.max(1, Number(str(sp.page)) || 1);
  const rows = await d.query(`select r.*, h.name_ar, h.name_en, c.name_ar city_ar, c.name_en city_en, (select count(*) from referral_recipients x where x.referral_id=r.id) sent, (select count(*) from hotel_offers o where o.referral_id=r.id) offers from referral_requests r join hotels h on h.id=r.hotel_id join cities c on c.id=r.city_id where r.status<>'draft' and ($1='' or r.status=$1) and ($2='' or r.code ilike '%'||$2||'%' or h.name_ar ilike '%'||$2||'%' or h.name_en ilike '%'||$2||'%') order by r.created_at desc limit ${SIZE + 1} offset ${(page - 1) * SIZE}`, [st, q]);
  return (
    <><PageHead title={t("الإحالات والعروض", "Referrals and offers")} hint={t("بيانات الضيف الشخصية لا تظهر هنا.", "Guests' personal details are not shown here.")}><LinkButton href="/api/export?type=referrals" variant="secondary" prefetch={false}>{t("تنزيل CSV", "Download CSV")}</LinkButton></PageHead>
      <form className="mb-4 flex flex-wrap gap-2"><input name="q" defaultValue={q} className="field w-64" aria-label={t("بحث", "Search")} placeholder={t("الرقم أو الفندق", "Code or hotel")} /><select name="status" defaultValue={st} aria-label={t("الحالة", "Status")} className="field w-auto"><option value="">{t("كل الحالات", "Any status")}</option>{Object.entries(STATUS.referral).filter(([k]) => k !== "draft").map(([k, x]) => <option key={k} value={k}>{x[lang]}</option>)}</select><Button variant="secondary"><Search />{t("بحث", "Search")}</Button></form>
      <Card className="overflow-hidden">{rows.length ? <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الرقم", "Code")}</th><th>{t("الفندق المُحيل", "Referring hotel")}</th><th>{t("الإقامة", "Stay")}</th><th>{t("الميزانية لليلة", "Budget per night")}</th><th>{t("العروض من الفنادق", "Offers from hotels")}</th><th>{t("الحالة", "Status")}</th></tr></thead><tbody>{rows.slice(0, SIZE).map((r) => <tr key={r.id}><td><Link href={`/admin/referrals/${r.id}`}><KeyTag code={r.code} /></Link></td><td className="font-medium">{n(r)}</td><td>{day(r.check_in, lang)}<span className="block text-muted">{count(r.rooms, "room", lang)}{sep(lang)}{n(r, "city")}</span></td><td>{money(r.budget, lang)}</td><td className="text-muted">{t(`${r.offers} من ${r.sent}`, `${r.offers} of ${r.sent}`)}</td><td><Status of="referral" value={r.status} lang={lang} /></td></tr>)}</tbody></table></div> : <Empty title={t("لا نتائج", "No results")} />}<Pager page={page} more={rows.length > SIZE} href={(p) => "/admin/referrals?" + new URLSearchParams({ q, status: st, page: String(p) })} lang={lang} /></Card></>
  );
}

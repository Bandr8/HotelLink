import Link from "next/link";
import { Search } from "@/components/icons";
import { Badge, Button, Card, Empty, PageHead, Stars, Status } from "@/components/ui";
import { money, num } from "@/core/format";
import { adminPage, str, type SP } from "@/server/web";
export const metadata = { title: "الفنادق" };
export default async function Hotels({ searchParams }: { searchParams: SP }) {
  const { d, t, lang, n } = await adminPage();
  const sp = await searchParams, q = str(sp.q).trim(), st = str(sp.status);
  const rows = await d.query(
    `select h.*, c.name_ar city_ar, c.name_en city_en, (select count(*) from referral_requests r where r.hotel_id=h.id and r.status<>'draft') sent, (select count(*) from commissions x where x.receiving_hotel_id=h.id and x.kind='referral' and x.status<>'cancelled') recv, (select coalesce(sum(platform_fee),0)::bigint from commissions x where x.receiving_hotel_id=h.id and x.status<>'cancelled') fees
     from hotels h join cities c on c.id=h.city_id where ($1='' or h.name_ar ilike '%'||$1||'%' or h.name_en ilike '%'||$1||'%' or h.cr_number like '%'||$1||'%' or h.code ilike '%'||$1||'%') and ($2='' or h.status=$2) order by h.created_at desc, h.name_en limit 200`, [q, st]);
  return (
    <><PageHead title={t("الفنادق", "Hotels")} />
      <form className="mb-4 flex flex-wrap gap-2"><input name="q" defaultValue={q} className="field w-72" aria-label={t("بحث", "Search")} placeholder={t("الاسم أو السجل التجاري أو الرمز", "Name, registration or code")} /><select name="status" defaultValue={st} aria-label={t("الحالة", "Status")} className="field w-auto"><option value="">{t("كل الحالات", "Any status")}</option><option value="verified">{t("موثّق", "Verified")}</option><option value="pending">{t("بانتظار التوثيق", "Pending")}</option><option value="suspended">{t("معلّق", "Suspended")}</option><option value="rejected">{t("مرفوض", "Rejected")}</option></select><Button variant="secondary"><Search />{t("بحث", "Search")}</Button></form>
      <Card className="overflow-hidden">{rows.length ? <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الفندق", "Hotel")}</th><th>{t("المدينة", "City")}</th><th>{t("أحال", "Sent")}</th><th>{t("استقبل حجوزات", "Bookings received")}</th><th>{t("رسوم المنصة منه", "Platform fees")}</th><th>{t("الحالة", "Status")}</th></tr></thead><tbody>{rows.map((h) => <tr key={h.id}><td><Link href={`/admin/hotels/${h.id}`} className="font-medium text-brand hover:underline">{n(h)}</Link>{h.is_demo && <Badge tone="wait" className="ms-2">{t("تجريبي", "Demo")}</Badge>}<span className="block"><Stars n={h.stars} lang={lang} /></span></td><td>{n(h, "city")}</td><td className="num">{num(h.sent, lang)}</td><td className="num">{num(h.recv, lang)}</td><td>{money(h.fees, lang)}</td><td><Status of="hotel" value={h.status} lang={lang} /></td></tr>)}</tbody></table></div> : <Empty title={t("لا فنادق بهذه المواصفات", "No hotels match")} />}</Card></>
  );
}

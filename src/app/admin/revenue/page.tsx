import { C1, C2, Chart } from "@/components/charts";
import { RangeFilter } from "@/components/range";
import { Card, CardHead, LinkButton, PageHead, Stat, StatRow } from "@/components/ui";
import { day, money, monthName, num, pct } from "@/core/format";
import { parseRange, platformStats, platformTrend } from "@/server/analytics";
import { adminPage, str, type SP } from "@/server/web";
export const metadata = { title: "إيرادات المنصة" };
export default async function Revenue({ searchParams }: { searchParams: SP }) {
  const { d, t, lang, n } = await adminPage();
  const sp = await searchParams, r = parseRange({ from: str(sp.from), to: str(sp.to), range: str(sp.range) });
  const [s, tr, top] = await Promise.all([platformStats(d, r), platformTrend(d, r), d.query("select h.id, h.name_ar, h.name_en, count(*) n, sum(c.booking_amount)::bigint v, sum(c.platform_fee)::bigint f from commissions c join hotels h on h.id=c.receiving_hotel_id where c.status<>'cancelled' and (c.created_at at time zone 'Asia/Riyadh')::date between $1 and $2 group by h.id order by f desc", [r.from, r.to])]);
  const rows = tr.rows.map((x) => ({ ...x, label: tr.unit === "month" ? monthName(x.day, lang) : day(x.day, lang).replace(/\s?\d{4}$/, "") }));
  return (
    <><PageHead title={t("إيرادات المنصة", "Platform revenue")} hint={t("تستثني الحجوزات الملغاة والمستردة. المبالغ التجريبية ليست إيرادًا حقيقيًا.", "Excludes cancelled and refunded bookings. Test amounts are not real revenue.")}><LinkButton href={`/api/export?type=commissions&from=${r.from}&to=${r.to}`} variant="secondary" prefetch={false}>{t("تنزيل CSV", "Download CSV")}</LinkButton></PageHead>
      <RangeFilter path="/admin/revenue" range={r} lang={lang} />
      <StatRow className="mb-5"><Stat gold label={t("رسوم المنصة", "Platform fees")} value={money(s.fees, lang)} hint={t(`${money(s.secured, lang)} معتمدة`, `${money(s.secured, lang)} approved`)} /><Stat label={t("قيمة الحجوزات", "Booking value")} value={money(s.gmv, lang)} /><Stat label={t("عمولات للفنادق المُحيلة", "Commissions to referring hotels")} value={money(s.commissions, lang)} /><Stat label={t("متوسط الرسوم من الحجز", "Average take rate")} value={pct(s.gmv ? s.fees / s.gmv : null, lang)} /></StatRow>
      <div className="mb-5 grid gap-5 lg:grid-cols-2"><Card><CardHead title={t("رسوم المنصة", "Platform fees")} hint={t("بالريال", "In SAR")} /><Chart unit="money" rows={rows} series={[{ key: "fees", label: t("الرسوم", "Fees"), color: C2 }]} /></Card><Card><CardHead title={t("قيمة الحجوزات", "Booking value")} hint={t("بالريال", "In SAR")} /><Chart unit="money" rows={rows} series={[{ key: "gmv", label: t("القيمة", "Value"), color: C1 }]} /></Card></div>
      <Card className="overflow-hidden"><CardHead title={t("حسب الفندق المستقبل", "By receiving hotel")} /><div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الفندق", "Hotel")}</th><th>{t("الحجوزات", "Bookings")}</th><th>{t("القيمة", "Value")}</th><th>{t("رسوم المنصة", "Platform fees")}</th></tr></thead><tbody>{top.map((x) => <tr key={x.id}><td className="font-medium">{n(x)}</td><td className="num">{num(x.n, lang)}</td><td>{money(x.v, lang)}</td><td className="font-semibold">{money(x.f, lang)}</td></tr>)}</tbody></table></div></Card></>
  );
}

import { C1, C2, Chart } from "@/components/charts";
import { RangeFilter } from "@/components/range";
import { Card, CardHead, LinkButton, PageHead } from "@/components/ui";
import { day, money, monthName } from "@/core/format";
import { hotelStats, hotelTrend, parseRange, topPartners } from "@/server/analytics";
import { hotelPage, str, type SP } from "@/server/web";
export const metadata = { title: "التقارير المالية" };
export default async function Reports({ searchParams }: { searchParams: SP }) {
  const { a, d, t, lang, n } = await hotelPage("finance.view");
  const sp = await searchParams, r = parseRange({ from: str(sp.from), to: str(sp.to), range: str(sp.range) });
  const [s, tr, partners] = await Promise.all([hotelStats(d, a.hotelId, r), hotelTrend(d, a.hotelId, r), topPartners(d, a.hotelId, r)]);
  const rows = tr.rows.map((x) => ({ ...x, label: tr.unit === "month" ? monthName(x.day, lang) : day(x.day, lang).replace(/\s?\d{4}$/, "") }));
  const lines: [string, number, boolean?][] = [[t("قيمة العروض قبل الخصم", "Offers before discount"), s.revenue + s.discount_in], [t("ناقص: خصومات الضيوف", "Less: guest discounts"), -s.discount_in], [t("قيمة الحجوزات الواردة", "Value of received bookings"), s.revenue, true], [t("ناقص: عمولات للفنادق المحيلة", "Less: commissions to referring hotels"), -s.paid_out], [t("ناقص: رسوم المنصة", "Less: platform fees"), -s.fees], [t("صافي الحجوزات الواردة", "Net from received bookings"), s.net, true], [t("زائد: عمولات كسبتها من إحالاتك", "Plus: commissions from your referrals"), s.earned], [t("إجمالي ما أضافته الشبكة", "Total added by the network"), s.net + s.earned, true]];
  const x = `from=${r.from}&to=${r.to}`;
  return (
    <>
      <PageHead title={t("التقارير المالية", "Financial reports")} hint={`${day(r.from, lang)} – ${day(r.to, lang)}`}><LinkButton href={`/api/export?type=commissions&${x}`} variant="secondary" prefetch={false}>{t("تنزيل العمولات", "Download commissions")}</LinkButton><LinkButton href={`/api/export?type=bookings&${x}`} variant="secondary" prefetch={false}>{t("تنزيل الحجوزات", "Download bookings")}</LinkButton></PageHead>
      <RangeFilter path="/app/reports" range={r} lang={lang} />
      <div className="mb-5 grid items-start gap-5 lg:grid-cols-[1fr_1.3fr]">
        <Card><CardHead title={t("ملخص الفترة", "Period summary")} /><dl className="p-5 text-sm">{lines.map(([l, v, b]) => <div key={l} className={`flex justify-between gap-4 py-2 ${b ? "border-t border-line font-semibold" : ""}`}><dt>{l}</dt><dd className="whitespace-nowrap">{money(v, lang)}</dd></div>)}</dl><p className="border-t border-line px-5 py-3 text-xs text-muted">{t("يشمل العمولات المعلقة والمعتمدة والمدفوعة، ويستثني الحجوزات الملغاة والمستردة.", "Includes pending, approved and paid commissions. Cancelled and refunded bookings are excluded.")}</p></Card>
        <Card><CardHead title={t("إيراد الحجوزات الواردة", "Revenue from received bookings")} hint={t("بالريال", "In SAR")} /><Chart unit="money" rows={rows} series={[{ key: "revenue", label: t("الإيراد", "Revenue"), color: C1 }]} /></Card>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card><CardHead title={t("عمولاتك من الإحالات", "Your referral commissions")} hint={t("بالريال", "In SAR")} /><Chart unit="money" rows={rows} series={[{ key: "earned", label: t("العمولات", "Commissions"), color: C2 }]} /></Card>
        <Card><CardHead title={t("حسب الشريك", "By partner")} /><div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الفندق", "Hotel")}</th><th>{t("عمولتك منه", "Commission earned")}</th><th>{t("إيراد ضيوفه", "Revenue received")}</th></tr></thead><tbody>{partners.map((p) => <tr key={p.id}><td className="font-medium">{n(p)}</td><td>{money(p.earned, lang)}</td><td>{money(p.revenue, lang)}</td></tr>)}</tbody></table>{!partners.length && <p className="p-5 text-sm text-muted">{t("لا بيانات في هذه الفترة.", "Nothing in this period.")}</p>}</div></Card>
      </div>
    </>
  );
}

import Link from "next/link";
import { C1, C2, Chart } from "@/components/charts";
import { RangeFilter } from "@/components/range";
import { Card, CardHead, KeyTag, Note, PageHead, Stat, StatRow, Status } from "@/components/ui";
import { count, dateTime, day, money, monthName, num, pct } from "@/core/format";
import { parseRange, platformStats, platformTrend } from "@/server/analytics";
import { adminPage, str, type SP } from "@/server/web";
export default async function Admin({ searchParams }: { searchParams: SP }) {
  const { d, t, lang, n } = await adminPage();
  const sp = await searchParams, r = parseRange({ from: str(sp.from), to: str(sp.to), range: str(sp.range) });
  const [s, tr, recent, todo] = await Promise.all([platformStats(d, r), platformTrend(d, r), d.query("select r.id, r.code, r.status, r.created_at, h.name_ar, h.name_en, (select count(*) from hotel_offers o where o.referral_id=r.id) offers from referral_requests r join hotels h on h.id=r.hotel_id where r.status<>'draft' order by r.created_at desc limit 8"),
    d.one("select (select count(*) from hotels where status='pending') hotels, (select count(*) from commissions where status='eligible') commissions, (select count(*) from disputes where status in ('open','under_review')) disputes, (select count(*) from refunds where status='failed') refunds")]);
  const rows = tr.rows.map((x) => ({ ...x, label: tr.unit === "month" ? monthName(x.day, lang) : day(x.day, lang).replace(/\s?\d{4}$/, "") }));
  const jobs = [[todo.hotels, t("فنادق تنتظر التوثيق", "Hotels awaiting verification"), "/admin/verification"], [todo.commissions, t("عمولات تنتظر الاعتماد", "Commissions awaiting approval"), "/admin/commissions"], [todo.disputes, t("نزاعات مفتوحة", "Open disputes"), "/admin/disputes"], [todo.refunds, t("استردادات فشلت", "Failed refunds"), "/admin/bookings?tab=refunds"]].filter((x) => x[0]) as [number, string, string][];
  return (
    <>
      <PageHead title={t("نظرة عامة على الشبكة", "Network overview")} />
      {str(sp.denied) && <Note tone="bad" className="mb-4">{t("لا تملك صلاحية فتح تلك الصفحة.", "You do not have access to that page.")}</Note>}
      {jobs.length > 0 && <div className="mb-6 flex flex-wrap gap-3">{jobs.map(([c, l, h]) => <Link key={h} href={h} className="flex min-h-12 items-stretch border-[1.5px] border-line-strong bg-surface font-semibold text-brand hover:bg-office"><b className="num grid min-w-12 place-items-center bg-serial px-2 text-xl text-white">{c}</b><span className="grid place-items-center px-4">{l}</span></Link>)}</div>}
      <RangeFilter path="/admin" range={r} lang={lang} />
      <StatRow className="mb-5"><Stat label={t("فنادق موثقة", "Verified hotels")} value={num(s.verified, lang)} hint={t(`${num(s.pending, lang)} قيد المراجعة`, `${num(s.pending, lang)} under review`)} /><Stat label={t("طلبات الإحالة", "Referral requests")} value={num(s.referrals, lang)} hint={t(`${pct(s.rate, lang)} تحولت إلى حجز`, `${pct(s.rate, lang)} became bookings`)} /><Stat label={t("جديدة ومعلّقة", "New and pending")} value={num(s.fresh + s.pending_requests, lang)} hint={t(`${num(s.fresh, lang)} تنتظر العروض`, `${num(s.fresh, lang)} waiting for offers`)} /><Stat label={t("عروض الفنادق", "Hotel offers")} value={num(s.offers, lang)} hint={s.referrals > 0 && t(`${num(s.offers / s.referrals, lang, 1)} لكل طلب`, `${num(s.offers / s.referrals, lang, 1)} per request`)} /><Stat label={t("قيمة الحجوزات", "Booking value")} value={money(s.gmv, lang)} hint={count(s.bookings, "booking", lang)} /><Stat label={t("عمولات الفنادق المحيلة", "Referral commissions")} value={money(s.commissions, lang)} /><Stat label={t("خصومات العملاء", "Guest discounts")} value={money(s.discounts, lang)} /><Stat gold label={t("رسوم المنصة", "Platform fees")} value={money(s.fees, lang)} hint={t(`${money(s.secured, lang)} معتمدة`, `${money(s.secured, lang)} approved`)} /></StatRow>
      <div className="mb-5 grid gap-5 lg:grid-cols-2"><Card><CardHead title={t("الإحالات وما حُجز منها", "Referrals and bookings")} /><Chart rows={rows} series={[{ key: "sent", label: t("إحالات", "Referrals"), color: C1 }, { key: "won", label: t("محجوزة", "Booked"), color: C2 }]} /></Card><Card><CardHead title={t("رسوم المنصة", "Platform fees")} hint={t("بالريال", "In SAR")} /><Chart kind="line" unit="money" rows={rows} series={[{ key: "fees", label: t("الرسوم", "Fees"), color: C1 }]} /></Card></div>
      <Card className="overflow-hidden"><CardHead title={t("آخر الإحالات", "Latest referrals")} /><div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الرقم", "Code")}</th><th>{t("الفندق المحيل", "Referring hotel")}</th><th>{t("العروض", "Offers")}</th><th>{t("الوقت", "Time")}</th><th>{t("الحالة", "Status")}</th></tr></thead><tbody>{recent.map((x) => <tr key={x.id}><td><Link href={`/admin/referrals/${x.id}`}><KeyTag code={x.code} /></Link></td><td className="font-medium">{n(x)}</td><td className="num">{x.offers}</td><td className="text-muted">{dateTime(x.created_at, lang)}</td><td><Status of="referral" value={x.status} lang={lang} /></td></tr>)}</tbody></table></div></Card>
    </>
  );
}

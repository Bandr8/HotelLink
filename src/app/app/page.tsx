import Link from "next/link";
import { C1, C2, Chart } from "@/components/charts";
import { RangeFilter } from "@/components/range";
import { Card, CardHead, Empty, KeyTag, LinkButton, Note, PageHead, Stat, StatRow, Status } from "@/components/ui";
import { count, day, duration, money, monthName, num, pct, sep } from "@/core/format";
import { byWeekday, commissionPaid, hotelStats, hotelTrend, parseRange, topPartners } from "@/server/analytics";
import { can } from "@/server/core";
import { hotelPage, str, type SP } from "@/server/web";

export default async function Overview({ searchParams }: { searchParams: SP }) {
  const { a, d, t, lang, n } = await hotelPage(null, { anyStatus: true });
  const sp = await searchParams;
  if (a.hotelStatus !== "verified") {
    const h = await d.one("select status, status_reason from hotels where id=$1", [a.hotelId]);
    const x = { pending: [t("طلبكم قيد المراجعة", "Your application is under review"), t("يتحقق فريق المنصة من السجل التجاري والترخيص. يمكنكم في الأثناء إكمال ملف الفندق وإضافة الصور.", "The platform team is checking your registration and licence. Meanwhile you can complete the hotel profile and add photos.")],
      rejected: [t("لم يُقبل الطلب", "The application was declined"), t("عدّلوا البيانات في ملف الفندق وسيُعاد إرسال الطلب تلقائيًا.", "Correct the details in the hotel profile and the application is resubmitted automatically.")],
      suspended: [t("الحساب معلّق", "This account is suspended"), t("لا يمكن إنشاء إحالات أو عروض. تواصلوا مع إدارة المنصة.", "Referrals and offers are paused. Contact the platform team.")] }[h.status as "pending"]!;
    return <Card className="mt-8"><Empty title={x[0]} action={<LinkButton href="/app/profile">{t("ملف الفندق", "Hotel profile")}</LinkButton>}>{x[1]}</Empty>{h.status_reason && <Note tone="bad" className="mx-5 mb-5"><b>{t("السبب:", "Reason:")}</b> {h.status_reason}</Note>}</Card>;
  }
  const r = parseRange({ from: str(sp.from), to: str(sp.to), range: str(sp.range) });
  const fin = can(a, "finance.view");
  const [s, paid, trend, partners, week, sent, inbox] = await Promise.all([
    hotelStats(d, a.hotelId, r), commissionPaid(d, a.hotelId, r), hotelTrend(d, a.hotelId, r), topPartners(d, a.hotelId, r), byWeekday(d, a.hotelId, r),
    d.query("select r.id, r.code, r.status, r.rooms, r.check_in, (select count(*) from hotel_offers o where o.referral_id=r.id and o.status='active') offers from referral_requests r where r.hotel_id=$1 and r.status in ('submitted','searching','offers_received','sent_to_guest') order by r.created_at desc limit 5", [a.hotelId]),
    d.query("select r.id, r.code, r.rooms, r.nights, r.check_in, h.name_ar, h.name_en from referral_recipients rr join referral_requests r on r.id=rr.referral_id join hotels h on h.id=r.hotel_id where rr.hotel_id=$1 and rr.status in ('sent','viewed') and r.status in ('searching','offers_received','sent_to_guest') order by rr.sent_at desc limit 5", [a.hotelId]),
  ]);
  const label = (x: string) => (trend.unit === "month" ? monthName(x, lang) : day(x, lang).replace(/\s?\d{4}$/, ""));
  const rows = trend.rows.map((x) => ({ ...x, label: label(x.day) }));
  const days = lang === "ar" ? ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return (
    <>
      <PageHead title={t("لوحة التحكم", "Dashboard")} hint={a.hotelName![lang]} />
      {str(sp.denied) && <Note tone="bad" className="mb-4">{t("لا تملك صلاحية فتح تلك الصفحة. اطلبها من مالك الفندق.", "You do not have access to that page. Ask the hotel owner.")}</Note>}
      <div className="mb-10 grid gap-5 lg:grid-cols-2">
        <Card><CardHead paper="refer" title={t("إحالات تنتظر خطوتك", "Referrals in progress")}><LinkButton size="sm" variant="ghost" href="/app/referrals">{t("الكل", "All")}</LinkButton></CardHead>
          {sent.length ? <ul className="divide-y divide-line">{sent.map((x) => <li key={x.id}><Link href={`/app/referrals/${x.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-ground"><KeyTag code={x.code} /><span className="flex-1 text-sm">{count(x.rooms, "room", lang)}{sep(lang)}{day(x.check_in, lang)}</span>{x.offers > 0 && <span className="text-sm font-medium text-brand">{count(x.offers, "offer", lang)}</span>}<Status of="referral" value={x.status} lang={lang} /></Link></li>)}</ul>
            : <Empty title={t("لا إحالات مفتوحة", "No open referrals")}>{t("عندما يمتلئ الفندق، أنشئ إحالة بدل الاعتذار من الضيف.", "When the hotel is full, create a referral instead of turning the guest away.")}</Empty>}</Card>
        <Card><CardHead paper="host" title={t("طلبات تنتظر عرضك", "Requests waiting for your offer")}><LinkButton size="sm" variant="ghost" href="/app/inbox">{t("الكل", "All")}</LinkButton></CardHead>
          {inbox.length ? <ul className="divide-y divide-line">{inbox.map((x) => <li key={x.id}><Link href={`/app/inbox/${x.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-ground"><KeyTag code={x.code} /><span className="flex-1 text-sm">{n(x)}<span className="block text-muted">{count(x.rooms, "room", lang)}{sep(lang)}{count(x.nights, "night", lang)}{sep(lang)}{day(x.check_in, lang)}</span></span></Link></li>)}</ul>
            : <Empty title={t("لا طلبات جديدة", "No new requests")}>{t("كلما زاد شركاؤك، زادت الطلبات التي تصلك.", "The more partners you have, the more requests you receive.")}</Empty>}</Card>
      </div>
      <h2 className="mb-4 text-3xl">{t("الأداء", "Performance")}</h2>
      <RangeFilter path="/app" range={r} lang={lang} />
      <StatRow className="mb-5">
        <Stat side="refer" label={t("إجمالي طلبات الحجز", "Booking requests")} value={num(s.sent, lang)} hint={s.ended > 0 && t(`${num(s.ended, lang)} أُغلقت دون حجز`, `${num(s.ended, lang)} closed without a booking`)} />
        <Stat side="refer" label={t("جديدة، تنتظر العروض", "New, waiting for offers")} value={num(s.fresh, lang)} />
        <Stat side="refer" label={t("معلّقة، تنتظر قرارًا", "Pending a decision")} value={num(s.pending, lang)} />
        <Stat side="refer" label={t("مكتملة بحجز", "Completed with a booking")} value={num(s.won, lang)} hint={t(`نسبة النجاح ${pct(s.rate, lang)}`, `${pct(s.rate, lang)} conversion`)} />
        <Stat label={t("عروض وصلتك", "Offers received")} value={num(s.got, lang)} hint={s.sent > 0 && t(`${num(s.got / s.sent, lang, 1)} لكل طلب`, `${num(s.got / s.sent, lang, 1)} per request`)} />
        <Stat label={t("حجوزات ناجحة", "Successful bookings")} value={num(s.trips_out + s.trips_in, lang)} hint={t(`${num(s.trips_out, lang)} أحلتها و${num(s.trips_in, lang)} استقبلتها`, `${num(s.trips_out, lang)} referred, ${num(s.trips_in, lang)} received`)} />
        <Stat label={t("عملاء أحلتهم", "Guests you referred")} value={num(s.guests_out, lang)} hint={t("أقاموا أو أكّدوا الحجز", "Stayed or confirmed")} />
        <Stat label={t("عملاء استقبلتهم", "Guests you received")} value={num(s.guests_in, lang)} hint={t("من الفنادق الشريكة", "From partner hotels")} />
        <Stat side="host" label={t("طلبات وصلت إلى فندقك", "Requests sent to you")} value={num(s.received, lang)} hint={t(`قدّمت عروضًا على ${num(s.offered, lang)} منها`, `You made offers on ${num(s.offered, lang)}`)} />
        <Stat side="host" label={t("عروض قدّمتها", "Offers you made")} value={num(s.made, lang)} />
        <Stat side="host" label={t("عروض قُبلت", "Offers accepted")} value={num(s.taken, lang)} hint={s.made > 0 && t(`${pct(s.taken / s.made, lang)} من عروضك`, `${pct(s.taken / s.made, lang)} of your offers`)} />
        <Stat side="host" label={t("متوسط سرعة ردك بعرض", "Your average offer response")} value={duration(s.responseMins, lang)} />
        {fin && <><Stat label={t("إجمالي عمولاتك", "Commissions earned")} value={money(s.earned, lang)} hint={t(`وصلك منها ${money(paid, lang)}`, `${money(paid, lang)} received so far`)} />
          <Stat label={t("خصومات حصل عليها العملاء", "Guest discounts")} value={money(s.discount_out + s.discount_in, lang)} hint={t(`${money(s.discount_in, lang)} من حجوزات استقبلتها`, `${money(s.discount_in, lang)} on bookings you received`)} />
          <Stat label={t("إيراد الحجوزات الواردة", "Revenue from received bookings")} value={money(s.revenue, lang)} hint={t(`دفعت منها ${money(s.paid_out, lang)} عمولات`, `${money(s.paid_out, lang)} went to commissions`)} />
          <Stat label={t("صافي إيرادك", "Your net revenue")} value={money(s.net, lang)} hint={t("بعد العمولات ورسوم المنصة", "After commissions and platform fees")} /></>}
      </StatRow>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card><CardHead title={t("الإحالات المرسلة ونجاحها", "Referrals sent and booked")} /><Chart rows={rows} series={[{ key: "sent", label: t("مرسلة", "Sent"), color: C1 }, { key: "won", label: t("محجوزة", "Booked"), color: C2 }]} /></Card>
        {fin ? <Card><CardHead title={t("العمولات المكتسبة", "Commissions earned")} hint={t("بالريال", "In SAR")} /><Chart kind="line" unit="money" rows={rows} series={[{ key: "earned", label: t("العمولات", "Commissions"), color: C1 }]} /></Card>
          : <Card><CardHead title={t("الطلبات الواردة", "Requests received")} /><Chart rows={rows} series={[{ key: "received", label: t("واردة", "Received"), color: C1 }]} /></Card>}
        <Card><CardHead title={t("أنشط الشركاء", "Top partners")} />{partners.length ? <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الفندق", "Hotel")}</th><th>{t("أحلت إليه", "Sent")}</th><th>{t("استقبلت منه", "Received")}</th>{fin && <th>{t("عمولتك", "You earned")}</th>}</tr></thead><tbody>{partners.map((p) => <tr key={p.id}><td><Link className="font-medium text-brand hover:underline" href={`/app/partners/${p.id}`}>{n(p)}</Link></td><td className="num">{p.sent}</td><td className="num">{p.received}</td>{fin && <td>{money(p.earned, lang)}</td>}</tr>)}</tbody></table></div> : <Empty title={t("لا حجوزات مع شركاء في هذه الفترة", "No partner bookings in this period")} />}</Card>
        <Card><CardHead title={t("أكثر الأيام إحالة", "Busiest referral days")} /><Chart rows={week.map((x) => ({ ...x, label: days[Number(x.day)] }))} series={[{ key: "total", label: t("مرسلة", "Sent"), color: C1 }, { key: "won", label: t("محجوزة", "Booked"), color: C2 }]} /></Card>
      </div>
    </>
  );
}

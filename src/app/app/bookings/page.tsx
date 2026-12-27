import { bookingState } from "@/components/booking-detail";
import { Card, Copy, Empty, LinkButton, PageHead, Pager, Status, Tabs, cn } from "@/components/ui";
import { day, money } from "@/core/format";
import { hotelPage, str, type SP } from "@/server/web";
import { can } from "@/server/core";
export const metadata = { title: "الحجوزات" };
const SIZE = 20, G: Record<string, string[] | null> = { all: null, action: ["pending_availability", "paid"], unpaid: ["awaiting_payment", "pending_availability"], confirmed: ["confirmed"], completed: ["completed"], cancelled: ["cancelled", "refunded"] };
export default async function Bookings({ searchParams }: { searchParams: SP }) {
  const { a, d, t, lang } = await hotelPage("booking.view");
  const sp = await searchParams, tab = str(sp.tab) in G ? str(sp.tab) : "all", side = ["in", "out"].includes(str(sp.side)) ? str(sp.side) : "", page = Math.max(1, Number(str(sp.page)) || 1);
  // A hosting hotel learns the guest's name once the guest has paid, here as everywhere else.
  const rows = await d.query(
    `select b.*, (b.receiving_hotel_id=$1) incoming, h.name_${lang} other, (b.referring_hotel_id=$1 or exists(select 1 from payments p where p.booking_id=b.id and p.failure_code is null and p.status in ('succeeded','refunded','partially_refunded'))) known
     from bookings b join hotels h on h.id=case when b.receiving_hotel_id=$1 then b.referring_hotel_id else b.receiving_hotel_id end
     where $1::uuid in (b.referring_hotel_id,b.receiving_hotel_id) and ($2::text[] is null or b.status=any($2)) and ($3='' or (b.receiving_hotel_id=$1)=($3='in')) order by b.created_at desc limit ${SIZE + 1} offset ${(page - 1) * SIZE}`, [a.hotelId, G[tab], side]);
  const href = (o: Record<string, string>) => "/app/bookings?" + new URLSearchParams({ tab, side, ...o });
  return (
    <>
      <PageHead paper={side === "in" ? "host" : undefined} crumb={[t("الحجوزات", "Bookings"), a.hotelName![lang]]} title={t("سجل الحجوزات", "Bookings")} hint={side === "out" ? t("راجع الحجوزات الناتجة عن إحالات فندقك وتابع حالة كل إقامة.", "Bookings that came from your referrals, and where each stay stands.") : side === "in" ? t("ضيوف أحالتهم إليك الفنادق الشريكة.", "Guests that partner hotels referred to you.") : t("حجوزات ضيوفك لدى الفنادق الأخرى، وحجوزات ضيوفهم لديك.", "Your guests at other hotels, and their guests at yours.")} />
      <div className="flex flex-wrap items-start justify-between gap-x-6"><Tabs current={tab} items={[["all", t("الكل", "All")], ["unpaid", t("بانتظار الدفع", "Unpaid")], ["confirmed", t("مؤكدة", "Confirmed")], ["completed", t("مكتملة", "Completed")], ["cancelled", t("ملغاة", "Cancelled")]].map(([k, l]) => ({ key: k, label: l, href: href({ tab: k }) }))} />
        <div className="mb-5 flex border-[1.5px] border-brand">{[["", t("الاتجاهان", "Both")], ["out", t("صادرة", "Outgoing")], ["in", t("واردة", "Incoming")]].map(([k, l]) => <LinkButton key={k} size="sm" variant={side === k ? "primary" : "ghost"} aria-current={side === k ? "true" : undefined} className="border-0 no-underline" href={href({ side: k })}>{l}</LinkButton>)}</div></div>
      <Card>{rows.length ? <>
        <div className="hidden gap-5 border-b-[1.5px] border-line-strong bg-brand-tint px-6 py-3.5 text-sm font-bold text-brand lg:grid lg:grid-cols-[1.3fr_1.3fr_1.05fr_0.9fr_9.5rem_8.5rem]"><span>{t("الضيف ورقم الحجز", "Guest and booking number")}</span><span>{side === "in" ? t("الفندق المحيل", "Referring hotel") : side === "out" ? t("الفندق المستضيف", "Hosting hotel") : t("الفندق الآخر", "Other hotel")}</span><span>{t("فترة الإقامة", "Stay")}</span><span>{t("الإجمالي", "Total")}</span><span>{t("حالة الحجز", "Status")}</span><span /></div>
        <ul className="divide-y divide-line">{rows.slice(0, SIZE).map((b, i) => (
          <li key={b.id} className="grid grid-cols-2 items-center gap-x-5 gap-y-3 px-5 py-5 sm:px-6 lg:grid-cols-[1.3fr_1.3fr_1.05fr_0.9fr_9.5rem_8.5rem]">
            <div><p className="text-[1.08rem] font-bold">{(b.known && b.guest_name) || t("ضيف", "Guest")}</p><bdi dir="ltr" className="text-sm text-muted">{b.code}</bdi></div>
            <div><p className="font-bold">{b.other}</p>{!side && <Copy side={b.incoming ? "host" : "refer"}>{b.incoming ? t("إحالة واردة", "Incoming") : t("إحالة صادرة", "Outgoing")}</Copy>}</div>
            <div><p className="font-bold">{day(b.check_in, lang)}</p><p className="text-sm text-muted">{t("إلى", "to")} {day(b.check_out, lang)}</p></div>
            <p className="font-bold text-brand">{money(b.total, lang)}</p>
            <div><Status of="booking" value={bookingState(b)} lang={lang} /></div>
            <LinkButton className={cn("max-lg:col-span-2 lg:px-3")} variant={i === 0 && page === 1 ? "primary" : "secondary"} href={`/app/bookings/${b.id}`} aria-label={t(`تفاصيل ${b.code}`, `Details of ${b.code}`)}>{t("التفاصيل", "Details")}</LinkButton>
          </li>))}</ul></>
        : <Empty title={t("لا حجوزات هنا", "No bookings here")}>{t("يظهر الحجز عندما يبدأ الضيف الدفع من رابطه.", "A booking appears when a guest starts paying from their link.")}</Empty>}<Pager page={page} more={rows.length > SIZE} href={(p) => href({ page: String(p) })} lang={lang} /></Card>
      <div className="mt-6 flex flex-wrap justify-between gap-3">{can(a, "referral.create") ? <LinkButton size="lg" href="/app/referrals/new">{t("إحالة جديدة", "New referral")}</LinkButton> : <span />}<LinkButton size="lg" variant="secondary" href="/api/export?type=bookings" prefetch={false}>{t("تنزيل CSV", "Download CSV")}</LinkButton></div>
    </>
  );
}

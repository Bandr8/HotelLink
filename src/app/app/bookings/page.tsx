import Link from "next/link";
import { Card, Copy, Empty, KeyTag, LinkButton, PageHead, Pager, Status, Tabs } from "@/components/ui";
import { count, day, money } from "@/core/format";
import { hotelPage, str, type SP } from "@/server/web";
export const metadata = { title: "الحجوزات" };
const SIZE = 20, G: Record<string, string[] | null> = { all: null, action: ["pending_availability", "paid"], unpaid: ["awaiting_payment", "pending_availability"], confirmed: ["confirmed"], completed: ["completed"], cancelled: ["cancelled", "refunded"] };
export default async function Bookings({ searchParams }: { searchParams: SP }) {
  const { a, d, t, lang } = await hotelPage("booking.view");
  const sp = await searchParams, tab = str(sp.tab) in G ? str(sp.tab) : "all", side = ["in", "out"].includes(str(sp.side)) ? str(sp.side) : "", page = Math.max(1, Number(str(sp.page)) || 1);
  const rows = await d.query(
    `select b.*, (b.receiving_hotel_id=$1) incoming, h.name_${lang} other from bookings b join hotels h on h.id=case when b.receiving_hotel_id=$1 then b.referring_hotel_id else b.receiving_hotel_id end
     where $1::uuid in (b.referring_hotel_id,b.receiving_hotel_id) and ($2::text[] is null or b.status=any($2)) and ($3='' or (b.receiving_hotel_id=$1)=($3='in')) order by b.created_at desc limit ${SIZE + 1} offset ${(page - 1) * SIZE}`, [a.hotelId, G[tab], side]);
  const href = (o: Record<string, string>) => "/app/bookings?" + new URLSearchParams({ tab, side, ...o });
  return (
    <>
      <PageHead title={t("الحجوزات", "Bookings")} hint={t("حجوزات ضيوفك لدى الشركاء، وحجوزات ضيوفهم لديك.", "Your guests at partner hotels, and their guests at yours.")}><LinkButton href="/api/export?type=bookings" variant="secondary" prefetch={false}>{t("تنزيل CSV", "Download CSV")}</LinkButton></PageHead>
      <Tabs current={tab} items={[["all", t("الكل", "All")], ["unpaid", t("بانتظار الدفع", "Unpaid")], ["confirmed", t("مؤكدة", "Confirmed")], ["completed", t("مكتملة", "Completed")], ["cancelled", t("ملغاة", "Cancelled")]].map(([k, l]) => ({ key: k, label: l, href: href({ tab: k }) }))} />
      <div className="mb-4 flex gap-2">{[["", t("الاتجاهان", "Both directions")], ["in", t("واردة إليّ", "Received")], ["out", t("أحلتها", "Referred")]].map(([k, l]) => <LinkButton key={k} size="sm" variant={side === k ? "primary" : "secondary"} href={href({ side: k })}>{l}</LinkButton>)}</div>
      <Card className="overflow-hidden">{rows.length ? <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الحجز", "Booking")}</th><th>{t("الاتجاه", "Direction")}</th><th>{t("الفندق الآخر", "Other hotel")}</th><th>{t("الإقامة", "Stay")}</th><th>{t("المبلغ", "Amount")}</th><th>{t("الحالة", "Status")}</th></tr></thead><tbody>{rows.slice(0, SIZE).map((b) => <tr key={b.id}><td><Link href={`/app/bookings/${b.id}`}><KeyTag code={b.code} /></Link></td><td><Copy side={b.incoming ? "host" : "refer"}>{b.incoming ? t("وارد", "Received") : t("أحلته", "Referred")}</Copy></td><td className="font-medium">{b.other}</td><td>{day(b.check_in, lang)}<span className="block text-muted">{count(b.rooms, "room", lang)}</span></td><td className="whitespace-nowrap">{money(b.total, lang)}</td><td><Status of="booking" value={b.status} lang={lang} /></td></tr>)}</tbody></table></div>
        : <Empty title={t("لا حجوزات هنا", "No bookings here")}>{t("يظهر الحجز بمجرد أن يختار الضيف عرضًا من رابطه.", "A booking appears as soon as a guest chooses an offer from their link.")}</Empty>}<Pager page={page} more={rows.length > SIZE} href={(p) => href({ page: String(p) })} lang={lang} /></Card>
    </>
  );
}

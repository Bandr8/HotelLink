import Link from "next/link";
import { refundRetry } from "@/app/actions";
import { ActButton } from "@/components/client";
import { Card, CardHead, Empty, KeyTag, LinkButton, PageHead, Pager, Status, Tabs, TestBadge } from "@/components/ui";
import { day, money } from "@/core/format";
import { can } from "@/server/core";
import { adminPage, str, type SP } from "@/server/web";
export const metadata = { title: "الحجوزات" };
const SIZE = 25, G: Record<string, string[] | null> = { all: null, unpaid: ["pending_availability", "awaiting_payment"], paid: ["paid", "confirmed"], completed: ["completed"], cancelled: ["cancelled", "refunded"], refunds: null };
export default async function Bookings({ searchParams }: { searchParams: SP }) {
  const { a, d, t, lang } = await adminPage();
  const sp = await searchParams, tab = str(sp.tab) in G ? str(sp.tab) : "all", page = Math.max(1, Number(str(sp.page)) || 1);
  const failed = await d.query("select r.*, b.code from refunds r join bookings b on b.id=r.booking_id where r.status='failed' order by r.created_at");
  const rows = tab === "refunds" ? [] : await d.query(`select b.*, x.name_${lang} a, y.name_${lang} b, (select p.status from payments p where p.booking_id=b.id order by p.created_at desc limit 1) pay, (select p.mode from payments p where p.booking_id=b.id order by p.created_at desc limit 1) mode from bookings b join hotels x on x.id=b.referring_hotel_id join hotels y on y.id=b.receiving_hotel_id where ($1::text[] is null or b.status=any($1)) order by b.created_at desc limit ${SIZE + 1} offset ${(page - 1) * SIZE}`, [G[tab]]);
  return (
    <><PageHead title={t("الحجوزات والمدفوعات", "Bookings and payments")}><LinkButton href="/api/export?type=bookings" variant="secondary" prefetch={false}>{t("تنزيل CSV", "Download CSV")}</LinkButton></PageHead>
      <Tabs current={tab} items={[["all", t("الكل", "All")], ["unpaid", t("بانتظار الدفع", "Unpaid")], ["paid", t("مدفوعة ومؤكدة", "Paid and confirmed")], ["completed", t("مكتملة", "Completed")], ["cancelled", t("ملغاة", "Cancelled")], ["refunds", t("استردادات فاشلة", "Failed refunds")]].map(([k, l]) => ({ key: k, label: l, href: `/admin/bookings?tab=${k}`, count: k === "refunds" ? failed.length : 0 }))} />
      <Card className="overflow-hidden">{tab === "refunds" ? (failed.length ? <><CardHead title={t("استردادات تحتاج إعادة محاولة", "Refunds to retry")} /><ul className="divide-y divide-line">{failed.map((r) => <li key={r.id} className="flex items-center gap-4 px-5 py-3"><Link href={`/admin/bookings/${r.booking_id}`}><KeyTag code={r.code} /></Link><span className="flex-1">{money(r.amount, lang)}</span>{can(a, "admin.refunds") && <ActButton size="sm" action={refundRetry.bind(null, r.id)}>{t("إعادة المحاولة", "Retry")}</ActButton>}</li>)}</ul></> : <Empty title={t("لا استردادات فاشلة", "No failed refunds")} />)
        : rows.length ? <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الحجز", "Booking")}</th><th>{t("من", "From")}</th><th>{t("إلى", "To")}</th><th>{t("الوصول", "Check-in")}</th><th>{t("المبلغ", "Amount")}</th><th>{t("الدفع", "Payment")}</th><th>{t("الحالة", "Status")}</th></tr></thead><tbody>{rows.slice(0, SIZE).map((b) => <tr key={b.id}><td><Link href={`/admin/bookings/${b.id}`}><KeyTag code={b.code} /></Link></td><td>{b.a}</td><td>{b.b}</td><td className="whitespace-nowrap">{day(b.check_in, lang)}</td><td className="whitespace-nowrap">{money(b.total, lang)}</td><td>{b.pay ? <span className="flex flex-col items-start gap-1"><Status of="payment" value={b.pay} lang={lang} />{b.mode === "test" && <TestBadge lang={lang} />}</span> : "–"}</td><td><Status of="booking" value={b.status} lang={lang} /></td></tr>)}</tbody></table></div> : <Empty title={t("لا حجوزات هنا", "No bookings here")} />}<Pager page={page} more={rows.length > SIZE} href={(p) => `/admin/bookings?tab=${tab}&page=${p}`} lang={lang} /></Card></>
  );
}

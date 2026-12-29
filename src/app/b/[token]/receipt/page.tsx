import { redirect } from "next/navigation";
import { PrintButton, ShareButton } from "@/components/client";
import { DemoDesk } from "@/components/demo-desk";
import { PriceLines, Row } from "@/components/guest-flow";
import { Ring } from "@/components/marks";
import { Facts, LinkButton } from "@/components/ui";
import { dateTime, day, money, sep } from "@/core/format";
import { PAY_METHODS, STATUS } from "@/core/labels";
import { guestView } from "@/server/guest";
import { getDb, getT, or404 } from "@/server/web";
export default async function Receipt({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { t, lang, n } = await getT();
  const v = await or404(guestView(await getDb(), token));
  const { booking: b, chosen: o, stay } = v;
  if (!b || !v.paid || !stay || !o) redirect(`/b/${token}`);
  const test = b.pay_mode === "test";
  return (
    <>
      <article className="border-[1.5px] border-line-strong bg-white">
        <header className="relative overflow-hidden border-b-2 border-dashed border-brand bg-brand-tint/60 px-5 py-5"><Ring className="absolute -end-14 top-1/2 size-60 -translate-y-1/2 text-brand opacity-40" /><div className="relative"><h1 className="text-[1.8rem] leading-tight">{t("إيصال دفع", "Payment receipt")}</h1><p className="mt-2 text-sm text-muted">{t("رقم الحجز", "Booking number")}</p><p><bdi dir="ltr" className="serial text-[1.4rem] leading-tight">{b.code}</bdi></p></div></header>
        {test && <p className="bg-wait-tint px-5 py-3 text-center font-bold text-wait">{t("إيصال تجريبي", "Test receipt")}{sep(lang)}{t("لم يُخصم أي مبلغ حقيقي", "no real money was charged")}</p>}
        <Facts className="grid-cols-2 border-b border-line" items={[[t("الفندق", "Hotel"), n(stay)], [t("الضيف", "Guest"), b.guest_name], [t("الوصول", "Arrival"), day(b.check_in, lang)], [t("المغادرة", "Departure"), day(b.check_out, lang)], [t("وقت الدفع", "Paid at"), b.paid_at && dateTime(b.paid_at, lang)], [t("طريقة الدفع", "Method"), <bdi key="m">{PAY_METHODS[b.method]?.[lang] ?? b.method} {b.card_last4 && `•••• ${b.card_last4}`}</bdi>]]} />
        <dl><Row k={t("مرجع العملية", "Transaction reference")}><bdi dir="ltr" className="text-sm break-all">{b.provider_ref}</bdi></Row><Row k={t("حالة الدفع", "Payment status")} className="border-b-2 border-dashed border-brand"><span className={b.pay_status === "succeeded" ? "text-good" : "text-muted"}>{STATUS.payment[b.pay_status][lang]}{test && ` (${t("تجريبي", "test")})`}</span></Row></dl>
        <PriceLines o={{ ...o, total: b.total + b.discount_amount, discount_amount: b.discount_amount }} vatBps={b.vat_rate_bps} />
        {v.refund?.status === "succeeded" && <p className="flex justify-between border-t border-line px-5 py-3 font-bold"><span>{t("المبلغ المسترد", "Refunded")}</span><span>{money(v.refund.amount, lang)}</span></p>}
        <p className="px-5 pb-5 text-sm text-muted">{test ? t("هذا الإيصال التجريبي ليس فاتورة ضريبية.", "This test receipt is not a tax invoice.") : t("هذا إيصال وليس فاتورة ضريبية. يصدر الفندق الفاتورة الضريبية عن الإقامة.", "This is a receipt, not a tax invoice. The hotel issues the tax invoice for the stay.")}</p>
      </article>
      <div className="no-print mt-6 grid grid-cols-2 gap-3"><PrintButton size="lg" variant="primary" className="px-3" label={t("حفظ الإيصال PDF", "Save as PDF")} /><ShareButton size="lg" className="px-3" label={t("مشاركة الإيصال", "Share")} title={t(`إيصال ${b.code}`, `Receipt ${b.code}`)} /><LinkButton size="lg" variant="secondary" className="col-span-2" href={`/b/${token}/confirmation`}>{t("العودة إلى تفاصيل الحجز", "Back to the booking")}</LinkButton></div>
      <p className="mt-4 text-center text-sm text-muted">{t("نسخة الضيف", "Guest copy")}</p>
      <DemoDesk token={token} booking={b.id} />
    </>
  );
}

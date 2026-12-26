import { redirect } from "next/navigation";
import { PrintButton } from "@/components/client";
import { PriceLines } from "@/components/guest-flow";
import { Rosette } from "@/components/marks";
import { Facts, Logo, Status } from "@/components/ui";
import { dateTime, day, money } from "@/core/format";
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
    <div className="space-y-4">
      <article className="border-[1.5px] border-brand bg-white">
        <header className="relative overflow-hidden border-b-[1.5px] border-brand px-5 py-5 sm:px-7">
          <Rosette seed={b.code} className="absolute -end-16 -top-16 size-64 text-brand opacity-35" />
          <div className="relative flex flex-wrap items-end justify-between gap-4"><div><Logo /><h1 className="mt-5 text-3xl">{t("إيصال دفع", "Payment receipt")}</h1></div><bdi dir="ltr" className="serial bg-white text-xl">{b.code}</bdi></div>
        </header>
        {test && <p className="border-b-[1.5px] border-dashed border-wait bg-wait-tint px-5 py-2.5 text-sm font-semibold text-wait sm:px-7">{t("دفعة تجريبية. لم يُحصّل أي مبلغ حقيقي.", "Test payment. No real money was collected.")}</p>}
        <Facts className="grid-cols-2 sm:[&>div]:px-7 [&>div:nth-child(odd)]:border-e" items={[[t("الفندق", "Hotel"), n(stay)], [t("الضيف", "Guest"), b.guest_name], [t("الوصول", "Check-in"), day(b.check_in, lang)], [t("المغادرة", "Check-out"), day(b.check_out, lang)], [t("وقت الدفع", "Paid at"), b.paid_at && dateTime(b.paid_at, lang)], [t("طريقة الدفع", "Method"), <bdi key="m" dir="ltr">{b.method} •••• {b.card_last4}</bdi>], [t("مرجع العملية", "Transaction reference"), <bdi key="t" dir="ltr" className="text-[0.8rem] break-all">{b.provider_ref}</bdi>], [t("حالة الدفع", "Payment status"), <Status key="s" of="payment" value={b.pay_status} lang={lang} />]]} />
        <div className="px-5 pt-3 pb-5 sm:px-7"><PriceLines o={{ ...o, total: b.total }} vatBps={b.vat_rate_bps} />{v.refund?.status === "succeeded" && <p className="mt-1 flex justify-between border-t border-line pt-2 text-sm font-medium"><span>{t("المبلغ المسترد", "Refunded")}</span><span>{money(v.refund.amount, lang)}</span></p>}</div>
        <p className="border-t-[1.5px] border-brand px-5 py-3 text-xs text-muted sm:px-7">{t("هذا إيصال وليس فاتورة ضريبية. يصدر الفندق الفاتورة الضريبية عن الإقامة.", "This is a receipt, not a tax invoice. The hotel issues the tax invoice for the stay.")}</p>
      </article>
      <div className="no-print flex justify-center"><PrintButton label={t("طباعة أو حفظ PDF", "Print or save as PDF")} /></div>
    </div>
  );
}

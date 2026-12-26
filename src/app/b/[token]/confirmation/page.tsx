import { redirect } from "next/navigation";
import { guestCancelAction } from "@/app/actions";
import { AutoRefresh, Confirm } from "@/components/client";
import { Rosette } from "@/components/marks";
import { Card, Facts, LinkButton, Note, Status, TestBadge } from "@/components/ui";
import { count, day, money, sep } from "@/core/format";
import { AMENITIES, BREAKFAST } from "@/core/labels";
import { policyText } from "@/core/policy";
import { refundDue } from "@/core/commission";
import { checkInMoment, today } from "@/core/dates";
import { syncPayment } from "@/server/bookings";
import { guestView } from "@/server/guest";
import { getDb, getT, or404 } from "@/server/web";
export default async function Confirmation({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { t, lang, n } = await getT();
  const d = await getDb();
  let v = await or404(guestView(d, token));
  if (v.booking?.status === "awaiting_payment") { await syncPayment(d, v.booking.id); v = await guestView(d, token); }
  const { booking: b, r, stay, chosen: o } = v;
  if (!b || !v.paid || !stay) redirect(`/b/${token}`);
  const off = ["cancelled", "refunded"].includes(b.status), waiting = b.status === "paid";
  const back = o ? refundDue(o as any, checkInMoment(b.check_in), new Date()) : 0;
  return (
    <div className="space-y-4">
      {waiting && <AutoRefresh />}
      {/* The guest's original: stamped, numbered and torn along the notches. */}
      <article className="border-[1.5px] border-brand bg-white">
        <header className="relative overflow-hidden px-5 pt-6 pb-7 sm:px-7">
          <Rosette seed={b.code} className="absolute -end-24 -bottom-24 size-72 text-brand opacity-35 sm:-end-10 sm:-top-8 sm:bottom-auto" />
          <div className="relative">
            <h1 className="max-w-sm text-[2.1rem] leading-tight sm:text-4xl">{off ? t("أُلغي الحجز", "Booking cancelled") : waiting ? t("وصل الدفع، وننتظر تأكيد الفندق", "Payment received, awaiting the hotel") : t("حجزك مؤكد", "Your booking is confirmed")}</h1>
            <p className="mt-2 text-brand">{t("رقم الحجز", "Booking number")} <bdi dir="ltr" className="serial text-xl">{b.code}</bdi></p>
            <p className="mt-6"><span className={`stamp pressed ${off ? "text-bad" : waiting ? "text-wait" : "text-good"}`}>{off ? t("ملغى", "Cancelled") : waiting ? t("مدفوع", "Paid") : t("مؤكد", "Confirmed")}</span></p>
          </div>
        </header>
        <div aria-hidden className="relative h-0"><span className="perf-x absolute inset-x-0 -top-1.5" style={{ ["--hole" as string]: "var(--color-brand-tint)" }} /></div>
        <div className="border-t-[1.5px] border-dashed border-brand">
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3 sm:px-7"><Status of="booking" value={b.status} lang={lang} />{b.pay_mode === "test" && <TestBadge lang={lang} />}</div>
          {off && <div className="border-b border-line p-5 sm:px-7"><Note tone="neutral">{v.refund ? (v.refund.status === "succeeded" ? t(`أُعيد إليك ${money(v.refund.amount, lang)}.`, `${money(v.refund.amount, lang)} was returned to you.`) : t(`استرداد ${money(v.refund.amount, lang)} قيد المعالجة.`, `Your ${money(v.refund.amount, lang)} refund is being processed.`)) : t("لا يوجد مبلغ مسترد حسب سياسة الإلغاء.", "No refund is due under the cancellation policy.")} {v.offers.some((x) => x.status === "active") && <a className="font-medium text-brand underline" href={`/b/${token}`}>{t("عرض خيارات أخرى", "See other options")}</a>}</Note></div>}
          <div className="border-b border-line px-5 py-4 sm:px-7"><h2 className="text-2xl">{n(stay)}</h2>
            <p><a className="underline decoration-[1.5px] underline-offset-4" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${stay.lat},${stay.lng}`}>{stay.address}</a></p>
            <p><a dir="ltr" className="num underline decoration-[1.5px] underline-offset-4" href={`tel:${stay.phone}`}>{stay.phone}</a></p></div>
          <Facts className="grid-cols-2 sm:[&>div]:px-7 [&>div:nth-child(odd)]:border-e" items={[[t("الوصول", "Check-in"), day(b.check_in, lang, "long")], [t("المغادرة", "Check-out"), day(b.check_out, lang, "long")], o && [t("الغرف", "Rooms"), `${count(b.rooms, "room", lang)}${sep(lang)}${n(o, "room")}`], o && [t("الإفطار", "Breakfast"), BREAKFAST[o.breakfast][lang]], [t("الضيف", "Guest"), b.guest_name], [t("المدفوع", "Paid"), money(b.total, lang)], b.confirmation_ref && [t("مرجع الفندق", "Hotel reference"), <bdi key="r" dir="ltr">{b.confirmation_ref}</bdi>]]} />
          {o?.includes.length > 0 && <div className="px-5 pt-2 pb-4 sm:px-7"><p className="text-xs font-medium text-brand">{t("يشمل السعر", "The price includes")}</p>{o!.includes.map((k: string) => AMENITIES[k][lang]).join(sep(lang))}</div>}
        </div>
      </article>
      <div className="flex flex-wrap gap-2">
        <LinkButton href={`/b/${token}/receipt`} variant="secondary">{t("إيصال الدفع", "Payment receipt")}</LinkButton>
        {["confirmed", "paid"].includes(b.status) && today() < b.check_out && o && (
          <Confirm action={guestCancelAction.bind(null, token, b.id)} size="md" variant="outlineDanger" danger label={t("إلغاء الحجز", "Cancel booking")} title={t("إلغاء الحجز؟", "Cancel this booking?")} confirm={t("نعم، ألغِ الحجز", "Yes, cancel it")}
            description={<>{policyText(o as any, lang)}. <b>{back === b.total ? t(`ستسترد المبلغ كاملًا: ${money(back, lang)}`, `You get everything back: ${money(back, lang)}`) : back > 0 ? t(`ستسترد ${money(back, lang)} من ${money(b.total, lang)}`, `You get ${money(back, lang)} of ${money(b.total, lang)} back`) : t("لن تسترد أي مبلغ.", "Nothing will be refunded.")}</b></>} />
        )}
      </div>
      <p className="text-sm text-muted">{t(`احتفظ بهذا الرابط لمتابعة حجزك. أحالك ${n(r, "host")} عبر HotelLink.`, `Keep this link to manage your booking. Referred by ${n(r, "host")} through HotelLink.`)}</p>
    </div>
  );
}

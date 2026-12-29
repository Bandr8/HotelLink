import { redirect } from "next/navigation";
import QR from "qrcode";
import { guestCancelAction } from "@/app/actions";
import { AutoRefresh, Confirm, PrintButton, ShareButton } from "@/components/client";
import { DemoDesk } from "@/components/demo-desk";
import { Row, StayDates } from "@/components/guest-flow";
import { Ring } from "@/components/marks";
import { LinkButton, cn } from "@/components/ui";
import { refundDue } from "@/core/commission";
import { checkInMoment, today } from "@/core/dates";
import { count, money, sep } from "@/core/format";
import { freeUntil, freeUntilText, includesText, policyText } from "@/core/policy";
import { syncPayment } from "@/server/bookings";
import { guestView } from "@/server/guest";
import { getDb, getT, or404, origin } from "@/server/web";
export default async function Confirmation({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { t, lang, n } = await getT();
  const d = await getDb();
  let v = await or404(guestView(d, token));
  if (v.booking?.status === "awaiting_payment") { await syncPayment(d, v.booking.id); v = await guestView(d, token); }
  const { booking: b, r, stay, chosen: o } = v;
  if (!b || !v.paid || !stay) redirect(`/b/${token}`);
  const off = ["cancelled", "refunded"].includes(b.status), waiting = b.status === "paid", test = b.pay_mode === "test";
  const back = o ? refundDue(o as any, b.total, checkInMoment(b.check_in), new Date()) : 0;
  // The desk scans this to open the booking in its own account. It shows nothing to anyone who is not signed in there.
  const qr = !off && !waiting ? await QR.toDataURL(`${await origin()}/app/bookings/${b.id}`, { margin: 2, width: 300, color: { dark: "#101931" } }) : null;
  return (
    <>
      {waiting && <AutoRefresh />}
      <article className="border-[1.5px] border-line-strong bg-white">
        <header className="relative flex min-h-44 items-center justify-between gap-4 overflow-hidden border-b-2 border-dashed border-brand bg-brand-tint/60 px-5 py-5">
          <Ring className="absolute -end-14 top-1/2 size-72 -translate-y-1/2 text-brand opacity-40" />
          <div className="relative"><h1 className="max-w-56 text-[1.8rem] leading-tight">{off ? t("أُلغي الحجز", "Booking cancelled") : waiting ? t("وصل الدفع، وننتظر تأكيد الفندق", "Payment received, awaiting the hotel") : t("حجزك مؤكّد", "Your booking is confirmed")}</h1><p className="mt-2 text-sm text-muted">{t("رقم الحجز", "Booking number")}</p><p><bdi dir="ltr" className="serial text-[1.4rem] leading-tight">{b.code}</bdi></p></div>
          {qr && <img src={qr} alt={t("رمز الحجز لموظف الاستقبال", "Booking code for the front desk")} className="relative size-28 bg-white sm:size-32" />}
        </header>
        <p className={cn("px-5 py-3 text-center font-bold", off ? "bg-bad-tint text-bad" : waiting ? "bg-wait-tint text-wait" : "bg-good-tint text-good")}>{off ? (v.refund ? (v.refund.status === "succeeded" ? t(`أُعيد إليك ${money(v.refund.amount, lang)}`, `${money(v.refund.amount, lang)} was returned to you`) : t(`استرداد ${money(v.refund.amount, lang)} قيد المعالجة`, `Your ${money(v.refund.amount, lang)} refund is being processed`)) : t("لا يوجد مبلغ مسترد حسب سياسة الإلغاء", "No refund is due under the cancellation policy")) : <>{test ? t("دفع تجريبي ناجح", "Test payment succeeded") : t("تم الدفع", "Paid")}{test && `${sep(lang)}${t("لم يُخصم أي مبلغ", "nothing was charged")}`}</>}</p>
        <div className="border-b border-line px-5 py-4"><h2 className="text-[1.35rem]">{n(stay)}</h2><p className="text-muted"><a className="underline-offset-4 hover:underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${stay.lat},${stay.lng}`}><bdi>{stay.address}</bdi></a>{sep(lang)}{count(stay.stars, "star", lang)}</p><p><a className="font-bold text-brand underline-offset-4 hover:underline" href={`tel:${stay.phone}`}><bdi dir="ltr">{stay.phone}</bdi></a></p></div>
        <StayDates r={{ check_in: b.check_in, check_out: b.check_out }} />
        <dl><Row k={t("الضيف", "Guest")}>{b.guest_name}</Row><Row k={t("الإقامة", "The stay")}>{[count(b.rooms, "room", lang), o && n(o, "room"), count(r.nights, "night", lang)].filter(Boolean).join(sep(lang))}</Row><Row k={t("عدد الضيوف", "Guests")}>{count(r.guests_count, "guest", lang)}</Row>{o && <Row k={t("يشمل الحجز", "Includes")}>{includesText(o as any, lang)}</Row>}{b.confirmation_ref && <Row k={t("رقم التأكيد لدى الفندق", "Hotel's confirmation number")}><bdi dir="ltr">{b.confirmation_ref}</bdi></Row>}</dl>
        {o && !off && <p className={cn("px-5 py-3.5", freeUntil(o as any, b.check_in, lang)?.past === false ? "text-good" : "text-muted")}>{freeUntilText(o as any, b.check_in, lang)}</p>}
        <p className="flex items-baseline justify-between gap-4 border-t-2 border-dashed border-line px-5 py-4 font-bold text-brand"><span className="shrink-0 text-[1.1rem]">{t("إجمالي الحجز", "Booking total")}</span><span className="text-end text-[1.6rem] leading-tight">{money(b.total, lang)}{b.discount_amount > 0 && <span className="block text-sm font-normal text-good">{t(`وفّرت ${money(b.discount_amount, lang)} بالحجز عبر NuzulLink`, `You saved ${money(b.discount_amount, lang)} by booking through NuzulLink`)}</span>}</span></p>
      </article>
      <div className="no-print mt-6 grid grid-cols-2 gap-3">
        <LinkButton size="lg" className="col-span-2" href={`/b/${token}/receipt`}>{t("إيصال الدفع", "Payment receipt")}</LinkButton>
        <PrintButton size="lg" className="px-3" label={t("حفظ الحجز PDF", "Save as PDF")} /><ShareButton size="lg" className="px-3" label={t("مشاركة الحجز", "Share")} title={t(`حجز ${b.code}`, `Booking ${b.code}`)} />
        {off && v.offers.some((x) => x.status === "active") && <LinkButton size="lg" variant="secondary" className="col-span-2" href={`/b/${token}`}>{t("عرض الترشيح مرة أخرى", "See the recommendation again")}</LinkButton>}
      </div>
      <p className="no-print mt-4 text-center text-sm text-muted">{off ? t(`للمساعدة تواصل مع ${n(r, "host")}.`, `For help, contact ${n(r, "host")}.`) : t("احتفظ برقم الحجز لإبرازه عند الوصول.", "Keep the booking number to show when you arrive.")}</p>
      {["confirmed", "paid"].includes(b.status) && !b.checked_in_at && today() < b.check_out && o && <div className="no-print mt-2 text-center">
        <Confirm action={guestCancelAction.bind(null, token, b.id)} size="md" variant="ghost" danger label={t("إلغاء الحجز", "Cancel booking")} title={t("هل تريد إلغاء الحجز؟", "Cancel this booking?")} confirm={t("نعم، ألغِ الحجز", "Yes, cancel it")}
          description={<>{policyText(o as any, lang)}. <b>{back === b.total ? t(`ستسترد المبلغ كاملًا: ${money(back, lang)}`, `You get everything back: ${money(back, lang)}`) : back > 0 ? t(`ستسترد ${money(back, lang)} من ${money(b.total, lang)}`, `You get ${money(back, lang)} of ${money(b.total, lang)} back`) : t("لن تسترد أي مبلغ.", "Nothing will be refunded.")}</b></>} /></div>}
      <DemoDesk token={token} booking={b.id} />
    </>
  );
}

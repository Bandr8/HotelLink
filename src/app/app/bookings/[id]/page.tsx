import { notFound } from "next/navigation";
import { bookingCancel, bookingComplete, bookingConfirm, bookingRef, disputeOpen } from "@/app/actions";
import { ActButton, ActionForm, AutoRefresh, Confirm, Field, Select, Submit } from "@/components/client";
import { BookingDetail, loadBooking } from "@/components/booking-detail";
import { Card, KeyTag, PageHead, Status } from "@/components/ui";
import { refundDue } from "@/core/commission";
import { checkInMoment, today } from "@/core/dates";
import { day, money, until } from "@/core/format";
import { DISPUTE_KINDS } from "@/core/labels";
import { can, getSettings, isUuid } from "@/server/core";
import { hotelPage } from "@/server/web";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { a, d, t, lang } = await hotelPage("booking.view");
  const { id } = await params;
  const data = isUuid(id) ? await loadBooking(d, id, a.hotelId) : null;
  if (!data) notFound();
  const { b } = data, mine = b.referring_hotel_id === a.hotelId, manage = can(a, "booking.manage"), s = await getSettings(d);
  const unpaid = ["pending_availability", "awaiting_payment"].includes(b.status), paid = ["paid", "confirmed"].includes(b.status);
  const early = today() < b.check_out, canComplete = !early || s.allow_early_completion;
  const back = refundDue(b, checkInMoment(b.check_in), new Date());
  const actions = (
    <>
      {!mine && manage && b.status === "pending_availability" && <Card className="border-wait bg-wait-tint p-5"><h2 className="text-xl">{t("الضيف ينتظر تأكيد الغرف", "The guest is waiting for you to confirm")}</h2><p className="mt-1 mb-4 text-sm">{t(`راجع نظام الفندق ثم أكّد. المتبقي: ${until(b.hold_expires_at, lang)}.`, `Check your system, then confirm. Time left: ${until(b.hold_expires_at, lang)}.`)}</p><div className="flex flex-wrap gap-2"><ActButton action={bookingConfirm.bind(null, id)}>{t("الغرف متاحة، أكّد", "Rooms available, confirm")}</ActButton><Confirm size="md" action={bookingCancel.bind(null, id, "hotel_fault")} label={t("غير متاحة", "Not available")} title={t("إبلاغ الضيف بعدم التوفر؟", "Tell the guest there is no availability?")} description={t("يُسحب العرض ويعود الضيف إلى العروض الأخرى.", "The offer is withdrawn and the guest goes back to the other offers.")} confirm={t("نعم، غير متاحة", "Yes, not available")} /></div></Card>}
      {!mine && manage && b.status === "paid" && <Card className="border-wait bg-wait-tint p-5"><h2 className="text-xl">{t("وصل الدفع بعد انتهاء مهلة حجز الغرف", "Payment arrived after the room hold ended")}</h2><p className="mt-1 mb-4 text-sm">{t("أكّد أن الغرف ما زالت متاحة، أو ألغِ ليُسترد المبلغ كاملًا.", "Confirm the rooms are still available, or cancel for a full refund.")}</p><ActButton action={bookingConfirm.bind(null, id)}>{t("تأكيد الحجز", "Confirm booking")}</ActButton></Card>}
      {!mine && manage && ["confirmed", "completed"].includes(b.status) && <Card className="p-5"><div className="flex flex-wrap items-end justify-between gap-4">
        <ActionForm action={bookingRef.bind(null, id)} className="flex items-end gap-2"><Field label={t("رقم التأكيد في نظام فندقكم", "Confirmation number in your system")} name="ref" dir="ltr" defaultValue={b.confirmation_ref ?? ""} maxLength={60} /><Submit variant="secondary">{t("حفظ", "Save")}</Submit></ActionForm>
        {b.status === "confirmed" && (canComplete ? <Confirm size="md" variant="primary" action={bookingComplete.bind(null, id)} label={t("تسجيل اكتمال الإقامة", "Mark stay complete")} title={t("هل أقام الضيف وغادر؟", "Did the guest stay and check out?")} description={early ? t("تاريخ المغادرة لم يحن بعد. الإكمال المبكر متاح لأغراض العرض فقط وسيُسجل كذلك.", "The check-out date has not arrived. Early completion is for demonstration only and is recorded as such.") : t("ستصبح عمولة الفندق المُحيل مستحقة حسب الاتفاقية.", "The referring hotel's commission becomes eligible under the agreement.")} confirm={t("نعم، اكتملت", "Yes, complete it")} /> : <p className="text-sm text-muted">{t(`يمكن تسجيل اكتمال الإقامة من ${day(b.check_out, lang)}`, `You can mark the stay complete from ${day(b.check_out, lang)}`)}</p>)}</div></Card>}
    </>
  );
  return (
    <>
      {unpaid && <AutoRefresh />}
      <PageHead title={<span className="flex flex-wrap items-center gap-3">{mine ? t("حجز ضيفك", "Your guest's booking") : t("حجز لديكم", "Booking at your hotel")}<KeyTag code={b.code} /><Status of="booking" value={b.status} lang={lang} /></span>} hint={money(b.total, lang)}>
        {can(a, "dispute.open") && !unpaid && !data.disputes.some((x) => ["open", "under_review"].includes(x.status)) && data.commissions.length > 0 && <Confirm action={disputeOpen.bind(null, id)} label={t("فتح نزاع", "Open a dispute")} title={t("فتح نزاع على هذا الحجز", "Open a dispute on this booking")} description={t("تتوقف العمولة حتى تقرر إدارة المنصة.", "The commission is held until the platform decides.")} confirm={t("فتح النزاع", "Open dispute")}><Field label={t("الموضوع", "Subject")} name="category"><Select name="category" options={Object.entries(DISPUTE_KINDS).map(([k, x]) => [k, x[lang]])} /></Field><Field label={t("اشرح ما حدث", "Explain what happened")} name="description" required><textarea id="f-description" name="description" required minLength={10} maxLength={1500} rows={4} className="field" /></Field></Confirm>}
        {manage && (paid || unpaid) && mine && <Confirm action={bookingCancel.bind(null, id, "guest_request")} variant="outlineDanger" danger label={t("إلغاء بطلب الضيف", "Cancel for the guest")} title={t("إلغاء الحجز بطلب الضيف؟", "Cancel at the guest's request?")} description={unpaid ? t("لم يُدفع شيء بعد.", "Nothing has been paid yet.") : t(`يُسترد ${money(back, lang)} حسب سياسة العرض، وتُلغى عمولتك.`, `${money(back, lang)} is refunded under the offer's policy, and your commission is cancelled.`)} confirm={t("إلغاء الحجز", "Cancel booking")} />}
        {manage && paid && !mine && <><Confirm action={bookingCancel.bind(null, id, "hotel_fault")} variant="outlineDanger" danger label={t("تعذر الاستقبال", "We cannot host")} title={t("إلغاء من جهتكم؟", "Cancel from your side?")} description={t("يُسترد المبلغ كاملًا للضيف، ويُفتح الطلب من جديد عند الفندق المُحيل.", "The guest is refunded in full and the request reopens for the referring hotel.")} confirm={t("إلغاء واسترداد كامل", "Cancel with full refund")}><textarea name="reason" rows={2} maxLength={300} className="field" placeholder={t("السبب", "Reason")} /></Confirm>
          {b.status === "confirmed" && today() > b.check_in && <Confirm action={bookingCancel.bind(null, id, "no_show")} label={t("لم يحضر الضيف", "Guest no-show")} title={t("تسجيل عدم الحضور؟", "Record a no-show?")} description={t(`يُطبق شرط الإلغاء المتأخر: يُسترد ${money(back, lang)}، ولا تُستحق عمولة.`, `The late cancellation rule applies: ${money(back, lang)} is refunded and no commission is earned.`)} confirm={t("تسجيل", "Record")} />}</>}
      </PageHead>
      <BookingDetail data={data} finance={can(a, "finance.view")} contact={mine || !unpaid && data.payments.some((p) => ["succeeded", "refunded", "partially_refunded"].includes(p.status) && !p.failure_code)} actions={actions} />
    </>
  );
}

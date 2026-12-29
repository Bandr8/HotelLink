import Link from "next/link";
import { notFound } from "next/navigation";
import { bookingCancel, bookingCheckIn, bookingComplete, bookingConfirm, bookingRef, demoAs, disputeOpen } from "@/app/actions";
import { ActButton, ActionForm, AutoRefresh, Confirm, Field, Select, Submit } from "@/components/client";
import { BookingDetail, NextStep, loadBooking } from "@/components/booking-detail";
import { Button, Card, CardHead, LinkButton, PageHead } from "@/components/ui";
import { refundDue } from "@/core/commission";
import { checkInMoment, today } from "@/core/dates";
import { count, day, money, until } from "@/core/format";
import { DISPUTE_KINDS } from "@/core/labels";
import { can, getSettings, isUuid } from "@/server/core";
import { currentLink } from "@/server/links";
import { DEMO, hotelPage } from "@/server/web";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { a, d, t, lang, n } = await hotelPage("booking.view");
  const { id } = await params;
  const data = isUuid(id) ? await loadBooking(d, id, a.hotelId) : null;
  if (!data) notFound();
  const { b } = data, mine = b.referring_hotel_id === a.hotelId, manage = can(a, "booking.manage"), s = await getSettings(d), demo = DEMO();
  const unpaid = ["pending_availability", "awaiting_payment"].includes(b.status), live = b.status === "confirmed", arrived = !!b.checked_in_at, soon = s.allow_early_completion;
  const back = refundDue(b as any, b.total, checkInMoment(b.check_in), new Date());
  const link = mine && unpaid && can(a, "referral.create") ? await currentLink(d, b.rid) : null;
  const other = mine ? b.receiving_hotel_id : b.referring_hotel_id, there = `/app/bookings/${id}`;
  const told = t("يُبلَّغ الفندق المحيل بتحديث حالة الإقامة.", "The referring hotel is told about each change.");
  const list = <Link href="/app/bookings" className="font-bold text-brand underline-offset-4 hover:underline">{t("سجل الحجوزات", "All bookings")}</Link>;
  const big = "min-w-56 max-sm:w-full";
  const hint = b.status === "awaiting_payment" ? t("الغرف محجوزة، والحجز بانتظار دفع الضيف.", "The rooms are held. The booking is waiting for the guest to pay.") : b.status === "pending_availability" ? t("بانتظار تأكيد الفندق المستضيف لتوفّر الغرف.", "Waiting for the hosting hotel to confirm the rooms.")
    : b.status === "paid" ? t("دفع الضيف، ويبقى تأكيد الفندق المستضيف للغرف.", "The guest paid. The hosting hotel still has to confirm the rooms.") : b.status === "completed" ? t("سُجّلت المغادرة وأُغلق الحجز.", "Departure is recorded and the booking is closed.")
    : live ? (arrived ? (mine ? t("وصل الضيف ويقيم الآن لدى الفندق المستضيف.", "The guest has arrived and is staying at the hosting hotel.") : t("سجّلت وصول الضيف. أكّد المغادرة بعد انتهاء إقامته.", "Arrival is recorded. Confirm departure when the stay ends."))
      : mine ? t("أتمّ الضيف الدفع. يمكنك متابعة حالة إقامته لدى الفندق المستضيف.", "The guest has paid. You can follow the stay at the hosting hotel.") : t("تأكّد الحجز بعد الدفع. تحقّق من رقم الحجز عند وصول الضيف.", "The booking is confirmed after payment. Check the booking number when the guest arrives."))
    : t("أُلغي هذا الحجز.", "This booking was cancelled.");

  const next = mine ? (
    unpaid ? <NextStep title={t("رابط الضيف", "The guest's link")} text={b.status === "awaiting_payment" ? t(`يكمل الضيف الدفع من الرابط نفسه. المتبقي لحجز الغرف: ${until(b.hold_expires_at, lang)}.`, `The guest pays from the same link. Rooms are held for ${until(b.hold_expires_at, lang)}.`) : t("يفتح الدفع للضيف بعد أن يؤكد الفندق الغرف.", "Payment opens for the guest once the hotel confirms the rooms.")} note={t("لا ترسل المنصة رسائل تلقائية إلى الضيف.", "The platform sends the guest no automatic messages.")} link={<Link href={`/app/referrals/${b.rid}`} className="font-bold text-brand underline-offset-4 hover:underline">{t("العودة إلى الطلب", "Back to the request")}</Link>}>{link && <Button asChild size="lg" className={big}><a href={`/b/${link.token}`} target="_blank" rel="noreferrer">{t("فتح رابط الضيف", "Open the guest link")}</a></Button>}</NextStep>
    : live ? <NextStep title={t("الخطوة التالية عند الفندق المستضيف", "The next step is at the hosting hotel")} text={demo ? t("جرّب تسجيل وصول الضيف ومغادرته من الفندق المستضيف.", "Try recording arrival and departure from the hosting hotel.") : t("يسجّل الفندق المستضيف وصول الضيف ومغادرته، وتصلك إشعارات بذلك.", "The hosting hotel records arrival and departure, and you are notified.")} note={t("يحدّث الفندق المستضيف حالة الوصول والمغادرة.", "The hosting hotel updates arrival and departure.")} link={list}>{demo && <ActButton size="lg" className={big} action={demoAs.bind(null, other, there)}>{t("فتح الحجز لدى المستضيف", "Open it at the hosting hotel")}</ActButton>}</NextStep>
    : b.status === "completed" ? <NextStep title={t("اكتملت الإقامة", "The stay is complete")} text={t("تنتقل عمولة فندقك إلى التسوية حسب الاتفاقية.", "Your hotel's commission moves to settlement under the agreement.")} link={list}>{can(a, "finance.view") && <LinkButton size="lg" className={big} href="/app/commissions">{t("متابعة العمولات", "View commissions")}</LinkButton>}</NextStep> : null
  ) : !manage ? null
    : b.status === "pending_availability" ? <NextStep title={t("الضيف ينتظر تأكيد الغرف", "The guest is waiting for you to confirm")} text={t(`راجع نظام الفندق ثم أكّد. المتبقي: ${until(b.hold_expires_at, lang)}.`, `Check your system, then confirm. Time left: ${until(b.hold_expires_at, lang)}.`)}><ActButton size="lg" action={bookingConfirm.bind(null, id)}>{t("الغرف متاحة، أكّد", "Rooms available, confirm")}</ActButton><Confirm size="lg" action={bookingCancel.bind(null, id, "hotel_fault")} label={t("غير متاحة", "Not available")} title={t("إبلاغ الضيف بعدم التوفّر؟", "Tell the guest there is no availability?")} description={t("يُسحب العرض، ويرشّح الفندق المحيل بديلًا للضيف.", "The offer is withdrawn, and the referring hotel recommends another.")} confirm={t("نعم، غير متاحة", "Yes, not available")} /></NextStep>
    : b.status === "paid" ? <NextStep title={t("وصل الدفع بعد انتهاء مهلة حجز الغرف", "Payment arrived after the room hold ended")} text={t("أكّد أن الغرف ما زالت متاحة، أو ألغِ ليُسترد المبلغ كاملًا.", "Confirm the rooms are still available, or cancel for a full refund.")}><ActButton size="lg" className={big} action={bookingConfirm.bind(null, id)}>{t("تأكيد الحجز", "Confirm booking")}</ActButton></NextStep>
    : live && !arrived ? <NextStep title={t("عند وصول الضيف", "When the guest arrives")} text={t("طابق بيانات الحجز مع الضيف قبل تسجيل وصوله.", "Match the booking with the guest before you record the arrival.")} note={told}>{today() >= b.check_in || soon ? <ActButton size="lg" className={big} action={bookingCheckIn.bind(null, id)}>{t("تسجيل الوصول", "Record arrival")}</ActButton> : <p className="text-sm text-muted">{t(`يُسجّل الوصول من ${day(b.check_in, lang)}`, `Available from ${day(b.check_in, lang)}`)}</p>}</NextStep>
    : live ? <NextStep title={t("عند مغادرة الضيف", "When the guest leaves")} text={t(`أكّد إخلاء ${lang === "ar" && b.rooms === 1 ? "الغرفة" : `الغرف (${count(b.rooms, "room", "ar")})`} لإكمال الإقامة.`, `Confirm that ${count(b.rooms, "room", "en")} ${b.rooms === 1 ? "is" : "are"} vacated to complete the stay.`)} note={told}>{today() >= b.check_out || soon ? <Confirm size="lg" variant="primary" className={big} action={bookingComplete.bind(null, id)} label={t("تأكيد المغادرة", "Confirm departure")} title={t("هل غادر الضيف وأخلى الغرف؟", "Has the guest left and vacated the rooms?")} description={today() < b.check_out ? t("موعد المغادرة لم يحن بعد. يُسمح بذلك في وضع العرض فقط، ويُسجّل في سجل الحجز.", "The departure date has not come yet. This is allowed in demo mode only and is noted in the history.") : t("تصبح عمولة الفندق المحيل مستحقة حسب الاتفاقية.", "The referring hotel's commission becomes eligible under the agreement.")} confirm={t("نعم، سجّل المغادرة", "Yes, record departure")} /> : <p className="text-sm text-muted">{t(`تُسجّل المغادرة من ${day(b.check_out, lang)}`, `Available from ${day(b.check_out, lang)}`)}</p>}</NextStep>
    : b.status === "completed" ? <NextStep title={t("اكتملت الإقامة", "The stay is complete")} text={demo ? t("شاهد حالة الحجز بعد المغادرة من حساب الفندق المحيل.", "See the booking after departure from the referring hotel's account.") : t("أُبلغ الفندق المحيل باكتمال الإقامة.", "The referring hotel was told that the stay is complete.")} note={told} link={list}>{demo && <ActButton size="lg" className={big} action={demoAs.bind(null, other, there)}>{t("متابعة كفندق محيل", "Continue as the referring hotel")}</ActButton>}</NextStep> : null;

  const dispute = can(a, "dispute.open") && !unpaid && !data.disputes.some((x) => ["open", "under_review"].includes(x.status)) && data.commissions.length > 0;
  const stop = manage && !arrived && (unpaid ? mine : live || b.status === "paid");
  const extra = (
    <>
      {!mine && manage && ["confirmed", "completed"].includes(b.status) && <Card><ActionForm action={bookingRef.bind(null, id)} className="flex flex-wrap items-end gap-3 px-5 py-5 sm:px-6"><Field className="min-w-56 flex-1" label={t("رقم التأكيد في نظام فندقكم", "Confirmation number in your system")} name="ref" dir="ltr" defaultValue={b.confirmation_ref ?? ""} maxLength={60} /><Submit variant="secondary" size="lg">{t("حفظ", "Save")}</Submit></ActionForm></Card>}
      {(dispute || stop) && <Card><CardHead title={t("تغيير على الحجز", "Change this booking")} /><div className="flex flex-wrap gap-3 px-5 py-5 sm:px-6">
        {stop && mine && <Confirm size="md" action={bookingCancel.bind(null, id, "guest_request")} variant="outlineDanger" danger label={t("إلغاء بطلب الضيف", "Cancel for the guest")} title={t("إلغاء الحجز بطلب الضيف؟", "Cancel at the guest's request?")} description={unpaid ? t("لم يُدفع شيء بعد.", "Nothing has been paid yet.") : t(`يُسترد ${money(back, lang)} حسب سياسة العرض، وتُلغى عمولتك.`, `${money(back, lang)} is refunded under the offer's policy, and your commission is cancelled.`)} confirm={t("إلغاء الحجز", "Cancel booking")} />}
        {stop && !mine && <Confirm size="md" action={bookingCancel.bind(null, id, "hotel_fault")} variant="outlineDanger" danger label={t("تعذّر الاستقبال", "We cannot host")} title={t("إلغاء من جهتكم؟", "Cancel from your side?")} description={t("يُسترد المبلغ كاملًا للضيف، ويُفتح الطلب من جديد عند الفندق المحيل.", "The guest is refunded in full and the request reopens for the referring hotel.")} confirm={t("إلغاء واسترداد كامل", "Cancel with full refund")}><textarea name="reason" rows={2} maxLength={300} className="field" placeholder={t("السبب", "Reason")} /></Confirm>}
        {stop && !mine && live && today() > b.check_in && <Confirm size="md" action={bookingCancel.bind(null, id, "no_show")} label={t("لم يحضر الضيف", "Guest no-show")} title={t("تسجيل عدم الحضور؟", "Record a no-show?")} description={t(`يُطبق شرط الإلغاء المتأخر: يُسترد ${money(back, lang)}، ولا تُستحق عمولة.`, `The late cancellation rule applies: ${money(back, lang)} is refunded and no commission is earned.`)} confirm={t("تسجيل", "Record")} />}
        {dispute && <Confirm size="md" action={disputeOpen.bind(null, id)} label={t("فتح نزاع", "Open a dispute")} title={t("فتح نزاع على هذا الحجز", "Open a dispute on this booking")} description={t("تتوقف العمولة حتى تقرر إدارة المنصة.", "The commission is held until the platform decides.")} confirm={t("فتح النزاع", "Open dispute")}><Field label={t("الموضوع", "Subject")} name="category"><Select name="category" options={Object.entries(DISPUTE_KINDS).map(([k, x]) => [k, x[lang]])} /></Field><Field label={t("اشرح ما حدث", "Explain what happened")} name="description" required><textarea id="f-description" name="description" required minLength={10} maxLength={1500} rows={4} className="field" /></Field></Confirm>}
      </div></Card>}
    </>
  );
  return (
    <>
      {(unpaid || live) && <AutoRefresh />}
      <PageHead paper={mine ? "refer" : "host"} crumb={[["/app/bookings", t("الحجوزات", "Bookings")], t(`إحالة ${b.rcode}`, `Referral ${b.rcode}`)]} title={t("متابعة الحجز", "Follow the booking")} hint={hint} />
      <BookingDetail data={data} finance={can(a, "finance.view")} contact={mine || !unpaid && data.payments.some((p) => ["succeeded", "refunded", "partially_refunded"].includes(p.status) && !p.failure_code)} next={next} extra={extra} />
    </>
  );
}

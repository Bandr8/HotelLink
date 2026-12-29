import type { ReactNode } from "react";
import { Stages, listOf, stagesOf } from "./stages";
import { Card, CardHead, Facts, KeyTag, Note, Status, TestBadge, cn } from "./ui";
import { checkInMoment } from "@/core/dates";
import { count, dateTime, day, hour, money, rate, sep } from "@/core/format";
import { DISPUTE_KINDS, STATUS } from "@/core/labels";
import { freeUntil, freeUntilText, includesText, lateText } from "@/core/policy";
import type { Db } from "@/server/db";
import { getT } from "@/server/web";

export async function loadBooking(d: Db, id: string, hotelId: string | null) {
  const b = await d.one(
    `select b.*, a.name_ar ref_ar, a.name_en ref_en, h.name_ar rec_ar, h.name_en rec_en, r.code rcode, r.id rid, r.guests_count, rt.name_ar room_ar, rt.name_en room_en, o.cancel_policy, o.free_cancel_hours, o.late_cancel_penalty, o.price_per_night, o.nights, o.terms, o.breakfast, o.includes
     from bookings b join hotels a on a.id=b.referring_hotel_id join hotels h on h.id=b.receiving_hotel_id join referral_requests r on r.id=b.referral_id join hotel_offers o on o.id=b.offer_id join room_types rt on rt.id=b.room_type_id
     where b.id=$1 and ($2::uuid is null or $2::uuid in (b.referring_hotel_id,b.receiving_hotel_id))`, [id, hotelId]);
  if (!b) return null;
  const [events, payments, refunds, commissions, disputes] = await Promise.all([
    d.query("select * from booking_events where booking_id=$1 order by id", [id]), d.query("select * from payments where booking_id=$1 order by created_at", [id]), d.query("select * from refunds where booking_id=$1 order by created_at", [id]),
    d.query("select * from commissions where booking_id=$1 order by created_at", [id]), d.query("select x.*, h.name_ar, h.name_en from disputes x join hotels h on h.id=x.hotel_id where booking_id=$1 order by x.created_at desc", [id])]);
  return { b, events, payments, refunds, commissions, disputes };
}
/** A confirmed guest who has arrived is in the house, and the record says so. */
export const bookingState = (b: { status: string; checked_in_at?: unknown }) => (b.status === "confirmed" && b.checked_in_at ? "checked_in" : b.status);
/** Shared by the hotels and the platform, so all three see the same record. `finance` hides money details from roles without access. */
export async function BookingDetail({ data, finance, contact, next, extra }: { data: NonNullable<Awaited<ReturnType<typeof loadBooking>>>; finance: boolean; contact: boolean; next?: ReactNode; extra?: ReactNode }) {
  const { t, lang, n } = await getT();
  const { b, events, payments, refunds, commissions, disputes } = data;
  const why: Record<string, string> = { payment_timeout: t("انتهت مهلة الدفع", "The payment window ended"), hotel_no_answer: t("لم يؤكد الفندق التوفر في الوقت", "The hotel did not confirm in time"), guest_request: t("بطلب الضيف", "At the guest's request"), hotel_fault: t("اعتذر الفندق المستضيف", "The hosting hotel backed out"), no_show: t("لم يحضر الضيف", "The guest did not show up"), changed_offer: t("اختار الضيف عرضًا آخر", "The guest chose another offer"), platform: t("بقرار من المنصة", "By the platform"), early_demo: t("قبل موعده، في وضع العرض", "Ahead of its date, in demo mode"), hotel_unavailable: t("الغرف غير متاحة", "Rooms unavailable"), card_declined: t("البطاقة مرفوضة", "Card declined"), insufficient_funds: t("الرصيد غير كافٍ", "Insufficient funds"), arrived_too_late: t("وصل بعد انتهاء الحجز وأُعيد", "Arrived after the booking ended; returned"), booking_ended: t("انتهى الحجز", "Booking ended"), guest_alternative: t("طلب الضيف بديلًا", "The guest asked for another hotel") };
  const T = b.terms, test = payments.some((p) => p.mode === "test"), at = (x: string, h: string) => t(`${day(x, lang)}، الساعة ${h}`, `${day(x, lang)}, ${h}`);
  const good = payments.find((p) => ["succeeded", "refunded", "partially_refunded"].includes(p.status) && !p.failure_code), last = good ?? payments[payments.length - 1];
  const dead = ["cancelled", "refunded"].includes(b.status);
  const pad = "px-5 sm:px-6";
  return (
    <div className="grid items-start gap-5.5 lg:grid-cols-[22rem_1fr] xl:grid-cols-[27.1rem_1fr]">
      <div className="space-y-5.5 max-lg:order-2">
        {!dead && <Stages code={b.rcode} lang={lang} steps={stagesOf({ hotel: n(b, "rec"), opened: b.created_at, b: { ...b, test } as any, check_in: b.check_in, check_out: b.check_out }, lang)} />}
        <Card><details open={dead}><summary className={cn("fold min-h-14 items-center! py-3", pad)}><span className="text-[1.1rem] font-bold text-brand">{t("سجل الحجز", "Booking history")}</span></summary>
          <ol className={cn("divide-y divide-line border-t-[1.5px] border-line-strong", pad)}>{events.map((e) => <li key={e.id} className="flex justify-between gap-4 py-3 text-sm"><span><b className="block">{STATUS.booking[e.status][lang]}</b>{e.note && <span className="text-muted">{why[e.note] ?? e.note}</span>}</span><time className="shrink-0 text-muted">{dateTime(e.created_at, lang)}</time></li>)}</ol></details></Card>
      </div>
      <div className="min-w-0 space-y-5.5">
        <Card><div className={cn("flex min-h-14 flex-wrap items-center justify-between gap-3 border-b-[1.5px] border-line-strong py-3", pad)}><h2 className="flex flex-wrap items-baseline gap-x-8 font-sans text-[1.18rem] font-bold">{t("رقم الحجز", "Booking number")}<bdi dir="ltr" className="text-xl">{b.code}</bdi></h2><Status of="booking" value={bookingState(b)} lang={lang} /></div>
          <Facts className="grid-cols-2 max-sm:[&>div]:px-4" items={[[t("الفندق المستضيف", "Hosting hotel"), n(b, "rec")], [t("الفندق المحيل", "Referring hotel"), n(b, "ref")],
            [t("الضيف", "Guest"), contact ? <span key="g">{b.guest_name || t("ضيف", "Guest")}{b.guest_phone && <a className="block w-fit font-normal text-muted underline-offset-4 hover:underline" href={`tel:${b.guest_phone}`}><bdi dir="ltr">{b.guest_phone}</bdi></a>}</span> : <span key="g" className="font-normal text-muted">{t("تظهر بياناته بعد الدفع", "Shown after payment")}</span>],
            [t("الإقامة", "The stay"), listOf([count(b.rooms, "room", lang), n(b, "room"), count(b.nights, "night", lang), count(b.guests_count, "guest", lang)], lang)],
            [t("الوصول", "Arrival"), at(b.check_in, hour(checkInMoment(b.check_in), lang))], [t("المغادرة", "Departure"), at(b.check_out, hour(new Date(`${b.check_out}T12:00:00+03:00`), lang))],
            [t("إجمالي الحجز", "Booking total"), <span key="t">{money(b.total, lang)}{b.discount_amount > 0 && <span className="block text-sm font-normal text-good">{t(`بعد خصم ${money(b.discount_amount, lang)} من ${money(b.total + b.discount_amount, lang)}`, `After ${money(b.discount_amount, lang)} off ${money(b.total + b.discount_amount, lang)}`)}</span>}</span>], [t("حالة الدفع", "Payment"), last ? listOf([STATUS.payment[last.status][lang], last.mode === "test" && t("تجريبي", "test")], lang) : t("بانتظار الدفع", "Awaiting payment")],
            [t("يشمل السعر", "Price includes"), includesText(b as any, lang)], [t("سياسة الإلغاء", "Cancellation"), <span key="c">{freeUntilText(b as any, b.check_in, lang)}{b.cancel_policy !== "non_refundable" && <span className="font-normal text-muted">{t("، ", ", ")}{lateText(b as any, lang, !!freeUntil(b as any, b.check_in, lang)?.past)}</span>}</span>],
            contact && b.guest_note && [t("طلبات خاصة", "Special requests"), b.guest_note], b.confirmation_ref && [t("رقم التأكيد في نظام الفندق", "Hotel's confirmation number"), <bdi key="c" dir="ltr">{b.confirmation_ref}</bdi>], b.cancel_reason && [t("سبب الإلغاء", "Cancellation reason"), why[b.cancel_reason] ?? b.cancel_reason]]} /></Card>
        {next}
        {finance && <Card><CardHead title={t("توزيع المبلغ", "How the amount is split")}>{test && <TestBadge lang={lang} />}</CardHead>{b.discount_amount > 0 && <dl className={cn("flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-line py-4", pad)}>{[[t("سعر العرض", "Offer price"), b.total + b.discount_amount], [t("خصم الضيف", "Guest discount"), -b.discount_amount], [t("دفع الضيف", "The guest paid"), b.total]].map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className={cn("font-bold", +v < 0 && "text-good")}>{money(+v, lang)}</dd></div>)}</dl>}{commissions.length ? commissions.map((c) => (
          <div key={c.id} className={cn("border-b border-line py-5 last:border-0", pad)}><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><span className="text-muted">{t("عمولة", "Commission")} <KeyTag code={c.code} /></span><Status of="commission" value={c.status} lang={lang} /></div>{c.kind === "adjustment" && <p className="mb-2 text-sm text-muted">{c.booking_amount < 0 ? t("قيد عكسي بعد استرداد حجز سُوّي", "Reversal after refunding a settled booking") : t("رسوم إلغاء متأخر", "Late cancellation charge")}</p>}
            <dl className="grid gap-(--rule) bg-brand font-bold sm:grid-cols-[1fr_1fr_1.4fr] [&>div]:px-4 [&>div]:py-3 [&_dt]:text-sm [&_dt]:font-normal"><div className="bg-refer"><dt>{t("عمولة المحيل", "Referring hotel")}</dt><dd>{money(c.commission_amount, lang)}</dd></div><div className="bg-office"><dt>{t("رسوم المنصة", "Platform fee")}</dt><dd>{money(c.platform_fee, lang)}</dd></div><div className="bg-host"><dt>{t("صافي الفندق المستضيف", "Hosting hotel keeps")}</dt><dd>{money(c.receiving_net, lang)}</dd></div></dl></div>)) : <p className={cn("py-5 text-muted", pad)}>{t("تُنشأ العمولة بعد نجاح الدفع، لا قبله.", "The commission is created after a successful payment, not before.")}</p>}
          <p className={cn("border-t border-line py-3 text-sm text-muted", pad)}>{t(`الاتفاقية وقت العرض: عمولة ${rate(T.commission_kind, T.commission_value, lang)}، ورسوم المنصة ${rate(T.fee_kind, T.fee_value, lang)}${T.discount_value ? `، وخصم الضيف ${rate(T.discount_kind, T.discount_value, lang)}` : ""}. تُستحق بعد ${T.eligible_on === "completion" ? "اكتمال الإقامة" : "الدفع"}${T.eligibility_days ? ` بـ ${count(T.eligibility_days, "day", "ar")}` : ""}.`, `Terms at offer time: ${rate(T.commission_kind, T.commission_value, lang)} commission, ${rate(T.fee_kind, T.fee_value, lang)} platform fee${T.discount_value ? `, ${rate(T.discount_kind, T.discount_value, lang)} guest discount` : ""}. Eligible ${T.eligibility_days ? `${count(T.eligibility_days, "day", "en")} ` : ""}after ${T.eligible_on === "completion" ? "the stay" : "payment"}.`)}</p></Card>}
        <Card><details><summary className={cn("fold min-h-14 items-center! py-3", pad)}><span className="text-[1.1rem] font-bold text-brand">{t("عمليات الدفع", "Payment records")}</span><span className="text-sm text-muted">{count(payments.length + refunds.length, "record", lang)}</span></summary>{payments.length ? <div className="overflow-x-auto border-t-[1.5px] border-line-strong"><table className="tbl"><thead><tr><th>{t("الوقت", "Time")}</th><th>{t("المبلغ", "Amount")}</th><th>{t("الطريقة", "Method")}</th><th>{t("المرجع", "Reference")}</th><th>{t("الحالة", "Status")}</th></tr></thead><tbody>
          {payments.map((p) => <tr key={p.id}><td className="whitespace-nowrap">{dateTime(p.settled_at ?? p.created_at, lang)}</td><td className="whitespace-nowrap">{money(p.amount, lang)}</td><td><bdi dir="ltr">{p.method ? `${p.method} ${p.card_last4 ?? ""}` : "–"}</bdi></td><td><bdi dir="ltr" className="text-xs break-all">{p.provider_ref ?? "–"}</bdi></td><td><Status of="payment" value={p.status} lang={lang} />{p.failure_code && <span className="block text-xs text-muted">{why[p.failure_code] ?? p.failure_code}</span>}</td></tr>)}
          {refunds.map((p) => <tr key={p.id}><td className="whitespace-nowrap">{dateTime(p.settled_at ?? p.created_at, lang)}</td><td className="whitespace-nowrap">{t("استرداد", "Refund")} {money(p.amount, lang)}</td><td>–</td><td><bdi dir="ltr" className="text-xs">{p.provider_ref ?? "–"}</bdi></td><td><Status of="refund" value={p.status} lang={lang} /></td></tr>)}</tbody></table></div> : <p className={cn("border-t-[1.5px] border-line-strong py-5 text-muted", pad)}>{t("لم تبدأ أي عملية دفع.", "No payment has been started.")}</p>}</details></Card>
        {disputes.map((x) => <Card key={x.id}><CardHead title={<span className="flex items-center gap-2">{t("نزاع", "Dispute")} <bdi dir="ltr">{x.code}</bdi></span>} hint={`${n(x)}${sep(lang)}${DISPUTE_KINDS[x.category][lang]}`}><Status of="dispute" value={x.status} lang={lang} /></CardHead><div className={cn("space-y-3 py-5", pad)}><p>{x.description}</p>{x.resolution && <Note tone="neutral"><b>{t("قرار المنصة:", "Platform decision:")}</b> {x.resolution}</Note>}</div></Card>)}
        {extra}
      </div>
    </div>
  );
}
/** The one thing to do next, with its button on the far side and a quiet line beneath. */
export const NextStep = ({ title, text, note, link, children }: { title: string; text: ReactNode; note?: ReactNode; link?: ReactNode; children?: ReactNode }) => (
  <Card><div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 px-5 py-6 sm:px-6"><div className="min-w-0 flex-1 basis-72"><h2 className="font-sans text-[1.25rem] font-bold">{title}</h2><p>{text}</p></div>{children && <div className="flex flex-wrap gap-2.5 max-sm:w-full">{children}</div>}</div>
    {(note || link) && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4 text-sm text-muted sm:px-6"><span>{note}</span>{link}</div>}</Card>
);

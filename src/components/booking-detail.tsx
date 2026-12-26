import type { ReactNode } from "react";
import { Card, CardHead, Facts, KeyTag, Note, Pair, Status, TestBadge, cn } from "./ui";
import { count, dateTime, day, money, rate, sep } from "@/core/format";
import { DISPUTE_KINDS, STATUS } from "@/core/labels";
import { policyText } from "@/core/policy";
import type { Db } from "@/server/db";
import { getT } from "@/server/web";

export async function loadBooking(d: Db, id: string, hotelId: string | null) {
  const b = await d.one(
    `select b.*, a.name_ar ref_ar, a.name_en ref_en, h.name_ar rec_ar, h.name_en rec_en, r.code rcode, r.id rid, rt.name_ar room_ar, rt.name_en room_en, o.cancel_policy, o.free_cancel_hours, o.late_cancel_penalty, o.price_per_night, o.nights, o.terms
     from bookings b join hotels a on a.id=b.referring_hotel_id join hotels h on h.id=b.receiving_hotel_id join referral_requests r on r.id=b.referral_id join hotel_offers o on o.id=b.offer_id join room_types rt on rt.id=b.room_type_id
     where b.id=$1 and ($2::uuid is null or $2::uuid in (b.referring_hotel_id,b.receiving_hotel_id))`, [id, hotelId]);
  if (!b) return null;
  const [events, payments, refunds, commissions, disputes] = await Promise.all([
    d.query("select * from booking_events where booking_id=$1 order by id", [id]), d.query("select * from payments where booking_id=$1 order by created_at", [id]), d.query("select * from refunds where booking_id=$1 order by created_at", [id]),
    d.query("select * from commissions where booking_id=$1 order by created_at", [id]), d.query("select x.*, h.name_ar, h.name_en from disputes x join hotels h on h.id=x.hotel_id where booking_id=$1 order by x.created_at desc", [id])]);
  return { b, events, payments, refunds, commissions, disputes };
}
/** Shared by the hotels and the platform, so all three see the same record. `finance` hides money details from roles without access. */
export async function BookingDetail({ data, finance, contact, actions }: { data: NonNullable<Awaited<ReturnType<typeof loadBooking>>>; finance: boolean; contact: boolean; actions?: ReactNode }) {
  const { t, lang, n } = await getT();
  const { b, events, payments, refunds, commissions, disputes } = data;
  const why: Record<string, string> = { payment_timeout: t("انتهت مهلة الدفع", "The payment window ended"), hotel_no_answer: t("لم يؤكد الفندق التوفر في الوقت", "The hotel did not confirm in time"), guest_request: t("بطلب الضيف", "At the guest's request"), hotel_fault: t("اعتذر الفندق المستقبل", "The receiving hotel backed out"), no_show: t("لم يحضر الضيف", "The guest did not show up"), changed_offer: t("اختار الضيف عرضًا آخر", "The guest chose another offer"), platform: t("بقرار من المنصة", "By the platform"), early_demo: t("إكمال مبكر في وضع العرض", "Completed early in demo mode"), hotel_unavailable: t("الغرف غير متاحة", "Rooms unavailable"), card_declined: t("البطاقة مرفوضة", "Card declined"), insufficient_funds: t("الرصيد غير كافٍ", "Insufficient funds"), arrived_too_late: t("وصل بعد انتهاء الحجز وأُعيد", "Arrived after the booking ended; returned"), booking_ended: t("انتهى الحجز", "Booking ended") };
  const T = b.terms;
  return (
    <><div className="mb-5"><Pair lang={lang} from={{ id: b.referring_hotel_id, name: n(b, "ref") }} to={{ id: b.receiving_hotel_id, name: n(b, "rec") }} /></div>
    <div className="grid items-start gap-5 xl:grid-cols-[1fr_22rem]">
      <div className="min-w-0 space-y-5">
        {actions}
        <Card><CardHead title={t("الحجز", "Booking")} /><div><Facts items={[[t("الوصول", "Check-in"), day(b.check_in, lang, "long")], [t("المغادرة", "Check-out"), day(b.check_out, lang, "long")], [t("الغرف", "Rooms"), `${count(b.rooms, "room", lang)}${sep(lang)}${n(b, "room")}`], [t("الإحالة", "Referral"), <KeyTag key="k" code={b.rcode} />],
          [t("الضيف", "Guest"), contact ? b.guest_name : t("يظهر بعد الدفع", "Shown after payment")], contact && [t("جوال الضيف", "Guest mobile"), <a key="p" dir="ltr" className="underline underline-offset-4" href={`tel:${b.guest_phone}`}>{b.guest_phone}</a>], contact && b.guest_note && [t("طلبات خاصة", "Special requests"), b.guest_note], [t("سياسة الإلغاء", "Cancellation policy"), policyText(b, lang)], b.confirmation_ref && [t("مرجع الفندق", "Hotel reference"), <bdi key="c" dir="ltr">{b.confirmation_ref}</bdi>], b.cancel_reason && [t("سبب الإلغاء", "Cancellation reason"), why[b.cancel_reason] ?? b.cancel_reason]]} /></div></Card>
        <Card><CardHead title={t("المدفوعات", "Payments")}>{payments.some((p) => p.mode === "test") && <TestBadge lang={lang} />}</CardHead>{payments.length ? <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الوقت", "Time")}</th><th>{t("المبلغ", "Amount")}</th><th>{t("الطريقة", "Method")}</th><th>{t("المرجع", "Reference")}</th><th>{t("الحالة", "Status")}</th></tr></thead><tbody>
          {payments.map((p) => <tr key={p.id}><td className="whitespace-nowrap">{dateTime(p.settled_at ?? p.created_at, lang)}</td><td className="whitespace-nowrap">{money(p.amount, lang)}</td><td><bdi dir="ltr">{p.method ? `${p.method} ${p.card_last4 ?? ""}` : "–"}</bdi></td><td><bdi dir="ltr" className="text-xs break-all">{p.provider_ref ?? "–"}</bdi></td><td><Status of="payment" value={p.status} lang={lang} />{p.failure_code && <span className="block text-xs text-muted">{why[p.failure_code] ?? p.failure_code}</span>}</td></tr>)}
          {refunds.map((p) => <tr key={p.id}><td className="whitespace-nowrap">{dateTime(p.settled_at ?? p.created_at, lang)}</td><td className="whitespace-nowrap">{t("استرداد", "Refund")} {money(p.amount, lang)}</td><td>–</td><td><bdi dir="ltr" className="text-xs">{p.provider_ref ?? "–"}</bdi></td><td><Status of="refund" value={p.status} lang={lang} /></td></tr>)}</tbody></table></div> : <p className="px-5 py-6 text-sm text-muted">{t("لم تبدأ أي عملية دفع.", "No payment has been started.")}</p>}</Card>
        {disputes.map((x) => <Card key={x.id}><CardHead title={<span className="flex items-center gap-2">{t("نزاع", "Dispute")} <bdi dir="ltr">{x.code}</bdi></span>} hint={`${n(x)}${sep(lang)}${DISPUTE_KINDS[x.category][lang]}`}><Status of="dispute" value={x.status} lang={lang} /></CardHead><div className="space-y-3 p-5 text-sm"><p>{x.description}</p>{x.resolution && <Note tone="neutral" className="bg-ground"><b>{t("قرار المنصة:", "Platform decision:")}</b> {x.resolution}</Note>}</div></Card>)}
      </div>
      <div className="space-y-5">
        {finance && <Card><CardHead title={t("توزيع المبلغ", "How the amount is split")} />{commissions.length ? commissions.map((c) => (
          <div key={c.id} className="border-b border-line p-5 text-sm last:border-0"><div className="mb-3 flex items-center justify-between"><KeyTag code={c.code} /><Status of="commission" value={c.status} lang={lang} /></div>{c.kind === "adjustment" && <p className="mb-2 text-muted">{c.booking_amount < 0 ? t("قيد عكسي بعد استرداد حجز سُوّي", "Reversal after refunding a settled booking") : t("رسوم إلغاء متأخر", "Late cancellation charge")}</p>}
            <dl className="[&>div]:border-b [&>div]:border-line [&>div]:py-1.5"><div className="flex justify-between"><dt>{t("المبلغ", "Amount")}</dt><dd>{money(c.booking_amount, lang)}</dd></div><div className="-mx-2 flex justify-between bg-refer px-2 font-medium text-brand-deep"><dt>{t("عمولة المُحيل", "Referral commission")}</dt><dd>{money(c.commission_amount, lang)}</dd></div><div className="-mx-2 flex justify-between bg-office px-2 font-medium text-brand-deep"><dt>{t("رسوم المنصة", "Platform fee")}</dt><dd>{money(c.platform_fee, lang)}</dd></div><div className="-mx-2 flex justify-between border-b-0! bg-host px-2 font-semibold text-brand-deep"><dt>{t("صافي المستقبل", "Receiving hotel's net")}</dt><dd>{money(c.receiving_net, lang)}</dd></div></dl></div>)) : <p className="px-5 py-5 text-sm text-muted">{t("تُنشأ العمولة بعد نجاح الدفع، لا قبله.", "The commission is created after a successful payment, not before.")}</p>}
          <p className="border-t border-line px-5 py-3 text-xs text-muted">{t(`الاتفاقية وقت العرض: عمولة ${rate(T.commission_kind, T.commission_value, lang)}، ورسوم المنصة ${rate(T.fee_kind, T.fee_value, lang)}. تُستحق بعد ${T.eligible_on === "completion" ? "اكتمال الإقامة" : "الدفع"}${T.eligibility_days ? ` بـ ${count(T.eligibility_days, "day", "ar")}` : ""}.`, `Terms at offer time: ${rate(T.commission_kind, T.commission_value, lang)} commission, ${rate(T.fee_kind, T.fee_value, lang)} platform fee. Eligible ${T.eligibility_days ? `${count(T.eligibility_days, "day", "en")} ` : ""}after ${T.eligible_on === "completion" ? "the stay" : "payment"}.`)}</p></Card>}
        <Card><CardHead title={t("سير الحجز", "Timeline")} /><ol className="p-5">{events.map((e, i) => <li key={e.id} className="relative flex gap-3 pb-4 last:pb-0">{i < events.length - 1 && <span aria-hidden className="absolute start-[5px] top-4 -bottom-1 border-s-[1.5px] border-dashed border-line-strong" />}<span className={cn("mt-1.5 size-2.5 shrink-0 ", i === events.length - 1 ? "bg-brand" : "bg-line-strong")} /><div className="text-sm"><p className="font-medium">{STATUS.booking[e.status][lang]}</p>{e.note && <p className="text-muted">{why[e.note] ?? e.note}</p>}<time className="text-xs text-muted">{dateTime(e.created_at, lang)}</time></div></li>)}</ol></Card>
      </div>
    </div></>
  );
}

import { redirect } from "next/navigation";
import { guestAlternative, guestCancelAction, guestPay, guestSelect } from "@/app/actions";
import { AutoRefresh, Confirm } from "@/components/client";
import { DemoDesk } from "@/components/demo-desk";
import { GuestChoice, GuestFlow } from "@/components/guest-flow";
import { Card, Empty, Note } from "@/components/ui";
import { getSettings } from "@/server/core";
import { guestView } from "@/server/guest";
import { getProvider } from "@/server/payments";
import { getDb, getT, or404, str, type SP } from "@/server/web";

export default async function GuestPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: SP }) {
  const { token } = await params;
  const failed = str((await searchParams).payment);
  const { t, n } = await getT();
  const d = await getDb();
  const v = await or404(guestView(d, token, true));
  if (v.paid) redirect(`/b/${token}/confirmation`);
  const { r, booking: b } = v;
  const s = await getSettings(d);
  const test = getProvider().mode === "test", host = n(r, "host")!, req = { ...r, host } as any;
  const live = b && ["awaiting_payment", "pending_availability"].includes(b.status) ? b : null;
  const offers = v.offers.filter((o) => o.status === "active"), offer = offers[0];
  const reasons: Record<string, string> = { card_declined: t("رفض البنك البطاقة.", "The bank declined the card."), insufficient_funds: t("الرصيد غير كافٍ.", "Insufficient funds.") };
  const call = <a className="font-bold text-brand underline underline-offset-4" href={`tel:${r.host_phone}`}><bdi dir="ltr">{r.host_phone}</bdi></a>;
  return (
    <>
      {live && v.chosen && live.status === "awaiting_payment" ? (
        <GuestFlow key="pay" o={v.chosen} r={req} vatBps={live.vat_rate_bps} test={test} submit={guestPay.bind(null, token, live.id)} cancel={guestCancelAction.bind(null, token, live.id)} booking={{ code: live.code, hold: new Date(live.hold_expires_at).toISOString() }}
          error={failed && <Note tone="bad" className="mb-4 text-base"><b>{t("لم يتم الدفع.", "The payment did not go through.")}</b> {reasons[failed] ?? ""} {t("لم يُخصم أي مبلغ، ويمكنك المحاولة بطريقة أخرى.", "Nothing was charged. You can try another method.")}</Note>} />
      ) : live && v.chosen ? (
        <Card><AutoRefresh seconds={10} /><Empty title={t("ننتظر تأكيد الفندق", "Waiting for the hotel to confirm")}>{t(`أرسلنا طلبك إلى ${n(v.chosen)}. اترك الصفحة مفتوحة أو عد إلى الرابط نفسه لاحقًا. لن تدفع قبل التأكيد.`, `Your request went to ${n(v.chosen)}. Keep this page open or come back to the same link later. You pay only after they confirm.`)}</Empty>
          <div className="border-t border-line px-5 py-3"><Confirm action={guestCancelAction.bind(null, token, live.id)} variant="ghost" label={t("إلغاء هذا الحجز", "Cancel this booking")} title={t("هل تريد إلغاء الحجز؟", "Cancel this booking?")} description={t("لم يُدفع شيء بعد.", "Nothing has been paid.")} confirm={t("نعم، ألغِه", "Yes, cancel it")} /></div></Card>
      ) : offers.length > 1 ? (
        <GuestChoice offers={offers} r={req} vatBps={s.vat_rate_bps} test={test} submit={Object.fromEntries(offers.map((o) => [o.id, guestSelect.bind(null, token, o.id)]))} alternative={guestAlternative.bind(null, token)} />
      ) : offer ? (
        <GuestFlow key={offer.id} o={offer} r={req} vatBps={s.vat_rate_bps} test={test} submit={guestSelect.bind(null, token, offer.id)} alternative={guestAlternative.bind(null, token)} />
      ) : r.alternative_requested_at && v.link.ok ? (
        <Card><AutoRefresh seconds={20} /><Empty title={t("وصل طلبك إلى الفندق", "The hotel has your request")}>{t(`يبحث لك ${host} عن بديل مناسب، ويظهر ترشيحه في هذا الرابط نفسه. وللاستعجال اتصل على`, `${host} is looking for another hotel. The new recommendation appears at this same link. In a hurry? Call`)} {call}</Empty></Card>
      ) : (
        <Card><Empty title={v.link.ok ? t("لا يوجد عرض سارٍ الآن", "There is no active offer right now") : t("انتهت صلاحية الرابط", "This link has expired")}>{t(`تواصل مع ${host} ليرشّح لك إقامة أخرى.`, `Contact ${host} for another recommendation.`)} {call}</Empty></Card>
      )}
      <DemoDesk token={token} booking={live?.id} />
    </>
  );
}

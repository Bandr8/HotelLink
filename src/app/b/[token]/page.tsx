import { redirect } from "next/navigation";
import { guestCancelAction, guestPay, guestSelect } from "@/app/actions";
import { ActButton, AutoRefresh, Confirm, Countdown } from "@/components/client";
import { GuestFlow, PriceLines } from "@/components/guest-flow";
import { Seal } from "@/components/marks";
import { Card, Empty, Facts, KeyTag, Note, TestBadge } from "@/components/ui";
import { count, day, money, sep } from "@/core/format";
import { getSettings } from "@/server/core";
import { guestView } from "@/server/guest";
import { getProvider } from "@/server/payments";
import { getDb, getT, or404, str, type SP } from "@/server/web";

export default async function GuestPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: SP }) {
  const { token } = await params;
  const failed = str((await searchParams).payment);
  const { t, lang, n } = await getT();
  const d = await getDb();
  const v = await or404(guestView(d, token, true));
  if (v.paid) redirect(`/b/${token}/confirmation`);
  const { r, booking: b } = v;
  const s = await getSettings(d);
  const test = getProvider().mode === "test";
  const live = b && ["awaiting_payment", "pending_availability"].includes(b.status);
  const offers = v.offers.filter((o) => o.status === "active");
  const reasons: Record<string, string> = { card_declined: t("رفض البنك البطاقة.", "The bank declined the card."), insufficient_funds: t("الرصيد غير كافٍ.", "Insufficient funds.") };
  return (
    <>
      <header className="mb-5">
        <h1 className="text-[2.1rem] leading-tight sm:text-4xl">{live ? t("أكمل حجزك", "Complete your booking") : t(`أهلًا ${r.first_name}، هذه خيارات إقامتك`, `Hello ${r.first_name}, here are your stay options`)}</h1>
        <p className="mt-1.5 text-lg">{t(`رشّحها لك ${n(r, "host")}`, `Recommended by ${n(r, "host")}`)}</p>
        <Facts className="mt-4 grid-cols-2 border-[1.5px] border-line-strong bg-refer-soft [&>div]:border-0 [&>div:first-child]:border-e [&>div:last-child]:col-span-2 [&>div:last-child]:border-t" items={[[t("الوصول", "Check-in"), day(r.check_in, lang, "long")], [t("المغادرة", "Check-out"), day(r.check_out, lang, "long")], [t("الإقامة", "The stay"), `${count(r.nights, "night", lang)}${sep(lang)}${count(r.rooms, "room", lang)}${sep(lang)}${count(r.guests_count, "guest", lang)}`]]} />
      </header>
      {failed && live && <Note tone="bad" className="mb-4"><b>{t("لم يتم الدفع.", "The payment did not go through.")}</b> {reasons[failed] ?? ""} {t("لم يُخصم أي مبلغ، ويمكنك المحاولة ببطاقة أخرى.", "Nothing was charged. You can try another card.")}</Note>}
      {live && v.chosen ? (
        <Card>
          <div className="flex flex-wrap items-center gap-3 border-b-[1.5px] border-line-strong px-4 py-3 sm:px-5"><Seal seed={v.chosen.hotel_id} name={n(v.chosen)} /><h2 className="flex-1 text-xl">{n(v.chosen)}</h2><KeyTag code={b.code} /></div><div className="p-4 sm:p-5">
          {b.status === "awaiting_payment" ? (
            <>
              <Note tone="wait" className="mb-3"><span>{t("الغرف محجوزة لك لمدة", "Your rooms are held for")} <Countdown to={new Date(b.hold_expires_at).toISOString()} className="text-lg font-bold" /></span></Note>
              <PriceLines o={v.chosen} vatBps={b.vat_rate_bps} />
              <ActButton action={guestPay.bind(null, token, b.id)} size="lg" className="mt-5 w-full">{t(`ادفع ${money(b.total, lang)}`, `Pay ${money(b.total, lang)}`)}</ActButton>
              {test && <p className="mt-3 text-center"><TestBadge lang={lang} /></p>}
            </>
          ) : (
            <><AutoRefresh seconds={10} /><Empty title={t("ننتظر تأكيد الفندق", "Waiting for the hotel to confirm")}>{t("أرسلنا اختيارك. اترك الصفحة مفتوحة أو عد إلى الرابط نفسه لاحقًا. لن تدفع قبل التأكيد.", "Your choice was sent. Keep this page open or come back to the same link later. You pay only after confirmation.")}</Empty></>
          )}
          <div className="mt-4 text-center"><Confirm action={guestCancelAction.bind(null, token, b.id)} variant="ghost" label={t("إلغاء هذا الاختيار", "Cancel this choice")} title={t("إلغاء الاختيار؟", "Cancel this choice?")} description={t("ستعود إلى العروض، ولن يُخصم أي مبلغ.", "You will go back to the offers. Nothing is charged.")} confirm={t("نعم، ألغِه", "Yes, cancel it")} /></div>
        </div></Card>
      ) : offers.length ? (
        <GuestFlow offers={offers} vatBps={s.vat_rate_bps} test={test} select={Object.fromEntries(offers.map((o) => [o.id, guestSelect.bind(null, token, o.id)]))} />
      ) : (
        <Card><Empty title={v.link.ok ? t("لا توجد عروض سارية الآن", "No active offers right now") : t("انتهت صلاحية الرابط", "This link has expired")}>{t(`تواصل مع ${n(r, "host")} ليرسل لك خيارات جديدة.`, `Contact ${n(r, "host")} for new options.`)} <a dir="ltr" className="font-medium text-brand underline" href={`tel:${r.host_phone}`}>{r.host_phone}</a></Empty></Card>
      )}
    </>
  );
}

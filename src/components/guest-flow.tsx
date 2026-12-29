"use client";
import { useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "./icons";
import { HotelMap } from "./hotel-map";
import { Seal } from "./marks";
import { ActionForm, Confirm, Countdown, Field, Submit, useT, type Action } from "./client";
import { Button, Card, Note, cn } from "./ui";
import { checkInMoment } from "@/core/dates";
import { count, day, hour, km, money, num, sep } from "@/core/format";
import { freeUntil, freeUntilText, includesText, lateText } from "@/core/policy";

export function Gallery({ photos, name, demo }: { photos: string[]; name: string; demo?: boolean }) {
  const { t, lang } = useT();
  const [i, setI] = useState(0);
  if (!photos.length) return <div className="grid h-40 place-items-center bg-brand-tint px-4 text-center text-sm text-muted">{t("لم يضف الفندق صورًا بعد", "The hotel has not added photos yet")}</div>;
  const go = (d: number) => setI((i + d + photos.length) % photos.length);
  return (
    <div className="relative">
      <img src={photos[i]} alt={`${name} ${i + 1}/${photos.length}`} className="aspect-[2.3/1] w-full object-cover" />
      {demo && <span className="absolute end-3 top-3 bg-brand px-3 py-1 text-sm font-bold text-white">{t("رسم توضيحي", "Illustration")}</span>}
      {photos.length > 1 && <div className="on-ink absolute end-0 bottom-0 flex items-stretch bg-brand text-white">
        <span className="num grid place-items-center px-3 text-sm font-bold" dir="ltr">{i + 1}/{photos.length}</span>
        {[-1, 1].map((d) => <button key={d} type="button" onClick={() => go(d)} aria-label={d < 0 ? t("السابقة", "Previous photo") : t("التالية", "Next photo")} className="grid size-11 place-items-center border-s border-white/35 -outline-offset-4 hover:bg-brand-deep">{(d < 0) === (lang === "ar") ? <ChevronRight /> : <ChevronLeft />}</button>)}
      </div>}
    </div>
  );
}
/** One line of the guest's slip: what it is, then the answer on the far side. */
export const Row = ({ k, children, className }: { k: ReactNode; children: ReactNode; className?: string }) => <div className={cn("flex items-baseline justify-between gap-5 border-b border-line px-5 py-3", className)}><dt className="shrink-0 text-muted">{k}</dt><dd className="text-end font-bold break-words">{children}</dd></div>;
export function StayDates({ r }: { r: { check_in: string; check_out: string } }) {
  const { t, lang } = useT();
  return <dl className="facts grid-cols-2 border-b border-line">{[[t("الوصول", "Arrival"), r.check_in, checkInMoment(r.check_in)], [t("المغادرة", "Departure"), r.check_out, new Date(`${r.check_out}T12:00:00+03:00`)]].map(([k, d, at]) => <div key={k as string}><dt className="text-sm text-muted">{k as string}{sep(lang)}{hour(at as Date, lang)}</dt><dd className="font-bold">{day(d as string, lang)}</dd></div>)}</dl>;
}
/** `total` is the hotel's own price for the stay; the discount comes off it, and VAT is worked out on what the guest really pays. */
export function PriceLines({ o, vatBps }: { o: any; vatBps: number }) {
  const { t, lang } = useT();
  const off = o.discount_amount ?? 0, due = o.total - off, vat = due - Math.round((due * 10000) / (10000 + vatBps));
  return (
    <div className="px-5 py-4">
      <p className="flex flex-wrap justify-between gap-x-4 text-muted"><span>{count(o.rooms, "room", lang)} × {count(o.nights, "night", lang)} × {money(o.price_per_night, lang)}</span>{off > 0 && <span>{money(o.total, lang)}</span>}</p>
      {off > 0 && <p className="mt-1 flex flex-wrap justify-between gap-x-4 font-bold text-good"><span>{t("خصم الحجز عبر NuzulLink", "NuzulLink booking discount")}</span><span>{money(-off, lang)}</span></p>}
      <p className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4 font-bold"><span>{t("الإجمالي شامل الضرائب والرسوم", "Total, taxes and fees included")}</span><span className="text-[1.6rem] leading-tight text-brand">{money(due, lang)}</span></p>
      <p className="mt-1 text-sm text-muted">{t(`منها ضريبة القيمة المضافة ${num(vatBps / 100, lang)}‏٪: ${money(vat, lang)}`, `Includes ${num(vatBps / 100, lang)}% VAT: ${money(vat, lang)}`)}</p>
    </div>
  );
}

type Req = { host: string; first_name: string; guest_name: string; phone_end: string; check_in: string; check_out: string; nights: number; rooms: number; guests_count: number };
/** The guest reads one recommendation, then reviews and pays. With `booking` the rooms are already held and only payment is left. */
export function GuestFlow({ o, r, vatBps, submit, alternative, cancel, booking, test, error, back }: { o: any; r: Req; vatBps: number; submit: Action; alternative?: Action; cancel?: Action; /** Returns to the list when the guest has several offers. */ back?: () => void; booking?: { code: string; hold: string } | null; test: boolean; error?: ReactNode }) {
  const { t, lang, n } = useT();
  const [step, setStep] = useState<"offer" | "pay">(booking ? "pay" : "offer");
  const top = useRef<HTMLDivElement>(null);
  const go = (x: "offer" | "pay") => { setStep(x); requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start" })); };
  const free = freeUntilText(o, r.check_in, lang), open = freeUntil(o, r.check_in, lang)?.past === false, pays = o.confirmed || !!booking;
  if (step === "pay")
    return (
      <div ref={top} className="scroll-mt-4">
        <div className="mb-5 flex items-baseline justify-between gap-4"><h1 className="text-[1.6rem] sm:text-[1.9rem]">{pays ? t("مراجعة الحجز والدفع", "Review and pay") : t("مراجعة الحجز", "Review the booking")}</h1>{!booking && <button type="button" className="font-bold text-brand underline-offset-4 hover:underline" onClick={() => go("offer")}>{t("رجوع", "Back")}</button>}</div>
        {error}
        <div className="border-[1.5px] border-line-strong bg-brand-tint px-5 py-4"><h2 className="font-sans text-[1.25rem] font-bold">{n(o)}</h2><p className="font-bold">{t(`${day(r.check_in, lang)} إلى ${day(r.check_out, lang)}`, `${day(r.check_in, lang)} to ${day(r.check_out, lang)}`)}</p><p>{[count(r.nights, "night", lang), count(o.rooms, "room", lang), n(o, "room"), count(r.guests_count, "guest", lang)].join(sep(lang))}</p><p className={cn("text-sm", open ? "text-good" : "text-muted")}>{free}{o.cancel_policy !== "non_refundable" && `${t("، ", ", ")}${lateText(o, lang, !open)}`}</p></div>
        <ActionForm action={submit}>
          {booking ? <Note tone="wait" className="mt-5 text-base"><span>{t("الغرف محجوزة لك لمدة", "Your rooms are held for")} <Countdown to={booking.hold} className="font-bold" />{sep(lang)}<bdi dir="ltr">{booking.code}</bdi></span></Note> : <>
            <h2 className="mt-7 mb-3 text-[1.25rem]">{t("بيانات الضيف", "Guest details")}</h2>
            <Card><div className="sheet flush thin">
              <Field label={t("الاسم الكامل", "Full name")} tag={t("مطلوب", "Required")} name="name" required minLength={3} autoComplete="name" defaultValue={r.guest_name} />
              <Field label={t("رقم الجوال", "Mobile number")} name="phone" type="tel" dir="ltr" autoComplete="tel" placeholder={`05• ••• •${r.phone_end}`} hint={t("نستخدم الرقم الذي سجّله الفندق. اكتب رقمًا آخر إن أردت.", "We use the number the hotel wrote down. Type another if you prefer.")} className="[&_input]:rtl:text-right" />
              <Field label={t("البريد الإلكتروني (اختياري)", "Email (optional)")} name="email" type="email" dir="ltr" autoComplete="email" className="[&_input]:rtl:text-right" />
              <Field label={t("طلبات خاصة (اختياري)", "Special requests (optional)")} name="note" maxLength={300} hint={t("ينظر فيها الفندق، ولا تُعد مضمونة.", "The hotel considers these; they are not guaranteed.")} />
            </div></Card></>}
          {pays && <><h2 className="mt-7 mb-3 text-[1.25rem]">{t("طريقة الدفع", "Payment method")}</h2>
            {test ? <><div className="grid grid-cols-4 border-[1.5px] border-line-strong">{[["success_mada", t("مدى", "mada")], ["success_apple", "Apple Pay"], ["success_visa", "Visa"], ["success_mastercard", "Mastercard"]].map(([k, l], i) => <label key={k} className="grid min-h-14 cursor-pointer place-items-center border-line px-1 text-sm font-bold text-brand not-first:border-s has-checked:bg-brand has-checked:text-white has-focus-visible:outline-3 has-focus-visible:-outline-offset-4 has-focus-visible:outline-serial sm:text-base"><input type="radio" name="card" value={k} defaultChecked={!i} className="sr-only" />{l}</label>)}</div>
              <p className="mt-3 text-center font-bold text-wait">{t("دفع تجريبي ▪ لن يُخصم أي مبلغ.", "Test payment ▪ nothing is charged.")}</p>
              <details className="mt-1 text-center text-sm text-muted"><summary className="py-1.5 underline decoration-line underline-offset-[5px]">{t("تجربة عملية مرفوضة", "Try a failed payment")}</summary><div className="flex flex-wrap justify-center gap-2 pt-2">{[["declined", t("البطاقة مرفوضة", "Card declined")], ["insufficient", t("الرصيد غير كافٍ", "Insufficient funds")]].map(([k, l]) => <label key={k} className="flex min-h-10 cursor-pointer items-center border-[1.5px] border-bad px-4 font-bold text-bad has-checked:bg-bad has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-serial"><input type="radio" name="card" value={k} className="sr-only" />{l}</label>)}</div></details></>
              : <p className="border-[1.5px] border-line-strong px-5 py-4">{t("تنتقل إلى صفحة بوابة الدفع لإدخال بيانات البطاقة، ولا تحفظها المنصة.", "You enter your card on the payment gateway's page. The platform never stores it.")}</p>}</>}
          <Card className="mt-6"><PriceLines o={o} vatBps={vatBps} /></Card>
          {!booking && <label className="mt-5 flex cursor-pointer items-start gap-3"><input type="checkbox" name="accept" required className="mt-1" /><span>{t("أوافق على ", "I accept the ")}<a href="/terms" target="_blank" className="font-bold text-brand underline underline-offset-4">{t("شروط الحجز", "booking terms")}</a>{t(" وسياسة الإلغاء.", " and the cancellation policy.")}</span></label>}
          <Submit size="lg" className="mt-5 w-full">{!pays ? t("اطلب تأكيد الغرف", "Ask the hotel to confirm") : test ? <span>{t("تأكيد الدفع التجريبي", "Confirm test payment")}{sep(lang)}{money(o.guest_total, lang)}</span> : <span>{t("الانتقال إلى الدفع", "Go to payment")}{sep(lang)}{money(o.guest_total, lang)}</span>}</Submit>
          <p className="mt-4 text-center text-sm text-muted">{pays ? t("يظهر تأكيد الحجز والإيصال بعد الدفع.", "Your confirmation and receipt appear after payment.") : t("لن تدفع قبل أن يؤكد الفندق توفّر الغرف.", "You pay only after the hotel confirms the rooms.")}</p>
        </ActionForm>
        {cancel && <div className="mt-3 text-center"><Confirm action={cancel} variant="ghost" label={t("إلغاء هذا الحجز", "Cancel this booking")} title={t("هل تريد إلغاء الحجز؟", "Cancel this booking?")} description={t("لم يُدفع شيء بعد. يمكنك العودة إلى العرض أو طلب بديل.", "Nothing has been paid. You can go back to the offer or ask for another.")} confirm={t("نعم، ألغِه", "Yes, cancel it")} /></div>}
      </div>
    );
  return (
    <div ref={top} className="scroll-mt-4">
      {back ? <div className="mb-5 flex items-baseline justify-between gap-4"><h1 className="text-[1.6rem] sm:text-[1.9rem]">{t("تفاصيل العرض", "The offer")}</h1><button type="button" className="font-bold text-brand underline-offset-4 hover:underline" onClick={back}>{t("كل العروض", "All offers")}</button></div> : <><h1 className="text-[1.6rem] leading-snug sm:text-[1.9rem]">{r.first_name ? t(`أهلًا ${r.first_name}، هذا ترشيحنا لك`, `Hello ${r.first_name}, our recommendation`) : t("أهلًا بك، هذا ترشيحنا لك", "Hello, our recommendation")}</h1>
      <p className="mt-1 mb-5 text-muted">{t(`رشّح لك ${r.host} هذه الإقامة بناءً على طلبك.`, `${r.host} recommends this stay for your request.`)}</p></>}
      <article className="border-[1.5px] border-line-strong">
        <Gallery photos={o.photos} name={n(o)!} demo={o.is_demo} />
        <div className="flex items-center justify-between gap-4 bg-brand px-5 py-4 text-white"><div><h2 className="text-[1.35rem] text-white">{n(o)}</h2><p>{[count(o.stars, "star", lang), `${n(o, "hood")}${t("، ", ", ")}${n(o, "city")}`, t(`يبعد ${km(o.distance_km, lang)}`, `${km(o.distance_km, lang)} away`)].join(sep(lang))}</p></div><Seal seed={o.hotel_id} name={n(o)!} className="size-18 text-xl text-white" /></div>
        <p className={cn("px-5 py-3 text-center font-bold", o.confirmed ? "bg-good-tint text-good" : "bg-wait-tint text-wait")}>{o.confirmed ? t("أكّد الفندق توفّر الغرف المطلوبة", "The hotel confirmed your rooms") : t("يؤكد الفندق توفّر الغرف بعد طلبك", "The hotel confirms the rooms after you ask")}</p>
        <StayDates r={r} />
        <dl><Row k={t("الإقامة", "The stay")}>{[count(r.nights, "night", lang), count(o.rooms, "room", lang), count(r.guests_count, "guest", lang)].join(sep(lang))}</Row><Row k={t("نوع الغرف", "Room type")}>{n(o, "room")}</Row><Row k={t("يشمل السعر", "Price includes")}>{includesText(o, lang)}</Row>{o.notes && <Row k={t("ملاحظة الفندق", "Hotel's note")}>{o.notes}</Row>}</dl>
        <div className="border-b border-line bg-refer-soft px-5 py-4"><h3 className="text-base">{t("سياسة الإلغاء", "Cancellation policy")}</h3><p>{free}{o.cancel_policy !== "non_refundable" && `${t("، ", ", ")}${lateText(o, lang, !open)}`}</p></div>
        <PriceLines o={o} vatBps={vatBps} />
      </article>
      <Button size="lg" className="mt-6 w-full" onClick={() => go("pay")}>{o.confirmed ? t("متابعة للدفع", "Continue to payment") : t("متابعة", "Continue")}</Button>
      {alternative && <Alternative action={alternative} host={r.host} />}
      <p className="mt-4 text-center text-sm text-muted">{t("راجع تفاصيل حجزك قبل تأكيد الدفع.", "Review your booking before you confirm payment.")}</p>
    </div>
  );
}
const Alternative = ({ action, host }: { action: Action; host: string }) => {
  const { t } = useT();
  return <Confirm action={action} size="lg" className="mt-3 w-full" label={t("اطلب بديلًا", "Ask for another hotel")} title={t("طلب فندق بديل", "Ask for another hotel")} description={host} confirm={t("إرسال الطلب", "Send")}><p>{t("نخبر الفندق الذي أحالك، ويظهر الترشيح الجديد في هذا الرابط نفسه.", "We tell the hotel that referred you, and the new recommendation appears at this same link.")}</p><textarea name="note" rows={2} maxLength={300} className="field" aria-label={t("ما الذي تفضّله؟", "What would you prefer?")} placeholder={t("ما الذي تفضّله؟ مثل: أقرب إلى العليا", "What would you prefer? For example: closer to Al Olaya")} /></Confirm>;
};
const ORDER: Record<string, (o: any) => number> = { price: (o) => o.guest_total, distance: (o) => Number(o.distance_km), stars: (o) => -o.stars };
/** Several offers: the guest compares them, opens one, and books it. Each `submit` is bound to its own offer. */
export function GuestChoice({ offers, submit, alternative, r, vatBps, test }: { offers: any[]; submit: Record<string, Action>; alternative: Action; r: Req; vatBps: number; test: boolean }) {
  const { t, lang, n } = useT();
  const [id, setId] = useState<string | null>(null), [by, setBy] = useState("price");
  const top = useRef<HTMLDivElement>(null);
  const open = (x: string | null) => { setId(x); requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start" })); };
  const o = offers.find((x) => x.id === id);
  if (o) return <div ref={top} className="scroll-mt-4"><GuestFlow key={o.id} o={o} r={r} vatBps={vatBps} test={test} submit={submit[o.id]} back={() => open(null)} /></div>;
  const list = [...offers].sort((x, y) => ORDER[by](x) - ORDER[by](y)), cheapest = Math.min(...offers.map((x) => x.guest_total));
  return (
    <div ref={top} className="scroll-mt-4">
      <h1 className="text-[1.6rem] leading-snug sm:text-[1.9rem]">{r.first_name ? t(`أهلًا ${r.first_name}، اختر إقامتك`, `Hello ${r.first_name}, choose your stay`) : t("أهلًا بك، اختر إقامتك", "Hello, choose your stay")}</h1>
      <p className="mt-1 mb-5 text-muted">{t(`رشّح لك ${r.host} ${offers.length === 2 ? "عرضين" : count(offers.length, "offer", "ar")}. قارن بينها واختر ما يناسبك.`, `${r.host} has ${count(offers.length, "offer", "en")} for you. Compare them and choose one.`)}</p>
      <div className="mb-5 border-[1.5px] border-line-strong [&>dl]:border-0"><StayDates r={r} /><p className="border-t border-line px-5 py-2.5 text-center font-bold">{[count(r.nights, "night", lang), count(r.rooms, "room", lang), count(r.guests_count, "guest", lang)].join(sep(lang))}</p></div>
      <div role="group" aria-label={t("ترتيب العروض", "Sort the offers")} className="mb-5 grid grid-cols-3 border-[1.5px] border-line-strong">{([["price", t("الأقل سعرًا", "Lowest price")], ["distance", t("الأقرب", "Nearest")], ["stars", t("الأعلى تصنيفًا", "Top rated")]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={k === by} onClick={() => setBy(k)} className={cn("min-h-11.5 border-line px-1 text-sm font-bold text-brand -outline-offset-4 not-first:border-s hover:bg-brand-tint sm:text-base", k === by && "bg-brand! text-white")}>{l}</button>)}</div>
      <ul className="space-y-5">{list.map((x) => (
        <li key={x.id}><article className="border-[1.5px] border-line-strong">
          <Gallery photos={x.photos} name={n(x)!} demo={x.is_demo} />
          <div className="flex items-start justify-between gap-4 px-5 pt-4"><div><h2 className="text-[1.25rem]">{n(x)}</h2><p className="text-muted">{[count(x.stars, "star", lang), n(x, "hood"), t(`يبعد ${km(x.distance_km, lang)}`, `${km(x.distance_km, lang)} away`)].join(sep(lang))}</p></div>{x.guest_total === cheapest && <span className="shrink-0 bg-office px-3 py-1 text-sm font-bold">{t("الأقل سعرًا", "Lowest price")}</span>}</div>
          <div className="px-5 pt-2 pb-4"><p>{[n(x, "room"), includesText(x, lang)].join(sep(lang))}</p><p className={cn("text-sm", freeUntil(x, r.check_in, lang)?.past === false ? "text-good" : "text-muted")}>{freeUntilText(x, r.check_in, lang)}</p><p className={cn("text-sm font-bold", x.confirmed ? "text-good" : "text-wait")}>{x.confirmed ? t("أكّد الفندق توفّر الغرف", "The hotel confirmed the rooms") : t("يؤكد الفندق توفّر الغرف بعد طلبك", "The hotel confirms the rooms after you ask")}</p></div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4"><p><b className="block text-[1.5rem] leading-tight text-brand">{money(x.guest_total, lang)}</b><span className="text-sm text-muted">{x.discount_amount > 0 ? <span className="font-bold text-good">{t(`بعد خصم ${money(x.discount_amount, lang)}`, `After ${money(x.discount_amount, lang)} off`)}</span> : t("شامل الضرائب والرسوم", "Taxes and fees included")}</span></p><Button onClick={() => open(x.id)}>{t("اختيار العرض", "Choose this offer")}</Button></div>
        </article></li>))}</ul>
      <div className="mt-6"><HotelMap title={t("مواقع الفنادق", "Where the hotels are")} filters={false} height={300} spots={offers.map((x) => ({ id: x.id, lat: x.lat, lng: x.lng, name: n(x)!, hood: n(x, "hood")!, stars: x.stars, km: Number(x.distance_km), photo: x.photos[0], price: x.guest_total, whole: true }))} /></div>
      <Alternative action={alternative} host={r.host} />
    </div>
  );
}

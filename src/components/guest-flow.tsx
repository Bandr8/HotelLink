"use client";
import { useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Clock } from "./icons";
import { Seal } from "./marks";
import { ActionForm, Check2, Field, Submit, useT, type Action } from "./client";
import { Button, Card, Facts, Note, Stars, cn } from "./ui";
import { count, money, num, until, sep } from "@/core/format";
import { AMENITIES, BREAKFAST } from "@/core/labels";
import { policyText } from "@/core/policy";

export function Gallery({ photos, name, demo }: { photos: string[]; name: string; demo?: boolean }) {
  const { t, lang } = useT();
  const [i, setI] = useState(0);
  if (!photos.length) return <div className="grid h-40 place-items-center bg-brand-tint px-4 text-center text-sm text-muted">{t("لم يضف الفندق صورًا بعد", "The hotel has not added photos yet")}</div>;
  const go = (d: number) => setI((i + d + photos.length) % photos.length);
  return (
    <div className="relative">
      <img src={photos[i]} alt={`${name} ${i + 1}/${photos.length}`} className="aspect-[3/2] w-full object-cover" />
      {demo && <span className="absolute start-0 top-0 bg-brand px-2.5 py-0.5 text-xs font-medium text-white">{t("رسم توضيحي", "Illustration")}</span>}
      {photos.length > 1 && <div className="absolute end-0 bottom-0 flex items-stretch bg-brand text-white">
        <span className="num grid place-items-center px-3 text-sm font-semibold" dir="ltr">{i + 1}/{photos.length}</span>
        {[-1, 1].map((d) => <button key={d} type="button" onClick={() => go(d)} aria-label={d < 0 ? t("السابقة", "Previous photo") : t("التالية", "Next photo")} className="grid size-11 place-items-center border-s-[1.5px] border-white/35 -outline-offset-4 hover:bg-brand-deep">{(d < 0) === (lang === "ar") ? <ChevronRight /> : <ChevronLeft />}</button>)}
      </div>}
    </div>
  );
}
export function PriceLines({ o, vatBps }: { o: any; vatBps: number }) {
  const { t, lang } = useT();
  const vat = o.total - Math.round((o.total * 10000) / (10000 + vatBps));
  return (
    <dl className="text-sm [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:border-b [&>div]:border-line [&>div]:py-1.5">
      <div><dt>{count(o.rooms, "room", lang)} × {count(o.nights, "night", lang)} × {money(o.price_per_night, lang)}</dt><dd className="num font-medium">{money(o.total, lang)}</dd></div>
      <div className="text-muted"><dt>{t(`منها ضريبة القيمة المضافة ${num(vatBps / 100, lang)}%`, `Including ${num(vatBps / 100, lang)}% VAT`)}</dt><dd className="num">{money(vat, lang)}</dd></div>
      <div className="items-baseline border-b-0! pt-2.5!"><dt className="text-base font-semibold text-brand">{t("الإجمالي", "Total")}</dt><dd className="font-display text-2xl leading-tight font-bold">{money(o.total, lang)}</dd></div>
    </dl>
  );
}

export function GuestFlow({ offers, vatBps, select, test }: { offers: any[]; vatBps: number; select: Record<string, Action>; test: boolean }) {
  const { t, lang, n } = useT();
  const [id, setId] = useState<string | null>(offers.length === 1 ? offers[0].id : null);
  const [step, setStep] = useState<"choose" | "details">("choose");
  const top = useRef<HTMLDivElement>(null);
  const o = offers.find((x) => x.id === id);
  const go = (s: "choose" | "details") => { setStep(s); top.current?.scrollIntoView({ block: "start" }); };
  if (step === "details" && o)
    return (
      <div ref={top} className="scroll-mt-4 space-y-4">
        <Button variant="ghost" size="sm" className="px-0" onClick={() => go("choose")}>{t("رجوع إلى العروض", "Back to offers")}</Button>
        <Card>
          <div className="flex items-center gap-3 border-b-[1.5px] border-line-strong px-4 py-3 sm:px-5"><Seal seed={o.hotel_id ?? o.id} name={n(o)} /><div><h2 className="text-xl">{n(o)}</h2><p className="text-sm text-muted">{n(o, "room")}</p></div></div>
          <div className="px-4 pt-2 pb-4 sm:px-5"><PriceLines o={o} vatBps={vatBps} /><p className="mt-2 border-t-[1.5px] border-line-strong pt-3 text-sm">{policyText(o, lang)}</p></div>
        </Card>
        <div>
          <h2 className="mt-7 mb-3 text-xl">{t("بيانات الضيف", "Guest details")}</h2>
          <ActionForm action={select[o.id]}><div className="sheet">
            <Field label={t("الاسم كما في الهوية", "Full name as on your ID")} name="name" required minLength={3} autoComplete="name" />
            <Field label={t("رقم الجوال", "Mobile number")} name="phone" type="tel" dir="ltr" required autoComplete="tel" placeholder="05xxxxxxxx" />
            <Field label={t("البريد الإلكتروني", "Email")} name="email" type="email" dir="ltr" autoComplete="email" hint={t("اختياري، لإرسال التأكيد", "Optional, for your confirmation")} />
            <Field label={t("طلبات خاصة", "Special requests")} name="note" hint={t("ينظر فيها الفندق ولا تُعد مضمونة", "The hotel will consider these; they are not guaranteed")}><textarea id="f-note" name="note" rows={2} maxLength={300} className="field" /></Field></div>
            <div className="my-3 space-y-3"><Check2 name="accept" required label={<>{t("أوافق على ", "I accept the ")}<a href="/terms" target="_blank" className="text-brand underline underline-offset-4">{t("شروط الحجز", "booking terms")}</a>{t(" وسياسة الإلغاء أعلاه", " and the cancellation policy above")}</>} />
            {test && <Note tone="wait">{t("هذه نسخة عرض: الدفع محاكاة ولن يُخصم أي مبلغ.", "This is a demo: payment is simulated and nothing is charged.")}</Note>}</div>
            <Submit size="lg" className="w-full">{o.confirmed ? t(`متابعة لدفع ${money(o.total, lang)}`, `Continue to pay ${money(o.total, lang)}`) : t("اطلب تأكيد التوفر", "Ask the hotel to confirm")}</Submit>
            {!o.confirmed && <p className="mt-3 text-center text-sm text-muted">{t("لن تدفع قبل أن يؤكد الفندق توفر الغرف.", "You pay only after the hotel confirms the rooms.")}</p>}
          </ActionForm>
        </div>
      </div>
    );
  return (
    <div ref={top} className="scroll-mt-4 space-y-4 pb-24">
      {offers.length > 1 && (
        <details className="border-[1.5px] border-line-strong bg-surface">
          <summary className="px-4 py-3 font-semibold text-brand underline decoration-line-strong/40 underline-offset-[5px]">{t("قارن العروض جنبًا إلى جنب", "Compare offers side by side")}</summary>
          <div className="overflow-x-auto border-t-[1.5px] border-line-strong"><table className="tbl">
            <thead><tr><th />{offers.map((x) => <th key={x.id} className="font-semibold! text-ink!">{n(x)}</th>)}</tr></thead>
            <tbody>
              {([[t("الإجمالي", "Total"), (x: any) => <b>{money(x.total, lang)}</b>], [t("التصنيف", "Rating"), (x: any) => <Stars n={x.stars} lang={lang} />], [t("المسافة", "Distance"), (x: any) => t(`${num(x.distance_km, lang, 1)} كم`, `${num(x.distance_km, lang, 1)} km`)], [t("الإفطار", "Breakfast"), (x: any) => BREAKFAST[x.breakfast][lang]], [t("الإلغاء", "Cancellation"), (x: any) => policyText(x, lang)], [t("التوفر", "Availability"), (x: any) => (x.confirmed ? t("مؤكد", "Confirmed") : t("بانتظار تأكيد الفندق", "Awaiting hotel"))]] as const).map(([l, f]) => <tr key={l}><td className="text-muted">{l}</td>{offers.map((x) => <td key={x.id} className="min-w-36">{f(x)}</td>)}</tr>)}
            </tbody></table></div>
        </details>
      )}
      <fieldset className="space-y-4"><legend className="sr-only">{t("اختر عرضًا", "Choose an offer")}</legend>
        {offers.map((x) => (
          <label key={x.id} className={cn("relative block cursor-pointer border-[1.5px] border-line-strong bg-surface has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-serial", id === x.id && "ring-[3.5px] ring-brand")}>
            <Gallery photos={x.photos} name={n(x)} demo={x.is_demo} />
            <div className={cn("flex items-center gap-3 border-y-[1.5px] border-line-strong px-4 py-3", id === x.id && "bg-brand text-white")}>
              <input type="radio" name="offer" checked={id === x.id} onChange={() => setId(x.id)} className="on-ink size-6" />
              <div className="min-w-0 flex-1"><h2 className={cn("text-xl", id === x.id && "text-white")}>{n(x)}</h2>
                <p className="flex flex-wrap items-center gap-x-3 text-sm"><span className="inline-flex items-center gap-1 whitespace-nowrap">{t(`${num(x.stars, lang)} نجوم`, `${num(x.stars, lang)} star`)}</span><a className="underline underline-offset-4" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${x.lat},${x.lng}`}>{n(x, "hood")}{sep(lang)}{n(x, "city")}</a></p></div>
              <Seal seed={x.hotel_id ?? x.id} name={n(x)} className={cn("size-14", id === x.id && "text-white")} />
            </div>
            <p className={cn("flex items-start gap-2 border-b border-line px-4 py-2.5 text-sm font-semibold sm:px-5", x.confirmed ? "bg-good-tint text-good" : "bg-wait-tint text-wait")}>{x.confirmed ? <Check className="mt-0.5 size-4.5" /> : <Clock className="mt-0.5 size-4.5" />}{x.confirmed ? t("أكد الفندق توفر الغرف وحجزها لك", "The hotel confirmed and is holding these rooms") : t("التوفر غير مؤكد، وسيرد الفندق بعد اختيارك", "Not confirmed yet; the hotel replies after you choose")}</p>
            <Facts className="grid-cols-2 [&>div:nth-child(odd)]:border-e" items={[[t("نوع الغرفة", "Room type"), n(x, "room")], [t("السعة", "Sleeps"), count(x.capacity, "guest", lang)], [t("الإفطار", "Breakfast"), BREAKFAST[x.breakfast][lang]], [t("العرض سارٍ لمدة", "Offer valid for"), until(x.expires_at, lang)]]} />
            <div className="border-b border-line px-4 py-2.5 text-sm sm:px-5"><p className="text-xs font-medium text-brand">{t("سياسة الإلغاء", "Cancellation policy")}</p>{policyText(x, lang)}</div>
            {(x.includes.length > 0 || x.notes) && <div className="border-b border-line px-4 py-2.5 text-sm sm:px-5"><p className="text-xs font-medium text-brand">{t("يشمل السعر", "The price includes")}</p>{x.includes.map((k: string) => AMENITIES[k]?.[lang]).join(sep(lang))}{x.notes && <p className="text-muted">{x.notes}</p>}</div>}
            <div className="px-4 pt-1.5 pb-4 sm:px-5"><PriceLines o={x} vatBps={vatBps} /></div>
          </label>
        ))}
      </fieldset>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t-[1.5px] border-line-strong bg-surface p-3"><div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-1">
        <div className="min-w-0 text-sm">{o ? <><p className="truncate font-medium">{n(o)}</p><p className="font-semibold">{money(o.total, lang)}</p></> : <p className="text-muted">{t("اختر العرض المناسب لك", "Choose the offer that suits you")}</p>}</div>
        <Button size="lg" disabled={!o} onClick={() => go("details")}>{t("متابعة", "Continue")}</Button></div></div>
    </div>
  );
}

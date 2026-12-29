"use client";
import Link from "next/link";
import { useState } from "react";
import { ActionForm, Chips, Field, Select, Stepper, Submit, useT, type Action } from "./client";
import { Badge, Card, CardHead, Note, cn } from "./ui";
import { guestDiscount, splitBooking, type Terms } from "@/core/commission";
import { count, day, forNights, money, rate, sep } from "@/core/format";
import { AMENITIES, BREAKFAST } from "@/core/labels";
import { freeUntil, freeUntilText } from "@/core/policy";

type Room = { id: string; name_ar: string; name_en: string; capacity: number; free: number; base_price: number };
type Stay = { id: string; hotel: string; check_in: string; check_out: string; rooms: number; nights: number; guests: number; budget: number };
export function OfferForm({ action, rooms, r, terms, vatBps, hours, amenities, offer }: { action: Action; rooms: Room[]; r: Stay; terms: Terms; vatBps: number; hours: number; amenities: string[]; offer?: any }) {
  const { t, lang, n } = useT();
  const fits = (x: Room) => x.free >= r.rooms && x.capacity * r.rooms >= r.guests;
  const first = rooms.find((x) => x.id === offer?.room_type_id) ?? rooms.find(fits) ?? rooms[0];
  const [room, setRoom] = useState(first?.id), [price, setPrice] = useState<number | "">((offer?.price_per_night ?? first?.base_price ?? 0) / 100), [mode, setMode] = useState(offer?.mode ?? "held");
  const [policy, setPolicy] = useState(offer?.cancel_policy ?? "free_until"), [free, setFree] = useState<number>(offer?.free_cancel_hours ?? 24), [late, setLate] = useState(offer?.late_cancel_penalty ?? "first_night");
  const now = rooms.find((x) => x.id === room), each = Math.round((+price || 0) * 100), total = each * r.rooms * r.nights;
  const list = now?.base_price ?? 0, off = guestDiscount(terms, each, list, r.rooms, r.nights);
  let split: ReturnType<typeof splitBooking> | null = null;
  try { split = total > 0 ? splitBooking(terms, total, r.rooms, r.nights, vatBps, off) : null; } catch { split = null; }
  const line = "flex items-baseline justify-between gap-4 px-5 sm:px-6";
  return (
    <ActionForm action={action} className="grid items-start gap-5.5 lg:grid-cols-[1fr_22rem] xl:grid-cols-[1fr_25.4rem]">
      <div className="min-w-0 space-y-5.5">
        <Card><CardHead title={r.hotel}><span className="font-bold text-muted">{t("ميزانية الإقامة", "Budget for the stay")} {money(r.budget, lang)}</span></CardHead>
          <dl className="facts sm:grid-cols-[1fr_1fr_1.5fr]">{[[t("الوصول", "Arrival"), day(r.check_in, lang)], [t("المغادرة", "Departure"), day(r.check_out, lang)], [t("الإقامة", "The stay"), [count(r.rooms, "room", lang), count(r.nights, "night", lang), count(r.guests, "guest", lang)].join(sep(lang))]].map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="font-bold">{v}</dd></div>)}</dl></Card>
        <Card><CardHead title={t("تفاصيل العرض", "The offer")}><span className="text-sm text-muted">{t("الأسعار شاملة الضرائب والرسوم", "Prices include taxes and fees")}</span></CardHead>
          <div className="sheet flush thin sm:grid-cols-2">
            <Field label={t("نوع الغرفة", "Room type")} name="room_type_id" hint={now && `${t(`تتسع الغرفة لـ ${now.capacity}`, `Sleeps ${now.capacity} each`)}${sep(lang)}${t(`${now.free} غير ملتزم بها`, `${now.free} uncommitted`)}${fits(now) ? "" : t("، ولا تكفي الطلب", ", not enough for this request")}`}><Select name="room_type_id" value={room} onChange={(e) => { setRoom(e.target.value); setPrice(rooms.find((x) => x.id === e.target.value)!.base_price / 100); }} options={rooms.map((x) => [x.id, n(x)!])} /></Field>
            <Stepper label={t("سعر الغرفة في الليلة (ر.س)", "Price per room per night (SAR)")} name="price_per_night" min={1} max={100000} step={10} value={price} onChange={setPrice} input={{ step: "any", inputMode: "decimal" }} />
            <Field label={t("الإفطار", "Breakfast")} name="breakfast"><Select name="breakfast" defaultValue={offer?.breakfast ?? "included"} options={Object.entries(BREAKFAST).map(([k, x]) => [k, x[lang]])} /></Field>
            <Field label={t("مدة صلاحية العرض", "Offer valid for")} name="valid_hours"><Select name="valid_hours" defaultValue={hours} options={[...new Set([1, 2, 6, 12, 24, 48, hours])].sort((a, b) => a - b).map((h) => [h, count(h, "hour", lang)])} /></Field>
          </div>
          <div className="border-t border-line px-5 py-4 sm:px-6"><p className="mb-2.5 text-sm text-brand">{t("يشمل السعر", "Price includes")}</p><Chips name="includes" defaultValue={offer?.includes ?? amenities.filter((x) => ["wifi", "parking"].includes(x))} options={amenities.map((k) => [k, AMENITIES[k][lang]])} /></div>
          <div className="border-t border-line"><div className="sheet flush thin sm:grid-cols-3">
            <Field label={t("سياسة الإلغاء", "Cancellation")} name="cancel_policy" className={cn(policy !== "free_until" && "sm:col-span-3")}><Select name="cancel_policy" value={policy} onChange={(e) => setPolicy(e.target.value)} options={[["free_until", t("إلغاء مجاني قبل الوصول", "Free before arrival")], ["non_refundable", t("غير قابل للاسترداد", "Non-refundable")]]} /></Field>
            {policy === "free_until" && <><Field label={t("مجاني حتى", "Free until")} name="free_cancel_hours"><Select name="free_cancel_hours" value={free} onChange={(e) => setFree(+e.target.value)} options={[[6, 6], [24, 24], [48, 48], [72, 72], [168, 168]].map(([v]) => [v, `${v < 48 ? count(v, "hour", lang) : count(v / 24, "day", lang)} ${t("قبل الوصول", "before")}`])} /></Field>
              <Field label={t("بعد ذلك يُخصم", "Then charge")} name="late_cancel_penalty"><Select name="late_cancel_penalty" value={late} onChange={(e) => setLate(e.target.value)} options={[["first_night", t("الليلة الأولى", "First night")], ["full", t("كامل المبلغ", "Full amount")]]} /></Field></>}
          </div><p className="border-t border-line px-5 py-3 font-bold sm:px-6">{freeUntil({ cancel_policy: policy, free_cancel_hours: free, late_cancel_penalty: late }, r.check_in, lang)?.past ? t("الوصول قريب، فلا يبقى وقت للإلغاء المجاني بهذا الخيار.", "Arrival is too close for free cancellation with this choice.") : freeUntilText({ cancel_policy: policy, free_cancel_hours: free, late_cancel_penalty: late }, r.check_in, lang)}</p></div>
          <details className="border-t border-line"><summary className="fold min-h-14 items-center! px-5 py-3 sm:px-6"><span className="font-bold text-brand">{t("توفّر الغرف وملاحظة للضيف", "Availability and a note to the guest")}</span><span className="text-sm text-muted">{t("اختياري", "Optional")}</span></summary>
            <fieldset className="border-t border-line px-5 py-4 sm:px-6"><legend className="sr-only">{t("توفّر الغرف", "Room availability")}</legend><div className="grid gap-3 sm:grid-cols-2">{([["held", t("مؤكد ومحجوز", "Confirmed and held"), t("تحجز الغرف حتى انتهاء العرض، ويدفع الضيف فورًا.", "You hold the rooms until the offer expires, and the guest can pay at once.")], ["on_request", t("أؤكده لاحقًا", "I confirm later"), t("لا يدفع الضيف حتى تؤكد الغرف.", "The guest cannot pay until you confirm the rooms.")]] as const).map(([k, l, h]) => <label key={k} className={cn("cursor-pointer border-[1.5px] border-line-strong p-4", mode === k && "bg-brand-tint")}><span className="flex items-center gap-2.5 font-bold"><input type="radio" name="availability" value={k} checked={mode === k} onChange={() => setMode(k)} />{l}</span><span className="mt-1 block text-sm">{h}</span></label>)}</div></fieldset>
            <div className="border-t border-line [&>.cell]:border-0"><Field label={t("ملاحظة للضيف", "Note to the guest")} name="notes" maxLength={300} defaultValue={offer?.notes} hint={t("لا تكتب وسائل تواصل مباشرة.", "Do not include direct contact details.")} /></div></details>
          {mode === "held" && <input type="hidden" name="confirmed" value="on" />}
          <p className="border-t border-line bg-brand-tint px-5 py-4 text-sm font-bold text-brand sm:px-6">{mode === "held" ? t(`بإرسال العرض تؤكد أنك راجعت نظام الفندق وأن ${count(r.rooms, "room", "ar")} محجوزة ${forNights(r.nights, "ar")}. يتأكد الحجز بعد دفع الضيف.`, `By sending this you confirm that you checked your system and hold ${count(r.rooms, "room", "en")} ${forNights(r.nights, "en")}. The booking is confirmed once the guest pays.`) : t("سيظهر للفندق المحيل أن التوفّر غير مؤكد بعد.", "The referring hotel sees that the rooms are not confirmed yet.")}</p>
        </Card>
        {!rooms.some(fits) && <Note tone="bad">{t("لا يوجد نوع غرف يكفي هذا الطلب. يمكنك الاعتذار ليبحث الفندق عن غيرك.", "No room type can cover this request. You can decline so the hotel looks elsewhere.")}</Note>}
      </div>
      <Card className="lg:sticky lg:top-6"><CardHead title={t("ملخص العرض", "Summary")}><Badge className="bg-brand-tint text-brand">{t("لفندقك فقط", "Only you see this")}</Badge></CardHead>
        {split ? <dl aria-live="polite"><div className="px-5 pt-5 text-sm text-muted sm:px-6">{count(r.rooms, "room", lang)} × {count(r.nights, "night", lang)} × {money(each, lang)}</div>
          <div className={cn(line, "pt-1 pb-4 font-bold text-brand")}><dt>{t("إجمالي العرض", "Offer total")}</dt><dd className="text-[1.3rem]">{money(total, lang)}</dd></div>
          {off > 0 ? <div className="border-t border-line bg-good-tint/60 py-3.5"><div className={line}><dt>{t("خصم الضيف", "Guest discount")} ({rate(terms.discount_kind, terms.discount_value, lang)})</dt><dd className="font-bold text-good">{money(-off, lang)}</dd></div><div className={cn(line, "font-bold")}><dt>{t("يدفع الضيف", "The guest pays")}</dt><dd>{money(total - off, lang)}</dd></div></div>
            : terms.discount_value > 0 && <p className="border-t border-line bg-wait-tint px-5 py-3 text-sm sm:px-6">{t(`سعرك أعلى من السعر المسجل لهذه الغرفة (${money(list, lang)})، فلا يُعرض للضيف خصم على سعر مرفوع.`, `Your price is above this room's registered price (${money(list, lang)}), so no discount is shown on a raised price.`)}</p>}
          <div className={cn(line, "border-t border-line pt-4 pb-2")}><dt>{t("عمولة الإحالة", "Referral commission")} ({rate(terms.commission_kind, terms.commission_value, lang)})</dt><dd className="font-bold">{money(split.commission, lang)}</dd></div>
          <div className={cn(line, "pb-4")}><dt>{t("رسوم المنصة", "Platform fee")} ({rate(terms.fee_kind, terms.fee_value, lang)})</dt><dd className="font-bold">{money(split.fee, lang)}</dd></div>
          <div className={cn(line, "items-center bg-host py-4 font-bold text-brand")}><dt className="text-[1.1rem]">{t("صافي الفندق", "Your hotel keeps")}</dt><dd className="text-[1.6rem]">{money(split.net, lang)}</dd></div></dl>
          : <p className="px-5 py-6 text-bad sm:px-6">{t("أدخل سعرًا يتجاوز العمولة والرسوم المتفق عليها.", "Enter a price that exceeds the agreed commission and fee.")}</p>}
        <p className="border-b border-line px-5 py-4 text-center text-sm text-muted">{terms.eligible_on === "completion" ? t("تُحتسب العمولات بعد اكتمال الإقامة.", "Commissions are due after the stay.") : t("تُحتسب العمولات بعد الدفع.", "Commissions are due after payment.")}</p>
        <div className="space-y-3 px-5 py-5 sm:px-6"><Submit size="lg" className="w-full px-3">{offer ? t("حفظ التعديل", "Save changes") : mode === "held" ? t("تأكيد التوفّر وإرسال العرض", "Confirm rooms and send") : t("إرسال العرض", "Send offer")}</Submit><Link href={`/app/inbox/${r.id}`} className="flex min-h-11 items-center justify-center font-bold text-brand underline-offset-4 hover:underline">{t("العودة إلى الطلب", "Back to the request")}</Link></div>
      </Card>
    </ActionForm>
  );
}

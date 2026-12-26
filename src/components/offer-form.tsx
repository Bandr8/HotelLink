"use client";
import { useState } from "react";
import { ActionForm, Check2, Chips, Field, Select, Submit, useT, type Action } from "./client";
import { Note, cn } from "./ui";
import { count, money, sep } from "@/core/format";
import { AMENITIES, BREAKFAST } from "@/core/labels";
import { splitBooking, type Terms } from "@/core/commission";

export function OfferForm({ action, rooms, r, terms, vatBps, hours, amenities, offer }: { action: Action; rooms: { id: string; name_ar: string; name_en: string; capacity: number; free: number; base_price: number }[]; r: { rooms: number; nights: number; guests: number; budgetPerRoom: number }; terms: Terms; vatBps: number; hours: number; amenities: string[]; offer?: any }) {
  const { t, lang, n } = useT();
  const fits = (x: (typeof rooms)[number]) => x.free >= r.rooms && x.capacity * r.rooms >= r.guests;
  const first = rooms.find((x) => x.id === offer?.room_type_id) ?? rooms.find(fits) ?? rooms[0];
  const [room, setRoom] = useState(first?.id), [price, setPrice] = useState<number>((offer?.price_per_night ?? first?.base_price ?? 0) / 100), [mode, setMode] = useState(offer?.mode ?? "held"), [policy, setPolicy] = useState(offer?.cancel_policy ?? "free_until");
  const total = Math.round(price * 100) * r.rooms * r.nights;
  let split: ReturnType<typeof splitBooking> | null = null;
  try { split = total > 0 ? splitBooking(terms, total, r.rooms, r.nights, vatBps) : null; } catch { split = null; }
  return (
    <ActionForm action={action} className="pb-5">
      <div className="sheet flush grid-cols-2 sm:grid-cols-4">
        <Field className="col-span-2" label={t("نوع الغرفة", "Room type")} name="room_type_id"><Select name="room_type_id" value={room} onChange={(e) => { setRoom(e.target.value); setPrice(rooms.find((x) => x.id === e.target.value)!.base_price / 100); }} options={rooms.map((x) => [x.id, `${n(x)}${sep(lang)}${t(`${x.free} غير ملتزم بها`, `${x.free} uncommitted`)}${fits(x) ? "" : t(" (لا يكفي)", " (not enough)")}`])} /></Field>
        <Field className="col-span-2" label={t("سعر الغرفة لليلة، شاملًا الضريبة", "Price per room per night, VAT included")} name="price_per_night" type="number" min={1} step="any" required value={price || ""} onChange={(e) => setPrice(+e.target.value)} hint={t(`ميزانية الضيف ${money(r.budgetPerRoom, lang)} للغرفة`, `Guest's budget is ${money(r.budgetPerRoom, lang)} per room`)} />
        <Field className="col-span-2" label={t("الإفطار", "Breakfast")} name="breakfast"><Select name="breakfast" defaultValue={offer?.breakfast ?? "included"} options={Object.entries(BREAKFAST).map(([k, x]) => [k, x[lang]])} /></Field>
        <Field className="col-span-2" label={t("مدة صلاحية العرض", "Offer valid for")} name="valid_hours"><Select name="valid_hours" defaultValue={hours} options={[...new Set([1, 2, 6, 12, 24, 48, hours])].sort((a, b) => a - b).map((h) => [h, count(h, "hour", lang)])} /></Field>
        <Field className="col-span-2" label={t("سياسة الإلغاء", "Cancellation policy")} name="cancel_policy"><Select name="cancel_policy" value={policy} onChange={(e) => setPolicy(e.target.value)} options={[["free_until", t("إلغاء مجاني حتى موعد محدد", "Free until a set time")], ["non_refundable", t("غير قابل للاسترداد", "Non-refundable")]]} /></Field>
        {policy === "free_until" && <><Field label={t("مجاني قبل الوصول بـ", "Free until")} name="free_cancel_hours"><Select name="free_cancel_hours" defaultValue={offer?.free_cancel_hours ?? 24} options={[[6, count(6, "hour", lang)], [24, count(24, "hour", lang)], [48, count(2, "day", lang)], [72, count(3, "day", lang)], [168, count(7, "day", lang)]]} /></Field><Field label={t("بعد ذلك يُخصم", "Then charge")} name="late_cancel_penalty"><Select name="late_cancel_penalty" defaultValue={offer?.late_cancel_penalty ?? "first_night"} options={[["first_night", t("الليلة الأولى", "First night")], ["full", t("كامل المبلغ", "Full amount")]]} /></Field></>}
      </div>
      <div className="space-y-5 px-5 pt-6"><div><p className="mb-2 font-medium text-brand">{t("الخدمات المشمولة", "Included services")}</p><Chips name="includes" defaultValue={offer?.includes ?? amenities.filter((x) => ["wifi", "parking"].includes(x))} options={amenities.map((k) => [k, AMENITIES[k][lang]])} /></div>
      <Field label={t("ملاحظة للضيف", "Note to the guest")} name="notes" maxLength={300} defaultValue={offer?.notes} hint={t("لا تكتب وسائل تواصل مباشرة.", "Do not include direct contact details.")} />
      <fieldset><legend className="mb-2 font-medium text-brand">{t("توفر الغرف", "Room availability")}</legend>
        <div className="sheet sm:grid-cols-2">{([["held", t("مؤكد ومحجوز", "Confirmed and held"), t("تحجز الغرف حتى انتهاء العرض، ويدفع الضيف فورًا.", "You hold the rooms until the offer expires, and the guest can pay at once.")], ["on_request", t("بحاجة إلى تأكيد لاحق", "To be confirmed later"), t("يظهر للضيف أن التوفر غير مؤكد، ولا يدفع حتى تؤكد.", "The guest sees it as unconfirmed and cannot pay until you confirm.")]] as const).map(([k, l, h]) => <label key={k} className={cn("cursor-pointer border-[1.5px] border-line-strong p-4", mode === k && "bg-host")}><span className="flex items-center gap-2 font-semibold"><input type="radio" name="availability" value={k} checked={mode === k} onChange={() => setMode(k)} />{l}</span><span className="mt-1 block text-sm">{h}</span></label>)}</div>
        {mode === "held" && <Check2 name="confirmed" required label={t(`راجعت نظام الفندق، و${count(r.rooms, "room", lang)} محجوزة لهذا الضيف حتى انتهاء العرض`, `I checked our system, and ${count(r.rooms, "room", lang)} are held for this guest until the offer expires`)} />}
      </fieldset>
      <div className="border-[1.5px] border-line-strong px-4 py-2 text-sm">
        {split ? <dl className="[&>div]:py-1.5">
          <div className="flex justify-between"><dt>{t("يدفع الضيف", "The guest pays")} <span className="text-muted">({count(r.rooms, "room", lang)} × {count(r.nights, "night", lang)})</span></dt><dd className="font-semibold">{money(total, lang)}</dd></div>
          <div className="flex justify-between border-t border-line"><dt>{t("عمولة الفندق المُحيل", "Referring hotel's commission")}</dt><dd>{money(split.commission, lang)}</dd></div>
          <div className="flex justify-between border-t border-line"><dt>{t("رسوم المنصة", "Platform fee")}</dt><dd>{money(split.fee, lang)}</dd></div>
          <div className="flex items-baseline justify-between border-t-[1.5px] border-line-strong font-semibold"><dt>{t("صافي فندقكم", "Your hotel keeps")}</dt><dd className="font-display text-2xl font-bold">{money(split.net, lang)}</dd></div>
        </dl> : <p className="text-bad">{t("أدخل سعرًا يتجاوز العمولة والرسوم المتفق عليها.", "Enter a price that exceeds the agreed commission and fee.")}</p>}
      </div>
      {!rooms.some(fits) && <Note tone="bad">{t("لا يوجد نوع غرف يكفي هذا الطلب. يمكنك الاعتذار ليبحث الفندق عن غيرك.", "No room type can cover this request. You can decline so the hotel looks elsewhere.")}</Note>}
      <Submit size="lg" className="w-full sm:w-auto">{offer ? t("حفظ التعديل", "Save changes") : t("إرسال العرض", "Send offer")}</Submit></div>
    </ActionForm>
  );
}

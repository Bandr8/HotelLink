import Link from "next/link";
import { incomingDecline, offerSave, offerWithdraw } from "@/app/actions";
import { Confirm } from "@/components/client";
import { OfferForm } from "@/components/offer-form";
import { Card, CardHead, Facts, KeyTag, LinkButton, Note, PageHead, Stars, Status } from "@/components/ui";
import { count, day, money, num, until, sep } from "@/core/format";
import { AMENITIES, ROOM_KINDS } from "@/core/labels";
import { AppError, getSettings } from "@/server/core";
import { findAgreement, freeRooms, termsOf } from "@/server/offers";
import { getIncoming, markViewed } from "@/server/referrals";
import { hotelPage, or404, str, type SP } from "@/server/web";
export default async function Incoming({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { a, d, t, lang, n } = await hotelPage("offer.manage");
  const { id } = await params, sp = await searchParams;
  const r = await or404(getIncoming(d, a.hotelId, id));
  await markViewed(d, id, a.hotelId);
  const [offers, types, s, me] = await Promise.all([
    d.query("select o.*, rt.name_ar room_ar, rt.name_en room_en, ac.mode from hotel_offers o join room_types rt on rt.id=o.room_type_id join availability_confirmations ac on ac.id=o.availability_id where o.referral_id=$1 and o.hotel_id=$2 order by o.created_at desc", [id, a.hotelId]),
    d.query("select * from room_types where hotel_id=$1 and is_active order by base_price", [a.hotelId]), getSettings(d), d.one("select h.amenities, p.default_offer_hours from hotels h join hotel_preferences p on p.hotel_id=h.id where h.id=$1", [a.hotelId])]);
  const open = ["searching", "offers_received", "sent_to_guest"].includes(r.referral_status) && !["closed", "declined"].includes(r.status);
  const edit = offers.find((o) => o.id === str(sp.edit) && o.status === "active");
  const late = new Date(r.offers_deadline) < new Date();
  const show = open && (edit || ((!offers.some((o) => ["active", "accepted"].includes(o.status)) || str(sp.add)) && !late));
  let terms = null, problem = "";
  if (show) try { terms = termsOf(await findAgreement(d, r.sender_id, a.hotelId)); } catch (e) { if (e instanceof AppError) problem = t(e.ar, e.en); else throw e; }
  const rooms = show ? await Promise.all(types.map(async (x) => ({ ...x, free: await freeRooms(d, x.id, r.check_in, r.check_out, edit?.availability_id ?? null) }))) : [];
  const booking = await d.one("select id, code, status from bookings where referral_id=$1 and receiving_hotel_id=$2 order by created_at desc limit 1", [id, a.hotelId]);
  return (
    <>
      <PageHead title={<span className="flex flex-wrap items-center gap-3">{t("طلب من", "Request from")} {n(r)}<KeyTag code={r.code} /></span>} hint={open ? (late ? t("انتهت مهلة استقبال عروض جديدة.", "The deadline for new offers has passed.") : t(`الوقت المتبقي للرد: ${until(r.offers_deadline, lang)}`, `Time left to answer: ${until(r.offers_deadline, lang)}`)) : t("هذا الطلب مغلق.", "This request is closed.")}>
        {open && ["sent", "viewed"].includes(r.status) && <Confirm action={incomingDecline.bind(null, id)} label={t("الاعتذار عن الطلب", "Decline request")} title={t("الاعتذار عن هذا الطلب؟", "Decline this request?")} description={t("سيعرف الفندق المُحيل فورًا، ولن تتمكن من تقديم عرض بعدها.", "The referring hotel is told at once, and you cannot offer afterwards.")} confirm={t("اعتذار", "Decline")}><textarea name="reason" rows={2} maxLength={300} className="field" placeholder={t("السبب (اختياري)", "Reason (optional)")} /></Confirm>}
      </PageHead>
      {booking && <Note tone="info" className="mb-5">{t("اختار الضيف عرضكم:", "The guest chose your offer:")} <Link className="font-medium underline underline-offset-4" href={`/app/bookings/${booking.id}`}><bdi dir="ltr">{booking.code}</bdi></Link> <Status of="booking" value={booking.status} lang={lang} /></Note>}
      <div className="grid items-start gap-5 lg:grid-cols-[20rem_1fr]">
        <Card><CardHead title={t("ما يحتاجه الضيف", "What the guest needs")} /><div><Facts className="sm:grid-cols-2 lg:grid-cols-1" items={[[t("الوصول", "Check-in"), day(r.check_in, lang, "long")], [t("المغادرة", "Check-out"), day(r.check_out, lang, "long")], [t("العدد", "Party"), `${count(r.rooms, "room", lang)}${sep(lang)}${count(r.guests_count, "guest", lang)}${sep(lang)}${count(r.nights, "night", lang)}`], [t("نوع الغرفة", "Room type"), r.room_kind === "any" ? t("أي نوع مناسب", "Any suitable type") : ROOM_KINDS[r.room_kind][lang]],
          [t("الميزانية لليلة", "Budget per night"), `${money(r.budget, lang)} ${r.budget_basis === "total" ? t("لكل الغرف", "for all rooms") : t("للغرفة", "per room")}`], [t("المنطقة", "Area"), `${n(r, "hood") ?? t("وسط المدينة", "City centre")}${sep(lang)}${n(r, "city")} (${num(r.distance_km, lang, 1)} ${t("كم منكم", "km from you")})`], [t("أقل تصنيف", "Minimum category"), <Stars key="s" n={r.min_stars} lang={lang} />], r.needs.length > 0 && [t("متطلبات", "Requirements"), r.needs.map((k: string) => AMENITIES[k][lang]).join(sep(lang))], r.notes && [t("ملاحظة", "Note"), r.notes]]} />
          <p className="border-t-[1.5px] border-line-strong bg-ground px-5 py-3 text-sm">{t("يظهر اسم الضيف ورقمه بعد أن يحجز لديكم ويدفع.", "The guest's name and number appear once they book with you and pay.")}</p></div></Card>
        <div className="min-w-0 space-y-5">
          {offers.length > 0 && <Card><CardHead title={t("عروضكم على هذا الطلب", "Your offers on this request")}>{open && !late && !show && !booking && <LinkButton size="sm" variant="secondary" href={`/app/inbox/${id}?add=1`}>{t("إضافة عرض بنوع غرفة آخر", "Add another room type")}</LinkButton>}</CardHead><ul className="divide-y divide-line">{offers.map((o) => <li key={o.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4"><div className="min-w-48 flex-1"><p className="font-medium">{n(o, "room")}</p><p className="text-sm text-muted">{money(o.price_per_night, lang)} {t("لليلة الغرفة", "per room-night")}{sep(lang)}{t("الإجمالي", "total")} {money(o.total, lang)}</p></div><Status of="offer" value={o.status} lang={lang} />{o.status === "active" && open && <div className="flex gap-2"><LinkButton size="sm" variant="secondary" href={`/app/inbox/${id}?edit=${o.id}`}>{t("تعديل", "Edit")}</LinkButton><Confirm action={offerWithdraw.bind(null, o.id)} label={t("سحب", "Withdraw")} variant="ghost" danger title={t("سحب العرض؟", "Withdraw this offer?")} description={t("لن يستطيع الضيف اختياره، وتعود الغرف متاحة لديكم.", "The guest can no longer choose it, and your rooms are released.")} confirm={t("سحب العرض", "Withdraw offer")} /></div>}</li>)}</ul></Card>}
          {show && (problem ? <Note tone="bad">{problem}</Note> : <Card><CardHead title={edit ? t("تعديل العرض", "Edit offer") : t("قدّم عرضك", "Make your offer")} /><OfferForm key={edit?.id ?? "new"} action={offerSave.bind(null, id, edit?.id ?? null)} rooms={rooms as any} r={{ rooms: r.rooms, nights: r.nights, guests: r.guests_count, budgetPerRoom: r.budget_basis === "total" ? Math.floor(r.budget / r.rooms) : r.budget }} terms={terms!} vatBps={s.vat_rate_bps} hours={me.default_offer_hours} amenities={me.amenities} offer={edit} /></Card>)}
          {!show && !offers.length && <Note tone="neutral" className="bg-surface">{r.status === "declined" ? t("اعتذرتم عن هذا الطلب.", "You declined this request.") : t("لم تقدموا عرضًا على هذا الطلب.", "You did not make an offer on this request.")}</Note>}
        </div>
      </div>
    </>
  );
}

import Link from "next/link";
import QR from "qrcode";
import { demoAs, demoReplies, linkRevoke, referralAdd, referralCancel, referralShare } from "@/app/actions";
import { ActButton, ActionForm, AutoRefresh, Confirm, Submit } from "@/components/client";
import { HotelMap, type Spot } from "@/components/hotel-map";
import { MatchRow } from "@/components/referral-form";
import { SharePanel } from "@/components/share-panel";
import { Stages, StayStrip, listOf, stagesOf } from "@/components/stages";
import { Button, Card, CardHead, Facts, LinkButton, Note, PageHead, Status, cn } from "@/components/ui";
import { count, dateTime, day, duration, forNights, hour, km, money, num, sep, until } from "@/core/format";
import { AMENITIES, ROOM_KINDS, STATUS, offerState } from "@/core/labels";
import { freeUntil, freeUntilText, includesText, lateText } from "@/core/policy";
import { hotelsOf } from "@/server/auth";
import { can } from "@/server/core";
import { currentLink } from "@/server/links";
import { getReferral, markOffersSeen, matchFor, referralOffers, referralRecipients } from "@/server/referrals";
import { DEMO, hotelPage, or404, origin, str, type SP } from "@/server/web";
import { today } from "@/core/dates";

const OPEN = ["submitted", "searching", "offers_received", "sent_to_guest"];
const SORT: Record<string, (o: any) => number> = { price: (o) => o.guest_total, distance: (o) => Number(o.distance_km), speed: (o) => o.reply_mins ?? 1e9 };
/** One referral, shown at the step it has reached: waiting, comparing, reviewing the recommendation, then following the guest. */
export default async function Detail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { a, d, t, lang, n } = await hotelPage("referral.view");
  const { id } = await params, sp = await searchParams, pick = [sp.pick ?? []].flat(), by = str(sp.sort) in SORT ? str(sp.sort) : "price";
  const r = await or404(getReferral(d, a.hotelId, id));
  const edit = can(a, "referral.create"), open = OPEN.includes(r.status);
  const [recipients, offers, link, booking] = await Promise.all([referralRecipients(d, id), referralOffers(d, id), currentLink(d, id),
    d.one("select b.*, exists(select 1 from payments p where p.booking_id=b.id and p.mode='test') test from bookings b where referral_id=$1 order by (status not in ('cancelled','refunded')) desc, created_at desc limit 1", [id])]);
  const more = edit && open && r.check_in >= today() ? (await matchFor(d, a.hotelId, { ...r, needs: r.needs })).matches.filter((m) => m.eligible && !recipients.some((x) => x.hotel_id === m.id && x.status !== "closed")) : [];
  // The first look marks each offer as opened; the word "new" stays on this page for a minute after that.
  if (edit) await markOffersSeen(d, id);
  const isLive = (o: any) => o.status === "active" && new Date(o.expires_at) > new Date();
  const live = offers.filter(isLive), rank = (o: any) => (o.status === "accepted" ? 0 : isLive(o) ? 1 : 2);
  offers.sort((x, y) => rank(x) - rank(y) || SORT[by](x) - SORT[by](y));
  const trip = booking && !["cancelled", "refunded"].includes(booking.status) ? booking : null;
  const taken = offers.find((o) => o.id === trip?.offer_id || o.status === "accepted");
  const shared = r.status === "sent_to_guest" || r.status === "booked" ? (taken ? [taken] : offers.filter((o) => o.shared && o.status === "active")) : [], sent = shared[0];
  const canPick = edit && ["offers_received", "sent_to_guest"].includes(r.status) && !trip, picked = canPick ? live.filter((o) => pick.includes(o.id)) : [], chosen = picked[0];
  const follow = !!sent && !chosen && !str(sp.compare);
  const waiting = recipients.filter((x) => ["sent", "viewed"].includes(x.status)), declined = recipients.filter((x) => x.status === "declined"), silent = recipients.filter((x) => x.status === "closed" && !offers.some((o) => o.hotel_id === x.hotel_id));
  const url = link ? `${await origin()}/b/${link.token}` : "", linkOk = !!link && new Date(link.expires_at) > new Date();
  const guest = r.guest_name || t("ضيف", "Guest"), first = r.guest_name.split(" ")[0];
  const stay = listOf([count(r.rooms, "room", lang), count(r.nights, "night", lang), count(r.guests_count, "guest", lang)], lang);
  const whole = r.budget * r.nights * (r.budget_basis === "per_room" ? r.rooms : 1);
  const passed = offers.find((o) => o.passed_at);
  const comma = t("، ", ", ");

  const [title, hint] = picked.length > 1 ? [t("مراجعة العروض قبل إرسالها", "Review the offers before sending"), t("يقارن الضيف بين هذه العروض من الرابط ويختار واحدًا منها.", "The guest compares these offers at the link and picks one.")]
    : chosen ? [t("مراجعة الترشيح", "Review the recommendation"), t("راجع تفاصيل الإقامة والسعر مع الضيف قبل تجهيز رابط الدفع.", "Go through the stay and the price with the guest before you prepare the payment link.")]
    : follow ? [t("متابعة الحجز", "Follow the booking"), trip ? t("فتح الضيف الرابط وبدأ الحجز.", "The guest opened the link and started the booking.") : t("رابط الدفع جاهز. الحجز بانتظار الضيف.", "The payment link is ready. The booking is with the guest.")]
    : offers.length ? [live.length === 1 && offers.length === 1 ? t("مراجعة عرض الفندق", "Review the hotel's offer") : t("مقارنة العروض", "Compare the offers"), trip ? t("بدأ الضيف الحجز بالعرض الذي رشّحته له.", "The guest is booking the offer you recommended.") : live.length ? t("رشّح أنسب عرض، أو حدّد أكثر من عرض ليختار الضيف بينها.", "Recommend the best offer, or select several for the guest to choose from.") : t("لا توجد عروض سارية على هذا الطلب.", "There are no active offers on this request.")]
    : !open ? [t("طلب مغلق", "Closed request"), t("أُغلق الطلب قبل ترشيح فندق.", "The request closed before a hotel was recommended.")]
    : waiting.length ? [t("بانتظار عروض الفنادق", "Waiting for hotels' offers"), t(`أرسلت طلب الإقامة إلى ${lang === "ar" && recipients.length === 2 ? "فندقين" : count(recipients.length, "hotel", lang)}. ستظهر العروض هنا فور وصولها.`, `The request went to ${count(recipients.length, "hotel", lang)}. Offers appear here as they arrive.`)]
    : declined.length ? [declined.length === 1 ? t("اعتذر الفندق عن الطلب", "The hotel declined") : t("اعتذرت الفنادق عن الطلب", "The hotels declined"), t("لم يتوفر عرض لهذه الإقامة. يمكنك إرسال الطلب إلى فنادق أخرى.", "There is no offer for this stay. You can send the request to other hotels.")]
    : [t("لم يُرسل الطلب بعد", "Not sent yet"), t("لا يوجد فندق مطابق وصله الطلب. اختر فنادق أخرى.", "No matching hotel has received it. Choose other hotels.")];

  const addMore = !!more.length && (
    <Card id="more"><CardHead title={t("فنادق أخرى مطابقة", "Other matching hotels")} hint={t("شركاء مؤهلون لم يصلهم الطلب", "Eligible partners who have not received it")} />
      <ActionForm action={referralAdd.bind(null, id)}><div className="divide-y divide-line">{more.map((m) => <MatchRow key={m.id} m={m} manual name="recipients" />)}</div><div className="border-t border-line px-5 py-4"><Submit variant="secondary" className="w-full">{t("إرسال الطلب إلى المختارة", "Send to the chosen hotels")}</Submit></div></ActionForm></Card>
  );
  // The demo offers the hotel this account also works for, if the request reached it.
  const both = DEMO() ? new Set((await hotelsOf(d, a.userId)).map((h) => h.id)) : null;
  const demoHotel = both && (waiting.find((x) => both.has(x.hotel_id)) ?? waiting[0]);
  const received = (
    <Card className="flex flex-col"><CardHead title={t("الفنادق التي استلمت الطلب", "Hotels that received the request")}>{open && r.offers_deadline && <span className="text-sm text-muted">{new Date(r.offers_deadline) > new Date() ? t(`تنتهي المهلة بعد ${until(r.offers_deadline, lang)} (الساعة ${hour(r.offers_deadline, lang)})`, `Closes in ${until(r.offers_deadline, lang)}, at ${hour(r.offers_deadline, lang)}`) : t("انتهت المهلة", "The deadline has passed")}</span>}</CardHead>
      {recipients.length ? <ul className="divide-y divide-line">{recipients.map((x) => <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6"><div><p className="text-[1.08rem] font-bold">{n(x)}</p><p className="text-sm text-muted">{listOf([count(x.stars, "star", lang), `${n(x, "hood")}${comma}${n(x, "city")}`, t(`يبعد ${km(x.distance_km, lang)}`, `${km(x.distance_km, lang)} away`)], lang)}</p>{x.decline_reason && <p className="text-sm">{t("السبب:", "Reason:")} {x.decline_reason}</p>}</div><Status of="recipient" value={x.status} lang={lang} /></li>)}</ul>
        : <p className="px-5 py-7 text-muted sm:px-6">{t("لم يصل الطلب إلى أي فندق بعد.", "The request has not reached any hotel yet.")}</p>}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4 sm:px-6"><LinkButton size="sm" variant="secondary" href="/app/referrals/new">{t("إحالة جديدة", "New referral")}</LinkButton><span className="text-sm text-muted">{t("لا تُشارَك بيانات الضيف مع الفنادق قبل تأكيد الحجز.", "Guest details are not shared with hotels before the booking is confirmed.")}</span></div>
    </Card>
  );
  const cell = "lg:py-5", many = canPick && live.length > 1;
  /** What the guest pays, with the discount named only when there is one. */
  const price = (o: any, big = "text-xl") => <><p className={cn(big, "leading-snug font-bold text-brand")}>{money(o.guest_total, lang)}</p>{o.discount_amount > 0 && <p className="text-sm font-bold text-good">{t(`بعد خصم ${money(o.discount_amount, lang)}`, `After ${money(o.discount_amount, lang)} off`)}</p>}</>;
  const cols = "lg:grid-cols-[1.4fr_1.1fr_1fr_1.1fr_11.5rem]";
  const order = offers.length > 1 && (
    <nav aria-label={t("ترتيب العروض", "Sort the offers")} className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-line px-5 py-2 text-sm sm:px-6"><span className="text-muted">{t("رتّب حسب", "Sort by")}</span>
      {([["price", t("السعر", "Price")], ["distance", t("المسافة", "Distance")], ["speed", t("سرعة الرد", "Response time")]] as const).map(([k, l]) => <Link key={k} replace scroll={false} href={`/app/referrals/${id}?${new URLSearchParams({ sort: k, ...(str(sp.compare) && { compare: "1" }) })}`} aria-current={k === by ? "true" : undefined} className={cn("flex min-h-10 items-center text-brand underline-offset-[7px] hover:underline", k === by && "font-bold underline decoration-2")}>{l}</Link>)}
      {open && r.offers_deadline && <span className="ms-auto text-muted">{new Date(r.offers_deadline) > new Date() ? t(`يستمر استقبال العروض ${until(r.offers_deadline, lang)}`, `Offers accepted for ${until(r.offers_deadline, lang)}`) : t("انتهت مهلة استقبال العروض", "The time for offers has ended")}</span>}</nav>
  );
  const table = (
    <Card>
      {order}
      <div className={cn("grid border-b-[1.5px] border-line-strong bg-brand-tint px-5 py-3.5 text-sm font-bold text-brand max-lg:hidden sm:px-6 lg:gap-5", cols)}><span>{t("الفندق والمسافة", "Hotel and distance")}</span><span>{t("يشمل السعر", "Price includes")}</span><span>{t("الإلغاء المجاني", "Free cancellation")}</span><span>{t("يدفع الضيف", "The guest pays")} {forNights(r.nights, lang)}</span><span /></div>
      <ul className="divide-y divide-line">
        {offers.map((o) => { const f = freeUntil(o as any, r.check_in, lang), on = live.includes(o), box = many && on; return (
          <li key={o.id} className={cn("grid items-center gap-x-5 gap-y-3 px-5 py-4 has-checked:bg-refer-soft sm:grid-cols-2 sm:px-6", cols, !on && o.status !== "accepted" && "text-muted")}>
            <div className={cn(cell, "flex gap-3.5")}>{box && <input type="checkbox" form="picks" name="pick" value={o.id} defaultChecked={o.shared} aria-label={t(`تحديد عرض ${n(o)}`, `Select ${n(o)}`)} className="mt-1.5" />}
              <div><p className="text-[1.12rem] font-bold">{n(o)}</p><p className="text-sm text-muted">{listOf([n(o, "hood"), km(o.distance_km, lang), count(o.stars, "star", lang)], lang)}</p><p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted"><Status of="offer" value={offerState(o as any, 60_000)} lang={lang} />{o.reply_mins !== null && t(`ردّ خلال ${duration(o.reply_mins, lang)}`, `Answered in ${duration(o.reply_mins, lang)}`)}</p>{o.passed_at && <p className="text-sm font-bold text-wait">{t("طلب الضيف بديلًا عنه", "The guest asked for another hotel")}</p>}</div></div>
            <div className={cell}><p className="font-bold">{includesText(o as any, lang)}</p><p className="text-sm text-muted">{count(o.rooms, "room", lang)}{sep(lang)}{n(o, "room")}</p><p className={cn("text-sm font-bold", o.confirmed_at ? "text-good" : "text-wait")}>{on && (o.confirmed_at ? t("التوفّر مؤكد من الفندق", "Rooms confirmed by the hotel") : t("التوفّر غير مؤكد بعد", "Rooms not confirmed yet"))}</p></div>
            <div className={cell}>{f ? <><p className="font-bold">{f.past ? t("انتهت مهلته", "Ended") : t(`حتى ${f.day}`, `Until ${f.day}`)}</p>{!f.past && <p className="text-sm text-muted">{t(`الساعة ${f.hour}`, `at ${f.hour}`)}</p>}</> : <p className="font-bold">{t("غير قابل للاسترداد", "Non-refundable")}</p>}</div>
            <div className={cell}>{price(o)}<p className="text-sm text-muted">{money(o.price_per_night, lang)} {t("للغرفة في الليلة", "per room per night")}</p><p className="text-sm text-muted">{t("عمولتك", "You earn")} {money(o.commission_amount, lang)}</p></div>
            <div className="lg:text-end">{on && canPick ? <LinkButton href={`/app/referrals/${id}?pick=${o.id}`} className="w-full px-3">{o.shared && r.status === "sent_to_guest" ? t("مُرشّح الآن", "Recommended now") : t("ترشيح الفندق", "Recommend hotel")}</LinkButton> : on && <span className="text-sm text-muted">{t(`ينتهي بعد ${until(o.expires_at, lang)}`, `Ends in ${until(o.expires_at, lang)}`)}</span>}</div>
          </li>); })}
        {[...declined, ...waiting, ...silent].map((x) => <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-muted sm:px-6"><div><p className="text-[1.06rem] font-bold">{n(x)}</p><p className="text-sm">{x.status === "declined" ? x.decline_reason || t("لم يقدّم عرضًا لهذه الإقامة.", "Made no offer for this stay.") : listOf([n(x, "hood"), km(x.distance_km, lang), count(x.stars, "star", lang)], lang)}</p></div><Status of="recipient" value={x.status} lang={lang} /></li>)}
      </ul>
      {many && <form id="picks" method="get" className="flex flex-wrap items-center justify-between gap-3 border-t-[1.5px] border-line-strong bg-refer-soft px-5 py-4 sm:px-6"><span>{t("حدّد عرضين أو أكثر ليقارن الضيف بينها ويختار بنفسه من الرابط.", "Select two or more offers for the guest to compare and choose from at the link.")}</span><Button variant="secondary">{t("مراجعة العروض المحددة", "Review selected offers")}</Button></form>}
      {demoHotel && canPick && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-office-soft px-5 py-3 sm:px-6"><span className="text-sm">{t("نسخة تجريبية: يمكن للفنادق المتبقية أن ترد الآن.", "Demo: the remaining hotels can answer now.")}</span><ActButton size="sm" variant="secondary" action={demoReplies.bind(null, id)}>{t("عرض ردود تجريبية", "Show sample replies")}</ActButton></div>}
    </Card>
  );
  // The same hotels on a map: a price appears only once a hotel has offered one, and rooms count as confirmed only when that hotel said so.
  const center = await d.one("select coalesce(nb.lat,c.lat) lat, coalesce(nb.lng,c.lng) lng from cities c left join neighborhoods nb on nb.id=$2 where c.id=$1", [r.city_id, r.neighborhood_id]);
  const spots: Spot[] = recipients.map((x) => { const o = offers.find((y) => y.hotel_id === x.hotel_id && (y.status === "accepted" || live.includes(y))); return {
    id: x.hotel_id, lat: x.lat, lng: x.lng, name: n(x), hood: n(x, "hood"), stars: x.stars, photo: x.photo, km: Number(x.distance_km), price: o?.guest_total ?? null, whole: true, tone: o ? (o.confirmed_at ? "good" : "brand") : "muted",
    state: o ? (o.confirmed_at ? { text: t("عرض بتوفّر مؤكد", "Offer, rooms confirmed"), tone: "good" } : { text: t("عرض، والتوفّر غير مؤكد", "Offer, rooms not confirmed"), tone: "wait" }) : { text: STATUS.recipient[x.status][lang], tone: STATUS.recipient[x.status].tone },
    note: o ? t(`إجمالي الضيف ${forNights(r.nights, "ar")}، ردّ خلال ${duration(o.reply_mins, "ar")}`, `Guest total ${forNights(r.nights, "en")}, answered in ${duration(o.reply_mins, "en")}`) : undefined,
    ...(o && canPick && live.includes(o) && { href: `/app/referrals/${id}?pick=${o.id}`, cta: t("مراجعة العرض", "Review the offer") }) }; });
  const map = spots.length > 0 && <HotelMap title={t("الفنادق والعروض على الخريطة", "Hotels and offers on the map")} hint={t("الأخضر أكّد توفّر الغرف في عرضه", "Green pins confirmed their rooms in the offer")} spots={spots} filters={spots.length > 3} height={360} circle={{ ...center, km: r.radius_km }} />;
  const facts = "divide-y divide-line [&>div]:flex [&>div]:flex-wrap [&>div]:items-baseline [&>div]:justify-between [&>div]:gap-x-6 [&>div]:px-5 [&>div]:py-4 sm:[&>div]:px-6";
  const place = (o: any) => listOf([count(o.stars, "star", lang), `${n(o, "hood")}${comma}${n(o, "city")}`, t(`يبعد ${km(o.distance_km, lang)}`, `${km(o.distance_km, lang)} away`)], lang);
  /** Several offers in one glance, on the review page and after the link is sent. */
  const choices = (list: any[]) => <ul className="divide-y divide-line">{list.map((o) => <li key={o.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-5 py-4 sm:px-6"><div><p className="text-[1.12rem] font-bold">{n(o)}</p><p className="text-sm text-muted">{place(o)}</p><p className="text-sm">{listOf([n(o, "room"), includesText(o as any, lang)], lang)}</p><p className="text-sm text-muted">{freeUntilText(o as any, r.check_in, lang)}</p></div><div className="sm:text-end">{price(o)}<p className="text-sm text-muted">{t("عمولتك", "You earn")} {money(o.commission_amount, lang)}</p></div></li>)}</ul>;
  return (
    <>
      {open && !chosen && <AutoRefresh />}
      <PageHead crumb={[["/app/referrals", t("الإحالات الصادرة", "Outgoing referrals")], t(`طلب ${r.code}`, `Request ${r.code}`)]} title={title} hint={hint} />
      <StayStrip items={[[listOf([t("الضيف", "Guest"), t(`طلب ${r.code}`, `request ${r.code}`)], lang), guest], [t("الوصول والمغادرة", "Arrival and departure"), t(`${day(r.check_in, lang)} إلى ${day(r.check_out, lang)}`, `${day(r.check_in, lang)} to ${day(r.check_out, lang)}`)], [t("الإقامة", "The stay"), stay], [t("الميزانية الإجمالية", "Total budget"), <span key="b" className="text-brand">{money(whole, lang)}</span>]]} />
      {r.alternative_requested_at && !chosen && <Note tone="gold" className="mb-6"><b>{passed ? t(`طلب الضيف بديلًا عن ${n(passed)}.`, `The guest asked for an alternative to ${n(passed)}.`) : t("طلب الضيف فندقًا بديلًا.", "The guest asked for another hotel.")}</b> {r.alternative_note && `«${r.alternative_note}» `}{t("رشّح له عرضًا آخر، وسيظهر في الرابط نفسه.", "Recommend another offer and it will appear at the same link.")}</Note>}
      {booking && !trip && <Note tone="bad" className="mb-6">{t("انتهى الحجز السابق", "The earlier booking ended")} <Link href={`/app/bookings/${booking.id}`} className="font-bold underline underline-offset-4"><bdi dir="ltr">{booking.code}</bdi></Link>{sep(lang)}{t("يمكنك ترشيح عرض آخر ما دام الطلب مفتوحًا.", "You can recommend another offer while the request is open.")}</Note>}
      {chosen ? (
        <div className="grid items-start gap-5.5 lg:grid-cols-[1fr_22rem] xl:grid-cols-[1fr_27.1rem]">
          {picked.length > 1 ? <Card><CardHead title={t(`${count(picked.length, "offer", "ar")} للضيف`, `${count(picked.length, "offer", "en")} for the guest`)} hint={t("عمولتك لا تظهر للضيف", "Your commission is not shown to the guest")}><LinkButton variant="secondary" size="sm" href={`/app/referrals/${id}?compare=1`}>{t("تغيير الاختيار", "Change")}</LinkButton></CardHead>{choices(picked)}</Card> : <Card>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-brand-tint px-5 py-5 sm:px-6"><div><h2 className="font-sans text-[1.35rem] leading-snug font-bold">{n(chosen)}</h2><p className="text-sm text-muted">{place(chosen)}</p></div><LinkButton variant="secondary" size="sm" href={`/app/referrals/${id}?compare=1`}>{t("تغيير الترشيح", "Change")}</LinkButton></div>
            <dl className={facts}>
              <div><dt className="text-muted">{t("نوع الغرف", "Rooms")}</dt><dd className="font-bold">{listOf([count(chosen.rooms, "room", lang), n(chosen, "room"), t(`تتسع الغرفة لـ ${chosen.capacity}`, `sleeps ${chosen.capacity} each`)], lang)}</dd></div>
              <div><dt className="text-muted">{t("يشمل السعر", "Price includes")}</dt><dd className="font-bold">{includesText(chosen as any, lang)}</dd></div>
              <div><dt className="text-muted">{t("سياسة الإلغاء", "Cancellation")}</dt><dd className="font-bold">{freeUntilText(chosen as any, r.check_in, lang)}{chosen.cancel_policy !== "non_refundable" && <span className="font-normal text-muted">{comma}{lateText(chosen as any, lang, !!freeUntil(chosen as any, r.check_in, lang)?.past)}</span>}</dd></div>
              <div><dt className="text-muted">{t("توفّر الغرف", "Availability")}</dt><dd className={cn("font-bold", chosen.confirmed_at ? "text-good" : "text-wait")}>{chosen.confirmed_at ? t(`مؤكد، والعرض سارٍ لمدة ${until(chosen.expires_at, lang)}`, `Confirmed, offer valid for ${until(chosen.expires_at, lang)}`) : t("يؤكده الفندق بعد طلب الضيف", "The hotel confirms after the guest asks")}</dd></div>
              {chosen.notes && <div><dt className="text-muted">{t("ملاحظة الفندق", "Hotel's note")}</dt><dd className="font-bold">{chosen.notes}</dd></div>}
              {chosen.discount_amount > 0 && <><div className="border-t-[1.5px]! border-line-strong!"><dt className="text-muted">{t("سعر الفندق", "The hotel's price")}</dt><dd className="font-bold">{money(chosen.total, lang)}</dd></div><div><dt className="text-muted">{t("خصم الضيف حسب الاتفاقية", "Guest discount under the agreement")}</dt><dd className="font-bold text-good">{money(-chosen.discount_amount, lang)}</dd></div></>}
              <div className={cn(!chosen.discount_amount && "border-t-[1.5px]! border-line-strong!")}><dt className="font-bold text-brand">{t("إجمالي المبلغ المستحق على الضيف", "The guest pays")}<span className="block text-sm font-normal text-muted">{count(r.rooms, "room", lang)} × {count(r.nights, "night", lang)} × {money(chosen.price_per_night, lang)}</span></dt><dd className="text-end text-[1.7rem] leading-tight font-bold text-brand">{money(chosen.guest_total, lang)}<span className="block text-sm font-normal text-muted">{t("شامل الضرائب والرسوم", "Taxes and fees included")}</span></dd></div>
              <div><dt className="text-muted">{t("عمولة فندقك، ولا تظهر للضيف", "Your commission, not shown to the guest")}</dt><dd className="font-bold">{money(chosen.commission_amount, lang)}</dd></div>
            </dl>
          </Card>}
          <Card><CardHead title={t("رابط الدفع عبر واتساب", "Payment link on WhatsApp")} /><div className="px-5 py-5 sm:px-6">
            <dl className="space-y-2.5 border-b border-line pb-5"><div className="flex justify-between gap-4"><dt className="text-muted">{t("المستلم", "Recipient")}</dt><dd className="font-bold">{guest}</dd></div><div className="flex justify-between gap-4"><dt className="text-muted">{t("رقم الجوال", "Mobile")}</dt><dd className="font-bold"><bdi dir="ltr">{r.guest_phone}</bdi></dd></div></dl>
            <p className="my-5">{picked.length > 1 ? t("يرى الضيف هذه العروض فقط، ويختار واحدًا منها ثم يدفع. ويمكنه أن يطلب بديلًا من الرابط نفسه.", "The guest sees only these offers, picks one and pays. They can ask for an alternative from the same link.") : t("يظهر للضيف عرض هذا الفندق فقط، ويتأكد الحجز بعد إتمام الدفع. ويمكنه أن يطلب بديلًا من الرابط نفسه.", "The guest sees this hotel's offer only, and the booking is confirmed once they pay. They can ask for an alternative from the same link.")}</p>
            <ActButton action={referralShare.bind(null, id, picked.map((o) => o.id))} size="lg" className="w-full">{t("وافق الضيف، جهّز الرابط", "The guest agrees, prepare the link")}</ActButton>
            <p className="mt-4 text-center text-sm text-muted">{t("تُرسل الرابط بنفسك من واتساب في الخطوة التالية.", "You send it yourself from WhatsApp in the next step.")}</p>
          </div></Card>
        </div>
      ) : follow ? (
        <div className="grid items-start gap-5.5 lg:grid-cols-[22rem_1fr] xl:grid-cols-[27.1rem_1fr]">
          <Stages code={r.code} lang={lang} steps={stagesOf({ hotel: shared.length > 1 ? count(shared.length, "offer", lang) : n(sent), opened: link?.first_opened_at, b: trip, check_in: r.check_in, check_out: r.check_out }, lang)} />
          <div className="min-w-0 space-y-5.5">
            {shared.length > 1 ? <Card><CardHead title={t("العروض أمام الضيف", "Offers the guest can choose from")} hint={t("بانتظار اختياره", "Waiting for their choice")}><Status of="referral" value={r.status} lang={lang} /></CardHead>{choices(shared)}</Card> : <Card><CardHead title={n(sent)} hint={listOf([count(sent!.stars, "star", lang), `${n(sent, "hood")}${comma}${n(sent, "city")}`], lang)}><Status of={trip ? "booking" : "referral"} value={trip ? (trip.checked_in_at && trip.status === "confirmed" ? "checked_in" : trip.status) : r.status} lang={lang} /></CardHead>
              <Facts items={[[t("الغرف", "Rooms"), listOf([count(sent!.rooms, "room", lang), n(sent, "room")], lang)], [t("يشمل السعر", "Price includes"), includesText(sent as any, lang)], [t("سياسة الإلغاء", "Cancellation"), freeUntilText(sent as any, r.check_in, lang)], [t("إجمالي الحجز", "Booking total"), <span key="t">{money(sent!.guest_total, lang)}{sent!.discount_amount > 0 && <span className="block text-sm font-normal text-good">{t(`بعد خصم ${money(sent!.discount_amount, lang)}`, `After ${money(sent!.discount_amount, lang)} off`)}</span>}</span>], [t("عمولة فندقك", "Your commission"), money(sent!.commission_amount, lang)], [t("العرض سارٍ حتى", "Offer valid until"), dateTime(sent!.expires_at, lang)]]} /></Card>}
            {trip ? <Card className="flex flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-6"><div><h2 className="font-sans text-[1.18rem] font-bold">{t("بدأ الضيف الحجز", "The guest started a booking")}</h2><p>{t("تابع الدفع والوصول والمغادرة من صفحة الحجز.", "Follow payment, arrival and departure on the booking page.")}</p></div><LinkButton size="lg" href={`/app/bookings/${trip.id}`}>{t("متابعة الحجز", "Follow the booking")}</LinkButton></Card>
              : edit && <Card><CardHead title={t("رابط العرض والدفع", "Offer and payment link")} hint={linkOk ? t(`صالح لمدة ${until(link!.expires_at, lang)}${link!.open_count ? ` ▪ فُتح ${num(link!.open_count, lang)} مرة` : ""}`, `Valid for ${until(link!.expires_at, lang)}${link!.open_count ? ` ▪ opened ${num(link!.open_count, lang)} times` : ""}`) : t("توقف الرابط أو انتهت صلاحيته.", "The link was stopped or has expired.")}><LinkButton variant="secondary" size="sm" href={`/app/referrals/${id}?compare=1`}>{t("تغيير الترشيح", "Change")}</LinkButton></CardHead>
                {linkOk ? <><SharePanel url={url} qr={await QR.toDataURL(url, { margin: 1, width: 320, color: { dark: "#101931" } })} phone={r.guest_phone} guest={first} from={a.hotelName![lang]} hotel={n(sent)} offers={shared.length} />
                  <div className="border-t border-line px-5 py-3 sm:px-6"><Confirm action={linkRevoke.bind(null, id)} label={t("إيقاف الرابط", "Stop the link")} variant="ghost" danger title={t("إيقاف رابط الضيف؟", "Stop the guest link?")} description={t("لن يفتح عند الضيف، ويمكنك تجهيز رابط آخر.", "It stops opening for the guest. You can prepare another.")} confirm={t("إيقاف", "Stop it")} /></div></>
                  : <div className="px-5 py-5 sm:px-6"><ActButton action={referralShare.bind(null, id, shared.map((o) => o.id))}>{t("تجهيز رابط جديد", "Prepare a new link")}</ActButton></div>}</Card>}
          </div>
        </div>
      ) : offers.length ? (
        <div className="space-y-5.5">{table}{map}<div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted"><span>{t("جميع الأسعار تشمل الضرائب والرسوم. لا يصل الضيف أي رابط قبل مراجعة الترشيح.", "All prices include taxes and fees. The guest gets no link before you review the recommendation.")}</span>{sent && <Link href={`/app/referrals/${id}`} className="font-bold text-brand underline-offset-4 hover:underline">{t("العودة إلى المتابعة", "Back to tracking")}</Link>}</div>{!!more.length && <div className="max-w-2xl">{addMore}</div>}</div>
      ) : (
        <div className="grid items-start gap-5.5 lg:grid-cols-[1fr_22rem] xl:grid-cols-[1fr_27.1rem]"><div className="min-w-0 space-y-5.5">{received}{map}</div><div className="space-y-5.5">{addMore}
          {demoHotel && <Card><CardHead paper="host" title={t("جرّب دور الفندق المستضيف", "Try the hosting hotel's side")} /><div className="px-5 py-6 sm:px-6"><p>{both!.has(demoHotel.hotel_id) ? t(`حسابك يعمل في ${n(demoHotel)} أيضًا. انتقل إليه، ثم حدّد سعر الغرفة أو اعتذر عن الطلب.`, `Your account also works for ${n(demoHotel)}. Go there, then set a room price or decline.`) : t(`انتقل إلى ${n(demoHotel)}، ثم حدّد سعر الغرفة أو اعتذر عن الطلب.`, `Go to ${n(demoHotel)}, then set a room price or decline.`)}</p><ActButton className="mt-5 w-full" action={demoAs.bind(null, demoHotel.hotel_id, `/app/inbox/${id}`)}>{t("فتح الوارد في الفندق المستضيف", "Open it at the hosting hotel")}</ActButton>
            <p className="mt-6 border-t border-line pt-5 text-center text-muted">{t(`أو ابقَ في ${a.hotelName!.ar}`, `Or stay at ${a.hotelName!.en}`)}</p><ActButton variant="secondary" className="mt-4 w-full" action={demoReplies.bind(null, id)}>{t("عرض ردود تجريبية", "Show sample replies")}</ActButton></div></Card>}</div></div>
      )}
      <Card className="mt-5.5"><details><summary className="fold min-h-15 items-center! px-5 py-3 sm:px-6"><span className="text-[1.1rem] font-bold text-brand">{t("تفاصيل الطلب", "Request details")}</span><span className="text-sm text-muted max-sm:hidden"><Status of="referral" value={r.status} lang={lang} /></span></summary>
        <div className="border-t-[1.5px] border-line-strong"><Facts className="lg:grid-cols-3" items={[
          [t("جوال الضيف", "Guest mobile"), <a key="p" dir="ltr" className="underline underline-offset-4" href={`tel:${r.guest_phone}`}>{r.guest_phone}</a>], [t("نوع الغرفة", "Room type"), r.room_kind === "any" ? t("أي نوع مناسب", "Any suitable type") : ROOM_KINDS[r.room_kind][lang]],
          [t("الميزانية في الليلة", "Budget per night"), `${money(r.budget, lang)} ${r.budget_basis === "total" ? t("لكل الغرف", "for all rooms") : t("للغرفة", "per room")}`], [t("المكان", "Area"), t(`ضمن ${r.radius_km} كم من ${r.hood_ar ?? "وسط المدينة"}`, `Within ${r.radius_km} km of ${r.hood_en ?? "the city centre"}`)], [t("أقل تصنيف", "Minimum category"), count(r.min_stars, "star", lang)],
          r.needs.length > 0 && [t("متطلبات", "Requirements"), r.needs.map((k: string) => AMENITIES[k][lang]).join(comma)], r.notes && [t("ملاحظة", "Note"), r.notes], [t("أنشأها", "Created by"), r.created_by_name ?? "–"], [t("وقت الإنشاء", "Created"), dateTime(r.created_at, lang)], r.cancel_reason && [t("سبب الإلغاء", "Cancellation reason"), r.cancel_reason]]} />
          {edit && open && !trip && <div className="border-t border-line px-5 py-4 sm:px-6"><Confirm action={referralCancel.bind(null, id)} label={t("إلغاء الإحالة", "Cancel referral")} variant="outlineDanger" danger title={t("هل تريد إلغاء هذه الإحالة؟", "Cancel this referral?")} description={t("ستُغلق عند جميع الفنادق ويتوقف رابط الضيف.", "It closes for every hotel and the guest link stops working.")} confirm={t("نعم، ألغِها", "Yes, cancel it")}><textarea name="reason" rows={2} maxLength={300} className="field" placeholder={t("السبب (اختياري)", "Reason (optional)")} /></Confirm></div>}</div></details></Card>
    </>
  );
}

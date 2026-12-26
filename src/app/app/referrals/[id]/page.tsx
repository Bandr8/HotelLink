import Link from "next/link";
import QR from "qrcode";
import { linkRevoke, referralAdd, referralCancel, referralShare } from "@/app/actions";
import { ActionForm, AutoRefresh, Confirm, Submit } from "@/components/client";
import { MatchRow } from "@/components/referral-form";
import { SharePanel } from "@/components/share-panel";
import { Check } from "@/components/icons";
import { Seal } from "@/components/marks";
import { Badge, Card, CardHead, Empty, Facts, KeyTag, Note, PageHead, Stars, Status, Track, cn } from "@/components/ui";
import { count, dateTime, day, money, num, until, sep } from "@/core/format";
import { AMENITIES, BREAKFAST, ROOM_KINDS, STATUS } from "@/core/labels";
import { policyText } from "@/core/policy";
import { can } from "@/server/core";
import { currentLink } from "@/server/links";
import { getReferral, matchFor, referralOffers, referralRecipients } from "@/server/referrals";
import { hotelPage, or404, origin } from "@/server/web";
import { today } from "@/core/dates";

const TRACK = ["submitted", "searching", "offers_received", "sent_to_guest", "booked"];
export default async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { a, d, t, lang, n } = await hotelPage("referral.view");
  const { id } = await params;
  const r = await or404(getReferral(d, a.hotelId, id));
  const edit = can(a, "referral.create"), open = TRACK.slice(0, 4).includes(r.status);
  const [recipients, offers, link, booking] = await Promise.all([referralRecipients(d, id), referralOffers(d, id), currentLink(d, id), d.one("select id, code, status from bookings where referral_id=$1 order by (status not in ('cancelled','refunded')) desc, created_at desc limit 1", [id])]);
  const more = edit && open && r.check_in >= today() ? (await matchFor(d, a.hotelId, { ...r, needs: r.needs })).matches.filter((m) => m.eligible && !recipients.some((x) => x.hotel_id === m.id && x.status !== "closed")) : [];
  const live = offers.filter((o) => o.status === "active"), best = live[0]?.id;
  const url = link ? `${await origin()}/b/${link.token}` : "", linkOk = link && new Date(link.expires_at) > new Date();
  const at = TRACK.indexOf(r.status), sharable = edit && ["offers_received", "sent_to_guest"].includes(r.status) && live.length > 0;
  return (
    <>
      {open && <AutoRefresh />}
      <PageHead title={<span className="flex flex-wrap items-center gap-3">{r.guest_name}<KeyTag code={r.code} /><Status of="referral" value={r.status} lang={lang} /></span>} hint={`${day(r.check_in, lang)} – ${day(r.check_out, lang)}${sep(lang)}${count(r.rooms, "room", lang)}${sep(lang)}${count(r.nights, "night", lang)}${sep(lang)}${n(r, "city")}`}>
        {edit && open && !(booking && !["cancelled", "refunded"].includes(booking.status)) && <Confirm action={referralCancel.bind(null, id)} label={t("إلغاء الإحالة", "Cancel referral")} variant="outlineDanger" danger title={t("إلغاء هذه الإحالة؟", "Cancel this referral?")} description={t("ستُغلق عند جميع الفنادق ويتوقف رابط الضيف.", "It closes for every hotel and the guest link stops working.")} confirm={t("نعم، ألغِها", "Yes, cancel it")}><textarea name="reason" rows={2} maxLength={300} className="field" placeholder={t("السبب (اختياري)", "Reason (optional)")} /></Confirm>}
      </PageHead>
      {at >= 0 && <Track at={at} steps={TRACK.map((s) => STATUS.referral[s][lang])} />}
      {booking && <Note tone={["cancelled", "refunded"].includes(booking.status) ? "bad" : "good"} className="mb-5 flex flex-wrap items-center gap-3">{t("الحجز المرتبط:", "Linked booking:")} <Link href={`/app/bookings/${booking.id}`} className="font-medium underline underline-offset-4"><bdi dir="ltr">{booking.code}</bdi></Link><Status of="booking" value={booking.status} lang={lang} /></Note>}
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHead title={t("العروض", "Offers")} hint={open && r.offers_deadline ? t(`مهلة الفنادق للرد: ${until(r.offers_deadline, lang)}`, `Time left for hotels to respond: ${until(r.offers_deadline, lang)}`) : undefined} />
            {offers.length ? (
              <ActionForm action={referralShare.bind(null, id)}>
                <ul className="divide-y-[1.5px] divide-line-strong">{offers.map((o) => (
                  <li key={o.id} className={cn("flex gap-4 px-5 py-4", !["active", "accepted"].includes(o.status) && "opacity-60")}>
                    {sharable && <span className="w-5 self-center">{o.status === "active" && <input type="checkbox" name="offers" value={o.id} defaultChecked={o.shared || r.status !== "sent_to_guest"} aria-label={`${t("إظهار للضيف:", "Show to the guest:")} ${n(o)}`} />}</span>}
                    <Seal seed={o.hotel_id} name={n(o)} className="size-14 max-sm:hidden" /><div className="grid flex-1 gap-x-6 gap-y-3 sm:grid-cols-[1.5fr_1fr_auto]">
                      <div><p className="flex flex-wrap items-center gap-x-3 font-display text-lg font-bold">{n(o)}<Stars n={o.stars} lang={lang} /></p><p className="text-sm text-muted">{n(o, "room")}{sep(lang)}{BREAKFAST[o.breakfast][lang]}{sep(lang)}{t(`${num(o.distance_km, lang, 1)} كم`, `${num(o.distance_km, lang, 1)} km`)}</p>
                        <p className={cn("mt-1 flex items-center gap-1.5 text-sm", o.confirmed_at ? "text-good" : "text-wait")}>{o.confirmed_at && <Check className="size-4.5" />}{o.confirmed_at ? t("توفر مؤكد", "Confirmed rooms") : t("توفر غير مؤكد", "Not confirmed")}</p><p className="text-sm text-muted">{policyText(o as any, lang)}</p></div>
                      <div className="text-sm"><p className="font-display text-2xl leading-tight font-bold">{money(o.total, lang)}</p><p className="text-muted">{money(o.price_per_night, lang)} {t("لليلة الغرفة", "per room-night")}</p><p className="mt-1 inline-block bg-refer px-2 font-semibold text-brand-deep">{t("عمولتك", "You earn")} {money(o.commission_amount, lang)}</p></div>
                      <div className="flex flex-wrap items-center gap-2 sm:w-32 sm:flex-col sm:items-end"><Status of="offer" value={o.status} lang={lang} />{o.id === best && live.length > 1 && <Badge tone="good">{t("الأقل سعرًا", "Lowest price")}</Badge>}{o.status === "active" && <span className="text-xs whitespace-nowrap text-muted">{t("باقي", "Left:")} {until(o.expires_at, lang)}</span>}</div>
                    </div>
                  </li>))}</ul>
                {sharable && <div className="flex flex-wrap items-center justify-between gap-3 border-t-[1.5px] border-line-strong bg-refer-soft px-5 py-4"><p className="text-sm text-muted">{t("حدد العروض التي يراها الضيف. لا تظهر له عمولتك.", "Tick the offers the guest will see. Your commission is not shown.")}</p><Submit>{linkOk ? t("تحديث ما يراه الضيف", "Update what the guest sees") : t("إنشاء رابط الضيف", "Create the guest link")}</Submit></div>}
              </ActionForm>
            ) : <Empty title={open ? t("لم تصل عروض بعد", "No offers yet") : t("لم تصل عروض", "No offers arrived")}>{open && t("ستظهر العروض هنا تلقائيًا وسيصلك إشعار.", "Offers appear here automatically and you will be notified.")}</Empty>}
          </Card>
          {link && edit && open && <Card><CardHead title={t("رابط الضيف", "Guest link")} hint={linkOk ? t(`صالح لمدة ${until(link.expires_at, lang)}، فُتح ${num(link.open_count, lang)} مرة`, `Valid for ${until(link.expires_at, lang)}, opened ${num(link.open_count, lang)} times`) : t("انتهت صلاحية الرابط. أنشئ رابطًا جديدًا من جدول العروض.", "The link has expired. Create a new one from the offers table.")}><Confirm action={linkRevoke.bind(null, id)} label={t("إيقاف الرابط", "Revoke link")} variant="ghost" danger title={t("إيقاف رابط الضيف؟", "Revoke the guest link?")} description={t("لن يفتح عند الضيف، ويمكنك إنشاء رابط آخر.", "It stops opening for the guest. You can create another.")} confirm={t("إيقاف", "Revoke")} /></CardHead>
            {linkOk && <div className="p-5"><SharePanel url={url} qr={await QR.toDataURL(url, { margin: 1, width: 256, color: { dark: "#2a1839" } })} phone={r.guest_phone} guest={r.guest_name.split(" ")[0]} /></div>}</Card>}
          <Card><CardHead title={t("الفنادق التي وصلها الطلب", "Hotels that received the request")} />
            {recipients.length ? <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الفندق", "Hotel")}</th><th>{t("المسافة", "Distance")}</th><th>{t("التوافق", "Match")}</th><th>{t("الرد", "Response")}</th></tr></thead><tbody>{recipients.map((x) => <tr key={x.id}><td className="font-medium">{n(x)}</td><td>{t(`${num(x.distance_km, lang, 1)} كم`, `${num(x.distance_km, lang, 1)} km`)}</td><td className="num">{x.score}</td><td><Status of="recipient" value={x.status} lang={lang} />{x.decline_reason && <span className="ms-2 text-muted">{x.decline_reason}</span>}</td></tr>)}</tbody></table></div>
              : <p className="px-5 py-6 text-sm text-muted">{t("لم يُرسل الطلب إلى أي فندق بعد.", "The request has not been sent to any hotel yet.")}</p>}
            {!!more.length && <ActionForm action={referralAdd.bind(null, id)} className="border-t border-line"><p className="px-5 pt-4 text-sm font-medium">{t("شركاء مؤهلون لم يصلهم الطلب", "Eligible partners not yet contacted")}</p>{more.map((m) => <MatchRow key={m.id} m={m} manual name="recipients" />)}<div className="px-5 pb-4"><Submit size="sm" variant="secondary">{t("إرسال إلى المختارين", "Send to selected")}</Submit></div></ActionForm>}
          </Card>
        </div>
        <Card><CardHead title={t("تفاصيل الطلب", "Request details")} /><div><Facts className="sm:grid-cols-2 xl:grid-cols-1" items={[
          [t("جوال الضيف", "Guest mobile"), <a key="p" dir="ltr" className="underline underline-offset-4" href={`tel:${r.guest_phone}`}>{r.guest_phone}</a>], [t("عدد الضيوف", "Guests"), count(r.guests_count, "guest", lang)], [t("نوع الغرفة", "Room type"), r.room_kind === "any" ? t("أي نوع مناسب", "Any suitable type") : ROOM_KINDS[r.room_kind][lang]],
          [t("الميزانية لليلة", "Budget per night"), `${money(r.budget, lang)} ${r.budget_basis === "total" ? t("لكل الغرف", "for all rooms") : t("للغرفة", "per room")}`], [t("المكان", "Area"), t(`ضمن ${r.radius_km} كم من ${r.hood_ar ?? "وسط المدينة"}`, `Within ${r.radius_km} km of ${r.hood_en ?? "the city centre"}`)], [t("أقل تصنيف", "Minimum category"), <Stars key="s" n={r.min_stars} lang={lang} />],
          r.needs.length > 0 && [t("متطلبات", "Requirements"), r.needs.map((k: string) => AMENITIES[k][lang]).join(sep(lang))], r.notes && [t("ملاحظة", "Note"), r.notes], [t("أنشأها", "Created by"), r.created_by_name ?? "–"], [t("وقت الإنشاء", "Created"), dateTime(r.created_at, lang)], r.cancel_reason && [t("سبب الإلغاء", "Cancellation reason"), r.cancel_reason]]} /></div></Card>
      </div>
    </>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { partnerInvite, partnerPref } from "@/app/actions";
import { ActButton, Confirm } from "@/components/client";
import { MapView } from "@/components/map";
import { Seal } from "@/components/marks";
import { Badge, Card, CardHead, Copy, Empty, KeyTag, PageHead, Stars, Stat, StatRow, Status } from "@/components/ui";
import { dateTime, day, money, num, rate, sep } from "@/core/format";
import { AMENITIES, CATEGORIES } from "@/core/labels";
import { AppError, can, isUuid } from "@/server/core";
import { findAgreement } from "@/server/offers";
import { hotelPage } from "@/server/web";
export default async function Partner({ params }: { params: Promise<{ id: string }> }) {
  const { a, d, t, lang, n } = await hotelPage("partner.view");
  const { id } = await params;
  const h = isUuid(id) && id !== a.hotelId ? await d.one(
    `select h.id, h.name_ar, h.name_en, h.stars, h.category, h.lat, h.lng, h.amenities, h.about_ar, h.about_en, h.status hstatus, c.name_ar city_ar, c.name_en city_en, nb.name_ar hood_ar, nb.name_en hood_en, p.id pid, coalesce(p.status,'none') status, coalesce(pp.is_preferred,false) preferred, coalesce(pp.is_blocked,false) blocked
     from hotels h join cities c on c.id=h.city_id join neighborhoods nb on nb.id=h.neighborhood_id left join hotel_partnerships p on p.hotel_a=least(h.id,$1::uuid) and p.hotel_b=greatest(h.id,$1::uuid) left join partner_preferences pp on pp.hotel_id=$1 and pp.partner_id=h.id
     where h.id=$2 and (h.status='verified' or p.id is not null) and not exists(select 1 from partner_preferences x where x.hotel_id=h.id and x.partner_id=$1 and x.is_blocked and p.id is null)`, [a.hotelId, id]) : null;
  if (!h) notFound();
  const [photos, events, rows, s] = await Promise.all([
    d.query("select id, static_path from hotel_photos where hotel_id=$1 and kind='photo' order by sort limit 3", [id]),
    h.pid ? d.query("select e.*, x.name_ar, x.name_en from partnership_events e left join hotels x on x.id=e.hotel_id where partnership_id=$1 and (e.event not in ('preferred','unpreferred','blocked','unblocked') or e.hotel_id=$2) order by e.id desc", [h.pid, a.hotelId]) : [],
    d.query("select b.id, b.code, b.status, b.total, b.check_in, (b.referring_hotel_id=$1) mine from bookings b where (b.referring_hotel_id=$1 and b.receiving_hotel_id=$2) or (b.referring_hotel_id=$2 and b.receiving_hotel_id=$1) order by b.created_at desc limit 10", [a.hotelId, id]),
    d.one(`select (select count(*) from referral_recipients rr join referral_requests r on r.id=rr.referral_id where r.hotel_id=$1 and rr.hotel_id=$2) asked, (select count(*) from referral_recipients rr join referral_requests r on r.id=rr.referral_id where r.hotel_id=$2 and rr.hotel_id=$1) asked_me,
      (select coalesce(sum(commission_amount),0)::bigint from commissions where referring_hotel_id=$1 and receiving_hotel_id=$2 and status<>'cancelled') earned, (select coalesce(sum(booking_amount),0)::bigint from commissions where referring_hotel_id=$2 and receiving_hotel_id=$1 and status<>'cancelled') revenue`, [a.hotelId, id])]);
  const fin = can(a, "finance.view"), edit = can(a, "partner.manage");
  const g = async (x: string, y: string) => { try { const v = await findAgreement(d, x, y); return t(`${rate(v.commission_kind, v.commission_value, lang)} للمحيل، و${rate(v.fee_kind, v.fee_value, lang)} للمنصة`, `${rate(v.commission_kind, v.commission_value, lang)} to the referrer, ${rate(v.fee_kind, v.fee_value, lang)} to the platform`); } catch (e) { if (e instanceof AppError) return t("لا اتفاقية سارية", "No active agreement"); throw e; } };
  const [out, inn] = await Promise.all([g(a.hotelId, id), g(id, a.hotelId)]);
  const ev: Record<string, string> = { invited: t("أرسل الدعوة", "sent the invitation"), accepted: t("قبل الشراكة", "accepted"), rejected: t("رفض الدعوة", "declined"), ended: t("أنهى الشراكة", "ended the partnership"), ended_by_platform: t("أنهت المنصة الشراكة", "Ended by the platform"), preferred: t("أضافه إلى المفضلين", "marked as preferred"), unpreferred: t("أزاله من المفضلين", "removed from preferred"), blocked: t("حظره", "blocked"), unblocked: t("رفع الحظر", "unblocked") };
  return (
    <>
      <PageHead crumb={[["/app/partners", t("الفنادق الشريكة", "Partner hotels")], n(h)!]} title={<span className="flex flex-wrap items-center gap-x-4 gap-y-2"><Seal seed={h.id} name={n(h)} className="size-16" />{n(h)}<Status of="partnership" value={h.status} lang={lang} />{h.preferred && <Badge tone="gold">{t("مفضل", "Preferred")}</Badge>}{h.blocked && <Badge tone="bad">{t("محظور", "Blocked")}</Badge>}</span>} hint={<span className="flex flex-wrap gap-x-3"><Stars n={h.stars} lang={lang} />{CATEGORIES[h.category][lang]}{sep(lang)}{n(h, "hood")}{sep(lang)}{n(h, "city")}</span>}>
        {edit && <>{!["active", "pending"].includes(h.status) && !h.blocked && <Confirm size="md" variant="primary" action={partnerInvite.bind(null, id)} label={t("دعوة للشراكة", "Invite")} title={t("إرسال دعوة شراكة", "Send a partnership invitation")} confirm={t("إرسال الدعوة", "Send invitation")}><textarea name="message" rows={2} maxLength={300} className="field" placeholder={t("رسالة قصيرة (اختياري)", "Short message (optional)")} /></Confirm>}
          {h.status === "active" && !h.blocked && <ActButton variant="secondary" action={partnerPref.bind(null, id, h.preferred ? "unprefer" : "prefer")}>{h.preferred ? t("إزالة التفضيل", "Unprefer") : t("إضافة إلى المفضلين", "Mark as preferred")}</ActButton>}
          {h.blocked ? <ActButton variant="secondary" action={partnerPref.bind(null, id, "unblock")}>{t("رفع الحظر", "Unblock")}</ActButton> : <Confirm size="md" action={partnerPref.bind(null, id, "block")} variant="outlineDanger" danger label={t("حظر", "Block")} title={t("حظر هذا الفندق؟", "Block this hotel?")} description={t("لن تتبادلا أي طلبات. لا يُبلَّغ الفندق بالحظر.", "Neither of you receives the other's requests. The hotel is not told.")} confirm={t("حظر", "Block")} />}</>}
      </PageHead>
      <div className="mb-5 grid grid-cols-3 gap-(--rule) border-[1.5px] border-line-strong bg-line-strong">{photos.map((p) => <img key={p.id} src={p.static_path ?? `/api/photos/${p.id}`} alt="" className="aspect-[3/2] w-full object-cover" />)}</div>
      <StatRow className="mb-5"><Stat label={t("طلبات أرسلتها إليه", "Requests you sent")} value={num(s.asked, lang)} /><Stat label={t("طلبات وصلتك منه", "Requests you received")} value={num(s.asked_me, lang)} />{fin && <><Stat gold label={t("عمولات كسبتها منه", "Commissions earned")} value={money(s.earned, lang)} /><Stat label={t("إيراد ضيوفه لديك", "Revenue from its guests")} value={money(s.revenue, lang)} /></>}</StatRow>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card><CardHead title={t("آخر الحجوزات بينكما", "Recent bookings between you")} />{rows.length ? <ul className="divide-y divide-line">{rows.map((b) => <li key={b.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm"><Link href={`/app/bookings/${b.id}`}><KeyTag code={b.code} /></Link><Copy side={b.mine ? "refer" : "host"}>{b.mine ? t("أحلته أنت", "You referred") : t("أحاله إليك", "Referred to you")}</Copy><span className="flex-1 text-muted">{day(b.check_in, lang)}</span><span>{money(b.total, lang)}</span><Status of="booking" value={b.status} lang={lang} /></li>)}</ul> : <Empty title={t("لا حجوزات مشتركة بعد", "No shared bookings yet")} />}</Card>
        <div className="space-y-5">
          <Card><CardHead title={t("شروط العمولة", "Commission terms")} /><dl className="text-sm"><div className="border-b border-line bg-refer px-5 py-3"><dt className="text-brand">{t("عندما تحيل إليه", "When you refer to them")}</dt><dd className="font-medium">{out}</dd></div><div className="bg-host px-5 py-3"><dt className="text-brand">{t("عندما يحيل إليك", "When they refer to you")}</dt><dd className="font-medium">{inn}</dd></div></dl></Card>
          <Card><CardHead title={t("عن الفندق", "About the hotel")} /><div className="space-y-4 p-5"><p className="text-sm">{n(h, "about")}</p><p className="text-sm text-muted">{h.amenities.map((k: string) => AMENITIES[k][lang]).join(sep(lang))}</p><MapView height={200} pins={[{ id, lat: h.lat, lng: h.lng, label: n(h) }]} /></div></Card>
          {events.length > 0 && <Card><CardHead title={t("سجل العلاقة", "Relationship history")} /><ul className="space-y-2 p-5 text-sm">{events.map((e) => <li key={e.id} className="flex justify-between gap-4"><span>{e.name_ar ? `${n(e)}: ` : ""}{ev[e.event] ?? e.event}</span><time className="whitespace-nowrap text-muted">{dateTime(e.created_at, lang)}</time></li>)}</ul></Card>}
        </div>
      </div>
    </>
  );
}

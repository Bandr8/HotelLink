import Link from "next/link";
import { partnerEnd, partnerInvite, partnerPref, partnerRespond } from "@/app/actions";
import { ActButton, Confirm } from "@/components/client";
import { Seal } from "@/components/marks";
import { Badge, Button, Card, Empty, LinkButton, PageHead, Stars, Tabs } from "@/components/ui";
import { distanceKm } from "@/core/geo";
import { money, num, sep } from "@/core/format";
import { can } from "@/server/core";
import { hotelPage, str, type SP } from "@/server/web";
export const metadata = { title: "الفنادق الشريكة" };
export default async function Partners({ searchParams }: { searchParams: SP }) {
  const { a, d, t, lang, n } = await hotelPage("partner.view");
  const sp = await searchParams, edit = can(a, "partner.manage"), fin = can(a, "finance.view");
  const tab = ["active", "invites", "discover", "blocked"].includes(str(sp.tab)) ? str(sp.tab) : "active", city = str(sp.city), stars = Number(str(sp.stars)) || 0;
  const me = await d.one("select lat, lng, city_id from hotels where id=$1", [a.hotelId]);
  const all = await d.query(
    `select h.id, h.name_ar, h.name_en, h.stars, h.city_id, h.lat, h.lng, h.status hstatus, c.name_ar city_ar, c.name_en city_en, nb.name_ar hood_ar, nb.name_en hood_en, p.id pid, p.status, p.requested_by, p.message, coalesce(pp.is_preferred,false) preferred, coalesce(pp.is_blocked,false) blocked,
        exists(select 1 from partner_preferences x where x.hotel_id=h.id and x.partner_id=$1 and x.is_blocked) blocked_me,
        coalesce(cm.sent,0) sent, coalesce(cm.recv,0) recv, coalesce(cm.earned,0) earned
     from hotels h join cities c on c.id=h.city_id join neighborhoods nb on nb.id=h.neighborhood_id left join hotel_partnerships p on p.hotel_a=least(h.id,$1::uuid) and p.hotel_b=greatest(h.id,$1::uuid) left join partner_preferences pp on pp.hotel_id=$1 and pp.partner_id=h.id
     left join (select case when referring_hotel_id=$1 then receiving_hotel_id else referring_hotel_id end o, count(*) filter (where referring_hotel_id=$1) sent, count(*) filter (where receiving_hotel_id=$1) recv, coalesce(sum(commission_amount) filter (where referring_hotel_id=$1),0)::bigint earned from commissions where $1::uuid in (referring_hotel_id,receiving_hotel_id) and status<>'cancelled' and kind='referral' group by 1) cm on cm.o=h.id
     where h.id<>$1 and (h.status='verified' or p.status='active') order by h.name_${lang}`, [a.hotelId]);
  const incoming = all.filter((h) => h.status === "pending" && h.requested_by !== a.hotelId), outgoing = all.filter((h) => h.status === "pending" && h.requested_by === a.hotelId);
  const lists: Record<string, any[]> = { active: all.filter((h) => h.status === "active" && !h.blocked).sort((x, y) => Number(y.preferred) - Number(x.preferred)), invites: [...incoming, ...outgoing], blocked: all.filter((h) => h.blocked),
    discover: all.filter((h) => !["active", "pending"].includes(h.status) && !h.blocked && !h.blocked_me && (!city || h.city_id === city) && h.stars >= stars).sort((x, y) => distanceKm(me, x) - distanceKm(me, y)) };
  const cities = await d.query("select distinct c.* from cities c join hotels h on h.city_id=c.id and h.status='verified'");
  const rows = lists[tab];
  return (
    <>
      <PageHead title={t("الفنادق الشريكة", "Partner hotels")} hint={t("لا تصل طلباتك إلا إلى شركائك، ولا يصلك إلا طلباتهم.", "Your requests go only to your partners, and you receive only theirs.")}>{edit && tab !== "discover" && <LinkButton href="/app/partners?tab=discover">{t("البحث عن شركاء", "Find partners")}</LinkButton>}</PageHead>
      <Tabs current={tab} items={[{ key: "active", label: t("شركاء نشطون", "Active"), href: "/app/partners", count: lists.active.length }, { key: "invites", label: t("الدعوات", "Invitations"), href: "/app/partners?tab=invites", count: incoming.length }, { key: "discover", label: t("اكتشف", "Discover"), href: "/app/partners?tab=discover" }, { key: "blocked", label: t("محظورون", "Blocked"), href: "/app/partners?tab=blocked" }]} />
      {tab === "discover" && <form className="mb-4 flex flex-wrap gap-2"><input type="hidden" name="tab" value="discover" /><select name="city" defaultValue={city} aria-label={t("المدينة", "City")} className="field w-auto"><option value="">{t("كل المدن", "All cities")}</option>{cities.map((c) => <option key={c.id} value={c.id}>{n(c)}</option>)}</select><select name="stars" defaultValue={stars} aria-label={t("التصنيف", "Rating")} className="field w-auto"><option value={0}>{t("كل التصنيفات", "Any rating")}</option>{[3, 4, 5].map((s) => <option key={s} value={s}>{t(`${s} نجوم فأكثر`, `${s} stars or more`)}</option>)}</select><Button variant="secondary">{t("تصفية", "Filter")}</Button></form>}
      <Card>{rows.length ? <ul className="divide-y divide-line">{rows.map((h) => (
        <li key={h.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
          <Seal seed={h.id} name={n(h)} /><div className="min-w-52 flex-1"><Link href={`/app/partners/${h.id}`} className="inline-flex flex-wrap items-center gap-2.5 font-display text-lg font-bold hover:text-brand hover:underline">{n(h)}{h.preferred && <Badge tone="gold">{t("مفضل", "Preferred")}</Badge>}</Link><p className="flex flex-wrap gap-x-3 text-sm text-muted"><Stars n={h.stars} lang={lang} /><span>{n(h, "hood")}{sep(lang)}{n(h, "city")}</span>{h.city_id === me.city_id && <span>{num(distanceKm(me, h), lang, 1)} {t("كم", "km")}</span>}{h.hstatus !== "verified" && <Badge tone="bad">{t("موقوف مؤقتًا", "Suspended")}</Badge>}</p>{tab === "invites" && h.message && <p className="mt-1 text-sm">«{h.message}»</p>}</div>
          {tab === "active" && <p className="text-sm text-muted">{t(`أحلت ${num(h.sent, lang)}، استقبلت ${num(h.recv, lang)}`, `Sent ${num(h.sent, lang)}, received ${num(h.recv, lang)}`)}{fin && <span className="block font-medium text-brand-deep">{t("عمولتك", "You earned")} {money(h.earned, lang)}</span>}</p>}
          <div className="flex flex-wrap gap-2">
            {edit && tab === "active" && <><ActButton size="sm" variant="ghost" action={partnerPref.bind(null, h.id, h.preferred ? "unprefer" : "prefer")}>{h.preferred ? t("إزالة التفضيل", "Unprefer") : t("تفضيل", "Prefer")}</ActButton><Confirm action={partnerEnd.bind(null, h.pid)} variant="ghost" danger label={t("إنهاء", "End")} title={t(`إنهاء الشراكة مع ${n(h)}؟`, `End the partnership with ${n(h)}?`)} description={t("الحجوزات القائمة وعمولاتها لا تتأثر.", "Existing bookings and their commissions are not affected.")} confirm={t("إنهاء الشراكة", "End partnership")} /></>}
            {tab === "invites" && (h.requested_by === a.hotelId ? <Badge tone="wait">{t("بانتظار ردهم", "Waiting for their answer")}</Badge> : edit && <><ActButton size="sm" action={partnerRespond.bind(null, h.pid, true)}>{t("قبول", "Accept")}</ActButton><ActButton size="sm" variant="secondary" action={partnerRespond.bind(null, h.pid, false)}>{t("رفض", "Decline")}</ActButton></>)}
            {tab === "discover" && edit && <Confirm variant="primary" action={partnerInvite.bind(null, h.id)} label={t("دعوة للشراكة", "Invite")} title={t(`دعوة ${n(h)}`, `Invite ${n(h)}`)} description={t("بعد القبول يستطيع كل منكما إحالة ضيوفه إلى الآخر.", "Once accepted, each of you can refer guests to the other.")} confirm={t("إرسال الدعوة", "Send invitation")}><textarea name="message" rows={2} maxLength={300} className="field" placeholder={t("رسالة قصيرة (اختياري)", "Short message (optional)")} /></Confirm>}
            {tab === "blocked" && edit && <ActButton size="sm" variant="secondary" action={partnerPref.bind(null, h.id, "unblock")}>{t("رفع الحظر", "Unblock")}</ActButton>}
          </div>
        </li>))}</ul> : <Empty title={{ active: t("لا شركاء بعد", "No partners yet"), invites: t("لا دعوات معلقة", "No pending invitations"), discover: t("لا فنادق بهذه المواصفات", "No hotels match"), blocked: t("لم تحظر أي فندق", "You have not blocked any hotel") }[tab]!}>{tab === "active" && t("ابدأ بفندق قريب من مستواك وموقعك.", "Start with a nearby hotel in your category.")}</Empty>}</Card>
    </>
  );
}

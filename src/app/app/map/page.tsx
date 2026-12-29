import { HotelMap, type Spot } from "@/components/hotel-map";
import { LinkButton, PageHead } from "@/components/ui";
import { distanceKm } from "@/core/geo";
import { count } from "@/core/format";
import { can } from "@/server/core";
import { PHOTO } from "@/server/referrals";
import { hotelPage, str, type SP } from "@/server/web";
export const metadata = { title: "خريطة الفنادق" };
/** Every verified hotel in one city. Prices are the hotels' own registered room prices; nothing here says a room is free tonight. */
export default async function NetworkMap({ searchParams }: { searchParams: SP }) {
  const { a, d, t, lang, n } = await hotelPage("partner.view");
  const me = await d.one("select lat, lng, city_id from hotels where id=$1", [a.hotelId]);
  const cities = await d.query("select c.*, count(*) hotels from cities c join hotels h on h.city_id=c.id and h.status='verified' group by c.id order by count(*) desc");
  const want = str((await searchParams).city), city = cities.find((c) => c.id === want) ?? cities.find((c) => c.id === me.city_id) ?? cities[0];
  const rows = await d.query(
    `select h.id, h.name_ar, h.name_en, h.stars, h.lat, h.lng, nb.name_ar hood_ar, nb.name_en hood_en, ${PHOTO("h.id")} photo, coalesce(p.status,'none') pstatus, pr.accepting_referrals accepting,
       (select min(base_price) from room_types r where r.hotel_id=h.id and r.is_active) price
     from hotels h join neighborhoods nb on nb.id=h.neighborhood_id join hotel_preferences pr on pr.hotel_id=h.id left join hotel_partnerships p on p.hotel_a=least(h.id,$1::uuid) and p.hotel_b=greatest(h.id,$1::uuid)
     where h.city_id=$2 and h.status='verified' and not exists (select 1 from partner_preferences x where x.is_blocked and ((x.hotel_id=$1 and x.partner_id=h.id) or (x.hotel_id=h.id and x.partner_id=$1)))`, [a.hotelId, city.id]);
  const spots: Spot[] = rows.map((h) => {
    const mine = h.id === a.hotelId, partner = h.pstatus === "active";
    return { id: h.id, lat: h.lat, lng: h.lng, name: n(h), hood: n(h, "hood"), stars: h.stars, photo: h.photo, price: h.price, km: !mine && city.id === me.city_id ? distanceKm(me, h) : null, tone: mine ? "gold" : partner ? "brand" : "muted",
      state: mine ? { text: t("فندقك", "Your hotel"), tone: "gold" } : partner ? { text: t("شريك لك", "Your partner"), tone: "good" } : { text: h.pstatus === "pending" ? t("دعوة معلقة", "Invitation pending") : t("ليس شريكًا بعد", "Not a partner yet"), tone: "neutral" },
      note: mine ? undefined : h.accepting ? t("يستقبل الإحالات. يؤكد الفندق توفّر الغرف عند كل طلب.", "Accepts referrals. The hotel confirms its rooms on each request.") : t("لا يستقبل إحالات الآن.", "Not accepting referrals right now."),
      href: mine ? "/app/profile" : `/app/partners/${h.id}`, cta: mine ? t("ملف فندقك", "Your hotel profile") : partner ? t("صفحة الشريك", "Partner page") : t("التفاصيل ودعوة للشراكة", "Details and invitation") };
  });
  return (
    <>
      <PageHead title={t("خريطة الفنادق", "Hotel map")} hint={t(`${count(spots.length, "hotel", "ar")} في ${city.name_ar}. اضغط على السعر لعرض الفندق.`, `${count(spots.length, "hotel", "en")} in ${city.name_en}. Press a price to see the hotel.`)}>{can(a, "referral.create") && <LinkButton href="/app/referrals/new">{t("إحالة جديدة", "New referral")}</LinkButton>}</PageHead>
      {cities.length > 1 && <nav aria-label={t("المدينة", "City")} className="mb-4 flex flex-wrap gap-2.5">{cities.map((c) => <LinkButton key={c.id} size="sm" variant={c.id === city.id ? "primary" : "secondary"} href={`/app/map?city=${c.id}`}>{n(c)}</LinkButton>)}</nav>}
      <HotelMap key={city.id} spots={spots} height={560} />
      <p className="mt-4 text-sm text-muted">{t("الأسعار هي أقل سعر مسجل لغرفة في الليلة، وليست عرضًا ولا تأكيدًا للتوفّر.", "Prices are each hotel's lowest registered room price per night. They are not an offer or a sign of availability.")}</p>
    </>
  );
}

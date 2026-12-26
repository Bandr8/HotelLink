import { HotelDecision, HotelFacts } from "@/components/admin-hotel";
import { Badge, Card, CardHead, Empty, PageHead } from "@/components/ui";
import { count, dateTime, money, sep } from "@/core/format";
import { adminPage } from "@/server/web";
export const metadata = { title: "توثيق الفنادق" };
export default async function Verification() {
  const { d, t, lang, n } = await adminPage("admin.hotels");
  const rows = await d.query("select h.*, c.name_ar city_ar, c.name_en city_en, nb.name_ar hood_ar, nb.name_en hood_en from hotels h join cities c on c.id=h.city_id join neighborhoods nb on nb.id=h.neighborhood_id where h.status='pending' order by h.created_at");
  const rooms = await d.query("select * from room_types where hotel_id=any($1::uuid[])", [rows.map((r) => r.id)]);
  return (
    <><PageHead title={t("توثيق الفنادق", "Hotel verification")} hint={t("لا يدخل أي فندق الشبكة قبل موافقتك.", "No hotel joins the network before you approve it.")} />
      {rows.length ? <div className="space-y-5">{rows.map((h) => <Card key={h.id}><CardHead title={<span className="flex items-center gap-2">{n(h)}{h.is_demo && <Badge tone="wait">{t("تجريبي", "Demo")}</Badge>}</span>} hint={t(`وصل ${dateTime(h.created_at, lang)}`, `Received ${dateTime(h.created_at, lang)}`)}><HotelDecision h={h} /></CardHead><div><HotelFacts h={h} /><p className="px-5 py-3 text-sm text-muted">{rooms.filter((r) => r.hotel_id === h.id).map((r) => `${n(r)} (${count(r.total_rooms, "room", lang)}${sep(lang)}${money(r.base_price, lang)})`).join(" · ")}</p></div></Card>)}</div>
        : <Card><Empty title={t("لا طلبات تنتظر", "Nothing waiting")}>{t("سيصلك إشعار عند تسجيل فندق جديد.", "You will be notified when a hotel registers.")}</Empty></Card>}</>
  );
}

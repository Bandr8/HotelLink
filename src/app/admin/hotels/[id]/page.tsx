import { notFound } from "next/navigation";
import { hotelAdminEdit, userActive } from "@/app/actions";
import { ActButton, ActionForm, Field, Select, Submit } from "@/components/client";
import { HotelDecision, HotelFacts } from "@/components/admin-hotel";
import { LockedNote } from "@/components/locked";
import { Badge, Card, CardHead, Note, PageHead, Status } from "@/components/ui";
import { count, dateTime, money, sep } from "@/core/format";
import { CATEGORIES } from "@/core/labels";
import { can, isUuid } from "@/server/core";
import { visitor } from "@/server/lock";
import { adminPage } from "@/server/web";
export default async function Hotel({ params }: { params: Promise<{ id: string }> }) {
  const { a, d, t, lang, n } = await adminPage();
  const { id } = await params;
  const h = isUuid(id) && (await d.one("select h.*, c.name_ar city_ar, c.name_en city_en, nb.name_ar hood_ar, nb.name_en hood_en from hotels h join cities c on c.id=h.city_id join neighborhoods nb on nb.id=h.neighborhood_id where h.id=$1", [id]));
  if (!h) notFound();
  const [staff, rooms, partners, open] = await Promise.all([d.query("select u.id, u.name, u.email, u.is_active, r.name_ar, r.name_en from hotel_users m join users u on u.id=m.user_id join roles r on r.id=m.role_id where m.hotel_id=$1 order by m.created_at", [id]), d.query("select * from room_types where hotel_id=$1 and is_active", [id]), d.query("select p.id, p.status, x.name_ar, x.name_en, p.created_at from hotel_partnerships p join hotels x on x.id=case when p.hotel_a=$1 then p.hotel_b else p.hotel_a end where $1::uuid in (p.hotel_a,p.hotel_b) order by p.created_at desc", [id]), d.one("select count(*) n from bookings where receiving_hotel_id=$1 and status in ('paid','confirmed')", [id])]);
  const hide = visitor(a) && !h.is_demo, edit = can(a, "admin.hotels"), users = can(a, "admin.settings");
  return (
    <><PageHead crumb={[["/admin/hotels", t("الفنادق", "Hotels")], h.code]} title={<span className="flex flex-wrap items-center gap-3">{n(h)}<Status of="hotel" value={h.status} lang={lang} />{h.is_demo && <Badge tone="wait">{t("تجريبي", "Demo")}</Badge>}</span>}>{edit && <HotelDecision h={h} />}</PageHead>
      <LockedNote />
      {h.status_reason && <Note tone="bad" className="mb-5">{h.status_reason}</Note>}{h.status === "suspended" && open.n > 0 && <Note tone="wait" className="mb-5">{t(`لدى الفندق ${count(open.n, "booking", lang)} قائمة تحتاج قرارك.`, `This hotel still has ${count(open.n, "booking", lang)} that need your decision.`)}</Note>}
      <div className="space-y-5"><Card><CardHead title={t("البيانات", "Details")} /><div><HotelFacts h={h} /><p className="px-5 py-3 text-sm text-muted">{rooms.map((r) => `${n(r)} (${count(r.total_rooms, "room", lang)}${sep(lang)}${money(r.base_price, lang)})`).join(" · ")}</p></div></Card>
        {edit && !hide && <Card><CardHead title={t("تعديل البيانات الموثقة", "Edit verified details")} /><ActionForm action={hotelAdminEdit.bind(null, id)} className="sheet flush [&>button]:m-3 sm:grid-cols-2 lg:grid-cols-3"><Field label={t("الاسم بالعربية", "Arabic name")} name="name_ar" dir="rtl" required defaultValue={h.name_ar} /><Field label={t("الاسم بالإنجليزية", "English name")} name="name_en" dir="ltr" required defaultValue={h.name_en} /><Field label={t("الترخيص السياحي", "Tourism licence")} name="tourism_license" dir="ltr" required defaultValue={h.tourism_license} /><Field label={t("النوع", "Type")} name="category"><Select name="category" defaultValue={h.category} options={Object.entries(CATEGORIES).map(([k, x]) => [k, x[lang]])} /></Field><Field label={t("التصنيف", "Rating")} name="stars"><Select name="stars" defaultValue={h.stars} options={[1, 2, 3, 4, 5].map((x) => [x, count(x, "star", lang)])} /></Field><Submit>{t("حفظ", "Save")}</Submit></ActionForm></Card>}
        <div className="grid items-start gap-5 lg:grid-cols-2"><Card><CardHead title={t("المستخدمون", "Users")} /><ul className="divide-y divide-line">{staff.map((u) => <li key={u.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm"><span className="flex-1"><b className="font-medium">{hide ? t("حساب محجوب", "Hidden account") : u.name}</b>{!hide && <bdi dir="ltr" className="block text-muted">{u.email}</bdi>}</span><Badge>{n(u)}</Badge>{users && <ActButton size="sm" variant="ghost" action={userActive.bind(null, u.id, !u.is_active)}>{u.is_active ? t("إيقاف", "Disable") : t("تفعيل", "Enable")}</ActButton>}</li>)}</ul></Card>
          <Card><CardHead title={t("الشراكات", "Partnerships")} /><ul className="divide-y divide-line">{partners.map((p) => <li key={p.id} className="flex items-center gap-3 px-5 py-3 text-sm"><span className="flex-1 font-medium">{n(p)}</span><span className="text-muted">{dateTime(p.created_at, lang)}</span><Status of="partnership" value={p.status} lang={lang} /></li>)}{!partners.length && <li className="px-5 py-5 text-sm text-muted">{t("لا شراكات.", "No partnerships.")}</li>}</ul></Card></div></div></>
  );
}

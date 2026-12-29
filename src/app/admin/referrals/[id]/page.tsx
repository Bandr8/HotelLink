import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardHead, Facts, KeyTag, PageHead, Status } from "@/components/ui";
import { count, dateTime, day, money, num, sep } from "@/core/format";
import { offerState } from "@/core/labels";
import { isUuid } from "@/server/core";
import { referralOffers, referralRecipients } from "@/server/referrals";
import { adminPage } from "@/server/web";
export default async function Referral({ params }: { params: Promise<{ id: string }> }) {
  const { d, t, lang, n } = await adminPage();
  const { id } = await params;
  const r = isUuid(id) && (await d.one("select r.*, h.name_ar, h.name_en, c.name_ar city_ar, c.name_en city_en from referral_requests r join hotels h on h.id=r.hotel_id join cities c on c.id=r.city_id where r.id=$1 and r.status<>'draft'", [id]));
  if (!r) notFound();
  const [rec, offers, bookings, log] = await Promise.all([referralRecipients(d, id), referralOffers(d, id), d.query("select id, code, status, total from bookings where referral_id=$1 order by created_at desc", [id]), d.query("select * from audit_logs where entity='referral' and entity_id=$1 order by id desc limit 30", [id])]);
  return (
    <><PageHead crumb={[["/admin/referrals", t("الإحالات والعروض", "Referrals and offers")], t(`طلب ${r.code}`, `Request ${r.code}`)]} title={<span className="flex flex-wrap items-center gap-3">{t("إحالة من", "Referral from")} {n(r)}<Status of="referral" value={r.status} lang={lang} /></span>} />
      <div className="space-y-5"><Card><Facts className="lg:grid-cols-4" items={[[t("الوصول", "Check-in"), day(r.check_in, lang)], [t("المغادرة", "Check-out"), day(r.check_out, lang)], [t("العدد", "Party"), `${count(r.rooms, "room", lang)}${sep(lang)}${count(r.guests_count, "guest", lang)}`], [t("الميزانية لليلة", "Budget per night"), money(r.budget, lang)], [t("المدينة", "City"), n(r, "city")], [t("النطاق", "Radius"), `${r.radius_km} ${t("كم", "km")}`], [t("الإرسال", "Dispatch"), r.match_mode === "auto" ? t("تلقائي", "Automatic") : t("يدوي", "Manual")], [t("أُنشئت", "Created"), dateTime(r.created_at, lang)]]} /></Card>
        {bookings.length > 0 && <Card><CardHead title={t("الحجوزات", "Bookings")} /><ul className="divide-y divide-line">{bookings.map((b) => <li key={b.id} className="flex items-center gap-4 px-5 py-3"><Link href={`/admin/bookings/${b.id}`}><KeyTag code={b.code} /></Link><span className="flex-1">{money(b.total, lang)}</span><Status of="booking" value={b.status} lang={lang} /></li>)}</ul></Card>}
        <Card className="overflow-hidden"><CardHead title={t("الفنادق والعروض", "Hotels and offers")} /><div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الفندق", "Hotel")}</th><th>{t("المسافة", "Distance")}</th><th>{t("التوافق", "Match")}</th><th>{t("الرد", "Response")}</th><th>{t("العرض", "Offer")}</th></tr></thead><tbody>{rec.map((x) => <tr key={x.id}><td className="font-medium">{n(x)}</td><td>{num(x.distance_km, lang, 1)} {t("كم", "km")}</td><td className="num">{x.score}</td><td><Status of="recipient" value={x.status} lang={lang} /></td><td>{offers.filter((o) => o.hotel_id === x.hotel_id).map((o) => <span key={o.id} className="flex items-center gap-2 whitespace-nowrap">{money(o.guest_total, lang)}<Status of="offer" value={offerState(o as any)} lang={lang} /></span>)}</td></tr>)}</tbody></table></div></Card>
        <Card><CardHead title={t("السجل", "Log")} /><ul className="space-y-2 p-5 text-sm">{log.map((l) => <li key={l.id} className="flex justify-between gap-4"><span><bdi dir="ltr">{l.action}</bdi>{sep(lang)}{l.actor_name}</span><time className="text-muted">{dateTime(l.created_at, lang)}</time></li>)}{!log.length && <li className="text-muted">{t("لا أحداث مسجلة.", "No events recorded.")}</li>}</ul></Card></div></>
  );
}

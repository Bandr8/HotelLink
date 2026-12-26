import { partnershipEnd } from "@/app/actions";
import { Confirm } from "@/components/client";
import { Card, PageHead, Status } from "@/components/ui";
import { day, money, num } from "@/core/format";
import { can } from "@/server/core";
import { adminPage } from "@/server/web";
export const metadata = { title: "الشراكات" };
export default async function Partnerships() {
  const { a, d, t, lang } = await adminPage();
  const rows = await d.query(`select p.id, p.status, (p.created_at at time zone 'Asia/Riyadh')::date::text since, x.name_${lang} a, y.name_${lang} b, count(c.id) n, coalesce(sum(c.booking_amount),0)::bigint v from hotel_partnerships p join hotels x on x.id=p.hotel_a join hotels y on y.id=p.hotel_b left join commissions c on c.status<>'cancelled' and c.kind='referral' and ((c.referring_hotel_id=p.hotel_a and c.receiving_hotel_id=p.hotel_b) or (c.referring_hotel_id=p.hotel_b and c.receiving_hotel_id=p.hotel_a)) group by p.id, x.id, y.id order by count(c.id) desc, p.created_at desc limit 300`);
  return <><PageHead title={t("الشراكات", "Partnerships")} /><Card className="overflow-hidden"><div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الفندقان", "Hotels")}</th><th>{t("منذ", "Since")}</th><th>{t("الحجوزات", "Bookings")}</th><th>{t("قيمتها", "Value")}</th><th>{t("الحالة", "Status")}</th><th /></tr></thead><tbody>{rows.map((p) => <tr key={p.id}><td className="font-medium">{p.a}<span className="block">{p.b}</span></td><td>{day(p.since, lang)}</td><td className="num">{num(p.n, lang)}</td><td>{money(p.v, lang)}</td><td><Status of="partnership" value={p.status} lang={lang} /></td><td>{can(a, "admin.hotels") && ["active", "pending"].includes(p.status) && <Confirm action={partnershipEnd.bind(null, p.id)} label={t("إنهاء", "End")} variant="ghost" danger title={t("إنهاء هذه الشراكة؟", "End this partnership?")} description={t("يُبلغ الفندقان، ولا تتأثر الحجوزات القائمة.", "Both hotels are told. Existing bookings are not affected.")} confirm={t("إنهاء الشراكة", "End partnership")} />}</td></tr>)}</tbody></table></div></Card></>;
}

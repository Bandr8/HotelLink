import { referralSave } from "@/app/actions";
import { ReferralForm } from "@/components/referral-form";
import { PageHead } from "@/components/ui";
import { today } from "@/core/dates";
import { getReferral } from "@/server/referrals";
import { LOCKED } from "@/server/lock";
import { hotelPage, or404, str, type SP } from "@/server/web";
export const metadata = { title: "إحالة جديدة" };
export default async function New({ searchParams }: { searchParams: SP }) {
  const { a, d, t } = await hotelPage("referral.create");
  const id = str((await searchParams).draft) || null;
  const draft = id ? await or404(getReferral(d, a.hotelId, id)) : null;
  const [cities, hoods, me] = await Promise.all([d.query("select * from cities order by id <> 'riyadh', name_en"), d.query("select * from neighborhoods order by name_en"), d.one("select h.city_id, h.neighborhood_id, h.stars, p.max_radius_km from hotels h join hotel_preferences p on p.hotel_id=h.id where h.id=$1", [a.hotelId])]);
  return <><PageHead title={t("إحالة سريعة", "Quick referral")} hint={t("سجّل رقم الضيف وتفاصيل الإقامة، ثم اطلب العروض من الفنادق المناسبة وأرسل للضيف أفضلها.", "Enter the guest's number and the stay, ask matching hotels for offers, then send the guest the best ones.")} />
    <ReferralForm action={referralSave.bind(null, draft?.status === "draft" ? id : null)} cities={cities} hoods={hoods} me={me} draft={draft} sample={LOCKED()} today={today()} /></>;
}

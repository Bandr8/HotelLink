import { redirect } from "next/navigation";
import { offerSave } from "@/app/actions";
import { OfferForm } from "@/components/offer-form";
import { Note, PageHead } from "@/components/ui";
import { AppError, getSettings } from "@/server/core";
import { findAgreement, freeRooms, termsOf } from "@/server/offers";
import { getIncoming } from "@/server/referrals";
import { hotelPage, or404, str, type SP } from "@/server/web";
export const metadata = { title: "تقديم عرض سعر" };
export default async function Offer({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { a, d, t, n } = await hotelPage("offer.manage");
  const { id } = await params, sp = await searchParams;
  const r = await or404(getIncoming(d, a.hotelId, id));
  const [offers, types, s, me] = await Promise.all([
    d.query("select o.*, ac.mode from hotel_offers o join availability_confirmations ac on ac.id=o.availability_id where o.referral_id=$1 and o.hotel_id=$2", [id, a.hotelId]),
    d.query("select * from room_types where hotel_id=$1 and is_active order by base_price", [a.hotelId]), getSettings(d), d.one("select h.amenities, p.default_offer_hours from hotels h join hotel_preferences p on p.hotel_id=h.id where h.id=$1", [a.hotelId])]);
  const edit = offers.find((o) => o.id === str(sp.edit) && o.status === "active");
  const open = ["searching", "offers_received", "sent_to_guest"].includes(r.referral_status) && !["closed", "declined"].includes(r.status);
  if (!open || (!edit && new Date(r.offers_deadline) < new Date())) redirect(`/app/inbox/${id}`);
  let terms = null, problem = "";
  try { terms = termsOf(await findAgreement(d, r.sender_id, a.hotelId!)); } catch (e) { if (e instanceof AppError) problem = t(e.ar, e.en); else throw e; }
  const rooms = await Promise.all(types.map(async (x) => ({ ...x, free: await freeRooms(d, x.id, r.check_in, r.check_out, edit?.availability_id ?? null) })));
  return (
    <>
      <PageHead crumb={[["/app/inbox", t("الإحالات الواردة", "Incoming referrals")], [`/app/inbox/${id}`, t(`طلب ${r.code}`, `Request ${r.code}`)]]} title={edit ? t("تعديل العرض", "Edit the offer") : t("تقديم عرض سعر", "Make an offer")} hint={t("حدّد سعر الغرفة لليلة الواحدة. يظهر لك صافي دخل الفندق قبل إرسال العرض.", "Set the price of a room per night. You see what your hotel keeps before you send it.")} />
      {problem ? <Note tone="bad">{problem}</Note> : <OfferForm key={edit?.id ?? "new"} action={offerSave.bind(null, id, edit?.id ?? null)} rooms={rooms as any} r={{ id, hotel: n(r)!, check_in: r.check_in, check_out: r.check_out, rooms: r.rooms, nights: r.nights, guests: r.guests_count, budget: r.budget * r.nights * (r.budget_basis === "per_room" ? r.rooms : 1) }} terms={terms!} vatBps={s.vat_rate_bps} hours={me.default_offer_hours} amenities={me.amenities} offer={edit} />}
    </>
  );
}

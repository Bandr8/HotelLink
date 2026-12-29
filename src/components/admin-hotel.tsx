import { sep } from "@/core/format";
import { hotelDecide } from "@/app/actions";
import { visitor } from "@/server/lock";
import { currentActor, getT } from "@/server/web";
import { Confirm } from "./client";
import { Facts, Stars } from "./ui";
import { AMENITIES, CATEGORIES } from "@/core/labels";
export async function HotelFacts({ h }: { h: any }) {
  const { t, lang, n } = await getT(), a = await currentActor();
  // A visitor of the public demo may register a real hotel by mistake, so other visitors do not see who is behind it.
  if (a && visitor(a) && !h.is_demo) return <p className="px-5 py-4 text-sm text-muted">{t("سجّل هذا الفندق أحد الزوار، فبياناته محجوبة في نسخة العرض العامة.", "A visitor registered this hotel, so its details are hidden in the public demo.")}</p>;
  const L = (x: string) => <bdi dir="ltr">{x}</bdi>;
  return <Facts className="lg:grid-cols-3" items={[[t("السجل التجاري", "Commercial registration"), L(h.cr_number)], [t("الترخيص السياحي", "Tourism licence"), L(h.tourism_license)], [t("النوع والتصنيف", "Type and rating"), <span key="s" className="flex gap-2">{CATEGORIES[h.category][lang]} <Stars n={h.stars} lang={lang} /></span>], [t("الموقع", "Location"), `${n(h, "hood")}${sep(lang)}${n(h, "city")}`], [t("العنوان", "Address"), h.address], [t("الإحداثيات", "Coordinates"), <a key="m" className="underline underline-offset-4" target="_blank" rel="noreferrer" dir="ltr" href={`https://www.google.com/maps/search/?api=1&query=${h.lat},${h.lng}`}>{h.lat}, {h.lng}</a>], [t("الممثل المفوض", "Representative"), `${h.rep_name}${sep(lang)}${h.rep_title}`], [t("جوال الممثل", "Representative's mobile"), L(h.rep_phone)], [t("هاتف الفندق", "Hotel phone"), L(h.phone)], [t("البريد", "Email"), L(h.email)], h.website && [t("الموقع الإلكتروني", "Website"), L(h.website)], [t("الخدمات", "Amenities"), h.amenities.map((k: string) => AMENITIES[k][lang]).join(sep(lang)) || "–"]]} />;
}
export async function HotelDecision({ h }: { h: any }) {
  const { t, n } = await getT(), a = await currentActor();
  if (a && visitor(a) && !(h.is_demo && h.status === "pending")) return null;
  const reason = <textarea name="reason" required minLength={5} maxLength={500} rows={3} className="field" aria-label={t("السبب", "Reason")} placeholder={t("السبب الذي سيراه الفندق", "The reason the hotel will see")} />;
  return <>
    {h.status !== "verified" && <Confirm size="md" variant="primary" action={hotelDecide.bind(null, h.id, "verified")} label={h.status === "suspended" ? t("رفع التعليق", "Lift suspension") : t("توثيق الفندق", "Verify hotel")} title={t(`توثيق ${n(h)}؟`, `Verify ${n(h)}?`)} description={t("تأكد أن رقم السجل والترخيص صحيحان وساريان وأن التصنيف مطابق للترخيص. لا تتحقق المنصة منها آليًا.", "Check that the registration and licence are valid and current, and that the rating matches the licence. The platform does not verify these automatically.")} confirm={t("نعم، تحققت", "Yes, I checked")} />}
    {h.status === "pending" && <Confirm size="md" variant="outlineDanger" danger action={hotelDecide.bind(null, h.id, "rejected")} label={t("رفض", "Reject")} title={t("رفض الطلب؟", "Reject this application?")} confirm={t("رفض الطلب", "Reject application")}>{reason}</Confirm>}
    {h.status === "verified" && <Confirm size="md" variant="outlineDanger" danger action={hotelDecide.bind(null, h.id, "suspended")} label={t("تعليق الحساب", "Suspend")} title={t("تعليق الفندق؟", "Suspend this hotel?")} description={t("تُسحب عروضه السارية وتتوقف روابط ضيوفه. الحجوزات المؤكدة تبقى وتحتاج مراجعتك.", "Its active offers are withdrawn and its guest links stop. Confirmed bookings remain and need your review.")} confirm={t("تعليق", "Suspend")}>{reason}</Confirm>}
  </>;
}

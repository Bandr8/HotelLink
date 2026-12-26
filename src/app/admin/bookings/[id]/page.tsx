import { notFound } from "next/navigation";
import { adminBookingCancel } from "@/app/actions";
import { Confirm } from "@/components/client";
import { BookingDetail, loadBooking } from "@/components/booking-detail";
import { KeyTag, PageHead, Status } from "@/components/ui";
import { money } from "@/core/format";
import { can, isUuid } from "@/server/core";
import { adminPage } from "@/server/web";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { a, d, t, lang } = await adminPage();
  const { id } = await params;
  const data = isUuid(id) ? await loadBooking(d, id, null) : null;
  if (!data) notFound();
  const { b } = data;
  return <><PageHead title={<span className="flex flex-wrap items-center gap-3">{t("الحجز", "Booking")}<KeyTag code={b.code} /><Status of="booking" value={b.status} lang={lang} /></span>} hint={money(b.total, lang)}>{can(a, "admin.refunds") && ["awaiting_payment", "pending_availability", "paid", "confirmed", "completed"].includes(b.status) && <Confirm size="md" action={adminBookingCancel.bind(null, id)} variant="outlineDanger" danger label={t("إلغاء واسترداد كامل", "Cancel and refund in full")} title={t("إلغاء الحجز بقرار من المنصة؟", "Cancel by platform decision?")} description={t("يُسترد المبلغ كاملًا وتُلغى العمولة. إن كانت قد سُوّيت، يُنشأ قيد عكسي مساوٍ لها.", "The guest is refunded in full and the commission is cancelled. If it was already settled, an equal reversal is recorded.")} confirm={t("إلغاء واسترداد", "Cancel and refund")}><textarea name="reason" required minLength={5} maxLength={300} rows={2} className="field" placeholder={t("السبب", "Reason")} /></Confirm>}</PageHead><BookingDetail data={data} finance contact={can(a, "admin.refunds")} /></>;
}

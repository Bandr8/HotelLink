"use client";
import { Chat, External } from "./icons";
import { CopyButton, useT } from "./client";
import { Button } from "./ui";
import { count } from "@/core/format";
export function SharePanel({ url, qr, phone, guest, from, hotel, offers = 1 }: { url: string; qr: string; phone: string; guest: string; from: string; hotel: string; offers?: number }) {
  const { t } = useT();
  const text = offers > 1 ? t(`أهلًا${guest ? ` ${guest}` : ""}، رشّح لك ${from} ${offers === 2 ? "عرضين" : count(offers, "offer", "ar")} لإقامتك. قارن بينها، واختر ما يناسبك، ثم أكّد الحجز وادفع من الرابط: ${url}`, `Hello${guest ? ` ${guest}` : ""}, ${from} has ${count(offers, "offer", "en")} for your stay. Compare them, choose one, then book and pay from this link: ${url}`) : t(`أهلًا${guest ? ` ${guest}` : ""}، رشّح لك ${from} إقامة في ${hotel}. راجع التفاصيل وأكّد الحجز وادفع من الرابط: ${url}`, `Hello${guest ? ` ${guest}` : ""}, ${from} recommends a stay at ${hotel}. Review it, book and pay from this link: ${url}`);
  return (
    <div className="grid gap-6 px-5 py-5 sm:grid-cols-[1fr_auto] sm:px-6">
      <div className="min-w-0 space-y-4">
        <dl className="space-y-1.5"><div className="flex justify-between gap-4"><dt className="text-muted">{t("المستلم", "Recipient")}</dt><dd className="font-bold">{guest || t("الضيف", "Guest")}</dd></div><div className="flex justify-between gap-4"><dt className="text-muted">{t("رقم الجوال", "Mobile")}</dt><dd className="font-bold"><bdi dir="ltr">{phone}</bdi></dd></div></dl>
        <Button asChild size="lg" className="w-full"><a target="_blank" rel="noreferrer" href={`https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`}><Chat />{t("إرسال الرابط عبر واتساب", "Send the link on WhatsApp")}</a></Button>
        <p className="text-sm text-muted">{t("يفتح واتساب رسالة جاهزة ترسلها أنت، ولا ترسل المنصة شيئًا تلقائيًا.", "WhatsApp opens with a ready message for you to send. The platform sends nothing by itself.")}</p>
        <input readOnly dir="ltr" aria-label={t("رابط الضيف", "Guest link")} value={url} onFocus={(e) => e.target.select()} className="field text-sm" />
        <div className="flex flex-wrap gap-2.5"><CopyButton text={url} label={t("نسخ الرابط", "Copy link")} size="sm" /><Button asChild size="sm" variant="secondary"><a target="_blank" rel="noreferrer" href={url}><External />{t("فتح رابط الضيف", "Open the guest link")}</a></Button></div>
      </div>
      <figure className="text-center max-sm:hidden"><img src={qr} alt={t("رمز رابط الضيف", "QR code for the guest link")} className="size-40 border-[1.5px] border-line-strong p-1" /><figcaption className="mt-1.5 text-sm text-muted">{t("أو يمسحه الضيف بجواله", "Or let the guest scan it")}</figcaption></figure>
    </div>
  );
}

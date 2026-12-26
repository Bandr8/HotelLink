"use client";
import { Chat, External } from "./icons";
import { CopyButton, useT } from "./client";
import { Button } from "./ui";
export function SharePanel({ url, qr, phone, guest }: { url: string; qr: string; phone: string; guest: string }) {
  const { t } = useT();
  const text = t(`أهلًا ${guest}، هذه خيارات إقامتك. اختر وادفع من الرابط: ${url}`, `Hello ${guest}, here are your stay options. Choose and pay from this link: ${url}`);
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <img src={qr} alt={t("رمز رابط الضيف", "QR code for the guest link")} className="size-36 border-[1.5px] border-line-strong p-1" />
      <div className="min-w-0 flex-1 space-y-3"><input readOnly dir="ltr" aria-label={t("رابط الضيف", "Guest link")} value={url} onFocus={(e) => e.target.select()} className="field text-sm" />
        <div className="flex flex-wrap gap-2"><CopyButton text={url} label={t("نسخ الرابط", "Copy link")} size="sm" /><Button asChild size="sm" variant="secondary"><a target="_blank" rel="noreferrer" href={`https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`}><Chat />{t("فتح واتساب", "Open WhatsApp")}</a></Button><Button asChild size="sm" variant="ghost"><a target="_blank" rel="noreferrer" href={url}><External />{t("معاينة", "Preview")}</a></Button></div>
        <p className="text-xs text-muted">{t("واتساب يفتح رسالة جاهزة ترسلها أنت. لا ترسل المنصة رسائل تلقائيًا.", "WhatsApp opens a ready message for you to send. The platform does not send it for you.")}</p></div>
    </div>
  );
}

import { notFound, redirect } from "next/navigation";
import { sandboxPay } from "@/app/actions";
import { ActionForm, Submit } from "@/components/client";
import { LinkButton } from "@/components/ui";
import { money } from "@/core/format";
import { linkToken } from "@/server/links";
import { SANDBOX_CARDS } from "@/server/payments";
import { getDb, getT } from "@/server/web";
export const metadata = { title: "دفع تجريبي", robots: { index: false } };
export default async function Sandbox({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const { t, lang } = await getT();
  const d = await getDb();
  const p = await d.one("select p.*, b.code, l.id link_id from payments p join bookings b on b.id=p.booking_id left join booking_links l on l.referral_id=b.referral_id and l.revoked_at is null where p.provider='sandbox' and p.checkout_ref=$1", [ref]);
  if (!p) notFound();
  const back = p.link_id ? `/b/${await linkToken(d, p.link_id)}` : "/";
  if (p.status !== "initiated") redirect(back);
  const names: Record<string, string> = { success_mada: t("مدى: عملية ناجحة", "mada: succeeds"), success_visa: t("Visa: عملية ناجحة", "Visa: succeeds"), declined: t("Visa: البطاقة مرفوضة", "Visa: card declined"), insufficient: t("مدى: الرصيد غير كافٍ", "mada: insufficient funds") };
  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <div className="border-[1.5px] border-brand">
      <div className="border-b-[3px] border-dashed border-wait bg-wait-tint px-5 py-4 text-wait"><h1 className="text-2xl text-wait">{t("بوابة دفع تجريبية", "Test payment gateway")}</h1><p className="text-sm">{t("لا تُدخل بيانات بطاقة حقيقية. لن يُخصم أي مبلغ.", "No real card details. Nothing is charged.")}</p></div>
      <div className="p-5">
        <p className="text-sm text-muted">{t("المبلغ المستحق للحجز", "Amount due for booking")} <bdi dir="ltr">{p.code}</bdi></p>
        <p className="mb-5 font-display text-4xl leading-tight font-bold">{money(p.amount, lang)}</p>
        <ActionForm action={sandboxPay.bind(null, ref)}>
          <fieldset><legend className="mb-2 font-medium text-brand">{t("اختر بطاقة تجريبية", "Choose a test card")}</legend>
            {Object.entries(SANDBOX_CARDS).map(([k, c], i) => <label key={k} className="-mt-(--rule) flex min-h-14 cursor-pointer items-center gap-3 border-[1.5px] border-line-strong px-4 font-medium has-checked:bg-brand-tint has-focus-visible:relative has-focus-visible:outline-3 has-focus-visible:outline-serial"><input type="radio" name="card" value={k} defaultChecked={!i} /><span className="flex-1">{names[k]}</span><bdi dir="ltr" className="num text-sm text-muted">•••• {c.last4}</bdi></label>)}
          </fieldset>
          <Submit size="lg" className="mt-5 w-full">{t("تنفيذ الدفع التجريبي", "Run test payment")}</Submit>
        </ActionForm>
        <LinkButton href={back} variant="ghost" className="mt-2 w-full">{t("رجوع", "Go back")}</LinkButton>
      </div>
      </div>
    </main>
  );
}

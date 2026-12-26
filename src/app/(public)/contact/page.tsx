import { contactAction } from "@/app/actions";
import { ActionForm, Field, Submit } from "@/components/client";
import { PageHead } from "@/components/ui";
import { getT } from "@/server/web";
export const metadata = { title: "تواصل معنا" };
export default async function Contact() {
  const { t } = await getT();
  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 sm:px-6">
      <PageHead title={t("تواصل معنا", "Contact us")} hint={t("اسأل عن الانضمام أو الشراكة أو طلب عرض مباشر لفريقك.", "Ask about joining, partnering, or a live demo for your team.")} />
        <ActionForm action={contactAction} reset><div className="sheet">
          <Field label={t("الاسم", "Name")} name="name" required autoComplete="name" />
          <Field label={t("البريد الإلكتروني", "Email")} name="email" type="email" dir="ltr" required autoComplete="email" />
          <Field label={t("اسم الفندق أو الجهة", "Hotel or organisation")} name="hotel" autoComplete="organization" />
          <Field label={t("الرسالة", "Message")} name="message" required><textarea id="f-message" name="message" required minLength={10} rows={5} className="field" /></Field></div>
          <Submit size="lg" className="mt-3 w-full">{t("إرسال الرسالة", "Send message")}</Submit>
        </ActionForm>
    </div>
  );
}

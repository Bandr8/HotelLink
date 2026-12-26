import { passwordAction } from "@/app/actions";
import { ActionForm, Field, Submit } from "./client";
import { getT } from "@/server/web";
export async function PasswordForm() {
  const { t } = await getT();
  return <ActionForm action={passwordAction} reset className="space-y-4">
    <Field label={t("كلمة المرور الحالية", "Current password")} name="current" type="password" dir="ltr" required autoComplete="current-password" />
    <Field label={t("كلمة المرور الجديدة", "New password")} name="next" type="password" dir="ltr" minLength={10} required autoComplete="new-password" hint={t("10 خانات على الأقل", "At least 10 characters")} />
    <Field label={t("أعد كتابتها", "Repeat it")} name="again" type="password" dir="ltr" minLength={10} required autoComplete="new-password" />
    <Submit>{t("تغيير كلمة المرور", "Change password")}</Submit>
  </ActionForm>;
}

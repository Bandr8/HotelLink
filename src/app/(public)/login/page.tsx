import Link from "next/link";
import { redirect } from "next/navigation";
import { demoLogin, loginAction } from "@/app/actions";
import { ActButton, ActionForm, Field, Submit } from "@/components/client";
import { PageHead } from "@/components/ui";
import { currentActor, DEMO, getT } from "@/server/web";
import { DEMO_USERS } from "@/server/demo";
export const metadata = { title: "دخول الفنادق" };
export default async function Login() {
  const { t, lang } = await getT();
  const a = await currentActor();
  if (a) redirect(a.platform ? "/admin" : "/app");
  return (
    <div className="mx-auto max-w-lg px-4 pb-16">
      <PageHead title={t("دخول الفنادق", "Hotel login")} />
        <ActionForm action={loginAction}><div className="sheet">
          <Field label={t("البريد الإلكتروني", "Email")} name="email" type="email" dir="ltr" required autoComplete="username" />
          <Field label={t("كلمة المرور", "Password")} name="password" type="password" dir="ltr" required autoComplete="current-password" /></div>
          <Submit size="lg" className="mt-3 w-full">{t("دخول", "Sign in")}</Submit>
        </ActionForm>
      <p className="mt-4 text-center text-sm text-muted">{t("فندقك غير مسجل؟", "Hotel not registered?")} <Link href="/register" className="font-medium text-brand underline underline-offset-4">{t("سجّل الآن", "Register now")}</Link></p>
      {DEMO() && (
        <section className="mt-10 border-t-[1.5px] border-line-strong pt-5">
          <h2 className="text-xl">{t("دخول سريع لحسابات العرض", "One-click demo accounts")}</h2>
          <div className="sheet mt-3">
            {DEMO_USERS.map((u) => <ActButton key={u.key} action={demoLogin.bind(null, u.key)} variant="secondary" className="h-auto justify-between px-4 py-2.5 text-start whitespace-normal hover:bg-office hover:text-brand"><span>{u[lang]}</span><span className="text-xs font-normal">{lang === "ar" ? u.note_ar : u.note_en}</span></ActButton>)}
          </div>
        </section>
      )}
    </div>
  );
}

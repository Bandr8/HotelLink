import { registerAction } from "@/app/actions";
import { RegisterForm } from "@/components/register-form";
import { PageHead } from "@/components/ui";
import { getDb, getT } from "@/server/web";
export const metadata = { title: "تسجيل فندق" };
export default async function Register() {
  const { t } = await getT();
  const d = await getDb();
  const [cities, hoods] = await Promise.all([d.query("select * from cities order by id <> 'riyadh', name_en"), d.query("select * from neighborhoods order by name_en")]);
  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 sm:px-6">
      <PageHead title={t("سجّل فندقك", "Register your hotel")} hint={t("يراجع فريق المنصة السجل التجاري والترخيص قبل أن يشارك الفندق في الشبكة.", "The platform team checks your registration and licence before the hotel can join the network.")} />
      <RegisterForm action={registerAction} cities={cities} hoods={hoods} />
    </div>
  );
}

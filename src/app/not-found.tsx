import { Rosette } from "@/components/marks";
import { LinkButton, Logo } from "@/components/ui";
import { getT } from "@/server/web";
export default async function NotFound() {
  const { t } = await getT();
  return (
    <main className="relative grid min-h-dvh place-content-center overflow-hidden bg-refer px-5 py-10">
      <Rosette seed="404" className="absolute start-1/2 top-1/2 size-[52rem] -translate-y-1/2 text-brand opacity-25 ltr:-translate-x-1/3 rtl:translate-x-1/3" width={0.4} />
      <div className="relative max-w-xl"><Logo /><h1 className="mt-10 text-5xl sm:text-6xl">{t("لا يوجد سند بهذا العنوان", "No voucher at this address")}</h1><p className="mt-4 text-lg text-brand-deep">{t("الرابط غير صحيح، أو أنك لا تملك صلاحية فتحه.", "The link is wrong, or you do not have access to it.")}</p><LinkButton href="/" size="lg" className="mt-7">{t("إلى الصفحة الرئيسية", "Go to the home page")}</LinkButton></div>
    </main>
  );
}

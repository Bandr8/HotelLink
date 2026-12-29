import Link from "next/link";
import { Note } from "./ui";
import { LOCKED, visitor } from "@/server/lock";
import { currentActor, getT } from "@/server/web";
/** Says plainly, before anyone fills a form, that visitors of the public demo cannot save it. */
export async function LockedNote({ className = "mb-5" }: { className?: string }) {
  const a = await currentActor();
  if (!a || !visitor(a)) return null;
  const { t } = await getT();
  return <Note tone="wait" className={className}>{t("نسخة عرض عامة: تصفّح هذه الصفحة كما تشاء، والحفظ فيها موقوف لحسابات الزوار حتى تبقى البيانات سليمة للجميع.", "Public demo: look around as you like. Saving on this page is off for visitor accounts, so the data stays intact for everyone.")}</Note>;
}
/** One line above every page of the public demo. */
export async function DemoStrip() {
  if (!LOCKED()) return null;
  const { t } = await getT();
  return <p className="no-print bg-office px-4 py-1.5 text-center text-sm text-ink">{t("نسخة عرض عامة ببيانات افتراضية ودفع تجريبي. لا تكتب بيانات شخص حقيقي.", "Public demo with fictional data and simulated payments. Do not enter a real person's details.")} <Link href="/demo" className="font-bold text-brand underline underline-offset-4">{t("دليل العرض", "Demo guide")}</Link></p>;
}

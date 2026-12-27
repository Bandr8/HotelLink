import Link from "next/link";
import type { ReactNode } from "react";
import { LangToggle } from "@/components/client";
import { Mark } from "@/components/marks";
import { PublicMenu } from "@/components/public-menu";
import { LinkButton, Logo } from "@/components/ui";
import { currentActor, DEMO, getT } from "@/server/web";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const { t } = await getT();
  const a = await currentActor();
  const links: [string, string][] = [["/how-it-works", t("كيف تعمل", "How it works")], ["/about", t("عن المنصة", "About")], ["/contact", t("تواصل معنا", "Contact")]];
  if (DEMO()) links.push(["/demo", t("دليل العرض", "Demo guide")]);
  return (
    <div className="copy-refer flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex h-[4.6rem] max-w-7xl items-center gap-3 px-4 sm:gap-6 sm:px-6">
          <Link href="/" aria-label="NuzulLink" className="shrink-0"><Logo className="h-6 sm:h-7" /></Link>
          <nav className="ms-4 hidden gap-6 lg:flex">{links.map(([h, l]) => <Link key={h} href={h} className="py-2 font-medium text-brand decoration-[1.5px] underline-offset-[6px] hover:underline">{l}</Link>)}</nav>
          <div className="ms-auto flex items-center gap-1.5">
            <span className="hidden sm:block"><LangToggle /></span>
            {a ? <LinkButton size="sm" href={a.platform ? "/admin" : "/app"}>{t("لوحة التحكم", "Dashboard")}</LinkButton> : <>
              <LinkButton size="sm" variant="ghost" href="/login" className="max-sm:hidden">{t("دخول الفنادق", "Hotel login")}</LinkButton>
              <LinkButton size="sm" href="/register"><span className="max-sm:hidden">{t("سجّل فندقك", "Register your hotel")}</span><span className="sm:hidden">{t("سجّل فندقك", "Register")}</span></LinkButton></>}
            <PublicMenu links={a ? links : [["/login", t("دخول الفنادق", "Hotel login")], ...links]} />
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="relative overflow-hidden bg-brand-deep text-white">
        <div aria-hidden className="guilloche absolute inset-x-0 -bottom-24 h-72 text-brass/30" />
        <div className="relative mx-auto grid max-w-7xl gap-8 px-4 pt-14 pb-12 sm:px-6 md:grid-cols-[1fr_auto] md:items-end">
          <div><Mark tone="copies" className="h-16" /><p className="mt-5 max-w-md">{t("NuzulLink، شبكة إحالات بين الفنادق في السعودية. نسخة أولية للعرض.", "NuzulLink, a hotel-to-hotel referral network for Saudi Arabia. Demonstration MVP.")}</p></div>
          <nav className="flex flex-wrap gap-x-7 gap-y-2 font-medium">{[...links, ["/terms", t("الشروط", "Terms")], ["/privacy", t("الخصوصية", "Privacy")]].map(([h, l]) => <Link key={h} href={h} className="py-1 decoration-[1.5px] underline-offset-[6px] hover:underline">{l}</Link>)}</nav>
        </div>
      </footer>
    </div>
  );
}

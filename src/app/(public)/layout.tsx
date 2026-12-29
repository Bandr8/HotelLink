import Link from "next/link";
import type { ReactNode } from "react";
import { LangToggle } from "@/components/client";
import { Mark } from "@/components/marks";
import { PublicMenu } from "@/components/public-menu";
import { DemoStrip } from "@/components/locked";
import { LinkButton, Logo } from "@/components/ui";
import { currentActor, DEMO, getT } from "@/server/web";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const { t } = await getT();
  const a = await currentActor();
  const links: [string, string][] = [["/how-it-works", t("كيف تعمل", "How it works")], ["/about", t("عن المنصة", "About")], ["/contact", t("تواصل معنا", "Contact")]];
  if (DEMO()) links.push(["/demo", t("دليل العرض", "Demo guide")]);
  return (
    <div className="copy-refer flex min-h-dvh flex-col">
      <DemoStrip />
      <header className="sticky top-0 z-30 bg-refer lg:static">
        <div className="mx-auto flex h-16 max-w-[84.5rem] items-center gap-3 px-4 sm:gap-6 sm:px-6 lg:h-[4.9rem]">
          <Link href="/" aria-label="NuzulLink" className="shrink-0"><Logo className="h-7.5 sm:h-9.5" /></Link>
          <nav className="ms-10 hidden gap-12 lg:flex">{links.map(([h, l]) => <Link key={h} href={h} className="py-2 text-[1.03rem] font-bold text-brand decoration-[1.5px] underline-offset-[6px] hover:underline">{l}</Link>)}</nav>
          <div className="ms-auto flex items-center gap-1.5">
            <span className="hidden sm:block"><LangToggle /></span>
            {a ? <LinkButton size="sm" href={a.platform ? "/admin" : "/app"}>{t("لوحة التحكم", "Dashboard")}</LinkButton> : <>
              <LinkButton size="sm" variant="ghost" href="/login" className="no-underline hover:underline max-sm:hidden">{t("دخول الفنادق", "Hotel login")}</LinkButton>
              <LinkButton size="sm" href="/register"><span className="max-sm:hidden">{t("سجّل فندقك", "Register your hotel")}</span><span className="sm:hidden">{t("سجّل فندقك", "Register")}</span></LinkButton></>}
            <PublicMenu links={a ? links : [["/login", t("دخول الفنادق", "Hotel login")], ...links]} />
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="on-ink relative overflow-hidden bg-brand text-white">
        <div aria-hidden className="guilloche absolute inset-x-0 -bottom-6 h-64 text-white/25" />
        <div className="relative mx-auto max-w-[84.5rem] px-4 pt-12 pb-20 sm:px-6">
          <Mark onInk className="h-16" />
          <div className="mt-8 flex flex-wrap items-baseline justify-between gap-x-10 gap-y-5 font-bold">
            <p className="text-[1.05rem]">{t("شبكة إحالات بين الفنادق في السعودية", "A hotel-to-hotel referral network in Saudi Arabia")} ▪ NuzulLink</p>
            <nav className="flex flex-wrap gap-x-7 gap-y-2">{[...links, ["/terms", t("الشروط", "Terms")], ["/privacy", t("الخصوصية", "Privacy")]].map(([h, l]) => <Link key={h} href={h} className="py-1 decoration-[1.5px] underline-offset-[6px] hover:underline">{l}</Link>)}</nav>
          </div>
          <p className="mt-5 text-sm text-white/80">{t("نسخة أولية للعرض، والدفع فيها تجريبي.", "Demonstration MVP with simulated payments.")}</p>
        </div>
      </footer>
    </div>
  );
}

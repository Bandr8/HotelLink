import type { ReactNode } from "react";
import { LangToggle } from "@/components/client";
import { DemoStrip } from "@/components/locked";
import { Logo } from "@/components/ui";
import { DEMO, getT } from "@/server/web";
export const metadata = { title: "حجزك", robots: { index: false, follow: false } };
/** The guest holds the white original. */
export default async function GuestLayout({ children }: { children: ReactNode }) {
  const { t } = await getT();
  return (
    <div className="copy-white flex min-h-dvh flex-col">
      <DemoStrip />
      <header className="on-ink no-print bg-brand text-white"><div className="mx-auto flex h-17 max-w-xl items-center justify-between gap-3 px-4 sm:px-0"><Logo light className="h-7.5 sm:h-8" /><div className="flex items-center gap-1">{DEMO() && <span className="text-xs font-bold whitespace-nowrap max-[22rem]:hidden sm:text-sm">{t("نسخة تجريبية", "Demo")}</span>}<LangToggle light /></div></div></header>
      <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-6 pb-10 sm:px-0">{children}</main>
    </div>
  );
}

import type { ReactNode } from "react";
import { LangToggle } from "@/components/client";
import { Logo } from "@/components/ui";
import { getT } from "@/server/web";
export const metadata = { title: "حجزك", robots: { index: false, follow: false } };
/** The guest holds the white original. */
export default async function GuestLayout({ children }: { children: ReactNode }) {
  const { t } = await getT();
  return (
    <div className="copy-white min-h-dvh">
      <header className="no-print bg-brand-deep text-white"><div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-4"><Logo light /><LangToggle light /></div></header>
      <main className="mx-auto max-w-2xl px-4 pt-6 pb-10">{children}</main>
      <footer className="no-print mx-auto max-w-2xl px-4 pb-28 text-sm text-muted"><p className="border-t-[1.5px] border-line-strong pt-3">{t("نسخة الضيف", "Guest copy")}</p></footer>
    </div>
  );
}

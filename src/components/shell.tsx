"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ActButton, LangToggle, Modal, useT, type Action } from "./client";
import { Bell, Exit, Menu, Plus } from "./icons";
import { Logo } from "./marks";
import { LinkButton, cn } from "./ui";

export type NavItem = { href: string; label: string; badge?: number };
/** `copy` is the paper colour of the section: whose side of the referral it deals with. */
export type NavGroup = { title: string; copy?: "refer" | "host" | "office"; items: NavItem[] };
const PAPER = { refer: "copy-refer", host: "copy-host", office: "copy-office" };
const Count = ({ n, className }: { n: number; className?: string }) => <span className={cn("num grid h-5.5 min-w-5.5 place-items-center bg-serial px-1 text-xs leading-none font-bold text-white", className)}>{n > 99 ? "99+" : n}</span>;

export function Shell({ nav, name, sub, unread, bell, cta, logout, demo, children }: { nav: NavGroup[]; name: string; sub: string; unread: number; bell: string; cta?: { href: string; label: string; short: string }; logout: Action; demo: boolean; children: ReactNode }) {
  const path = usePathname();
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const groups = nav.filter((g) => g.items.length > 0);
  const current = groups.flatMap((g) => g.items.map((i) => i.href)).filter((h) => path === h || path.startsWith(h + "/")).sort((a, b) => b.length - a.length)[0];
  const group = groups.find((g) => g.items.some((i) => i.href === current));
  const paper = (g?: NavGroup) => (g?.copy ? PAPER[g.copy] : "");
  return (
    <div className={cn("min-h-dvh", paper(group))}>
      <div className="no-print sticky top-0 z-30 bg-brand-deep text-white lg:static">
        <header className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:px-6 lg:h-[4.6rem]">
          <Link href={groups[0].items[0].href} aria-label="NuzulLink" className="shrink-0"><Logo light className="h-6 sm:h-7" /></Link>
          <div className="ms-4 hidden min-w-0 border-s-[1.5px] border-white/40 ps-4 leading-snug md:block"><p className="truncate font-semibold">{name}</p><p className="truncate text-xs text-white/70">{sub}</p></div>
          {demo && <span className="ms-3 hidden border-[1.5px] border-dashed border-brass px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-brass xl:inline">{t("بيانات تجريبية", "Demo data")}</span>}
          <div className="ms-auto flex items-center gap-1.5">
            {cta && path !== cta.href && <LinkButton href={cta.href} size="sm" variant="light" className="max-[24rem]:px-2.5"><Plus /><span className="max-sm:hidden">{cta.label}</span><span className="max-[22rem]:sr-only sm:hidden">{cta.short}</span></LinkButton>}
            <Link href={bell} className="relative grid size-11 place-items-center hover:bg-brand" aria-label={t(`الإشعارات، ${unread} غير مقروء`, `Notifications, ${unread} unread`)}><Bell className="size-6" />{unread > 0 && <Count n={unread} className="absolute end-0 top-0 h-5 min-w-5" />}</Link>
            <span className="hidden items-center lg:flex"><LangToggle light /><ActButton action={logout} variant="ghostLight" size="sm" className="border-0"><Exit />{t("خروج", "Sign out")}</ActButton></span>
            <Modal open={open} onOpenChange={setOpen} title={name} description={sub} trigger={<button className="grid size-11 place-items-center hover:bg-brand lg:hidden" aria-label={t("القائمة", "Menu")}><Menu className="size-6" /></button>}>
              <nav className="border-[1.5px] border-line-strong">{groups.map((g) => (
                <div key={g.title} className={cn("border-b-[1.5px] border-line-strong last:border-0", paper(g))}>
                  {g.items.length > 1 && <p className="px-4 pt-2 text-xs font-semibold text-brand" style={{ background: "var(--copy)" }}>{g.title}</p>}
                  <ul style={{ background: "var(--copy)" }}>{g.items.map((i) => <li key={i.href}><Link href={i.href} onClick={() => setOpen(false)} aria-current={i.href === current ? "page" : undefined} className={cn("flex min-h-11 items-center justify-between gap-3 px-4 font-medium text-brand-deep", i.href === current && "bg-brand text-white")}>{i.label}{!!i.badge && <Count n={i.badge} />}</Link></li>)}</ul>
                </div>))}
              </nav>
              <div className="mt-4 flex justify-between"><LangToggle /><ActButton action={logout} variant="secondary" size="sm"><Exit />{t("خروج", "Sign out")}</ActButton></div>
            </Modal>
          </div>
        </header>
        <nav className="mx-auto hidden max-w-7xl gap-1 px-6 lg:flex">
          {groups.map((g) => {
            const on = g === group, badge = g.items.reduce((s, i) => s + (i.badge ?? 0), 0);
            return <Link key={g.title} href={g.items[0].href} aria-current={on ? "true" : undefined} style={on ? { background: "var(--copy)" } : undefined} className={cn("folder flex min-h-11 items-center gap-2 px-7 font-semibold whitespace-nowrap -outline-offset-6", on ? "text-brand" : "bg-white/12 text-white hover:bg-white/25")}>{g.title}{badge > 0 && <Count n={badge} />}</Link>;
          })}
        </nav>
      </div>
      <main className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
        {group && group.items.length > 1 && (
          <nav className="no-print bleed pt-2.5"><div className="-mx-4 flex gap-x-6 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
            {group.items.map((i) => <Link key={i.href} href={i.href} aria-current={i.href === current ? "page" : undefined} className={cn("flex min-h-11 shrink-0 items-center gap-2 border-b-[3px] border-transparent font-medium whitespace-nowrap text-brand -outline-offset-4 hover:border-brand/40", i.href === current && "border-brand! font-bold")}>{i.label}{!!i.badge && <Count n={i.badge} />}</Link>)}
          </div></nav>
        )}
        {children}
      </main>
    </div>
  );
}

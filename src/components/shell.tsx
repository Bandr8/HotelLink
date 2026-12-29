"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ActButton, LangToggle, Modal, useT, type Action } from "./client";
import { Bell, Check, Exit, Menu, Plus, Swap } from "./icons";
import { Logo } from "./marks";
import { Button, LinkButton, cn } from "./ui";

export type NavItem = { href: string; label: string; badge?: number };
/** `copy` is the paper colour of the section: whose side of the referral it deals with. */
export type NavGroup = { title: string; copy?: "refer" | "host" | "office"; items: NavItem[] };
const PAPER = { refer: "copy-refer", host: "copy-host", office: "copy-office" };
const Count = ({ n, className }: { n: number; className?: string }) => <span className={cn("num grid h-5.5 min-w-5.5 place-items-center bg-serial px-1.5 text-xs leading-none font-bold text-white", className)}>{n > 99 ? "99+" : n}</span>;

/** For an account that works for more than one hotel: which one is open now, and the way to the others. */
export type Hotels = { list: { id: string; name: string }[]; here: string; go: (id: string, path: string, fd: FormData) => ReturnType<Action>; note?: string };
function HotelSwitch({ hotels, trigger }: { hotels: Hotels; trigger: ReactNode }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  return (
    <Modal open={open} onOpenChange={setOpen} title={t("تبديل الفندق", "Switch hotel")} description={t("حسابك يعمل في هذه الفنادق. تظهر لك بيانات فندق واحد في كل مرة.", "Your account works for these hotels. You see one hotel's data at a time.")} trigger={trigger}>
      <ul className="sheet">{hotels.list.map((h) => <li key={h.id}>{h.id === hotels.here
        ? <p aria-current="true" className="flex min-h-13 items-center justify-between gap-3 bg-brand px-4 font-bold text-white">{h.name}<span className="flex items-center gap-1.5 text-sm font-normal"><Check />{t("مفتوح الآن", "Open now")}</span></p>
        : <ActButton variant="secondary" className="min-h-13 w-full justify-between border-0 px-4 text-start whitespace-normal" action={async (fd) => { const r = await hotels.go(h.id, "/app", fd); if (r.ok) setOpen(false); return r; }}>{h.name}<span className="text-sm font-normal">{t("انتقال", "Open")}</span></ActButton>}</li>)}</ul>
      {hotels.note && <p className="mt-4 text-sm text-muted">{hotels.note}</p>}
    </Modal>
  );
}

export function Shell({ nav, name, sub, hotels, unread, bell, cta, logout, demo, children }: { nav: NavGroup[]; name: string; sub: string; hotels?: Hotels; unread: number; bell: string; cta?: { href: string; label: string; short: string }; logout: Action; demo: boolean; children: ReactNode }) {
  const path = usePathname();
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const groups = nav.filter((g) => g.items.length > 0);
  const current = groups.flatMap((g) => g.items.map((i) => i.href)).filter((h) => path === h || path.startsWith(h + "/")).sort((a, b) => b.length - a.length)[0];
  const group = groups.find((g) => g.items.some((i) => i.href === current));
  const paper = (g?: NavGroup) => (g?.copy ? PAPER[g.copy] : "");
  // A page inside a list has its own path line at the top, so the list's tabs give way to it.
  const nested = !!current && path !== current;
  return (
    <div className={cn("paper min-h-dvh", paper(group))}>
      <div className="on-ink no-print sticky top-0 z-30 bg-brand text-white lg:static">
        <header className="mx-auto flex h-16 max-w-[84.5rem] items-center gap-2 px-4 sm:px-6 lg:h-[4.85rem]">
          <Link href={groups[0].items[0].href} aria-label="NuzulLink" className="shrink-0"><Logo light className="h-7.5 max-[22rem]:h-6 sm:h-8.5" /></Link>
          <div className="ms-3 hidden min-w-0 border-s border-white/60 ps-6 leading-snug md:block"><p className="truncate text-[1.06rem] font-bold">{name}</p><p className="truncate text-xs text-white/75">{sub}</p></div>
          {hotels && <span className="hidden shrink-0 md:block"><HotelSwitch hotels={hotels} trigger={<Button variant="onInk" size="sm"><Swap /><span className="max-lg:sr-only">{t("تبديل الفندق", "Switch hotel")}</span></Button>} /></span>}
          {demo && <span className="ms-auto hidden border-[1.5px] border-office px-3 py-0.5 text-sm font-bold whitespace-nowrap text-office xl:inline">{t("بيانات تجريبية", "Demo data")}</span>}
          <div className="ms-auto flex items-center gap-1.5 lg:gap-3">
            {cta && path !== cta.href && <LinkButton href={cta.href} size="sm" variant="light" className="max-[24rem]:px-2.5 lg:hidden"><Plus /><span className="max-sm:hidden">{cta.label}</span><span className="max-[23.4rem]:sr-only sm:hidden">{cta.short}</span></LinkButton>}
            <Link href={bell} className="relative flex min-h-11 min-w-11 items-center justify-center gap-2.5 px-2 text-[0.98rem] font-bold underline-offset-[6px] hover:underline" aria-label={t(`الإشعارات، ${unread} غير مقروء`, `Notifications, ${unread} unread`)}><Bell className="size-6 lg:hidden" /><span className="max-lg:hidden">{t("الإشعارات", "Notifications")}</span>{unread > 0 && <Count n={unread} className="max-lg:absolute max-lg:end-0 max-lg:top-0 max-lg:h-5 max-lg:min-w-5" />}</Link>
            <span className="hidden items-center gap-3 lg:flex"><LangToggle light /><ActButton action={logout} variant="onInk" size="sm">{t("خروج", "Sign out")}</ActButton></span>
            <Modal open={open} onOpenChange={setOpen} title={name} description={sub} trigger={<button className="grid size-11 place-items-center hover:bg-white/15 lg:hidden" aria-label={t("القائمة", "Menu")}><Menu className="size-6" /></button>}>
              <nav className="border-[1.5px] border-line-strong">{groups.map((g) => (
                <div key={g.title} className={cn("border-b-[1.5px] border-line-strong last:border-0", paper(g))}>
                  {g.items.length > 1 && <p className="px-4 pt-2 text-sm font-bold text-brand" style={{ background: "var(--copy)" }}>{g.title}</p>}
                  <ul style={{ background: "var(--copy)" }}>{g.items.map((i) => <li key={i.href}><Link href={i.href} onClick={() => setOpen(false)} aria-current={i.href === current ? "page" : undefined} className={cn("flex min-h-11 items-center justify-between gap-3 px-4 font-medium text-ink", i.href === current && "bg-brand text-white")}>{i.label}{!!i.badge && <Count n={i.badge} />}</Link></li>)}</ul>
                </div>))}
              </nav>
              <div className="mt-4 flex justify-between"><LangToggle /><ActButton action={logout} variant="secondary" size="sm"><Exit />{t("خروج", "Sign out")}</ActButton></div>
            </Modal>
          </div>
        </header>
        {hotels && <HotelSwitch hotels={hotels} trigger={<button className="flex min-h-11 w-full items-center justify-between gap-3 border-t border-white/25 bg-white/12 px-4 text-start -outline-offset-4 hover:bg-white/25 md:hidden"><span className="truncate font-bold">{name}</span><span className="flex shrink-0 items-center gap-1.5 text-sm"><Swap />{t("تبديل الفندق", "Switch hotel")}</span></button>} />}
        <nav className="mx-auto hidden max-w-[84.5rem] gap-2 px-6 lg:flex">
          {groups.map((g) => {
            const on = g === group, badge = g.items.reduce((s, i) => s + (i.badge ?? 0), 0);
            return <Link key={g.title} href={g.items[0].href} aria-current={on ? "true" : undefined} style={on ? { background: "var(--copy)" } : undefined} className={cn("flex min-h-[2.95rem] items-center gap-2 px-4 text-[1.03rem] font-bold whitespace-nowrap -outline-offset-6 xl:px-6.5", on ? "text-brand" : "bg-white/12 text-white hover:bg-white/25")}>{g.title}{badge > 0 && <Count n={badge} />}</Link>;
          })}
        </nav>
      </div>
      <main className="mx-auto max-w-[84.5rem] px-4 pb-16 sm:px-6">
        {group && group.items.length > 1 && !nested && (
          <nav className="no-print bleed pt-2"><div className="-mx-4 flex gap-x-8 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
            {group.items.map((i) => <Link key={i.href} href={i.href} aria-current={i.href === current ? "page" : undefined} className={cn("flex min-h-10.5 shrink-0 items-center gap-2 border-b-2 border-transparent whitespace-nowrap text-brand -outline-offset-4 hover:border-brand/40", i.href === current && "border-brand! font-bold")}>{i.label}{!!i.badge && <Count n={i.badge} />}</Link>)}
          </div></nav>
        )}
        {children}
      </main>
    </div>
  );
}

"use client";
import Link from "next/link";
import { useState } from "react";
import { Menu } from "./icons";
import { LangToggle, Modal, useT } from "./client";
export function PublicMenu({ links }: { links: [string, string][] }) {
  const [open, setOpen] = useState(false);
  const { t } = useT();
  return <Modal open={open} onOpenChange={setOpen} title={t("القائمة", "Menu")} trigger={<button className="grid size-11 place-items-center text-brand lg:hidden" aria-label={t("القائمة", "Menu")}><Menu className="size-6" /></button>}>
    <nav className="flex flex-col">{links.map(([h, l]) => <Link key={h} href={h} onClick={() => setOpen(false)} className="border-b border-line py-3 text-lg font-medium text-brand last:border-0">{l}</Link>)}</nav><div className="mt-2 border-t-[1.5px] border-line-strong pt-3 sm:hidden"><LangToggle /></div>
  </Modal>;
}

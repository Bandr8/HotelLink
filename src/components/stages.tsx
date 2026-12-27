import type { ReactNode } from "react";
import { Card, CardHead, KeyTag, cn } from "./ui";
import { dateTime, day, sep, type Lang } from "@/core/format";
import { STATUS } from "@/core/labels";

export type Stage = { title: string; hint: ReactNode; done: boolean };
/** Where a referral stands, from the recommendation to the guest's departure. Both hotels read the same five steps. */
export function Stages({ code, steps, lang, className }: { code: string; steps: Stage[]; lang: Lang; className?: string }) {
  return (
    <Card className={className}>
      <CardHead title={lang === "ar" ? "مراحل الحجز" : "Booking steps"}><KeyTag code={code} className="text-[1.15rem]" /></CardHead>
      <ol className="px-5 pt-7 pb-5 sm:px-6">
        {steps.map((s, i) => (
          <li key={s.title} aria-current={s.done && !steps[i + 1]?.done ? "step" : undefined} className="relative flex gap-5 pb-8 last:pb-2">
            {i < steps.length - 1 && <span aria-hidden className={cn("absolute start-4 top-8 bottom-0 w-[3px]", steps[i + 1].done ? "bg-brand" : "bg-line")} />}
            <span className={cn("num relative grid size-8.5 shrink-0 place-items-center rounded-full border-2 text-sm leading-none font-bold", s.done ? "border-brand bg-brand text-white" : "border-line bg-white text-muted")}>{i + 1}</span>
            <span className="min-w-0"><span className={cn("block text-[1.08rem] leading-snug font-bold", s.done ? "text-brand" : "text-muted")}>{s.title}{s.done && <span className="sr-only"> ({lang === "ar" ? "تم" : "done"})</span>}</span><span className="block text-sm text-muted">{s.hint}</span></span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
type Trip = { hotel: string; opened?: Date | string | null; b?: { status: string; check_in: string; check_out: string; checked_in_at: string | null; completed_at: string | null; test?: boolean } | null; check_in: string; check_out: string };
export function stagesOf({ hotel, opened, b, check_in, check_out }: Trip, lang: Lang): Stage[] {
  const t = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const paid = !!b && ["paid", "confirmed", "completed"].includes(b.status);
  return [
    { title: t("ترشيح الفندق", "Hotel recommended"), hint: hotel, done: true },
    { title: t("رابط العرض والدفع", "Offer and payment link"), hint: b || opened ? t("فتح الضيف الرابط", "The guest opened the link") : t("الرابط جاهز، ولم يفتحه الضيف بعد", "Ready, not opened by the guest yet"), done: true },
    { title: t("تأكيد الحجز", "Booking confirmed"), hint: b && !paid ? STATUS.booking[b.status][lang] : paid ? (b!.test ? t("دفع تجريبي ناجح", "Test payment succeeded") : t("نجح الدفع", "Payment succeeded")) : t("بانتظار دفع الضيف", "Waiting for the guest to pay"), done: paid && b!.status !== "paid" },
    { title: t("تسجيل الوصول", "Arrival"), hint: b?.checked_in_at ? dateTime(b.checked_in_at, lang) : t(`الموعد المتوقع ${day(check_in, lang)}`, `Expected ${day(check_in, lang)}`), done: !!b?.checked_in_at || b?.status === "completed" },
    { title: t("تسجيل المغادرة", "Departure"), hint: b?.completed_at ? dateTime(b.completed_at, lang) : t(`الموعد المتوقع ${day(check_out, lang)}`, `Expected ${day(check_out, lang)}`), done: b?.status === "completed" },
  ];
}
/** The stay in four boxes, printed above every step of a referral. */
export function StayStrip({ items }: { items: [string, ReactNode][] }) {
  return <Card className="mb-6"><dl className="facts sm:grid-cols-2 lg:grid-cols-[1.35fr_1.35fr_1fr_0.8fr]">{items.map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="text-[1.06rem] font-bold">{v}</dd></div>)}</dl></Card>;
}
export const listOf = (xs: (string | false | null | undefined)[], lang: Lang) => xs.filter(Boolean).join(sep(lang));

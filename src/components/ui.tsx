import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "@radix-ui/react-slot";
import type { ComponentProps, ReactNode } from "react";
import { STATUS, type Tone } from "@/core/labels";
import { count, type Lang } from "@/core/format";
import { cn } from "./cn";
import { Ring, Rosette, Seal } from "./marks";
export { cn };
export { Logo } from "./marks";

export const buttonStyle = cva(
  "inline-flex items-center justify-center gap-2 border-[1.5px] font-bold whitespace-nowrap transition-colors duration-100 disabled:opacity-50 [&_svg]:size-[1.1em] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "border-brand bg-brand text-white hover:border-brand-deep hover:bg-brand-deep", secondary: "border-line-strong bg-surface text-brand hover:bg-brand hover:text-white",
        ghost: "border-transparent text-brand underline decoration-line decoration-[1.5px] underline-offset-[5px] hover:decoration-brand", danger: "border-bad bg-bad text-white hover:bg-bad/88", outlineDanger: "border-bad bg-surface text-bad hover:bg-bad hover:text-white",
        light: "border-white bg-white text-brand hover:border-office hover:bg-office", onInk: "border-transparent text-white underline-offset-[6px] hover:underline",
      },
      size: { md: "min-h-12 px-6 text-base", sm: "min-h-10 px-4 text-sm", lg: "min-h-[3.4rem] px-8 text-[1.06rem]", icon: "size-11" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);
export type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonStyle> & { asChild?: boolean };
export function Button({ className, variant, size, asChild, ...p }: ButtonProps) {
  const C = asChild ? Slot : "button";
  return <C className={cn(buttonStyle({ variant, size }), className)} {...p} />;
}
export const LinkButton = ({ className, variant, size, ...p }: ComponentProps<typeof Link> & VariantProps<typeof buttonStyle>) => <Link className={cn(buttonStyle({ variant, size }), className)} {...p} />;

/** A sheet of the form: one ink frame, no shadow, square corners. */
export const Card = ({ className, ...p }: ComponentProps<"section">) => <section className={cn("border-[1.5px] border-line-strong bg-surface", className)} {...p} />;
const PAPER = { refer: "bg-refer", host: "bg-host", office: "bg-office" };
export function CardHead({ title, hint, children, paper }: { title: ReactNode; hint?: ReactNode; children?: ReactNode; paper?: keyof typeof PAPER }) {
  return (
    <div className={cn("flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-b-[1.5px] border-line-strong px-5 py-3 sm:px-6", paper && PAPER[paper])}>
      <div><h2 className="font-sans text-[1.18rem] leading-snug font-bold">{title}</h2>{hint && <p className={cn("text-sm", paper ? "text-ink" : "text-muted")}>{hint}</p>}</div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
/** The page title is printed on the coloured paper of the section it belongs to. `crumb` is the path that leads to the page. */
export function PageHead({ title, hint, children, crumb, paper }: { title: ReactNode; hint?: ReactNode; children?: ReactNode; crumb?: (string | [string, string])[]; /** Overrides the section's paper, for a page that belongs to the other side of the referral. */ paper?: "refer" | "host" }) {
  return (
    <header data-paper={paper} className="@container bleed relative mb-8 pt-3 pb-5">
      {!children && <Ring className="absolute -end-6 top-full size-[21.5rem] -translate-y-1/2 text-brand opacity-30 @max-6xl:-end-52 @max-5xl:-end-[23rem] max-lg:hidden" />}
      {crumb && <nav className="relative mb-2 flex flex-wrap items-center gap-x-3 text-[0.98rem] font-bold text-brand">{crumb.map((c, i) => <span key={i} className="flex items-center gap-x-3">{i > 0 && <span aria-hidden>/</span>}{typeof c === "string" ? <span>{c}</span> : <Link href={c[0]} className="py-1 underline-offset-[5px] hover:underline">{c[1]}</Link>}</span>)}</nav>}
      <div className="relative flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="max-w-3xl"><h1 className="text-[1.75rem] sm:text-[2.2rem]">{title}</h1>{hint && <p className="mt-0.5 text-[1.05rem] text-ink">{hint}</p>}</div>
        {children && <div className="flex flex-wrap gap-2 pb-1">{children}</div>}
      </div>
    </header>
  );
}

/** A status is always written out, so its colour never carries the meaning alone. */
const TONES: Record<Tone, string> = {
  neutral: "bg-quiet text-muted", info: "bg-host text-ink", wait: "bg-wait-tint text-wait", good: "bg-good-tint text-good", bad: "bg-bad-tint text-bad", gold: "bg-office text-ink",
};
export const Badge = ({ tone = "neutral", className, children }: { tone?: Tone; className?: string; children: ReactNode }) => (
  <span className={cn("inline-flex min-h-8 items-center justify-center gap-1.5 px-3.5 font-sans text-sm leading-none font-bold whitespace-nowrap", TONES[tone], className)}>{children}</span>
);
export function Status({ of, value, lang }: { of: string; value: string; lang: Lang }) {
  const s = STATUS[of]?.[value];
  return <Badge tone={s?.tone}>{s ? s[lang] : value}</Badge>;
}
/** Whose copy: refer left with a guest we referred, host arrived with a guest we receive. */
export const Copy = ({ side, children, className }: { side: "refer" | "host" | "office" | "white"; children: ReactNode; className?: string }) => (
  <span className={cn("inline-flex min-h-7 items-center px-2.5 font-sans text-xs leading-none font-bold whitespace-nowrap text-ink", { refer: "bg-refer", host: "bg-host", office: "bg-office", white: "border-[1.5px] border-brand bg-white" }[side], className)}>{children}</span>
);
export const KeyTag = ({ code, className }: { code: string; className?: string }) => <span className={cn("serial", className)}><bdi dir="ltr">{code}</bdi></span>;
export const Stars = ({ n, lang }: { n: number; lang: Lang }) => (
  <span className="whitespace-nowrap">{count(n, "star", lang)}</span>
);
export const TestBadge = ({ lang }: { lang: Lang }) => <Badge tone="wait">{lang === "ar" ? "دفع تجريبي" : "Test payment"}</Badge>;

/** An unfilled slip, waiting for its first line. */
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="relative overflow-hidden px-5 py-10 sm:px-8">
      <Rosette seed={title} className="absolute end-0 top-1/2 size-56 -translate-y-1/2 text-brand opacity-30 max-sm:hidden ltr:translate-x-1/4 rtl:-translate-x-1/4" />
      <div className="relative max-w-lg"><h3 className="text-xl">{title}</h3>{children && <p className="mt-1.5 text-muted">{children}</p>}{action && <div className="mt-5">{action}</div>}</div>
    </div>
  );
}
export function Stat({ label, value, hint, gold, side }: { label: string; value: ReactNode; hint?: ReactNode; gold?: boolean; side?: "refer" | "host" | "office" }) {
  return (
    <div className={cn("bg-surface px-5 pt-3.5 pb-4", side && { refer: "bg-refer", host: "bg-host", office: "bg-office" }[side], gold && !side && "bg-office")}>
      <dt className="text-sm leading-snug text-brand">{label}</dt>
      <dd className="mt-1.5 font-display text-[1.3rem] leading-tight font-bold sm:text-[1.7rem]">{value}</dd>
      {hint && <dd className={cn("mt-0.5 text-xs", gold || side ? "text-ink" : "text-muted")}>{hint}</dd>}
    </div>
  );
}
/** Figures share one ruled block, the way totals do at the foot of a ledger. */
export const StatRow = ({ children, className }: { children: ReactNode; className?: string }) => <dl className={cn("grid grid-cols-2 gap-(--rule) border-[1.5px] border-line-strong bg-line-strong lg:grid-cols-4", className)}>{children}</dl>;

const NOTES: Record<Tone, string> = {
  neutral: "bg-quiet text-ink", info: "bg-brand-tint text-ink", wait: "bg-wait-tint text-wait", good: "bg-good-tint text-good", bad: "bg-bad-tint text-bad", gold: "bg-office text-ink",
};
export const Note = ({ tone = "info", children, className }: { tone?: Tone; children: ReactNode; className?: string }) => <div className={cn("px-5 py-3.5 text-sm", NOTES[tone], className)}>{children}</div>;
/** Ruled boxes, the label above the answer, like the face of a voucher. */
export function Facts({ items, className }: { items: ([string, ReactNode] | false | null | undefined)[]; className?: string }) {
  return <dl className={cn("facts grid sm:grid-cols-2", className)}>{items.filter((x) => !!x).map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="font-bold break-words">{v}</dd></div>)}</dl>;
}
/** Index tabs along the top of the sheet they open. */
export function Tabs({ items, current }: { items: { key: string; label: string; href: string; count?: number }[]; current: string }) {
  return (
    <nav className="mb-5 flex overflow-x-auto border-b-[1.5px] border-line-strong pe-1">
      {items.map((i) => (
        <Link key={i.key} href={i.href} aria-current={i.key === current ? "page" : undefined} className={cn("-ms-(--rule) flex min-h-11 items-center gap-2 border-[1.5px] border-b-0 border-line-strong px-5 text-sm font-bold whitespace-nowrap text-brand -outline-offset-4 first:ms-0", i.key === current ? "bg-brand text-white" : "hover:bg-brand-tint")}>
          {i.label}{!!i.count && <span className={cn("num font-bold", i.key === current ? "text-office" : "text-serial")}>{i.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
export function Pager({ page, more, href, lang }: { page: number; more: boolean; href: (p: number) => string; lang: Lang }) {
  if (page === 1 && !more) return null;
  return (
    <nav className="flex items-center justify-between border-t-[1.5px] border-line-strong px-5 py-3">
      {page > 1 ? <LinkButton size="sm" variant="secondary" href={href(page - 1)}>{lang === "ar" ? "السابق" : "Previous"}</LinkButton> : <span />}
      <span className="num text-sm text-muted">{lang === "ar" ? `صفحة ${page}` : `Page ${page}`}</span>
      {more ? <LinkButton size="sm" variant="secondary" href={href(page + 1)}>{lang === "ar" ? "التالي" : "Next"}</LinkButton> : <span />}
    </nav>
  );
}
/** The mark, used as a layout: one hotel on each half, held together between the tear notches. */
export function Pair({ from, to, lang, children }: { from: { id: string; name: string }; to: { id: string; name: string }; lang: Lang; children?: ReactNode }) {
  const side = (h: { id: string; name: string }, label: string, c: string) => <div className={cn("flex min-w-0 flex-1 items-center gap-3 px-4 py-4 sm:gap-4 sm:px-7", c)}><Seal seed={h.id} name={h.name} className="size-12 sm:size-16" /><div className="min-w-0"><p className="text-xs font-medium text-brand">{label}</p><p className="font-display text-lg leading-snug font-bold sm:text-2xl">{h.name}</p></div></div>;
  return <div className="notched flex max-sm:flex-col sm:[--r:15px] max-sm:[--r:0px]">{side(from, lang === "ar" ? "الفندق المحيل" : "Referring hotel", "bg-refer")}{side(to, lang === "ar" ? "الفندق المستضيف" : "Hosting hotel", "bg-host sm:justify-end")}{children}</div>;
}
/** Progress printed as one strip of ticket coupons; each is filled in as it is used. */
export function Track({ steps, at }: { steps: string[]; at: number }) {
  return (
    <ol className="mb-6 flex border-[1.5px] border-line-strong">{steps.map((s, i) => (
      <li key={s} aria-current={i === at ? "step" : undefined} className={cn("flex min-h-11 items-center justify-center border-s-[1.5px] border-dashed border-line-strong px-2 text-center text-sm leading-tight font-semibold first:border-0", i < at ? "w-9 bg-refer text-brand sm:w-auto sm:flex-1" : i === at ? "flex-1 bg-brand text-white" : "w-9 text-muted sm:w-auto sm:flex-1")}><span className={cn(i !== at && "max-sm:sr-only")}>{s}</span></li>))}
    </ol>
  );
}

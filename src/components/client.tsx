"use client";
import { createContext, useContext, useEffect, useRef, useState, useTransition, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import * as D from "@radix-ui/react-dialog";
import { toast, Toaster } from "sonner";
import { Calendar, Check, ChevronLeft, ChevronRight, Copy, Spinner, X } from "./icons";
import { Button, cn, type ButtonProps } from "./ui";
import type { Lang } from "@/core/format";

export type Result = { ok: boolean; message?: string; error?: string; fields?: Record<string, string>; redirect?: string; secret?: string };
export type Action = (fd: FormData) => Promise<Result>;

const LangCtx = createContext<Lang>("ar");
export const LangProvider = ({ lang, children }: { lang: Lang; children: ReactNode }) => (
  <LangCtx.Provider value={lang}>{children}<Toaster position="top-center" dir={lang === "ar" ? "rtl" : "ltr"} icons={{ success: <Check className="text-good" />, error: <X className="text-bad" /> }} toastOptions={{ unstyled: true, classNames: { toast: "flex w-full items-center gap-3 border-[1.5px] border-brand bg-office px-5 py-3.5 font-sans text-base font-bold text-ink", error: "bg-bad-tint! border-bad!" } }} /></LangCtx.Provider>
);
export const useT = () => {
  const lang = useContext(LangCtx);
  return { lang, t: (ar: string, en: string) => (lang === "ar" ? ar : en), n: (r: any, k = "name") => r[`${k}_${lang}`] as string };
};

export function useRun() {
  const { t } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Result>, done?: (r: Result) => void) =>
    start(async () => {
      let r: Result;
      try {
        r = await fn();
      } catch {
        r = { ok: false, error: t("تعذر الاتصال بالخادم. تحقق من الشبكة وأعد المحاولة.", "Could not reach the server. Check your connection and try again.") };
      }
      if (r.ok && r.message) toast.success(r.message);
      if (!r.ok && r.error) toast.error(r.error);
      done?.(r);
      if (r.redirect) (/^https?:/.test(r.redirect) ? (location.href = r.redirect) : router.push(r.redirect));
      if (r.ok) router.refresh();
    });
  return { pending, run };
}

const FormCtx = createContext<{ pending: boolean; fields: Record<string, string> }>({ pending: false, fields: {} });
/** Submits through a server action without clearing what the person typed when something is wrong. */
export function ActionForm({ action, children, className, reset, onDone, ...p }: Omit<ComponentProps<"form">, "action"> & { action: Action; reset?: boolean; onDone?: (r: Result) => void }) {
  const { pending, run } = useRun();
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const ref = useRef<HTMLFormElement>(null);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    run(() => action(fd), (r) => {
      setFields(r.fields ?? {});
      setError(r.ok ? "" : (r.error ?? ""));
      if (r.fields) ref.current?.querySelector<HTMLElement>(`[name="${Object.keys(r.fields)[0]}"]`)?.focus();
      if (r.ok && reset) ref.current?.reset();
      onDone?.(r);
    });
  };
  return (
    <FormCtx.Provider value={{ pending, fields }}>
      <form ref={ref} onSubmit={submit} className={className} noValidate={false} {...p}>
        {children}
        {error && <p role="alert" className="mt-4 bg-bad-tint px-4 py-3 text-sm font-bold text-bad">{error}</p>}
      </form>
    </FormCtx.Provider>
  );
}
export function Submit({ children, ...p }: ButtonProps) {
  const { pending } = useContext(FormCtx);
  return <Button type="submit" disabled={pending} {...p}>{pending && <Spinner />}{children}</Button>;
}
export function Field({ label, tag, name, hint, children, className, ...p }: { label: string; /** Printed beside the label in place of the star. */ tag?: string; name: string; hint?: ReactNode; children?: ReactNode } & Omit<ComponentProps<"input">, "name" | "children">) {
  const err = useContext(FormCtx).fields[name];
  const id = `f-${name}`;
  return (
    <div className={cn("cell", className)} data-invalid={!!err || undefined}>
      <label htmlFor={id}>{label}{" "}{tag ? <span className="ms-3 bg-bad-tint px-2.5 py-1 text-2xs font-bold text-bad" aria-hidden>{tag}</span> : p.required && <span className="text-serial" aria-hidden> *</span>}</label>
      {children ?? <input id={id} name={name} className="field" aria-invalid={!!err} {...p} />}
      {err ? <p className="text-xs font-bold text-bad">{err}</p> : hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}
export const Select = ({ name, options, className, ...p }: { name: string; options: [string | number, string][] } & ComponentProps<"select">) => (
  <select id={`f-${name}`} name={name} className={cn("field", className)} {...p}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
);
/** A whole number with a button on each side, so a receptionist can set it without the keyboard. */
export function Stepper({ name, label, value, onChange, min = 1, max = 99, step = 1, className, input }: { name: string; label: string; value: number | ""; onChange: (n: number | "") => void; min?: number; max?: number; step?: number; className?: string; input?: ComponentProps<"input"> }) {
  const { t } = useT();
  const err = useContext(FormCtx).fields[name], v = +value || 0;
  const go = (k: number) => onChange(Math.min(max, Math.max(min, Math.round((v + k * step) / step) * step)));
  const knob = "grid size-10 shrink-0 place-items-center bg-brand-tint text-xl leading-none font-bold text-brand hover:bg-host disabled:text-line disabled:hover:bg-brand-tint";
  return (
    <div className={cn("cell", className)} data-invalid={!!err || undefined}>
      <label htmlFor={`f-${name}`}>{label}</label>
      <div className="mt-1.5 flex items-center justify-between gap-1">
        <button type="button" className={knob} disabled={v >= max} onClick={() => go(1)} aria-label={t(`زيادة: ${label}`, `Increase: ${label}`)}>+</button>
        <input id={`f-${name}`} name={name} type="number" inputMode="numeric" min={min} max={max} required value={value} onChange={(e) => onChange(e.target.value === "" ? "" : +e.target.value)} className="field min-w-0 flex-1 text-center text-xl!" {...input} />
        <button type="button" className={knob} disabled={v <= min} onClick={() => go(-1)} aria-label={t(`إنقاص: ${label}`, `Decrease: ${label}`)}>−</button>
      </div>
      {err && <p className="text-xs font-bold text-bad">{err}</p>}
    </div>
  );
}
export const Check2 = ({ name, label, hint, ...p }: { name: string; label: ReactNode; hint?: ReactNode } & ComponentProps<"input">) => (
  <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2"><input type="checkbox" name={name} className="mt-1" {...p} /><span><span className="block font-bold">{label}</span>{hint && <span className="block text-sm text-muted">{hint}</span>}</span></label>
);
export const Chips = ({ name, options, defaultValue = [] }: { name: string; options: [string, string][]; defaultValue?: string[] }) => (
  <div className="flex flex-wrap gap-2">
    {options.map(([v, l]) => (
      <label key={v} className="flex min-h-10 cursor-pointer items-center border-[1.5px] border-line-strong bg-surface px-4 text-sm font-bold text-brand select-none has-checked:bg-brand has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-serial">
        <input type="checkbox" name={name} value={v} defaultChecked={defaultValue.includes(v)} className="sr-only" />{l}
      </label>
    ))}
  </div>
);

export function Modal({ trigger, title, description, children, open, onOpenChange, wide }: { trigger?: ReactNode; title: string; description?: ReactNode; children: ReactNode; open?: boolean; onOpenChange?: (o: boolean) => void; wide?: boolean }) {
  const { t, lang } = useT();
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <D.Trigger asChild>{trigger}</D.Trigger>}
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-[#0d1539]/55" />
        <D.Content dir={lang === "ar" ? "rtl" : "ltr"} {...(description ? {} : { "aria-describedby": undefined })} className={cn("copy-white pop fixed inset-x-4 top-1/2 z-50 mx-auto max-h-[90dvh] max-w-md -translate-y-1/2 overflow-y-auto border-[1.5px] border-brand bg-surface", wide && "max-w-2xl")}>
          <div className="sticky top-0 z-10 flex items-start justify-between gap-4 bg-host ps-5 sm:ps-6">
            <div className="py-3.5"><D.Title className="font-sans text-[1.18rem] font-bold">{title}</D.Title>{description && <D.Description className="mt-0.5 text-sm text-ink">{description}</D.Description>}</div>
            <D.Close className="grid size-14 shrink-0 place-items-center text-brand -outline-offset-4 hover:bg-brand hover:text-white" aria-label={t("إغلاق", "Close")}><X /></D.Close>
          </div>
          <div className="p-5 sm:p-6">{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
/** A button that asks first. `children` may add fields, such as a reason, to the submitted form. */
export function Confirm({ action, label, title, description, confirm, children, icon, variant = "secondary", size = "sm", danger, className }: {
  action: Action; label: ReactNode; title: string; description?: ReactNode; confirm: string; children?: ReactNode; icon?: ReactNode; danger?: boolean; className?: string;
} & Pick<ButtonProps, "variant" | "size">) {
  const [open, setOpen] = useState(false);
  const { t } = useT();
  return (
    <Modal open={open} onOpenChange={setOpen} title={title} description={description} trigger={<Button variant={variant} size={size} className={className}>{icon}{label}</Button>}>
      <ActionForm action={action} onDone={(r) => r.ok && setOpen(false)}>
        {children && <div className="space-y-3">{children}</div>}
        <div className={cn("flex flex-wrap items-center justify-between gap-3", children && "mt-6")}>
          <Submit variant={danger ? "danger" : "primary"} className="min-w-40">{confirm}</Submit>
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>{t("رجوع", "Go back")}</Button>
        </div>
      </ActionForm>
    </Modal>
  );
}
export function ActButton({ action, children, ...p }: { action: Action } & ButtonProps) {
  const { pending, run } = useRun();
  return <Button type="button" disabled={pending} onClick={() => run(() => action(new FormData()))} {...p}>{pending && <Spinner />}{children}</Button>;
}
export function CopyButton({ text, label, ...p }: { text: string; label: string } & ButtonProps) {
  const { t } = useT();
  const [ok, setOk] = useState(false);
  return (
    <Button type="button" variant="secondary" {...p} onClick={async () => {
      try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1800); } catch { toast.error(t("تعذر النسخ. حدد النص وانسخه يدويًا.", "Could not copy. Select the text and copy it by hand.")); }
    }}>{ok ? <Check /> : <Copy />}{ok ? t("نُسخ", "Copied") : label}</Button>
  );
}
export function LangToggle({ light }: { light?: boolean }) {
  const { lang } = useT();
  const router = useRouter();
  return (
    <Button variant={light ? "onInk" : "ghost"} size="sm" className="no-underline underline-offset-[6px] hover:underline" lang={lang === "ar" ? "en" : "ar"} onClick={() => { document.cookie = `hl_lang=${lang === "ar" ? "en" : "ar"};path=/;max-age=31536000;samesite=lax`; router.refresh(); }}>
      {lang === "ar" ? "English" : "العربية"}
    </Button>
  );
}
/** Shows a one-time value, such as a temporary password, that the server never stores in readable form. */
export function SecretForm({ action, children, title, submit }: { action: Action; children: ReactNode; title: string; submit: string }) {
  const { t } = useT();
  const [secret, setSecret] = useState("");
  return secret ? (
    <div className="space-y-3">
      <p className="text-sm">{title}</p>
      <div className="flex items-center gap-2"><code dir="ltr" className="field flex items-center select-all">{secret}</code><CopyButton text={secret} label={t("نسخ", "Copy")} /></div>
    </div>
  ) : (
    <ActionForm action={action} className="space-y-3" onDone={(r) => r.secret && setSecret(r.secret)}>{children}<Submit className="w-full">{submit}</Submit></ActionForm>
  );
}
export function Countdown({ to, className }: { to: string; className?: string }) {
  const [left, setLeft] = useState<number | null>(null);
  const router = useRouter();
  useEffect(() => {
    const f = () => setLeft(Math.max(0, Math.floor((new Date(to).getTime() - Date.now()) / 1000)));
    f();
    const i = setInterval(f, 1000);
    return () => clearInterval(i);
  }, [to]);
  useEffect(() => { if (left === 0) router.refresh(); }, [left === 0]);
  return <bdi dir="ltr" className={cn("num", className)}>{left === null ? "--:--" : left > 3600 ? `${Math.floor(left / 3600)}:${String(Math.floor((left % 3600) / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}` : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}</bdi>;
}
/** Quietly refreshes a page that waits on someone else, only while the tab is visible. */
export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const i = setInterval(() => document.visibilityState === "visible" && !document.querySelector("[role=dialog]") && router.refresh(), seconds * 1000);
    return () => clearInterval(i);
  }, [router, seconds]);
  return null;
}
export const PrintButton = ({ label, ...p }: { label: string } & ButtonProps) => <Button variant="secondary" {...p} onClick={() => window.print()}>{label}</Button>;
/** Opens the phone's own share sheet, or copies the link where there is none. */
export function ShareButton({ label, title, ...p }: { label: string; title: string } & ButtonProps) {
  const { t } = useT();
  const share = async () => {
    const url = window.location.href;
    try { if (navigator.share) await navigator.share({ title, url }); else { await navigator.clipboard.writeText(url); toast.success(t("نُسخ الرابط", "Link copied")); } } catch { /* closed without sharing */ }
  };
  return <Button type="button" variant="secondary" {...p} onClick={share}>{label}</Button>;
}

const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
/** Our own calendar, because every browser draws date boxes its own way and most show them month first. */
export function DateInput({ name, value, defaultValue = "", min, max, onChange, label, className, required }: { name?: string; value?: string; defaultValue?: string; min?: string; max?: string; onChange?: (v: string) => void; label: string; className?: string; required?: boolean }) {
  const { t, lang } = useT();
  const [own, setOwn] = useState(defaultValue), [open, setOpen] = useState(false);
  const v = value ?? own, start = v || min || new Date().toISOString().slice(0, 10);
  const [view, setView] = useState(start.slice(0, 7));
  const box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", out);
    (box.current?.querySelector<HTMLElement>("[data-date][aria-selected=true]") ?? box.current?.querySelector<HTMLElement>("[data-date]:not(:disabled)"))?.focus({ preventScroll: true });
    return () => document.removeEventListener("pointerdown", out);
  }, [open]);
  useEffect(() => {
    const form = box.current?.closest("form"), back = () => setOwn(defaultValue);
    form?.addEventListener("reset", back);
    return () => form?.removeEventListener("reset", back);
  }, [defaultValue]);
  const [y, m] = view.split("-").map(Number), loc = lang === "ar" ? "ar-u-ca-gregory-nu-latn" : "en-GB";
  const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(loc, { ...o, timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const shift = (k: number) => { const d = new Date(Date.UTC(y, m - 1 + k, 1)); setView(d.toISOString().slice(0, 7)); };
  const choose = (d: string) => { setOwn(d); onChange?.(d); setOpen(false); btn.current?.focus(); };
  const move = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); setOpen(false); btn.current?.focus(); return; }
    const k = ({ ArrowUp: -7, ArrowDown: 7, ArrowLeft: lang === "ar" ? 1 : -1, ArrowRight: lang === "ar" ? -1 : 1 } as Record<string, number>)[e.key], from = (e.target as HTMLElement).dataset.date;
    if (!k || !from) return;
    e.preventDefault();
    const to = new Date(Date.parse(`${from}T00:00:00Z`) + k * 864e5).toISOString().slice(0, 10);
    if ((min && to < min) || (max && to > max)) return;
    setView(to.slice(0, 7));
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(`[data-date="${to}"]`)?.focus());
  };
  return (
    <div ref={box} className={cn("relative", className)} onKeyDown={move}>
      {name && <input type="hidden" name={name} value={v} />}
      <button ref={btn} type="button" id={name && `f-${name}`} onClick={() => { setView(start.slice(0, 7)); setOpen(!open); }} aria-haspopup="dialog" aria-expanded={open} aria-required={required} aria-label={`${label}: ${v ? fmt(v, { dateStyle: "full" }) : t("اختر التاريخ", "Choose a date")}`} className="field flex items-center justify-between gap-2 text-start whitespace-nowrap">
        <span className={cn(!v && "text-muted")}>{v ? <>{["", "short"].map((w) => <span key={w} className={w ? "max-sm:hidden" : "sm:hidden"}>{fmt(v, { weekday: w ? "short" : undefined, day: "numeric", month: "short", year: "numeric" })}</span>)}</> : t("اختر التاريخ", "Choose a date")}</span><Calendar className="size-4.5 text-brand" />
      </button>
      {open && (
        <div role="dialog" aria-label={label} className="pop absolute start-0 top-full z-40 mt-1.5 w-78 max-w-[calc(100vw-2.5rem)] border-[1.5px] border-brand bg-surface">
          <div className="flex items-center justify-between border-b-[1.5px] border-brand bg-brand text-white">
            <button type="button" onClick={() => shift(-1)} disabled={!!min && view <= min.slice(0, 7)} aria-label={t("الشهر السابق", "Previous month")} className="grid size-11 place-items-center -outline-offset-4 hover:bg-brand-deep disabled:opacity-35">{lang === "ar" ? <ChevronRight /> : <ChevronLeft />}</button>
            <span className="font-display font-bold" aria-live="polite">{fmt(`${view}-01`, { month: "long", year: "numeric" })}</span>
            <button type="button" onClick={() => shift(1)} disabled={!!max && view >= max.slice(0, 7)} aria-label={t("الشهر التالي", "Next month")} data-next className="grid size-11 place-items-center -outline-offset-4 hover:bg-brand-deep disabled:opacity-35">{lang === "ar" ? <ChevronLeft /> : <ChevronRight />}</button>
          </div>
          <div className="grid grid-cols-7">
            {Array.from({ length: 7 }, (_, i) => <span key={i} aria-hidden className="border-b border-line bg-brand-tint py-1 text-center text-2xs font-bold text-brand">{lang === "ar" ? ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"][i] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][i]}</span>)}
            {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} className="border-e border-b border-line bg-ground" />)}
            {Array.from({ length: total }, (_, i) => { const d = iso(y, m - 1, i + 1), off = (!!min && d < min) || (!!max && d > max); return <button key={d} type="button" data-date={d} disabled={off} aria-selected={d === v} onClick={() => choose(d)} aria-label={fmt(d, { dateStyle: "full" })} className={cn("num h-10.5 border-e border-b border-line text-base font-medium -outline-offset-3 hover:bg-office disabled:bg-ground disabled:text-muted/45", d === v && "bg-brand font-bold text-white hover:bg-brand")}>{i + 1}</button>; })}
          </div>
        </div>
      )}
    </div>
  );
}

import Link from "next/link";
import { DateInput } from "./client";
import { Button, cn } from "./ui";
import type { Lang } from "@/core/format";
/** One date filter for every report, kept in the address so a view can be bookmarked. */
export function RangeFilter({ path, range, lang }: { path: string; range: { from: string; to: string; key: string }; lang: Lang }) {
  const t = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const opts: [string, string][] = [["30", t("30 يومًا", "30 days")], ["90", t("3 أشهر", "3 months")], ["180", t("6 أشهر", "6 months")], ["365", t("سنة", "1 year")]];
  return (
    <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-3">
      <div className="flex">{opts.map(([k, l]) => <Link key={k} href={`${path}?range=${k}`} aria-current={range.key === k ? "true" : undefined} className={cn("-ms-(--rule) grid min-h-11 place-items-center border-[1.5px] border-line-strong px-3.5 max-[22rem]:px-2 text-sm font-semibold whitespace-nowrap text-brand first:ms-0 hover:bg-brand-tint", range.key === k && "bg-brand text-white hover:bg-brand")}>{l}</Link>)}</div>
      <form className="flex flex-wrap items-center gap-2 text-sm" key={range.from + range.to}><DateInput name="from" label={t("من", "From")} defaultValue={range.from} className="[&_.field]:min-h-11 [&_.field]:text-sm" /><span>{t("إلى", "to")}</span><DateInput name="to" label={t("إلى", "To")} defaultValue={range.to} className="[&_.field]:min-h-11 [&_.field]:text-sm" /><Button variant="secondary" className="min-h-11 text-sm">{t("تطبيق", "Apply")}</Button></form>
    </div>
  );
}

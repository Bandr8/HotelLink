"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useT } from "./client";
import { X } from "./icons";
import { MapView } from "./map";
import { Badge, Stars, cn } from "./ui";
import { km, money, num, sep } from "@/core/format";
import type { Tone } from "@/core/labels";

/** One hotel on the map. `price` is in halalas per room per night, or for the whole stay when `whole` is set. */
export type Spot = {
  id: string; lat: number; lng: number; name: string; hood: string; stars: number; photo?: string | null; km?: number | null; price?: number | null; whole?: boolean;
  /** Fits the request at hand. Others stay on the map in a quiet colour, so the desk sees what it is leaving out. */
  fit?: boolean; tone?: "brand" | "good" | "muted" | "gold"; state?: { text: string; tone: Tone }; note?: string; href?: string; cta?: string;
};
/** Hotels on a map: a price on every pin, a card for the one that is chosen, and filters above. */
export function HotelMap({ spots, circle, filters = true, height = 420, title, hint, side }: { spots: Spot[]; circle?: { lat: number; lng: number; km: number }; filters?: boolean; height?: number; title?: ReactNode; hint?: ReactNode; side?: ReactNode }) {
  const { t, lang } = useT();
  const [id, setId] = useState<string | null>(null), [hood, setHood] = useState(""), [stars, setStars] = useState(0), [max, setMax] = useState(0), [only, setOnly] = useState(false);
  const mixed = spots.some((s) => s.fit === false) && spots.some((s) => s.fit);
  const prices = spots.flatMap((s) => (s.price ? [s.price] : [])), step = 10000, top = Math.ceil(Math.max(0, ...prices) / step) * step, low = Math.ceil(Math.min(top, ...prices) / step) * step;
  const limits = [...new Set([0.25, 0.5, 0.75].map((x) => Math.round((low + (top - low) * x) / step) * step))].filter((x) => x >= low && x < top);
  const shown = spots.filter((s) => (!hood || s.hood === hood) && s.stars >= stars && (!max || (s.price ?? 0) <= max) && (!only || s.fit));
  const s = shown.find((x) => x.id === id);
  const pick = "field min-h-11! w-auto! flex-1 text-sm! sm:flex-none";
  return (
    <section className="border-[1.5px] border-line-strong bg-surface">
      {(title || side) && <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b-[1.5px] border-line-strong px-5 py-3 sm:px-6"><div><h2 className="font-sans text-[1.18rem] font-bold">{title}</h2>{hint && <p className="text-sm text-muted">{hint}</p>}</div>{side}</div>}
      {filters && spots.length > 1 && (
        // These belong to the map alone: a form around it neither submits them nor reacts to them.
        <div className="flex flex-wrap items-center gap-2.5 border-b border-line px-5 py-3 sm:px-6" onChange={(e) => e.stopPropagation()}>
          <select aria-label={t("الموقع", "Area")} value={hood} onChange={(e) => setHood(e.target.value)} className={pick}><option value="">{t("كل الأحياء", "All areas")}</option>{[...new Set(spots.map((x) => x.hood))].sort().map((x) => <option key={x}>{x}</option>)}</select>
          <select aria-label={t("التصنيف", "Category")} value={stars} onChange={(e) => setStars(+e.target.value)} className={pick}><option value={0}>{t("كل التصنيفات", "Any category")}</option>{[3, 4, 5].map((x) => <option key={x} value={x}>{x === 5 ? t("5 نجوم", "5 stars") : t(`${x} نجوم فأكثر`, `${x} stars or more`)}</option>)}</select>
          {limits.length > 0 && <select aria-label={t("السعر", "Price")} value={max} onChange={(e) => setMax(+e.target.value)} className={pick}><option value={0}>{t("كل الأسعار", "Any price")}</option>{limits.map((x) => <option key={x} value={x}>{t(`حتى ${money(x, "ar")}`, `Up to ${money(x, "en")}`)}</option>)}</select>}
          {mixed && <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-bold text-brand"><input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />{t("المناسبة للطلب فقط", "Suitable only")}</label>}
          <span className="ms-auto text-sm text-muted" aria-live="polite">{t(`${num(shown.length, "ar")} على الخريطة`, `${num(shown.length, "en")} on the map`)}</span>
        </div>
      )}
      <div className="relative">
        <MapView bare height={height} circle={circle} selected={s?.id ?? null} onSelect={setId}
          pins={shown.map((x) => ({ id: x.id, lat: x.lat, lng: x.lng, label: x.name, tone: x.tone ?? (x.fit === false ? "muted" : "brand"), pill: x.price ? money(x.price, lang) : x.name }))} />
        {!shown.length && <p className="absolute inset-x-0 top-1/2 z-[500] mx-auto w-fit -translate-y-1/2 border-[1.5px] border-line-strong bg-surface px-5 py-3 font-bold">{t("لا فنادق بهذه المواصفات", "No hotels match")}</p>}
        {s && (
          <article aria-label={s.name} className="pop z-[500] border-brand bg-surface max-sm:border-t-[1.5px] sm:absolute sm:start-4 sm:bottom-4 sm:w-80 sm:border-[1.5px]">
            <div className="relative">{s.photo ? <img src={s.photo} alt="" className="aspect-[2.4/1] w-full object-cover" /> : <div className="h-14 bg-brand-tint" />}
              <button type="button" onClick={() => setId(null)} aria-label={t("إغلاق", "Close")} className="absolute end-0 top-0 grid size-11 place-items-center bg-brand text-white -outline-offset-4 hover:bg-brand-deep"><X /></button>
              {s.state && <Badge tone={s.state.tone} className="absolute start-0 bottom-0">{s.state.text}</Badge>}</div>
            <div className="space-y-1 px-4 py-3.5"><h3 className="font-sans text-[1.12rem] font-bold text-ink">{s.name}</h3>
              <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted"><Stars n={s.stars} lang={lang} /><span aria-hidden>▪</span><span>{s.hood}{s.km != null && `${sep(lang)}${t(`يبعد ${km(s.km, "ar")}`, `${km(s.km, "en")} away`)}`}</span></p>
              {s.price && <p className="font-bold text-brand">{s.whole ? money(s.price, lang) : t(`من ${money(s.price, "ar")} للغرفة في الليلة`, `From ${money(s.price, "en")} per room per night`)}</p>}
              {s.note && <p className="text-sm text-muted">{s.note}</p>}
              {s.href && <Link href={s.href} className="inline-flex min-h-10 items-center font-bold text-brand underline underline-offset-4">{s.cta ?? t("تفاصيل الفندق", "Hotel details")}</Link>}</div>
          </article>
        )}
      </div>
    </section>
  );
}

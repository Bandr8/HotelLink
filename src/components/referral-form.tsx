"use client";
import { useEffect, useRef, useState } from "react";
import { Spinner, UserPlus } from "./icons";
import { referralPreview } from "@/app/actions";
import { ActionForm, Check2, Chips, DateInput, Field, Select, Stepper, Submit, useT, type Action } from "./client";
import { Badge, Card, CardHead, LinkButton, Note, cn } from "./ui";
import { HotelMap } from "./hotel-map";
import { count, day, km, money, num, sep } from "@/core/format";
import { AMENITIES, MATCH_REASONS, ROOM_KINDS } from "@/core/labels";
import { addDays, nightsBetween } from "@/core/dates";
import type { MatchList } from "@/server/referrals";
import type { Place } from "./register-form";

export function MatchRow({ m, manual, checked, onCheck, name }: { m: MatchList["matches"][number]; manual: boolean; checked?: boolean; onCheck?: (v: boolean) => void; name?: string }) {
  const { t, lang, n } = useT();
  const part = (ar: string, en: string, v: number, of: number) => `${t(ar, en)} ${num(v, lang)}/${of}`;
  const why = [part("المسافة", "Distance", m.parts.distance, 30), part("السعر", "Price", m.parts.budget, 20), part("التصنيف", "Category", m.parts.category, 15), part("الشراكة", "Partnership", m.parts.partner, 15), part("الغرفة", "Room", m.parts.room, 10), part("المتطلبات", "Requirements", m.parts.needs, 10)].join(sep(lang));
  return (
    <label title={`${t("التوافق", "Match")} ${m.score}/100${sep(lang)}${why}`} className={cn("flex gap-3 px-5 py-4 has-checked:bg-brand-tint", manual && "cursor-pointer hover:bg-brand-tint")}>
      <span className="min-w-0 flex-1">
        <span className="block text-[1.08rem] font-bold">{n(m)}{m.preferred && <span className="ms-2 text-xs font-normal text-muted">{t("شريك مفضّل", "Preferred")}</span>}</span>
        <span className="block text-sm text-muted">{n(m, "hood")}{sep(lang)}{km(m.distanceKm, lang)}{sep(lang)}{count(m.stars, "star", lang)}</span>
        <span className="block text-sm text-muted">{m.returned ? t(`${count(m.returned, "referral", lang)} إلى فندقك خلال آخر 30 يومًا`, `${count(m.returned, "referral", lang)} to your hotel in the last 30 days`) : t("لم يُحِل إليك ضيوفًا خلال آخر 30 يومًا", "No referrals to you in the last 30 days")}</span>
        {m.missing.length > 0 && <span className="block text-sm text-wait">{t("لا يذكر:", "Not listed:")} {m.missing.map((x) => AMENITIES[x][lang]).join(sep(lang))}</span>}
      </span>
      <span className="flex flex-col items-end justify-center gap-2.5">{manual && <input type="checkbox" name={name} value={m.id} checked={checked} onChange={(e) => onCheck?.(e.target.checked)} />}{m.fromPrice && <span className="text-sm font-bold whitespace-nowrap text-brand">{t("من", "from")} {money(m.fromPrice, lang)}</span>}</span>
    </label>
  );
}

const RADII = [2, 5, 10, 15, 25, 40, 100];
/** Quick by default: a phone number, three counters and a budget. Everything else has a sensible answer already and sits folded below. */
export function ReferralForm({ action, cities, hoods, me, draft, sample, today }: { action: Action; cities: Place[]; hoods: Place[]; me: { city_id: string; neighborhood_id: string; stars: number; max_radius_km: number }; draft: any; /** The public demo fills in a made-up number, so nobody has to type a real one. */ sample?: boolean; today: string }) {
  const { t, lang, n } = useT();
  const v = draft ?? {};
  const [ci, setCi] = useState<string>(v.check_in && v.check_in >= today ? v.check_in : today);
  const [nights, setNights] = useState<number | "">(v.check_out ? nightsBetween(v.check_in, v.check_out) : 1);
  const [rooms, setRooms] = useState<number | "">(v.rooms ?? 1);
  const [guests, setGuests] = useState<number | "" | null>(v.guests_count ?? null);
  const [budget, setBudget] = useState<string>(v.budget ? String(v.budget / 100) : "");
  const [basis, setBasis] = useState<string>(v.budget_basis ?? "total");
  const [city, setCity] = useState<string>(v.city_id ?? me.city_id);
  const [hood, setHood] = useState<string>(v.neighborhood_id ?? (city === me.city_id ? me.neighborhood_id : ""));
  const [radius, setRadius] = useState<number>(v.radius_km ?? Math.min(5, me.max_radius_km)), [stars, setStars] = useState<number>(v.min_stars ?? me.stars), [kind, setKind] = useState<string>(v.room_kind ?? "any");
  const [more, setMore] = useState(!!(v.needs?.length || v.notes));
  const [mode, setMode] = useState<"auto" | "manual">(v.match_mode ?? "auto");
  const [picked, setPicked] = useState<string[]>([]);
  const [res, setRes] = useState<MatchList | null>(null);
  const [state, setState] = useState<{ busy: boolean; error: string }>({ busy: true, error: "" });
  const box = useRef<HTMLDivElement>(null), seq = useRef(0), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const co = addDays(ci, +nights || 1), people = guests ?? (+rooms || 1) * 2, whole = Math.round((+budget || 0) * 100) * (+nights || 1) * (basis === "per_room" ? +rooms || 1 : 1);
  const refresh = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const form = box.current?.closest("form");
      if (!form) return;
      const me = ++seq.current, fd = new FormData(form);
      // The list is useful before a budget is typed, so until then price does not affect the order.
      if (!+(fd.get("budget") as string)) fd.set("budget", "1000000");
      setState({ busy: true, error: "" });
      try {
        const r = await referralPreview(fd);
        if (me !== seq.current) return;
        if (r.ok) { setRes(r.data); setPicked((p) => p.filter((id) => r.data.matches.some((m) => m.id === id && m.eligible))); }
        setState({ busy: false, error: r.ok ? "" : r.error });
      } catch { if (me === seq.current) setState({ busy: false, error: t("تعذر تحديث القائمة.", "Could not update the list.") }); }
    }, 450);
  };
  useEffect(refresh, [ci, nights, rooms, guests, city, hood, radius, stars, kind, basis]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const ok = res?.matches.filter((m) => m.eligible) ?? [];
  const invite = res?.matches.filter((m) => m.reasons.length === 1 && m.reasons[0] === "not_partner") ?? [];
  const no = res?.matches.filter((m) => !m.eligible && !invite.includes(m) && !m.reasons.includes("not_partner")) ?? [];
  const target = mode === "auto" ? ok.length : picked.length;
  const kinds: [string, string][] = [["any", t("أي نوع مناسب", "Any suitable type")], ...Object.entries(ROOM_KINDS).map(([k, x]) => [k, x[lang]] as [string, string])];
  const place = `${n(cities.find((c) => c.id === city))}${t("، ", ", ")}${hood ? n(hoods.find((h) => h.id === hood)) : t("وسط المدينة", "city centre")}`;
  return (
    <ActionForm action={action} onChange={refresh} className="grid items-start gap-5.5 lg:grid-cols-[1fr_22rem] lg:grid-rows-[auto_1fr] xl:grid-cols-[1fr_27.1rem]">
      <div ref={box} className="min-w-0 space-y-5.5">
        <Card><CardHead title={t("بيانات الضيف", "Guest details")}><span className="text-sm text-muted">{t("يصل رابط العرض والدفع إلى هذا الرقم بعد ترشيح الفندق.", "The offer and payment link goes to this number once you recommend a hotel.")}</span></CardHead><div className="sheet flush sm:grid-cols-2">
          <Field label={t("رقم جوال الضيف", "Guest's mobile")} tag={t("مطلوب", "Required")} name="guest_phone" type="tel" dir="ltr" required placeholder="05X XXX XXXX" defaultValue={v.guest_phone ?? (sample ? "0500000000" : undefined)} hint={sample ? t("رقم وهمي للتجربة. لا تكتب رقم شخص حقيقي.", "A made-up number for the demo. Do not enter a real person's.") : undefined} autoFocus className="[&_input]:rtl:text-right" />
          <Field label={t("اسم الضيف (اختياري)", "Guest's name (optional)")} name="guest_name" defaultValue={v.guest_name ?? (sample ? "ضيف تجريبي" : undefined)} />
        </div></Card>
        <Card><CardHead title={t("تفاصيل الإقامة", "The stay")}><span className="text-sm text-muted">{place}</span></CardHead>
          <div className="sheet flush thin grid-cols-2 sm:grid-cols-[1fr_1fr_1fr_1.4fr]">
            <Stepper label={t("عدد الغرف", "Rooms")} name="rooms" max={50} value={rooms} onChange={setRooms} />
            <Stepper label={t("عدد الضيوف", "Guests")} name="guests_count" max={200} value={people} onChange={setGuests} />
            <Stepper label={t("عدد الليالي", "Nights")} name="nights" max={60} value={nights} onChange={setNights} />
            <Field label={basis === "total" ? t("الميزانية لكل الغرف في الليلة", "Budget per night, all rooms") : t("ميزانية الغرفة في الليلة", "Budget per room per night")} name="budget"><span className="mt-1.5 flex items-center gap-2 text-xl font-bold"><input id="f-budget" name="budget" type="number" inputMode="decimal" min={1} step="any" required placeholder="1500" value={budget} onChange={(e) => setBudget(e.target.value)} className="field order-1 min-h-10! text-xl! rtl:order-none" style={{ width: `${Math.max(4, budget.length) + 1.5}ch` }} /><span>{t("ر.س", "SAR")}</span></span></Field>
          </div>
          <input type="hidden" name="check_out" value={co} />
          <dl className="facts grid-cols-3 border-t border-line">{[[t("الوصول", "Check-in"), day(ci, lang)], [t("المغادرة", "Check-out"), day(co, lang)], [t("الميزانية الكلية", "Total budget"), whole ? money(whole, lang) : "–"]].map(([k, x]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="font-bold">{x}</dd></div>)}</dl>
        </Card>
        {res && <HotelMap title={t("الفنادق على الخريطة", "Hotels on the map")} hint={t(`الأزرق يناسب الطلب، ضمن ${km(res.radius, "ar")} من ${place}`, `Blue pins fit the request, within ${km(res.radius, "en")} of ${place}`)} height={380} circle={{ ...res.origin, km: res.radius }}
          spots={[...ok, ...no, ...invite].filter((m) => !m.reasons.includes("other_city") && !m.reasons.includes("blocked")).map((m) => ({ id: m.id, lat: m.lat, lng: m.lng, name: n(m)!, hood: n(m, "hood")!, stars: m.stars, photo: m.photo, km: m.distanceKm, price: m.fromPrice, fit: m.eligible,
            state: m.eligible ? { text: t("يناسب الطلب", "Fits the request"), tone: "good" as const } : { text: MATCH_REASONS[m.reasons[0]][lang], tone: "neutral" as const }, note: m.eligible ? t("سعر تقديري. يؤكد الفندق التوفّر والسعر في عرضه.", "Estimated price. The hotel confirms rooms and price in its offer.") : undefined }))} />}
        <Card><details open={more} onToggle={(e) => setMore(e.currentTarget.open)}>
          <summary className="fold min-h-16 flex-wrap items-center! px-5 py-3 sm:px-6"><span className="text-[1.18rem] font-bold text-brand">{t("إعدادات متقدمة", "More options")}</span><span className="text-sm text-muted">{t("اختياري", "Optional")}</span><span className="ms-auto text-sm text-muted max-sm:hidden">{more ? t("معايير البحث ومتطلبات الضيف", "Search criteria and guest requirements") : [count(stars, "star", lang), t(`ضمن ${radius} كم`, `within ${radius} km`), kinds.find((k) => k[0] === kind)![1]].join(sep(lang))}</span></summary>
          <div className="border-t-[1.5px] border-line-strong"><div className="sheet flush thin sm:grid-cols-3">
            <Field label={t("تاريخ الوصول", "Check-in date")} name="check_in"><DateInput name="check_in" label={t("تاريخ الوصول", "Check-in date")} min={today} value={ci} onChange={setCi} /></Field>
            <Field label={t("المدينة", "City")} name="city_id"><Select name="city_id" value={city} onChange={(e) => { setCity(e.target.value); setHood(e.target.value === me.city_id ? me.neighborhood_id : ""); }} options={cities.map((c) => [c.id, n(c)])} /></Field>
            <Field label={t("قرب حي", "Near")} name="neighborhood_id"><Select name="neighborhood_id" value={hood} onChange={(e) => setHood(e.target.value)} options={[["", t("وسط المدينة", "City centre")], ...hoods.filter((h) => h.city_id === city).map((h) => [h.id, n(h)] as [string, string])]} /></Field>
            <Field label={t("نطاق البحث", "Search radius")} name="radius_km"><Select name="radius_km" value={radius} onChange={(e) => setRadius(+e.target.value)} options={[...new Set([...RADII, radius])].sort((a, b) => a - b).map((x) => [x, km(x, lang)])} /></Field>
            <Field label={t("أقل تصنيف للفندق", "Minimum category")} name="min_stars"><Select name="min_stars" value={stars} onChange={(e) => setStars(+e.target.value)} options={[1, 2, 3, 4, 5].map((x) => [x, count(x, "star", lang)])} /></Field>
            <Field label={t("نوع الغرفة", "Room type")} name="room_kind"><Select name="room_kind" value={kind} onChange={(e) => setKind(e.target.value)} options={kinds} /></Field>
            <Field label={t("احتساب الميزانية", "Budget covers")} name="budget_basis"><Select name="budget_basis" value={basis} onChange={(e) => setBasis(e.target.value)} options={[["total", t("كل الغرف في الليلة", "All rooms, per night")], ["per_room", t("الغرفة الواحدة في الليلة", "Each room, per night")]]} /></Field>
            <Field label={t("مهلة استقبال العروض", "Time for hotels to respond")} name="response_hours" className="sm:col-span-2"><Select name="response_hours" defaultValue={6} options={[1, 2, 6, 12, 24, 48].map((x) => [x, count(x, "hour", lang)])} /></Field>
          </div>
          <div className="border-t border-line px-5 py-4 sm:px-6"><p className="mb-3 font-bold text-brand">{t("متطلبات إضافية", "Additional requirements")}</p><Chips name="needs" defaultValue={v.needs} options={Object.entries(AMENITIES).map(([k, x]) => [k, x[lang]])} /><p className="mt-3 text-sm text-muted">{t("تنعكس هذه الخيارات على ترتيب الفنادق المطابقة للطلب.", "These affect the order of the matching hotels.")}</p></div>
          <div className="border-t border-line [&>.cell]:border-0"><Field label={t("ملاحظة للفنادق", "Note to hotels")} name="notes" hint={t("لا تكتب اسم الضيف أو رقمه هنا، فالملاحظة تظهر للفنادق.", "Do not write the guest's name or number here. Hotels can see this note.")}><textarea id="f-notes" name="notes" rows={2} maxLength={500} defaultValue={v.notes} className="field" /></Field></div></div>
        </details></Card>
      </div>
      <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <Card aria-busy={state.busy}>
          <CardHead title={t("الفنادق المطابقة", "Matching hotels")} hint={t("الأسعار تقديرية للغرفة الواحدة في الليلة", "Prices are estimates per room per night")}>{state.busy && <Spinner className="text-brand" />}</CardHead>
          <div className="flex border-b-[1.5px] border-line-strong">{(["auto", "manual"] as const).map((k) => <label key={k} className={cn("flex min-h-12.5 flex-1 cursor-pointer items-center justify-center font-bold has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-serial", mode === k ? "bg-brand text-white" : "text-brand hover:bg-brand-tint")}><input type="radio" name="match_mode" value={k} checked={mode === k} onChange={() => setMode(k)} className="sr-only" />{k === "auto" ? t("إرسال للجميع", "Send to all") : t("اختيار يدوي", "Choose manually")}</label>)}</div>
          {state.error ? <Note tone="wait" className="m-4">{state.error}</Note> : !res ? <div className="space-y-2 p-4"><div className="skeleton h-20" /><div className="skeleton h-20" /></div>
            : ok.length ? <><div className="max-h-[27rem] divide-y divide-line overflow-y-auto">{ok.map((m) => <MatchRow key={m.id} m={m} manual={mode === "manual"} name="recipients" checked={picked.includes(m.id)} onCheck={(c) => setPicked(c ? [...picked, m.id] : picked.filter((x) => x !== m.id))} />)}</div>
              <p className="border-t border-line px-5 py-4 text-center text-sm font-bold text-brand">{mode === "auto" ? t("مرتّبة حسب توافقها مع طلب الضيف", "Ordered by fit with the guest's request") : t(`اخترت ${num(picked.length, lang)} من أصل ${num(ok.length, lang)}`, `${num(picked.length, lang)} of ${num(ok.length, lang)} chosen`)}</p></>
            : <p className="px-5 py-8 text-center text-muted">{t("لا يوجد شريك مطابق بهذه المواصفات. وسّع نطاق البحث أو خفّض التصنيف من الإعدادات المتقدمة.", "No partner fits this request. Widen the radius or lower the category under More options.")}</p>}
          {!!no.length && <details className="border-t border-line text-sm"><summary className="px-5 py-3 text-muted underline decoration-line underline-offset-[5px]">{t("شركاء غير مطابقين ولماذا", "Partners left out, and why")}</summary><ul className="space-y-2 px-5 pb-4">{no.map((m) => <li key={m.id} className="flex flex-wrap items-center gap-1.5"><span>{n(m)}</span>{m.reasons.map((x) => <Badge key={x} className="min-h-6 px-2 text-xs">{MATCH_REASONS[x][lang]}</Badge>)}</li>)}</ul></details>}
          {!!invite.length && <div className="border-t border-line px-5 py-3 text-sm"><p className="mb-1 text-muted">{t("مناسبة لكنها ليست شريكة لك بعد:", "Suitable, but not your partners yet:")}</p>{invite.map((m) => <LinkButton key={m.id} size="sm" variant="ghost" className="-ms-4" href={`/app/partners/${m.id}`}><UserPlus />{n(m)}</LinkButton>)}</div>}
        </Card>
      </div>
      <Card className="lg:col-start-1">
        <div className="px-5 py-3 sm:px-6"><Check2 name="consent" defaultChecked={false} label={t("وافق الضيف على مشاركة متطلبات إقامته وتلقّي رابط العرض والدفع عبر واتساب.", "The guest agreed to share the stay requirements and to receive the offer and payment link on WhatsApp.")} hint={t("ترى الفنادق تفاصيل الإقامة فقط. يظهر اسم الضيف ورقمه للفندق المستضيف بعد تأكيد الحجز.", "Hotels see the stay only. The guest's name and number appear to the hosting hotel once the booking is confirmed.")} /></div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line px-5 py-5.5 sm:px-6">
          <Submit size="lg" className="max-sm:w-full sm:min-w-80" value="send" name="_intent">{target ? target === 1 ? t("طلب عرض من فندق واحد", "Request an offer from 1 hotel") : t(`طلب عروض من ${lang === "ar" && target === 2 ? "فندقين" : count(target, "hotel", lang)}`, `Request offers from ${count(target, "hotel", lang)}`) : t("طلب عروض", "Request offers")}</Submit>
          <Submit size="lg" variant="secondary" className="max-sm:w-full" value="draft" name="_intent">{t("حفظ كمسودة", "Save as draft")}</Submit>
          <span className="ms-auto text-sm text-muted">{t("طلب عروض فقط، دون حجز", "This requests offers only, not a booking")}</span>
        </div>
      </Card>
    </ActionForm>
  );
}

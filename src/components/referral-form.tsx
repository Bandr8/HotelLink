"use client";
import { useEffect, useRef, useState } from "react";
import { Send, Spinner, Star, UserPlus } from "./icons";
import { Seal } from "./marks";
import { referralPreview } from "@/app/actions";
import { ActionForm, Check2, Chips, DateInput, Field, Select, Submit, useT, type Action } from "./client";
import { Badge, Card, CardHead, LinkButton, Note, Stars, cn } from "./ui";
import { MapView } from "./map";
import { count, money, num, sep } from "@/core/format";
import { AMENITIES, MATCH_REASONS, ROOM_KINDS } from "@/core/labels";
import { addDays, nightsBetween } from "@/core/dates";
import type { MatchList } from "@/server/referrals";
import type { Place } from "./register-form";

export function MatchRow({ m, manual, checked, onCheck, name }: { m: MatchList["matches"][number]; manual: boolean; checked?: boolean; onCheck?: (v: boolean) => void; name?: string }) {
  const { t, lang, n } = useT();
  const why = [t(`المسافة ${num(m.parts.distance, lang)}/30`, `Distance ${num(m.parts.distance, lang)}/30`), t(`السعر ${num(m.parts.budget, lang)}/20`, `Price ${num(m.parts.budget, lang)}/20`), t(`التصنيف ${num(m.parts.category, lang)}/15`, `Category ${num(m.parts.category, lang)}/15`), t(`الشراكة ${num(m.parts.partner, lang)}/15`, `Partnership ${num(m.parts.partner, lang)}/15`), t(`الغرفة ${num(m.parts.room, lang)}/10`, `Room ${num(m.parts.room, lang)}/10`), t(`الطلبات ${num(m.parts.needs, lang)}/10`, `Requirements ${num(m.parts.needs, lang)}/10`)].join(sep(lang));
  return (
    <label className={cn("flex items-center gap-3 px-4 py-3", manual && "cursor-pointer hover:bg-refer-soft")}>
      {manual && <input type="checkbox" name={name} value={m.id} checked={checked} onChange={(e) => onCheck?.(e.target.checked)} />}<Seal seed={m.id} name={n(m)} className="size-11" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 font-medium">{n(m)}{m.preferred && <span title={t("شريك مفضل", "Preferred partner")} className="text-serial"><Star /><span className="sr-only">{t("شريك مفضل", "Preferred partner")}</span></span>}</span>
        <span className="flex flex-wrap gap-x-3 text-sm text-muted"><span>{n(m, "hood")}{sep(lang)}{t(`${num(m.distanceKm, lang, 1)} كم`, `${num(m.distanceKm, lang, 1)} km`)}</span><Stars n={m.stars} lang={lang} />{m.fromPrice && <span>{t("من", "from")} {money(m.fromPrice, lang)}</span>}</span>
        {m.missing.length > 0 && <span className="block text-xs text-wait">{t("لا يذكر:", "Not listed:")} {m.missing.map((x) => AMENITIES[x][lang]).join(sep(lang))}</span>}
      </span>
      <span className="text-center" title={why}><span className="block font-display text-2xl leading-none font-bold text-brand">{m.score}</span><span className="text-xs text-muted">{t("توافق", "match")}</span></span>
    </label>
  );
}

export function ReferralForm({ action, cities, hoods, me, draft, today }: { action: Action; cities: Place[]; hoods: Place[]; me: { city_id: string; neighborhood_id: string; stars: number; max_radius_km: number }; draft: any; today: string }) {
  const { t, lang, n } = useT();
  const v = draft ?? {};
  const [ci, setCi] = useState<string>(v.check_in && v.check_in >= today ? v.check_in : today);
  const [co, setCo] = useState<string>(v.check_out && v.check_out > ci ? v.check_out : addDays(today, 1));
  const [city, setCity] = useState<string>(v.city_id ?? me.city_id);
  const [rooms, setRooms] = useState<number>(v.rooms ?? 1);
  const [mode, setMode] = useState<"auto" | "manual">(v.match_mode ?? "auto");
  const [picked, setPicked] = useState<string[]>([]);
  const [res, setRes] = useState<MatchList | null>(null);
  const [state, setState] = useState<{ busy: boolean; error: string }>({ busy: true, error: "" });
  const box = useRef<HTMLDivElement>(null), seq = useRef(0), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const nights = nightsBetween(ci, co);
  const refresh = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const form = box.current?.closest("form");
      if (!form) return;
      const me = ++seq.current;
      setState({ busy: true, error: "" });
      try {
        const r = await referralPreview(new FormData(form));
        if (me !== seq.current) return;
        if (r.ok) { setRes(r.data); setPicked((p) => p.filter((id) => r.data.matches.some((m) => m.id === id && m.eligible))); }
        setState({ busy: false, error: r.ok ? "" : r.error });
      } catch { if (me === seq.current) setState({ busy: false, error: t("تعذر تحديث القائمة.", "Could not update the list.") }); }
    }, 450);
  };
  useEffect(refresh, [ci, co, city, rooms]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const ok = res?.matches.filter((m) => m.eligible) ?? [];
  const invite = res?.matches.filter((m) => m.reasons.length === 1 && m.reasons[0] === "not_partner") ?? [];
  const no = res?.matches.filter((m) => !m.eligible && !invite.includes(m) && !m.reasons.includes("not_partner")) ?? [];
  const target = mode === "auto" ? ok.length : picked.length;
  return (
    <ActionForm action={action} onChange={refresh} className="grid items-start gap-5 xl:grid-cols-[1fr_25rem]">
      <div ref={box} className="space-y-5">
        <Card><CardHead title={t("الضيف", "Guest")} /><div className="sheet flush sm:grid-cols-2">
          <Field label={t("اسم الضيف", "Guest name")} name="guest_name" required minLength={2} defaultValue={v.guest_name} autoFocus />
          <Field label={t("جوال الضيف", "Guest mobile")} name="guest_phone" type="tel" dir="ltr" required placeholder="05xxxxxxxx" defaultValue={v.guest_phone} />
        </div></Card>
        <Card><CardHead title={t("الإقامة المطلوبة", "Requested stay")}><span className="text-sm font-medium text-brand">{nights > 0 ? count(nights, "night", lang) : t("تواريخ غير صحيحة", "Invalid dates")}</span></CardHead><div className="sheet flush grid-cols-2 sm:grid-cols-[1.5fr_1.5fr_1fr_1fr]">
          <Field label={t("الوصول", "Check-in")} name="check_in" required><DateInput name="check_in" label={t("الوصول", "Check-in")} min={today} value={ci} onChange={(d) => { setCi(d); if (co <= d) setCo(addDays(d, Math.max(1, nights))); }} /></Field>
          <Field label={t("المغادرة", "Check-out")} name="check_out" required><DateInput name="check_out" label={t("المغادرة", "Check-out")} min={addDays(ci, 1)} value={co} onChange={setCo} /></Field>
          <Field label={t("عدد الغرف", "Rooms")} name="rooms" type="number" min={1} max={50} required value={rooms || ""} onChange={(e) => setRooms(+e.target.value)} />
          <Field key={draft ? "d" : rooms} label={t("عدد الضيوف", "Guests")} name="guests_count" type="number" min={1} max={200} required defaultValue={v.guests_count ?? rooms * 2} />
          <Field label={t("نوع الغرفة", "Room type")} name="room_kind" className="col-span-2 sm:col-span-1"><Select name="room_kind" defaultValue={v.room_kind ?? "any"} options={[["any", t("أي نوع مناسب", "Any suitable type")], ...Object.entries(ROOM_KINDS).map(([k, x]) => [k, x[lang]] as [string, string])]} /></Field>
          <Field label={t("الميزانية لليلة (ر.س)", "Budget per night (SAR)")} name="budget" type="number" min={1} step="any" required defaultValue={v.budget ? v.budget / 100 : undefined} placeholder="1500" />
          <Field label={t("الميزانية تشمل", "Budget covers")} name="budget_basis" className="sm:col-span-2"><Select name="budget_basis" defaultValue={v.budget_basis ?? "total"} options={[["total", t("كل الغرف", "All rooms")], ["per_room", t("الغرفة الواحدة", "Each room")]]} /></Field>
        </div></Card>
        <Card><CardHead title={t("المكان والمستوى", "Area and category")} /><div className="sheet flush grid-cols-2 sm:grid-cols-4">
          <Field label={t("المدينة", "City")} name="city_id"><Select name="city_id" value={city} onChange={(e) => setCity(e.target.value)} options={cities.map((c) => [c.id, n(c)])} /></Field>
          <Field label={t("قرب حي", "Near")} name="neighborhood_id"><Select key={city} name="neighborhood_id" defaultValue={v.neighborhood_id ?? (city === me.city_id ? me.neighborhood_id : "")} options={[["", t("وسط المدينة", "City centre")], ...hoods.filter((h) => h.city_id === city).map((h) => [h.id, n(h)] as [string, string])]} /></Field>
          <Field label={t("ضمن نطاق (كم)", "Within (km)")} name="radius_km" type="number" min={1} max={500} required defaultValue={v.radius_km ?? Math.min(15, me.max_radius_km)} />
          <Field label={t("أقل تصنيف", "Minimum stars")} name="min_stars"><Select name="min_stars" defaultValue={v.min_stars ?? me.stars} options={[1, 2, 3, 4, 5].map((x) => [x, `★ ${x}`])} /></Field>
        </div></Card>
        <Card><details open={!!(v.needs?.length || v.notes)}><summary className="fold px-5 py-3 font-display text-lg font-bold text-brand">{t("متطلبات إضافية", "Additional requirements")} <span className="font-sans text-sm font-normal text-muted">{t("اختياري", "Optional")}</span></summary><div className="space-y-4 border-t-[1.5px] border-line-strong p-5">
          <Chips name="needs" defaultValue={v.needs} options={Object.entries(AMENITIES).map(([k, x]) => [k, x[lang]])} />
          <Field label={t("ملاحظة للفنادق", "Note to hotels")} name="notes" hint={t("لا تكتب اسم الضيف أو رقمه هنا، فالملاحظة تظهر للفنادق.", "Do not write the guest's name or number here. Hotels can see this note.")}><textarea id="f-notes" name="notes" rows={2} maxLength={500} defaultValue={v.notes} className="field" /></Field>
          <Field label={t("مهلة استقبال العروض", "Time for hotels to respond")} name="response_hours"><Select name="response_hours" defaultValue={6} options={[[1, count(1, "hour", lang)], [2, count(2, "hour", lang)], [6, count(6, "hour", lang)], [12, count(12, "hour", lang)], [24, count(24, "hour", lang)], [48, count(48, "hour", lang)]]} /></Field>
        </div></details></Card>
      </div>
      <div className="space-y-4 xl:sticky xl:top-5">
        <Card aria-busy={state.busy}>
          <CardHead title={t("الفنادق المؤهلة", "Eligible hotels")} hint={res ? t(`${count(ok.length, "hotel", lang)} من شركائك`, `${count(ok.length, "hotel", lang)} among your partners`) : ""}>{state.busy && <Spinner className="text-brand" />}</CardHead>
          <div className="flex border-b-[1.5px] border-line-strong">{(["auto", "manual"] as const).map((k) => <label key={k} className={cn("flex min-h-11 flex-1 cursor-pointer items-center justify-center border-line-strong text-sm font-semibold first:border-e-[1.5px] has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-serial", mode === k ? "bg-brand text-white" : "text-brand hover:bg-brand-tint")}><input type="radio" name="match_mode" value={k} checked={mode === k} onChange={() => setMode(k)} className="sr-only" />{k === "auto" ? t("إرسال للجميع", "Send to all") : t("اختيار يدوي", "Choose manually")}</label>)}</div>
          {state.error ? <Note tone="wait" className="m-4">{state.error}</Note> : !res ? <div className="space-y-2 p-4"><div className="skeleton h-14" /><div className="skeleton h-14" /></div>
            : ok.length ? <div className="max-h-96 divide-y divide-line overflow-y-auto">{ok.map((m) => <MatchRow key={m.id} m={m} manual={mode === "manual"} name="recipients" checked={picked.includes(m.id)} onCheck={(c) => setPicked(c ? [...picked, m.id] : picked.filter((x) => x !== m.id))} />)}</div>
            : <p className="px-5 py-8 text-center text-sm text-muted">{t("لا يوجد شريك مؤهل بهذه المواصفات. وسّع النطاق أو خفّض التصنيف.", "No partner fits this request. Widen the radius or lower the category.")}</p>}
          {!!no.length && <details className="border-t border-line text-sm"><summary className="px-5 py-3 text-muted">{t("شركاء غير مؤهلين ولماذا", "Partners left out, and why")}</summary><ul className="space-y-2 px-5 pb-4">{no.map((m) => <li key={m.id} className="flex flex-wrap items-center gap-1.5"><span>{n(m)}</span>{m.reasons.map((x) => <Badge key={x}>{MATCH_REASONS[x][lang]}</Badge>)}</li>)}</ul></details>}
          {!!invite.length && <div className="border-t border-line px-5 py-3 text-sm"><p className="mb-1 text-muted">{t("مناسبة لكنها ليست شريكة لك بعد:", "Suitable, but not your partners yet:")}</p>{invite.map((m) => <LinkButton key={m.id} size="sm" variant="ghost" className="-ms-3" href={`/app/partners/${m.id}`}><UserPlus />{n(m)}</LinkButton>)}</div>}
        </Card>
        {res && ok.length > 0 && <details className="border-[1.5px] border-line-strong bg-surface"><summary className="px-5 py-3 text-sm font-semibold text-brand underline decoration-line-strong/40 underline-offset-[5px]">{t("عرض على الخريطة", "Show on map")}</summary><div className="p-3 pt-0"><MapView height={260} circle={{ ...res.origin, km: res.radius }} pins={ok.map((m, i) => ({ id: m.id, lat: m.lat, lng: m.lng, label: n(m), text: String(i + 1) }))} /></div></details>}
        <Card className="border-[3px] p-4">
          <Check2 name="consent" defaultChecked={false} label={t("وافق الضيف على مشاركة طلبه مع الفنادق الشريكة", "The guest agreed to share this request with partner hotels")} hint={t("لا يظهر اسمه ورقمه للفنادق قبل الحجز.", "Hotels do not see their name or number before booking.")} />
          <Submit size="lg" className="mt-2 w-full" value="send" name="_intent"><Send className="rtl:-scale-x-100" />{target ? t(`إرسال إلى ${count(target, "hotel", lang)}`, `Send to ${count(target, "hotel", lang)}`) : t("إرسال الطلب", "Send request")}</Submit>
          <Submit variant="ghost" className="mt-1 w-full" value="draft" name="_intent">{t("حفظ كمسودة", "Save as draft")}</Submit>
        </Card>
      </div>
    </ActionForm>
  );
}

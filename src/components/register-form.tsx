"use client";
import { useState } from "react";
import { Locate, Plus, Trash } from "./icons";
import { ActionForm, Check2, Chips, Field, Select, Submit, useT, type Action } from "./client";
import { Button, Card, CardHead } from "./ui";
import { MapView } from "./map";
import { count } from "@/core/format";
import { AMENITIES, CATEGORIES, ROOM_KINDS } from "@/core/labels";
import { toast } from "sonner";

export type Place = { id: string; city_id?: string; name_ar: string; name_en: string; lat: number; lng: number };
/** Address and map position, shared by registration and the hotel profile. */
export function LocationFields({ cities, hoods, value }: { cities: Place[]; hoods: Place[]; value?: any }) {
  const { t, n } = useT();
  const [city, setCity] = useState<string>(value?.city_id ?? "riyadh");
  const list = hoods.filter((h) => h.city_id === city);
  const [hood, setHood] = useState<string>(value?.neighborhood_id ?? list[0]?.id);
  const start = hoods.find((h) => h.id === hood) ?? cities[0];
  const [pos, setPos] = useState({ lat: value?.lat ?? start.lat, lng: value?.lng ?? start.lng });
  const goHood = (id: string) => { const h = hoods.find((x) => x.id === id)!; setHood(id); setPos({ lat: h.lat, lng: h.lng }); };
  return (
    <div className="sheet flush sm:grid-cols-2">
      <Field label={t("المدينة", "City")} name="city_id" required><Select name="city_id" value={city} onChange={(e) => { setCity(e.target.value); goHood(hoods.find((h) => h.city_id === e.target.value)!.id); }} options={cities.map((c) => [c.id, n(c)])} /></Field>
      <Field label={t("الحي", "Neighborhood")} name="neighborhood_id" required><Select name="neighborhood_id" value={hood} onChange={(e) => goHood(e.target.value)} options={list.map((h) => [h.id, n(h)])} /></Field>
      <Field label={t("العنوان الكامل", "Full address")} name="address" required minLength={5} defaultValue={value?.address} className="sm:col-span-2" />
      <div className="border-[1.5px] border-line-strong p-3 sm:col-span-2">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-medium text-brand">{t("الموقع على الخريطة", "Position on the map")}</span>
          <Button type="button" size="sm" variant="ghost" onClick={() => navigator.geolocation?.getCurrentPosition((p) => setPos({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }), () => toast.error(t("لم نتمكن من تحديد موقعك. اضغط على الخريطة.", "Could not get your location. Tap the map instead.")))}><Locate />{t("موقعي الحالي", "Use my location")}</Button></div>
        <MapView pins={[{ id: "me", ...pos, label: t("موقع الفندق", "Hotel position") }]} onPick={setPos} height={260} />
        <p className="mt-1 text-xs text-muted">{t("اضغط على الخريطة لضبط الموقع بدقة. تُحسب المسافات منه.", "Tap the map to set the exact position. Distances are measured from it.")}</p>
      </div>
      <Field label={t("خط العرض", "Latitude")} name="lat" type="number" step="any" min={15} max={33} dir="ltr" required value={pos.lat} onChange={(e) => setPos({ ...pos, lat: +e.target.value })} />
      <Field label={t("خط الطول", "Longitude")} name="lng" type="number" step="any" min={34} max={56} dir="ltr" required value={pos.lng} onChange={(e) => setPos({ ...pos, lng: +e.target.value })} />
    </div>
  );
}
const blank = { name_ar: "غرفة مزدوجة", name_en: "Double room", kind: "standard", capacity: 2, total_rooms: 20, base_price: 400 };
export function RegisterForm({ action, cities, hoods }: { action: Action; cities: Place[]; hoods: Place[] }) {
  const { t, lang } = useT();
  const opts = (o: Record<string, any>): [string, string][] => Object.entries(o).map(([k, v]) => [k, v[lang]]);
  const [rooms, setRooms] = useState([blank]);
  const set = (i: number, k: string, v: string | number) => setRooms(rooms.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <ActionForm action={action} className="space-y-6">
      <Card><CardHead title={t("هوية الفندق", "Hotel identity")} /><div className="sheet flush sm:grid-cols-2">
        <Field label={t("الاسم الرسمي بالعربية", "Official name in Arabic")} name="name_ar" dir="rtl" required minLength={3} />
        <Field label={t("الاسم الرسمي بالإنجليزية", "Official name in English")} name="name_en" dir="ltr" required minLength={3} />
        <Field label={t("رقم السجل التجاري", "Commercial registration number")} name="cr_number" inputMode="numeric" pattern="[0-9]{10}" dir="ltr" required hint={t("10 أرقام", "10 digits")} />
        <Field label={t("رقم ترخيص وزارة السياحة", "Ministry of Tourism licence number")} name="tourism_license" dir="ltr" required minLength={3} />
        <Field label={t("نوع المنشأة", "Property type")} name="category" required><Select name="category" options={opts(CATEGORIES)} /></Field>
        <Field label={t("التصنيف بالنجوم", "Star rating")} name="stars" required><Select name="stars" defaultValue={4} options={[1, 2, 3, 4, 5].map((n) => [n, count(n, "star", lang)])} /></Field>
      </div></Card>
      <Card><CardHead title={t("الموقع", "Location")} /><div><LocationFields cities={cities} hoods={hoods} /></div></Card>
      <Card><CardHead title={t("الغرف والخدمات", "Rooms and amenities")} hint={t("يمكنك تعديلها وإضافة الصور بعد التسجيل.", "You can edit these and add photos after registering.")} /><div className="space-y-5 p-5">
        <input type="hidden" name="rooms" value={JSON.stringify(rooms)} />
        {rooms.map((r, i) => (
          <fieldset key={i} className="relative"><legend className="mb-2 font-medium text-brand">{t(`نوع الغرفة ${i + 1}`, `Room type ${i + 1}`)}</legend>{rooms.length > 1 && <Button type="button" size="sm" variant="ghost" className="absolute end-0 top-0 min-h-9" onClick={() => setRooms(rooms.filter((_, j) => j !== i))}><Trash />{t("حذف", "Remove")}</Button>}<div className="sheet grid-cols-2 sm:grid-cols-6">
            {([["name_ar", t("الاسم بالعربية", "Arabic name"), "text", "col-span-2 sm:col-span-3"], ["name_en", t("الاسم بالإنجليزية", "English name"), "text", "col-span-2 sm:col-span-3"]] as const).map(([k, l, ty, c]) => <label key={k} className={`cell ${c}`}>{l}<input className="field" type={ty} required minLength={2} value={r[k]} onChange={(e) => set(i, k, e.target.value)} /></label>)}
            <label className="cell col-span-2 sm:col-span-3">{t("الفئة", "Kind")}<select className="field" value={r.kind} onChange={(e) => set(i, "kind", e.target.value)}>{opts(ROOM_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            {([["capacity", t("السعة", "Sleeps"), 12], ["total_rooms", t("عدد الغرف", "Rooms"), 2000], ["base_price", t("سعر الليلة", "Nightly price"), 100000]] as const).map(([k, l, mx], j) => <label key={k} className={j === 2 ? "cell max-sm:col-span-2" : "cell"}>{l}<input className="field" type="number" min={1} max={mx} required value={r[k]} onChange={(e) => set(i, k, +e.target.value)} /></label>)}
          </div></fieldset>
        ))}
        <Button type="button" variant="secondary" size="sm" onClick={() => setRooms([...rooms, { ...blank, name_ar: "", name_en: "" }])}><Plus />{t("إضافة نوع غرفة", "Add a room type")}</Button>
        <div><p className="mb-2 font-medium text-brand">{t("الخدمات", "Amenities")}</p><Chips name="amenities" options={opts(AMENITIES)} /></div>
      </div></Card>
      <Card><CardHead title={t("الممثل المفوض وبيانات الدخول", "Authorised representative and sign-in")} /><div className="sheet flush sm:grid-cols-2">
        <Field label={t("اسم الممثل المفوض", "Representative's name")} name="rep_name" required minLength={3} autoComplete="name" />
        <Field label={t("المنصب", "Job title")} name="rep_title" required minLength={2} autoComplete="organization-title" />
        <Field label={t("جوال الممثل", "Representative's mobile")} name="rep_phone" type="tel" dir="ltr" required placeholder="05xxxxxxxx" />
        <Field label={t("هاتف الفندق", "Hotel phone")} name="phone" type="tel" dir="ltr" required placeholder="011xxxxxxx" />
        <Field label={t("البريد الرسمي", "Official email")} name="email" type="email" dir="ltr" required autoComplete="username" hint={t("تسجل الدخول به", "Used to sign in")} />
        <Field label={t("كلمة المرور", "Password")} name="password" type="password" dir="ltr" required minLength={10} autoComplete="new-password" hint={t("10 خانات على الأقل", "At least 10 characters")} />
        <Field label={t("الموقع الإلكتروني", "Website")} name="website" type="url" dir="ltr" placeholder="https://" className="sm:col-span-2" />
      </div></Card>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Check2 name="declare" required label={t("أقر بأن البيانات صحيحة وأنني مفوض بتسجيل الفندق.", "I confirm these details are correct and I am authorised to register this hotel.")} />
        <Submit size="lg">{t("إرسال للتوثيق", "Submit for verification")}</Submit>
      </div>
    </ActionForm>
  );
}

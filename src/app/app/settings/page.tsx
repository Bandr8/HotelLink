import { preferencesAction } from "@/app/actions";
import { ActionForm, Check2, Field, Select, Submit } from "@/components/client";
import { LockedNote } from "@/components/locked";
import { PasswordForm } from "@/components/password";
import { Card, CardHead, Note, PageHead } from "@/components/ui";
import { count } from "@/core/format";
import { can } from "@/server/core";
import { emailConfigured } from "@/server/notify";
import { hotelPage } from "@/server/web";
export const metadata = { title: "الإعدادات" };
export default async function Settings() {
  const { a, d, t, lang } = await hotelPage(null, { anyStatus: true });
  const p = await d.one("select * from hotel_preferences where hotel_id=$1", [a.hotelId]);
  return (
    <><PageHead title={t("الإعدادات", "Settings")} /><LockedNote />
      <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Card><CardHead title={t("المطابقة والاستقبال", "Matching and receiving")} hint={t("تُطبق على كل طلب جديد ترسله أو تستقبله.", "Applied to every new request you send or receive.")} /><ActionForm action={preferencesAction} className="space-y-4 p-5"><fieldset disabled={!can(a, "settings.edit")} className="space-y-4">
          <Check2 name="accepting_referrals" defaultChecked={p.accepting_referrals} label={t("نستقبل ضيوفًا مُحالين", "We accept referred guests")} hint={t("أوقفه عندما يمتلئ فندقكم حتى لا تصلكم طلبات.", "Turn off when you are full, so requests stop arriving.")} />
          <div className="sheet sm:grid-cols-2">
            <Field label={t("أقصى مسافة أحيل إليها (كم)", "Furthest I refer (km)")} name="max_radius_km" type="number" min={1} max={500} required defaultValue={p.max_radius_km} />
            <Field label={t("أقل تصنيف أحيل إليه", "Lowest category I refer to")} name="min_partner_stars"><Select name="min_partner_stars" defaultValue={p.min_partner_stars} options={[1, 2, 3, 4, 5].map((x) => [x, count(x, "star", lang)])} /></Field>
            <Field label={t("الشركاء المفضلون", "Preferred partners")} name="preferred_relationship"><Select name="preferred_relationship" defaultValue={p.preferred_relationship} options={[["any", t("أعامل كل الشركاء بالتساوي", "Treat all partners equally")], ["preferred_first", t("أعرض المفضلين أولًا", "Show preferred first")], ["preferred_only", t("أرسل للمفضلين فقط", "Send to preferred only")]]} /></Field>
            <Field label={t("مدة صلاحية عروضي الافتراضية (ساعة)", "My offers' default validity (hours)")} name="default_offer_hours" type="number" min={1} max={72} required defaultValue={p.default_offer_hours} />
          </div>
          <Check2 name="email_notifications" defaultChecked={p.email_notifications} label={t("إشعارات البريد", "Email notifications")} hint={emailConfigured() ? t("تصل إلى البريد الرسمي للفندق.", "Sent to the hotel's official email.") : t("خدمة البريد غير مفعّلة على هذه النسخة، والإشعارات تظهر داخل المنصة.", "Email is not configured on this installation. Notifications appear in the app.")} />
          {can(a, "settings.edit") ? <Submit>{t("حفظ الإعدادات", "Save settings")}</Submit> : <Note tone="neutral" className="bg-ground">{t("التعديل متاح للمالك والمدير.", "Only the owner and manager can change these.")}</Note>}
        </fieldset></ActionForm></Card>
        <Card><CardHead title={t("كلمة المرور", "Password")} /><div className="p-5"><PasswordForm /></div></Card>
      </div></>
  );
}

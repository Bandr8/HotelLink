import { notFound } from "next/navigation";
import { demoLogin } from "@/app/actions";
import { ActButton } from "@/components/client";
import { Copy, Note, PageHead } from "@/components/ui";
import { DEMO, getT } from "@/server/web";
import { DEMO_USERS } from "@/server/demo";
export const metadata = { title: "دليل العرض" };
export default async function Demo() {
  if (!DEMO()) notFound();
  const { t, lang } = await getT();
  const who = { a: t("نخلة العليا", "Nakhlat Al Olaya"), b: t("سدرة السليمانية", "Sidrat As Sulimaniyah"), admin: t("إدارة المنصة", "Platform"), guest: t("الضيف", "Guest") };
  const steps: [keyof typeof who, string][] = [
    ["a", t("افتح «إحالة جديدة»، واملأ طلب ضيف: 3 غرف، ليلتان، 1500 ريال لليلة. راقب قائمة الفنادق المؤهلة وهي تتغير، ثم أرسل.", "Open New referral and fill in a guest request: 3 rooms, 2 nights, SAR 1,500 a night. Watch the eligible hotels change, then send.")],
    ["b", t("سجّل الدخول بالحساب الثاني، وافتح الطلب من «الطلبات الواردة». لاحظ أن اسم الضيف ورقمه غير ظاهرين. أكّد التوفر وأرسل عرضًا.", "Sign in with the second account and open the request under Incoming requests. The guest's name and number are hidden. Confirm availability and send an offer.")],
    ["a", t("ارجع إلى الإحالة، وقارن العروض، ثم أنشئ رابط الضيف وانسخه. لفتحه بالرمز على جوالك شغّل المنصة بخيار الجوال، والطريقة في دليل التشغيل.", "Go back to the referral, compare the offers, then create the guest link and copy it. To scan the code with your phone, start the app in phone mode (see the guide).")],
    ["guest", t("افتح الرابط في نافذة أخرى، واختر العرض، وادفع ببطاقة تجريبية. جرّب بطاقة مرفوضة أولًا.", "Open the link in another window, choose the offer and pay with a test card. Try a declined card first.")],
    ["b", t("افتح الحجز المؤكد وسجّل اكتمال الإقامة. الإكمال المبكر مسموح في وضع العرض فقط.", "Open the confirmed booking and mark the stay complete. Early completion is allowed in demo mode only.")],
    ["admin", t("من «العمولات» اعتمد العمولة المستحقة وسجّل التسوية، ثم راجع سجل التدقيق.", "Under Commissions, approve the eligible commission and record its settlement, then check the audit log.")],
    ["a", t("شاهد العمولة مدفوعة في صفحة العمولات بحساب المالكة نورة.", "See the commission as paid on the Commissions page, signed in as the owner, Noura.")],
  ];
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      <PageHead title={t("دليل العرض الحي", "Live demo guide")} hint={t("الرحلة الكاملة في نحو عشر دقائق. الفنادق افتراضية، والدفع محاكاة، وكل ما تفعله يُحفظ في قاعدة البيانات.", "The full journey in about ten minutes. Hotels are fictional and payments are simulated, but everything you do is saved to the database.")} />
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_20rem]">
        <ol className="border-[1.5px] border-line-strong">
          {steps.map(([w, s], i) => <li key={i} className="grid grid-cols-[3.2rem_1fr] border-b-[1.5px] border-line-strong last:border-0"><span className={`grid place-items-center border-e-[1.5px] border-line-strong font-display text-3xl font-bold text-brand ${{ a: "bg-refer", b: "bg-host", admin: "bg-office", guest: "bg-white" }[w]}`}>{i + 1}</span><div className="px-4 py-3.5"><Copy side={({ a: "refer", b: "host", admin: "office", guest: "white" } as const)[w]}>{who[w]}</Copy><p className="mt-1.5">{s}</p></div></li>)}
        </ol>
        <aside className="space-y-3 lg:sticky lg:top-24">
          <h2 className="text-xl">{t("ادخل بحساب", "Sign in as")}</h2>
          {DEMO_USERS.map((u) => <ActButton key={u.key} action={demoLogin.bind(null, u.key)} variant="secondary" className="h-auto w-full flex-col items-start gap-0 py-2.5 text-start whitespace-normal hover:bg-office hover:text-brand"><span>{u[lang]}</span><span className="text-xs font-normal">{lang === "ar" ? u.note_ar : u.note_en}</span></ActButton>)}
          <Note tone="neutral">{t("لعرض الفندقين معًا، افتح أحدهما في نافذة خاصة. ولإعادة البيانات كما كانت، استخدم «إعدادات المنصة».", "To show both hotels side by side, open one in a private window. To restore the data, use Platform settings.")}</Note>
        </aside>
      </div>
    </div>
  );
}

import { notFound } from "next/navigation";
import { demoLogin } from "@/app/actions";
import { ActButton } from "@/components/client";
import { Copy, LinkButton, Note, PageHead } from "@/components/ui";
import { DEMO, getT } from "@/server/web";
import { DEMO_USERS } from "@/server/demo";
import { LOCKED } from "@/server/lock";
export const metadata = { title: "دليل العرض" };
export default async function Demo() {
  if (!DEMO()) notFound();
  const { t, lang } = await getT();
  const who = { a: t("نخلة العليا", "Nakhlat Al Olaya"), b: t("سدرة السليمانية", "Sidrat As Sulimaniyah"), admin: t("إدارة المنصة", "Platform"), guest: t("الضيف", "Guest") };
  const steps: [keyof typeof who, string][] = [
    ["a", t("ادخل بحساب الفندق. افتح «إحالة جديدة» واكتب رقم الضيف، ثم 3 غرف و6 ضيوف وليلتين بميزانية 1,500 ريال لكل الغرف في الليلة. راقب قائمة الفنادق المطابقة وهي تتغير، ثم اطلب العروض.", "Sign in with the hotel account. Open New referral, enter the guest's number, then 3 rooms, 6 guests and 2 nights at SAR 1,500 a night for all rooms. Watch the matching hotels change, then ask for offers.")],
    ["b", t("من صفحة الطلب اضغط «فتح الوارد في الفندق المستضيف»، فتنتقل إليه بالحساب نفسه. لاحظ أن اسم الضيف ورقمه غير ظاهرين. قدّم عرضًا بسعر 480 ريالًا، ولاحظ خصم الضيف وصافي الفندق قبل الإرسال.", "On the request page, press Open it at the hosting hotel. You move there with the same account. The guest's name and number are hidden. Offer SAR 480, then check the guest's discount and what the hotel keeps before sending.")],
    ["a", t("عد إلى الفندق المحيل من الزر أعلى الصفحة. اضغط «عرض ردود تجريبية» إن أردت عروضًا أكثر، ثم رتّبها حسب السعر أو المسافة أو سرعة الرد، وشاهدها على الخريطة. رشّح عرضًا واحدًا أو حدّد عدة عروض، ثم جهّز رابط الضيف.", "Go back to the referring hotel with the button at the top. Press Show sample replies for more offers, sort them by price, distance or reply time, and see them on the map. Recommend one offer or tick several, then prepare the guest's link.")],
    ["guest", t("افتح رابط الضيف دون حساب، واختر العرض المناسب، ولاحظ الخصم في تفصيل السعر. جرّب عملية دفع مرفوضة ثم أكّد الدفع التجريبي. سترى الحجز المؤكد والإيصال. ويمكن للضيف أيضًا أن يطلب بديلًا.", "Open the guest's link without an account, choose an offer and note the discount in the price. Try a failed payment, then confirm the test payment. You see the confirmation and the receipt. The guest can also ask for another hotel.")],
    ["b", t("من الحجز اضغط «فتح الحجز لدى المستضيف»، ثم سجّل وصول الضيف ومغادرته. يُسمح بذلك قبل موعده في وضع العرض فقط.", "On the booking, press Open it at the hosting hotel, then record arrival and departure. Doing it ahead of the date is allowed in demo mode only.")],
    ["admin", t("ادخل بحساب مدير المنصة، واعتمد العمولة المستحقة من «العمولات والتسويات»، وسجّل التسوية، ثم راجع سجل التدقيق.", "Sign in as the platform administrator, approve the eligible commission, record its settlement, then check the audit log.")],
    ["a", t("عد إلى حساب الفندق لترى العمولة مدفوعة في صفحة «المالية».", "Go back to the hotel account to see the commission as paid under Finance.")],
  ];
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      <PageHead title={t("دليل العرض الحي", "Live demo guide")} hint={t("الرحلة الكاملة في نحو عشر دقائق. الفنادق افتراضية، والدفع محاكاة، وكل ما تفعله يُحفظ في قاعدة البيانات.", "The full journey in about ten minutes. Hotels are fictional and payments are simulated, but everything you do is saved to the database.")}><LinkButton href="/journey">{t("شاهد رحلة عبدالله", "Watch Abdullah's journey")}</LinkButton></PageHead>
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_20rem]">
        <ol className="border-[1.5px] border-line-strong">
          {steps.map(([w, s], i) => <li key={i} className="grid grid-cols-[3.2rem_1fr] border-b-[1.5px] border-line-strong last:border-0"><span className={`grid place-items-center border-e-[1.5px] border-line-strong font-display text-3xl font-bold text-brand ${{ a: "bg-refer", b: "bg-host", admin: "bg-office", guest: "bg-white" }[w]}`}>{i + 1}</span><div className="px-4 py-3.5"><Copy side={({ a: "refer", b: "host", admin: "office", guest: "white" } as const)[w]}>{who[w]}</Copy><p className="mt-1.5">{s}</p></div></li>)}
        </ol>
        <aside className="space-y-3 lg:sticky lg:top-24">
          <h2 className="text-xl">{t("ادخل بحساب", "Sign in as")}</h2>
          {DEMO_USERS.map((u) => <ActButton key={u.key} action={demoLogin.bind(null, u.key)} variant="secondary" className="h-auto w-full flex-col items-start gap-0 py-2.5 text-start whitespace-normal hover:bg-office hover:text-brand"><span>{u[lang]}</span><span className="text-xs font-normal">{lang === "ar" ? u.note_ar : u.note_en}</span></ActButton>)}
          <Note tone="neutral">{LOCKED() ? t("حساب الفندق يعمل في فندقين، فتُحيل من الأول وتقبل من الثاني. هذه النسخة يستخدمها أكثر من زائر في الوقت نفسه. الرحلة كلها مفتوحة لك، أما الأسعار والصلاحيات وملفات الفنادق فللاطلاع فقط. تعود البيانات إلى بدايتها كل يوم فجرًا.", "The hotel account works for two hotels: refer from one, accept at the other. Several visitors use this copy at the same time. The whole journey is open to you, while rates, roles and hotel profiles are read-only. The data restarts every day before dawn.") : t("حساب الفندق يعمل في فندقين، فتُحيل من الأول وتقبل من الثاني. زر «تبديل الفندق» أعلى الصفحة ينقلك بينهما. ولإعادة البيانات كما كانت، استخدم «إعدادات المنصة».", "The hotel account works for two hotels: refer from one, accept at the other. Switch hotel, at the top of the page, moves you between them. To restore the data, use Platform settings.")}</Note>
          <h2 className="pt-3 text-xl">{t("ما الحقيقي وما التجريبي؟", "What is real, what is simulated?")}</h2>
          <ul className="list-disc space-y-1.5 ps-5 text-sm">
            <li>{t("يعمل فعليًا: الحسابات والصلاحيات، والمطابقة والمسافات، والعروض والحجوزات، والعمولات والخصومات، والتقارير. كلها محفوظة في قاعدة بيانات.", "Working: accounts and permissions, matching and distances, offers and bookings, commissions and discounts, and reports. All stored in a database.")}</li>
            <li>{t("محاكاة: الدفع والاسترداد. لا تُطلب بطاقة ولا يُخصم أي مبلغ.", "Simulated: payments and refunds. No card is asked for and nothing is charged.")}</li>
            <li>{t("افتراضي: الفنادق وصورها والأشخاص. المواقع على الخريطة تقريبية.", "Fictional: the hotels, their pictures and the people. Map positions are approximate.")}</li>
            <li>{t("غير مفعّل هنا: البريد الإلكتروني. تظهر الإشعارات داخل المنصة، ويُرسل الرابط بواتساب من جهاز الموظف.", "Off here: email. Notifications appear inside the platform, and the link is sent by WhatsApp from the employee's own device.")}</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}

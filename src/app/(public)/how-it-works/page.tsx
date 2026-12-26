import { LinkButton, PageHead, Status } from "@/components/ui";
import { getT } from "@/server/web";
export const metadata = { title: "كيف تعمل" };
export default async function How() {
  const { t, lang } = await getT();
  const steps: [string, string, string][] = [
    [t("يمتلئ فندقك ويصل ضيف", "Your hotel is full and a guest arrives"), t("يسجل موظف الاستقبال عدد الغرف والتواريخ والميزانية والحي المفضل، ويؤكد موافقة الضيف على مشاركة طلبه.", "The receptionist enters rooms, dates, budget and preferred area, and confirms the guest agrees to share the request."), "submitted"],
    [t("تختار المنصة الشركاء المناسبين", "The platform finds suitable partners"), t("تُستبعد الفنادق غير الموثقة أو البعيدة أو الأقل تصنيفًا أو التي لا تكفي غرفها، ثم يُرتّب الباقون بدرجة واضحة الأسباب.", "Hotels that are unverified, too far, below the category or too small are excluded. The rest are ranked by a score that shows its reasons."), "searching"],
    [t("تؤكد الفنادق التوفر وترسل عروضها", "Hotels confirm availability and send offers"), t("يؤكد موظف في الفندق المستقبل أن الغرف محجوزة للضيف حتى انتهاء العرض. وإن لم يؤكد، يظهر العرض للجميع بأنه بانتظار التأكيد.", "Someone at the receiving hotel confirms the rooms are held until the offer expires. If they have not, the offer is clearly marked as awaiting confirmation."), "offers_received"],
    [t("يختار الضيف ويدفع من جواله", "The guest chooses and pays by phone"), t("رابط واحد بلا تطبيق ولا حساب. يقارن العروض ويدفع، وللرابط مدة صلاحية.", "One link, no app and no account. The guest compares offers and pays. The link expires."), "sent_to_guest"],
    [t("يتأكد الحجز وتُسجّل العمولة", "The booking is confirmed and the commission recorded"), t("تبدأ العمولة معلّقة، وتصبح مستحقة بعد اكتمال الإقامة، ثم تعتمدها المنصة وتسجّل تحويلها.", "The commission starts as pending, becomes eligible after the stay, then the platform approves it and records the transfer."), "booked"],
  ];
  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 sm:px-6">
      <PageHead title={t("من ضيف بلا غرفة إلى عمولة مدفوعة", "From a guest without a room to a paid commission")} />
      <ol className="border-[1.5px] border-line-strong">
        {steps.map(([h, p, s], i) => (
          <li key={h} className="grid grid-cols-[3.6rem_1fr] border-b-[1.5px] border-line-strong last:border-0 sm:grid-cols-[6rem_1fr]">
            <span className={`grid place-items-center border-e-[1.5px] border-line-strong font-display text-4xl font-bold text-brand sm:text-5xl ${["bg-refer", "bg-office", "bg-host", "bg-white", "bg-office"][i]}`}>{i + 1}</span>
            <div className="px-4 py-4 sm:px-6"><div className="flex flex-wrap items-center gap-x-3 gap-y-2"><h2 className="text-2xl">{h}</h2><Status of="referral" value={s} lang={lang} /></div><p className="mt-1.5 max-w-2xl">{p}</p></div>
          </li>
        ))}
      </ol>
      <section className="mt-14">
        <h2 className="text-3xl">{t("ماذا يحدث إذا تغيّر شيء؟", "What if something changes?")}</h2>
        <dl className="mt-5 grid gap-(--rule) border-[1.5px] border-line-strong bg-line-strong sm:grid-cols-2">
          {[
            [t("ألغى الضيف", "The guest cancels"), t("يُسترد المبلغ حسب سياسة العرض الذي وافق عليه، وتُلغى العمولة.", "The refund follows the policy of the offer they accepted, and the commission is cancelled.")],
            [t("اعتذر الفندق المستقبل", "The receiving hotel backs out"), t("يُسترد المبلغ كاملًا ويُفتح الطلب من جديد لتجد للضيف فندقًا آخر.", "The guest gets a full refund and the request reopens so you can place them elsewhere.")],
            [t("فشل الدفع", "The payment fails"), t("تبقى الغرف محجوزة حتى نهاية مهلة الدفع ليحاول الضيف مجددًا، ولا يُخصم المبلغ مرتين.", "The rooms stay held until the payment window ends, so the guest can retry without being charged twice.")],
            [t("اختلف الفندقان", "The hotels disagree"), t("يفتح أي طرف نزاعًا فتتوقف العمولة حتى تقرر إدارة المنصة.", "Either side opens a dispute, and the commission is held until the platform decides.")],
          ].map(([a, b]) => <div key={a} className="bg-white px-5 pt-3 pb-5"><dt className="font-display text-xl font-bold text-brand">{a}</dt><dd className="mt-1">{b}</dd></div>)}
        </dl>
      </section>
      <div className="mt-12"><LinkButton href="/register" size="lg">{t("سجّل فندقك", "Register your hotel")}</LinkButton></div>
    </div>
  );
}

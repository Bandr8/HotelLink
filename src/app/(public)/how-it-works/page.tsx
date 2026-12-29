import { LinkButton, PageHead, Status } from "@/components/ui";
import { getT } from "@/server/web";
export const metadata = { title: "كيف تعمل" };
export default async function How() {
  const { t, lang } = await getT();
  const steps: [string, string, string][] = [
    [t("يمتلئ فندقك ويصل ضيف", "Your hotel is full and a guest arrives"), t("يسجّل موظف الاستقبال رقم الضيف وعدد الغرف والليالي والميزانية، ويؤكد موافقته على مشاركة طلبه.", "The receptionist enters the guest's number, rooms, nights and budget, and confirms that the guest agrees to share the request."), "submitted"],
    [t("تختار المنصة الشركاء المناسبين", "The platform finds suitable partners"), t("تُستبعد الفنادق غير الموثقة أو البعيدة أو الأقل تصنيفًا أو التي لا تكفي غرفها، ثم يُرتّب الباقون بحسب توافقهم مع الطلب.", "Hotels that are unverified, too far, below the category or too small are excluded. The rest are ordered by how well they fit."), "searching"],
    [t("تقدّم الفنادق عروضها", "Hotels send their offers"), t("يحدّد الفندق المستضيف سعر الغرفة ويؤكد توفّرها حتى انتهاء العرض، ويرى خصم الضيف وصافي دخله قبل الإرسال. لا خصم على سعر أعلى من السعر المسجل للغرفة.", "The hosting hotel sets a room price and holds the rooms until the offer expires. It sees the guest's discount and what it keeps before sending. A price above the room's registered rate gets no discount."), "offers_received"],
    [t("ترسل أفضل العروض، ويختار الضيف ويدفع من جواله", "You send the best offers, and the guest chooses and pays by phone"), t("تقارن العروض حسب السعر أو المسافة أو سرعة الرد، ثم ترشّح واحدًا أو ترسل عدة عروض في رابط واحد. لا يحتاج الضيف تطبيقًا ولا حسابًا، ويحصل على خصم، ويمكنه أن يطلب بديلًا.", "You compare the offers by price, distance or reply time, then recommend one or send several in one link. The guest needs no app and no account, gets a discount, and can ask for another hotel."), "sent_to_guest"],
    [t("يصل الضيف ويغادر، وتُسوّى العمولة", "The guest stays, and the commission is settled"), t("يسجّل الفندق المستضيف الوصول والمغادرة، فتصبح العمولة مستحقة، ثم تعتمدها المنصة وتسجّل تحويلها.", "The hosting hotel records arrival and departure. The commission becomes eligible, then the platform approves it and records the transfer."), "booked"],
  ];
  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 sm:px-6">
      <PageHead title={t("من ضيف بلا غرفة إلى عمولة مدفوعة", "From a guest without a room to a paid commission")} />
      <ol className="border-[1.5px] border-line-strong">
        {steps.map(([h, p, s], i) => (
          <li key={h} className="grid grid-cols-[3.6rem_1fr] border-b-[1.5px] border-line-strong last:border-0 sm:grid-cols-[6rem_1fr]">
            <span className={`grid place-items-center border-e-[1.5px] border-line-strong font-display text-4xl font-bold text-brand sm:text-5xl ${["bg-refer", "bg-office", "bg-host", "bg-refer", "bg-host"][i]}`}>{i + 1}</span>
            <div className="px-4 py-4 sm:px-6"><div className="flex flex-wrap items-center gap-x-3 gap-y-2"><h2 className="text-2xl">{h}</h2><Status of="referral" value={s} lang={lang} /></div><p className="mt-1.5 max-w-2xl">{p}</p></div>
          </li>
        ))}
      </ol>
      <section className="mt-14">
        <h2 className="text-3xl">{t("ماذا يحدث إذا تغيّر شيء؟", "What if something changes?")}</h2>
        <dl className="mt-5 grid gap-(--rule) border-[1.5px] border-line-strong bg-line-strong sm:grid-cols-2">
          {[
            [t("ألغى الضيف", "The guest cancels"), t("يُسترد المبلغ حسب سياسة العرض الذي وافق عليه، وتُلغى العمولة.", "The refund follows the policy of the offer they accepted, and the commission is cancelled.")],
            [t("اعتذر الفندق المستضيف", "The hosting hotel backs out"), t("يُسترد المبلغ كاملًا ويُفتح الطلب من جديد لتجد للضيف فندقًا آخر.", "The guest gets a full refund and the request reopens so you can place them elsewhere.")],
            [t("فشل الدفع", "The payment fails"), t("تبقى الغرف محجوزة حتى نهاية مهلة الدفع ليحاول الضيف مجددًا، ولا يُخصم المبلغ مرتين.", "The rooms stay held until the payment window ends, so the guest can retry without being charged twice.")],
            [t("اختلف الفندقان", "The hotels disagree"), t("يفتح أي طرف نزاعًا فتتوقف العمولة حتى تقرر إدارة المنصة.", "Either side opens a dispute, and the commission is held until the platform decides.")],
          ].map(([a, b]) => <div key={a} className="bg-white px-5 pt-3 pb-5"><dt className="font-display text-xl font-bold text-brand">{a}</dt><dd className="mt-1">{b}</dd></div>)}
        </dl>
      </section>
      <div className="mt-12"><LinkButton href="/register" size="lg">{t("سجّل فندقك", "Register your hotel")}</LinkButton></div>
    </div>
  );
}

import { Note, PageHead } from "@/components/ui";
import { getT } from "@/server/web";
export default async function Page() {
  const { t } = await getT();
  const items: [string, string][] = [
    [t("دور المنصة", "Our role"), t("NuzulLink وسيط تقني بين الفنادق. الإقامة يقدمها الفندق الذي تختاره، وهو المسؤول عنها.", "NuzulLink is a technical intermediary between hotels. The stay is provided by the hotel you choose, which is responsible for it.")],
    [t("السعر", "Price"), t("المبلغ المعروض نهائي ويشمل ضريبة القيمة المضافة، ويظهر تفصيله والخصم إن وُجد قبل الدفع.", "The amount shown is final and includes VAT. The breakdown, with any discount, appears before you pay.")],
    [t("التوفر", "Availability"), t("العرض المؤكد محجوز حتى وقت انتهائه. والعرض غير المؤكد لا يُدفع قبل أن يؤكده الفندق.", "A confirmed offer is held until it expires. An unconfirmed offer cannot be paid until the hotel confirms it.")],
    [t("الإلغاء والاسترداد", "Cancellation and refunds"), t("تطبق سياسة العرض الذي وافقت عليه. وإذا اعتذر الفندق يُسترد المبلغ كاملًا.", "The policy of the offer you accepted applies. If the hotel cancels, you get a full refund.")],
  ];
  return (
    <article className="mx-auto max-w-4xl px-4 pb-20 sm:px-6">
      <PageHead title={t("شروط الحجز", "Booking terms")} />
      <Note tone="wait">{t("مسودة لأغراض العرض، لم يراجعها مستشار قانوني. لا تُستخدم في التشغيل التجاري.", "Draft for demonstration. Not reviewed by a lawyer and not for commercial use.")}</Note>
      <div className="mt-8 border-[1.5px] border-line-strong">{items.map(([h, p]) => <section key={h} className="grid gap-x-8 border-b border-line px-5 py-4 last:border-0 sm:grid-cols-[12rem_1fr]"><h2 className="text-xl">{h}</h2><p>{p}</p></section>)}</div>
    </article>
  );
}

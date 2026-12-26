import { Note, PageHead } from "@/components/ui";
import { getT } from "@/server/web";
export default async function Page() {
  const { t } = await getT();
  const items: [string, string][] = [
    [t("ما نجمعه", "What we collect"), t("اسم الضيف ورقمه وبريده إن قدّمه، وتفاصيل الإقامة. لا نطلب رقم الهوية ولا نحفظ بيانات البطاقة.", "The guest's name, phone, email if given, and stay details. We do not ask for ID numbers or store card details.")],
    [t("مع من نشاركه", "Who sees it"), t("تصل متطلبات الإقامة إلى الفنادق الشريكة المؤهلة دون الاسم والرقم. ولا يصلان إلا إلى الفندق الذي حجزه الضيف ودفع له.", "Stay requirements go to eligible partner hotels without the name or number. Those reach only the hotel the guest has booked and paid for.")],
    [t("الموافقة", "Consent"), t("يؤكد الفندق المُحيل موافقة الضيف قبل إرسال أي طلب.", "The referring hotel confirms the guest's consent before sending any request.")],
    [t("ما لم يُحسم بعد", "Still to be settled"), t("مدة الاحتفاظ بالبيانات، ومسؤول حماية البيانات، ومكان الاستضافة، وآلية طلبات الوصول والحذف.", "Retention periods, the data protection contact, hosting location, and how access and deletion requests are handled.")],
  ];
  return (
    <article className="mx-auto max-w-4xl px-4 pb-20 sm:px-6">
      <PageHead title={t("الخصوصية", "Privacy")} />
      <Note tone="wait">{t("مسودة لأغراض العرض، لم يراجعها مستشار قانوني. لا تُستخدم في التشغيل التجاري.", "Draft for demonstration. Not reviewed by a lawyer and not for commercial use.")}</Note>
      <div className="mt-8 border-[1.5px] border-line-strong">{items.map(([h, p]) => <section key={h} className="grid gap-x-8 border-b border-line px-5 py-4 last:border-0 sm:grid-cols-[12rem_1fr]"><h2 className="text-xl">{h}</h2><p>{p}</p></section>)}</div>
    </article>
  );
}

import { LinkButton, PageHead } from "@/components/ui";
import { getT } from "@/server/web";
export const metadata = { title: "عن المنصة" };
export default async function About() {
  const { t } = await getT();
  const P = ({ h, children }: { h: string; children: string }) => <section className="grid gap-x-10 gap-y-1 border-t-[1.5px] border-line-strong pt-4 md:grid-cols-[15rem_1fr]"><h2 className="text-2xl">{h}</h2><p className="text-lg">{children}</p></section>;
  return (
    <article className="mx-auto max-w-4xl space-y-9 px-4 pb-20 sm:px-6">
      <PageHead title={t("الفنادق المتجاورة تستطيع أن تتعاون", "Neighbouring hotels can work together")} hint={t("كل ليلة يعتذر فندق ممتلئ من ضيف، وعلى مسافة قريبة فندق لديه غرف شاغرة. لا أحد يربط بينهما، فيبحث الضيف وحده ويخسر الفندقان.", "Every night a full hotel turns a guest away while another nearby has empty rooms. Nobody connects the two, so the guest searches alone and both hotels lose.")} />
      <div className="grid gap-5 sm:grid-cols-2">{[["full", t("فندق ممتلئ، وضيف عند الاستقبال", "A full hotel, with a guest at the desk")], ["free", t("وعلى بعد شوارع، غرف مطفأة", "And a few streets away, dark rooms")]].map(([k, l]) => <figure key={k} className="border-[1.5px] border-line-strong"><img src={`/brand/hotel-${k}.svg`} alt="" className="aspect-[3/2] w-full object-cover" /><figcaption className={`border-t-[1.5px] border-line-strong px-4 py-2 font-semibold text-brand ${k === "full" ? "bg-refer" : "bg-host"}`}>{l}</figcaption></figure>)}</div>
      <P h={t("ما تفعله HotelLink", "What HotelLink does")}>{t("تحوّل الاعتذار إلى إحالة منظمة: طلب واضح، وعروض من شركاء موثقين، ورابط حجز للضيف، وعمولة يراها الطرفان بالأرقام نفسها.", "It turns a refusal into an organised referral: a clear request, offers from verified partners, a booking link for the guest, and a commission both sides see in the same figures.")}</P>
      <P h={t("لمن هي", "Who it is for")}>{t("للفنادق والمنتجعات والشقق المخدومة المرخصة في السعودية. المسافر لا يحتاج إلى حساب، ويتعامل مع صفحة الحجز فقط.", "Licensed hotels, resorts and serviced apartments in Saudi Arabia. Travellers need no account and only ever see the booking page.")}</P>
      <P h={t("كيف نربح", "How we earn")}>{t("برسوم على الإحالات الناجحة فقط. إذا لم يكتمل الحجز أو استُرد مبلغه، لا رسوم ولا عمولة.", "A fee on successful referrals only. If the booking does not complete or is refunded, there is no fee and no commission.")}</P>
      <P h={t("أين نحن الآن", "Where we are now")}>{t("هذه نسخة أولية للعرض. الدفع فيها تجريبي، والفنادق المعروضة افتراضية. يسبق الإطلاق التجاري مراجعة متطلبات الترخيص السياحي والمدفوعات وحماية البيانات مع مختصين.", "This is a demonstration MVP. Payments are simulated and the hotels shown are fictional. Tourism licensing, payments and data protection need specialist review before a commercial launch.")}</P>
      <LinkButton href="/contact" variant="secondary">{t("تواصل معنا", "Contact us")}</LinkButton>
    </article>
  );
}

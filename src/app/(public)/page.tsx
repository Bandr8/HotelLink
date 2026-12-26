import type { CSSProperties, ReactNode } from "react";
import { Rosette } from "@/components/marks";
import { Copy, LinkButton, cn } from "@/components/ui";
import { money } from "@/core/format";
import { DEMO, getT } from "@/server/web";

export default async function Home() {
  const { t, lang } = await getT();
  const m = (n: number) => money(n * 100, lang);
  const wrap = "mx-auto max-w-7xl px-4 sm:px-6";
  const guest = t("عبدالله الحربي", "Abdullah Alharbi");
  /** null is printed as a blocked-out box: that party's copy does not carry it. */
  const copies: { who: string; side: "white" | "refer" | "host"; bg: string; at: string; rows: [string, string | null, string?][] }[] = [
    { who: t("نسخة الفندق المُحيل", "Referring hotel's copy"), side: "refer", bg: "bg-refer", at: "lg:mt-0", rows: [[t("الضيف", "Guest"), guest], [t("عروض الفنادق", "Hotel offers"), t("كل العروض، للمقارنة", "Every offer, to compare")], [t("الإجمالي", "Total"), m(2880)], [t("العمولة", "Commission"), m(288)]] },
    { who: t("نسخة الفندق المستقبل", "Receiving hotel's copy"), side: "host", bg: "bg-host", at: "lg:mt-14 lg:-ms-6", rows: [[t("الضيف", "Guest"), null, t("يظهر بعد الدفع", "Shown after payment")], [t("عروض الفنادق", "Hotel offers"), t("عرضه هو فقط", "Its own offer only")], [t("الإجمالي", "Total"), m(2880)], [t("العمولة", "Commission"), m(288)]] },
    { who: t("نسخة الضيف", "Guest's copy"), side: "white", bg: "bg-white", at: "lg:mt-28 lg:-ms-6", rows: [[t("الضيف", "Guest"), guest], [t("عروض الفنادق", "Hotel offers"), t("ما اختاره له الفندق", "Those the hotel picked for them")], [t("الإجمالي", "Total"), m(2880)], [t("العمولة", "Commission"), null, t("بين الفندقين", "Between the hotels")]] },
  ];
  const split = [
    { l: t("للفندق المستقبل", "The receiving hotel keeps"), v: 2505.6, w: 87, c: "bg-host", d: t("حجز لم يكن ليصله", "A booking it would not have had") },
    { l: t("لفندقك، عمولة 10%", "Your hotel earns, 10%"), v: 288, w: 10, c: "bg-refer", d: t("بدل الاعتذار من الضيف", "Instead of turning the guest away") },
    { l: t("رسوم المنصة 3%", "Platform fee, 3%"), v: 86.4, w: 3, c: "bg-office", d: t("على الإحالات الناجحة فقط", "On successful referrals only") },
  ];
  const parts: [string, string][] = [
    [t("لموظف الاستقبال", "At the front desk"), t("نموذج واحد يُملأ والضيف واقف أمامك. ترى الفنادق المؤهلة وهي تتغير مع كل حقل، وترسل للجميع أو لمن تختار.", "One form, filled while the guest is still standing there. Eligible hotels update with every field. Send to all of them, or only the ones you pick.")],
    [t("للفندق الذي لديه غرف", "For the hotel with rooms"), t("تصل الطلبات المناسبة لموقعك وتصنيفك وسعة غرفك. تؤكد التوفر بنفسك، وتحدد السعر وسياسة الإلغاء.", "You get requests that fit your location, category and room sizes. You confirm availability yourself and set the price and cancellation policy.")],
    [t("للإدارة المالية", "For finance"), t("كل عمولة مرتبطة برقم إحالة وحجز ودفعة. لا تُستحق بمجرد إرسال عرض، وتُلغى إذا استُرد المبلغ.", "Every commission traces to a referral, a booking and a payment. Sending an offer earns nothing, and a refund cancels the commission.")],
    [t("للضيف", "For the guest"), t("رابط واحد بلا تطبيق ولا حساب. يقارن العروض بأسعارها النهائية وشروط إلغائها، ويدفع من جواله.", "One link, no app and no account. They compare final prices and cancellation terms, and pay from their phone.")],
  ];
  const Line = ({ k, children, big }: { k: string; children: ReactNode; big?: boolean }) => <div className="border-t border-office-edge pt-1.5 pb-3.5"><dt className="text-sm font-medium text-brand">{k}</dt><dd className={cn("font-display text-xl leading-snug font-bold text-ink", big && "text-[2.9rem] leading-tight text-brand")}>{children}</dd></div>;
  return (
    <>
      <section className="relative overflow-hidden bg-brand-deep text-white">
        <div aria-hidden className="absolute inset-y-0 end-0 w-[calc(50vw-14rem)] bg-office-soft max-lg:hidden" />
        <div className={cn(wrap, "relative grid lg:min-h-[41rem] lg:grid-cols-[1fr_25rem]")}>
          <div aria-hidden className="guilloche absolute bottom-0 h-72 w-screen text-brass/45 max-lg:hidden ltr:right-[26rem] rtl:left-[26rem]" />
          <div className="relative pt-10 pb-12 lg:pt-20 lg:pb-60">
            <h1 className="text-[2.7rem] leading-[1.2] text-white sm:text-6xl lg:text-[4.9rem]">{t("فندقك ممتلئ؟", "Fully booked?")}<br />{t("لا تخسر الضيف.", "Keep the guest.")}</h1>
            <p className="mt-6 max-w-xl text-xl leading-relaxed text-white/85 sm:text-[1.35rem]">{t("أحِله إلى فندق شريك لديه غرف، وأرسل له رابطًا يختار منه ويدفع، واكسب عمولة موثقة عند اكتمال إقامته.", "Refer them to a partner hotel that has rooms, send one link to choose and pay, and earn a tracked commission once the stay is complete.")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton size="lg" variant="brass" href="/register">{t("سجّل فندقك", "Register your hotel")}</LinkButton>
              <LinkButton size="lg" variant="ghostLight" href={DEMO() ? "/demo" : "/how-it-works"}>{DEMO() ? t("جرّب العرض الحي", "Try the live demo") : t("كيف تعمل المنصة", "See how it works")}</LinkButton>
            </div>
          </div>
          <div className="relative -mx-4 bg-office-soft px-4 text-ink pt-9 pb-10 sm:-mx-6 sm:px-6 lg:mx-0 lg:ps-12 lg:pe-0 lg:pt-20">
            <span aria-hidden style={{ "--hole": "var(--color-brand-deep)" } as CSSProperties} className="perf-y absolute inset-y-0 start-0 -ms-1.5 max-lg:hidden" /><span aria-hidden style={{ "--hole": "var(--color-brand-deep)" } as CSSProperties} className="perf-x absolute inset-x-0 top-0 -mt-1.5 lg:hidden" />
            <Rosette seed="004817" className="absolute start-1/3 -bottom-40 size-96 text-office-edge opacity-45 max-lg:hidden" />
            <div className="mb-5 flex items-baseline justify-between gap-4"><p className="font-display text-xl font-bold text-brand">{t("سند إحالة", "Referral voucher")}</p><span className="serial text-2xl"><bdi dir="ltr">004817</bdi></span></div>
            <dl><Line k={t("من فندق ممتلئ", "From a full hotel")}>{t("فندقك", "Your hotel")}</Line><Line k={t("إلى فندق لديه غرف", "To a hotel with rooms")}>{t("فندق شريك، على بعد 3 كم", "A partner, 3 km away")}</Line><Line k={t("الإقامة", "The stay")}>{t("3 غرف، ليلتان", "3 rooms, 2 nights")}</Line><Line big k={t("عمولتك من هذا السند", "You earn on this voucher")}>{m(288)}</Line></dl>
            <p className="border-t border-office-edge pt-2 text-sm text-brand-deep">{t("مثال توضيحي", "A worked example")}</p>
          </div>
        </div>
      </section>

      <section className={cn(wrap, "pt-16 pb-20 lg:pt-24 lg:pb-28")}>
        <div className="max-w-3xl"><h2 className="text-4xl sm:text-5xl">{t("سند واحد بثلاث نسخ", "One voucher in three copies")}</h2>
          <p className="mt-4 text-lg">{t("كل طرف يستلم نسخته، وفيها ما يخصه فقط. الأرقام نفسها عند الجميع، وما لا يعنيه محجوب.", "Each party gets its own copy, carrying only its own part. The figures match on all three, and what does not concern a party is blocked out.")}</p></div>
        <div className="mt-10 grid items-start gap-5 lg:grid-cols-3 lg:gap-0">
          {copies.map((c) => (
            <article key={c.who} className={cn("border-[1.5px] border-brand", c.bg, c.at)}>
              <header className="flex items-center justify-between gap-3 border-b-[1.5px] border-brand px-5 py-3"><h3 className="text-xl">{c.who}</h3><span className="serial"><bdi dir="ltr">004817</bdi></span></header>
              <dl>{c.rows.map(([k, v, why]) => <div key={k} className="border-b border-brand/35 px-5 pt-2 pb-3 last:border-0"><dt className="text-sm font-medium text-brand">{k}</dt>{v ? <dd className="text-lg font-semibold">{v}</dd> : <dd className="flex items-center gap-3"><span aria-hidden className="hatch h-6 w-24 border-[1.5px] border-brand" /><span className="font-medium text-brand-deep">{why}</span></dd>}</div>)}</dl>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y-[1.5px] border-brand bg-ground">
        <div className={cn(wrap, "py-16 lg:py-20")}>
          <div className="grid gap-x-12 gap-y-3 lg:grid-cols-[1.2fr_1fr] lg:items-end">
            <h2 className="text-4xl sm:text-5xl">{t("أين يذهب كل ريال من الحجز", "Where every riyal of the booking goes")}</h2>
            <p>{t("مثال بنسب افتراضية: 3 غرف لليلتين، و480 ريالًا لليلة الغرفة. تُحدَّد النسب في اتفاقية بين الفندقين، ويراها الطرفان قبل إرسال أي عرض.", "An example with sample rates: 3 rooms for 2 nights at SAR 480 per room-night. Actual rates are set in an agreement between the two hotels, and both see them before any offer is sent.")}</p>
          </div>
          <p className="mt-10 flex items-baseline justify-between gap-4 font-medium text-brand">{t("يدفع الضيف", "The guest pays")}<b className="font-display text-3xl sm:text-4xl">{m(2880)}</b></p>
          <div className="mt-2 flex h-24 border-[1.5px] border-brand sm:h-32" aria-hidden>{split.map((s) => <span key={s.l} className={cn("relative border-s-[1.5px] border-dashed border-brand first:border-0", s.c)} style={{ width: `${s.w}%` }} />)}</div>
          <dl className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-3">
            {split.map((s) => <div key={s.l} className="flex gap-3"><span aria-hidden className={cn("mt-1 size-6 shrink-0 border-[1.5px] border-brand", s.c)} /><div><dt className="font-medium text-brand">{s.l}</dt><dd className="font-display text-2xl font-bold">{m(s.v)}</dd><dd className="text-sm text-muted">{s.d}</dd></div></div>)}
          </dl>
        </div>
      </section>

      <section className={cn(wrap, "py-16 lg:py-24")}>
        <h2 className="max-w-3xl text-4xl sm:text-5xl">{t("مصمم لمن يستخدمه كل يوم", "Made for the people who use it daily")}</h2>
        <dl className="mt-9 grid gap-(--rule) border-[1.5px] border-brand bg-brand sm:grid-cols-2">{parts.map(([h, p]) => <div key={h} className="bg-white p-5 sm:p-7"><dt className="font-display text-2xl font-bold text-brand">{h}</dt><dd className="mt-2 max-w-lg">{p}</dd></div>)}</dl>
        <p className="mt-5 flex flex-wrap items-center gap-2 text-sm"><Copy side="refer">{t("بنفسجي: الفندق المُحيل", "Lilac: referring hotel")}</Copy><Copy side="host">{t("رمادي: الفندق المستقبل", "Slate: receiving hotel")}</Copy><Copy side="office">{t("ذهبي: المنصة", "Champagne: the platform")}</Copy><Copy side="white">{t("أبيض: الضيف", "White: the guest")}</Copy><span className="text-muted">{t("الألوان نفسها داخل المنصة كلها.", "The same colours run through the whole product.")}</span></p>
      </section>

      <section className="bg-office">
        <div className={cn(wrap, "flex flex-col items-start gap-6 py-14 md:flex-row md:items-center md:justify-between")}>
          <div><h2 className="text-4xl sm:text-5xl">{t("ابدأ بشريك واحد تثق به", "Start with one partner you trust")}</h2><p className="mt-3 text-lg text-brand-deep">{t("سجّل فندقك، وبعد التوثيق أرسل أول دعوة شراكة.", "Register your hotel, and once verified send your first partnership invitation.")}</p></div>
          <LinkButton size="lg" href="/register">{t("سجّل فندقك", "Register your hotel")}</LinkButton>
        </div>
      </section>
    </>
  );
}

import type { CSSProperties, ReactNode } from "react";
import { Ring } from "@/components/marks";
import { Copy, LinkButton, cn } from "@/components/ui";
import { count, money, pct, sep } from "@/core/format";
import { DEMO, getT } from "@/server/web";

/** One booking runs through the whole page: 3 rooms for 2 nights at SAR 480, with the network's default rates. */
const PRICE = 288000, COMMISSION = 0.06, FEE = 0.04, DISCOUNT = 0.05, TOTAL = PRICE * (1 - DISCOUNT), CODE = "004817";

export default async function Home() {
  const { t, lang } = await getT();
  const m = (n: number) => money(n, lang), p = (n: number) => pct(n, lang);
  const wrap = "mx-auto max-w-[84.5rem] px-4 sm:px-6";
  const commission = PRICE * COMMISSION, fee = PRICE * FEE, saved = PRICE * DISCOUNT;
  const stay = `${count(3, "room", lang)}${sep(lang)}${count(2, "night", lang)}`;
  const guest: [string, string] = [t("الضيف", "Guest"), t("عبدالله الحربي", "Abdullah Alharbi")];
  const cancel: [string, string] = [t("سياسة الإلغاء", "Cancellation"), t("إلغاء مجاني حتى 24 ساعة قبل الوصول", "Free until 24 hours before arrival")];
  const partner = t("فندق شريك على بُعد 3 كم", "A partner hotel 3 km away");
  const earns: [string, string] = [t(`عمولة الإحالة (${p(COMMISSION)})`, `Referral commission (${p(COMMISSION)})`), m(commission)];
  const steps: [string, string, string][] = [
    ["bg-refer", t("أرسل طلب الضيف", "Send the guest's request"), t("بعد موافقته، أدخل تواريخ الإقامة وعدد الغرف والميزانية دون مشاركة بياناته الشخصية.", "With their consent, enter the dates, rooms and budget without sharing their personal details.")],
    ["bg-host", t("قارن العروض", "Compare offers"), t("تتنافس الفنادق القريبة من نفس الفئة على الطلب. قارن السعر والمسافة وسرعة الرد، وشاهدها على الخريطة.", "Nearby hotels in the same category compete for the request. Compare price, distance and reply time, and see them on the map.")],
    ["bg-ground", t("أرسل أفضلها للضيف", "Send the guest the best"), t("رشّح عرضًا واحدًا أو أرسل عدة عروض في رابط واحد. يختار الضيف ويدفع بخصم، أو يطلب بديلًا.", "Recommend one offer or send several in one link. The guest chooses and pays with a discount, or asks for an alternative.")],
    ["bg-office", t("احصل على عمولتك", "Earn your commission"), t("تتبّع الحجز برقم الإحالة، وعند اكتمال إقامة الضيف تُحتسب عمولتك.", "Follow the booking by its referral number. Your commission counts once the guest's stay is complete.")],
  ];
  /** null is printed as a blocked-out box: that party's copy does not carry it. */
  const copies: { who: string; bg: string; at: string; rows: [string, string | null, string?][] }[] = [
    { who: t("نسخة الفندق المحيل", "Referring hotel's copy"), bg: "bg-refer", at: "", rows: [guest, [t("عروض الفنادق", "Hotel offers"), t("كل العروض للمقارنة", "Every offer, to compare")], [t("تفاصيل الإقامة", "The stay"), stay], cancel, [t("إجمالي الحجز", "Booking total"), m(TOTAL)], earns] },
    { who: t("نسخة الفندق المستضيف", "Hosting hotel's copy"), bg: "bg-host", at: "lg:mt-14 lg:-ms-6", rows: [[guest[0], null, t("يظهر بعد تأكيد الحجز", "Shown once the booking is confirmed")], [t("عروض الفنادق", "Hotel offers"), t("عرضه فقط", "Its own offer only")], [t("تفاصيل الإقامة", "The stay"), stay], cancel, [t("إجمالي الحجز", "Booking total"), m(TOTAL)], earns, [t(`رسوم المنصة (${p(FEE)})`, `Platform fee (${p(FEE)})`), m(fee)]] },
    { who: t("نسخة الضيف", "Guest's copy"), bg: "bg-white", at: "lg:mt-28 lg:-ms-6", rows: [guest, [t("العرض الذي اختاره", "The offer chosen"), partner], [t("تفاصيل الإقامة", "The stay"), stay], cancel, [t(`خصم الحجز عبر المنصة (${p(DISCOUNT)})`, `Discount for booking here (${p(DISCOUNT)})`), m(saved)], [t("إجمالي الحجز", "Booking total"), m(TOTAL)]] },
  ];
  const split = [
    { l: t("الفندق المستضيف", "Hosting hotel"), v: PRICE - commission - fee - saved, r: 1 - COMMISSION - FEE - DISCOUNT, c: "bg-host", d: t("صافي حصته من الحجز", "Its net share of the booking") },
    { l: t("الفندق المحيل", "Referring hotel"), v: commission, r: COMMISSION, c: "bg-refer", d: t("عمولة إحالة الضيف", "For referring the guest") },
    { l: t("المنصة", "Platform"), v: fee, r: FEE, c: "bg-office", d: t("رسوم الحجز المكتمل", "Fee on a completed booking") },
    { l: t("الضيف", "Guest"), v: saved, r: DISCOUNT, c: "bg-white", d: t("خصم يوفّره من سعر الفندق", "A discount off the hotel's price") },
  ];
  const parts: [string, string][] = [
    [t("لموظف الاستقبال", "For the front desk"), t("قارن عروض الفنادق، ورشّح للضيف ما يناسب طلبه. أرسل له الرابط ليختار ويؤكد الحجز.", "Compare hotel offers and recommend what fits the request. Send the guest the link to choose and book.")],
    [t("للفندق المستضيف", "For the hosting hotel"), t("استقبل طلبات تناسب موقع فندقك وتصنيفه. أكّد توفّر الغرف وحدّد السعر وسياسة الإلغاء.", "Receive requests that fit your location and category. Confirm the rooms and set the price and cancellation policy.")],
    [t("للإدارة المالية", "For finance"), t("راجع كل عمولة برقم الإحالة والحجز، وتابع حالة الإقامة وأي مبالغ مستردة.", "Trace every commission by referral and booking number, and follow the stay and any refunds.")],
    [t("للضيف", "For the guest"), t("قارن العروض وأسعارها وشروط الإلغاء من رابط واحد. احجز بخصم وادفع من جوالك أو اطلب بديلًا.", "Compare the offers, prices and cancellation terms from one link. Book and pay from your phone, or ask for an alternative.")],
  ];
  const Line = ({ k, children, big }: { k: string; children: ReactNode; big?: boolean }) => <div className="border-t-[1.5px] border-brand pt-2 pb-3"><dt className="text-[0.98rem] text-brand">{k}</dt><dd className={cn("text-[1.25rem] leading-snug font-bold", big && "text-[2.35rem] leading-tight text-brand")}>{children}</dd></div>;
  const H2 = ({ children }: { children: ReactNode }) => <h2 className="text-[2rem] leading-snug sm:text-[2.9rem]">{children}</h2>;
  return (
    <>
      <section className="relative overflow-hidden bg-refer">
        <div aria-hidden className="absolute inset-y-0 end-0 w-[calc(50vw-14.3rem)] bg-host max-lg:hidden" />
        <div className={cn(wrap, "relative grid lg:min-h-[47.8rem] lg:grid-cols-[1fr_26.3rem]")}>
          <div aria-hidden className="guilloche absolute bottom-0 h-72 w-screen text-brand/60 max-lg:hidden ltr:right-[27.8rem] rtl:left-[27.8rem]" />
          <div className="relative pt-8 pb-12 lg:pt-[3.9rem] lg:pb-60">
            <h1 className="text-[2.9rem] leading-[1.35] sm:text-7xl sm:leading-[1.35] xl:text-[5.8rem] xl:leading-[1.35]">{t("فندقك ممتلئ؟", "Fully booked?")}<br />{t("لا تخسر الضيف.", "Keep the guest.")}</h1>
            <p className="mt-5 max-w-[37rem] text-lg leading-relaxed sm:text-[1.5rem] sm:leading-[1.7]">{t("حوّل طلبات الحجز التي لا تستطيع تلبيتها إلى مصدر دخل إضافي، من خلال شبكة من الفنادق القريبة والموثوقة.", "Turn the bookings you cannot take into extra income, through a network of nearby, verified hotels.")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton size="lg" href="/register">{t("سجّل فندقك", "Register your hotel")}</LinkButton>
              <LinkButton size="lg" variant="secondary" className="bg-transparent" href={DEMO() ? "/demo" : "/how-it-works"}>{DEMO() ? t("جرّب العرض الحي", "Try the live demo") : t("كيف تعمل المنصة", "See how it works")}</LinkButton>
            </div>
          </div>
          <div className="relative -mx-4 bg-host px-4 pt-10 pb-10 sm:-mx-6 sm:px-6 lg:mx-0 lg:ps-13 lg:pe-0 lg:pt-20">
            <span aria-hidden style={{ "--hole": "#fff" } as CSSProperties} className="perf-y absolute inset-y-0 start-0 -ms-1.5 max-lg:hidden" /><span aria-hidden className="perf-x absolute inset-x-0 top-0 -mt-1.5 lg:hidden" />
            <Ring className="absolute start-[10.8rem] -bottom-34 size-[22rem] text-brand opacity-60 max-lg:hidden" />
            <div className="mb-5 flex items-baseline justify-between gap-4"><p className="text-[1.4rem] font-bold text-brand">{t("سند إحالة", "Referral voucher")}</p><span className="serial text-[1.35rem]"><bdi dir="ltr">{CODE}</bdi></span></div>
            <dl><Line k={t("من الفندق المحيل", "From the referring hotel")}>{t("فندقك", "Your hotel")}</Line><Line k={t("إلى الفندق المستضيف", "To the hosting hotel")}>{partner}</Line><Line k={t("الإقامة", "The stay")}>{stay}</Line><Line big k={t("عمولتك من هذا الحجز", "You earn on this booking")}>{m(commission)}</Line></dl>
            <p className="border-t-[1.5px] border-brand pt-2.5">{t("مثال توضيحي", "A worked example")}</p>
          </div>
        </div>
      </section>

      <section className="border-b-[1.5px] border-brand">
        <div className={cn(wrap, "pt-14 pb-10 lg:pt-16")}>
          <H2>{t("كيف تعمل الإحالة؟", "How does a referral work?")}</H2>
          <ol className="mt-7 grid border-t-[1.5px] border-brand sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(([bg, h, d], i) => (
              <li key={h} className="py-5 sm:px-5.5 lg:min-h-[13.3rem] [&:not(:last-child)]:border-brand max-sm:[&:not(:last-child)]:border-b-[1.5px] lg:[&:not(:last-child)]:border-e-[1.5px]">
                <div className="flex items-center gap-3"><span className={cn("num grid h-8.5 w-12.5 shrink-0 place-items-center text-lg font-bold text-brand", bg)}>0{i + 1}</span><h3 className="text-[1.4rem] leading-tight">{h}</h3></div>
                <p className="mt-4 text-[1.03rem] leading-[1.8]">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={cn(wrap, "pt-14 pb-14 lg:pt-16")}>
        <H2>{t("سند واحد بثلاث نسخ", "One voucher in three copies")}</H2>
        <p className="mt-3 text-[1.2rem]">{t("مثال توضيحي لحجز واحد. تحمل النسخ الثلاث رقم الإحالة نفسه، ويرى كل طرف التفاصيل التي تخصّه فقط.", "A worked example of one booking. All three copies carry the same referral number, and each party sees only the details that concern it.")}</p>
        <div className="mt-8 grid items-start gap-5 lg:grid-cols-[1fr_1.06fr_1.06fr] lg:gap-0">
          {copies.map((c) => (
            <article key={c.who} className={cn("relative border-[1.5px] border-brand", c.bg, c.at)}>
              <header className="flex min-h-[3.6rem] items-center justify-between gap-3 border-b-[1.5px] border-brand px-5"><h3 className="text-[1.35rem]">{c.who}</h3><span className="serial bg-white px-2.5 py-0.5"><bdi dir="ltr">{CODE}</bdi></span></header>
              <dl>{c.rows.map(([k, v, why]) => <div key={k} className="border-b border-brand/40 px-5 pt-1.5 pb-1.5 last:border-0"><dt className="text-[0.95rem] text-brand">{k}</dt>{v ? <dd className="text-[1.12rem] leading-snug font-bold">{v}</dd> : <dd className="flex items-center gap-4"><span aria-hidden className="hatch h-6 w-24 border-[1.5px] border-brand" /><span>{why}</span></dd>}</div>)}</dl>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y-[1.5px] border-brand bg-ground">
        <div className={cn(wrap, "py-14 lg:py-18")}>
          <div className="grid gap-x-12 gap-y-3 lg:grid-cols-[1fr_35rem] lg:items-center">
            <H2>{t("أين يذهب كل ريال من الحجز؟", "Where does every riyal go?")}</H2>
            <p className="max-w-[29rem] text-[1.03rem]">{t("مثال توضيحي لحجز 3 غرف لليلتين بسعر 480 ريالًا للغرفة في الليلة. النسب من سعر الفندق قبل الخصم، وتضبطها إدارة المنصة لكل اتفاقية.", "A worked example: 3 rooms for 2 nights at SAR 480 per room per night. The rates apply to the hotel's price before the discount, and the platform sets them for each agreement.")}</p>
          </div>
          <p className="mt-8 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-[1.15rem] font-bold text-brand"><span>{t(`سعر الفندق ${m(PRICE)}، ويدفع الضيف بعد الخصم`, `The hotel's price is ${m(PRICE)}. After the discount the guest pays`)}</span><b className="text-3xl sm:text-[2.2rem]">{m(TOTAL)}</b></p>
          <div className="mt-2 flex h-24 border-[1.5px] border-brand sm:h-33" aria-hidden>{split.map((s) => <span key={s.l} className={cn("border-s-[1.5px] border-brand first:border-0", s.c)} style={{ width: `${s.r * 100}%` }} />)}</div>
          <dl className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {split.map((s) => <div key={s.l} className="flex gap-3"><span aria-hidden className={cn("mt-1 size-6.5 shrink-0 border-[1.5px] border-brand", s.c)} /><div><dt className="text-[1.2rem] font-bold text-brand">{s.l} {p(s.r)}</dt><dd className="mt-1 text-[1.6rem] leading-snug font-bold">{m(s.v)}</dd><dd className="mt-1">{s.d}</dd></div></div>)}
          </dl>
        </div>
      </section>

      <section className={cn(wrap, "pt-14 pb-16 lg:pt-18")}>
        <H2>{t("مصمّم لمن يستخدمه كل يوم", "Made for the people who use it daily")}</H2>
        <dl className="mt-8 grid gap-(--rule) border-[1.5px] border-brand bg-brand sm:grid-cols-2">{parts.map(([h, d]) => <div key={h} className="bg-white px-5 pt-5 pb-7 sm:px-7"><dt className="text-[1.5rem] font-bold text-brand">{h}</dt><dd className="mt-1.5 max-w-xl text-[1.05rem]">{d}</dd></div>)}</dl>
        <p className="mt-6 flex flex-wrap items-center gap-2.5"><Copy side="refer">{t("وردي: الفندق المحيل", "Pink: referring hotel")}</Copy><Copy side="host">{t("سماوي: الفندق المستضيف", "Light blue: hosting hotel")}</Copy><Copy side="office">{t("أصفر: المنصة", "Yellow: the platform")}</Copy><Copy side="white">{t("أبيض: الضيف", "White: the guest")}</Copy><span className="ms-1">{t("تظهر الألوان نفسها داخل المنصة.", "The same colours run through the product.")}</span></p>
      </section>

      <section className="bg-office">
        <div className={cn(wrap, "flex flex-col items-start gap-6 py-10 md:flex-row md:items-center md:justify-between lg:py-11")}>
          <div><H2>{t("انضم إلى شبكة الفنادق", "Join the hotel network")}</H2><p className="mt-2 text-[1.2rem]">{t("سجّل فندقك، وبعد التوثيق ابدأ بإرسال طلبات الإحالة واستقبالها.", "Register your hotel, and once verified start sending and receiving referrals.")}</p></div>
          <LinkButton size="lg" href="/register">{t("سجّل فندقك", "Register your hotel")}</LinkButton>
        </div>
      </section>
    </>
  );
}

import Link from "next/link";
import { disputeDecide, disputeReview } from "@/app/actions";
import { ActButton, Confirm, Field, Select } from "@/components/client";
import { Card, Empty, Facts, KeyTag, Note, PageHead, Status, Tabs } from "@/components/ui";
import { dateTime, money } from "@/core/format";
import { DISPUTE_KINDS } from "@/core/labels";
import { can } from "@/server/core";
import { adminPage, str, type SP } from "@/server/web";
export const metadata = { title: "النزاعات" };
export default async function Disputes({ searchParams }: { searchParams: SP }) {
  const { a, d, t, lang } = await adminPage();
  const tab = str((await searchParams).tab) === "closed" ? "closed" : "open", edit = can(a, "admin.disputes");
  const rows = await d.query(`select x.*, b.code bcode, b.total, o.name_${lang} opener, r.name_${lang} ref, v.name_${lang} rec, c.commission_amount, c.status cstatus from disputes x join bookings b on b.id=x.booking_id join hotels o on o.id=x.hotel_id join hotels r on r.id=b.referring_hotel_id join hotels v on v.id=b.receiving_hotel_id left join commissions c on c.id=x.commission_id where (x.status in ('open','under_review'))=$1 order by x.created_at desc limit 100`, [tab === "open"]);
  return (
    <><PageHead title={t("النزاعات", "Disputes")} hint={t("العمولة معلقة حتى قرارك، ويصل القرار إلى الفندقين.", "The commission is on hold until you decide. Both hotels see the decision.")} />
      <Tabs current={tab} items={[{ key: "open", label: t("مفتوحة", "Open"), href: "/admin/disputes" }, { key: "closed", label: t("مغلقة", "Closed"), href: "/admin/disputes?tab=closed" }]} />
      {rows.length ? <div className="space-y-4">{rows.map((x) => <Card key={x.id}><div className="flex flex-wrap items-center gap-3 border-b-[1.5px] border-line-strong px-5 py-3"><KeyTag code={x.code} /><b className="font-display text-lg font-bold text-brand">{DISPUTE_KINDS[x.category][lang]}</b><Status of="dispute" value={x.status} lang={lang} /><time className="ms-auto text-sm text-muted">{dateTime(x.created_at, lang)}</time></div><p className="border-b border-line px-5 py-4">{x.description}</p>
        <Facts className="lg:grid-cols-4" items={[[t("فتحه", "Opened by"), x.opener], [t("من وإلى", "From and to"), <>{x.ref}<br />{x.rec}</>], [t("الحجز", "Booking"), <Link key="b" className="text-brand underline underline-offset-4" href={`/admin/bookings/${x.booking_id}`}><bdi dir="ltr">{x.bcode}</bdi> ({money(x.total, lang)})</Link>], x.commission_amount !== null && [t("العمولة", "Commission"), <span key="c" className="flex flex-wrap items-center gap-2">{money(x.commission_amount, lang)}<Status of="commission" value={x.cstatus} lang={lang} /></span>]]} />
        {x.resolution && <Note tone="neutral" className="m-5 bg-ground"><b>{t("القرار:", "Decision:")}</b> {x.resolution}</Note>}
        {edit && tab === "open" && <div className="flex gap-2 border-t border-line px-5 py-4"><Confirm size="md" variant="primary" action={disputeDecide.bind(null, x.id)} label={t("إصدار قرار", "Decide")} title={t("قرار النزاع", "Dispute decision")} confirm={t("إصدار القرار", "Issue decision")}><Field label={t("النتيجة", "Result")} name="upheld"><Select name="upheld" options={[["1", t("قبول الاعتراض", "Uphold the dispute")], ["0", t("رفض الاعتراض", "Reject the dispute")]]} /></Field>{x.cstatus === "disputed" ? <><Field label={t("العمولة", "Commission")} name="outcome"><Select name="outcome" options={[["release", t("تعود كما كانت", "Release as it was")], ["correct", t("تُصحح قيمتها", "Correct the amount")], ["cancel", t("تُلغى", "Cancel it")]]} /></Field><Field label={t("القيمة المصححة (ر.س)", "Corrected amount (SAR)")} name="amount" type="number" min={0} step="0.01" defaultValue={x.commission_amount / 100} hint={t("تُستخدم عند اختيار التصحيح فقط", "Used only when correcting")} /></> : <input type="hidden" name="outcome" value="release" />}<Field label={t("نص القرار", "Decision text")} name="resolution" required><textarea id="f-resolution" name="resolution" required minLength={5} maxLength={1500} rows={4} className="field" /></Field></Confirm>{x.status === "open" && <ActButton variant="secondary" action={disputeReview.bind(null, x.id)}>{t("بدء المراجعة", "Start review")}</ActButton>}</div>}</Card>)}</div>
        : <Card><Empty title={tab === "open" ? t("لا نزاعات مفتوحة", "No open disputes") : t("لا نزاعات مغلقة", "No closed disputes")} /></Card>}</>
  );
}

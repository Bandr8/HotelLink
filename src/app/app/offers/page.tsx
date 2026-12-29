import Link from "next/link";
import { offerWithdraw } from "@/app/actions";
import { Confirm } from "@/components/client";
import { Card, Empty, KeyTag, LinkButton, PageHead, Pager, Status, Tabs } from "@/components/ui";
import { count, day, money, until, sep } from "@/core/format";
import { offerState } from "@/core/labels";
import { hotelPage, str, type SP } from "@/server/web";
export const metadata = { title: "عروضي" };
const SIZE = 20, TABS = ["all", "active", "accepted", "rejected", "expired", "withdrawn"];
export default async function Offers({ searchParams }: { searchParams: SP }) {
  const { a, d, t, lang, n } = await hotelPage("offer.manage");
  const sp = await searchParams, tab = TABS.includes(str(sp.status)) ? str(sp.status) : "all", page = Math.max(1, Number(str(sp.page)) || 1);
  const rows = await d.query(
    `select o.*, r.code rcode, r.check_in, h.name_ar, h.name_en, rt.name_ar room_ar, rt.name_en room_en, ac.confirmed_at from hotel_offers o join referral_requests r on r.id=o.referral_id join hotels h on h.id=r.hotel_id join room_types rt on rt.id=o.room_type_id join availability_confirmations ac on ac.id=o.availability_id
     where o.hotel_id=$1 and ($2='all' or o.status=$2) order by o.created_at desc limit ${SIZE + 1} offset ${(page - 1) * SIZE}`, [a.hotelId, tab]);
  return (
    <>
      <PageHead title={t("عروضي", "My offers")} hint={t("كل ما قدمته لضيوف الفنادق الشريكة. يمكنك التعديل أو السحب قبل أن يبدأ الضيف الحجز.", "Everything you offered to partners' guests. Edit or withdraw until the guest starts a booking.")} />
      <Tabs current={tab} items={TABS.map((k) => ({ key: k, href: `/app/offers?status=${k}`, label: { all: t("الكل", "All"), active: t("جديدة وقيد المراجعة", "New and under review"), accepted: t("مقبولة", "Accepted"), rejected: t("مرفوضة", "Not chosen"), expired: t("منتهية", "Expired"), withdrawn: t("مسحوبة", "Withdrawn") }[k]! }))} />
      <Card className="overflow-hidden">{rows.length ? <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الإحالة", "Referral")}</th><th>{t("الفندق المحيل", "Referring hotel")}</th><th>{t("الغرفة", "Room")}</th><th>{t("الإجمالي", "Total")}</th><th>{t("صافيك", "Your net")}</th><th>{t("الحالة", "Status")}</th><th /></tr></thead><tbody>{rows.slice(0, SIZE).map((o) => <tr key={o.id}><td><Link href={`/app/inbox/${o.referral_id}`}><KeyTag code={o.rcode} /></Link></td><td className="text-base font-bold">{n(o)}</td><td><b>{n(o, "room")}</b><span className="block text-muted">{count(o.rooms, "room", lang)}{sep(lang)}{day(o.check_in, lang)}</span></td><td className="whitespace-nowrap"><b className="text-base text-brand">{money(o.total, lang)}</b>{o.discount_amount > 0 && <span className="block text-muted">{t("خصم الضيف", "Guest discount")} {money(o.discount_amount, lang)}</span>}</td><td className="whitespace-nowrap">{money(o.guest_total - o.commission_amount - o.platform_fee, lang)}</td><td><Status of="offer" value={offerState(o as any)} lang={lang} />{o.status === "active" && <span className="mt-1 block text-xs text-muted">{until(o.expires_at, lang)}{sep(lang)}{o.confirmed_at ? t("غرف محجوزة", "rooms held") : t("غير مؤكد", "unconfirmed")}</span>}</td>
        <td>{o.status === "active" && <div className="flex gap-1"><LinkButton size="sm" variant="secondary" href={`/app/inbox/${o.referral_id}/offer?edit=${o.id}`}>{t("تعديل", "Edit")}</LinkButton><Confirm action={offerWithdraw.bind(null, o.id)} label={t("سحب", "Withdraw")} variant="ghost" danger title={t("سحب العرض؟", "Withdraw this offer?")} description={t("لن يُرشَّح للضيف.", "It can no longer be recommended.")} confirm={t("سحب العرض", "Withdraw offer")} /></div>}</td></tr>)}</tbody></table></div>
        : <Empty title={t("لا عروض هنا", "No offers here")} action={<LinkButton href="/app/inbox">{t("الطلبات الواردة", "Incoming requests")}</LinkButton>} />}<Pager page={page} more={rows.length > SIZE} href={(p) => `/app/offers?status=${tab}&page=${p}`} lang={lang} /></Card>
    </>
  );
}

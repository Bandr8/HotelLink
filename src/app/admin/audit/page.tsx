import { Search } from "@/components/icons";
import { Badge, Button, Card, PageHead, Pager } from "@/components/ui";
import { dateTime } from "@/core/format";
import { visitor } from "@/server/lock";
import { adminPage, str, type SP } from "@/server/web";
export const metadata = { title: "سجل التدقيق" };
const SIZE = 50;
export default async function Audit({ searchParams }: { searchParams: SP }) {
  const { a, d, t, lang, n } = await adminPage(), hide = visitor(a);
  const sp = await searchParams, q = str(sp.q).trim(), page = Math.max(1, Number(str(sp.page)) || 1);
  const rows = await d.query(`select l.*, h.name_ar, h.name_en from audit_logs l left join hotels h on h.id=l.hotel_id where ($1='' or l.action ilike '%'||$1||'%' or l.actor_name ilike '%'||$1||'%' or l.detail::text ilike '%'||$1||'%') and (not $2::boolean or l.actor_id is null or exists (select 1 from users u where u.id=l.actor_id and u.email like '%.demo')) order by l.id desc limit ${SIZE + 1} offset ${(page - 1) * SIZE}`, [q, hide]);
  const who: Record<string, string> = { user: t("مستخدم", "User"), guest: t("ضيف", "Guest"), system: t("النظام", "System"), provider: t("بوابة الدفع", "Payment gateway") };
  return <><PageHead title={t("سجل التدقيق", "Audit log")} hint={t("سجل للإضافة فقط: تمنع قاعدة البيانات تعديله أو حذف أي سطر منه.", "Append-only: the database refuses to change or delete entries.")} /><form className="mb-4 flex max-w-md gap-2"><input name="q" defaultValue={q} className="field" aria-label={t("بحث", "Search")} placeholder={t("إجراء أو اسم أو رقم حجز", "Action, name or booking code")} /><Button variant="secondary"><Search />{t("بحث", "Search")}</Button></form>
    <Card className="overflow-hidden"><div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الوقت", "Time")}</th><th>{t("من", "Who")}</th><th>{t("الإجراء", "Action")}</th><th>{t("التفاصيل", "Details")}</th></tr></thead><tbody>{rows.slice(0, SIZE).map((l) => <tr key={l.id}><td className="whitespace-nowrap text-muted">{dateTime(l.created_at, lang)}</td><td>{!(hide && l.actor_type === "guest") && <span className="font-medium">{l.actor_name} </span>}<Badge>{who[l.actor_type]}</Badge>{l.name_ar && <span className="block text-muted">{n(l)}</span>}</td><td><bdi dir="ltr" className="font-medium">{l.action}</bdi></td><td><bdi dir="ltr" className="text-xs break-all text-muted">{JSON.stringify(l.detail)}</bdi></td></tr>)}</tbody></table></div><Pager page={page} more={rows.length > SIZE} href={(p) => "/admin/audit?" + new URLSearchParams({ q, page: String(p) })} lang={lang} /></Card></>;
}

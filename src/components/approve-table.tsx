"use client";
import Link from "next/link";
import { useState } from "react";
import { ActionForm, Submit, useT, type Action } from "./client";
import { KeyTag } from "./ui";
import { day, money, rate, sep } from "@/core/format";
export function ApproveTable({ rows, action, canApprove }: { rows: any[]; action: Action; canApprove: boolean }) {
  const { t, lang } = useT();
  const [sel, setSel] = useState<string[]>([]);
  const sum = rows.filter((r) => sel.includes(r.id)).reduce((s, r) => s + r.commission_amount, 0);
  return (
    <ActionForm action={action} onDone={(r) => r.ok && setSel([])}>
      <div className="overflow-x-auto"><table className="tbl"><thead><tr>{canApprove && <th><input type="checkbox" aria-label={t("تحديد الكل", "Select all")} checked={sel.length === rows.length} onChange={(e) => setSel(e.target.checked ? rows.map((r) => r.id) : [])} /></th>}<th>{t("العمولة", "Commission")}</th><th>{t("المُحيل", "Referring")}</th><th>{t("المستقبل", "Receiving")}</th><th>{t("قيمة الحجز", "Booking")}</th><th>{t("العمولة", "Commission")}</th><th>{t("رسوم المنصة", "Fee")}</th><th>{t("استُحقت", "Eligible")}</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}>{canApprove && <td><input type="checkbox" name="ids" value={r.id} aria-label={r.code} checked={sel.includes(r.id)} onChange={(e) => setSel(e.target.checked ? [...sel, r.id] : sel.filter((x) => x !== r.id))} /></td>}<td><Link href={`/admin/bookings/${r.booking_id}`}><KeyTag code={r.code} /></Link></td><td>{r.a}</td><td>{r.b}</td><td className="whitespace-nowrap">{money(r.booking_amount, lang)}</td><td className="font-semibold whitespace-nowrap">{money(r.commission_amount, lang)}<span className="block font-normal text-muted">{rate(r.terms.commission_kind, r.terms.commission_value, lang)}</span></td><td className="whitespace-nowrap">{money(r.platform_fee, lang)}</td><td className="whitespace-nowrap text-muted">{r.eligible_day && day(r.eligible_day, lang)}</td></tr>)}</tbody></table></div>
      {canApprove && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4"><span className="text-sm text-muted">{sel.length ? `${t("المحدد", "Selected")}: ${sel.length}${sep(lang)}${money(sum, lang)}` : t("حدد السجلات التي راجعتها.", "Select the records you have reviewed.")}</span><Submit disabled={!sel.length}>{t("اعتماد المحدد", "Approve selected")}</Submit></div>}
    </ActionForm>
  );
}

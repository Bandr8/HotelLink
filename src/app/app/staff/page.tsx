import { Check, Minus } from "@/components/icons";
import { staffAdd, staffUpdate } from "@/app/actions";
import { ActButton, ActionForm, Field, Modal, SecretForm, Select, Submit } from "@/components/client";
import { LockedNote } from "@/components/locked";
import { Badge, Button, Card, CardHead, PageHead } from "@/components/ui";
import { dateTime } from "@/core/format";
import { HOTEL_ROLES } from "@/server/reference";
import { hotelPage } from "@/server/web";
export const metadata = { title: "الموظفون والصلاحيات" };
export default async function Staff() {
  const { a, d, t, lang, n } = await hotelPage("staff.manage", { anyStatus: true });
  const [staff, roles, perms, grants] = await Promise.all([d.query("select u.id, u.name, u.email, u.last_login_at, u.must_change_password, m.role_id, m.is_active from hotel_users m join users u on u.id=m.user_id where m.hotel_id=$1 order by m.is_active desc, m.created_at", [a.hotelId]), d.query("select * from roles where scope='hotel' order by sort"), d.query("select * from permissions where scope='hotel' order by sort"), d.query("select * from role_permissions")]);
  const opts = HOTEL_ROLES.map((r) => [r, n(roles.find((x) => x.id === r))] as [string, string]);
  return (
    <>
      <PageHead title={t("الموظفون والصلاحيات", "Staff and permissions")} hint={t("لكل موظف حساب خاص، فيُعرف من نفّذ كل إجراء.", "Each person has their own account, so every action has a name.")}>
        <Modal trigger={<Button>{t("إضافة موظف", "Add staff")}</Button>} title={t("إضافة موظف", "Add a staff member")}><SecretForm action={staffAdd} submit={t("إضافة", "Add")} title={t("سلّم الموظف كلمة المرور المؤقتة. لن تظهر مرة أخرى، وسيغيرها عند أول دخول.", "Give this temporary password to the staff member. It is not shown again and must be changed at first sign-in.")}><Field label={t("الاسم", "Name")} name="name" required minLength={3} /><Field label={t("البريد", "Email")} name="email" type="email" dir="ltr" required /><Field label={t("الجوال", "Mobile")} name="phone" type="tel" dir="ltr" /><Field label={t("الدور", "Role")} name="role"><Select name="role" defaultValue="receptionist" options={opts} /></Field></SecretForm></Modal></PageHead>
      <LockedNote />
      <Card className="mb-5 overflow-hidden"><div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الموظف", "Name")}</th><th>{t("الدور", "Role")}</th><th>{t("آخر دخول", "Last sign-in")}</th><th /></tr></thead><tbody>{staff.map((u) => <tr key={u.id} className={u.is_active ? "" : "opacity-60"}><td><span className="font-medium">{u.name}</span>{u.id === a.userId && <Badge className="ms-2">{t("أنت", "You")}</Badge>}<bdi dir="ltr" className="block text-muted">{u.email}</bdi></td><td><ActionForm action={staffUpdate.bind(null, u.id, null)} className="flex items-center gap-2"><select name="role" defaultValue={u.role_id} className="field min-h-9 w-auto py-1" aria-label={t("الدور", "Role")}>{opts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><Submit size="sm" variant="ghost">{t("حفظ", "Save")}</Submit></ActionForm></td><td className="text-muted">{u.last_login_at ? dateTime(u.last_login_at, lang) : t("لم يدخل بعد", "Never")}</td><td>{u.id !== a.userId && <ActButton size="sm" variant={u.is_active ? "outlineDanger" : "secondary"} action={staffUpdate.bind(null, u.id, !u.is_active)}>{u.is_active ? t("إيقاف الحساب", "Disable") : t("تفعيل", "Enable")}</ActButton>}</td></tr>)}</tbody></table></div></Card>
      <Card className="overflow-hidden"><CardHead title={t("ماذا يستطيع كل دور", "What each role can do")} hint={t("تضبط إدارة المنصة هذه الصلاحيات.", "Set by the platform team.")} /><div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الصلاحية", "Permission")}</th>{roles.map((r) => <th key={r.id}>{n(r)}</th>)}</tr></thead><tbody>{perms.map((p) => <tr key={p.id}><td>{n(p)}</td>{roles.map((r) => <td key={r.id}>{grants.some((g) => g.role_id === r.id && g.permission_id === p.id) ? <Check className="size-4 text-good" aria-label={t("نعم", "Yes")} /> : <Minus className="size-4 text-line-strong" aria-label={t("لا", "No")} />}</td>)}</tr>)}</tbody></table></div></Card>
    </>
  );
}

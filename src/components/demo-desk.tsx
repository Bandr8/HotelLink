import { demoAs } from "@/app/actions";
import { ActButton } from "./client";
import { DEMO, getDb, getT } from "@/server/web";
import { linkFromToken } from "@/server/links";
/** Demo only: hands the screen back to the hotel that referred this guest. */
export async function DemoDesk({ token, booking }: { token: string; booking?: string }) {
  if (!DEMO()) return null;
  const { t } = await getT(), d = await getDb();
  const r = await d.one("select id, hotel_id from referral_requests where id=$1", [(await linkFromToken(d, token)).referral_id]);
  return <div className="no-print bleed mt-8 py-4" style={{ ["--copy" as string]: "var(--color-brand-tint)" }}><ActButton variant="secondary" size="lg" className="w-full" action={demoAs.bind(null, r.hotel_id, booking ? `/app/bookings/${booking}` : `/app/referrals/${r.id}`)}>{t("متابعة كموظف الفندق المحيل", "Continue as the referring hotel")}</ActButton></div>;
}

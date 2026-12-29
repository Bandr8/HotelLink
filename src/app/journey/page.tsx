import QR from "qrcode";
import { Journey } from "@/components/journey";
import { today } from "@/core/dates";
export const metadata = { title: "رحلة عبدالله" };
/** A story to tell, not a live booking: seven screens with fixed sample data, for presenting without an account. */
export const dynamic = "force-dynamic";
export default async function Page() {
  return <Journey today={today()} qr={await QR.toDataURL("BK-U4YR4V", { margin: 2, width: 300, color: { dark: "#101931" } })} />;
}

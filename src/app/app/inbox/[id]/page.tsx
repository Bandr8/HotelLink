import { Incoming } from "@/components/incoming";
import { markViewed } from "@/server/referrals";
import { isUuid } from "@/server/core";
import { hotelPage, str, type SP } from "@/server/web";
export const metadata = { title: "الإحالات الواردة" };
export default async function IncomingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { a, d } = await hotelPage("offer.manage");
  const { id } = await params;
  if (isUuid(id)) await markViewed(d, id, a.hotelId);
  return <Incoming id={id} tab={str((await searchParams).tab)} />;
}

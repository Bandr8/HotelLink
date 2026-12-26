import { Notices } from "@/components/notices";
import { listNotices } from "@/server/inbox";
import { hotelPage } from "@/server/web";
export default async function Page() {
  const { a, d } = await hotelPage(null, { anyStatus: true });
  return <Notices rows={await listNotices(d, a)} />;
}

import { Notices } from "@/components/notices";
import { listNotices } from "@/server/inbox";
import { adminPage } from "@/server/web";
export default async function Page() {
  const { a, d } = await adminPage();
  return <Notices rows={await listNotices(d, a)} />;
}

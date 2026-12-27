import { Incoming } from "@/components/incoming";
import { str, type SP } from "@/server/web";
export const metadata = { title: "الإحالات الواردة" };
export default async function InboxPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  return <Incoming tab={str(sp.tab)} page={Number(str(sp.page)) || 1} />;
}

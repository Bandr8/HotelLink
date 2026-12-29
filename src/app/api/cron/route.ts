import { timingSafeEqual } from "node:crypto";
import { db } from "@/server/db";
import { sweep } from "@/server/bookings";
import { dailyReset } from "@/server/demo";
import { LOCKED } from "@/server/lock";
import { flushEmails } from "@/server/notify";
export const maxDuration = 300;
async function run(req: Request) {
  const want = Buffer.from(`Bearer ${process.env.CRON_SECRET ?? ""}`), got = Buffer.from(req.headers.get("authorization") ?? "");
  // The public demo has no secret to keep: its daily restart happens once a day however often it is asked for.
  if (LOCKED()) return Response.json({ ok: true, reset: await dailyReset(await db()) });
  if (!process.env.CRON_SECRET || got.length !== want.length || !timingSafeEqual(got, want)) return new Response(null, { status: 401 });
  const d = await db();
  await sweep(d); await flushEmails(d);
  return Response.json({ ok: true });
}
/** Hosts differ: some schedulers send GET, others POST. */
export { run as GET, run as POST };

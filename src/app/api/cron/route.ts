import { timingSafeEqual } from "node:crypto";
import { db } from "@/server/db";
import { sweep } from "@/server/bookings";
import { flushEmails } from "@/server/notify";
export async function POST(req: Request) {
  const want = Buffer.from(`Bearer ${process.env.CRON_SECRET ?? ""}`), got = Buffer.from(req.headers.get("authorization") ?? "");
  if (!process.env.CRON_SECRET || got.length !== want.length || !timingSafeEqual(got, want)) return new Response(null, { status: 401 });
  const d = await db();
  await sweep(d); await flushEmails(d);
  return Response.json({ ok: true });
}

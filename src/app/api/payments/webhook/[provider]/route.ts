import { getDb } from "@/server/web";
import { getProvider } from "@/server/payments";
import { settlePayment } from "@/server/bookings";
import { AppError } from "@/server/core";
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  // Only the configured gateway may call in, and the sandbox has no webhook at all.
  if (provider !== process.env.PAYMENT_PROVIDER || provider === "sandbox") return new Response(null, { status: 404 });
  const p = getProvider(provider);
  let hit: { checkoutRef: string } | null;
  try { hit = await p.verifyWebhook!(req.headers, (await req.text()).slice(0, 200_000)); } catch { return new Response(null, { status: 401 }); }
  if (!hit) return Response.json({ ok: true });
  try {
    const d = await getDb();
    if (!(await d.one("select 1 from payments where provider=$1 and checkout_ref=$2", [provider, hit.checkoutRef]))) return Response.json({ ok: true });
    await settlePayment(d, provider, await p.fetchResult(hit.checkoutRef));
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof AppError && e.code === "not_found") return Response.json({ ok: true });
    console.error("webhook", e);
    return new Response(null, { status: 500 }); // the gateway retries
  }
}

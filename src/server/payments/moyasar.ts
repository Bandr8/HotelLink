import { timingSafeEqual } from "node:crypto";
import type { PaymentProvider } from "./types";

/**
 * Moyasar hosted invoices (https://docs.moyasar.com).
 * Written from the public documentation and NOT yet exercised against a real Moyasar account:
 * run a full payment, failure and refund with sk_test_ keys before switching to sk_live_.
 */
export function moyasar(key: string, webhookSecret: string | undefined): PaymentProvider {
  const call = async (method: string, path: string, body?: object) => {
    const r = await fetch("https://api.moyasar.com/v1" + path, {
      method, signal: AbortSignal.timeout(15_000),
      headers: { authorization: "Basic " + Buffer.from(key + ":").toString("base64"), "content-type": "application/json" },
      body: body && JSON.stringify(body),
    });
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`Moyasar ${path}: HTTP ${r.status} ${j?.type ?? ""}`);
    return j;
  };
  return {
    id: "moyasar",
    mode: key.startsWith("sk_live_") ? "live" : "test",
    async createCheckout(r) {
      const inv = await call("POST", "/invoices", {
        amount: r.amount, currency: "SAR", description: r.description, success_url: r.returnUrl, back_url: r.backUrl,
        callback_url: r.webhookUrl, expired_at: r.expiresAt.toISOString(), metadata: { payment_id: r.paymentId },
      });
      return { checkoutRef: inv.id, url: inv.url };
    },
    async fetchResult(ref) {
      const inv = await call("GET", `/invoices/${encodeURIComponent(ref)}`);
      const paid = (inv.payments ?? []).find((p: any) => p.status === "paid" || p.status === "captured");
      const last = paid ?? (inv.payments ?? []).at(-1);
      const outcome = paid ? "succeeded" : ["expired", "canceled", "voided"].includes(inv.status) ? "failed" : "pending";
      return {
        checkoutRef: ref, outcome, amount: paid?.amount ?? inv.amount, currency: paid?.currency ?? inv.currency, providerRef: paid?.id ?? null,
        method: last?.source?.company ?? last?.source?.type ?? null, last4: last?.source?.number?.slice(-4) ?? null,
        failure: outcome === "failed" ? inv.status : null, eventId: `${ref}:${outcome}:${paid?.id ?? ""}`,
      };
    },
    async verifyWebhook(_h, body) {
      const e = JSON.parse(body);
      // Invoice callbacks carry no secret; the caller re-reads the invoice from the API before acting, so only the id is used.
      if (e.secret_token === undefined && typeof e.id === "string" && Array.isArray(e.payments)) return { checkoutRef: e.id };
      const got = Buffer.from(String(e.secret_token ?? "")), want = Buffer.from(webhookSecret ?? "");
      if (!want.length || got.length !== want.length || !timingSafeEqual(got, want)) throw new Error("bad webhook secret");
      return typeof e.data?.invoice_id === "string" ? { checkoutRef: e.data.invoice_id } : null;
    },
    async refund(r) {
      const p = await call("POST", `/payments/${encodeURIComponent(r.providerRef)}/refund`, { amount: r.amount });
      return { ref: `${p.id}:refund` };
    },
  };
}

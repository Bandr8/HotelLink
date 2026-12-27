import { randomBytes } from "node:crypto";
import type { Db } from "../db";
import type { PaymentProvider, ProviderResult } from "./types";
import { moyasar } from "./moyasar";
import { fail, notFound } from "../core";

/** Simulated gateway: the guest picks an outcome on the review page itself, and that stands in for the bank. No card data is ever typed or stored. */
const sandbox: PaymentProvider = {
  id: "sandbox",
  mode: "test",
  async createCheckout() {
    const ref = "sbx_" + randomBytes(18).toString("base64url");
    return { checkoutRef: ref, url: `sandbox/${ref}` };
  },
  async fetchResult(): Promise<ProviderResult> {
    return fail("sandbox_pull", "الدفع التجريبي لم يكتمل بعد.", "The test payment has not finished yet.");
  },
  async refund(r) {
    return { ref: "sbx_rf_" + r.refundId.slice(0, 12) };
  },
};
export const SANDBOX_CARDS: Record<string, { last4: string; method: string; failure: string | null }> = {
  success_mada: { last4: "2201", method: "mada", failure: null },
  success_visa: { last4: "1111", method: "visa", failure: null },
  success_apple: { last4: "7003", method: "applepay", failure: null },
  success_mastercard: { last4: "4444", method: "mastercard", failure: null },
  declined: { last4: "0002", method: "visa", failure: "card_declined" },
  insufficient: { last4: "9995", method: "mada", failure: "insufficient_funds" },
};
export async function sandboxResult(q: Db, ref: string, card: string): Promise<ProviderResult> {
  const p = (await q.one("select amount, currency from payments where provider='sandbox' and checkout_ref=$1", [ref])) ?? notFound();
  const c = SANDBOX_CARDS[card] ?? notFound();
  return {
    checkoutRef: ref, outcome: c.failure ? "failed" : "succeeded", amount: p.amount, currency: p.currency, providerRef: c.failure ? null : "sbx_py_" + ref.slice(4, 20),
    method: c.method, last4: c.last4, failure: c.failure, eventId: `${ref}:${c.failure ?? "ok"}`,
  };
}

export function getProvider(id = process.env.PAYMENT_PROVIDER || "sandbox"): PaymentProvider {
  if (id === "sandbox") return sandbox;
  if (id === "moyasar") {
    const key = process.env.MOYASAR_SECRET_KEY;
    if (!key) throw new Error("PAYMENT_PROVIDER=moyasar needs MOYASAR_SECRET_KEY");
    return moyasar(key, process.env.MOYASAR_WEBHOOK_SECRET);
  }
  throw new Error(`Unknown payment provider ${id}`);
}

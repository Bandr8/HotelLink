export type CheckoutRequest = { paymentId: string; amount: number; description: string; returnUrl: string; backUrl: string; webhookUrl: string; expiresAt: Date };
export type ProviderResult = {
  checkoutRef: string; outcome: "succeeded" | "failed" | "pending"; amount: number; currency: string;
  providerRef: string | null; method: string | null; last4: string | null; failure: string | null; eventId: string;
};
/** Everything the booking flow needs from a gateway. Add a provider by implementing this and listing it in index.ts. */
export interface PaymentProvider {
  id: string;
  mode: "test" | "live";
  createCheckout(r: CheckoutRequest): Promise<{ checkoutRef: string; url: string }>;
  /** Asks the gateway for the truth; redirects and webhook bodies are never trusted on their own. */
  fetchResult(checkoutRef: string): Promise<ProviderResult>;
  /** Verifies a webhook and returns the checkout it concerns, or null when it is not relevant. */
  verifyWebhook?(headers: Headers, body: string): Promise<{ checkoutRef: string } | null>;
  refund(r: { providerRef: string; amount: number; refundId: string }): Promise<{ ref: string }>;
}

import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/* =====================================================================
   Stripe, sans SDK : deux appels suffisent (créer une session Checkout,
   vérifier la signature du webhook). Désactivé tant que les clés ne sont
   pas configurées dans Vercel (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET,
   et SUPABASE_SECRET_KEY pour que le webhook ouvre l'accès).
   ===================================================================== */

export const stripeSecretKey = () => process.env.STRIPE_SECRET_KEY || null;
export const stripeWebhookSecret = () => process.env.STRIPE_WEBHOOK_SECRET || null;

export function stripeReady() {
  return Boolean(
    stripeSecretKey() &&
      stripeWebhookSecret() &&
      (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY),
  );
}

type CheckoutInput = {
  purchaseId: string;
  userId: string;
  formationId: string;
  title: string;
  amountCents: number;
  email: string;
  successUrl: string;
  cancelUrl: string;
};

export async function createCheckoutSession(input: CheckoutInput): Promise<{ id: string; url: string } | null> {
  const key = stripeSecretKey();
  if (!key) return null;
  const form = new URLSearchParams({
    mode: "payment",
    locale: "fr",
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    customer_email: input.email,
    client_reference_id: input.userId,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(input.amountCents),
    "line_items[0][price_data][product_data][name]": `Formation « ${input.title} »`,
    "metadata[purchase_id]": input.purchaseId,
    "metadata[user_id]": input.userId,
    "metadata[formation_id]": input.formationId,
    "payment_intent_data[metadata][purchase_id]": input.purchaseId,
  });
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Idempotency-Key": `checkout-${input.purchaseId}`,
    },
    body: form,
    cache: "no-store",
  });
  if (!res.ok) {
    console.error("stripe checkout", res.status, (await res.text()).slice(0, 300));
    return null;
  }
  const json = (await res.json()) as { id: string; url: string };
  return json.url ? { id: json.id, url: json.url } : null;
}

/** Vérifie l'en-tête Stripe-Signature (HMAC-SHA256, tolérance 5 minutes). */
export function verifyStripeSignature(payload: string, header: string | null, secret: string, toleranceSec = 300) {
  if (!header) return false;
  const parts = header.split(",").map((p) => p.split("=") as [string, string]);
  const t = parts.find(([k]) => k === "t")?.[1];
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || sigs.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > toleranceSec) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${payload}`).digest();
  return sigs.some((s) => {
    const got = Buffer.from(s, "hex");
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

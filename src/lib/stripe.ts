import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { CGV_VERSION } from "@/lib/legal";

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
  slug: string;
  title: string;
  amountCents: number;
  email: string;
  successUrl: string;
  cancelUrl: string;
  /** Date de la case « CGV + accès immédiat » cochée avant le paiement. */
  consentAt: string;
};

const stripeGet = async <T,>(key: string, path: string): Promise<T | null> => {
  try {
    const res = await fetch(`https://api.stripe.com/v1/${path}`, {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
};

/**
 * Ligne de commande du paiement. Priorité au prix du catalogue Stripe
 * (lookup_key `mjform_<slug>_en_ligne`, créé par `npm run stripe:catalogue`),
 * mais seulement s'il vaut exactement le montant de la base : le client paie
 * toujours le prix affiché sur le site. Sinon, prix à la volée rattaché au
 * produit `mjform_<slug>` s'il existe.
 */
async function lineItem(key: string, input: CheckoutInput): Promise<Record<string, string>> {
  const productId = `mjform_${input.slug}`;
  const lookup = `${productId}_en_ligne`;
  const [prices, product] = await Promise.all([
    stripeGet<{ data: { id: string; active: boolean; currency: string; unit_amount: number | null; type: string; product: string }[] }>(
      key,
      `prices?active=true&lookup_keys[]=${encodeURIComponent(lookup)}`,
    ),
    stripeGet<{ id: string; active: boolean }>(key, `products/${encodeURIComponent(productId)}`),
  ]);
  const price = prices?.data[0];
  if (
    price &&
    price.active &&
    price.type === "one_time" &&
    price.currency === "eur" &&
    price.unit_amount === input.amountCents &&
    price.product === productId
  ) {
    return { "line_items[0][price]": price.id };
  }
  console.warn(
    "stripe catalogue",
    price
      ? `prix ${lookup} (${price.unit_amount} ${price.currency}) différent de la base (${input.amountCents} eur) : prix à la volée`
      : `prix ${lookup} introuvable : prix à la volée`,
  );
  const base = {
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(input.amountCents),
  };
  return product?.active
    ? { ...base, "line_items[0][price_data][product]": productId }
    : { ...base, "line_items[0][price_data][product_data][name]": `Formation « ${input.title} »` };
}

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
    ...(await lineItem(key, input)),
    // Toujours en euros : pas de conversion automatique dans la devise du
    // visiteur (« Adaptive Pricing »), le client paie le prix affiché.
    "adaptive_pricing[enabled]": "false",
    "metadata[purchase_id]": input.purchaseId,
    "metadata[user_id]": input.userId,
    "metadata[formation_id]": input.formationId,
    "payment_intent_data[metadata][purchase_id]": input.purchaseId,
    // Preuve de l'accord donné avant le paiement, gardée dans le dossier
    // Stripe du paiement, et rappel sous le bouton « Payer ».
    "metadata[cgv_version]": CGV_VERSION,
    "metadata[acces_immediat_renonciation_retractation]": input.consentAt,
    "payment_intent_data[metadata][cgv_version]": CGV_VERSION,
    "payment_intent_data[metadata][acces_immediat_renonciation_retractation]": input.consentAt,
    "custom_text[submit][message]":
      "Vous avez accepté les conditions générales de vente et demandé l'accès immédiat à la formation : vous renoncez ainsi à votre droit de rétractation.",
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

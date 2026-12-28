import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isTestSlug } from "@/lib/essai";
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

/* Environnement de test de Stripe, pour les seules formations « essai-… »
   (lib/essai). Une clé réelle collée ici par erreur est ignorée. */
const stripeTestKey = () => {
  const k = process.env.STRIPE_TEST_SECRET_KEY || "";
  return /^(sk|rk)_test_/.test(k) ? k : null;
};
export const stripeTestWebhookSecret = () => process.env.STRIPE_TEST_WEBHOOK_SECRET || null;

/** Paiement possible pour cette formation (en test pour « essai-… », sinon en réel). */
export function stripeReadyFor(slug: string) {
  if (!isTestSlug(slug)) return stripeReady();
  return Boolean(
    stripeTestKey() && stripeTestWebhookSecret() && (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY),
  );
}

/** Adresse de l'API Stripe. STRIPE_API_BASE ne sert qu'au banc d'essai local. */
const API = () => (process.env.STRIPE_API_BASE || "https://api.stripe.com").replace(/\/$/, "");

export type CheckoutInput = {
  purchaseId: string;
  userId: string;
  email: string;
  /** Produit du catalogue Stripe : `mjform_<slug>` (formation ou pack). */
  productSlug: string;
  /** Prix du catalogue à utiliser : en ligne ou présentiel. */
  mode: "en_ligne" | "presentiel";
  /** Nom affiché si le produit n'existe pas encore dans Stripe. */
  fallbackName: string;
  amountCents: number;
  successUrl: string;
  cancelUrl: string;
  /** Date de la case « CGV + accès immédiat » cochée avant le paiement. */
  consentAt: string;
  /** Texte rappelé sous le bouton « Payer ». */
  consentText: string;
  /** Métadonnées lues par le webhook (kind, formation_id, pack_id, booking_id…). */
  metadata: Record<string, string>;
  /** Durée de vie de la session (30 min minimum chez Stripe). Par défaut : 24 h. */
  expiresInMinutes?: number;
};

const stripeGet = async <T,>(key: string, path: string): Promise<T | null> => {
  try {
    const res = await fetch(`${API()}/v1/${path}`, {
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
 * (lookup_key `mjform_<slug>_<mode>`, créé par `npm run stripe:catalogue`),
 * mais seulement s'il vaut exactement le montant de la base : le client paie
 * toujours le prix affiché sur le site. Sinon, prix à la volée rattaché au
 * produit `mjform_<slug>` s'il existe.
 */
async function lineItem(key: string, input: CheckoutInput): Promise<Record<string, string>> {
  const productId = `mjform_${input.productSlug}`;
  const lookup = `${productId}_${input.mode}`;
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
    : { ...base, "line_items[0][price_data][product_data][name]": input.fallbackName };
}

export async function createCheckoutSession(input: CheckoutInput): Promise<{ id: string; url: string } | null> {
  const key = isTestSlug(input.productSlug) ? stripeTestKey() : stripeSecretKey();
  if (!key) return null;
  const meta: Record<string, string> = {};
  for (const [k, v] of Object.entries({
    ...input.metadata,
    purchase_id: input.purchaseId,
    user_id: input.userId,
    // Preuve de l'accord donné avant le paiement, gardée dans le dossier Stripe.
    cgv_version: CGV_VERSION,
    acces_immediat_renonciation_retractation: input.consentAt,
  })) {
    meta[`metadata[${k}]`] = v;
    meta[`payment_intent_data[metadata][${k}]`] = v;
  }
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
    ...meta,
    "custom_text[submit][message]": input.consentText,
    ...(input.expiresInMinutes
      ? { expires_at: String(Math.floor(Date.now() / 1000) + Math.max(30, input.expiresInMinutes) * 60) }
      : {}),
  });
  const res = await fetch(`${API()}/v1/checkout/sessions`, {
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

/** Ferme une session Checkout encore ouverte (paiement remplacé par un nouveau). Sans effet si elle est déjà close. */
export async function expireCheckoutSession(id: string): Promise<void> {
  const key = stripeSecretKey();
  if (!key) return;
  try {
    await fetch(`${API()}/v1/checkout/sessions/${encodeURIComponent(id)}/expire`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Sans conséquence : la session expire seule, et le webhook vérifie la place.
  }
}

/**
 * Vérifie la liaison avec le compte Stripe réel, sans aucun paiement : ouvre
 * une page de paiement et la referme aussitôt. La réponse prouve la clé ;
 * le message « checkout.session.expired » reçu ensuite prouve le webhook.
 */
export async function checkStripeLink(siteUrl: string): Promise<{ ok: boolean; message: string }> {
  const key = stripeSecretKey();
  if (!key) return { ok: false, message: "STRIPE_SECRET_KEY manque dans Vercel." };
  const headers = { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" };
  try {
    const res = await fetch(`${API()}/v1/checkout/sessions`, {
      method: "POST",
      headers,
      body: new URLSearchParams({
        mode: "payment",
        success_url: siteUrl,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "eur",
        "line_items[0][price_data][unit_amount]": "200",
        "line_items[0][price_data][product_data][name]": "Vérification de la liaison (aucun paiement)",
        "metadata[kind]": "verification",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    const json = (await res.json()) as { id?: string; livemode?: boolean; error?: { message?: string } };
    if (!res.ok || !json.id) {
      // Stripe peut rappeler la fin de la clé dans son message : on la masque.
      const why = (json.error?.message ?? `erreur ${res.status}`).replace(/\b(sk|rk)_\S+/g, "(clé masquée)");
      return { ok: false, message: `Stripe a refusé : ${why}` };
    }
    const closed = await fetch(`${API()}/v1/checkout/sessions/${encodeURIComponent(json.id)}/expire`, {
      method: "POST",
      headers: { Authorization: headers.Authorization },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!closed.ok) return { ok: false, message: "La page de paiement s’ouvre, mais Stripe a refusé de la refermer." };
    return {
      ok: true,
      message: json.livemode ? "La clé marche, sur le compte réel." : "La clé marche, mais c’est une clé de TEST : aucun client ne pourra payer.",
    };
  } catch {
    return { ok: false, message: "Stripe n’a pas répondu. Réessayez dans un instant." };
  }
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

import "server-only";
import { expireCheckoutSession } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

/* =====================================================================
   Parrainage : le filleul paie 10 € de moins sur son premier achat, le
   parrain gagne 10 € de cagnotte une fois les 14 jours de garantie
   passés. Les montants viennent de `referral_settings`. La cagnotte est
   calculée par la base à partir des achats (fonction referral_terms) :
   rien ici ne peut la modifier.
   ===================================================================== */

export type ReferralTerms = {
  referrer_id: string | null;
  /** Réduction de bienvenue du filleul (0 s'il n'y a pas droit). */
  welcome_cents: number;
  /** Ce que cet achat fera gagner au parrain. */
  reward_cents: number;
  /** Cagnotte disponible du membre. */
  credit_cents: number;
  min_purchase_cents: number;
};

export type Deduction = { price: number; toPay: number; welcome: number; credit: number; total: number };

/** Il reste toujours au moins 1 € à payer : une commande Stripe normale. */
const MIN_TO_PAY = 100;

/** Ce que le membre peut déduire. Au moindre doute : null, donc prix normal. */
export async function referralTerms(userId: string | null | undefined): Promise<ReferralTerms | null> {
  const admin = userId ? createAdminClient() : null;
  if (!admin) return null;
  const { data, error } = await admin.rpc("referral_terms", { p_user: userId }).maybeSingle<ReferralTerms>();
  if (error) console.error("parrainage", error.message);
  return data ?? null;
}

/** Le même calcul pour le prix affiché et le prix payé. */
export function deduct(terms: ReferralTerms | null, price: number): Deduction {
  const none = { price, toPay: price, welcome: 0, credit: 0, total: 0 };
  if (!terms || price < terms.min_purchase_cents) return none;
  const room = price - MIN_TO_PAY;
  const welcome = Math.min(terms.welcome_cents, room);
  const credit = Math.min(terms.credit_cents, room - welcome);
  const total = welcome + credit;
  return { price, toPay: price - total, welcome, credit, total };
}

/** Colonnes à enregistrer avec l'achat : l'accord de parrainage est figé à ce moment. */
export function purchaseColumns(terms: ReferralTerms | null, d: Deduction) {
  return {
    amount_cents: d.toPay,
    credit_used_cents: d.credit,
    ...(d.welcome > 0 && terms?.referrer_id
      ? { referrer_id: terms.referrer_id, referral_discount_cents: d.welcome, referral_reward_cents: terms.reward_cents }
      : {}),
  };
}

/**
 * Avant un nouveau paiement : ferme les pages de paiement encore ouvertes
 * qui portent déjà une réduction, pour qu'elle ne serve pas deux fois.
 */
export async function closePendingDeductions(userId: string) {
  const admin = createAdminClient();
  if (!admin) return;
  const { data } = await admin
    .from("purchases")
    .select("id, stripe_checkout_session_id")
    .eq("user_id", userId)
    .eq("status", "en_attente")
    .or("referral_discount_cents.gt.0,credit_used_cents.gt.0");
  await Promise.all(
    (data ?? []).map(async (p) => {
      if (p.stripe_checkout_session_id) await expireCheckoutSession(p.stripe_checkout_session_id as string);
      await admin.from("purchases").update({ status: "annulee" }).eq("id", p.id).eq("status", "en_attente");
    }),
  );
}

/** Le lien d'invitation est-il celui d'un vrai membre ? Rend la réduction offerte, ou null. */
export async function invitation(code: string): Promise<{ welcome: number; min: number } | null> {
  const admin = code ? createAdminClient() : null;
  if (!admin) return null;
  const [{ data: referrer }, { data: s }] = await Promise.all([
    admin.from("profiles").select("id").eq("referral_code", code).maybeSingle(),
    admin.from("referral_settings").select("active, welcome_cents, min_purchase_cents").maybeSingle(),
  ]);
  return referrer && s?.active && s.welcome_cents > 0 ? { welcome: s.welcome_cents, min: s.min_purchase_cents } : null;
}

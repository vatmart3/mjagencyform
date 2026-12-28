"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { getCurrentProfile, requireProfile } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { SLUG } from "@/lib/format";
import { packBySlug } from "@/lib/offres";
import { closePendingDeductions, deduct, purchaseColumns, referralTerms } from "@/lib/parrainage";
import { isOnSale } from "@/lib/sale";
import { createCheckoutSession, expireCheckoutSession, stripeReady } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/* =====================================================================
   Achats : formation, pack, place d'atelier. Chaque achat est d'abord
   enregistré « en attente », puis le client part sur Stripe Checkout.
   L'accès (ou la place) n'est ouvert QUE par le webhook, une fois le
   paiement confirmé.
   ===================================================================== */

const ONLINE_CONSENT =
  "Vous avez accepté les conditions générales de vente et demandé l'accès immédiat : vous renoncez ainsi à votre droit de rétractation. Garantie : remboursé sur simple demande sous 14 jours.";
const WORKSHOP_CONSENT = "Vous avez accepté les conditions générales de vente. Votre place est gardée 30 minutes pendant le paiement.";

const back = (slug: string, query = "") => `/classe/${slug}${query ? `?${query}` : ""}#acces`;

/** Une formation, en ligne. */
export async function startCheckout(slug: string, fd?: FormData) {
  const profile = await requireProfile();
  if (!SLUG.test(slug) || !stripeReady()) redirect(`/classe/${slug}`);
  // Case obligatoire : CGV acceptées et accès immédiat demandé, ce qui
  // vaut renonciation au droit de rétractation (art. L221-28, 13°).
  if (fd?.get("accord") !== "oui") redirect(back(slug, "achat=accord"));
  const consentAt = new Date().toISOString();

  const supabase = await createClient();
  const { data: f } = await supabase
    .from("formations")
    .select("id, title, price_online_cents, status, is_free")
    .eq("slug", slug)
    .maybeSingle();
  if (!f || f.status !== "publiee" || f.is_free || f.price_online_cents == null || f.price_online_cents <= 0) {
    redirect(`/classe/${slug}`);
  }
  // Pas de vente tant que les leçons et les vidéos annoncées ne sont pas prêtes.
  if (!(await isOnSale(f.id))) redirect(`/classe/${slug}`);
  const { data: access } = await supabase.rpc("has_formation_access", { p_formation_id: f.id });
  if (access === true) redirect(`/classe/${slug}`);

  const admin = createAdminClient()!;
  await closePendingDeductions(profile.id);
  const terms = await referralTerms(profile.id);
  const due = deduct(terms, f.price_online_cents);
  const { data: purchase, error } = await admin
    .from("purchases")
    .insert({ user_id: profile.id, kind: "formation", formation_id: f.id, ...purchaseColumns(terms, due) })
    .select("id")
    .single();
  if (error || !purchase) {
    console.error("achat", error?.message);
    redirect(back(slug, "achat=erreur"));
  }

  const base = siteUrl();
  const session = await createCheckoutSession({
    purchaseId: purchase.id,
    userId: profile.id,
    email: profile.email,
    productSlug: slug,
    mode: "en_ligne",
    fallbackName: `Formation « ${f.title} »`,
    amountCents: due.toPay,
    deductedCents: due.total,
    successUrl: `${base}/classe/${slug}?achat=merci`,
    cancelUrl: `${base}/classe/${slug}`,
    consentAt,
    consentText: ONLINE_CONSENT,
    metadata: { kind: "formation", formation_id: f.id },
  });
  if (!session) redirect(back(slug, "achat=erreur"));
  await admin.from("purchases").update({ stripe_checkout_session_id: session.id }).eq("id", purchase.id);
  redirect(session.url);
}

/** Un pack (ex. Pack Démarrage), en ligne. `from` : la formation d'où l'on vient. */
export async function startPackCheckout(packSlug: string, from: string, fd?: FormData) {
  const profile = await requireProfile();
  const home = SLUG.test(from) ? from : "bases-ia-pour-de-vrai";
  if (!SLUG.test(packSlug) || !stripeReady()) redirect(`/classe/${home}`);
  if (fd?.get("accord") !== "oui") redirect(back(home, "achat=accord"));
  const consentAt = new Date().toISOString();

  // Mêmes règles que l'affichage : en vente, et personne n'a déjà l'une des formations.
  const pack = await packBySlug(packSlug, profile.id);
  if (!pack || !pack.onSale) redirect(back(home, "achat=pack"));

  const admin = createAdminClient()!;
  await closePendingDeductions(profile.id);
  const terms = await referralTerms(profile.id);
  const due = deduct(terms, pack.price_online_cents);
  const { data: purchase, error } = await admin
    .from("purchases")
    .insert({ user_id: profile.id, kind: "pack", pack_id: pack.id, ...purchaseColumns(terms, due) })
    .select("id")
    .single();
  if (error || !purchase) {
    console.error("achat pack", error?.message);
    redirect(back(home, "achat=erreur"));
  }
  const base = siteUrl();
  const session = await createCheckoutSession({
    purchaseId: purchase.id,
    userId: profile.id,
    email: profile.email,
    productSlug: pack.slug,
    mode: "en_ligne",
    fallbackName: pack.title,
    amountCents: due.toPay,
    deductedCents: due.total,
    successUrl: `${base}/classe/${home}?achat=merci`,
    cancelUrl: `${base}/classe/${home}`,
    consentAt,
    consentText: ONLINE_CONSENT,
    metadata: { kind: "pack", pack_id: pack.id },
  });
  if (!session) redirect(back(home, "achat=erreur"));
  await admin.from("purchases").update({ stripe_checkout_session_id: session.id }).eq("id", purchase.id);
  redirect(session.url);
}

const HOLD_ERRORS: Record<string, string> = { complet: "complet", "deja-inscrit": "deja", "atelier-ferme": "ferme" };

/** Une place à un atelier à Sète : la place est bloquée pendant le paiement, jamais de surréservation. */
export async function bookWorkshop(workshopId: string, from: string, fd?: FormData) {
  const profile = await requireProfile();
  const home = SLUG.test(from) ? from : "bases-ia-pour-de-vrai";
  if (!z.uuid().safeParse(workshopId).success || !stripeReady()) redirect(back(home));
  if (fd?.get("accord") !== "oui") redirect(back(home, "atelier=accord"));
  const consentAt = new Date().toISOString();

  const admin = createAdminClient()!;
  const { data: w } = await admin
    .from("workshops")
    .select("id, slug, title, starts_at, price_cents, formation_id, formations(slug)")
    .eq("id", workshopId)
    .maybeSingle();
  if (!w) redirect(back(home, "atelier=ferme"));

  // Bloque la place (verrou en base : deux personnes sur la dernière place
  // passent l'une après l'autre). 32 min : un peu plus que la session Stripe.
  const { data: held, error: holdError } = await admin.rpc("hold_workshop_seat", {
    p_workshop_id: w.id,
    p_user_id: profile.id,
    p_minutes: 32,
  });
  if (holdError) {
    const code = HOLD_ERRORS[holdError.message] ?? "erreur";
    if (code === "erreur") console.error("atelier blocage", holdError.message);
    redirect(back(home, `atelier=${code}`));
  }
  const hold = (Array.isArray(held) ? held[0] : held) as { booking_id: string; previous_session: string | null };
  // Un paiement précédent abandonné : on ferme sa session Stripe.
  if (hold.previous_session) {
    await expireCheckoutSession(hold.previous_session);
    await admin.from("purchases").update({ status: "annulee" }).eq("stripe_checkout_session_id", hold.previous_session).eq("status", "en_attente");
  }

  await closePendingDeductions(profile.id);
  const terms = await referralTerms(profile.id);
  const due = deduct(terms, w.price_cents);
  const { data: purchase, error } = await admin
    .from("purchases")
    .insert({ user_id: profile.id, kind: "atelier", booking_id: hold.booking_id, ...purchaseColumns(terms, due) })
    .select("id")
    .single();
  if (error || !purchase) {
    console.error("achat atelier", error?.message);
    await admin.from("workshop_bookings").update({ status: "annulee", hold_expires_at: null }).eq("id", hold.booking_id);
    redirect(back(home, "atelier=erreur"));
  }

  const formationSlug = (w.formations as unknown as { slug: string } | null)?.slug ?? null;
  const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" }).format(
    new Date(w.starts_at),
  );
  const base = siteUrl();
  const session = await createCheckoutSession({
    purchaseId: purchase.id,
    userId: profile.id,
    email: profile.email,
    productSlug: formationSlug ?? `atelier-${w.slug}`,
    mode: "presentiel",
    fallbackName: `Atelier à Sète « ${w.title} » · ${date}`,
    amountCents: due.toPay,
    deductedCents: due.total,
    successUrl: `${base}/classe/${home}?atelier=merci#acces`,
    cancelUrl: `${base}/classe/${home}?atelier=abandon#acces`,
    consentAt,
    consentText: WORKSHOP_CONSENT,
    metadata: { kind: "atelier", booking_id: hold.booking_id, workshop_id: w.id },
    expiresInMinutes: 30,
  });
  if (!session) {
    await admin.from("workshop_bookings").update({ status: "annulee", hold_expires_at: null }).eq("id", hold.booking_id);
    await admin.from("purchases").update({ status: "annulee" }).eq("id", purchase.id);
    redirect(back(home, "atelier=erreur"));
  }
  await Promise.all([
    admin.from("purchases").update({ stripe_checkout_session_id: session.id }).eq("id", purchase.id),
    admin.from("workshop_bookings").update({ stripe_checkout_session_id: session.id }).eq("id", hold.booking_id),
  ]);
  redirect(session.url);
}

const slotSchema = z.object({
  creneau: z.enum(["vendredi-apres-midi", "vendredi-soir", "lundi-soir"], { message: "Choisissez un moment." }),
  email: z.string().trim().toLowerCase().max(254).email("Cette adresse email ne semble pas valide."),
});

/** « Quel moment vous arrange ? » quand aucune date n'est prévue. Ouvert aux visiteurs. */
export async function requestSlot(formationSlug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  if (String(fd.get("site") ?? "") !== "") return { status: "success", message: "C’est noté." };
  const p = slotSchema.safeParse({ creneau: fd.get("creneau") ?? "", email: fd.get("email") ?? "" });
  if (!p.success) return { status: "error", message: p.error.issues[0].message };
  if (fd.get("accord") !== "oui") return { status: "error", message: "Cochez la case pour accepter d’être recontacté." };
  const admin = createAdminClient();
  if (!admin) return { status: "error", message: "Service indisponible. Réessayez plus tard." };
  const { data: f } = SLUG.test(formationSlug)
    ? await admin.from("formations").select("id").eq("slug", formationSlug).maybeSingle()
    : { data: null };
  const profile = await getCurrentProfile();
  const { error } = await admin
    .from("creneaux_souhaites")
    .insert({ creneau: p.data.creneau, email: p.data.email, formation_id: f?.id ?? null, user_id: profile?.id ?? null });
  if (error && error.code !== "23505") {
    console.error("créneau souhaité", error.message);
    return { status: "error", message: "La demande n’a pas pu être enregistrée. Réessayez." };
  }
  return { status: "success", message: "Merci ! On vous écrit dès qu’une date est fixée sur ce créneau.", nonce: Date.now() };
}

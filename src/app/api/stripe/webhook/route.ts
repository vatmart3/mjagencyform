import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { isTestSlug } from "@/lib/essai";
import { stripeTestWebhookSecret, stripeWebhookSecret, verifyStripeSignature } from "@/lib/stripe";

/* Webhook Stripe : seule porte par laquelle un paiement ouvre un accès
   (formation, pack) ou confirme une place d'atelier, et par laquelle un
   remboursement total les referme. Signature vérifiée, événements rejoués
   ignorés (table stripe_events), écritures avec la clé serveur. */

export const runtime = "nodejs";

type CheckoutSession = {
  id: string;
  payment_status: string;
  payment_intent: string | null;
  amount_total: number | null;
  metadata: Record<string, string> | null;
};

type Charge = {
  id: string;
  payment_intent: string | null;
  amount: number;
  amount_refunded: number;
  refunded: boolean;
};

type Purchase = {
  id: string;
  user_id: string;
  kind: "formation" | "pack" | "atelier";
  formation_id: string | null;
  pack_id: string | null;
  booking_id: string | null;
};

class DbError extends Error {}

const must = <T,>(r: { data: T; error: { message: string } | null }, what: string): T => {
  if (r.error) {
    console.error(`webhook ${what}`, r.error.message);
    throw new DbError(what);
  }
  return r.data;
};

/** Paiement reçu : ouvre l'accès (formation, pack) ou confirme la place (atelier). */
async function paid(admin: SupabaseClient, session: CheckoutSession) {
  const purchaseId = session.metadata?.purchase_id;
  if (session.payment_status !== "paid" || !purchaseId) return;
  const purchase = must(
    await admin
      .from("purchases")
      .update({
        status: "payee",
        paid_at: new Date().toISOString(),
        stripe_checkout_session_id: session.id,
        stripe_payment_intent_id: session.payment_intent,
      })
      .eq("id", purchaseId)
      .select("id, user_id, kind, formation_id, pack_id, booking_id")
      .maybeSingle(),
    "achat",
  ) as Purchase | null;
  if (!purchase) return;

  let formations: string[] = [];
  if (purchase.kind === "formation" && purchase.formation_id) formations = [purchase.formation_id];
  if (purchase.kind === "pack" && purchase.pack_id) {
    const links = must(await admin.from("pack_formations").select("formation_id").eq("pack_id", purchase.pack_id), "pack") as {
      formation_id: string;
    }[];
    formations = links.map((l) => l.formation_id);
  }
  if (formations.length) {
    must(
      await admin.from("enrollments").upsert(
        formations.map((formation_id) => ({
          user_id: purchase.user_id,
          formation_id,
          source: "achat",
          purchase_id: purchase.id,
          note: `Stripe ${session.id}`,
        })),
        // Un accès déjà ouvert (par l'équipe, par exemple) n'est pas remplacé.
        { onConflict: "user_id,formation_id", ignoreDuplicates: true },
      ),
      "inscription",
    );
  }

  if (purchase.kind === "atelier" && purchase.booking_id) {
    const confirmed = must(await admin.rpc("confirm_workshop_booking", { p_booking_id: purchase.booking_id }), "réservation");
    if (confirmed !== true) {
      // Payé après expiration de la place, et l'atelier est complet : aucune
      // surréservation. L'équipe rembourse (visible dans le back-office).
      console.warn("webhook atelier", `place perdue après paiement, à rembourser : achat ${purchase.id}`);
    }
  }
}

/** Paiement abandonné : l'achat est annulé, la place d'atelier libérée. */
async function expired(admin: SupabaseClient, session: CheckoutSession) {
  const purchaseId = session.metadata?.purchase_id;
  if (!purchaseId) return;
  const purchase = must(
    await admin.from("purchases").update({ status: "annulee" }).eq("id", purchaseId).eq("status", "en_attente").select("booking_id").maybeSingle(),
    "abandon",
  ) as { booking_id: string | null } | null;
  if (purchase?.booking_id) {
    must(
      await admin
        .from("workshop_bookings")
        .update({ status: "annulee", hold_expires_at: null })
        .eq("id", purchase.booking_id)
        .eq("status", "en_attente"),
      "libération",
    );
  }
}

/** Remboursement : total → achat « remboursé », accès refermé, place libérée. Partiel → montant noté seulement. */
async function refunded(admin: SupabaseClient, charge: Charge) {
  if (!charge.payment_intent) return;
  const purchase = must(
    await admin
      .from("purchases")
      .select("id, user_id, kind, formation_id, pack_id, booking_id")
      .eq("stripe_payment_intent_id", charge.payment_intent)
      .maybeSingle(),
    "remboursement",
  ) as Purchase | null;
  if (!purchase) {
    console.warn("webhook remboursement", `aucun achat pour ${charge.payment_intent}`);
    return;
  }
  const full = charge.refunded || charge.amount_refunded >= charge.amount;
  must(
    await admin
      .from("purchases")
      .update({
        amount_refunded_cents: charge.amount_refunded,
        ...(full ? { status: "remboursee", refunded_at: new Date().toISOString() } : {}),
      })
      .eq("id", purchase.id),
    "remboursement",
  );
  if (!full) return;

  // Ferme les accès ouverts par CET achat, et seulement eux.
  must(await admin.from("enrollments").delete().eq("purchase_id", purchase.id), "fermeture");
  // Achats d'avant le lien achat ↔ accès : accès « achat » de la formation achetée.
  if (purchase.kind === "formation" && purchase.formation_id) {
    must(
      await admin
        .from("enrollments")
        .delete()
        .eq("user_id", purchase.user_id)
        .eq("formation_id", purchase.formation_id)
        .eq("source", "achat")
        .is("purchase_id", null),
      "fermeture",
    );
  }
  if (purchase.kind === "atelier" && purchase.booking_id) {
    must(await admin.from("workshop_bookings").update({ status: "annulee", hold_expires_at: null }).eq("id", purchase.booking_id), "annulation");
  }
}

/** L'achat visé par ce message porte-t-il sur une formation « essai-… » ? */
async function isTestPurchase(admin: SupabaseClient, object: Partial<CheckoutSession & Charge>) {
  const purchaseId = object.metadata?.purchase_id;
  const query = admin.from("purchases").select("kind, formations(slug)");
  const found = purchaseId
    ? await query.eq("id", purchaseId).maybeSingle()
    : object.payment_intent
      ? await query.eq("stripe_payment_intent_id", object.payment_intent).maybeSingle()
      : null;
  if (!found) return false;
  const purchase = must(found, "achat d'essai") as unknown as { kind: string; formations: { slug: string } | null } | null;
  return purchase?.kind === "formation" && !!purchase.formations && isTestSlug(purchase.formations.slug);
}

export async function POST(request: Request) {
  const secret = stripeWebhookSecret();
  const admin = createAdminClient();
  if (!secret || !admin) return NextResponse.json({ error: "non configuré" }, { status: 503 });

  const payload = await request.text();
  const signature = request.headers.get("stripe-signature");
  const testSecret = stripeTestWebhookSecret();
  const live = verifyStripeSignature(payload, signature, secret);
  if (!live && !(testSecret && verifyStripeSignature(payload, signature, testSecret))) {
    return NextResponse.json({ error: "signature invalide" }, { status: 400 });
  }

  const event = JSON.parse(payload) as { id: string; type: string; data: { object: unknown } };

  // Déjà traité ? (Stripe rejoue un événement tant qu'il n'a pas reçu 2xx.)
  const { data: seen } = await admin.from("stripe_events").select("id").eq("id", event.id).maybeSingle();
  if (seen) return NextResponse.json({ received: true });

  try {
    // Message de l'environnement de test : il ne peut toucher QUE l'achat
    // d'une formation d'essai, jamais ouvrir une vraie formation.
    if (!live && !(await isTestPurchase(admin, event.data.object as Partial<CheckoutSession & Charge>))) {
      return NextResponse.json({ received: true });
    }
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      await paid(admin, event.data.object as CheckoutSession);
    } else if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
      await expired(admin, event.data.object as CheckoutSession);
    } else if (event.type === "charge.refunded") {
      await refunded(admin, event.data.object as Charge);
    }
  } catch (e) {
    if (e instanceof DbError) return NextResponse.json({ error: "base" }, { status: 500 });
    throw e;
  }

  await admin.from("stripe_events").insert({ id: event.id, type: live ? event.type : `test:${event.type}` });
  return NextResponse.json({ received: true });
}

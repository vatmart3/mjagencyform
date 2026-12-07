import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { stripeWebhookSecret, verifyStripeSignature } from "@/lib/stripe";

/* Webhook Stripe : seule porte par laquelle un paiement ouvre l'accès à
   une formation. Signature vérifiée, événements rejoués ignorés
   (table stripe_events), écritures avec la clé serveur. */

export const runtime = "nodejs";

type CheckoutSession = {
  id: string;
  payment_status: string;
  payment_intent: string | null;
  amount_total: number | null;
  metadata: Record<string, string> | null;
};

export async function POST(request: Request) {
  const secret = stripeWebhookSecret();
  const admin = createAdminClient();
  if (!secret || !admin) return NextResponse.json({ error: "non configuré" }, { status: 503 });

  const payload = await request.text();
  if (!verifyStripeSignature(payload, request.headers.get("stripe-signature"), secret)) {
    return NextResponse.json({ error: "signature invalide" }, { status: 400 });
  }

  const event = JSON.parse(payload) as { id: string; type: string; data: { object: CheckoutSession } };

  // Déjà traité ? (Stripe rejoue un événement tant qu'il n'a pas reçu 2xx.)
  const { data: seen } = await admin.from("stripe_events").select("id").eq("id", event.id).maybeSingle();
  if (seen) return NextResponse.json({ received: true });

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object;
    const purchaseId = session.metadata?.purchase_id;
    if (session.payment_status === "paid" && purchaseId) {
      const { data: purchase, error } = await admin
        .from("purchases")
        .update({
          status: "payee",
          paid_at: new Date().toISOString(),
          stripe_checkout_session_id: session.id,
          stripe_payment_intent_id: session.payment_intent,
        })
        .eq("id", purchaseId)
        .select("user_id, formation_id")
        .maybeSingle();
      if (error) {
        console.error("webhook achat", error.message);
        return NextResponse.json({ error: "base" }, { status: 500 });
      }
      if (purchase?.formation_id) {
        const { error: e2 } = await admin
          .from("enrollments")
          .upsert(
            { user_id: purchase.user_id, formation_id: purchase.formation_id, source: "achat", note: `Stripe ${session.id}` },
            { onConflict: "user_id,formation_id", ignoreDuplicates: true },
          );
        if (e2) {
          console.error("webhook inscription", e2.message);
          return NextResponse.json({ error: "base" }, { status: 500 });
        }
      }
    }
  } else if (event.type === "checkout.session.expired") {
    const purchaseId = event.data.object.metadata?.purchase_id;
    if (purchaseId) await admin.from("purchases").update({ status: "annulee" }).eq("id", purchaseId).eq("status", "en_attente");
  }

  await admin.from("stripe_events").insert({ id: event.id, type: event.type });
  return NextResponse.json({ received: true });
}

import type { Metadata } from "next";
import Link from "next/link";
import { TZ } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { CheckLink } from "./CheckLink";
import { FillCatalogue } from "./FillCatalogue";

/** Le premier envoi du catalogue fait une centaine d'appels à Stripe. */
export const maxDuration = 60;

export const metadata: Metadata = { title: "Stripe · Back-office" };

const LABELS: Record<string, string> = {
  "checkout.session.completed": "Paiement réussi",
  "checkout.session.async_payment_succeeded": "Paiement différé réussi",
  "checkout.session.async_payment_failed": "Paiement différé échoué",
  "checkout.session.expired": "Page de paiement refermée",
  "charge.refunded": "Remboursement",
};

export default async function AdminStripePage() {
  const supabase = await createClient();
  const { data } = await supabase.from("stripe_events").select("id, type, received_at").order("received_at", { ascending: false }).limit(10);
  const events = data ?? [];

  return (
    <div className="pt-6 sm:pt-10">
      <Link href="/admin" className="text-[0.8125rem] font-medium text-blue hover:underline">
        Back-office
      </Link>
      <h1 className="mt-2 text-[2rem] leading-[1.1] font-semibold">Stripe</h1>
      <h2 className="mt-8 text-[1.125rem] font-semibold">Catalogue</h2>
      <p className="mt-1 mb-4 max-w-xl text-[0.9375rem] text-muted">
        Envoie toutes les formations publiées et les packs dans Stripe, avec leurs prix en ligne et à Sète. À relancer après un
        changement de prix : rien n’est créé en double.
      </p>
      <FillCatalogue />
      <h2 className="mt-10 text-[1.125rem] font-semibold">Liaison</h2>
      <p className="mt-1 mb-4 max-w-xl text-[0.9375rem] text-muted">
        Ouvre une page de paiement dans votre compte Stripe et la referme aussitôt. Personne ne paie rien.
      </p>
      <CheckLink />
      <h2 className="mt-10 text-[1.125rem] font-semibold">Derniers messages reçus de Stripe</h2>
      {events.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-white px-5 py-4 text-[0.9375rem] text-muted shadow-[var(--shadow-soft)]">Aucun pour l’instant.</p>
      ) : (
        <ul className="mt-3 grid gap-2">
          {events.map((e) => {
            return (
              <li key={e.id} className="flex flex-wrap justify-between gap-x-4 rounded-2xl bg-white px-5 py-3.5 text-[0.9375rem] shadow-[var(--shadow-soft)]">
                <span className="font-medium">
                  {LABELS[e.type] ?? e.type}
                </span>
                <span className="text-muted">
                  {new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "medium", timeZone: TZ }).format(new Date(e.received_at))}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

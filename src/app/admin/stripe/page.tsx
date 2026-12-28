import type { Metadata } from "next";
import Link from "next/link";
import { TZ } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { CheckLink } from "./CheckLink";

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
      <p className="mt-2 mb-6 max-w-xl text-[0.9375rem] text-muted">
        Ouvre une page de paiement dans votre compte Stripe et la referme aussitôt. Personne ne paie rien.
      </p>
      <CheckLink />
      <h2 className="mt-10 text-[1.125rem] font-semibold">Derniers messages reçus de Stripe</h2>
      {events.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-white px-5 py-4 text-[0.9375rem] text-muted shadow-[var(--shadow-soft)]">Aucun pour l’instant.</p>
      ) : (
        <ul className="mt-3 grid gap-2">
          {events.map((e) => {
            const test = e.type.startsWith("test:");
            const type = test ? e.type.slice(5) : e.type;
            return (
              <li key={e.id} className="flex flex-wrap justify-between gap-x-4 rounded-2xl bg-white px-5 py-3.5 text-[0.9375rem] shadow-[var(--shadow-soft)]">
                <span className="font-medium">
                  {LABELS[type] ?? type}
                  {test && <span className="font-normal text-muted"> (essai)</span>}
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

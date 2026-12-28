import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Back-office" };

const ADMIN_LINKS = [
  { href: "/admin/formations", label: "Formations", text: "Contenus, prix, mise en avant, accès." },
  { href: "/admin/ateliers", label: "Ateliers à Sète", text: "Créer une date, voir les inscrits, annuler." },
  { href: "/admin/avis", label: "Avis", text: "Lire et publier les avis des stagiaires." },
  { href: "/admin/alertes", label: "Prévenez-moi", text: "Les emails à prévenir, formation par formation." },
  { href: "/admin/parrainage", label: "Parrainage", text: "Qui invite, qui achète, mettre en pause." },
  { href: "/admin/stripe", label: "Stripe", text: "Vérifier la liaison, sans payer." },
];

export default async function AdminPage() {
  const supabase = await createClient();
  const [{ count: members }, { count: formations }, { data: workshops }] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("formations").select("id", { count: "exact", head: true }),
    supabase
      .from("workshops")
      .select("id, title, starts_at, capacity")
      .gte("starts_at", new Date().toISOString())
      .order("starts_at")
      .limit(3),
  ]);

  return (
    <div className="pt-6 sm:pt-12">
      <p className="text-[0.8125rem] font-medium text-blue">Back-office</p>
      <h1 className="mt-2 text-[2.25rem] leading-[1.08] font-semibold sm:text-[3rem]">Back-office</h1>
      <p className="mt-4 max-w-xl text-[1rem] leading-relaxed text-muted">
        Visible des seuls comptes admin.
      </p>
      <nav aria-label="Rubriques" className="mt-6 grid gap-2 sm:grid-cols-2">
        {ADMIN_LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="grid gap-0.5 rounded-2xl bg-white px-5 py-4 shadow-[var(--shadow-soft)] transition hover:shadow-[0_0_0_2px_var(--color-blue)]"
          >
            <b className="font-semibold">{l.label}</b>
            <span className="text-[0.875rem] text-muted">{l.text}</span>
          </Link>
        ))}
      </nav>
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        <Stat label="Membres inscrits" value={members ?? 0} />
        <Stat label="Formations" value={formations ?? 0} />
        <Stat label="Ateliers à venir" value={workshops?.length ?? 0} />
      </div>
      {workshops && workshops.length > 0 && (
        <ul className="mt-6 space-y-2">
          {workshops.map((w) => (
            <li key={w.id} className="rounded-2xl bg-white px-5 py-4 text-[0.9375rem] shadow-[var(--shadow-soft)]">
              <span className="font-medium">{w.title}</span>{" "}
              <span className="text-muted">
                —{" "}
                {new Intl.DateTimeFormat("fr-FR", {
                  dateStyle: "full",
                  timeStyle: "short",
                  timeZone: "Europe/Paris",
                }).format(new Date(w.starts_at))}{" "}
                · {w.capacity} places
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[var(--radius-card)] bg-white p-6 shadow-[var(--shadow-soft)]">
      <p className="text-[0.8125rem] text-muted">{label}</p>
      <p className="mt-2 font-display text-[2.25rem] font-semibold tracking-tight">{value}</p>
    </div>
  );
}

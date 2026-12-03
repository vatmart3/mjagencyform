import type { Metadata } from "next";
import { Notice } from "@/components/ui/Notice";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Mon parcours" };

export default async function AccueilPage({ searchParams }: PageProps<"/">) {
  const profile = await requireProfile();
  const { bienvenue } = await searchParams;

  return (
    <div className="pt-6 sm:pt-12">
      {bienvenue === "inscription" && (
        <Notice tone="success" className="mb-8">
          Votre adresse est confirmée : bienvenue dans votre espace MJ FORM !
        </Notice>
      )}
      {bienvenue === "mot-de-passe" && (
        <Notice tone="success" className="mb-8">
          Votre nouveau mot de passe est enregistré.
        </Notice>
      )}

      <p className="text-[0.8125rem] font-medium text-blue">Mon parcours</p>
      <h1 className="mt-2 text-[2.25rem] leading-[1.08] font-semibold sm:text-[3rem]">
        Bonjour {profile.first_name || "et bienvenue"}.
      </h1>
      <p className="mt-4 max-w-xl text-[1rem] leading-relaxed text-muted">
        Vous êtes bien connecté. Votre accueil — reprise de formation, prochain atelier, niveau de maîtrise —
        s&apos;installe ici à l&apos;étape suivante.
      </p>

      <section className="mt-10 grid gap-4 sm:grid-cols-2">
        <div className="rounded-[var(--radius-card)] bg-white p-6 shadow-[var(--shadow-soft)]">
          <h2 className="text-[0.8125rem] font-medium text-muted">Mon compte</h2>
          <dl className="mt-4 space-y-3 text-[0.9375rem]">
            <Row label="Nom" value={`${profile.first_name} ${profile.last_name}`.trim() || "—"} />
            <Row label="Email" value={profile.email} />
            <Row label="Entreprise" value={profile.company || "—"} />
            <Row
              label="Rôle"
              value={
                <span
                  className={`rounded-full px-2.5 py-1 text-[0.75rem] font-semibold ${
                    profile.role === "admin" ? "bg-ink text-white" : "bg-blue-soft text-blue-deep"
                  }`}
                >
                  {profile.role === "admin" ? "Admin" : "Stagiaire"}
                </span>
              }
            />
          </dl>
        </div>
        <div className="rounded-[var(--radius-card)] bg-white p-6 shadow-[var(--shadow-soft)]">
          <h2 className="text-[0.8125rem] font-medium text-muted">Mon code de parrainage</h2>
          <p className="mt-4 font-display text-[1.75rem] font-semibold tracking-tight">{profile.referral_code}</p>
          <p className="mt-2 text-[0.875rem] text-muted">
            Le suivi des filleuls et des récompenses arrive à l&apos;étape 5.
          </p>
        </div>
      </section>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="truncate text-right text-ink">{value}</dd>
    </div>
  );
}

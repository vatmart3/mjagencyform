import type { Metadata } from "next";
import Link from "next/link";
import { AvatarPicker } from "@/components/espace/AvatarPicker";
import { ProfileForm } from "@/components/espace/ProfileForm";
import { BTN_SECONDARY, CARD } from "@/components/espace/profil-ui";
import { requireProfile } from "@/lib/auth";
import { getMyIntro } from "@/lib/members";
import { ArrivalChoice } from "@/components/espace/ArrivalChoice";
import { ReferrerForm } from "@/components/espace/ReferrerForm";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mon profil" };

/** Le code de parrainage se saisit dans les 30 jours qui suivent l'inscription (règle de la base). */
function joinedWithin30Days(createdAt: string | undefined) {
  return new Date(createdAt ?? 0).getTime() > Date.now() - 30 * 86_400_000;
}

export default async function ProfilPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const [intro, { data: extra }, { count: arrivals }] = await Promise.all([
    getMyIntro(profile.id),
    supabase.from("profiles").select("referred_by, created_at").eq("id", profile.id).maybeSingle(),
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("author_id", profile.id).eq("category", "bienvenue"),
  ]);
  const canAddReferrer = !extra?.referred_by && joinedWithin30Days(extra?.created_at);
  const canAnnounce = profile.role === "stagiaire" && !arrivals;
  const me = {
    id: profile.id,
    first_name: profile.first_name || "Membre",
    last_initial: profile.last_name ? `${profile.last_name.charAt(0)}.` : "",
    role: profile.role,
    level_rank: 0,
    avatar_path: profile.avatar_path,
  };
  const fullName = [profile.first_name, profile.last_name].filter(Boolean).join(" ") || "Membre";

  return (
    <div className="mx-auto grid max-w-[800px] gap-6">
      <header>
        <h1 className="font-display text-[28px] leading-tight font-semibold tracking-[-0.01em] sm:text-[32px]">Mon profil</h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
          Les membres voient votre photo, votre prénom, votre métier et votre présentation. Jamais votre email ni votre
          entreprise.
        </p>
      </header>

      <section aria-label="Photo de profil" className={CARD}>
        <AvatarPicker me={me} fullName={fullName} headline={intro.headline ?? ""} />
      </section>

      <ProfileForm
        email={profile.email}
        initial={{
          first_name: profile.first_name ?? "",
          last_name: profile.last_name ?? "",
          company: profile.company ?? "",
          headline: intro.headline ?? "",
          bio: intro.bio ?? "",
        }}
      />

      {(canAddReferrer || canAnnounce) && (
        <section aria-labelledby="bienvenue" className={CARD}>
          <div className="grid gap-5 px-5 py-5 sm:px-6">
            <h2 id="bienvenue" className="text-[15px] font-semibold text-ink">
              Bien démarrer
            </h2>
            {canAnnounce && <ArrivalChoice firstName={profile.first_name || "Vous"} />}
            {canAddReferrer && (
              <div className="grid gap-2">
                <p className="text-[14px] text-ink-soft">
                  <b className="font-semibold text-ink">Quelqu’un vous a recommandé MJ FORM ?</b> Saisissez son code de
                  parrainage : c’est avantageux pour vous deux.
                </p>
                <ReferrerForm />
              </div>
            )}
          </div>
        </section>
      )}

      <section aria-labelledby="securite" className={CARD}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-5 sm:px-6">
          <div className="mr-auto min-w-0">
            <h2 id="securite" className="text-[15px] font-semibold text-ink">
              Mot de passe
            </h2>
            <p className="mt-1 text-[13px] text-muted">Le mot de passe qui protège l’accès à votre espace.</p>
          </div>
          <Link href="/nouveau-mot-de-passe" className={BTN_SECONDARY}>
            Modifier
          </Link>
        </div>
      </section>
    </div>
  );
}

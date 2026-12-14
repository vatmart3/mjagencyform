import type { Metadata } from "next";
import Link from "next/link";
import { AvatarPicker } from "@/components/espace/AvatarPicker";
import { Icon } from "@/components/espace/Icon";
import { IdentityForm } from "@/components/espace/IdentityForm";
import { IntroForm } from "@/components/espace/IntroForm";
import { BOX } from "@/components/espace/styles";
import { requireProfile } from "@/lib/auth";
import { getMyIntro } from "@/lib/members";

export const metadata: Metadata = { title: "Mon profil" };

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className={`${BOX} p-5 sm:p-6`}>
      <h2 className="text-[17px] font-semibold">{title}</h2>
      {hint && <p className="mt-1 text-[13px] leading-relaxed text-faint">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default async function ProfilPage() {
  const profile = await requireProfile();
  const intro = await getMyIntro(profile.id);
  const me = {
    id: profile.id,
    first_name: profile.first_name || "Membre",
    last_initial: profile.last_name ? `${profile.last_name.charAt(0)}.` : "",
    role: profile.role,
    level_rank: 0,
    avatar_path: profile.avatar_path,
  };

  return (
    <div className="mx-auto grid max-w-[720px] gap-5">
      <header className="mb-1">
        <h1 className="font-display text-[28px] leading-tight font-semibold tracking-[-0.01em] sm:text-[34px]">Mon profil</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          Les autres membres voient votre photo, votre prénom, l’initiale de votre nom, votre métier et votre
          présentation. Jamais votre email ni votre entreprise.
        </p>
      </header>

      <Section title="Photo de profil">
        <AvatarPicker me={me} />
      </Section>

      <Section title="Vos informations">
        <IdentityForm
          firstName={profile.first_name}
          lastName={profile.last_name}
          company={profile.company ?? ""}
          email={profile.email}
        />
      </Section>

      <Section title="Votre présentation" hint="Visible dans l’onglet Membres.">
        <IntroForm headline={intro.headline ?? ""} bio={intro.bio ?? ""} />
      </Section>

      <Section title="Mot de passe">
        <Link
          href="/nouveau-mot-de-passe"
          className="inline-flex h-11 items-center gap-1.5 rounded-full bg-mist px-5 text-[14px] font-semibold text-ink transition hover:bg-[#ebebef]"
        >
          Changer mon mot de passe
          <Icon name="right" size={16} />
        </Link>
      </Section>
    </div>
  );
}

import Link from "next/link";
import { SpaceHeader } from "@/components/espace/SpaceHeader";
import { LEGAL_LINKS } from "@/lib/legal";
import { getCurrentProfile } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Le cadre de l'espace membre : en-tête avec les cinq sections
 * (Communauté, Salle de classe, Calendrier, Membres, À propos) et, sur
 * téléphone, un dock en bas d'écran.
 *
 * Un visiteur (non connecté) n'arrive ici que sur les pages vitrine
 * ouvertes par le proxy (formations, dates, à propos) : il voit un
 * en-tête réduit avec « Se connecter ». Chaque page privée appelle
 * elle-même requireProfile.
 */
export default async function EspaceLayout({ children }: LayoutProps<"/">) {
  const profile = await getCurrentProfile();
  if (!profile) return <Frame me={null}>{children}</Frame>;
  const supabase = await createClient();

  // Présence (« en ligne ») : la fonction n'écrit qu'une fois par minute.
  const [, { data: mastery }] = await Promise.all([
    supabase.rpc("mark_seen"),
    supabase.rpc("my_mastery").maybeSingle<{ points: number; rank: number }>(),
  ]);

  const me = {
    id: profile.id,
    first_name: profile.first_name || "Membre",
    last_initial: profile.last_name ? `${profile.last_name.charAt(0)}.` : "",
    role: profile.role,
    level_rank: mastery?.rank ?? 1,
    avatar_path: profile.avatar_path,
    email: profile.email,
    referralCode: profile.referral_code,
    inviteUrl: `${siteUrl()}/inscription?parrain=${encodeURIComponent(profile.referral_code)}`,
  };

  return <Frame me={me}>{children}</Frame>;
}

function Frame({ me, children }: { me: React.ComponentProps<typeof SpaceHeader>["me"]; children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-[#f7f7f9]">
      <SpaceHeader me={me} />
      <main className="mx-auto max-w-[1180px] px-[max(4vw,16px)] pt-7 pb-10">{children}</main>
      <footer className="mx-auto max-w-[1180px] px-[max(4vw,16px)] pb-[110px] md:pb-10">
        <nav aria-label="Informations légales" className="-mx-3 flex flex-wrap items-center text-[13px]">
          {LEGAL_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center rounded-full px-3 text-muted hover:bg-white hover:text-ink">
              {l.label}
            </Link>
          ))}
          <span className="px-3 text-faint">© {new Date().getFullYear()} MJ FORM · MJ Agency</span>
        </nav>
      </footer>
    </div>
  );
}

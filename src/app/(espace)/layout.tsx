import { SpaceHeader } from "@/components/espace/SpaceHeader";
import { requireProfile } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Le cadre de l'espace membre : en-tête avec les cinq sections
 * (Communauté, Salle de classe, Calendrier, Membres, À propos) et, sur
 * téléphone, un dock en bas d'écran.
 */
export default async function EspaceLayout({ children }: LayoutProps<"/">) {
  const profile = await requireProfile();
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

  return (
    <div className="min-h-svh bg-[#f7f7f9]">
      <SpaceHeader me={me} />
      <main className="mx-auto max-w-[1180px] px-[max(4vw,16px)] pt-7 pb-[110px] md:pb-16">{children}</main>
    </div>
  );
}

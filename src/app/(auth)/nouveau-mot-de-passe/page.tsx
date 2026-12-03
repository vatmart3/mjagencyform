import type { Metadata } from "next";
import { requireProfile } from "@/lib/auth";
import { NewPasswordForm } from "./NewPasswordForm";

export const metadata: Metadata = { title: "Nouveau mot de passe" };

/**
 * On arrive ici depuis le lien « mot de passe oublié » : /auth/confirm a
 * déjà ouvert une session de récupération. Sert aussi à changer son mot
 * de passe depuis le profil.
 */
export default async function NouveauMotDePassePage() {
  const profile = await requireProfile();
  return (
    <>
      <div data-intro>
        <h1 className="text-[2rem] leading-[1.1] font-semibold text-ink">Nouveau mot de passe</h1>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">
          Pour le compte <strong className="text-ink">{profile.email}</strong>.
        </p>
      </div>
      <NewPasswordForm />
    </>
  );
}

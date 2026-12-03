import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "stagiaire" | "admin";

export type Profile = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  company: string | null;
  avatar_path: string | null;
  role: Role;
  referral_code: string;
  created_at: string;
};

/**
 * Le profil de la personne connectée, ou null. Mis en cache le temps
 * d'UNE requête (React cache) : le layout et la page peuvent l'appeler
 * tous les deux sans doubler l'aller-retour vers la base.
 */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, email, first_name, last_name, company, avatar_path, role, referral_code, created_at")
    .eq("id", userId)
    .maybeSingle();

  return (data as Profile | null) ?? null;
});

/** À appeler en tête de toute page ou action privée. */
export async function requireProfile(): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/connexion");
  return profile;
}

/** Réservé à Jérémy et Matheis. Un stagiaire est renvoyé à l'accueil. */
export async function requireAdmin(): Promise<Profile> {
  const profile = await requireProfile();
  if (profile.role !== "admin") redirect("/");
  return profile;
}

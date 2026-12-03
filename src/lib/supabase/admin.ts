import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseSecretKey, supabaseUrl } from "@/lib/env";

/**
 * Client « service » : il CONTOURNE la RLS. Réservé aux opérations que
 * l'utilisateur ne doit pas pouvoir faire lui-même (webhook Stripe,
 * contrôles avant inscription, génération d'attestations).
 *
 * Renvoie null si la clé secrète n'est pas configurée, pour que les
 * fonctions qui s'en servent en option puissent s'en passer.
 */
export function createAdminClient() {
  const key = supabaseSecretKey();
  if (!key) return null;
  return createClient(supabaseUrl(), key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

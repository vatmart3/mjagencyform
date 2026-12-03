import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabasePublishableKey, supabaseUrl } from "@/lib/env";

/**
 * Client Supabase côté serveur, AU NOM de l'utilisateur connecté : toutes
 * ses requêtes passent par la RLS. C'est le client à utiliser par défaut.
 *
 * Un nouveau client par requête — jamais de singleton : la session vit
 * dans les cookies de LA requête en cours.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Appelé depuis un composant serveur, où les cookies sont en
          // lecture seule. Sans conséquence : le proxy rafraîchit déjà la
          // session à chaque requête.
        }
      },
    },
  });
}

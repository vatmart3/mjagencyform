/**
 * Variables d'environnement, lues à un seul endroit.
 *
 * Supabase a renommé ses clés en 2025 : « publishable » (sb_publishable_…)
 * remplace « anon », « secret » (sb_secret_…) remplace « service_role ».
 * Les deux noms sont acceptés, pour qu'un projet ancien ou récent marche.
 */

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Variable d'environnement manquante : ${name}. Voir .env.example.`,
    );
  }
  return value;
}

export const supabaseUrl = () =>
  required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);

export const supabasePublishableKey = () =>
  required(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

/** Clé serveur. Ne JAMAIS l'importer depuis un composant client. */
export const supabaseSecretKey = () =>
  process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

/** URL publique de la plateforme, sans barre finale. */
export function siteUrl(fallbackOrigin?: string): string {
  const fromEnv =
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined);
  return (fromEnv ?? fallbackOrigin ?? "http://localhost:3000").replace(/\/$/, "");
}

/** Site vitrine MJ FORM (lien « retour au site »). */
export const vitrineUrl =
  process.env.NEXT_PUBLIC_VITRINE_URL ?? "https://mjform-zeta.vercel.app";

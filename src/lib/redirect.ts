/**
 * Nettoie l'adresse de retour après connexion (`?suite=`).
 *
 * Elle vient de l'URL, donc de n'importe qui : sans contrôle, un lien
 * piégé « /connexion?suite=https://site-pirate.fr » renverrait le
 * stagiaire, fraîchement connecté, vers un faux site. On n'accepte qu'un
 * chemin interne.
 */
export function safeNext(raw: string | null | undefined, fallback = "/"): string {
  if (!raw) return fallback;
  let value = raw.trim();
  try {
    value = decodeURIComponent(value);
  } catch {
    return fallback;
  }
  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  // On ne renvoie jamais vers les pages d'authentification elles-mêmes.
  if (/^\/(connexion|inscription|mot-de-passe-oublie|auth\/)/.test(value)) return fallback;
  return value;
}

/** Cookie qui garde la page demandée le temps d'un aller-retour par email. */
export const NEXT_COOKIE = "mj_suite";
/** Cookie qui garde le code de parrainage d'un lien d'invitation. */
export const REFERRAL_COOKIE = "mj_parrain";

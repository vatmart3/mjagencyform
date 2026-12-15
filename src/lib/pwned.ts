import "server-only";
import { createHash } from "node:crypto";

/* =====================================================================
   Mot de passe déjà paru dans une fuite de données ?
   ---------------------------------------------------------------------
   Même principe que la « protection des mots de passe divulgués » de
   Supabase, faite ici par le site : on interroge le service public Have
   I Been Pwned par « k-anonymat ». Seuls les 5 premiers caractères de
   l'empreinte SHA-1 du mot de passe partent sur le réseau ; jamais le
   mot de passe, jamais son empreinte complète. Le service renvoie
   quelques centaines d'empreintes qui commencent pareil (plus du bruit
   ajouté), et la comparaison se fait ici.

   Si le service ne répond pas (panne, lenteur), on laisse passer :
   une inscription ne doit pas échouer à cause d'un service extérieur.
   ===================================================================== */

const API = "https://api.pwnedpasswords.com/range/";
const TIMEOUT_MS = 2500;

/** Le résultat : `true` = trouvé dans une fuite, `null` = service injoignable. */
export async function isPwnedPassword(password: string): Promise<boolean | null> {
  const hash = createHash("sha1").update(password, "utf8").digest("hex").toUpperCase();
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);
  try {
    const res = await fetch(API + prefix, {
      headers: { "Add-Padding": "true", "User-Agent": "espace-formation-password-check" },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    return matches(await res.text(), suffix);
  } catch {
    return null;
  }
}

/** Une ligne par empreinte : « SUFFIXE:NOMBRE ». Le bruit ajouté a un nombre de 0. */
export function matches(body: string, suffix: string): boolean {
  for (const line of body.split("\n")) {
    const [s, n] = line.trim().split(":");
    if (s === suffix && Number(n) > 0) return true;
  }
  return false;
}

export const PWNED_MESSAGE =
  "Ce mot de passe figure dans une fuite de données connue : il est facile à deviner. Choisissez-en un autre.";

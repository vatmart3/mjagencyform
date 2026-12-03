import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { NEXT_COOKIE, safeNext } from "@/lib/redirect";

/**
 * Point d'arrivée de TOUS les liens envoyés par email : confirmation
 * d'inscription, lien magique, mot de passe oublié, changement d'email.
 *
 * Deux formats sont acceptés :
 *  - ?token_hash=…&type=…  (modèles d'email de supabase/templates — il
 *    marche même si le lien est ouvert sur un autre appareil) ;
 *  - ?code=…               (modèles par défaut de Supabase, flux PKCE —
 *    il ne marche que dans le navigateur qui a fait la demande).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  const remembered = request.cookies.get(NEXT_COOKIE)?.value;
  let next = safeNext(searchParams.get("next") ?? remembered);
  if (type === "recovery") next = "/nouveau-mot-de-passe";

  const supabase = await createClient();
  let ok = false;

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  const target = request.nextUrl.clone();
  target.search = "";
  if (ok) {
    const [path, query] = next.split("?");
    target.pathname = path;
    if (query) target.search = `?${query}`;
    if (type === "signup") target.searchParams.set("bienvenue", "inscription");
  } else {
    target.pathname = "/connexion";
    target.searchParams.set("erreur", "lien");
  }

  const response = NextResponse.redirect(target);
  response.cookies.delete(NEXT_COOKIE);
  return response;
}

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabasePublishableKey, supabaseUrl } from "@/lib/env";
import { REFERRAL_COOKIE } from "@/lib/redirect";

/** Pages accessibles sans être connecté. Tout le reste est privé. */
const PUBLIC_PATHS = [
  "/connexion",
  "/inscription",
  "/mot-de-passe-oublie",
  "/auth/confirm",
  // Pages légales : lisibles avant de créer un compte.
  "/mentions-legales",
  "/cgv",
  "/confidentialite",
];

/** Pages qu'un membre déjà connecté n'a plus de raison de voir. */
const GUEST_ONLY_PATHS = ["/connexion", "/inscription", "/mot-de-passe-oublie"];

const matches = (pathname: string, list: string[]) =>
  list.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/**
 * Exécuté avant CHAQUE requête (voir src/proxy.ts) :
 *  1. rafraîchit la session Supabase si son jeton a expiré ;
 *  2. renvoie vers /connexion toute personne non connectée, en gardant
 *     la page demandée pour y revenir après connexion ;
 *  3. mémorise le code d'un lien de parrainage.
 *
 * C'est une première barrière, pas la seule : chaque page et chaque
 * action serveur revérifie l'utilisateur, et la base applique la RLS.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers ?? {}).forEach(([key, value]) =>
          response.headers.set(key, value),
        );
      },
    },
  });

  // getClaims() vérifie la signature du jeton (et le rafraîchit au
  // besoin). Ne rien intercaler entre la création du client et cet appel.
  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data?.claims?.sub);

  const { pathname, search, searchParams } = request.nextUrl;

  // Toute redirection doit emporter les cookies de session éventuellement
  // rafraîchis ci-dessus, sinon l'utilisateur serait déconnecté.
  const redirectTo = (url: URL) => {
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    response.headers.forEach((value, key) => {
      if (key.toLowerCase() !== "set-cookie") redirect.headers.set(key, value);
    });
    return redirect;
  };

  if (!isSignedIn && !matches(pathname, PUBLIC_PATHS)) {
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    url.search = "";
    if (pathname !== "/") url.searchParams.set("suite", pathname + search);
    return redirectTo(url);
  }

  if (isSignedIn && matches(pathname, GUEST_ONLY_PATHS)) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return redirectTo(url);
  }

  // Lien de parrainage : /inscription?parrain=CODE. Le code est gardé 30
  // jours, au cas où la personne fait un détour avant de s'inscrire.
  const code = searchParams.get("parrain");
  if (pathname === "/inscription" && code && /^[A-Za-z0-9-]{3,20}$/.test(code)) {
    response.cookies.set(REFERRAL_COOKIE, code.toUpperCase(), {
      maxAge: 60 * 60 * 24 * 30,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });
  }

  return response;
}

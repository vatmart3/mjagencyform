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
 * La vitrine de l'espace, ouverte aux visiteurs : le catalogue, la page
 * de présentation de chaque formation (mais pas ses leçons), le mini-test,
 * le calendrier et la page « À propos ». Les pages ne lisent alors que des
 * colonnes publiques (voir lib/public-read) ; le compte n'est demandé
 * qu'au moment d'acheter, de réserver ou d'ouvrir une leçon.
 */
const SHOWCASE = [/^\/classe$/, /^\/classe\/[a-z0-9-]+$/, /^\/calendrier$/, /^\/a-propos$/, /^\/par-ou-commencer$/];
const isShowcase = (pathname: string) => SHOWCASE.some((r) => r.test(pathname));

/**
 * Exécuté avant CHAQUE requête (voir src/proxy.ts) :
 *  1. rafraîchit la session Supabase si son jeton a expiré ;
 *  2. renvoie vers /connexion toute personne non connectée qui demande
 *     une page privée, en gardant la page demandée pour y revenir ;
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

  // Un visiteur qui arrive sur l'accueil (la communauté, réservée aux
  // membres) découvre d'abord les formations.
  if (!isSignedIn && pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/classe";
    url.search = "";
    return redirectTo(url);
  }

  if (!isSignedIn && !matches(pathname, PUBLIC_PATHS) && !isShowcase(pathname)) {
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

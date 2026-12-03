import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Toutes les routes, sauf les fichiers statiques et les images : la
  // protection s'applique par défaut, une nouvelle page est privée dès
  // sa création. (Le webhook Stripe, qui n'a pas de session, sera ajouté
  // à cette liste d'exclusions à l'étape 4.)
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?)$).*)",
  ],
};

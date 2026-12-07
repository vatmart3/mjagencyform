import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Toutes les routes, sauf les fichiers statiques et les images : la
  // protection s'applique par défaut, une nouvelle page est privée dès
  // sa création. Seule exception : le webhook Stripe, appelé par Stripe
  // sans session (il vérifie lui-même la signature de chaque appel).
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|api/stripe/webhook|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?)$).*)",
  ],
};

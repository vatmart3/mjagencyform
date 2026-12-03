import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Déconnexion — en POST seulement, pour qu'un simple lien ou une image ne puisse pas la déclencher. */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const url = request.nextUrl.clone();
  url.pathname = "/connexion";
  url.search = "?au-revoir=1";
  return NextResponse.redirect(url, { status: 303 });
}

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

/* Photo de profil d'un membre. Le dossier « avatars » est privé : on
   renvoie vers un lien signé d'une heure, et seuls les membres connectés
   y ont droit (la vue member_cards et le stockage l'exigent tous deux). */

const TTL = 60 * 60;

export async function GET(_request: Request, ctx: RouteContext<"/avatar/[id]">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return new Response(null, { status: 404 });

  const supabase = await createClient();
  const { data: card } = await supabase.from("member_cards").select("avatar_path").eq("id", id).maybeSingle();
  const path = (card as { avatar_path: string | null } | null)?.avatar_path;
  if (!path) return new Response(null, { status: 404 });

  const { data } = await supabase.storage.from("avatars").createSignedUrl(path, TTL);
  if (!data?.signedUrl) return new Response(null, { status: 404 });

  return new Response(null, {
    status: 302,
    headers: { Location: data.signedUrl, "Cache-Control": `private, max-age=${TTL - 300}` },
  });
}

import { IMAGE_PATH } from "@/lib/community-shared";
import { createClient } from "@/lib/supabase/server";

/* Image jointe à un message de la communauté. Le dossier « communaute »
   est privé : seuls les membres connectés obtiennent un lien signé d'une
   heure (la règle de lecture du stockage l'exige). Le nom de fichier
   change à chaque envoi, l'adresse peut donc rester en cache. */

const TTL = 60 * 60;

export async function GET(request: Request) {
  const path = new URL(request.url).searchParams.get("p") ?? "";
  if (!IMAGE_PATH.test(path)) return new Response(null, { status: 404 });

  const supabase = await createClient();
  const { data } = await supabase.storage.from("communaute").createSignedUrl(path, TTL);
  if (!data?.signedUrl) return new Response(null, { status: 404 });

  return new Response(null, {
    status: 302,
    headers: { Location: data.signedUrl, "Cache-Control": `private, max-age=${TTL - 300}` },
  });
}

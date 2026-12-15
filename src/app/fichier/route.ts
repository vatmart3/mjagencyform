import { FILE_PATH } from "@/lib/community-shared";
import { createClient } from "@/lib/supabase/server";

/* PDF joint à un message de la communauté. Comme les images (/photo), le
   dossier « communaute » est privé : seuls les membres connectés obtiennent
   un lien signé d'une heure. Sans `n`, le PDF s'ouvre dans le navigateur ;
   avec `n`, il s'enregistre sous ce nom. */

const TTL = 60 * 60;

/** Un nom de fichier sûr : pas de chemin, pas de caractère de contrôle, finit par .pdf. */
function safeName(raw: string) {
  const base = raw
    .replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  if (!base) return "document.pdf";
  return /\.pdf$/i.test(base) ? base : `${base}.pdf`;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const path = params.get("p") ?? "";
  if (!FILE_PATH.test(path)) return new Response(null, { status: 404 });
  const name = params.get("n");

  const supabase = await createClient();
  const { data } = await supabase.storage
    .from("communaute")
    .createSignedUrl(path, TTL, name ? { download: safeName(name) } : undefined);
  if (!data?.signedUrl) return new Response(null, { status: 404 });

  return new Response(null, {
    status: 302,
    headers: { Location: data.signedUrl, "Cache-Control": "private, no-store" },
  });
}

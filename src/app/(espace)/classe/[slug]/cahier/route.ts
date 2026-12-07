import { NextResponse, type NextRequest } from "next/server";
import { SLUG } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

/* Téléchargement du cahier PDF : jamais de lien public. On vérifie l'accès
   à la formation, puis on redirige vers un lien signé valable 60 secondes. */

export async function GET(request: NextRequest, { params }: RouteContext<"/classe/[slug]/cahier">) {
  const { slug } = await params;
  const back = new URL(`/classe/${SLUG.test(slug) ? slug : ""}`, request.url);
  if (!SLUG.test(slug)) return NextResponse.redirect(back, 303);

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.redirect(new URL("/connexion", request.url), 303);

  const { data: f } = await supabase.from("formations").select("id, title, workbook_path").eq("slug", slug).maybeSingle();
  if (!f?.workbook_path) return NextResponse.redirect(back, 303);
  const { data: access } = await supabase.rpc("has_formation_access", { p_formation_id: f.id });
  if (access !== true) return NextResponse.redirect(back, 303);

  const filename = `${f.title.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-")}-Cahier-MJ-FORM.pdf`;
  const { data } = await supabase.storage.from("formations").createSignedUrl(f.workbook_path, 60, { download: filename });
  if (!data?.signedUrl) {
    back.searchParams.set("cahier", "indisponible");
    return NextResponse.redirect(back, 303);
  }
  const res = NextResponse.redirect(data.signedUrl, 303);
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}

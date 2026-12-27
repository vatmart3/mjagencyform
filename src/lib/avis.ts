import "server-only";
import { publicDb } from "@/lib/public-read";
import { createClient } from "@/lib/supabase/server";

/* Avis des stagiaires. Seuls les avis VALIDÉS par l'équipe et dont
   l'auteur a accepté la publication sortent d'ici. Aucun avis publié :
   liste vide, et le bloc « avis » ne s'affiche pas. */

export type PublicReview = {
  id: string;
  prenom: string;
  metier: string | null;
  ville: string | null;
  texte: string;
  formation_id: string;
};

/** Avis publiés (d'une formation, ou de toutes). Lisibles par un visiteur : colonnes publiques uniquement. */
export async function getPublishedReviews(formationId?: string, limit = 6): Promise<PublicReview[]> {
  const db = publicDb();
  if (!db) return [];
  let q = db
    .from("avis")
    .select("id, prenom, metier, ville, texte, formation_id")
    .eq("publie", true)
    .eq("accord_publication", true)
    .order("publie_le", { ascending: false })
    .limit(limit);
  if (formationId) q = q.eq("formation_id", formationId);
  const { data } = await q;
  return (data ?? []) as PublicReview[];
}

/** L'avis déjà laissé par le membre sur cette formation (RLS : le sien). */
export async function getMyReview(formationId: string, userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("avis")
    .select("id, publie, created_at")
    .eq("formation_id", formationId)
    .eq("user_id", userId)
    .maybeSingle();
  return data as { id: string; publie: boolean; created_at: string } | null;
}

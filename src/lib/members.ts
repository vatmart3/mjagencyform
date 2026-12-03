import "server-only";
import { cleanSearch, type Member } from "@/lib/community";
import { createClient } from "@/lib/supabase/server";

/* Annuaire : uniquement la vue member_cards (prénom, initiale, présentation
   écrite par le membre, niveau, formations suivies). Jamais d'email. */

export type MemberCard = Member & {
  bio: string | null;
  joined_at: string;
  formation_ids: string[];
  workshops_attended: number;
};

export type MemberFilter = "tous" | "ligne" | "equipe";
export const isMemberFilter = (v: unknown): v is MemberFilter => v === "tous" || v === "ligne" || v === "equipe";

const COLS =
  "id, first_name, last_initial, role, level_rank, avatar_path, headline, bio, joined_at, last_seen_at, formation_ids, workshops_attended";

export async function getMembers({ filter, q }: { filter: MemberFilter; q: string }) {
  const supabase = await createClient();
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60_000).toISOString();
  const search = cleanSearch(q);

  let query = supabase
    .from("member_cards")
    .select(COLS)
    .order("role", { ascending: false })
    .order("last_seen_at", { ascending: false, nullsFirst: false })
    .limit(200);
  if (filter === "ligne") query = query.gte("last_seen_at", fiveMinutesAgo);
  if (filter === "equipe") query = query.eq("role", "admin");
  if (search) query = query.or(`first_name.ilike.%${search}%,headline.ilike.%${search}%,bio.ilike.%${search}%`);

  const head = () => supabase.from("member_cards").select("id", { count: "exact", head: true });
  const [{ data }, tous, ligne, equipe, { data: formations }, { data: levels }] = await Promise.all([
    query,
    head(),
    head().gte("last_seen_at", fiveMinutesAgo),
    head().eq("role", "admin"),
    supabase.from("formations").select("id, title"),
    supabase.from("mastery_levels").select("rank, name"),
  ]);

  return {
    list: (data ?? []) as MemberCard[],
    counts: { tous: tous.count ?? 0, ligne: ligne.count ?? 0, equipe: equipe.count ?? 0 },
    formationTitles: new Map(((formations ?? []) as { id: string; title: string }[]).map((f) => [f.id, f.title])),
    levelNames: new Map(((levels ?? []) as { rank: number; name: string }[]).map((l) => [l.rank, l.name])),
    search,
  };
}

export async function getMyIntro(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("headline, bio").eq("id", userId).maybeSingle();
  return (data ?? { headline: null, bio: null }) as { headline: string | null; bio: string | null };
}

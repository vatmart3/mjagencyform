import "server-only";
import { createClient } from "@/lib/supabase/server";
import { FORMER_MEMBER, type Arrival, type Category, type Member, type Post, type Reply } from "@/lib/community-shared";

export * from "@/lib/community-shared";

/* =====================================================================
   La communauté : lecture des données, toujours AU NOM du membre
   connecté (RLS). Les autres membres ne sont lus qu'au travers de la vue
   member_cards : prénom, initiale du nom, niveau — jamais d'email.
   ===================================================================== */

const MEMBER_COLUMNS = "id, first_name, last_initial, role, level_rank, avatar_path, headline, bio, last_seen_at";

export const isOnline = (m: Member) =>
  Boolean(m.last_seen_at && Date.now() - new Date(m.last_seen_at).getTime() < 5 * 60_000);

export async function membersById(ids: string[]): Promise<Map<string, Member>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  const supabase = await createClient();
  const { data } = await supabase.from("member_cards").select(MEMBER_COLUMNS).in("id", unique);
  return new Map(((data ?? []) as Member[]).map((m) => [m.id, m]));
}

/**
 * Un mot recherché part dans un filtre PostgREST : on ne garde que des
 * caractères sans rôle dans sa syntaxe.
 */
export function cleanSearch(q: string | undefined): string {
  return (q ?? "").replace(/[^\p{L}\p{N}\s'’-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

export type FeedItem = Post & {
  author: Member;
  replyCount: number;
  repliers: Member[];
  lastReplyAt: string | null;
  answeredByTeam: boolean;
};

export async function getFeed({ category, q }: { category: Category | null; q: string }) {
  const supabase = await createClient();

  let query = supabase
    .from("posts")
    .select("id, author_id, category, title, body, images, files, is_pinned, member_no, created_at")
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(60);
  // Les arrivées ont leur propre carte (getArrivals) : même un jour de
  // forte affluence, elles ne repoussent pas les questions hors du fil.
  query = category ? query.eq("category", category) : query.neq("category", "bienvenue");
  if (q) query = query.or(`title.ilike.%${q}%,body.ilike.%${q}%`);

  const countOf = (c?: Category) => {
    let cq = supabase.from("posts").select("id", { count: "exact", head: true });
    cq = c ? cq.eq("category", c) : cq.neq("category", "bienvenue");
    return cq.then((r) => r.count ?? 0);
  };

  const [{ data: postsData }, total, questions, reussites, annonces, bienvenue] = await Promise.all([
    query,
    countOf(),
    countOf("questions"),
    countOf("reussites"),
    countOf("annonces"),
    countOf("bienvenue"),
  ]);
  const posts = (postsData ?? []) as Post[];

  const ids = posts.map((p) => p.id);
  const { data: repliesData } = ids.length
    ? await supabase
        .from("post_replies")
        .select("post_id, author_id, created_at")
        .in("post_id", ids)
        .order("created_at", { ascending: true })
    : { data: [] };
  const replies = (repliesData ?? []) as Pick<Reply, "post_id" | "author_id" | "created_at">[];

  const members = await membersById([...posts.map((p) => p.author_id), ...replies.map((r) => r.author_id)]);
  const member = (id: string) => members.get(id) ?? FORMER_MEMBER;

  const items: FeedItem[] = posts.map((p) => {
    const mine = replies.filter((r) => r.post_id === p.id);
    const repliers = [...new Set(mine.map((r) => r.author_id))].slice(0, 5).map(member);
    return {
      ...p,
      author: member(p.author_id),
      replyCount: mine.length,
      repliers,
      lastReplyAt: mine.at(-1)?.created_at ?? null,
      answeredByTeam: mine.some((r) => member(r.author_id).role === "admin"),
    };
  });

  return { items, counts: { tout: total, questions, reussites, annonces, bienvenue } };
}

/** Les arrivées, les plus récentes d'abord, avec leurs bonjours. */
export async function getArrivals({ me, limit, postId }: { me: string; limit: number; postId?: string }): Promise<Arrival[]> {
  const supabase = await createClient();
  let query = supabase
    .from("posts")
    .select("id, author_id, body, member_no, created_at")
    .eq("category", "bienvenue")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (postId) query = query.eq("id", postId);
  const { data } = await query;
  const posts = (data ?? []) as Pick<Post, "id" | "author_id" | "body" | "member_no" | "created_at">[];
  if (!posts.length) return [];

  const ids = posts.map((p) => p.id);
  const [{ data: repliesData }, { data: wavesData }] = await Promise.all([
    supabase.from("post_replies").select("post_id").in("post_id", ids),
    supabase
      .from("post_waves")
      .select("post_id, user_id")
      .in("post_id", ids)
      .order("created_at", { ascending: true }),
  ]);
  const replies = (repliesData ?? []) as { post_id: string }[];
  const waves = (wavesData ?? []) as { post_id: string; user_id: string }[];

  const facesOf = (id: string) => waves.filter((w) => w.post_id === id && w.user_id !== me).slice(0, 5);
  const members = await membersById(posts.flatMap((p) => [p.author_id, ...facesOf(p.id).map((w) => w.user_id)]));
  const member = (id: string) => members.get(id) ?? FORMER_MEMBER;

  return posts.map((p) => ({
    postId: p.id,
    author: member(p.author_id),
    memberNo: p.member_no,
    body: p.body,
    when: ago(p.created_at),
    createdAt: p.created_at,
    replyCount: replies.filter((r) => r.post_id === p.id).length,
    waveCount: waves.filter((w) => w.post_id === p.id).length,
    wavers: facesOf(p.id).map((w) => member(w.user_id)),
    waved: waves.some((w) => w.post_id === p.id && w.user_id === me),
    mine: p.author_id === me,
  }));
}

export async function getPost(id: string) {
  const supabase = await createClient();
  const { data: post } = await supabase
    .from("posts")
    .select("id, author_id, category, title, body, images, files, is_pinned, member_no, created_at")
    .eq("id", id)
    .maybeSingle();
  if (!post) return null;

  const { data: repliesData } = await supabase
    .from("post_replies")
    .select("id, post_id, author_id, body, images, files, created_at")
    .eq("post_id", id)
    .order("created_at", { ascending: true });
  const replies = (repliesData ?? []) as Reply[];

  const members = await membersById([post.author_id, ...replies.map((r) => r.author_id)]);
  const member = (mid: string) => members.get(mid) ?? FORMER_MEMBER;

  return {
    post: { ...(post as Post), author: member(post.author_id) },
    replies: replies.map((r) => ({ ...r, author: member(r.author_id) })),
  };
}

/** La carte de l'espace : des chiffres réels, jamais gonflés. */
export async function getSpaceStats() {
  const supabase = await createClient();
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60_000).toISOString();
  const [members, online, trainers, faces] = await Promise.all([
    supabase.from("member_cards").select("id", { count: "exact", head: true }),
    supabase.from("member_cards").select("id", { count: "exact", head: true }).gte("last_seen_at", fiveMinutesAgo),
    supabase.from("member_cards").select("id", { count: "exact", head: true }).eq("role", "admin"),
    supabase
      .from("member_cards")
      .select(MEMBER_COLUMNS)
      .order("last_seen_at", { ascending: false, nullsFirst: false })
      .limit(8),
  ]);
  return {
    members: members.count ?? 0,
    online: online.count ?? 0,
    trainers: trainers.count ?? 0,
    faces: (faces.data ?? []) as Member[],
  };
}

export type NextEvent = { kind: "atelier" | "live"; title: string; startsAt: string; place: string | null };

/** Le prochain rendez-vous : atelier publié ou live en ligne. */
export async function getNextEvent(): Promise<NextEvent | null> {
  const supabase = await createClient();
  const now = new Date().toISOString();
  const [{ data: workshop }, { data: live }] = await Promise.all([
    supabase
      .from("workshops")
      .select("title, starts_at, location_name")
      .eq("status", "publie")
      .gt("starts_at", now)
      .order("starts_at")
      .limit(1)
      .maybeSingle(),
    supabase
      .from("live_sessions")
      .select("title, starts_at")
      .eq("status", "publiee")
      .gt("starts_at", now)
      .order("starts_at")
      .limit(1)
      .maybeSingle(),
  ]);
  const events: NextEvent[] = [];
  if (workshop) events.push({ kind: "atelier", title: workshop.title, startsAt: workshop.starts_at, place: workshop.location_name });
  if (live) events.push({ kind: "live", title: live.title, startsAt: live.starts_at, place: null });
  events.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return events[0] ?? null;
}

/* ---------- dates, en français, à l'heure de Sète ---------- */
const TZ = "Europe/Paris";

const dayKey = (d: Date) => d.toLocaleDateString("fr-CA", { timeZone: TZ });

function daysBetween(from: Date, to: Date) {
  return Math.round((Date.parse(dayKey(to)) - Date.parse(dayKey(from))) / 86_400_000);
}

const hourLabel = (d: Date) =>
  d.toLocaleTimeString("fr-FR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).replace(":00", " h").replace(":", " h ");

/** « à l'instant », « il y a 5 min », « hier », « 2 déc. » */
export function ago(iso: string): string {
  const d = new Date(iso);
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return "à l’instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  const days = daysBetween(d, new Date());
  if (days === 0) return `il y a ${Math.floor(s / 3600)} h`;
  if (days === 1) return "hier";
  if (days < 7) return `il y a ${days} jours`;
  return d.toLocaleDateString("fr-FR", { timeZone: TZ, day: "numeric", month: "short" });
}

/** « demain à 19 h », « dans 3 jours », « vendredi 4 décembre à 19 h » */
export function upcoming(iso: string): string {
  const d = new Date(iso);
  const days = daysBetween(new Date(), d);
  if (days === 0) return `aujourd’hui à ${hourLabel(d)}`;
  if (days === 1) return `demain à ${hourLabel(d)}`;
  if (days < 7) return `dans ${days} jours`;
  return `le ${d.toLocaleDateString("fr-FR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" })} à ${hourLabel(d)}`;
}

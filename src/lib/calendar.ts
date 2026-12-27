import "server-only";
import { createClient } from "@/lib/supabase/server";
import { dayKey } from "@/lib/format";
import { PUBLIC_WORKSHOP, publicDb, VISIBLE_WORKSHOPS } from "@/lib/public-read";

/* =====================================================================
   Calendrier : ateliers en présentiel (publiés, terminés ou annulés) et
   lives en ligne publiés. Les places restantes viennent UNIQUEMENT de
   workshop_seats_left : aucun chiffre inventé.

   `userId` null = visiteur : seuls les ateliers publiés sont lus (colonnes
   publiques, lib/public-read) ; les lives, réservés aux membres, restent
   cachés.
   ===================================================================== */

export type CalEvent = {
  key: string;
  id: string;
  kind: "atelier" | "live";
  title: string;
  theme: string | null;
  description: string | null;
  startsAt: string;
  durationMinutes: number;
  place: string | null;
  address: string | null;
  priceCents: number | null;
  capacity: number | null;
  status: string;
  joinUrl: string | null;
  replayLessonId: string | null;
};

const WORKSHOP_COLS = PUBLIC_WORKSHOP;
const LIVE_COLS = "id, title, description, starts_at, duration_minutes, join_url, replay_lesson_id, status";

type WorkshopRow = {
  id: string;
  title: string;
  theme: string | null;
  description: string | null;
  starts_at: string;
  duration_minutes: number;
  location_name: string;
  address: string | null;
  price_cents: number;
  capacity: number;
  status: string;
};
type LiveRow = {
  id: string;
  title: string;
  description: string | null;
  starts_at: string;
  duration_minutes: number;
  join_url: string | null;
  replay_lesson_id: string | null;
  status: string;
};

const fromWorkshop = (w: WorkshopRow): CalEvent => ({
  key: `a-${w.id}`,
  id: w.id,
  kind: "atelier",
  title: w.title,
  theme: w.theme,
  description: w.description,
  startsAt: w.starts_at,
  durationMinutes: w.duration_minutes,
  place: w.location_name,
  address: w.address,
  priceCents: w.price_cents,
  capacity: w.capacity,
  status: w.status,
  joinUrl: null,
  replayLessonId: null,
});

const fromLive = (l: LiveRow): CalEvent => ({
  key: `l-${l.id}`,
  id: l.id,
  kind: "live",
  title: l.title,
  theme: null,
  description: l.description,
  startsAt: l.starts_at,
  durationMinutes: l.duration_minutes,
  place: null,
  address: null,
  priceCents: null,
  capacity: null,
  status: l.status,
  joinUrl: l.join_url,
  replayLessonId: l.replay_lesson_id,
});

type Db = Awaited<ReturnType<typeof createClient>>;
/** Membre : client à son nom (RLS). Visiteur : lecture serveur restreinte. */
const reader = async (visitor: boolean): Promise<Db | null> =>
  visitor ? (publicDb() as unknown as Db | null) : await createClient();

async function between(fromIso: string, toIso: string, limit = 200, visitor = false) {
  const supabase = await reader(visitor);
  if (!supabase) return [];
  const [{ data: w }, { data: l }] = await Promise.all([
    supabase
      .from("workshops")
      .select(WORKSHOP_COLS)
      .in("status", VISIBLE_WORKSHOPS)
      .gte("starts_at", fromIso)
      .lt("starts_at", toIso)
      .order("starts_at")
      .limit(limit),
    visitor
      ? Promise.resolve({ data: [] })
      : supabase
          .from("live_sessions")
          .select(LIVE_COLS)
          .eq("status", "publiee")
          .gte("starts_at", fromIso)
          .lt("starts_at", toIso)
          .order("starts_at")
          .limit(limit),
  ]);
  return [...((w ?? []) as WorkshopRow[]).map(fromWorkshop), ...((l ?? []) as LiveRow[]).map(fromLive)].sort((a, b) =>
    a.startsAt.localeCompare(b.startsAt),
  );
}

/** Les évènements d'un mois (heure de Paris), rangés par jour « AAAA-MM-JJ ». */
export async function getMonth(year: number, month: number, visitor = false) {
  const from = new Date(Date.UTC(year, month - 1, 1) - 86_400_000).toISOString();
  const to = new Date(Date.UTC(year, month, 1) + 86_400_000).toISOString();
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  const byDay = new Map<string, CalEvent[]>();
  for (const e of await between(from, to, 200, visitor)) {
    const k = dayKey(new Date(e.startsAt));
    if (!k.startsWith(prefix)) continue;
    byDay.set(k, [...(byDay.get(k) ?? []), e]);
  }
  return byDay;
}

/** Les prochains rendez-vous (annulés exclus). */
export async function getUpcoming(limit = 6, visitor = false) {
  const now = new Date(Date.now() - 2 * 3600_000).toISOString();
  const far = new Date(Date.now() + 400 * 86_400_000).toISOString();
  return (await between(now, far, limit, visitor))
    .filter((e) => e.status !== "annule" && new Date(e.startsAt).getTime() + e.durationMinutes * 60_000 > Date.now())
    .slice(0, limit);
}

export type EventDetail = CalEvent & {
  seatsLeft: number | null;
  booking: { status: "en_attente" | "confirmee" | "annulee"; attended: boolean } | null;
  going: boolean;
  replayHref: string | null;
};

export async function getEvent(key: string, userId: string | null): Promise<EventDetail | null> {
  const m = /^([al])-([0-9a-f-]{36})$/i.exec(key);
  if (!m || (!userId && m[1] !== "a")) return null;
  const supabase = await reader(!userId);
  if (!supabase) return null;

  if (m[1] === "a") {
    const { data } = await supabase
      .from("workshops")
      .select(WORKSHOP_COLS)
      .eq("id", m[2])
      .in("status", VISIBLE_WORKSHOPS)
      .maybeSingle();
    if (!data) return null;
    const [{ data: seats }, { data: booking }] = await Promise.all([
      supabase.rpc("workshop_seats_left", { p_workshop_id: m[2] }),
      userId
        ? supabase
            .from("workshop_bookings")
            .select("status, attended")
            .eq("workshop_id", m[2])
            .eq("user_id", userId)
            .neq("status", "annulee")
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    return {
      ...fromWorkshop(data as WorkshopRow),
      seatsLeft: typeof seats === "number" ? seats : null,
      booking: (booking as EventDetail["booking"]) ?? null,
      going: false,
      replayHref: null,
    };
  }

  const { data } = await supabase.from("live_sessions").select(LIVE_COLS).eq("id", m[2]).eq("status", "publiee").maybeSingle();
  if (!data) return null;
  const live = fromLive(data as LiveRow);
  if (!userId) return null;
  const [{ data: rsvp }, replay] = await Promise.all([
    supabase.from("live_rsvps").select("live_id").eq("live_id", live.id).eq("user_id", userId).maybeSingle(),
    live.replayLessonId
      ? supabase
          .from("lessons")
          .select("id, modules(formations(slug))")
          .eq("id", live.replayLessonId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const replayData = replay.data as { id: string; modules: { formations: { slug: string } | null } | null } | null;
  const replaySlug = replayData?.modules?.formations?.slug;
  return {
    ...live,
    seatsLeft: null,
    booking: null,
    going: Boolean(rsvp),
    replayHref: replaySlug ? `/classe/${replaySlug}/${replayData.id}` : null,
  };
}

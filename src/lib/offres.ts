import "server-only";
import { publicDb } from "@/lib/public-read";
import { isOnSale } from "@/lib/sale";
import { stripeReady } from "@/lib/stripe";

/* =====================================================================
   Ce que la page d'une formation propose à l'achat, lu côté serveur :
   - le pack qui la contient (prix réel « au lieu de » = somme des prix
     des formations du pack) ;
   - les prochaines dates à Sète avec leurs places RÉELLEMENT restantes.
   ===================================================================== */

export type PackFormation = { id: string; slug: string; title: string; number: number | null; price_online_cents: number | null; price_onsite_cents: number | null };
export type PackOffer = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  price_online_cents: number;
  price_onsite_cents: number | null;
  formations: PackFormation[];
  /** Somme des prix en ligne des formations : le « au lieu de ». */
  compare_online_cents: number;
  compare_onsite_cents: number | null;
  /** En vente seulement quand toutes ses formations le sont. */
  onSale: boolean;
};

type PackRow = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  price_online_cents: number | null;
  price_onsite_cents: number | null;
  status: string;
  pack_formations: { position: number; formations: (PackFormation & { status: string }) | null }[];
};

const PACK_COLS =
  "id, slug, title, description, price_online_cents, price_onsite_cents, status, pack_formations(position, formations(id, slug, title, number, price_online_cents, price_onsite_cents, status))";

async function toOffer(row: PackRow, userId: string | null): Promise<PackOffer | null> {
  const db = publicDb();
  if (!db || row.status !== "publie" || row.price_online_cents == null) return null;
  const formations = row.pack_formations
    .sort((a, b) => a.position - b.position)
    .map((x) => x.formations)
    .filter((f): f is PackFormation & { status: string } => !!f && f.status === "publiee");
  if (formations.length < 2 || formations.length !== row.pack_formations.length) return null;

  // Pas proposé à qui a déjà l'une des formations du pack.
  if (userId) {
    const { count } = await db
      .from("enrollments")
      .select("formation_id", { count: "exact", head: true })
      .eq("user_id", userId)
      .in("formation_id", formations.map((f) => f.id));
    if ((count ?? 0) > 0) return null;
  }

  const sum = (k: "price_online_cents" | "price_onsite_cents") =>
    formations.every((f) => f[k] != null) ? formations.reduce((t, f) => t + (f[k] ?? 0), 0) : null;
  const ready = stripeReady() && (await Promise.all(formations.map((f) => isOnSale(f.id)))).every(Boolean);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    price_online_cents: row.price_online_cents,
    price_onsite_cents: row.price_onsite_cents,
    formations: formations.map((f) => ({ id: f.id, slug: f.slug, title: f.title, number: f.number, price_online_cents: f.price_online_cents, price_onsite_cents: f.price_onsite_cents })),
    compare_online_cents: sum("price_online_cents") ?? row.price_online_cents,
    compare_onsite_cents: sum("price_onsite_cents"),
    onSale: ready,
  };
}

/** Le pack qui contient cette formation, s'il doit être proposé. */
export async function packFor(formationId: string, userId: string | null): Promise<PackOffer | null> {
  const db = publicDb();
  if (!db) return null;
  const { data: links } = await db.from("pack_formations").select("pack_id").eq("formation_id", formationId).limit(1);
  const packId = links?.[0]?.pack_id as string | undefined;
  if (!packId) return null;
  const { data } = await db.from("packs").select(PACK_COLS).eq("id", packId).maybeSingle();
  return data ? toOffer(data as unknown as PackRow, userId) : null;
}

/** Un pack par son slug (catalogue, mini-test, achat). */
export async function packBySlug(slug: string, userId: string | null): Promise<PackOffer | null> {
  const db = publicDb();
  if (!db) return null;
  const { data } = await db.from("packs").select(PACK_COLS).eq("slug", slug).maybeSingle();
  return data ? toOffer(data as unknown as PackRow, userId) : null;
}

export type WorkshopDate = {
  id: string;
  title: string;
  starts_at: string;
  duration_minutes: number;
  location_name: string;
  address: string | null;
  price_cents: number;
  seats_left: number;
  /** Le membre connecté y est déjà inscrit. */
  booked: boolean;
};

/** Les prochaines dates à Sète d'une formation, avec les places réellement restantes. */
export async function workshopsFor(formationId: string, userId: string | null, limit = 3): Promise<WorkshopDate[]> {
  const db = publicDb();
  if (!db) return [];
  const { data } = await db
    .from("workshops")
    .select("id, title, starts_at, duration_minutes, location_name, address, price_cents")
    .eq("formation_id", formationId)
    .eq("status", "publie")
    .gt("starts_at", new Date().toISOString())
    .order("starts_at")
    .limit(limit);
  const rows = (data ?? []) as Omit<WorkshopDate, "seats_left" | "booked">[];
  if (rows.length === 0) return [];
  const booked = new Set<string>();
  if (userId) {
    const { data: mine } = await db
      .from("workshop_bookings")
      .select("workshop_id")
      .eq("user_id", userId)
      .eq("status", "confirmee")
      .in("workshop_id", rows.map((r) => r.id));
    for (const b of mine ?? []) booked.add(b.workshop_id as string);
  }
  const seats = await Promise.all(
    rows.map(async (r) => {
      const { data: n } = await db.rpc("workshop_seats_left", { p_workshop_id: r.id });
      return typeof n === "number" ? n : 0;
    }),
  );
  return rows.map((r, i) => ({ ...r, seats_left: seats[i], booked: booked.has(r.id) }));
}

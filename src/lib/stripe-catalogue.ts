import "server-only";
import { stripeSecretKey } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

/* =====================================================================
   Envoi du catalogue dans Stripe depuis le back-office (/admin/stripe).
   Mêmes identifiants que `npm run stripe:catalogue` : produit
   `mjform_<slug>`, prix `mjform_<slug>_en_ligne` et `_presentiel`.
   La base fait foi et n'est jamais modifiée. Relancé, rien n'est créé en
   double ; un prix changé est remplacé et l'ancien archivé.
   ===================================================================== */

export type CatalogueItem = {
  slug: string;
  name: string;
  description: string | null;
  metadata: Record<string, string>;
  online: number | null;
  onsite: number | null;
};
export type CatalogueResult = { ok: boolean; message: string; created: number; updated: number; same: number };

type Product = { id: string; name: string; description: string | null; active: boolean; default_price: string | null; metadata: Record<string, string> };
type Price = { id: string; active: boolean; currency: string; unit_amount: number | null; type: string; product: string; lookup_key: string | null };

class StripeRefusal extends Error {}

const API = () => (process.env.STRIPE_API_BASE || "https://api.stripe.com").replace(/\/$/, "");

async function call<T>(key: string, method: "GET" | "POST", path: string, body?: URLSearchParams, idem?: string): Promise<T | null> {
  const res = await fetch(`${API()}/v1/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(idem ? { "Idempotency-Key": idem } : {}),
    },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (method === "GET" && res.status === 404) return null;
  const json = (await res.json()) as T & { error?: { message?: string } };
  if (!res.ok) throw new StripeRefusal((json.error?.message ?? `erreur ${res.status}`).replace(/\b(sk|rk)_\S+/g, "(clé masquée)"));
  return json;
}

const form = (o: Record<string, string | null>, meta: Record<string, string> = {}) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v != null) p.set(k, v);
  for (const [k, v] of Object.entries(meta)) p.set(`metadata[${k}]`, v);
  return p;
};

/** Formations publiées avec un prix, et packs publiés. */
export async function readCatalogue(): Promise<CatalogueItem[]> {
  const db = createAdminClient();
  if (!db) return [];
  const [{ data: formations }, { data: packs }] = await Promise.all([
    db
      .from("formations")
      .select("id, slug, title, subtitle, number, price_online_cents, price_onsite_cents")
      .eq("status", "publiee")
      .gt("price_online_cents", 0)
      .order("position"),
    db.from("packs").select("id, slug, title, description, price_online_cents, price_onsite_cents").eq("status", "publie"),
  ]);
  return [
    ...(formations ?? []).map((f) => ({
      slug: f.slug as string,
      name: f.number != null ? `Formation n°${f.number} · ${f.title}` : (f.title as string),
      description: (f.subtitle as string | null)?.trim() || null,
      metadata: { formation_id: f.id as string, slug: f.slug as string, ...(f.number != null ? { numero: String(f.number) } : {}) },
      online: f.price_online_cents as number | null,
      onsite: f.price_onsite_cents as number | null,
    })),
    ...(packs ?? []).map((p) => ({
      slug: p.slug as string,
      name: p.title as string,
      description: (p.description as string | null)?.trim() || null,
      metadata: { pack_id: p.id as string, slug: p.slug as string, type: "pack" },
      online: p.price_online_cents as number | null,
      onsite: p.price_onsite_cents as number | null,
    })),
  ];
}

/** Un produit et ses prix. Rend ce qui a été fait. */
async function sendItem(key: string, item: CatalogueItem): Promise<"created" | "updated" | "same"> {
  const id = `mjform_${item.slug}`;
  let state: "created" | "updated" | "same" = "same";

  let product = await call<Product>(key, "GET", `products/${id}`);
  if (!product) {
    product = (await call<Product>(key, "POST", "products", form({ id, name: item.name, description: item.description }, item.metadata)))!;
    state = "created";
  } else if (
    !product.active ||
    product.name !== item.name ||
    (product.description ?? null) !== item.description ||
    Object.entries(item.metadata).some(([k, v]) => product!.metadata[k] !== v)
  ) {
    product = (await call<Product>(
      key,
      "POST",
      `products/${id}`,
      form({ name: item.name, description: item.description ?? "", active: "true" }, item.metadata),
    ))!;
    state = "updated";
  }

  const modes = [
    { mode: "en_ligne", nickname: "En ligne", amount: item.online, main: true },
    { mode: "presentiel", nickname: "Présentiel", amount: item.onsite, main: false },
  ];
  const query = modes.map((m) => `lookup_keys[]=${encodeURIComponent(`${id}_${m.mode}`)}`).join("&");
  const known = (await call<{ data: Price[] }>(key, "GET", `prices?limit=10&${query}`))?.data ?? [];

  for (const m of modes) {
    if (m.amount == null || m.amount <= 0) continue;
    const lookup = `${id}_${m.mode}`;
    const old = known.find((p) => p.lookup_key === lookup);
    let priceId = old?.id;
    const good =
      old?.active && old.product === id && old.currency === "eur" && old.type === "one_time" && old.unit_amount === m.amount;
    if (!good) {
      const created = (await call<Price>(
        key,
        "POST",
        "prices",
        form(
          {
            product: id,
            currency: "eur",
            unit_amount: String(m.amount),
            nickname: m.nickname,
            lookup_key: lookup,
            transfer_lookup_key: "true",
          },
          { ...item.metadata, mode: m.mode },
        ),
        `mjform-price-${lookup}-${m.amount}-${old?.id ?? "aucun"}`,
      ))!;
      priceId = created.id;
      if (state === "same") state = "updated";
    }
    if (m.main && product.default_price !== priceId) {
      product = (await call<Product>(key, "POST", `products/${id}`, form({ default_price: priceId! })))!;
      if (state === "same") state = "updated";
    }
    if (!good && old?.active && old.id !== priceId) await call(key, "POST", `prices/${old.id}`, form({ active: "false" }));
  }
  return state;
}

export async function sendCatalogue(items: CatalogueItem[]): Promise<CatalogueResult> {
  const count = { created: 0, updated: 0, same: 0 };
  const key = stripeSecretKey();
  if (!key) return { ok: false, message: "STRIPE_SECRET_KEY manque dans Vercel.", ...count };
  if (items.length === 0) return { ok: false, message: "Aucune formation publiée trouvée dans la base.", ...count };
  try {
    // Par petits groupes, pour rester loin des limites de Stripe.
    for (let i = 0; i < items.length; i += 4) {
      for (const s of await Promise.all(items.slice(i, i + 4).map((x) => sendItem(key, x)))) count[s]++;
    }
    return { ok: true, message: `${items.length} produits à jour dans Stripe.`, ...count };
  } catch (e) {
    const why = e instanceof StripeRefusal ? e.message : "Stripe n’a pas répondu.";
    return { ok: false, message: `Arrêté : ${why} Rien n’est perdu, vous pouvez relancer.`, ...count };
  }
}

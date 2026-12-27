/**
 * Crée ou met à jour le catalogue Stripe de MJ FORM à partir de la base.
 *
 *   npm run stripe:catalogue                       simulation (aucune écriture)
 *   npm run stripe:catalogue -- --appliquer        écrit dans Stripe (clé de test)
 *   npm run stripe:catalogue -- --appliquer --reel écrit avec une clé réelle
 *
 * Clés lues dans .env.local (jamais affichées) : STRIPE_SECRET_KEY,
 * NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY.
 *
 * Pour chaque formation publiée et numérotée : un produit `mjform_<slug>`
 * et deux prix en euros, paiement unique, repérés par leur lookup_key :
 *   mjform_<slug>_en_ligne    (prix par défaut du produit)
 *   mjform_<slug>_presentiel
 * Pour chaque pack publié (aujourd'hui le Pack Démarrage) : un produit
 * `mjform_<slug>` et ses deux prix, sur le même modèle.
 * La base est la source de vérité : le script ne la modifie jamais. Il
 * s'arrête si elle ne correspond pas au tableau ci-dessous. Relancé, il
 * ne crée aucun doublon ; si un montant change, il crée un nouveau prix
 * (la lookup_key lui est transférée) et archive l'ancien.
 */
import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/* ---------------------------------------------------------------------
   Catalogue attendu (en euros). Un écart avec la base = arrêt.
   --------------------------------------------------------------------- */
const ATTENDU: { n: number; slug: string; titre: string; enLigne: number; presentiel: number }[] = [
  { n: 1, slug: "bases-ia-pour-de-vrai", titre: "Les bases de l'IA, pour de vrai", enLigne: 79, presentiel: 59 },
  { n: 2, slug: "ia-responsable", titre: "IA responsable : données, sécurité, droit", enLigne: 79, presentiel: 59 },
  { n: 3, slug: "bases-ia-commerce", titre: "L'IA au quotidien dans votre entreprise", enLigne: 139, presentiel: 99 },
  { n: 4, slug: "maitriser-claude", titre: "Maîtriser Claude au quotidien", enLigne: 199, presentiel: 149 },
  { n: 5, slug: "ecrire-communiquer-ia", titre: "Écrire et communiquer avec l'IA", enLigne: 139, presentiel: 99 },
  { n: 6, slug: "marketing-visibilite-ia", titre: "Marketing et visibilité avec l'IA", enLigne: 139, presentiel: 99 },
  { n: 7, slug: "gestion-administratif-chiffres", titre: "Gestion, administratif et chiffres", enLigne: 139, presentiel: 99 },
  { n: 8, slug: "manager-organiser-equipe", titre: "Manager et organiser son équipe", enLigne: 139, presentiel: 99 },
  { n: 9, slug: "creer-son-agent-ia", titre: "Créer vos propres agents IA", enLigne: 199, presentiel: 149 },
  { n: 10, slug: "automatiser-son-activite", titre: "Automatiser son activité", enLigne: 199, presentiel: 149 },
  { n: 11, slug: "solution-ia-sans-coder", titre: "Créer sa solution IA sans coder", enLigne: 199, presentiel: 149 },
  { n: 12, slug: "premiers-pas-telephone", titre: "Premiers pas avec l'IA sur son téléphone", enLigne: 49, presentiel: 39 },
  { n: 13, slug: "organiser-sa-vie-ia", titre: "Organiser sa vie avec l'IA", enLigne: 49, presentiel: 39 },
  { n: 14, slug: "paperasse-demarches", titre: "Paperasse et démarches", enLigne: 49, presentiel: 39 },
  { n: 15, slug: "apprendre-creer-transmettre", titre: "Apprendre, créer, transmettre", enLigne: 49, presentiel: 39 },
  { n: 16, slug: "se-proteger-ere-ia", titre: "Se protéger à l'ère de l'IA", enLigne: 49, presentiel: 39 },
];

const PACKS_ATTENDUS: { slug: string; titre: string; enLigne: number; presentiel: number; formations: string[] }[] = [
  { slug: "pack-demarrage", titre: "Pack Démarrage", enLigne: 179, presentiel: 129, formations: ["bases-ia-pour-de-vrai", "bases-ia-commerce"] },
];

/** Adresse de l'API Stripe : modifiable seulement pour un banc d'essai local (jamais en production). */
const STRIPE_API = (process.env.STRIPE_API_BASE || "https://api.stripe.com").replace(/\/$/, "");

const args = new Set(process.argv.slice(2));
const APPLIQUER = args.has("--appliquer");
const REEL = args.has("--reel");
for (const a of args) {
  if (a !== "--appliquer" && a !== "--reel") stop(`Option inconnue : ${a} (options : --appliquer, --reel).`);
}

function stop(message: string): never {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

function loadEnv() {
  const root = resolve(__dirname, "..");
  for (const name of [".env.local", ".env"]) {
    const file = resolve(root, name);
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

/* ---------------------------------------------------------------------
   Stripe, sans SDK (même style que src/lib/stripe.ts)
   --------------------------------------------------------------------- */
type StripeError = { error?: { message?: string; code?: string } };
type Product = {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  default_price: string | null;
  metadata: Record<string, string>;
  livemode: boolean;
};
type Price = {
  id: string;
  active: boolean;
  currency: string;
  unit_amount: number | null;
  type: string;
  product: string;
  lookup_key: string | null;
  created: number;
  livemode: boolean;
};

let stripeKey = "";

/** Encode un objet en x-www-form-urlencoded à la manière de Stripe (a[b]=c). */
function encode(params: Record<string, unknown>, prefix = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) encode(v as Record<string, unknown>, key, out);
    else if (Array.isArray(v)) v.forEach((item) => out.append(`${key}[]`, String(item)));
    else out.append(key, v === null ? "" : String(v));
  }
  return out;
}

async function stripe<T>(method: "GET" | "POST", path: string, params: Record<string, unknown> = {}, idempotencyKey?: string) {
  const body = encode(params);
  const url = `${STRIPE_API}/v1/${path}${method === "GET" && body.size ? `?${body}` : ""}`;
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: method === "POST" ? body : undefined,
  });
  const json = (await res.json()) as T & StripeError;
  return { ok: res.ok, status: res.status, json };
}

async function must<T>(method: "GET" | "POST", path: string, params?: Record<string, unknown>, idem?: string) {
  const r = await stripe<T>(method, path, params, idem);
  if (!r.ok) stop(`Stripe a refusé ${method} /${path.split("?")[0]} (${r.status}) : ${r.json.error?.message ?? "erreur inconnue"}`);
  return r.json;
}

async function getProduct(id: string): Promise<Product | null> {
  const r = await stripe<Product>("GET", `products/${id}`);
  if (r.status === 404) return null;
  if (!r.ok) stop(`Lecture du produit ${id} impossible (${r.status}) : ${r.json.error?.message ?? ""}`);
  return r.json;
}

async function pricesByLookup(keys: string[]): Promise<Map<string, Price>> {
  const r = await must<{ data: Price[] }>("GET", "prices", { lookup_keys: keys, limit: 10 });
  const map = new Map<string, Price>();
  for (const p of r.data) if (p.lookup_key) map.set(p.lookup_key, p);
  return map;
}

/** Vraie clé de production ? Préfixe d'abord, puis ce que dit Stripe. */
async function isLive(): Promise<boolean> {
  if (/^(sk|rk)_live_/.test(stripeKey)) return true;
  const balance = await stripe<{ livemode?: boolean }>("GET", "balance");
  if (balance.ok && typeof balance.json.livemode === "boolean") return balance.json.livemode;
  if (balance.status === 401) stop(`Clé Stripe refusée : ${balance.json.error?.message ?? "non autorisée"}`);
  const products = await stripe<{ data: { livemode: boolean }[] }>("GET", "products", { limit: 1 });
  if (products.ok && products.json.data[0]) return products.json.data[0].livemode;
  // Impossible de savoir : on se fie au préfixe (sk_test_ / rk_test_).
  return !/^(sk|rk)_test_/.test(stripeKey);
}

/* ---------------------------------------------------------------------
   Base : formations publiées et numérotées
   --------------------------------------------------------------------- */
type Formation = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  number: number;
  price_online_cents: number | null;
  price_onsite_cents: number | null;
};

async function readFormations(): Promise<Formation[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url) stop("NEXT_PUBLIC_SUPABASE_URL manque dans .env.local.");
  if (!key) stop("SUPABASE_SECRET_KEY manque dans .env.local (Supabase → Project Settings → API Keys → Secret keys).");
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase
    .from("formations")
    .select("id, slug, title, subtitle, number, price_online_cents, price_onsite_cents")
    .eq("status", "publiee")
    .not("number", "is", null)
    .order("number");
  if (error) stop(`Lecture des formations impossible : ${error.message}`);
  return (data ?? []) as Formation[];
}

type Pack = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  price_online_cents: number | null;
  price_onsite_cents: number | null;
  pack_formations: { formations: { slug: string } | null }[];
};

async function readPacks(): Promise<Pack[]> {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, (process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY)!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase
    .from("packs")
    .select("id, slug, title, description, price_online_cents, price_onsite_cents, pack_formations(formations(slug))")
    .eq("status", "publie");
  if (error) stop(`Lecture des packs impossible : ${error.message}`);
  return (data ?? []) as unknown as Pack[];
}

function comparePacks(rows: Pack[]) {
  const errors: string[] = [];
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  for (const a of PACKS_ATTENDUS) {
    const r = bySlug.get(a.slug);
    if (!r) {
      errors.push(`${a.slug} : absent de la base (ou non publié).`);
      continue;
    }
    if (r.title !== a.titre) errors.push(`${a.slug} : titre « ${r.title} » en base, « ${a.titre} » attendu.`);
    if (r.price_online_cents !== a.enLigne * 100) errors.push(`${a.slug} : en ligne ${euros(r.price_online_cents)} en base, ${a.enLigne} € attendu.`);
    if (r.price_onsite_cents !== a.presentiel * 100) errors.push(`${a.slug} : présentiel ${euros(r.price_onsite_cents)} en base, ${a.presentiel} € attendu.`);
    const got = r.pack_formations.map((x) => x.formations?.slug).filter(Boolean).sort().join(",");
    if (got !== [...a.formations].sort().join(",")) errors.push(`${a.slug} : formations « ${got} » en base, « ${a.formations.join(",")} » attendues.`);
  }
  for (const r of rows) if (!PACKS_ATTENDUS.some((a) => a.slug === r.slug)) errors.push(`${r.slug} : pack publié en base mais absent du tableau.`);
  return errors;
}

function compare(rows: Formation[]) {
  const errors: string[] = [];
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  for (const a of ATTENDU) {
    const r = bySlug.get(a.slug);
    if (!r) {
      errors.push(`n°${a.n} ${a.slug} : absente de la base (ou non publiée).`);
      continue;
    }
    if (r.number !== a.n) errors.push(`${a.slug} : numéro ${r.number} en base, ${a.n} attendu.`);
    if (r.title !== a.titre) errors.push(`${a.slug} : titre « ${r.title} » en base, « ${a.titre} » attendu.`);
    if (r.price_online_cents !== a.enLigne * 100)
      errors.push(`${a.slug} : en ligne ${euros(r.price_online_cents)} en base, ${a.enLigne} € attendu.`);
    if (r.price_onsite_cents !== a.presentiel * 100)
      errors.push(`${a.slug} : présentiel ${euros(r.price_onsite_cents)} en base, ${a.presentiel} € attendu.`);
  }
  const known = new Set(ATTENDU.map((a) => a.slug));
  for (const r of rows) if (!known.has(r.slug)) errors.push(`${r.slug} (n°${r.number}) : publiée en base mais absente du tableau.`);
  return errors;
}

const euros = (cents: number | null) => (cents == null ? "vide" : `${(cents / 100).toLocaleString("fr-FR")} €`);

/* ---------------------------------------------------------------------
   Synchronisation
   --------------------------------------------------------------------- */
type Etat = "créé" | "mis à jour" | "inchangé";
type Ligne = { formation: string; produit: string; prix: string; montant: string; etat: string };
const lignes: Ligne[] = [];
const label = (e: Etat) => (APPLIQUER ? e : e === "créé" ? "à créer" : e === "mis à jour" ? "à mettre à jour" : "inchangé");

type Item = {
  slug: string;
  label: string;
  name: string;
  description: string | undefined;
  metadata: Record<string, string>;
  price_online_cents: number;
  price_onsite_cents: number;
};

const formationItem = (f: Formation): Item => ({
  slug: f.slug,
  label: `n°${f.number} ${f.slug}`,
  name: `Formation n°${f.number} · ${f.title}`,
  description: f.subtitle?.trim() || undefined,
  metadata: { formation_id: f.id, slug: f.slug, numero: String(f.number) },
  price_online_cents: f.price_online_cents!,
  price_onsite_cents: f.price_onsite_cents!,
});

const packItem = (p: Pack): Item => ({
  slug: p.slug,
  label: `pack ${p.slug}`,
  name: p.title,
  description: p.description?.trim() || undefined,
  metadata: { pack_id: p.id, slug: p.slug, type: "pack" },
  price_online_cents: p.price_online_cents!,
  price_onsite_cents: p.price_onsite_cents!,
});

async function syncFormation(f: Item) {
  const productId = `mjform_${f.slug}`;
  const wanted = { name: f.name, description: f.description, metadata: f.metadata };

  // 1. Produit
  let product = await getProduct(productId);
  let productState: Etat = "inchangé";
  if (!product) {
    productState = "créé";
    if (APPLIQUER) product = await must<Product>("POST", "products", { id: productId, ...wanted });
  } else {
    const differs =
      !product.active ||
      product.name !== wanted.name ||
      (product.description ?? undefined) !== wanted.description ||
      Object.entries(wanted.metadata).some(([k, v]) => product!.metadata[k] !== v);
    if (differs) {
      productState = "mis à jour";
      if (APPLIQUER) product = await must<Product>("POST", `products/${productId}`, { ...wanted, active: true });
    }
  }

  // 2. Prix (en ligne puis présentiel)
  const modes = [
    { key: `${productId}_en_ligne`, amount: f.price_online_cents!, nickname: "En ligne", isDefault: true },
    { key: `${productId}_presentiel`, amount: f.price_onsite_cents!, nickname: "Présentiel", isDefault: false },
  ];
  const existing = await pricesByLookup(modes.map((m) => m.key));
  let defaultChanged = false;
  const productLine = lignes.length;

  for (const m of modes) {
    const old = existing.get(m.key) ?? null;
    const same =
      old &&
      old.active &&
      old.product === productId &&
      old.currency === "eur" &&
      old.type === "one_time" &&
      old.unit_amount === m.amount;
    let priceId = old?.id ?? "nouveau";
    let state: Etat = same ? "inchangé" : old ? "mis à jour" : "créé";

    if (!same && APPLIQUER) {
      const created = await must<Price>(
        "POST",
        "prices",
        {
          product: productId,
          currency: "eur",
          unit_amount: m.amount,
          nickname: m.nickname,
          lookup_key: m.key,
          transfer_lookup_key: true,
          metadata: { ...f.metadata, mode: m.isDefault ? "en_ligne" : "presentiel" },
        },
        `mjform-price-${m.key}-${m.amount}-${old?.id ?? "aucun"}`,
      );
      priceId = created.id;
      if (m.isDefault && product?.default_price !== created.id) {
        product = await must<Product>("POST", `products/${productId}`, { default_price: created.id });
        defaultChanged = true;
      }
      if (old?.active && old.id !== created.id) await must<Price>("POST", `prices/${old.id}`, { active: false });
    }

    // Prix en ligne déjà bon, mais pas (ou plus) par défaut sur le produit.
    if (same && m.isDefault && product && product.default_price !== old!.id) {
      state = "mis à jour";
      if (APPLIQUER) {
        product = await must<Product>("POST", `products/${productId}`, { default_price: old!.id });
        defaultChanged = true;
      }
    }

    lignes.push({
      formation: f.label,
      produit: productId,
      prix: `${m.nickname} (${priceId})`,
      montant: euros(m.amount),
      etat: label(state),
    });
  }

  lignes.splice(productLine, 0, {
    formation: f.label,
    produit: productId,
    prix: "Produit",
    montant: "",
    etat: label(productState === "inchangé" && defaultChanged ? "mis à jour" : productState),
  });
}

/** Recompte ce qui est réellement actif dans Stripe après écriture. */
async function verify(rows: { slug: string; price_online_cents: number | null; price_onsite_cents: number | null }[]) {
  let products = 0;
  let prices = 0;
  const problems: string[] = [];
  for (const f of rows) {
    const id = `mjform_${f.slug}`;
    const p = await getProduct(id);
    if (p?.active) products++;
    else problems.push(`${id} : produit absent ou archivé.`);
    const list = await must<{ data: Price[] }>("GET", "prices", { product: id, active: true, limit: 100 });
    prices += list.data.length;
    const byKey = new Map(list.data.map((x) => [x.lookup_key, x]));
    const online = byKey.get(`${id}_en_ligne`);
    const onsite = byKey.get(`${id}_presentiel`);
    if (online?.unit_amount !== f.price_online_cents) problems.push(`${id} : prix en ligne incorrect.`);
    if (onsite?.unit_amount !== f.price_onsite_cents) problems.push(`${id} : prix présentiel incorrect.`);
    if (p && online && p.default_price !== online.id) problems.push(`${id} : le prix par défaut n'est pas le prix en ligne.`);
    if (list.data.length !== 2) problems.push(`${id} : ${list.data.length} prix actifs au lieu de 2.`);
  }
  console.log(`\nVérification Stripe : ${products} produits actifs, ${prices} prix actifs (attendu : ${rows.length} et ${rows.length * 2}).`);
  if (problems.length) {
    for (const p of problems) console.log(`  ✖ ${p}`);
    process.exitCode = 1;
  } else console.log("  ✔ Montants identiques à la base, prix en ligne par défaut partout.");
}

function printTable(rows: Ligne[]) {
  const cols: (keyof Ligne)[] = ["formation", "produit", "prix", "montant", "etat"];
  const head: Ligne = { formation: "Formation", produit: "Produit", prix: "Prix", montant: "Montant", etat: "État" };
  const width = (c: keyof Ligne) => Math.max(...[head, ...rows].map((r) => r[c].length));
  const fmt = (r: Ligne) => cols.map((c) => r[c].padEnd(width(c))).join("  ");
  console.log(`\n${fmt(head)}\n${cols.map((c) => "─".repeat(width(c))).join("  ")}`);
  for (const r of rows) console.log(fmt(r));
}

async function main() {
  loadEnv();
  stripeKey = process.env.STRIPE_SECRET_KEY ?? "";
  if (!stripeKey) stop("STRIPE_SECRET_KEY manque dans .env.local (Stripe → Développeurs → Clés API).");

  const rows = await readFormations();
  const packs = await readPacks();
  const errors = [...compare(rows), ...comparePacks(packs)];
  if (errors.length) {
    console.error("\nLa base ne correspond pas au catalogue attendu, rien n'a été fait :");
    for (const e of errors) console.error(`  • ${e}`);
    process.exit(1);
  }
  console.log(`Base : ${rows.length} formations et ${packs.length} pack publiés, identiques au tableau.`);

  const live = await isLive();
  console.log(`Stripe : ${live ? "MODE RÉEL" : "mode test"} · ${APPLIQUER ? "écriture" : "SIMULATION (rien n'est écrit)"}`);
  if (live && APPLIQUER && !REEL) stop("Clé réelle détectée : ajoutez --reel pour écrire vraiment dans Stripe.");

  for (const f of rows) await syncFormation(formationItem(f));
  for (const p of packs) await syncFormation(packItem(p));
  printTable(lignes);

  const count = (e: string) => lignes.filter((l) => l.etat === e).length;
  console.log(
    `\n${APPLIQUER ? "Créés" : "À créer"} : ${count(label("créé"))} · ${APPLIQUER ? "mis à jour" : "à mettre à jour"} : ${count(label("mis à jour"))} · inchangés : ${count("inchangé")}`,
  );
  if (APPLIQUER) await verify([...rows, ...packs]);
  else console.log("\nSimulation terminée. Relancez avec --appliquer pour écrire.");
}

main().catch((e: unknown) => stop(e instanceof Error ? e.message : String(e)));

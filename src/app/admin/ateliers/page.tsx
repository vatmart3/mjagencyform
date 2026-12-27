import type { Metadata } from "next";
import Link from "next/link";
import { AdminForm } from "@/components/admin/AdminForm";
import { ConfirmButton } from "@/components/espace/ConfirmButton";
import { euro, longDate } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { createWorkshop, setWorkshopStatus } from "./actions";

export const metadata: Metadata = { title: "Ateliers à Sète · Back-office" };

const INPUT =
  "h-11 w-full rounded-xl bg-mist px-3.5 text-[16px] text-ink outline-none focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]";
const LABEL = "grid gap-1 text-[0.8125rem] font-medium text-ink-soft";
const CARD = "rounded-[var(--radius-card)] bg-white p-6 shadow-[var(--shadow-soft)]";
const STATUS: Record<string, string> = { brouillon: "Brouillon", publie: "Publié", annule: "Annulé", termine: "Terminé" };
const SLOTS: Record<string, string> = {
  "vendredi-apres-midi": "Vendredi après-midi",
  "vendredi-soir": "Vendredi soir",
  "lundi-soir": "Lundi soir, dès 19 h",
};
const when = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Europe/Paris" });

/** Heure de la requête (page dynamique du back-office). */
function nowMs() {
  return new Date().getTime();
}

type Workshop = {
  id: string;
  title: string;
  starts_at: string;
  capacity: number;
  price_cents: number;
  status: string;
  location_name: string;
  workshop_bookings: { id: string; user_id: string; status: string; hold_expires_at: string | null; confirmed_at: string | null }[];
};

export default async function AdminAteliersPage() {
  const supabase = await createClient();
  const [{ data: formations }, { data: list }, { data: wishes }] = await Promise.all([
    supabase.from("formations").select("id, title, number").eq("status", "publiee").not("number", "is", null).order("number"),
    supabase
      .from("workshops")
      .select("id, title, starts_at, capacity, price_cents, status, location_name, workshop_bookings(id, user_id, status, hold_expires_at, confirmed_at)")
      .order("starts_at", { ascending: false })
      .limit(60),
    supabase.from("creneaux_souhaites").select("creneau, email, created_at, formations(title)").order("created_at", { ascending: false }),
  ]);
  const workshops = (list ?? []) as unknown as Workshop[];

  // Noms des inscrits (lecture équipe).
  const ids = [...new Set(workshops.flatMap((w) => w.workshop_bookings.map((b) => b.user_id)))];
  const { data: people } = ids.length
    ? await supabase.from("profiles").select("id, first_name, last_name, email").in("id", ids)
    : { data: [] };
  const who = new Map(((people ?? []) as { id: string; first_name: string; last_name: string; email: string }[]).map((p) => [p.id, p]));

  // Places payées mais perdues (paiement arrivé après expiration, atelier complet) : à rembourser.
  const admin = createAdminClient();
  const { data: lost } = admin
    ? await admin
        .from("purchases")
        .select("id, amount_cents, paid_at, user_id, workshop_bookings!inner(status, workshops(title, starts_at))")
        .eq("kind", "atelier")
        .eq("status", "payee")
        .eq("workshop_bookings.status", "annulee")
    : { data: [] };

  const wishRows = (wishes ?? []) as unknown as { creneau: string; email: string; created_at: string; formations: { title: string } | null }[];
  const counts = Object.keys(SLOTS).map((k) => [k, wishRows.filter((w) => w.creneau === k).length] as const);
  const now = nowMs();

  return (
    <div className="grid gap-6 pt-6 sm:pt-10">
      <div>
        <Link href="/admin" className="text-[0.8125rem] font-medium text-blue hover:underline">
          Back-office
        </Link>
        <h1 className="mt-2 text-[2rem] leading-[1.1] font-semibold">Ateliers à Sète</h1>
        <p className="mt-2 max-w-xl text-[0.9375rem] text-muted">
          Une date publiée apparaît sur la page de sa formation, avec les places réellement restantes. Pendant un paiement, la place est gardée 30 minutes environ.
        </p>
      </div>

      {(lost ?? []).length > 0 && (
        <section className={`${CARD} shadow-[0_0_0_2px_var(--color-danger)]`}>
          <h2 className="text-[1.125rem] font-semibold">À rembourser</h2>
          <p className="mt-1 text-[0.875rem] text-muted">
            Ces personnes ont payé après la fin de leur réservation, alors que l’atelier était complet. Remboursez-les depuis Stripe : la page se met à jour seule.
          </p>
          <ul className="mt-3 grid gap-1 text-[0.875rem]">
            {(lost ?? []).map((l) => {
              const p = who.get(l.user_id as string);
              return (
                <li key={l.id as string}>
                  {p ? `${p.first_name} ${p.last_name} (${p.email})` : "Membre"} · {euro(l.amount_cents as number)}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className={CARD}>
        <h2 className="text-[1.125rem] font-semibold">Créer une date</h2>
        <AdminForm action={createWorkshop} submitLabel="Créer la date" className="mt-4">
          <label className={LABEL}>
            Formation
            <select name="formation" required className={INPUT} defaultValue="">
              <option value="" disabled>
                Choisir…
              </option>
              {((formations ?? []) as { id: string; title: string; number: number }[]).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.number}. {f.title}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={LABEL}>
              Date
              <input name="date" type="date" required className={INPUT} />
            </label>
            <label className={LABEL}>
              Heure (Paris)
              <input name="heure" type="time" required className={INPUT} />
            </label>
            <label className={LABEL}>
              Durée (minutes)
              <input name="duree" inputMode="numeric" required defaultValue="180" className={INPUT} />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={LABEL}>
              Places
              <input name="places" inputMode="numeric" required className={INPUT} />
            </label>
            <label className={LABEL}>
              Prix (€)
              <input name="prix" inputMode="decimal" required className={INPUT} />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={LABEL}>
              Lieu
              <input name="lieu" required defaultValue="Atelier MJ FORM, Sète" className={INPUT} />
            </label>
            <label className={LABEL}>
              Adresse
              <input name="adresse" defaultValue="54 rue Marceau, 34200 Sète" className={INPUT} />
            </label>
          </div>
          <label className="flex min-h-11 items-center gap-3 text-[0.9375rem] font-medium">
            <input type="checkbox" name="publier" value="oui" className="size-5 accent-[var(--color-blue)]" />
            Publier tout de suite (sinon : brouillon)
          </label>
        </AdminForm>
      </section>

      <section className={CARD}>
        <h2 className="text-[1.125rem] font-semibold">Les dates</h2>
        {workshops.length === 0 && <p className="mt-2 text-[0.9375rem] text-muted">Aucune date pour l’instant.</p>}
        <ul className="mt-3 grid gap-4">
          {workshops.map((w) => {
            const confirmed = w.workshop_bookings.filter((b) => b.status === "confirmee");
            const holds = w.workshop_bookings.filter((b) => b.status === "en_attente" && b.hold_expires_at && new Date(b.hold_expires_at).getTime() > now);
            const past = new Date(w.starts_at).getTime() < now;
            return (
              <li key={w.id} className="grid gap-2 rounded-2xl bg-mist p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <b className="text-[0.9375rem] first-letter:uppercase">{when.format(new Date(w.starts_at))}</b>
                  <span className="text-[0.8125rem] font-semibold text-ink-soft">
                    {STATUS[w.status] ?? w.status} · {confirmed.length}/{w.capacity} inscrits
                    {holds.length ? ` · ${holds.length} paiement${holds.length > 1 ? "s" : ""} en cours` : ""}
                  </span>
                </div>
                <p className="text-[0.875rem] text-muted">
                  {w.title} · {w.location_name} · {euro(w.price_cents)}
                </p>
                {confirmed.length > 0 && (
                  <ul className="grid gap-0.5 text-[0.875rem]">
                    {confirmed.map((b) => {
                      const p = who.get(b.user_id);
                      return (
                        <li key={b.id}>
                          {p ? `${p.first_name} ${p.last_name}` : "Membre"} <span className="text-muted">· {p?.email}</span>
                          {b.confirmed_at && <span className="text-faint"> · inscrit le {longDate(new Date(b.confirmed_at))}</span>}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {!past && (
                  <div className="flex flex-wrap gap-2">
                    {w.status !== "publie" && w.status !== "annule" && (
                      <form action={setWorkshopStatus.bind(null, w.id, "publie")}>
                        <button type="submit" className="inline-flex h-9 items-center rounded-full bg-blue px-3.5 text-[0.8125rem] font-semibold text-white">
                          Publier
                        </button>
                      </form>
                    )}
                    {w.status !== "annule" && (
                      <form action={setWorkshopStatus.bind(null, w.id, "annule")}>
                        <ConfirmButton
                          question={
                            confirmed.length
                              ? `Annuler cet atelier ? ${confirmed.length} inscrit(s) à prévenir et à rembourser depuis Stripe.`
                              : "Annuler cet atelier ?"
                          }
                          className="inline-flex h-9 items-center rounded-full bg-white px-3.5 text-[0.8125rem] font-semibold text-danger"
                        >
                          Annuler l’atelier
                        </ConfirmButton>
                      </form>
                    )}
                  </div>
                )}
                {w.status === "annule" && confirmed.length > 0 && (
                  <p className="text-[0.8125rem] font-semibold text-danger">
                    Atelier annulé : prévenez et remboursez les inscrits depuis Stripe (leur place se libère automatiquement).
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className={CARD}>
        <h2 className="text-[1.125rem] font-semibold">« Quel moment vous arrange ? »</h2>
        <p className="mt-1 text-[0.875rem] text-muted">Demandes laissées quand aucune date n’était prévue.</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-3">
          {counts.map(([k, n]) => (
            <li key={k} className="rounded-2xl bg-mist px-4 py-3">
              <b className="block text-[1.5rem] tabular-nums">{n}</b>
              <span className="text-[0.875rem] text-muted">{SLOTS[k]}</span>
            </li>
          ))}
        </ul>
        {wishRows.length > 0 && (
          <details className="mt-3">
            <summary className="cursor-pointer text-[0.875rem] font-semibold text-blue">Voir les emails</summary>
            <ul className="mt-2 grid gap-1 text-[0.875rem]">
              {wishRows.map((w) => (
                <li key={`${w.creneau}-${w.email}-${w.created_at}`} className="break-all">
                  {w.email} <span className="text-muted">· {SLOTS[w.creneau]}{w.formations ? ` · ${w.formations.title}` : ""}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </div>
  );
}

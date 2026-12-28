import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { euro } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { setReferralActive } from "./actions";

export const metadata: Metadata = { title: "Parrainage · Back-office" };

type Wallet = { signed_up: number; buyers: number; available_cents: number; pending_cents: number; used_cents: number };

/** Qui amène des clients, et ce que le parrainage coûte vraiment. */
export default async function AdminParrainagePage() {
  await requireAdmin();
  const admin = createAdminClient();
  const [settings, referred] = admin
    ? await Promise.all([
        admin.from("referral_settings").select("active, welcome_cents, reward_cents, hold_days").maybeSingle(),
        admin.from("profiles").select("referred_by").not("referred_by", "is", null),
      ])
    : [{ data: null }, { data: null }];
  const s = settings.data;
  const ids = [...new Set((referred.data ?? []).map((r) => r.referred_by as string))];
  const { data: people } = admin && ids.length ? await admin.from("profiles").select("id, first_name, last_name, email").in("id", ids) : { data: [] };
  const rows = (
    await Promise.all(
      (people ?? []).map(async (p) => {
        const { data } = await admin!.rpc("referral_wallet", { p_user: p.id }).maybeSingle<Wallet>();
        return data ? { ...p, ...data } : null;
      }),
    )
  )
    .filter((r) => r !== null)
    .sort((a, b) => b.buyers - a.buyers || b.signed_up - a.signed_up);

  return (
    <div className="pt-6 sm:pt-10">
      <Link href="/admin" className="text-[0.8125rem] font-medium text-blue hover:underline">
        Back-office
      </Link>
      <h1 className="mt-2 text-[2rem] leading-[1.1] font-semibold">Parrainage</h1>
      {s && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white px-5 py-4 shadow-[var(--shadow-soft)]">
          <p className="text-[0.9375rem]">
            <b className="font-semibold">{s.active ? "Actif" : "En pause"}</b>
            <span className="block text-muted">
              Filleul : {euro(s.welcome_cents)} de moins. Parrain : {euro(s.reward_cents)} après {s.hold_days} jours.
            </span>
          </p>
          <form action={setReferralActive.bind(null, !s.active)}>
            <button type="submit" className="h-11 rounded-full bg-mist px-5 text-[0.875rem] font-semibold transition hover:bg-[#ebebef]">
              {s.active ? "Mettre en pause" : "Relancer"}
            </button>
          </form>
        </div>
      )}
      <h2 className="mt-10 text-[1.125rem] font-semibold">Les parrains</h2>
      {rows.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-white px-5 py-4 text-[0.9375rem] text-muted shadow-[var(--shadow-soft)]">
          Personne n’a encore invité de commerçant.
        </p>
      ) : (
        <ul className="mt-3 grid gap-2">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 rounded-2xl bg-white px-5 py-3.5 text-[0.9375rem] shadow-[var(--shadow-soft)]">
              <span className="min-w-0">
                <b className="font-semibold">{[r.first_name, r.last_name].filter(Boolean).join(" ") || "Membre"}</b>
                <span className="block truncate text-muted">{r.email}</span>
              </span>
              <span className="text-muted sm:text-right">
                {r.signed_up} inscrit{r.signed_up > 1 ? "s" : ""} · {r.buyers} acheteur{r.buyers > 1 ? "s" : ""}
                <span className="block">
                  Disponible {euro(r.available_cents)} · en attente {euro(r.pending_cents)} · utilisé {euro(r.used_cents)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

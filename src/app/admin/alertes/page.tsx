import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmButton } from "@/components/espace/ConfirmButton";
import { longDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { deleteAlert, markAlert } from "./actions";

export const metadata: Metadata = { title: "Prévenez-moi · Back-office" };

type Row = {
  id: string;
  kind: "bientot" | "ouverture";
  email: string;
  created_at: string;
  prevenu_le: string | null;
  formations: { title: string; number: number | null } | null;
};

const KIND = { bientot: "Quand elle sera prête", ouverture: "À l’ouverture des achats" };

export default async function AdminAlertesPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("alertes")
    .select("id, kind, email, created_at, prevenu_le, formations(title, number)")
    .order("created_at", { ascending: false })
    .limit(1000);
  const list = (data ?? []) as unknown as Row[];

  // Regroupé par formation : on voit d'un coup d'œil laquelle est la plus attendue.
  const groups = new Map<string, { title: string; number: number | null; rows: Row[] }>();
  for (const r of list) {
    const key = r.formations?.title ?? "Formation supprimée";
    const g = groups.get(key) ?? { title: key, number: r.formations?.number ?? null, rows: [] };
    g.rows.push(r);
    groups.set(key, g);
  }
  const sorted = [...groups.values()].sort((a, b) => b.rows.length - a.rows.length);

  return (
    <div className="pt-6 sm:pt-10">
      <Link href="/admin" className="text-[0.8125rem] font-medium text-blue hover:underline">
        Back-office
      </Link>
      <h1 className="mt-2 text-[2rem] leading-[1.1] font-semibold">Prévenez-moi</h1>
      <p className="mt-2 max-w-xl text-[0.9375rem] text-muted">
        Les personnes qui ont demandé un email, avec leur accord. Écrivez-leur une seule fois, puis cochez « Prévenu ».
      </p>
      {sorted.length === 0 && (
        <p className="mt-8 rounded-2xl bg-white px-5 py-4 text-[0.9375rem] text-muted shadow-[var(--shadow-soft)]">
          Aucune demande pour l’instant.
        </p>
      )}
      <div className="mt-8 grid gap-4">
        {sorted.map((g) => (
          <section key={g.title} className="rounded-2xl bg-white px-5 py-4 shadow-[var(--shadow-soft)]">
            <h2 className="flex flex-wrap items-baseline justify-between gap-2 text-[1.0625rem] font-semibold">
              <span>
                {g.number != null && <span className="text-blue">Formation {g.number} · </span>}
                {g.title}
              </span>
              <span className="text-[0.875rem] font-medium text-muted tabular-nums">
                {g.rows.length} demande{g.rows.length > 1 ? "s" : ""} · {g.rows.filter((r) => !r.prevenu_le).length} à prévenir
              </span>
            </h2>
            <ul className="mt-3 grid divide-y divide-[#f0f0f3]">
              {g.rows.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-[0.875rem]">
                  <span className="min-w-0 flex-1 break-all font-medium">{r.email}</span>
                  <span className="text-muted">
                    {KIND[r.kind]} · {longDate(new Date(r.created_at))}
                  </span>
                  <form action={markAlert.bind(null, r.id, !r.prevenu_le)}>
                    <button
                      type="submit"
                      className={`inline-flex h-9 items-center rounded-full px-3.5 text-[0.8125rem] font-semibold ${
                        r.prevenu_le ? "bg-[#e9f7ee] text-[#16653a]" : "bg-mist text-ink"
                      }`}
                    >
                      {r.prevenu_le ? "Prévenu" : "Marquer prévenu"}
                    </button>
                  </form>
                  <form action={deleteAlert.bind(null, r.id)}>
                    <ConfirmButton question="Supprimer cette demande ?" className="inline-flex h-9 items-center rounded-full px-3 text-[0.8125rem] font-semibold text-danger hover:bg-mist">
                      Supprimer
                    </ConfirmButton>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

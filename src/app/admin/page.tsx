import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Back-office" };

export default async function AdminPage() {
  const supabase = await createClient();
  const [{ count: members }, { count: formations }, { data: workshops }] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("formations").select("id", { count: "exact", head: true }),
    supabase
      .from("workshops")
      .select("id, title, starts_at, capacity")
      .gte("starts_at", new Date().toISOString())
      .order("starts_at")
      .limit(3),
  ]);

  return (
    <div className="pt-6 sm:pt-12">
      <p className="text-[0.8125rem] font-medium text-blue">Back-office</p>
      <h1 className="mt-2 text-[2.25rem] leading-[1.08] font-semibold sm:text-[3rem]">Accès admin vérifié.</h1>
      <p className="mt-4 max-w-xl text-[1rem] leading-relaxed text-muted">
        Cette page n&apos;est visible que des comptes admin. Le back-office complet (contenus, membres,
        ateliers) arrive à l&apos;étape 3.
      </p>
      <Link
        href="/admin/formations"
        className="mt-6 inline-flex h-11 items-center rounded-full bg-blue px-5 text-[0.875rem] font-semibold text-white transition hover:bg-blue-hover"
      >
        Gérer les formations
      </Link>
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        <Stat label="Membres inscrits" value={members ?? 0} />
        <Stat label="Formations" value={formations ?? 0} />
        <Stat label="Ateliers à venir" value={workshops?.length ?? 0} />
      </div>
      {workshops && workshops.length > 0 && (
        <ul className="mt-6 space-y-2">
          {workshops.map((w) => (
            <li key={w.id} className="rounded-2xl bg-white px-5 py-4 text-[0.9375rem] shadow-[var(--shadow-soft)]">
              <span className="font-medium">{w.title}</span>{" "}
              <span className="text-muted">
                —{" "}
                {new Intl.DateTimeFormat("fr-FR", {
                  dateStyle: "full",
                  timeStyle: "short",
                  timeZone: "Europe/Paris",
                }).format(new Date(w.starts_at))}{" "}
                · {w.capacity} places
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[var(--radius-card)] bg-white p-6 shadow-[var(--shadow-soft)]">
      <p className="text-[0.8125rem] text-muted">{label}</p>
      <p className="mt-2 font-display text-[2.25rem] font-semibold tracking-tight">{value}</p>
    </div>
  );
}

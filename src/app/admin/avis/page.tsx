import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmButton } from "@/components/espace/ConfirmButton";
import { longDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { deleteReview, setReviewPublished } from "./actions";

export const metadata: Metadata = { title: "Avis · Back-office" };

type Row = {
  id: string;
  prenom: string;
  metier: string | null;
  ville: string | null;
  texte: string;
  accord_publication: boolean;
  publie: boolean;
  created_at: string;
  formations: { title: string } | null;
};

export default async function AdminAvisPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("avis")
    .select("id, prenom, metier, ville, texte, accord_publication, publie, created_at, formations(title)")
    .order("created_at", { ascending: false });
  const list = (data ?? []) as unknown as Row[];
  const waiting = list.filter((r) => !r.publie);

  return (
    <div className="pt-6 sm:pt-10">
      <Link href="/admin" className="text-[0.8125rem] font-medium text-blue hover:underline">
        Back-office
      </Link>
      <h1 className="mt-2 text-[2rem] leading-[1.1] font-semibold">Avis</h1>
      <p className="mt-2 max-w-xl text-[0.9375rem] text-muted">
        Un avis n’apparaît sur le site qu’une fois publié ici, et seulement si son auteur l’a accepté. {waiting.length} en
        attente.
      </p>
      {list.length === 0 && (
        <p className="mt-8 rounded-2xl bg-white px-5 py-4 text-[0.9375rem] text-muted shadow-[var(--shadow-soft)]">
          Aucun avis pour l’instant. Le formulaire est proposé à la fin de chaque formation.
        </p>
      )}
      <ul className="mt-8 grid gap-3">
        {list.map((r) => (
          <li key={r.id} className="grid gap-3 rounded-2xl bg-white px-5 py-4 shadow-[var(--shadow-soft)]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[0.8125rem] text-muted">
              <span>
                <b className="text-ink">{r.prenom}</b>
                {[r.metier, r.ville].filter(Boolean).length > 0 && ` · ${[r.metier, r.ville].filter(Boolean).join(", ")}`} ·{" "}
                {r.formations?.title ?? "Formation supprimée"} · {longDate(new Date(r.created_at))}
              </span>
              <span
                className={`rounded-full px-2.5 py-1 text-[0.75rem] font-semibold ${
                  r.publie ? "bg-[#e9f7ee] text-[#16653a]" : "bg-mist text-ink-soft"
                }`}
              >
                {r.publie ? "Publié" : "En attente"}
              </span>
            </div>
            <p className="text-[0.9375rem] whitespace-pre-line">« {r.texte} »</p>
            <div className="flex flex-wrap items-center gap-2">
              {r.accord_publication ? (
                <form action={setReviewPublished.bind(null, r.id, !r.publie)}>
                  <button
                    type="submit"
                    className={`inline-flex h-10 items-center rounded-full px-4 text-[0.8125rem] font-semibold transition active:scale-[0.97] ${
                      r.publie ? "bg-mist text-ink" : "bg-blue text-white"
                    }`}
                  >
                    {r.publie ? "Retirer du site" : "Publier"}
                  </button>
                </form>
              ) : (
                <span className="text-[0.8125rem] text-muted">L’auteur n’a pas accepté la publication : avis privé.</span>
              )}
              <form action={deleteReview.bind(null, r.id)}>
                <ConfirmButton question="Supprimer cet avis ?" className="inline-flex h-10 items-center rounded-full px-4 text-[0.8125rem] font-semibold text-danger hover:bg-mist">
                  Supprimer
                </ConfirmButton>
              </form>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

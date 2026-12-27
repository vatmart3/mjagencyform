import type { PublicReview } from "@/lib/avis";
import { BOX } from "@/components/espace/styles";

/** Avis publiés. Rien du tout s'il n'y en a pas : on n'affiche jamais un bloc vide ni un avis inventé. */
export function Reviews({ reviews, title = "Ils l’ont suivie" }: { reviews: PublicReview[]; title?: string }) {
  if (reviews.length === 0) return null;
  return (
    <section aria-labelledby="avis" className="grid gap-3">
      <h2 id="avis" className="text-[20px] font-semibold">
        {title}
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {reviews.map((r) => (
          <li key={r.id} className={`${BOX} grid gap-2 p-5`}>
            <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink-soft">« {r.texte} »</p>
            <p className="text-[13px] font-semibold text-ink">
              {r.prenom}
              {[r.metier, r.ville].filter(Boolean).length > 0 && (
                <span className="font-normal text-faint"> · {[r.metier, r.ville].filter(Boolean).join(", ")}</span>
              )}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

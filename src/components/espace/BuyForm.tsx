import Link from "next/link";
import { startCheckout } from "@/app/(espace)/classe/actions";
import { BTN } from "@/components/espace/styles";

/**
 * Bouton d'achat d'une formation, précédé de la case obligatoire :
 * acceptation des CGV et demande d'accès immédiat, qui vaut renonciation
 * au droit de rétractation (article L221-28, 13°, du Code de la
 * consommation). Le navigateur bloque l'envoi tant qu'elle n'est pas
 * cochée, et le serveur la revérifie (startCheckout).
 */
export function BuyForm({
  slug,
  label,
  onMist = false,
  className = "",
}: {
  slug: string;
  label: string;
  /** Posé sur un fond gris : la case passe sur fond blanc. */
  onMist?: boolean;
  className?: string;
}) {
  return (
    <form action={startCheckout.bind(null, slug)} className={`grid gap-3 text-left ${className}`}>
      <label
        className={`flex cursor-pointer items-start gap-3 rounded-2xl px-4 py-3 text-[13px] leading-snug text-ink-soft ${onMist ? "bg-white" : "bg-mist"}`}
      >
        <input
          type="checkbox"
          name="accord"
          value="oui"
          required
          className="mt-px size-5 shrink-0 cursor-pointer accent-[#0071e3]"
        />
        <span>
          J’accepte les{" "}
          <Link href="/cgv" target="_blank" className="font-medium text-blue underline-offset-2 hover:underline">
            conditions générales de vente
          </Link>{" "}
          et je demande l’accès immédiat à la formation : je reconnais renoncer ainsi à mon droit de rétractation.
        </span>
      </label>
      <button type="submit" className={`${BTN} w-full`}>
        {label}
      </button>
    </form>
  );
}

import Link from "next/link";
import { startCheckout } from "@/app/(espace)/classe/achat";
import { BTN } from "@/components/espace/styles";

/**
 * Bouton d'achat, précédé de la case obligatoire. En ligne : acceptation
 * des CGV et demande d'accès immédiat, qui vaut renonciation au droit de
 * rétractation (article L221-28, 13°, du Code de la consommation). Atelier :
 * acceptation des CGV. Le navigateur bloque l'envoi tant que la case n'est
 * pas cochée, et le serveur la revérifie.
 */
export function BuyForm({
  slug,
  action,
  label,
  kind = "online",
  onMist = false,
  className = "",
}: {
  slug?: string;
  /** Action serveur déjà liée (pack, atelier). Par défaut : achat de la formation `slug`. */
  action?: (fd: FormData) => Promise<void>;
  label: string;
  kind?: "online" | "workshop";
  /** Posé sur un fond gris : la case passe sur fond blanc. */
  onMist?: boolean;
  className?: string;
}) {
  const act = action ?? startCheckout.bind(null, slug ?? "");
  return (
    <form action={act} className={`grid gap-3 text-left ${className}`}>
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
          </Link>
          {kind === "online"
            ? " et je demande l’accès immédiat à la formation : je reconnais renoncer ainsi à mon droit de rétractation."
            : "."}
        </span>
      </label>
      <button type="submit" className={`${BTN} w-full`}>
        {label}
      </button>
    </form>
  );
}

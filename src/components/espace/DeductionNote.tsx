import { Icon } from "@/components/espace/Icon";
import { euro } from "@/lib/format";
import type { Deduction } from "@/lib/parrainage";

/** « 79 € − 10 € de parrainage = 69 € », au-dessus du bouton d'achat. Rien s'il n'y a rien à déduire. */
export function DeductionNote({ d, onMist = false }: { d: Deduction; onMist?: boolean }) {
  if (d.total === 0) return null;
  return (
    <p className={`flex items-start gap-2.5 rounded-2xl px-4 py-3 text-left text-[14px] text-ink-soft ${onMist ? "bg-white" : "bg-blue-soft"}`}>
      <Icon name="check" size={18} className="mt-0.5 flex-none text-blue" />
      <span>
        {d.welcome > 0 && <span className="block">Invitation d’un membre : − {euro(d.welcome)}</span>}
        {d.credit > 0 && <span className="block">Votre cagnotte de parrainage : − {euro(d.credit)}</span>}
        <b className="block font-semibold text-ink">
          Vous payez {euro(d.toPay)} <span className="font-normal text-muted">au lieu de {euro(d.price)}</span>
        </b>
      </span>
    </p>
  );
}

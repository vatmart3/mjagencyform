"use client";

import { useId, useState } from "react";

const FIELD =
  "mt-1 h-11 w-full rounded-xl bg-white px-3.5 text-[16px] text-ink tabular-nums outline-none focus:shadow-[0_0_0_2px_var(--color-blue)]";

/**
 * Petit calcul fait par le visiteur, avec SES chiffres : ce que vaut une
 * heure de son temps, et le temps qu'il pense gagner. Aucun gain promis :
 * sans réponse, aucun résultat n'est affiché.
 */
export function PriceCalculator({ priceCents }: { priceCents: number }) {
  const id = useId();
  const [rate, setRate] = useState("");
  const [minutes, setMinutes] = useState("");
  const r = Number(rate.replace(",", "."));
  const m = Number(minutes.replace(",", "."));
  const valid = r > 0 && m > 0 && r < 10000 && m < 10000;
  const weekly = valid ? (r * m) / 60 : 0;
  const weeks = valid ? Math.ceil(priceCents / 100 / weekly) : 0;
  const eur = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 0 });

  return (
    <div className="grid gap-3 rounded-2xl bg-mist p-4">
      <p className="text-[14px] font-semibold text-ink">Faites le calcul avec vos chiffres</p>
      <div className="grid grid-cols-2 gap-3">
        <label htmlFor={`${id}-r`} className="text-[13px] font-medium text-ink-soft">
          Votre heure vaut (€)
          <input id={`${id}-r`} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="ex. 30" className={FIELD} />
        </label>
        <label htmlFor={`${id}-m`} className="text-[13px] font-medium text-ink-soft">
          Temps gagné par semaine (min)
          <input id={`${id}-m`} inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="ex. 60" className={FIELD} />
        </label>
      </div>
      <p aria-live="polite" className="min-h-[2.6em] text-[14px] leading-snug text-ink-soft">
        {valid
          ? `Ce temps vaut ${eur(weekly)} € par semaine pour vous : la formation serait remboursée en ${weeks} semaine${weeks > 1 ? "s" : ""}.`
          : "Vos chiffres restent sur votre écran. On ne promet aucun gain : c’est à vous d’estimer."}
      </p>
    </div>
  );
}

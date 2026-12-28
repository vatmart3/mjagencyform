"use client";

import { useActionState } from "react";
import { fillCatalogue, type FillState } from "./actions";

export function FillCatalogue() {
  const [state, action, pending] = useActionState<FillState>(fillCatalogue, null);
  return (
    <form action={action} className="grid justify-items-start gap-3">
      <button
        type="submit"
        disabled={pending}
        className="min-h-12 rounded-full bg-blue px-6 text-[0.9375rem] font-semibold text-white transition hover:bg-blue-deep disabled:opacity-60"
      >
        {pending ? "Envoi en cours…" : "Envoyer le catalogue dans Stripe"}
      </button>
      {state && (
        <p
          role="status"
          className={`rounded-2xl px-4 py-3 text-[0.9375rem] ${state.ok ? "bg-[#e9f7ee] text-[#16653a]" : "bg-[#fdecec] text-danger"}`}
        >
          {state.message} Créés : {state.created} · mis à jour : {state.updated} · déjà bons : {state.same}.
        </p>
      )}
    </form>
  );
}

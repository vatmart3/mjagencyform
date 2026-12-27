"use client";

import { useActionState } from "react";
import type { ActionState } from "@/lib/action-state";
import { submitReview } from "@/app/(espace)/classe/actions";
import { BTN } from "@/components/espace/styles";

const idle: ActionState = { status: "idle" };
const FIELD =
  "mt-1 h-11 w-full rounded-xl bg-mist px-3.5 text-[15px] text-ink outline-none placeholder:text-faint focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]";

/** Formulaire d'avis, proposé à la fin d'une formation. */
export function ReviewForm({ slug, firstName }: { slug: string; firstName: string }) {
  const [state, action, pending] = useActionState(submitReview.bind(null, slug), idle);
  if (state.status === "success") {
    return (
      <p role="status" className="rounded-2xl bg-[#e9f7ee] px-4 py-3 text-[14px] text-[#16653a]">
        {state.message}
      </p>
    );
  }
  return (
    <form action={action} className="grid gap-3">
      <label className="text-[13px] font-semibold text-ink-soft">
        Votre avis
        <textarea
          name="texte"
          required
          minLength={10}
          maxLength={1200}
          rows={4}
          placeholder="Ce que la formation a changé pour vous, en quelques mots."
          className={`${FIELD} h-auto py-2.5 leading-relaxed`}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-[13px] font-semibold text-ink-soft">
          Prénom
          <input name="prenom" required maxLength={80} defaultValue={firstName} className={FIELD} />
        </label>
        <label className="text-[13px] font-semibold text-ink-soft">
          Métier
          <input name="metier" maxLength={80} placeholder="Fleuriste" className={FIELD} />
        </label>
        <label className="text-[13px] font-semibold text-ink-soft">
          Ville
          <input name="ville" maxLength={80} placeholder="Sète" className={FIELD} />
        </label>
      </div>
      <label className="flex items-start gap-3 text-[14px] text-ink-soft">
        <input type="checkbox" name="accord" value="oui" className="mt-0.5 size-5 flex-none accent-[var(--color-blue)]" />
        J’accepte que mon avis soit publié sur MJ FORM avec mon prénom, mon métier et ma ville.
      </label>
      {state.status === "error" && (
        <p role="alert" className="text-[13px] text-danger">
          {state.message}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${BTN} w-full sm:w-auto sm:justify-self-start`}>
        Envoyer mon avis
      </button>
    </form>
  );
}

"use client";

import { useActionState, useId } from "react";
import type { ActionState } from "@/lib/action-state";
import { requestSlot } from "@/app/(espace)/classe/achat";

const idle: ActionState = { status: "idle" };
const SLOTS = [
  ["vendredi-apres-midi", "Vendredi après-midi"],
  ["vendredi-soir", "Vendredi soir"],
  ["lundi-soir", "Lundi soir, dès 19 h"],
] as const;

/** Aucune date prévue : « Quel moment vous arrange ? » + email. */
export function SlotWishForm({ slug, email = "" }: { slug: string; email?: string }) {
  const [state, action, pending] = useActionState(requestSlot.bind(null, slug), idle);
  const id = useId();
  if (state.status === "success") {
    return (
      <p role="status" className="rounded-2xl bg-[#e9f7ee] px-4 py-3 text-[14px] text-[#16653a]">
        {state.message}
      </p>
    );
  }
  return (
    <form action={action} className="grid gap-3">
      <input type="text" name="site" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-[14px] font-semibold text-ink">Quel moment vous arrange ?</legend>
        {SLOTS.map(([value, label]) => (
          <label
            key={value}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-mist px-3.5 text-[15px] has-[:checked]:bg-blue-soft has-[:checked]:font-semibold"
          >
            <input type="radio" name="creneau" value={value} required className="size-4 accent-[var(--color-blue)]" />
            {label}
          </label>
        ))}
      </fieldset>
      <label htmlFor={`${id}-email`} className="sr-only">
        Votre email
      </label>
      <input
        id={`${id}-email`}
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        required
        defaultValue={email}
        placeholder="vous@votrecommerce.fr"
        className="h-11 w-full rounded-xl bg-mist px-3.5 text-[15px] outline-none placeholder:text-faint focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]"
      />
      <label className="flex items-start gap-2.5 text-[13px] text-muted">
        <input type="checkbox" name="accord" value="oui" required className="mt-0.5 size-4 flex-none accent-[var(--color-blue)]" />
        J’accepte que MJ FORM m’écrive quand une date est fixée.
      </label>
      {state.status === "error" && (
        <p role="alert" className="text-[13px] text-danger">
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-5 text-[14px] font-semibold text-white transition active:scale-[0.97] disabled:opacity-60"
      >
        Prévenez-moi
      </button>
    </form>
  );
}

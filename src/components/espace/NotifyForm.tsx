"use client";

import { useActionState, useId } from "react";
import type { ActionState } from "@/lib/action-state";
import { requestAlert } from "@/app/(espace)/classe/alertes";

const idle: ActionState = { status: "idle" };

/** « Prévenez-moi » : email + case de consentement (décochée). */
export function NotifyForm({
  slug,
  kind,
  email = "",
  label = "Prévenez-moi",
  compact = false,
}: {
  slug: string;
  kind: "bientot" | "ouverture";
  email?: string;
  label?: string;
  compact?: boolean;
}) {
  const [state, action, pending] = useActionState(requestAlert.bind(null, slug, kind), idle);
  const id = useId();
  if (state.status === "success") {
    return (
      <p role="status" className="rounded-2xl bg-[#e9f7ee] px-4 py-3 text-[14px] text-[#16653a]">
        {state.message}
      </p>
    );
  }
  return (
    <form action={action} className="grid gap-2.5">
      <input type="text" name="site" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className={compact ? "flex flex-wrap gap-2" : "grid gap-2"}>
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
          className="h-11 min-w-0 flex-1 rounded-xl bg-mist px-3.5 text-[15px] text-ink outline-none placeholder:text-faint focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]"
        />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-5 text-[14px] font-semibold whitespace-nowrap text-white transition active:scale-[0.97] disabled:opacity-60"
        >
          {label}
        </button>
      </div>
      <label className="flex items-start gap-2.5 text-[13px] text-muted">
        <input type="checkbox" name="accord" value="oui" required className="mt-0.5 size-4 flex-none accent-[var(--color-blue)]" />
        J’accepte de recevoir un seul email de MJ FORM à ce sujet.
      </label>
      {state.status === "error" && (
        <p role="alert" className="text-[13px] text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}

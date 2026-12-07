"use client";

import { useActionState, type ReactNode } from "react";
import type { ActionState } from "@/lib/action-state";

/** Formulaire du back-office : champs rendus côté serveur, retour d'état sous le bouton. */
export function AdminForm({
  action,
  children,
  submitLabel = "Enregistrer",
  className = "",
}: {
  action: (state: ActionState, fd: FormData) => Promise<ActionState>;
  children: ReactNode;
  submitLabel?: string;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" });
  return (
    <form action={formAction} className={`grid gap-3 ${className}`}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center justify-center rounded-full bg-blue px-5 text-[14px] font-semibold text-white transition hover:bg-blue-hover active:scale-[0.97] disabled:opacity-60"
        >
          {pending ? "Enregistrement…" : submitLabel}
        </button>
        <span
          aria-live="polite"
          className={`text-[13px] ${state.status === "error" ? "font-semibold text-danger" : "text-[#16653a]"}`}
        >
          {state.message}
        </span>
      </div>
    </form>
  );
}

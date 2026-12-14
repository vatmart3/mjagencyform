"use client";

import { useActionState } from "react";
import { updateIdentity } from "@/app/(espace)/profil/actions";
import type { ActionState } from "@/lib/action-state";

/** Prénom, nom et entreprise du membre. L'email ne se change pas ici. */
export function IdentityForm({
  firstName,
  lastName,
  company,
  email,
}: {
  firstName: string;
  lastName: string;
  company: string;
  email: string;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateIdentity, { status: "idle" });
  const label = "grid gap-1.5 text-[13px] font-semibold text-muted";
  const field =
    "h-11 w-full rounded-[14px] bg-mist px-4 text-[16px] font-normal text-ink outline-none focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)] sm:text-[15px]";

  return (
    <form action={action} className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          Prénom
          <input name="first_name" defaultValue={firstName} required maxLength={80} autoComplete="given-name" className={field} />
        </label>
        <label className={label}>
          Nom
          <input name="last_name" defaultValue={lastName} required maxLength={80} autoComplete="family-name" className={field} />
        </label>
      </div>
      <label className={label}>
        Entreprise <span className="font-normal text-faint">(facultatif, jamais affichée aux autres membres)</span>
        <input name="company" defaultValue={company} maxLength={160} autoComplete="organization" className={field} />
      </label>
      <div className={label}>
        Email
        <p className="flex h-11 items-center rounded-[14px] bg-mist/60 px-4 text-[15px] font-normal text-muted">
          <span className="truncate">{email}</span>
        </p>
      </div>
      <div className="flex items-center justify-end gap-3">
        {state.status !== "idle" && (
          <span
            role={state.status === "error" ? "alert" : "status"}
            className={`text-[13px] ${state.status === "error" ? "text-danger" : "text-muted"}`}
          >
            {state.message}
          </span>
        )}
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-full bg-blue px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-blue)] transition hover:bg-blue-hover active:scale-[0.97] disabled:opacity-60"
        >
          {pending ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}

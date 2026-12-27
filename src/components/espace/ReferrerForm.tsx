"use client";

import { useActionState } from "react";
import type { ActionState } from "@/lib/action-state";
import { saveReferrer } from "@/app/(espace)/profil/actions";

const idle: ActionState = { status: "idle" };

/** Code de parrainage saisi après l'inscription. */
export function ReferrerForm() {
  const [state, action, pending] = useActionState(saveReferrer, idle);
  if (state.status === "success") {
    return (
      <p role="status" className="rounded-2xl bg-[#e9f7ee] px-4 py-3 text-[14px] text-[#16653a]">
        {state.message}
      </p>
    );
  }
  return (
    <form action={action} className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Code de parrainage</span>
          <input
            name="code"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="Ex. LEA-7K2P"
            maxLength={20}
            className="h-11 w-full min-w-[160px] rounded-xl bg-mist px-3.5 text-[15px] text-ink outline-none placeholder:text-faint focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center rounded-full bg-ink px-5 text-[14px] font-semibold text-white transition active:scale-[0.97] disabled:opacity-60"
        >
          Enregistrer
        </button>
      </div>
      {state.status === "error" && (
        <p role="alert" className="text-[13px] text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}

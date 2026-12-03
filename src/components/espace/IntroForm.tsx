"use client";

import { useActionState, useState } from "react";
import { updateIntro } from "@/app/(espace)/membres/actions";
import type { ActionState } from "@/lib/action-state";

/** « Votre présentation » : métier + quelques mots, visibles des membres. */
export function IntroForm({ headline, bio }: { headline: string; bio: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateIntro, { status: "idle" });
  const [count, setCount] = useState(bio.length);
  const field =
    "w-full rounded-[14px] bg-mist px-4 text-[15px] outline-none focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]";

  return (
    <form action={action} className="grid gap-3">
      <label className="grid gap-1.5 text-[13px] font-semibold text-muted">
        Votre métier
        <input
          name="headline"
          defaultValue={headline}
          maxLength={80}
          placeholder="Fleuriste · Sète"
          className={`${field} h-11 font-normal text-ink`}
        />
      </label>
      <label className="grid gap-1.5 text-[13px] font-semibold text-muted">
        <span className="flex justify-between">
          Quelques mots sur vous
          <span className="font-normal tabular-nums">{count}/280</span>
        </span>
        <textarea
          name="bio"
          defaultValue={bio}
          maxLength={280}
          rows={3}
          onChange={(e) => setCount(e.target.value.length)}
          placeholder="Votre commerce, ce que vous aimeriez faire avec l’IA…"
          className={`${field} resize-y py-3 font-normal leading-snug text-ink`}
        />
      </label>
      <div className="flex items-center justify-end gap-3">
        {state.status !== "idle" && (
          <span role={state.status === "error" ? "alert" : "status"} className={`text-[13px] ${state.status === "error" ? "text-danger" : "text-muted"}`}>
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

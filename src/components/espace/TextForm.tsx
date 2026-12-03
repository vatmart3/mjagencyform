"use client";

import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/lib/action-state";

/**
 * Petit formulaire d'une seule zone de texte, branché sur une action
 * serveur (notes, questions, réponses, présentation…).
 */
export function TextForm({
  action,
  name,
  label,
  placeholder,
  maxLength,
  submitLabel,
  pendingLabel = "Envoi…",
  defaultValue,
  rows = 1,
  reset = true,
  layout = "inline",
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  name: string;
  label: string;
  placeholder?: string;
  maxLength: number;
  submitLabel: string;
  pendingLabel?: string;
  defaultValue?: string;
  rows?: number;
  reset?: boolean;
  layout?: "inline" | "stacked";
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, { status: "idle" });
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (reset && state.status === "success") formRef.current?.reset();
  }, [reset, state.nonce, state.status]);

  const field =
    "w-full resize-y rounded-[14px] bg-mist px-4 py-3 text-[15px] leading-snug outline-none [field-sizing:content] focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]";

  return (
    <form ref={formRef} action={formAction} className="grid gap-2">
      <div className={layout === "inline" ? "flex items-start gap-2.5" : "grid gap-2.5"}>
        <textarea
          name={name}
          required={reset}
          maxLength={maxLength}
          rows={rows}
          defaultValue={defaultValue}
          placeholder={placeholder}
          aria-label={label}
          className={`${field} ${layout === "inline" ? "min-h-[46px] flex-1" : "min-h-[140px]"}`}
        />
        <div className={layout === "stacked" ? "flex items-center justify-end gap-3" : ""}>
          {layout === "stacked" && state.status === "success" && state.message && (
            <span role="status" className="text-[13px] text-muted">
              {state.message}
            </span>
          )}
          <button
            type="submit"
            disabled={pending}
            className="h-[46px] flex-none rounded-full bg-blue px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-blue)] transition hover:bg-blue-hover active:scale-[0.97] disabled:opacity-60"
          >
            {pending ? pendingLabel : submitLabel}
          </button>
        </div>
      </div>
      {state.status === "error" && (
        <p role="alert" className="text-[14px] text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}

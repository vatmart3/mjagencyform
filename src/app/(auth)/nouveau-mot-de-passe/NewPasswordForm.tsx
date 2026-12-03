"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { type FormState, updatePassword } from "../actions";

const idle: FormState = { status: "idle" };

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, idle);
  return (
    <form action={action} className="mt-8 space-y-5" noValidate>
      <div data-intro>
        <Field
          label="Nouveau mot de passe"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          error={state.fieldErrors?.password}
          hint="8 caractères minimum, avec au moins une lettre et un chiffre."
        />
      </div>
      <div data-intro>
        <Field
          label="Confirmez-le"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          error={state.fieldErrors?.confirm}
        />
      </div>
      {state.status === "error" && state.message && <Notice tone="error">{state.message}</Notice>}
      <div data-intro>
        <SubmitButton pending={pending}>Enregistrer</SubmitButton>
      </div>
    </form>
  );
}

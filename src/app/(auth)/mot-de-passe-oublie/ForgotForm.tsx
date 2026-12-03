"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { type FormState, requestPasswordReset } from "../actions";

const idle: FormState = { status: "idle" };

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, idle);
  return (
    <form action={action} className="mt-8 space-y-5" noValidate>
      <div data-intro>
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          placeholder="vous@votrecommerce.fr"
          defaultValue={state.values?.email}
          error={state.fieldErrors?.email}
        />
      </div>
      {state.message && <Notice tone={state.status === "error" ? "error" : "success"}>{state.message}</Notice>}
      <div data-intro>
        <SubmitButton pending={pending}>Envoyer le lien</SubmitButton>
      </div>
    </form>
  );
}

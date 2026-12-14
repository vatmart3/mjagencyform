"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Field } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { type FormState, resendConfirmation, sendMagicLink, signInWithPassword } from "../actions";

const idle: FormState = { status: "idle" };

export function LoginForm({ suite }: { suite: string }) {
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [pwState, pwAction, pwPending] = useActionState(signInWithPassword, idle);
  const [mlState, mlAction, mlPending] = useActionState(sendMagicLink, idle);
  const [rsState, rsAction, rsPending] = useActionState(resendConfirmation, idle);
  // Champ contrôlé : l'email saisi survit à une erreur (React vide les
  // champs non contrôlés après l'envoi) et passe d'un onglet à l'autre.
  const [email, setEmail] = useState("");

  const pill = (active: boolean) =>
    `relative z-10 min-h-11 flex-1 rounded-full py-2 text-[0.8125rem] font-semibold transition-colors duration-200 ${
      active ? "text-ink" : "text-muted hover:text-ink"
    }`;

  return (
    <div className="mt-8">
      {/* Sélecteur de méthode : une pastille blanche glisse sous l'option active. */}
      <div data-intro role="tablist" aria-label="Méthode de connexion" className="relative flex rounded-full bg-mist p-1">
        <span
          aria-hidden="true"
          className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.08),0_4px_12px_-4px_rgb(0_0_0/0.1)] transition-transform duration-500 ease-[var(--ease-out-expo)]"
          style={{ transform: mode === "magic" ? "translateX(100%)" : "translateX(0)" }}
        />
        <button type="button" role="tab" aria-selected={mode === "password"} className={pill(mode === "password")} onClick={() => setMode("password")}>
          Mot de passe
        </button>
        <button type="button" role="tab" aria-selected={mode === "magic"} className={pill(mode === "magic")} onClick={() => setMode("magic")}>
          Lien par email
        </button>
      </div>

      {mode === "password" ? (
        <form action={pwAction} className="mt-6 space-y-5" noValidate>
          <input type="hidden" name="suite" value={suite} />
          <div data-intro>
            <Field
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              placeholder="vous@votrecommerce.fr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={pwState.fieldErrors?.email}
            />
          </div>
          <div data-intro>
            <Field
              label="Mot de passe"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              error={pwState.fieldErrors?.password}
              aside={
                <Link href="/mot-de-passe-oublie" className="-my-3 inline-block py-3 text-[0.8125rem] text-blue underline-offset-4 hover:underline">
                  Oublié ?
                </Link>
              }
            />
          </div>

          {pwState.status === "error" && pwState.message && (
            <Notice tone="error">
              {pwState.message}
              {pwState.canResend && (
                <span className="mt-2 block">
                  <button
                    type="submit"
                    formAction={rsAction}
                    formNoValidate
                    disabled={rsPending}
                    className="font-semibold underline underline-offset-4"
                  >
                    {rsPending ? "Envoi…" : "Me renvoyer l'email de confirmation"}
                  </button>
                </span>
              )}
            </Notice>
          )}
          {rsState.message && <Notice tone={rsState.status === "error" ? "error" : "success"}>{rsState.message}</Notice>}

          <div data-intro className="pt-1">
            <SubmitButton pending={pwPending}>Se connecter</SubmitButton>
          </div>
        </form>
      ) : (
        <form action={mlAction} className="mt-6 space-y-5" noValidate>
          <input type="hidden" name="suite" value={suite} />
          <p className="text-[0.875rem] leading-relaxed text-muted">
            Recevez un lien par email : un clic, et vous êtes connecté. Pratique sur téléphone.
          </p>
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            placeholder="vous@votrecommerce.fr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={mlState.fieldErrors?.email}
          />
          {mlState.message && <Notice tone={mlState.status === "error" ? "error" : "success"}>{mlState.message}</Notice>}
          <SubmitButton pending={mlPending}>Recevoir mon lien</SubmitButton>
        </form>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { type FormState, signUp } from "../actions";

const idle: FormState = { status: "idle" };

export function SignUpForm({ referral }: { referral: string }) {
  const [state, action, pending] = useActionState(signUp, idle);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};

  if (state.status === "success") {
    return (
      <div className="mt-8 rounded-[var(--radius-card)] bg-mist p-6" role="status">
        <div className="mb-4 grid size-11 place-items-center rounded-full bg-blue text-white">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="3" />
            <path d="m4 7 8 6 8-6" />
          </svg>
        </div>
        <h2 className="text-[1.25rem] font-semibold">Plus qu&apos;un clic.</h2>
        <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-soft">
          Nous venons d&apos;envoyer un lien de confirmation à <strong className="text-ink">{state.message}</strong>.
          Ouvrez-le pour activer votre espace — y compris depuis votre téléphone.
        </p>
        <p className="mt-4 text-[0.8125rem] text-muted">
          Rien reçu d&apos;ici 2 minutes ? Regardez dans les indésirables, ou{" "}
          <Link href="/connexion" className="text-blue underline-offset-4 hover:underline">
            redemandez l&apos;email depuis la connexion
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="mt-8 space-y-5" noValidate>
      <div data-intro className="grid grid-cols-2 gap-3">
        <Field label="Prénom" name="first_name" autoComplete="given-name" required defaultValue={v.first_name} error={e.first_name} />
        <Field label="Nom" name="last_name" autoComplete="family-name" required defaultValue={v.last_name} error={e.last_name} />
      </div>
      <div data-intro>
        <Field
          label="Entreprise ou commerce"
          name="company"
          autoComplete="organization"
          placeholder="Ex. Boulangerie du Port"
          defaultValue={v.company}
          error={e.company}
          hint="Facultatif — pour adapter les exemples à votre activité."
        />
      </div>
      <div data-intro>
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          placeholder="vous@votrecommerce.fr"
          defaultValue={v.email}
          error={e.email}
        />
      </div>
      <div data-intro>
        <Field
          label="Mot de passe"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          error={e.password}
          hint="8 caractères minimum, avec au moins une lettre et un chiffre."
        />
      </div>
      <div data-intro>
        <Field
          label="Code de parrainage"
          name="referral_code"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="Ex. LEA-7K2P"
          defaultValue={v.referral_code ?? referral}
          error={e.referral_code}
          hint={referral ? "Rempli grâce à votre lien d’invitation." : "Facultatif — si un commerçant vous a recommandé MJ FORM."}
        />
      </div>

      {state.status === "error" && state.message && <Notice tone="error">{state.message}</Notice>}

      <div data-intro className="pt-1">
        <SubmitButton pending={pending}>Créer mon espace</SubmitButton>
        <p className="mt-3 text-center text-[0.8125rem] text-muted">
          Votre arrivée sera annoncée aux membres avec votre prénom et l&apos;initiale de votre nom. Vous pourrez
          retirer ce message.
        </p>
        <p className="mt-2 text-center text-[0.8125rem] text-muted">
          Vos données sont traitées selon notre{" "}
          <Link href="/confidentialite" className="font-medium text-blue hover:underline">
            politique de confidentialité
          </Link>
          .
        </p>
      </div>
    </form>
  );
}

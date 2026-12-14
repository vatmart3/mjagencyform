import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "./ForgotForm";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function MotDePasseOubliePage() {
  return (
    <>
      <div data-intro>
        <Link href="/connexion" className="-my-3 mb-3 inline-flex min-h-11 items-center gap-1.5 text-[0.8125rem] text-muted transition hover:text-ink">
          <span aria-hidden="true">←</span> Retour à la connexion
        </Link>
        <h1 className="text-[2rem] leading-[1.1] font-semibold text-ink">Mot de passe oublié ?</h1>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">
          Indiquez votre email : vous recevrez un lien pour en choisir un nouveau.
        </p>
      </div>
      <ForgotForm />
    </>
  );
}

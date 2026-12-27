import type { Metadata } from "next";
import Link from "next/link";
import { Notice } from "@/components/ui/Notice";
import { safeNext } from "@/lib/redirect";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Connexion" };

export default async function ConnexionPage({ searchParams }: PageProps<"/connexion">) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const suite = safeNext(one(params.suite), "");
  const erreur = one(params.erreur);
  const auRevoir = one(params["au-revoir"]);

  return (
    <>
      <div data-intro>
        <p className="mb-3 text-[0.8125rem] font-medium text-blue">Espace stagiaire</p>
        <h1 className="text-[2rem] leading-[1.1] font-semibold text-ink sm:text-[2.25rem]">Votre espace MJ FORM.</h1>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">
          Vos formations, vos ateliers et votre progression vous attendent.
        </p>
      </div>

      {erreur === "lien" && (
        <Notice tone="error" className="mt-6" >
          Ce lien n&apos;est plus valable — il a peut-être déjà servi, ou il a expiré. Connectez-vous, ou
          demandez-en un nouveau.
        </Notice>
      )}
      {auRevoir && !erreur && (
        <Notice tone="info" className="mt-6">
          Vous êtes déconnecté. À bientôt !
        </Notice>
      )}
      {suite && !erreur && !auRevoir && (
        <Notice tone="info" className="mt-6">
          Connectez-vous, ou créez votre espace en bas de page : vous serez ramené juste après à la page demandée.
        </Notice>
      )}

      <LoginForm suite={suite} />

      <div data-intro className="mt-8 rounded-[var(--radius-card)] bg-blue-soft p-5 text-center">
        <p className="text-[0.9375rem] font-semibold text-ink">Pas encore de compte ?</p>
        <p className="mt-1 text-[0.875rem] text-ink-soft">Gratuit, en une minute : un email, un mot de passe, votre prénom.</p>
        <Link
          href={suite ? `/inscription?suite=${encodeURIComponent(suite)}` : "/inscription"}
          className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-full bg-blue px-6 text-[0.9375rem] font-semibold text-white shadow-[0_8px_20px_-10px_rgb(0_113_227/0.8)] transition hover:bg-blue-deep active:scale-[0.98]"
        >
          Créer mon espace
        </Link>
      </div>
      <p data-intro className="mt-5 text-center text-[0.875rem] text-muted">
        <Link href="/classe" className="font-medium text-blue underline-offset-4 hover:underline">
          Voir les formations sans compte
        </Link>
      </p>
    </>
  );
}

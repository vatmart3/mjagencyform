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
        <h1 className="text-[2rem] leading-[1.1] font-semibold text-ink sm:text-[2.25rem]">Bon retour parmi nous.</h1>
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
          Connectez-vous pour accéder à cette page : vous y serez ramené juste après.
        </Notice>
      )}

      <LoginForm suite={suite} />

      <p data-intro className="mt-8 text-center text-[0.875rem] text-muted">
        Pas encore de compte ?{" "}
        <Link href="/inscription" className="font-semibold text-blue underline-offset-4 hover:underline">
          Créer mon espace
        </Link>
      </p>
    </>
  );
}

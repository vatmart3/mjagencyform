import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { REFERRAL_COOKIE } from "@/lib/redirect";
import { SignUpForm } from "./SignUpForm";

export const metadata: Metadata = { title: "Créer mon espace" };

export default async function InscriptionPage({ searchParams }: PageProps<"/inscription">) {
  const params = await searchParams;
  const fromUrl = Array.isArray(params.parrain) ? params.parrain[0] : params.parrain;
  const fromCookie = (await cookies()).get(REFERRAL_COOKIE)?.value;
  const referral = (fromUrl ?? fromCookie ?? "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);

  return (
    <>
      <div data-intro>
        <p className="mb-3 text-[0.8125rem] font-medium text-blue">Créer mon espace</p>
        <h1 className="text-[2rem] leading-[1.1] font-semibold text-ink sm:text-[2.25rem]">L&apos;IA, à votre rythme.</h1>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">
          Un espace pour suivre vos formations, réserver vos ateliers à Sète et échanger avec d&apos;autres
          commerçants.
        </p>
      </div>

      <SignUpForm referral={referral} />

      <p data-intro className="mt-8 text-center text-[0.875rem] text-muted">
        Déjà inscrit ?{" "}
        <Link href="/connexion" className="font-semibold text-blue underline-offset-4 hover:underline">
          Se connecter
        </Link>
      </p>
    </>
  );
}

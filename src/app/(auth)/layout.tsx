import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { AuthVisual } from "@/components/auth/AuthVisual";
import { IntroStagger } from "@/components/auth/IntroStagger";
import { vitrineUrl } from "@/lib/env";
import { LEGAL_LINKS } from "@/lib/legal";

/**
 * Écran d'entrée : formulaire épuré à gauche, objet 3D à droite.
 * Sur téléphone, l'objet devient un bandeau en haut et le formulaire
 * passe dessous — c'est l'écran que la plupart des stagiaires verront.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-svh flex-col bg-white lg:grid lg:h-svh lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <section className="order-2 flex flex-1 flex-col px-6 pt-8 pb-8 sm:px-10 lg:order-1 lg:overflow-y-auto lg:px-14 lg:pt-10 xl:px-20">
        <header className="flex items-center justify-between">
          <Link href="/connexion" className="-my-2 rounded-lg py-2" aria-label="Espace MJ FORM — accueil">
            <Logo withName />
          </Link>
          <a
            href={vitrineUrl}
            className="inline-flex min-h-11 items-center rounded-full px-3 text-[0.8125rem] text-muted transition hover:bg-mist hover:text-ink"
          >
            Le site MJ FORM <span aria-hidden="true">↗</span>
          </a>
        </header>

        <IntroStagger className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10 lg:py-14">
          {children}
        </IntroStagger>

        <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.75rem] text-faint">
          <span>© {new Date().getFullYear()} MJ FORM · MJ LAB / MJAGENCY, Sète</span>
          <nav aria-label="Informations légales" className="-mx-2 flex flex-wrap">
            {LEGAL_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center rounded-full px-2 hover:text-ink">
                {l.label}
              </Link>
            ))}
          </nav>
        </footer>
      </section>

      <aside className="order-1 h-[40svh] min-h-[300px] max-h-[420px] lg:order-2 lg:h-auto lg:max-h-none lg:min-h-0 lg:p-3">
        <AuthVisual />
      </aside>
    </div>
  );
}

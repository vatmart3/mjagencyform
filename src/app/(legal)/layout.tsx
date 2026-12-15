import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { LEGAL_LINKS } from "@/lib/legal";

/**
 * Pages légales : publiques (connecté ou non), sobres, faites pour être
 * lues. Une seule colonne de texte, 68 caractères environ par ligne.
 */
export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-svh bg-cloud">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-[760px] items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="-my-2 rounded-lg py-2" aria-label="Espace MJ FORM — accueil">
            <Logo withName />
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-full px-3 text-[0.8125rem] font-semibold text-blue transition hover:bg-blue-soft"
          >
            Retour à l’espace
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[760px] px-4 pt-8 pb-16 sm:px-6 sm:pt-12">{children}</main>

      <footer className="border-t border-line bg-white">
        <nav
          aria-label="Informations légales"
          className="mx-auto flex max-w-[760px] flex-wrap items-center gap-x-1 gap-y-1 px-4 py-4 text-[13px] sm:px-6"
        >
          {LEGAL_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center rounded-full px-3 text-muted hover:bg-mist hover:text-ink">
              {l.label}
            </Link>
          ))}
          <span className="ml-auto px-3 text-faint">© {new Date().getFullYear()} MJ FORM · MJ Agency</span>
        </nav>
      </footer>
    </div>
  );
}

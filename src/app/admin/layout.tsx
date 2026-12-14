import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { requireAdmin } from "@/lib/auth";

/** Tout /admin passe par ici : un stagiaire est renvoyé à l'accueil. */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireAdmin();
  return (
    <div className="min-h-svh bg-cloud">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-4 sm:px-10 sm:py-6">
        <Link href="/admin" className="-my-2 flex min-w-0 items-center gap-2 py-2 sm:gap-3" aria-label="Back-office">
          <Logo />
          <span className="rounded-full bg-ink px-2.5 py-1 text-[0.6875rem] font-semibold tracking-wide text-white">ADMIN</span>
        </Link>
        <div className="flex shrink-0 items-center gap-1">
          <span className="hidden text-[0.8125rem] text-muted sm:inline">{admin.first_name}</span>
          <Link href="/" className="inline-flex min-h-11 items-center rounded-full px-3 text-[0.8125rem] font-medium text-blue transition hover:bg-blue-soft sm:px-4">
            <span className="sm:hidden">Espace</span>
            <span className="hidden sm:inline">Espace stagiaire</span>
          </Link>
          <SignOutButton />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-16 sm:px-10">{children}</main>
    </div>
  );
}

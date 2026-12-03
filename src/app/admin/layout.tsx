import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { requireAdmin } from "@/lib/auth";

/** Tout /admin passe par ici : un stagiaire est renvoyé à l'accueil. */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireAdmin();
  return (
    <div className="min-h-svh bg-cloud">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6 sm:px-10">
        <Link href="/admin" className="flex items-center gap-3" aria-label="Back-office">
          <Logo />
          <span className="rounded-full bg-ink px-2.5 py-1 text-[0.6875rem] font-semibold tracking-wide text-white">ADMIN</span>
        </Link>
        <div className="flex items-center gap-1">
          <span className="hidden text-[0.8125rem] text-muted sm:inline">{admin.first_name}</span>
          <Link href="/" className="rounded-full px-4 py-2 text-[0.8125rem] font-medium text-blue transition hover:bg-blue-soft">
            Espace stagiaire
          </Link>
          <SignOutButton />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 pb-16 sm:px-10">{children}</main>
    </div>
  );
}

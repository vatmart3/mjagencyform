import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { requireProfile } from "@/lib/auth";

/**
 * Cadre provisoire de l'espace stagiaire (étape 1). La vraie navigation
 * — barre latérale fine et rétractable, dock en bas sur téléphone —
 * arrive à l'étape 2.
 */
export default async function EspaceLayout({ children }: LayoutProps<"/">) {
  const profile = await requireProfile();
  return (
    <div className="min-h-svh bg-cloud">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6 sm:px-10">
        <Link href="/" aria-label="Accueil de l'espace">
          <Logo withName />
        </Link>
        <div className="flex items-center gap-1">
          {profile.role === "admin" && (
            <Link href="/admin" className="rounded-full px-4 py-2 text-[0.8125rem] font-medium text-blue transition hover:bg-blue-soft">
              Back-office
            </Link>
          )}
          <SignOutButton />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 pb-16 sm:px-10">{children}</main>
    </div>
  );
}

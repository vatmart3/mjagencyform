"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar, type AvatarMember } from "@/components/espace/Avatar";
import { Icon, type IconName } from "@/components/espace/Icon";
import { LEVELS } from "@/lib/community-shared";

export const SECTIONS: { href: string; label: string; short: string; icon: IconName }[] = [
  { href: "/", label: "Communauté", short: "Communauté", icon: "communaute" },
  { href: "/classe", label: "Salle de classe", short: "Classe", icon: "classe" },
  { href: "/calendrier", label: "Calendrier", short: "Calendrier", icon: "calendrier" },
  { href: "/membres", label: "Membres", short: "Membres", icon: "membres" },
  { href: "/a-propos", label: "À propos", short: "À propos", icon: "apropos" },
];

/** Ce qu'un visiteur peut ouvrir sans compte. */
export const GUEST_SECTIONS: typeof SECTIONS = [
  { href: "/classe", label: "Formations", short: "Formations", icon: "classe" },
  { href: "/calendrier", label: "Dates à Sète", short: "Dates", icon: "calendrier" },
  { href: "/a-propos", label: "À propos", short: "À propos", icon: "apropos" },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/communaute");
  return pathname === href || pathname.startsWith(`${href}/`);
}

type Me = AvatarMember & { email: string; referralCode: string; inviteUrl: string };

export function SpaceHeader({ me }: { me: Me | null }) {
  const pathname = usePathname();
  const sections = me ? SECTIONS : GUEST_SECTIONS;
  // Après connexion, retour sur la page en cours.
  const loginHref = pathname && pathname !== "/" ? `/connexion?suite=${encodeURIComponent(pathname)}` : "/connexion";
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[#ececf0] bg-white/92 backdrop-blur-xl">
        <div className="mx-auto max-w-[1180px] px-[max(4vw,16px)]">
          <div className="flex h-[68px] items-center gap-3.5">
            <Link href={me ? "/" : "/classe"} className="flex items-center gap-3 rounded-xl" aria-label={me ? "Communauté MJ FORM" : "Formations MJ FORM"}>
              <span className="grid size-10 flex-none place-items-center rounded-xl bg-ink font-display text-[15px] leading-none font-bold tracking-[-0.06em] text-white">
                <span className="whitespace-nowrap">
                  MJ<i className="ml-[1px] inline-block size-[4px] rounded-full bg-[#2b8cff] align-baseline" />
                </span>
              </span>
              <span className="font-display text-[16px] font-semibold tracking-[-0.01em] whitespace-nowrap sm:text-[18px]">
                MJ FORM
              </span>
            </Link>

            {me && (
            <form action="/" role="search" className="ml-3 hidden max-w-[620px] flex-1 md:block">
              <label className="flex h-11 items-center gap-2.5 rounded-xl bg-mist px-3.5 text-faint transition focus-within:bg-white focus-within:shadow-[0_0_0_2px_var(--color-blue)]">
                <Icon name="search" size={20} />
                <span className="sr-only">Rechercher dans la communauté</span>
                <input
                  type="search"
                  name="q"
                  placeholder="Rechercher dans la communauté"
                  className="h-10 w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-faint"
                />
              </label>
            </form>
            )}

            <div className="ml-auto flex items-center">
              {me ? (
                <AccountMenu me={me} />
              ) : (
                <Link
                  href={loginHref}
                  className="inline-flex min-h-11 items-center rounded-full px-4 text-[14px] font-semibold text-ink transition hover:bg-mist active:scale-[0.97]"
                >
                  Se connecter
                </Link>
              )}
            </div>
          </div>

          <nav aria-label="Sections" className="-mb-px hidden gap-[30px] overflow-x-auto md:flex">
            {sections.map((s) => {
              const active = isActive(pathname, s.href);
              return (
                <Link
                  key={s.href}
                  href={s.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative pt-3 pb-[15px] text-[15px] whitespace-nowrap transition-colors ${
                    active ? "font-semibold text-ink" : "font-medium text-muted hover:text-ink"
                  }`}
                >
                  {s.label}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 bottom-0 h-[3px] origin-center rounded-t-[3px] bg-ink transition-transform duration-500 ease-[var(--ease-out-expo)] ${
                      active ? "scale-x-100" : "scale-x-0"
                    }`}
                  />
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <nav
        aria-label="Sections"
        className={`fixed inset-x-0 bottom-0 z-30 grid ${me ? "grid-cols-5" : "grid-cols-3"} border-t border-[#ececf0] bg-white/94 px-1.5 pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))] backdrop-blur-xl md:hidden`}
      >
        {sections.map((s) => {
          const active = isActive(pathname, s.href);
          return (
            <Link
              key={s.href}
              href={s.href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-[3px] rounded-xl py-1.5 text-[11px] font-medium ${
                active ? "text-blue" : "text-faint"
              }`}
            >
              <Icon name={s.icon} />
              <span>{s.short}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}

function AccountMenu({ me }: { me: Me }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const isAdmin = me.role === "admin";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(me.inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      window.prompt("Votre lien de parrainage :", me.inviteUrl);
    }
  }

  const item =
    "flex w-full items-center justify-between gap-2.5 rounded-[10px] px-3 py-2.5 text-left text-[14px] font-medium text-ink transition hover:bg-mist";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Mon compte"
        className="rounded-full p-0.5 transition active:scale-95"
      >
        <Avatar member={me} me badge={false} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute top-[52px] right-0 z-40 w-[300px] origin-top-right animate-[pop_.28s_var(--ease-out-expo)] rounded-[18px] bg-white p-2 shadow-[0_2px_4px_rgb(0_0_0/0.04),0_24px_48px_-12px_rgb(0_0_0/0.22)]"
        >
          <p className="mb-1.5 border-b border-[#f0f0f3] px-3 pt-2.5 pb-3 text-[13px] text-muted">
            <b className="block text-[14px] text-ink">
              {me.first_name} {me.last_initial}
            </b>
            <span className="block truncate">{me.email}</span>
          </p>
          <Link href="/profil" role="menuitem" className={item} onClick={() => setOpen(false)}>
            Mon profil
            <Icon name="edit" size={18} className="text-faint" />
          </Link>
          <div className={`${item} cursor-default hover:bg-transparent`}>
            {isAdmin ? "Équipe MJ FORM" : "Mon niveau"}
            <small className="text-[12px] whitespace-nowrap text-faint">
              {isAdmin ? "Admin" : `${me.level_rank} · ${LEVELS[me.level_rank] ?? LEVELS[1]}`}
            </small>
          </div>
          <button type="button" role="menuitem" onClick={copyInvite} className={item}>
            {copied ? "Lien copié" : "Mon lien de parrainage"}
            <small className="text-[12px] whitespace-nowrap text-faint">{me.referralCode}</small>
          </button>
          {isAdmin && (
            <Link href="/admin" role="menuitem" className={item} onClick={() => setOpen(false)}>
              Back-office
              <Icon name="shield" size={18} className="text-faint" />
            </Link>
          )}
          <form action="/auth/deconnexion" method="post">
            <button type="submit" role="menuitem" className={`${item} text-danger`}>
              Se déconnecter
              <Icon name="out" size={18} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

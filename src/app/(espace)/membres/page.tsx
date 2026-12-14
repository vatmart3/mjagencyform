import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/espace/Avatar";
import { Icon } from "@/components/espace/Icon";
import { IntroForm } from "@/components/espace/IntroForm";
import { SpaceCard } from "@/components/espace/SpaceCard";
import { BOX, PILL } from "@/components/espace/styles";
import { requireProfile } from "@/lib/auth";
import { ago, displayName, isOnline } from "@/lib/community";
import { longDate } from "@/lib/format";
import { getMembers, getMyIntro, isMemberFilter, type MemberCard } from "@/lib/members";
import { siteUrl } from "@/lib/env";

export const metadata: Metadata = { title: "Membres" };

const FILTERS = [
  ["tous", "Membres"],
  ["equipe", "Équipe"],
  ["ligne", "En ligne"],
] as const;

export default async function MembresPage({ searchParams }: PageProps<"/membres">) {
  const profile = await requireProfile();
  const sp = await searchParams;
  const filter = isMemberFilter(sp.f) ? sp.f : "tous";
  const q = typeof sp.q === "string" ? sp.q : "";

  const [{ list, counts, formationTitles, levelNames, search }, intro] = await Promise.all([
    getMembers({ filter, q }),
    getMyIntro(profile.id),
  ]);
  const filterHref = (f: string) => {
    const p = new URLSearchParams();
    if (f !== "tous") p.set("f", f);
    if (search) p.set("q", search);
    const s = p.toString();
    return s ? `/membres?${s}` : "/membres";
  };
  const empty = !intro.headline && !intro.bio;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-7 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div>
        <details open={empty} className={`${BOX} group mb-5 px-5 py-4`}>
          <summary className="flex cursor-pointer list-none items-center gap-3">
            <span className="grid size-9 place-items-center rounded-full bg-blue-soft text-blue">
              <Icon name="edit" size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-[15px]">Votre présentation</b>
              <span className="block truncate text-[13px] text-faint">
                {empty ? "Dites aux autres membres qui vous êtes." : (intro.headline ?? intro.bio)}
              </span>
            </span>
            <Icon name="down" size={18} className="text-faint transition group-open:rotate-180" />
          </summary>
          <div className="mt-4">
            <IntroForm headline={intro.headline ?? ""} bio={intro.bio ?? ""} />
            <p className="mt-3 text-[12px] text-faint">
              Visible des membres : votre prénom, l’initiale de votre nom, votre métier et ces quelques mots. Jamais
              votre email.{" "}
              <Link href="/profil" className="font-semibold text-blue hover:underline">
                Ajouter une photo
              </Link>
            </p>
          </div>
        </details>

        <form action="/membres" role="search" className="mb-4">
          {filter !== "tous" && <input type="hidden" name="f" value={filter} />}
          <label className="flex h-11 items-center gap-2.5 rounded-xl bg-white px-3.5 text-faint shadow-[0_0_0_1px_#ececf0] focus-within:shadow-[0_0_0_2px_var(--color-blue)]">
            <Icon name="search" size={20} />
            <span className="sr-only">Rechercher des membres</span>
            <input
              type="search"
              name="q"
              defaultValue={search}
              placeholder="Rechercher un prénom, un métier…"
              className="h-10 w-full bg-transparent text-[16px] text-ink outline-none placeholder:text-faint"
            />
          </label>
        </form>

        <nav aria-label="Filtrer les membres" className="mb-4 flex flex-wrap gap-2">
          {FILTERS.map(([key, label]) => {
            const active = filter === key;
            return (
              <Link
                key={key}
                href={filterHref(key)}
                aria-current={active ? "page" : undefined}
                className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-medium whitespace-nowrap transition ${
                  active
                    ? "bg-ink text-white"
                    : "bg-white text-ink-soft shadow-[0_0_0_1px_#e5e5ea] hover:text-ink hover:shadow-[0_0_0_1px_#c7c7cc]"
                }`}
              >
                {label}
                <small className="text-[13px] opacity-60">{counts[key]}</small>
              </Link>
            );
          })}
        </nav>

        <div className={`${BOX} divide-y divide-[#f0f0f3] px-5`}>
          {list.length === 0 && (
            <p className="py-8 text-[15px] text-muted">
              {search
                ? `Personne ne correspond à « ${search} ».`
                : filter === "ligne"
                  ? "Personne d’autre n’est en ligne en ce moment."
                  : "Aucun membre pour l’instant."}
            </p>
          )}
          {list.map((m) => (
            <MemberRow
              key={m.id}
              member={m}
              me={m.id === profile.id}
              levelName={levelNames.get(m.level_rank) ?? null}
              formations={m.formation_ids.map((id) => formationTitles.get(id)).filter((t): t is string => Boolean(t))}
            />
          ))}
        </div>
        <p className="mt-3 text-[13px] text-faint">
          Seuls le prénom, l’initiale du nom, le métier et la présentation sont visibles.
        </p>
      </div>

      <SpaceCard
        isAdmin={profile.role === "admin"}
        inviteUrl={`${siteUrl()}/inscription?parrain=${encodeURIComponent(profile.referral_code)}`}
      />
    </div>
  );
}

function MemberRow({
  member: m,
  me,
  levelName,
  formations,
}: {
  member: MemberCard;
  me: boolean;
  levelName: string | null;
  formations: string[];
}) {
  const team = m.role === "admin";
  const online = isOnline(m);
  return (
    <div className="flex items-start gap-4 py-5">
      <Avatar member={m} size="lg" />
      <div className="min-w-0 flex-1">
        <h3 className="text-[16px] font-semibold">
          {displayName(m)}
          {me && <span className="ml-1.5 text-[13px] font-medium text-faint">(vous)</span>}
        </h3>
        {m.headline && <p className="text-[14px] text-muted">{m.headline}</p>}
        {m.bio && <p className="mt-1.5 text-[15px] whitespace-pre-line text-ink-soft [overflow-wrap:anywhere]">{m.bio}</p>}
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-faint">
          {online ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-[#16653a]">
              <i className="size-2 rounded-full bg-[#34c759]" />
              En ligne
            </span>
          ) : m.last_seen_at ? (
            <span className="inline-flex items-center gap-1.5">
              <Icon name="clock" size={15} />
              Actif {ago(m.last_seen_at)}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1.5">
            <Icon name="calendrier" size={15} />
            Membre depuis {longDate(new Date(m.joined_at), { month: "long", year: "numeric" })}
          </span>
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {team ? (
            <span className={`${PILL} bg-ink text-white`}>Équipe MJ FORM</span>
          ) : levelName ? (
            <span className={`${PILL} bg-blue-soft text-blue-deep`}>
              Niveau {m.level_rank} · {levelName}
            </span>
          ) : null}
          {formations.map((t) => (
            <span key={t} className={`${PILL} bg-mist font-medium text-ink-soft`}>
              {t}
            </span>
          ))}
          {m.workshops_attended > 0 && (
            <span className={`${PILL} bg-mist font-medium text-ink-soft`}>
              {m.workshops_attended} atelier{m.workshops_attended > 1 ? "s" : ""} à Sète
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/espace/Icon";
import { PosterArt } from "@/components/espace/Poster";
import { Progress } from "@/components/espace/Progress";
import { BOX, PILL } from "@/components/espace/styles";
import { getCurrentProfile } from "@/lib/auth";
import { FILTERS, matches, posterOf, TRACKS, type FilterId } from "@/lib/catalogue";
import { getCatalog, type FormationSummary } from "@/lib/classroom";
import { duration, euro } from "@/lib/format";

export const metadata: Metadata = { title: "Salle de classe" };

export default async function ClassePage({ searchParams }: PageProps<"/classe">) {
  const profile = await getCurrentProfile();
  const { items, resume } = await getCatalog(profile?.id ?? null);
  const raw = (await searchParams).filtre;
  const filter: FilterId = FILTERS.some((f) => f.id === raw) ? (raw as FilterId) : "tout";

  const visible = items
    .filter((i) => matches(i.formation, filter))
    .sort((a, b) => (a.formation.number ?? 99) - (b.formation.number ?? 99) || a.formation.position - b.formation.position);
  const sections = [
    ...TRACKS.map((t) => ({ ...t, id: t.id as string, items: visible.filter((i) => i.formation.track === t.id) })),
    // Formations hors parcours (anciennes, brouillons visibles par l'équipe) : à la fin, filtre « Tout » seulement.
    {
      id: "autres",
      title: "Autres formations",
      lead: "Hors catalogue : visibles par l’équipe uniquement.",
      items: filter === "tout" ? visible.filter((i) => !i.formation.track) : [],
    },
  ].filter((s) => s.items.length > 0);
  const catalogued = items.filter((i) => i.formation.track).length;
  let n = 0;

  return (
    <div>
      <header className="mb-6 max-w-[44em]">
        <h1 className="text-[clamp(1.7rem,3vw,2.1rem)] font-semibold tracking-[-0.02em]">Salle de classe</h1>
        <p className="mt-1.5 text-[16px] text-muted">
          {catalogued} formations, trois parcours. Chaque formation s’ouvre sur une leçon « Bienvenue » gratuite.
          Le programme reste visible, même verrouillé.
        </p>
      </header>

      {resume?.resumeLesson && (
        <Link
          href={`/classe/${resume.formation.slug}/${resume.resumeLesson.id}`}
          className={`${BOX} rise group mb-6 flex flex-wrap items-center gap-4 px-5 py-4 transition hover:-translate-y-0.5`}
        >
          <span className="grid size-11 place-items-center rounded-full bg-blue text-white">
            <Icon name="play" size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <small className="block text-[13px] font-semibold text-blue">Reprendre où vous en étiez</small>
            <b className="block truncate text-[16px]">{resume.resumeLesson.title}</b>
            <span className="block truncate text-[13px] text-faint">{resume.formation.title}</span>
          </span>
          <span className="w-full sm:w-44">
            <Progress percent={resume.percent} />
          </span>
        </Link>
      )}

      <nav aria-label="Filtrer les formations" className="mb-8 -mx-1 overflow-x-auto px-1 py-1">
        <ul className="flex gap-2">
          {FILTERS.map((f) => {
            const active = f.id === filter;
            return (
              <li key={f.id}>
                <Link
                  href={f.id === "tout" ? "/classe" : `/classe?filtre=${f.id}`}
                  scroll={false}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex h-11 items-center rounded-full px-4 text-[15px] font-semibold whitespace-nowrap sm:px-5 transition active:scale-[0.97] ${
                    active
                      ? "bg-blue text-white shadow-[0_6px_16px_-8px_rgb(0_113_227/0.7)]"
                      : "bg-white text-ink shadow-[0_0_0_1px_#e5e5ea] hover:shadow-[0_0_0_1px_#c7c7cc]"
                  }`}
                >
                  {f.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {sections.length === 0 ? (
        <div className={`${BOX} px-6 py-12 text-center`}>
          <h2 className="text-[19px] font-semibold">Aucune formation pour ce filtre.</h2>
          <p className="mx-auto mt-2 max-w-[32em] text-[15px] text-muted">
            <Link href="/classe" className="font-semibold text-blue hover:underline">
              Voir toutes les formations
            </Link>
          </p>
        </div>
      ) : (
        <div className="grid gap-14">
          {sections.map((s) => (
            <section key={s.id} aria-labelledby={`parcours-${s.id}`}>
              <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
                <div>
                  <h2
                    id={`parcours-${s.id}`}
                    className="text-[clamp(1.4rem,2.4vw,1.75rem)] font-semibold tracking-[-0.02em]"
                  >
                    {s.title}
                  </h2>
                  <p className="mt-1 text-[16px] text-muted">{s.lead}</p>
                </div>
                <span className="text-[14px] text-faint tabular-nums">
                  {s.items.length} formation{s.items.length > 1 ? "s" : ""}
                </span>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {s.items.map((item) => (
                  <FormationCard key={item.formation.id} item={item} index={n++} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function FormationCard({ item, index }: { item: FormationSummary; index: number }) {
  const { formation: f, hasAccess } = item;
  const hours = f.duration_minutes ? duration(f.duration_minutes) : null;
  const facts = [f.level, hours, `${item.total} leçon${item.total > 1 ? "s" : ""}`].filter(Boolean);
  return (
    <Link
      href={`/classe/${f.slug}`}
      style={{ "--i": Math.min(index, 8) } as React.CSSProperties}
      className={`${BOX} rise group flex flex-col overflow-hidden transition-[box-shadow,transform] duration-300 ease-[var(--ease-out-expo)] hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_#e5e5ea,0_22px_44px_-16px_rgb(0_0_0/0.2)]`}
    >
      <PosterArt poster={posterOf(f)} lessons={item.total} hours={hours} />
      <div className="flex flex-1 flex-col gap-2.5 p-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {f.number != null && (
            <span className="text-[13px] font-semibold text-blue tabular-nums">Formation {f.number}</span>
          )}
          {f.status === "brouillon" && <span className={`${PILL} bg-[#fff4e0] text-[#8a5a00]`}>Brouillon</span>}
          {f.is_free && <span className={`${PILL} bg-blue-soft text-blue-deep`}>Offerte</span>}
        </div>
        <h3 className="text-[19px] leading-[1.25] font-semibold">{f.title}</h3>
        {f.subtitle && <p className="text-[15px] leading-relaxed text-muted">{f.subtitle}</p>}
        {f.reflexes.length > 0 && (
          <ul aria-label="Réflexes travaillés" className="flex flex-wrap gap-1.5">
            {f.reflexes.map((r) => (
              <li key={r} className="rounded-full bg-mist px-2.5 py-1 text-[12px] font-semibold text-ink-soft">
                {r}
              </li>
            ))}
          </ul>
        )}
        <p className="text-[14px] text-muted">{facts.join(" · ")}</p>
        <div className="mt-auto grid gap-3 pt-2">
          {item.started && (
            <div className="grid gap-1.5">
              <Progress percent={item.percent} />
              <span className="text-[13px] text-muted tabular-nums">
                {item.done} / {item.total} leçons terminées
              </span>
            </div>
          )}
          {hasAccess ? (
            !item.started && (
              <p className="flex items-center justify-between gap-3 border-t border-[#f0f0f3] pt-3 text-[14px]">
                <span className="text-muted">Votre formation</span>
                <b className="inline-flex items-center gap-1 text-blue">
                  Commencer
                  <Icon name="arrow" size={15} />
                </b>
              </p>
            )
          ) : (
            <p className="flex items-center justify-between gap-3 border-t border-[#f0f0f3] pt-3 text-[14px]">
              <span className="inline-flex items-center gap-1.5 text-muted">
                <Icon name="lock" size={14} />
                {item.previewLesson ? "Leçon « Bienvenue » offerte" : "Verrouillée"}
              </span>
              <b>{f.price_online_cents != null ? euro(f.price_online_cents) : "Prix à venir"}</b>
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/espace/Icon";
import { NotifyForm } from "@/components/espace/NotifyForm";
import { PosterArt } from "@/components/espace/Poster";
import { Progress } from "@/components/espace/Progress";
import { BOX, PILL } from "@/components/espace/styles";
import { getCurrentProfile } from "@/lib/auth";
import { posterOf } from "@/lib/catalogue";
import { getCatalog, type FormationSummary } from "@/lib/classroom";
import { duration, euro } from "@/lib/format";

export const metadata: Metadata = { title: "Formations" };

const byNumber = (a: FormationSummary, b: FormationSummary) =>
  (a.formation.number ?? 99) - (b.formation.number ?? 99) || a.formation.position - b.formation.position;

/**
 * Le catalogue : trois formations mises en avant (réglage « en avant »
 * du back-office), les autres repliées dans « Bientôt », sans prix ni
 * programme. Un membre retrouve en tête les formations qu'il a déjà.
 */
export default async function ClassePage() {
  const profile = await getCurrentProfile();
  const { items, resume } = await getCatalog(profile?.id ?? null);
  const isAdmin = profile?.role === "admin";

  const featured = items.filter((i) => i.formation.en_avant).sort(byNumber);
  // Formations déjà ouvertes au membre, hors mises en avant : il doit les retrouver.
  const mine = items.filter((i) => i.hasAccess && !i.formation.en_avant).sort(byNumber);
  const soon = items.filter((i) => !i.formation.en_avant && !i.hasAccess && (i.formation.track || isAdmin)).sort(byNumber);

  return (
    <div className="grid gap-10">
      <header className="max-w-[44em]">
        <h1 className="text-[clamp(1.7rem,3vw,2.1rem)] font-semibold tracking-[-0.02em]">Formations</h1>
        <p className="mt-1.5 text-[16px] text-muted">
          Trois formations pour commencer. Chacune règle un vrai problème de votre journée, sans jargon.
        </p>
      </header>

      <Link
        href="/par-ou-commencer"
        className={`${BOX} rise group -mt-4 flex items-center gap-4 px-5 py-4 transition hover:-translate-y-0.5`}
      >
        <span className="grid size-11 flex-none place-items-center rounded-full bg-blue text-white">
          <Icon name="check" size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block text-[16px]">Par où commencer ?</b>
          <span className="block text-[14px] text-muted">Trois questions, deux minutes, une seule recommandation.</span>
        </span>
        <Icon name="right" size={20} className="flex-none text-faint" />
      </Link>

      {resume?.resumeLesson && (
        <Link
          href={`/classe/${resume.formation.slug}/${resume.resumeLesson.id}`}
          className={`${BOX} rise group flex flex-wrap items-center gap-4 px-5 py-4 transition hover:-translate-y-0.5`}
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

      {featured.length > 0 && (
        <section aria-labelledby="en-avant">
          <h2 id="en-avant" className="sr-only">
            Formations pour commencer
          </h2>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {featured.map((item, i) => (
              <FeaturedCard key={item.formation.id} item={item} index={i} />
            ))}
          </div>
        </section>
      )}

      {mine.length > 0 && (
        <section aria-labelledby="mes-formations">
          <h2 id="mes-formations" className="mb-4 text-[clamp(1.3rem,2.2vw,1.6rem)] font-semibold tracking-[-0.02em]">
            Vos autres formations
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {mine.map((item) => (
              <li key={item.formation.id}>
                <Link
                  href={`/classe/${item.formation.slug}`}
                  className={`${BOX} flex items-center gap-4 px-5 py-4 transition hover:-translate-y-0.5`}
                >
                  <span className="min-w-0 flex-1">
                    <b className="block text-[16px] leading-snug">{item.formation.title}</b>
                    <span className="mt-1.5 block">
                      <Progress percent={item.percent} />
                    </span>
                  </span>
                  <Icon name="right" size={20} className="flex-none text-faint" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {soon.length > 0 && (
        <section aria-labelledby="bientot">
          <details className={`${BOX} group overflow-hidden`}>
            <summary className="flex min-h-[64px] cursor-pointer list-none items-center gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1">
                <h2 id="bientot" className="text-[18px] font-semibold">
                  Bientôt
                </h2>
                <span className="block text-[14px] text-muted">
                  {soon.length} autres formations en préparation. Laissez votre email, on vous prévient.
                </span>
              </span>
              <Icon name="down" size={20} className="flex-none text-faint transition-transform group-open:rotate-180" />
            </summary>
            <ul className="grid border-t border-[#f0f0f3]">
              {soon.map((item) => (
                <SoonRow key={item.formation.id} item={item} isAdmin={isAdmin} email={profile?.email ?? ""} />
              ))}
            </ul>
          </details>
        </section>
      )}
    </div>
  );
}

/** Une formation mise en avant : l'accroche en grand, le titre en petit, ce qu'on sait faire en sortant. */
function FeaturedCard({ item, index }: { item: FormationSummary; index: number }) {
  const { formation: f, hasAccess } = item;
  const hours = f.duration_minutes ? duration(f.duration_minutes) : null;
  const facts = [f.level, hours, `${item.total} leçon${item.total > 1 ? "s" : ""}`].filter(Boolean);
  return (
    <Link
      href={`/classe/${f.slug}`}
      style={{ "--i": index } as React.CSSProperties}
      className={`${BOX} rise group flex flex-col overflow-hidden transition-[box-shadow,transform] duration-300 ease-[var(--ease-out-expo)] hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_#e5e5ea,0_22px_44px_-16px_rgb(0_0_0/0.2)]`}
    >
      <PosterArt poster={posterOf(f)} lessons={item.total} hours={hours} />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {f.number != null && <span className="text-[13px] font-semibold text-blue tabular-nums">Formation {f.number}</span>}
          {f.status === "brouillon" && <span className={`${PILL} bg-[#fff4e0] text-[#8a5a00]`}>Brouillon</span>}
        </div>
        <h3 className="text-[21px] leading-[1.2] font-semibold tracking-[-0.01em] [text-wrap:balance]">
          {f.accroche ?? f.title}
        </h3>
        {f.accroche && <p className="-mt-1.5 text-[14px] font-medium text-muted">{f.title}</p>}
        {f.resultats.length > 0 && (
          <ul aria-label="Ce que vous saurez faire" className="grid gap-1.5">
            {f.resultats.map((r) => (
              <li key={r} className="flex items-start gap-2 text-[15px] text-ink-soft">
                <Icon name="check" size={18} className="mt-0.5 flex-none text-blue" />
                {r}
              </li>
            ))}
          </ul>
        )}
        <p className="text-[14px] text-faint">{facts.join(" · ")}</p>
        <div className="mt-auto grid gap-3 pt-1">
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
                {item.previewLesson ? (
                  <>
                    <Icon name="play" size={14} />
                    Leçon gratuite
                  </>
                ) : (
                  "Voir le programme"
                )}
              </span>
              <b className="text-[16px]">{f.price_online_cents != null ? euro(f.price_online_cents) : "Prix à venir"}</b>
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}

/** Une formation « Bientôt » : son titre et « Prévenez-moi ». Ni prix, ni programme. */
function SoonRow({ item, isAdmin, email }: { item: FormationSummary; isAdmin: boolean; email: string }) {
  const f = item.formation;
  return (
    <li className="border-b border-[#f0f0f3] px-5 py-3.5 last:border-b-0">
      <details className="group/row">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1 text-[15px] font-medium">
            {f.title}
            {isAdmin && f.status === "brouillon" && <span className={`${PILL} ml-2 bg-[#fff4e0] text-[#8a5a00]`}>Brouillon</span>}
          </span>
          <span className="inline-flex h-9 flex-none items-center rounded-full bg-mist px-3.5 text-[13px] font-semibold text-ink group-open/row:hidden">
            Prévenez-moi
          </span>
        </summary>
        <div className="grid gap-2 pt-2 pb-1">
          <NotifyForm slug={f.slug} kind="bientot" email={email} compact />
          {isAdmin && (
            <Link href={`/classe/${f.slug}?programme=1`} className="text-[13px] font-semibold text-blue hover:underline">
              Voir la page (équipe)
            </Link>
          )}
        </div>
      </details>
    </li>
  );
}

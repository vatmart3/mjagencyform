import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormationCover } from "@/components/espace/FormationCover";
import { Icon } from "@/components/espace/Icon";
import { Progress } from "@/components/espace/Progress";
import { BACK, BOX, BTN, BTN2, PILL } from "@/components/espace/styles";
import { requireProfile } from "@/lib/auth";
import { getFormation } from "@/lib/classroom";
import { upcoming } from "@/lib/community";
import { duration, euro, SLUG } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/classe/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: SLUG.test(slug) ? "Formation" : "Salle de classe" };
}

export default async function FormationPage({ params }: PageProps<"/classe/[slug]">) {
  const profile = await requireProfile();
  const { slug } = await params;
  if (!SLUG.test(slug)) notFound();
  const data = await getFormation(slug, profile.id);
  if (!data) notFound();
  const { formation: f, hasAccess, completed, workshop } = data;
  const lessonCount = data.total;

  return (
    <div>
      <Link href="/classe" className={BACK}>
        <Icon name="left" size={16} />
        Salle de classe
      </Link>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className={`${BOX} rise overflow-hidden lg:sticky lg:top-[148px]`}>
          <FormationCover index={f.position - 1} url={data.coverUrl} locked={!hasAccess} />
          <div className="grid gap-3 p-5">
            <h1 className="text-[22px] leading-[1.25] font-semibold">{f.title}</h1>
            {f.subtitle && <p className="text-[15px] text-muted">{f.subtitle}</p>}
            <p className="flex flex-wrap gap-x-3 text-[13px] text-faint">
              <span>
                {f.modules.length} module{f.modules.length > 1 ? "s" : ""}
              </span>
              <span>
                {lessonCount} leçon{lessonCount > 1 ? "s" : ""}
              </span>
              {f.duration_minutes ? <span>{duration(f.duration_minutes)}</span> : null}
            </p>

            {hasAccess ? (
              <>
                <Progress percent={data.percent} />
                {data.nextLesson && (
                  <Link href={`/classe/${f.slug}/${data.nextLesson.id}`} className={`${BTN} w-full`}>
                    {data.started ? "Reprendre" : "Commencer"}
                    <Icon name="arrow" size={16} />
                  </Link>
                )}
              </>
            ) : (
              <>
                <div className="grid gap-2">
                  <Price label="En ligne, à votre rythme" value={f.price_online_cents != null ? euro(f.price_online_cents) : "Prix à venir"} />
                  <Price
                    label="En présentiel à Sète, en petit groupe"
                    value={
                      workshop
                        ? `${euro(workshop.price_cents)} · ${upcoming(workshop.starts_at)}`
                        : f.price_onsite_cents != null
                          ? euro(f.price_onsite_cents)
                          : "Dates à venir"
                    }
                    best
                  />
                </div>
                {data.previewLesson && (
                  <Link href={`/classe/${f.slug}/${data.previewLesson.id}`} className={`${BTN} w-full`}>
                    Voir la leçon d’essai
                  </Link>
                )}
                <Link href="/calendrier" className={`${BTN2} w-full`}>
                  Voir les dates en présentiel
                </Link>
                <p className="text-[13px] text-muted">
                  L’achat en ligne ouvre bientôt. En attendant, l’équipe peut vous ouvrir l’accès : posez la question
                  dans la communauté.
                </p>
              </>
            )}
          </div>
        </aside>

        <section className={`${BOX} rise p-6`} style={{ "--i": 1 } as React.CSSProperties}>
          <small className="text-[13px] font-semibold text-faint">Programme</small>
          <h2 className="mt-0.5 text-[22px] font-semibold">Ce que vous allez apprendre</h2>
          {f.description && <p className="mt-2 text-[16px] text-ink-soft">{f.description}</p>}

          <ol className="mt-6 grid gap-6">
            {f.modules.map((m, i) => (
              <li key={m.id}>
                <h3 className="text-[17px] font-semibold">
                  {i + 1}. {m.title}
                </h3>
                {m.description && <p className="mt-1 text-[14px] text-muted">{m.description}</p>}
                <ul className="mt-2.5 grid">
                  {m.lessons.map((l) => {
                    const open = hasAccess || l.is_preview;
                    const done = completed.has(l.id);
                    const row = (
                      <>
                        <span
                          className={`grid size-6 flex-none place-items-center rounded-full ${
                            done ? "bg-blue text-white" : open ? "shadow-[inset_0_0_0_1.5px_#d2d2d7]" : "text-faint"
                          }`}
                        >
                          {done ? <Icon name="check" size={14} /> : !open ? <Icon name="lock" size={15} /> : null}
                        </span>
                        <span className="min-w-0 flex-1">{l.title}</span>
                        {l.is_preview && !hasAccess && <span className={`${PILL} bg-blue-soft text-blue-deep`}>Essai</span>}
                        {l.duration_minutes ? (
                          <span className="text-[13px] text-faint tabular-nums">{duration(l.duration_minutes)}</span>
                        ) : null}
                      </>
                    );
                    return (
                      <li key={l.id}>
                        {open ? (
                          <Link
                            href={`/classe/${f.slug}/${l.id}`}
                            className="-mx-3 flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition hover:bg-mist"
                          >
                            {row}
                          </Link>
                        ) : (
                          <div className="-mx-3 flex items-center gap-3 px-3 py-2.5 text-[15px] text-muted">{row}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

function Price({ label, value, best = false }: { label: string; value: string; best?: boolean }) {
  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-[14px] ${
        best ? "bg-blue-soft" : "bg-mist"
      }`}
    >
      <span className="text-ink-soft">{label}</span>
      <b className="text-right">{value}</b>
    </div>
  );
}

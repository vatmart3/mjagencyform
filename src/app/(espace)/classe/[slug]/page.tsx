import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormationCover } from "@/components/espace/FormationCover";
import { Icon } from "@/components/espace/Icon";
import { Progress } from "@/components/espace/Progress";
import { BACK, BOX, BTN, BTN2, PILL } from "@/components/espace/styles";
import { requireProfile } from "@/lib/auth";
import { getFormation, lessonNumbers, moduleNumber, workbookHref } from "@/lib/classroom";
import { upcoming } from "@/lib/community";
import { duration, euro, SLUG } from "@/lib/format";
import { stripeReady } from "@/lib/stripe";
import { startCheckout } from "../actions";

export async function generateMetadata({ params }: PageProps<"/classe/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: SLUG.test(slug) ? "Formation" : "Salle de classe" };
}

export default async function FormationPage({ params, searchParams }: PageProps<"/classe/[slug]">) {
  const profile = await requireProfile();
  const { slug } = await params;
  const sp = await searchParams;
  if (!SLUG.test(slug)) notFound();
  const data = await getFormation(slug, profile.id);
  if (!data) notFound();
  const { formation: f, hasAccess, completed, workshop } = data;
  const lessonCount = data.total;
  const numbers = lessonNumbers(f);
  const workbook = hasAccess ? workbookHref(f) : null;
  const canBuy = !hasAccess && !f.is_free && f.price_online_cents != null && f.price_online_cents > 0 && stripeReady();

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

            {sp.achat === "merci" && !hasAccess && (
              <p role="status" className="rounded-2xl bg-[#e9f7ee] px-4 py-3 text-[14px] text-[#16653a]">
                Paiement reçu, merci ! Votre accès s’ouvre dans quelques secondes : rechargez la page.
              </p>
            )}
            {sp.achat === "erreur" && (
              <p role="alert" className="rounded-2xl bg-[#fdecec] px-4 py-3 text-[14px] text-danger">
                Le paiement n’a pas pu démarrer. Réessayez dans un instant, ou écrivez-nous depuis la communauté.
              </p>
            )}
            {sp.cahier === "indisponible" && (
              <p role="alert" className="rounded-2xl bg-mist px-4 py-3 text-[14px] text-ink-soft">
                Le cahier PDF n’est pas encore en ligne. L’équipe le dépose très bientôt.
              </p>
            )}
            {hasAccess ? (
              <>
                <Progress percent={data.percent} />
                {data.resumeLesson && (
                  <Link href={`/classe/${f.slug}/${data.resumeLesson.id}`} className={`${BTN} w-full`}>
                    {data.started ? "Reprendre" : "Commencer"}
                    <Icon name="arrow" size={16} />
                  </Link>
                )}
                {workbook && (
                  <a href={workbook} className={`${BTN2} w-full`}>
                    <Icon name="download" size={16} />
                    Télécharger le cahier PDF
                  </a>
                )}
                {f.outro && data.percent === 100 && (
                  <Link href={`/classe/${f.slug}/bilan`} className={`${BTN2} w-full`}>
                    Voir mon bilan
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
                {canBuy && (
                  <form action={startCheckout.bind(null, f.slug)}>
                    <button type="submit" className={`${BTN} w-full`}>
                      Acheter en ligne · {euro(f.price_online_cents!)}
                    </button>
                  </form>
                )}
                {data.previewLesson && (
                  <Link href={`/classe/${f.slug}/${data.previewLesson.id}`} className={`${canBuy ? BTN2 : BTN} w-full`}>
                    Voir la leçon d’essai
                  </Link>
                )}
                <Link href="/calendrier" className={`${BTN2} w-full`}>
                  Voir les dates en présentiel
                </Link>
                <p className="text-[13px] text-muted">
                  {canBuy
                    ? "Paiement sécurisé par Stripe. L’accès s’ouvre dès le paiement confirmé. Vous avez suivi l’atelier à Sète ? L’équipe vous ouvre l’accès : posez la question dans la communauté."
                    : "L’achat en ligne ouvre bientôt. En attendant, l’équipe peut vous ouvrir l’accès : posez la question dans la communauté."}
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
                  {moduleNumber(f, i)}. {m.title}
                </h3>
                {m.description && <p className="mt-1 text-[14px] text-muted">{m.description}</p>}
                {m.video_title && (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-soft">
                    <Icon name="play" size={14} className="text-blue" />
                    Vidéo {moduleNumber(f, i)}
                    {m.video_minutes ? ` · ${m.video_minutes} min` : ""} · {m.video_title}
                  </p>
                )}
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
                        <span className="w-7 flex-none text-[13px] text-faint tabular-nums">{numbers.get(l.id)}</span>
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

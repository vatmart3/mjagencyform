import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CahierHero } from "@/components/espace/Cahier";
import { FormationCover } from "@/components/espace/FormationCover";
import { PosterArt } from "@/components/espace/Poster";
import { posterOf } from "@/lib/catalogue";
import { Icon } from "@/components/espace/Icon";
import { Progress } from "@/components/espace/Progress";
import { BACK, BOX, BTN, BTN2, PILL } from "@/components/espace/styles";
import { getCurrentProfile } from "@/lib/auth";
import { getFormation, lessonNumbers, moduleNumber, workbookHref } from "@/lib/classroom";
import { upcoming } from "@/lib/community";
import { cahierCover, type CahierCover } from "@/lib/covers";
import { duration, euro, SLUG } from "@/lib/format";
import { isOnSale } from "@/lib/sale";
import { stripeReady } from "@/lib/stripe";
import { BuyForm } from "@/components/espace/BuyForm";
import { NotifyForm } from "@/components/espace/NotifyForm";
import { SalesPage } from "@/components/espace/SalesPage";
import { getPublishedReviews } from "@/lib/avis";
import { packFor, workshopsFor } from "@/lib/offres";
import { referralTerms } from "@/lib/parrainage";
import { SALES_COPY } from "@/lib/vente";

export async function generateMetadata({ params }: PageProps<"/classe/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: SLUG.test(slug) ? "Formation" : "Salle de classe" };
}

export default async function FormationPage({ params, searchParams }: PageProps<"/classe/[slug]">) {
  const profile = await getCurrentProfile();
  const { slug } = await params;
  const sp = await searchParams;
  if (!SLUG.test(slug)) notFound();
  const data = await getFormation(slug, profile?.id ?? null);
  if (!data) notFound();
  const { formation: f, hasAccess, completed, workshop } = data;
  const isAdmin = profile?.role === "admin";

  // L'élève qui a la formation va directement à sa leçon (sommaire +
  // contenu). Les autres, visiteurs compris, voient la présentation.
  // ?programme=1 garde la présentation pour tout le monde.
  if (sp.programme !== "1" && hasAccess) {
    const first = f.modules[0]?.lessons[0] ?? null;
    const target = data.resumeLesson ?? first;
    if (target) {
      const keep = new URLSearchParams();
      for (const k of ["achat", "cahier"] as const) {
        const v = sp[k];
        if (typeof v === "string") keep.set(k, v);
      }
      const qs = keep.size ? `?${keep}` : "";
      redirect(`/classe/${slug}/${target.id}${qs}`);
    }
  }
  const lessonCount = data.total;
  const numbers = lessonNumbers(f);
  const workbook = hasAccess ? workbookHref(f) : null;
  const onSale = await isOnSale(f.id);
  // Un visiteur crée son compte avant d'ouvrir une leçon, puis revient où il était.
  const gate = (href: string) => (profile ? href : `/inscription?suite=${encodeURIComponent(href)}`);
  const canBuy =
    !!profile &&
    !hasAccess && !f.is_free && f.price_online_cents != null && f.price_online_cents > 0 && onSale && stripeReady();

  const cover = cahierCover(f.slug);
  const notices = (
    <>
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
            {sp.achat === "accord" && (
              <p role="alert" className="rounded-2xl bg-[#fdecec] px-4 py-3 text-[14px] text-danger">
                Pour acheter, cochez la case qui accepte les conditions de vente et demande l’accès immédiat.
              </p>
            )}
            {sp.achat === "pack" && (
              <p role="alert" className="rounded-2xl bg-mist px-4 py-3 text-[14px] text-ink-soft">
                Le pack n’est pas disponible pour vous : il n’est pas encore en vente, ou vous avez déjà l’une de ses formations.
              </p>
            )}
            {typeof sp.atelier === "string" && ATELIER_NOTICES[sp.atelier] && (
              <p
                role={sp.atelier === "merci" ? "status" : "alert"}
                className={`rounded-2xl px-4 py-3 text-[14px] ${
                  sp.atelier === "merci" ? "bg-[#e9f7ee] text-[#16653a]" : "bg-mist text-ink-soft"
                }`}
              >
                {ATELIER_NOTICES[sp.atelier]}
              </p>
            )}
            {sp.cahier === "indisponible" && (
              <p role="alert" className="rounded-2xl bg-mist px-4 py-3 text-[14px] text-ink-soft">
                Le cahier PDF n’est pas encore en ligne. L’équipe le dépose très bientôt.
              </p>
            )}
    </>
  );
  const buyPanel = (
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
                  <BuyForm slug={f.slug} label={`Acheter en ligne · ${euro(f.price_online_cents!)}`} />
                )}
                {data.previewLesson && (
                  <Link href={gate(`/classe/${f.slug}/${data.previewLesson.id}`)} className={`${canBuy ? BTN2 : BTN} w-full`}>
                    Voir la leçon gratuite
                  </Link>
                )}
                <Link href="/calendrier" className={`${BTN2} w-full`}>
                  Voir les dates en présentiel
                </Link>
                <p className="text-[13px] text-muted">
                  {canBuy
                    ? "Paiement sécurisé par Stripe. L’accès s’ouvre dès le paiement confirmé. Vous avez suivi l’atelier à Sète ? L’équipe vous ouvre l’accès : posez la question dans la communauté."
                    : !onSale
                      ? "Cette formation est en préparation : l’achat en ligne ouvrira quand toutes ses leçons et ses vidéos seront prêtes."
                      : "L’achat en ligne ouvre bientôt. En attendant, l’équipe peut vous ouvrir l’accès : posez la question dans la communauté."}
                </p>
              </>
  );
  const lessonList = (m: (typeof f.modules)[number]) => (
                <ul className="mt-3 grid">
                  {m.lessons.map((l) => {
                    const soon = l.status !== "publiee";
                    const open = (hasAccess || l.is_preview) && !soon;
                    const done = completed.has(l.id);
                    const row = (
                      <>
                        <span
                          className={`grid size-6 flex-none place-items-center rounded-full ${
                            done ? "bg-blue text-white" : open ? "shadow-[inset_0_0_0_1.5px_#d2d2d7]" : "text-faint"
                          }`}
                        >
                          {done ? (
                            <Icon name="check" size={14} />
                          ) : soon ? (
                            <Icon name="clock" size={14} />
                          ) : !open ? (
                            <Icon name="lock" size={15} />
                          ) : null}
                        </span>
                        <span className="w-7 flex-none text-[13px] font-semibold text-blue tabular-nums">{numbers.get(l.id)}</span>
                        <span className="min-w-0 flex-1">{l.title}</span>
                        {soon ? (
                          <span className={`${PILL} bg-mist text-muted`}>Bientôt disponible</span>
                        ) : (
                          l.is_preview && !hasAccess && <span className={`${PILL} bg-blue-soft text-blue-deep`}>Gratuite</span>
                        )}
                        {l.duration_minutes ? (
                          <span className="text-[13px] text-faint tabular-nums">{duration(l.duration_minutes)}</span>
                        ) : null}
                      </>
                    );
                    return (
                      <li key={l.id}>
                        {open ? (
                          <Link
                            href={gate(`/classe/${f.slug}/${l.id}`)}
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
  );

  // Les 13 formations « Bientôt » : titre et « Prévenez-moi », ni prix ni programme.
  if (!hasAccess && !f.en_avant && !isAdmin) {
    return (
      <div className="mx-auto grid max-w-[560px] gap-5">
        <Link href="/classe" className={BACK}>
          <Icon name="left" size={16} />
          Formations
        </Link>
        <section className={`${BOX} rise grid gap-4 p-6 sm:p-8`}>
          <p className="text-[14px] font-semibold text-blue">Bientôt</p>
          <h1 className="text-[clamp(1.6rem,4vw,2.1rem)] leading-tight font-semibold tracking-[-0.02em]">{f.title}</h1>
          <p className="text-[15px] text-muted">Cette formation est en préparation. Laissez votre email : on vous prévient quand elle est prête.</p>
          <NotifyForm slug={f.slug} kind="bientot" email={profile?.email ?? ""} />
        </section>
      </div>
    );
  }

  // Quelqu'un qui n'a pas la formation (ou l'équipe avec ?vente=1) : la page de vente.
  if (!hasAccess || (isAdmin && sp.vente === "1")) {
    const [pack, workshops, reviews, terms] = await Promise.all([
      packFor(f.id, profile?.id ?? null),
      workshopsFor(f.id, profile?.id ?? null),
      getPublishedReviews(f.id),
      referralTerms(profile?.id),
    ]);
    const here = `/classe/${f.slug}`;
    return (
      <SalesPage
        data={data}
        copy={SALES_COPY[f.slug] ?? null}
        notices={notices}
        lessonList={lessonList}
        previewHref={data.previewLesson ? gate(`${here}/${data.previewLesson.id}`) : null}
        signedIn={!!profile}
        email={profile?.email ?? ""}
        onSale={onSale && stripeReady()}
        canBuy={canBuy}
        pack={pack}
        workshops={workshops}
        reviews={reviews}
        signupHref={`/inscription?suite=${encodeURIComponent(`${here}#acces`)}`}
        terms={terms}
      />
    );
  }

  if (cover) {
    return (
      <CahierLayout
        cover={cover}
        data={data}
        workbook={workbook}
        notices={notices}
        buyPanel={buyPanel}
        lessonList={lessonList}
        gate={gate}
      />
    );
  }

  return (
    <div>
      <Link href="/classe" className={BACK}>
        <Icon name="left" size={16} />
        Salle de classe
      </Link>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className={`${BOX} rise overflow-hidden lg:sticky lg:top-[148px]`}>
          {data.coverUrl ? (
            <FormationCover index={f.position - 1} url={data.coverUrl} slug={f.slug} locked={!hasAccess} priority />
          ) : (
            <PosterArt
              poster={posterOf(f)}
              lessons={lessonCount}
              hours={f.duration_minutes ? duration(f.duration_minutes) : null}
            />
          )}
          <div className="grid gap-3 p-5">
            <h1 className="text-[22px] leading-[1.25] font-semibold">{f.title}</h1>
            {f.subtitle && <p className="text-[15px] text-muted">{f.subtitle}</p>}
            <p className="flex flex-wrap gap-x-3 text-[13px] text-faint">
              {f.level && <span>{f.level}</span>}
              {f.modules.length > 1 && (
                <span>
                  {f.modules.length} sections
                </span>
              )}
              <span>
                {lessonCount} leçon{lessonCount > 1 ? "s" : ""}
              </span>
              {f.duration_minutes ? <span>{duration(f.duration_minutes)}</span> : null}
            </p>

            {notices}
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
              buyPanel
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
                {lessonList(m)}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

const ATELIER_NOTICES: Record<string, string> = {
  merci: "Paiement reçu, merci ! Votre place est confirmée dans quelques secondes : rechargez la page.",
  abandon: "Paiement interrompu : la place n’est pas réservée. Vous pouvez recommencer.",
  complet: "Désolé, la dernière place vient d’être prise. Choisissez une autre date, ou dites-nous quel moment vous arrange.",
  deja: "Vous êtes déjà inscrit à cet atelier.",
  ferme: "Les réservations de cet atelier sont fermées.",
  accord: "Pour réserver, cochez la case qui accepte les conditions de vente.",
  erreur: "La réservation n’a pas pu démarrer. Réessayez dans un instant.",
};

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

type FormationData = NonNullable<Awaited<ReturnType<typeof getFormation>>>;
type ModuleData = FormationData["formation"]["modules"][number];

const GLASS =
  "inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-white/10 px-5 text-[14px] font-semibold text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] backdrop-blur transition hover:bg-white/16 active:scale-[0.97]";

/** Présentation « cahier » : couverture, sommaire à grands numéros, guide du cahier. */
function CahierLayout({
  cover,
  data,
  workbook,
  notices,
  buyPanel,
  lessonList,
  gate,
}: {
  gate: (href: string) => string;
  cover: CahierCover;
  data: FormationData;
  workbook: string | null;
  notices: React.ReactNode;
  buyPanel: React.ReactNode;
  lessonList: (m: ModuleData) => React.ReactNode;
}) {
  const { formation: f, hasAccess, completed, percent } = data;
  return (
    <div className="grid gap-6">
      <div className="-mb-3">
        <Link href="/classe" className={BACK}>
          <Icon name="left" size={16} />
          Salle de classe
        </Link>
        <div className="grid gap-2 empty:hidden">{notices}</div>
      </div>

      <CahierHero cover={cover} description={f.subtitle}>
        {hasAccess ? (
          <div className="mt-2 grid max-w-[440px] gap-4">
            <div className="flex items-center gap-3">
              <div
                role="progressbar"
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progression"
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15"
              >
                <div className="h-full rounded-full bg-[#2f8cff] transition-[width] duration-700" style={{ width: `${percent}%` }} />
              </div>
              <span className="text-[13px] font-semibold text-white/80 tabular-nums">{percent} %</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {data.resumeLesson && (
                <Link href={`/classe/${f.slug}/${data.resumeLesson.id}`} className={BTN}>
                  {data.started ? "Reprendre" : "Commencer"}
                  <Icon name="arrow" size={16} />
                </Link>
              )}
              {f.outro && percent === 100 && (
                <Link href={`/classe/${f.slug}/bilan`} className={GLASS}>
                  Voir mon bilan
                </Link>
              )}
              {workbook && (
                <a href={workbook} className={GLASS}>
                  <Icon name="download" size={16} />
                  Télécharger le cahier PDF
                </a>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">
            <a href="#acces" className={BTN}>
              Accéder à la formation
              <Icon name="arrow" size={16} />
            </a>
            {data.previewLesson && (
              <Link href={gate(`/classe/${f.slug}/${data.previewLesson.id}`)} className={GLASS}>
                Voir la leçon gratuite
              </Link>
            )}
          </div>
        )}
      </CahierHero>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className={`${BOX} rise p-6 sm:p-8`} style={{ "--i": 1 } as React.CSSProperties}>
          <h2 className="text-[clamp(1.6rem,3vw,2rem)] font-bold tracking-[-0.03em]">
            Sommaire<span className="text-blue">.</span>
          </h2>
          <p className="mt-1 text-[15px] text-muted">
            {f.modules.length - (f.first_module_number === 0 ? 1 : 0)} modules · {data.total} leçons
            {f.duration_minutes ? ` · environ ${duration(f.duration_minutes)}` : ""}
          </p>

          <ol className="mt-4">
            {f.modules.map((m, i) => {
              const n = moduleNumber(f, i);
              const done = m.lessons.filter((l) => completed.has(l.id)).length;
              const extra = cover.modules[n];
              return (
                <li
                  key={m.id}
                  className="grid grid-cols-[52px_minmax(0,1fr)] gap-x-3 border-t border-[#ececf0] py-6 first:border-t-0 sm:grid-cols-[76px_minmax(0,1fr)] sm:gap-x-4"
                >
                  <span
                    aria-hidden="true"
                    className="font-display text-[34px] leading-[0.9] font-bold tracking-[-0.05em] text-blue sm:text-[44px]"
                  >
                    {String(n).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="text-[19px] leading-snug font-semibold">
                        <span className="sr-only">Module {n} : </span>
                        {m.title}
                      </h3>
                      {hasAccess && (
                        <span
                          className={`flex-none text-[13px] font-semibold tabular-nums ${done === m.lessons.length && done > 0 ? "text-blue" : "text-faint"}`}
                        >
                          {done}/{m.lessons.length}
                        </span>
                      )}
                    </div>
                    {m.description && <p className="mt-1 text-[15px] text-muted">{m.description}</p>}
                    {(m.video_title || extra) && (
                      <p className="mt-2.5 inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-full bg-blue-soft py-1 pr-3 pl-1 text-[12px] font-semibold text-blue-deep">
                        {m.video_title && (
                          <>
                            <span className="grid size-5 place-items-center rounded-full bg-blue text-white">
                              <Icon name="play" size={10} />
                            </span>
                            Vidéo {n}
                            {m.video_minutes ? ` · ${m.video_minutes} min` : ""}
                          </>
                        )}
                        {extra && <span>{m.video_title ? `· ${extra}` : extra}</span>}
                      </p>
                    )}
                    {lessonList(m)}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <aside className="grid gap-4 lg:sticky lg:top-[148px]">
          {hasAccess ? (
            <section className={`${BOX} rise grid gap-4 p-6`} style={{ "--i": 2 } as React.CSSProperties}>
              <h2 className="text-[19px] font-bold tracking-[-0.02em]">
                Comment utiliser ce cahier<span className="text-blue">.</span>
              </h2>
              <p className="text-[14px] leading-relaxed text-muted">{cover.guide.intro}</p>
              <ol className="grid gap-2.5">
                {cover.guide.steps.map((step, i) => {
                  const last = i === cover.guide.steps.length - 1;
                  return (
                    <li
                      key={step.title}
                      className={`grid gap-1 rounded-2xl p-4 ${last ? "bg-blue text-white" : "bg-blue-soft shadow-[inset_0_0_0_1px_#d6e6fb]"}`}
                    >
                      <span className={`text-[12px] font-bold ${last ? "text-white/75" : "text-blue"}`}>{i + 1}</span>
                      <b className="text-[15px] font-semibold">{step.title}</b>
                      <span className={`text-[13px] leading-relaxed ${last ? "text-white/85" : "text-ink-soft"}`}>{step.text}</span>
                    </li>
                  );
                })}
              </ol>
              {workbook && (
                <a href={workbook} className={`${BTN2} w-full`}>
                  <Icon name="download" size={16} />
                  Télécharger le cahier PDF
                </a>
              )}
            </section>
          ) : (
            <section id="acces" className={`${BOX} rise grid scroll-mt-40 gap-3 p-6`} style={{ "--i": 2 } as React.CSSProperties}>
              <h2 className="text-[19px] font-bold tracking-[-0.02em]">
                Accéder à la formation<span className="text-blue">.</span>
              </h2>
              {buyPanel}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

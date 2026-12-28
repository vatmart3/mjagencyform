import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VideoBar } from "@/components/espace/Cahier";
import { Icon } from "@/components/espace/Icon";
import { Markdown } from "@/components/espace/Markdown";
import { BTN, BTN2 } from "@/components/espace/styles";
import { LessonBlocks } from "@/components/lecon/Blocks";
import { DoneButton } from "@/components/lecon/DoneButton";
import { LessonNav, NotesPanel, Reveal } from "@/components/lecon/LessonParts";
import { LessonQuestions } from "@/components/lecon/LessonQuestions";
import { LessonProvider } from "@/components/lecon/LessonState";
import { Sommaire, SommaireMobile, type TocData, type TocState } from "@/components/lecon/Sommaire";
import { VideoPlayer } from "@/components/lecon/VideoPlayer";
import { requireProfile } from "@/lib/auth";
import { getLesson, lessonNumbers, lessonsOf, moduleNumber, workbookHref, type LessonResource } from "@/lib/classroom";
import { euro, fileSize, SLUG, UUID } from "@/lib/format";
import { isOnSale } from "@/lib/sale";
import { stripeReady } from "@/lib/stripe";
import { createClient } from "@/lib/supabase/server";
import { BuyForm } from "@/components/espace/BuyForm";
import { DeductionNote } from "@/components/espace/DeductionNote";
import { deduct, type Deduction, referralTerms } from "@/lib/parrainage";

type Params = PageProps<"/classe/[slug]/[lessonId]">;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { lessonId } = await params;
  if (!UUID.test(lessonId)) return { title: "Leçon" };
  const supabase = await createClient();
  const { data } = await supabase.from("lessons").select("title").eq("id", lessonId).maybeSingle();
  return { title: data?.title ?? "Leçon" };
}

export default async function LessonPage({ params, searchParams }: Params) {
  const profile = await requireProfile();
  const { slug, lessonId } = await params;
  if (!SLUG.test(slug) || !UUID.test(lessonId)) notFound();
  const isAdmin = profile.role === "admin";
  // Aperçu « comme un élève » (équipe) : ?eleve=1
  const sp = await searchParams;
  const asStudent = isAdmin && sp.eleve === "1";
  const data = await getLesson(slug, lessonId, profile.id, asStudent);
  if (!data) notFound();

  const { formation: f, lesson, module: mod, moduleIndex, indexInModule, index, prev, next, done, content, draft } = data;
  const sectioned = f.modules.length > 1;
  const numbers = lessonNumbers(f);
  const all = lessonsOf(f);
  const number = sectioned ? (numbers.get(lesson.id) ?? "") : String(index + 1);
  const keep = asStudent ? "?eleve=1" : "";
  const href = (id: string) => `/classe/${slug}/${id}${keep}`;
  const bilanHref = `/classe/${slug}/bilan`;

  // ---- Sommaire ---------------------------------------------------------
  const stateOf = (l: (typeof all)[number]): TocState => {
    if (data.completed.has(l.id)) return "done";
    if (l.status !== "publiee") return "soon";
    if (!data.hasAccess && !l.is_preview) return "locked";
    if (data.opened.has(l.id)) return "started";
    return "todo";
  };
  const toc: TocData = {
    slug,
    title: f.title,
    current: lesson.id,
    done: all.filter((l) => data.completed.has(l.id)).length,
    total: all.length,
    workbook: data.hasAccess ? workbookHref(f) : null,
    sections: f.modules.map((m, mi) => ({
      id: m.id,
      title: `${moduleNumber(f, mi)}. ${m.title}`,
      lessons: m.lessons.map((l, li) => ({
        id: l.id,
        title: l.title,
        minutes: l.duration_minutes,
        num: sectioned ? String(li + 1) : String(all.indexOf(l) + 1),
        state: stateOf(l),
      })),
    })),
  };

  const eyebrow = `Leçon ${number}${lesson.duration_minutes ? ` · ${lesson.duration_minutes} min` : ""}`;
  const moduleHasVideo = Boolean(mod.video_title);

  return (
    <LessonProvider
      key={lesson.id}
      slug={slug}
      lessonId={lesson.id}
      initialDone={done}
      canComplete={Boolean(content) && !draft && !asStudent}
      prevHref={prev ? href(prev.id) : null}
      nextHref={next ? href(next.id) : content && !draft ? bilanHref : null}
    >
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 min-[900px]:grid-cols-[320px_minmax(0,1fr)] min-[900px]:gap-8">
        <aside className="sticky top-[92px] hidden max-h-[calc(100dvh-112px)] overflow-y-auto overscroll-contain rounded-[22px] bg-white px-1 py-4 shadow-[0_0_0_1px_#ececf0,0_8px_24px_-12px_rgb(0_0_0/0.08)] min-[900px]:block">
          <Sommaire data={toc} />
        </aside>

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">
          <div className="flex items-center justify-between gap-3 min-[900px]:hidden">
            <SommaireMobile data={toc} />
            <Link href="/classe" className="-my-3 min-w-0 truncate py-3 text-[14px] font-semibold text-blue hover:underline">
              Salle de classe
            </Link>
          </div>

          {sp.achat === "merci" && !data.hasAccess && (
            <p role="status" className="rounded-2xl bg-[#e9f7ee] px-4 py-3 text-[14px] text-[#16653a]">
              Paiement reçu, merci ! Votre accès s’ouvre dans quelques secondes : rechargez la page.
            </p>
          )}
          {sp.achat === "merci" && data.hasAccess && (
            <p role="status" className="rounded-2xl bg-[#e9f7ee] px-4 py-3 text-[14px] text-[#16653a]">
              Paiement reçu, merci ! Toute la formation est ouverte.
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
          {sp.cahier === "indisponible" && (
            <p role="alert" className="rounded-2xl bg-mist px-4 py-3 text-[14px] text-ink-soft">
              Le cahier PDF n’est pas encore en ligne. L’équipe le dépose très bientôt.
            </p>
          )}

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-[#fff8e7] px-4 py-3 text-[14px] text-[#6b4400] shadow-[inset_0_0_0_1px_#f2e0b0]">
              <b className="font-semibold">
                {asStudent ? "Aperçu comme un élève" : draft ? "Brouillon · visible par l’équipe seulement" : "Vue équipe"}
              </b>
              <span className="flex flex-wrap gap-3">
                <Link
                  href={`/classe/${slug}/${lesson.id}${asStudent ? "" : "?eleve=1"}`}
                  className="font-semibold underline underline-offset-2"
                >
                  {asStudent ? "Revenir à la vue équipe" : "Voir comme un élève"}
                </Link>
                <Link href={`/admin/formations/${slug}/lecons/${lesson.id}`} className="font-semibold underline underline-offset-2">
                  Modifier la leçon
                </Link>
              </span>
            </div>
          )}

          <Reveal>
            <header className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                {sectioned && (
                  <p className="mb-1 text-[14px] font-medium text-muted">
                    {moduleNumber(f, moduleIndex)}. {mod.title}
                  </p>
                )}
                <p className="text-[12px] font-semibold tracking-[0.1em] text-blue uppercase">{eyebrow}</p>
                <h1 className="mt-2 text-[clamp(1.6rem,4.2vw,2rem)] leading-[1.18] font-semibold tracking-[-0.02em] text-ink">
                  {lesson.title}
                </h1>
              </div>
              {content && !draft && !asStudent && <DoneButton />}
            </header>
          </Reveal>

          {!content ? (
            draft ? (
              <Soon title={lesson.title} />
            ) : (
              <Locked
                slug={slug}
                title={f.title}
                price={f.price_online_cents}
                due={f.price_online_cents != null ? deduct(await referralTerms(profile.id), f.price_online_cents) : null}
                onSale={await isOnSale(f.id)}
                preview={data.previewLesson && data.previewLesson.id !== lesson.id ? href(data.previewLesson.id) : null}
              />
            )
          ) : (
            <>
              {content.videoPlanned ? (
                <Reveal delay={0.05}>
                  <VideoPlayer
                    key={lesson.id}
                    player={content.video}
                    lessonId={lesson.id}
                    minutes={lesson.duration_minutes}
                    startAt={content.videoPosition}
                    title={lesson.title}
                    canSave={!draft && !asStudent}
                  />
                </Reveal>
              ) : (
                moduleHasVideo &&
                indexInModule > 0 && (
                  <VideoBar
                    href={href(mod.lessons[0].id)}
                    label={`Vidéo ${moduleNumber(f, moduleIndex)}${mod.video_minutes ? ` · ${mod.video_minutes} min` : ""}`}
                    title={mod.video_title}
                    hint={`Dans la leçon ${numbers.get(mod.lessons[0].id) ?? ""}`}
                  />
                )
              )}

              {content.essentials.length > 0 && (
                <Reveal delay={0.1}>
                  <section className="rounded-[20px] bg-[#EEF5FD] p-5 sm:p-6">
                    <h2 className="text-[19px] font-semibold text-ink">L’essentiel en {content.essentials.length} points</h2>
                    <ul className="mt-3 grid gap-2.5">
                      {content.essentials.map((e, i) => (
                        <li key={i} className="flex items-start gap-3 text-[16px] leading-relaxed text-ink-soft">
                          <span className="mt-0.5 grid size-6 flex-none place-items-center rounded-full bg-blue text-white">
                            <Icon name="check" size={14} />
                          </span>
                          {e}
                        </li>
                      ))}
                    </ul>
                  </section>
                </Reveal>
              )}

              {draft && !content.body && content.blocks.length === 0 && (
                <div className="rounded-[20px] bg-mist px-5 py-8 text-center">
                  <h2 className="text-[17px] font-semibold">Contenu à venir</h2>
                  <p className="mx-auto mt-1.5 max-w-[30em] text-[15px] text-muted">
                    Cette leçon est en brouillon : les élèves voient « Bientôt disponible ». Ajoutez son contenu dans le
                    back-office, puis publiez-la.
                  </p>
                </div>
              )}

              {content.body && (
                <Reveal delay={0.12}>
                  <Markdown
                    source={content.body}
                    ctx={{ formationId: f.id, lessonId: lesson.id, responses: content.responses, workbookHref: workbookHref(f) }}
                  />
                </Reveal>
              )}

              {content.blocks.length > 0 && (
                <Reveal delay={0.15}>
                  <LessonBlocks
                    blocks={content.blocks}
                    target={{ formationId: f.id, lessonId: lesson.id }}
                    responses={content.responses}
                  />
                </Reveal>
              )}

              {(content.resources.length > 0 || content.slidesPdf) && (
                <Resources resources={content.resources} slides={content.slidesPdf} />
              )}

              {!asStudent && <NotesPanel key={lesson.id} lessonId={lesson.id} initial={content.note} />}
            </>
          )}

          <div className="border-t border-[#ececf0] pt-6">
            <LessonNav
              prev={prev ? { href: href(prev.id), title: prev.title } : null}
              next={
                next
                  ? { href: href(next.id), title: next.title }
                  : content && !draft
                    ? { href: bilanHref, title: "Formation terminée", label: "Terminer la formation" }
                    : null
              }
            />
            <p className="mt-3 hidden text-center text-[12px] text-faint min-[900px]:block">
              Raccourcis : <kbd className="font-sans font-semibold">←</kbd> <kbd className="font-sans font-semibold">→</kbd>{" "}
              pour changer de leçon, <kbd className="font-sans font-semibold">T</kbd> pour marquer comme terminé.
            </p>
          </div>

          {content && !asStudent && (
            <LessonQuestions slug={slug} lesson={lesson} questions={content.questions} profile={profile} isAdmin={isAdmin} />
          )}
        </div>
      </div>
    </LessonProvider>
  );
}

function Resources({ resources, slides }: { resources: LessonResource[]; slides: string | null }) {
  const items: LessonResource[] = [
    ...(slides ? [{ id: "slides", title: "Les diapositives (PDF)", kind: "pdf", size_bytes: null, url: slides, external: false }] : []),
    ...resources,
  ];
  return (
    <section aria-labelledby="ressources">
      <h2 id="ressources" className="mb-3 text-[19px] font-semibold text-ink">
        Ressources
      </h2>
      <ul className="grid gap-2">
        {items.map((r) => (
          <li key={r.id} className="flex items-center gap-3 rounded-2xl bg-white p-3 pl-4 shadow-[0_0_0_1px_#e5e5ea]">
            <span className="grid size-10 flex-none place-items-center rounded-xl bg-blue-soft text-blue">
              <Icon name={r.external ? "link" : "file"} size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block truncate text-[15px] font-semibold text-ink">{r.title}</b>
              <span className="block text-[13px] text-muted">
                {r.external ? "Lien" : r.kind === "pdf" ? "PDF" : "Fichier"}
                {r.size_bytes ? ` · ${fileSize(r.size_bytes)}` : ""}
              </span>
            </span>
            <a
              href={r.url}
              {...(r.external ? { target: "_blank", rel: "noopener noreferrer" } : { download: "" })}
              className={`${BTN2} h-11 flex-none px-4`}
            >
              <Icon name={r.external ? "out" : "download"} size={16} />
              <span className="max-sm:sr-only">{r.external ? "Ouvrir" : "Télécharger"}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Soon({ title }: { title: string }) {
  return (
    <div className="grid justify-items-center gap-3 rounded-[20px] bg-mist px-6 py-12 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-white text-blue shadow-[0_6px_20px_-8px_rgb(0_0_0/0.25)]">
        <Icon name="clock" size={24} />
      </span>
      <h2 className="text-[20px] font-semibold">Bientôt disponible</h2>
      <p className="max-w-[32em] text-[15px] text-muted">
        « {title} » est en préparation. Elle apparaîtra ici dès qu’elle sera prête : votre progression vous attend.
      </p>
    </div>
  );
}

function Locked({
  slug,
  title,
  price,
  due,
  onSale,
  preview,
}: {
  slug: string;
  title: string;
  price: number | null;
  due: Deduction | null;
  onSale: boolean;
  preview: string | null;
}) {
  const canBuy = price != null && price > 0 && onSale && stripeReady();
  return (
    <div className="grid justify-items-center gap-3 rounded-[20px] bg-mist px-6 py-12 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-white text-ink shadow-[0_6px_20px_-8px_rgb(0_0_0/0.25)]">
        <Icon name="lock" size={24} />
      </span>
      <h2 className="max-w-[26em] text-[20px] font-semibold">Cette leçon fait partie de « {title} ».</h2>
      <p className="max-w-[34em] text-[15px] text-muted">
        Le programme reste visible ; le contenu s’ouvre avec la formation.{" "}
        {price == null ? "Le prix sera bientôt annoncé." : `Accès en ligne : ${euro(price)}.`}
        {price != null && !onSale && " L’achat ouvrira quand toutes les leçons et les vidéos seront prêtes."}
      </p>
      <div className="mt-1 flex flex-wrap justify-center gap-2">
        {canBuy && (
          <div className="grid w-full max-w-[400px] gap-3">
            {due && <DeductionNote d={due} onMist />}
            <BuyForm slug={slug} label={`Acheter la formation · ${euro(due?.toPay ?? price!)}`} onMist />
          </div>
        )}
        {price == null && <span className={`${BTN2} cursor-default`}>Prix à venir</span>}
        {preview && (
          <Link href={preview} className={canBuy ? BTN2 : BTN}>
            Voir la leçon gratuite
          </Link>
        )}
      </div>
    </div>
  );
}

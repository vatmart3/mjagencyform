import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/espace/Avatar";
import { LessonBadge, ModuleCover, VideoBar } from "@/components/espace/Cahier";
import { ConfirmButton } from "@/components/espace/ConfirmButton";
import { Icon } from "@/components/espace/Icon";
import { Markdown } from "@/components/espace/Markdown";
import { Progress } from "@/components/espace/Progress";
import { BACK, BOX, BTN, BTN2, PILL } from "@/components/espace/styles";
import { TextForm } from "@/components/espace/TextForm";
import { requireProfile } from "@/lib/auth";
import { getLesson, lessonNumbers, moduleNumber, workbookHref, type Formation, type VideoSource } from "@/lib/classroom";
import { ago, displayName } from "@/lib/community";
import { cahierCover } from "@/lib/covers";
import { duration, fileSize, SLUG, UUID } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import {
  answerQuestion,
  askQuestion,
  deleteAnswer,
  deleteQuestion,
  saveNote,
  setLessonDone,
  setResolved,
} from "../../actions";

type Params = PageProps<"/classe/[slug]/[lessonId]">;

async function load({ params }: Params) {
  const profile = await requireProfile();
  const { slug, lessonId } = await params;
  if (!SLUG.test(slug) || !UUID.test(lessonId)) notFound();
  const data = await getLesson(slug, lessonId, profile.id);
  if (!data) notFound();
  return { profile, data };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { lessonId } = await params;
  if (!UUID.test(lessonId)) return { title: "Leçon" };
  const supabase = await createClient();
  const { data } = await supabase.from("lessons").select("title").eq("id", lessonId).maybeSingle();
  return { title: data?.title ?? "Leçon" };
}

export default async function LessonPage(props: Params) {
  const { profile, data } = await load(props);
  const { formation: f, lesson, module: mod, moduleIndex, indexInModule, prev, next, done, content } = data;
  const isAdmin = profile.role === "admin";
  const slug = f.slug;
  const numbers = lessonNumbers(f);
  const modNum = moduleNumber(f, moduleIndex);
  // Après la dernière leçon : la page de fin, si la formation en a une.
  const nextTarget = next?.id ?? (f.outro ? "bilan" : null);
  const hasModuleVideo = Boolean(mod.video_title || content?.moduleVideo);
  const cover = cahierCover(slug);
  const lessonNo = numbers.get(lesson.id) ?? "";
  const videoLabel = `Vidéo ${modNum}${mod.video_minutes ? ` · ${mod.video_minutes} min` : ""}`;
  // Page de module (comme dans le cahier) sur la première leçon d'un module filmé.
  const moduleCover =
    content && hasModuleVideo && indexInModule === 0 ? (
      <ModuleCover
        number={modNum}
        title={mod.title}
        description={mod.description}
        meta={[
          `Vidéo ${modNum}${mod.video_minutes ? ` · environ ${mod.video_minutes} minutes` : ""}`,
          cover?.modules[modNum],
        ]
          .filter(Boolean)
          .join(" · ")}
      >
        <ModuleVideo label={videoLabel} title={mod.video_title} player={content.moduleVideo} />
      </ModuleCover>
    ) : null;

  const toc = (
    <Toc formation={f} numbers={numbers} current={lesson.id} completed={data.completed} hasAccess={data.hasAccess} percent={data.percent} />
  );

  return (
    <div>
      <Link href={`/classe/${slug}`} className={BACK}>
        <Icon name="left" size={16} />
        {f.title}
      </Link>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className={`${BOX} sticky top-[148px] hidden max-h-[calc(100dvh-170px)] overflow-y-auto p-5 lg:block`}>{toc}</aside>

        <div className="grid min-w-0 gap-5">
          <details className={`${BOX} group px-5 py-4 lg:hidden`}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-semibold">
              Programme · {data.percent} %
              <Icon name="down" size={18} className="transition group-open:rotate-180" />
            </summary>
            <div className="mt-4">{toc}</div>
          </details>

          <article className={`${BOX} rise p-4 sm:p-6`}>
            {moduleCover && <div className="mb-6">{moduleCover}</div>}
            <div className="flex items-start justify-between gap-4 px-2 sm:px-0">
              <div className="min-w-0">
                <small className="text-[12px] font-semibold tracking-[0.1em] text-blue uppercase">
                  Module {modNum} · {mod.title}
                  {lesson.duration_minutes ? ` · ${duration(lesson.duration_minutes)}` : ""}
                </small>
                <h1 className="mt-2 flex items-start gap-2.5 text-[clamp(1.4rem,2.6vw,1.75rem)] leading-[1.2] font-semibold tracking-[-0.01em]">
                  {lessonNo && <LessonBadge n={lessonNo} className="mt-[0.18em]" />}
                  <span className="sr-only">Leçon {lessonNo} : </span>
                  <span className="min-w-0">{lesson.title}</span>
                </h1>
              </div>
              {content && (
                <form action={setLessonDone.bind(null, slug, lesson.id, !done, null)}>
                  <button
                    type="submit"
                    aria-pressed={done}
                    aria-label={done ? "Leçon terminée — décocher" : "Marquer comme terminée"}
                    title={done ? "Terminée" : "Marquer comme terminée"}
                    className={`grid size-11 flex-none place-items-center rounded-full transition active:scale-90 ${
                      done ? "bg-blue text-white shadow-[var(--shadow-blue)]" : "text-faint shadow-[inset_0_0_0_2px_#d2d2d7] hover:text-blue"
                    }`}
                  >
                    <Icon name="check" size={22} />
                  </button>
                </form>
              )}
            </div>

            {!content ? (
              <Locked formation={f} preview={data.previewLesson?.id ?? null} />
            ) : (
              <div className="mt-5 grid gap-6 px-2 sm:px-0">
                {hasModuleVideo && indexInModule > 0 && (
                  <VideoBar
                    href={`/classe/${slug}/${mod.lessons[0].id}`}
                    label={videoLabel}
                    title={mod.video_title}
                    hint={`Dans la leçon ${numbers.get(mod.lessons[0].id) ?? ""}`}
                  />
                )}

                {content.video && (
                  <video
                    src={content.video}
                    controls
                    playsInline
                    preload="metadata"
                    controlsList="nodownload"
                    className="aspect-video w-full rounded-2xl bg-ink"
                  />
                )}

                {content.slideImages.length > 0 && (
                  <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2" aria-label="Diapositives">
                    {content.slideImages.map((src, i) => (
                      // eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire
                      <img
                        key={src}
                        src={src}
                        alt={`Diapositive ${i + 1}`}
                        loading="lazy"
                        className="aspect-video w-[88%] flex-none snap-center rounded-2xl bg-mist object-contain"
                      />
                    ))}
                  </div>
                )}

                {(content.slidesPdf || content.resources.length > 0) && (
                  <section>
                    <h2 className="mb-2.5 text-[17px] font-semibold">Ressources</h2>
                    <div className="flex flex-wrap gap-2">
                      {content.slidesPdf && (
                        <a href={content.slidesPdf} target="_blank" rel="noopener noreferrer" className={`${BTN2} h-10 text-[14px]`}>
                          <Icon name="file" size={16} />
                          Les diapositives (PDF)
                        </a>
                      )}
                      {content.resources.map((r) => (
                        <a key={r.id} href={r.url!} className={`${BTN2} h-10 text-[14px]`}>
                          <Icon name="download" size={16} />
                          {r.title}
                          {r.size_bytes ? <small className="font-normal text-faint">{fileSize(r.size_bytes)}</small> : null}
                        </a>
                      ))}
                    </div>
                  </section>
                )}

                {content.body ? (
                  <Markdown
                    source={content.body}
                    ctx={{ formationId: f.id, responses: content.responses, workbookHref: workbookHref(f) }}
                  />
                ) : (
                  !content.video &&
                  content.slideImages.length === 0 && (
                    <div className="rounded-2xl bg-mist px-5 py-8 text-center">
                      <h2 className="text-[17px] font-semibold">Contenu en préparation</h2>
                      <p className="mx-auto mt-1.5 max-w-[30em] text-[15px] text-muted">
                        {lesson.summary ??
                          "Jérémy et Matheis finalisent cette leçon. Elle apparaîtra ici dès qu’elle sera prête."}
                      </p>
                    </div>
                  )
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f0f0f3] pt-5">
                  <span className="text-[14px] text-muted">
                    {done
                      ? "Leçon terminée."
                      : next
                        ? "Terminé ? La leçon suivante s’ouvre aussitôt."
                        : "C’est la dernière leçon de la formation."}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {prev && (
                      <Link href={`/classe/${slug}/${prev.id}`} className={BTN2}>
                        <Icon name="left" size={16} />
                        Précédente
                      </Link>
                    )}
                    {!done ? (
                      <form action={setLessonDone.bind(null, slug, lesson.id, true, nextTarget)}>
                        <button type="submit" className={BTN}>
                          J’ai terminé
                          <Icon name="arrow" size={16} />
                        </button>
                      </form>
                    ) : next ? (
                      <Link href={`/classe/${slug}/${next.id}`} className={BTN}>
                        Leçon suivante
                        <Icon name="arrow" size={16} />
                      </Link>
                    ) : (
                      f.outro && (
                        <Link href={`/classe/${slug}/bilan`} className={BTN}>
                          Voir mon bilan
                          <Icon name="arrow" size={16} />
                        </Link>
                      )
                    )}
                  </div>
                </div>
              </div>
            )}
          </article>

          {content && (
            <div className="grid items-start gap-5 xl:grid-cols-2">
              <section className={`${BOX} p-5`}>
                <h2 className="mb-1 text-[17px] font-semibold">Mes notes</h2>
                <p className="mb-3 text-[13px] text-muted">Vos notes restent privées : même l’équipe ne les voit pas.</p>
                <TextForm
                  action={saveNote.bind(null, slug, lesson.id)}
                  name="content"
                  label="Mes notes"
                  placeholder="Ce que vous retenez, ce que vous voulez essayer dans votre commerce…"
                  maxLength={20000}
                  defaultValue={content.note}
                  submitLabel="Enregistrer"
                  pendingLabel="Enregistrement…"
                  reset={false}
                  layout="stacked"
                />
              </section>

              <section className={`${BOX} p-5`}>
                <h2 className="mb-3 text-[17px] font-semibold">Questions sur cette leçon</h2>
                <div className="mb-4 grid gap-4">
                  {content.questions.length === 0 && (
                    <p className="text-[14px] text-muted">Pas encore de question. L’équipe répond à chacune.</p>
                  )}
                  {content.questions.map((q) => {
                    const mine = q.author_id === profile.id;
                    return (
                      <div key={q.id} className="grid gap-2">
                        <div className="flex items-start gap-2.5">
                          <Avatar member={q.author} size="sm" />
                          <div className="min-w-0 flex-1 rounded-2xl bg-mist px-3.5 py-2.5 text-[15px]">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <b className="text-[14px]">{displayName(q.author)}</b>
                              <time dateTime={q.created_at} className="text-[12px] text-faint">
                                {ago(q.created_at)}
                              </time>
                              {q.is_resolved && <span className={`${PILL} bg-white px-2 py-px text-[11px] text-blue-deep`}>Résolue</span>}
                            </div>
                            <p className="mt-0.5 whitespace-pre-line [overflow-wrap:anywhere]">{q.body}</p>
                          </div>
                        </div>
                        {q.answers.map((a) => (
                          <div key={a.id} className="ml-11 flex items-start gap-2.5">
                            <Avatar member={a.author} size="sm" />
                            <div className="min-w-0 flex-1 rounded-2xl bg-blue-soft px-3.5 py-2.5 text-[15px]">
                              <div className="flex flex-wrap items-baseline gap-2">
                                <b className="text-[14px]">{displayName(a.author)}</b>
                                <span className={`${PILL} bg-white/70 px-2 py-px text-[11px] text-blue-deep`}>Équipe</span>
                                <time dateTime={a.created_at} className="text-[12px] text-faint">
                                  {ago(a.created_at)}
                                </time>
                                {isAdmin && (
                                  <form action={deleteAnswer.bind(null, slug, lesson.id, a.id)} className="ml-auto">
                                    <ConfirmButton
                                      question="Supprimer cette réponse ?"
                                      label="Supprimer la réponse"
                                      className="grid size-7 place-items-center rounded-full text-faint hover:bg-white hover:text-ink"
                                    >
                                      <Icon name="trash" size={15} />
                                    </ConfirmButton>
                                  </form>
                                )}
                              </div>
                              <p className="mt-0.5 whitespace-pre-line [overflow-wrap:anywhere]">{a.body}</p>
                            </div>
                          </div>
                        ))}
                        {(mine || isAdmin) && (
                          <div className="ml-11 flex flex-wrap items-center gap-1">
                            <form action={setResolved.bind(null, slug, lesson.id, q.id, !q.is_resolved)}>
                              <button type="submit" className="rounded-full px-2.5 py-1 text-[13px] font-semibold text-muted hover:bg-mist hover:text-ink">
                                {q.is_resolved ? "Rouvrir" : "Marquer résolue"}
                              </button>
                            </form>
                            <form action={deleteQuestion.bind(null, slug, lesson.id, q.id)}>
                              <ConfirmButton
                                question="Supprimer cette question et ses réponses ?"
                                className="rounded-full px-2.5 py-1 text-[13px] font-semibold text-muted hover:bg-mist hover:text-danger"
                              >
                                Supprimer
                              </ConfirmButton>
                            </form>
                          </div>
                        )}
                        {isAdmin && (
                          <div className="ml-11">
                            <TextForm
                              action={answerQuestion.bind(null, slug, lesson.id, q.id)}
                              name="body"
                              label="Répondre à la question"
                              placeholder="Répondre au nom de l’équipe"
                              maxLength={8000}
                              submitLabel="Répondre"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <TextForm
                  action={askQuestion.bind(null, slug, lesson.id)}
                  name="body"
                  label="Votre question"
                  placeholder="Posez votre question à l’équipe"
                  maxLength={4000}
                  submitLabel="Envoyer"
                />
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Toc({
  formation,
  numbers,
  current,
  completed,
  hasAccess,
  percent,
}: {
  formation: Formation;
  numbers: Map<string, string>;
  current: string;
  completed: Set<string>;
  hasAccess: boolean;
  percent: number;
}) {
  return (
    <nav aria-label="Programme" className="grid gap-4">
      <div className="grid gap-2">
        <h2 className="text-[16px] leading-[1.3] font-semibold">{formation.title}</h2>
        {hasAccess && <Progress percent={percent} />}
      </div>
      {formation.modules.map((m, i) => (
        <div key={m.id}>
          <h3 className="mb-1 flex items-baseline justify-between gap-2 text-[13px] font-semibold text-faint">
            <span>
              {moduleNumber(formation, i)}. {m.title}
            </span>
            {hasAccess && (
              <span className="tabular-nums">
                {m.lessons.filter((l) => completed.has(l.id)).length}/{m.lessons.length}
              </span>
            )}
          </h3>
          <ul className="grid">
            {m.lessons.map((l) => {
              const open = hasAccess || l.is_preview;
              const isCurrent = l.id === current;
              const done = completed.has(l.id);
              const cls = `-mx-2 flex items-center gap-2 rounded-xl px-2 py-2 text-[14px] leading-snug ${
                isCurrent ? "bg-blue-soft font-semibold text-blue-deep" : open ? "hover:bg-mist" : "text-faint"
              }`;
              const mark = done ? (
                <Icon name="check" size={16} className="text-blue" />
              ) : !open ? (
                <Icon name="lock" size={15} />
              ) : null;
              return (
                <li key={l.id}>
                  {open ? (
                    <Link href={`/classe/${formation.slug}/${l.id}`} aria-current={isCurrent ? "page" : undefined} className={cls}>
                      <span className="w-7 flex-none text-[12px] text-faint tabular-nums">{numbers.get(l.id)}</span>
                      <span className="min-w-0 flex-1">{l.title}</span>
                      {mark}
                    </Link>
                  ) : (
                    <span className={cls}>
                      <span className="w-7 flex-none text-[12px] text-faint tabular-nums">{numbers.get(l.id)}</span>
                      <span className="min-w-0 flex-1">{l.title}</span>
                      {mark}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Locked({ formation, preview }: { formation: Formation; preview: string | null }) {
  return (
    <div className="mt-6 grid justify-items-center gap-3 rounded-2xl bg-mist px-6 py-10 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-white text-ink shadow-[0_6px_20px_-8px_rgb(0_0_0/0.25)]">
        <Icon name="lock" size={24} />
      </span>
      <h2 className="text-[19px] font-semibold">Cette leçon fait partie de « {formation.title} ».</h2>
      <p className="max-w-[34em] text-[15px] text-muted">
        Le programme reste visible, le contenu s’ouvre avec la formation. L’achat en ligne arrive bientôt ; les ateliers
        en petit groupe à Sète sont déjà au calendrier.
      </p>
      <div className="mt-1 flex flex-wrap justify-center gap-2">
        {preview && (
          <Link href={`/classe/${formation.slug}/${preview}`} className={BTN}>
            Voir la leçon d’essai
          </Link>
        )}
        <Link href="/calendrier" className={BTN2}>
          Voir le calendrier
        </Link>
      </div>
    </div>
  );
}

function ModuleVideo({ label, title, player }: { label: string; title: string | null; player: VideoSource | null }) {
  if (player) {
    return player.kind === "iframe" ? (
      <iframe
        src={player.src}
        title={title ?? label}
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        loading="lazy"
        className="aspect-video w-full rounded-2xl bg-black"
      />
    ) : (
      <video
        src={player.src}
        controls
        playsInline
        preload="metadata"
        controlsList="nodownload"
        className="aspect-video w-full rounded-2xl bg-black"
      />
    );
  }
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white/[0.07] px-4 py-3.5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)]">
      <span className="grid size-10 flex-none place-items-center rounded-full bg-white/10 text-white">
        <Icon name="play" size={17} />
      </span>
      <span className="grid min-w-0 gap-0.5">
        <b className="text-[15px] font-semibold text-white">Vidéo bientôt disponible</b>
        <span className="text-[13px] text-white/65">
          {title ? `« ${title} » · ` : ""}La fiche ci-dessous suffit pour avancer : la vidéo apparaîtra ici dès qu’elle sera en ligne.
        </span>
      </span>
    </div>
  );
}

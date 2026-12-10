import { Avatar } from "@/components/espace/Avatar";
import { ConfirmButton } from "@/components/espace/ConfirmButton";
import { Icon } from "@/components/espace/Icon";
import { BOX, PILL } from "@/components/espace/styles";
import { TextForm } from "@/components/espace/TextForm";
import type { LessonQuestion } from "@/lib/classroom";
import { ago, displayName } from "@/lib/community";
import {
  answerQuestion,
  askQuestion,
  deleteAnswer,
  deleteQuestion,
  setResolved,
} from "@/app/(espace)/classe/actions";

/** Questions des élèves sous une leçon ; l'équipe y répond. */
export function LessonQuestions({
  slug,
  lesson,
  questions,
  profile,
  isAdmin,
}: {
  slug: string;
  lesson: { id: string };
  questions: LessonQuestion[];
  profile: { id: string };
  isAdmin: boolean;
}) {
  const content = { questions };
  return (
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
  );
}

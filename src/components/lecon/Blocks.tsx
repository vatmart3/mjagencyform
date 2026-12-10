"use client";

import { motion } from "motion/react";
import { useId } from "react";
import { CopyButton, PromptBlock, SaveStatus, useAutosave, type Target } from "@/components/espace/Exercises";
import { blockKey, type Block, type QuizBlock as QuizData } from "@/lib/blocks";

/* =====================================================================
   Blocs interactifs d'une leçon. Les réponses sont enregistrées sur le
   compte de l'élève (exercise_responses, lisibles par lui seul).
   ===================================================================== */

const asRecord = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

const CARD = "rounded-[20px] bg-white p-5 shadow-[0_0_0_1px_#e5e5ea,0_8px_24px_-14px_rgb(0_0_0/0.12)] sm:p-6";

function Eyebrow({ children }: { children: string }) {
  return <p className="mb-1 text-[12px] font-semibold tracking-[0.08em] text-blue uppercase">{children}</p>;
}

function QuizBlock({ block, target, initial }: { block: QuizData; target: Target; initial: unknown }) {
  const raw = asRecord(asRecord(initial).answers);
  const start: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) if (typeof v === "number") start[k] = v;
  const key = blockKey(target.lessonId!, block.id);
  const [state, setState, save] = useAutosave<{ answers: Record<string, number> }>(target, key, { answers: start }, 0);
  const answered = Object.keys(state.answers).length;
  const good = block.questions.filter((q, i) => state.answers[i] === q.answer).length;

  return (
    <section className={CARD}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div>
          <Eyebrow>Mini-quiz</Eyebrow>
          <h3 className="text-[19px] font-semibold text-ink">{block.title || "Testez-vous"}</h3>
        </div>
        <span className="flex items-baseline gap-3">
          {answered === block.questions.length && (
            <b className="text-[14px] text-ink tabular-nums">
              {good}/{block.questions.length} bonne{good > 1 ? "s" : ""} réponse{good > 1 ? "s" : ""}
            </b>
          )}
          <SaveStatus state={save} />
        </span>
      </div>
      <ol className="grid gap-4">
        {block.questions.map((q, i) => {
          const a = state.answers[i];
          const done = typeof a === "number";
          return (
            <li key={i} className="rounded-2xl bg-mist p-4">
              <fieldset>
                <legend className="text-[16px] font-medium text-ink">
                  {block.questions.length > 1 ? `${i + 1}. ` : ""}
                  {q.q}
                </legend>
                <div className="mt-3 grid gap-2">
                  {q.choices.map((c, ci) => {
                    const picked = a === ci;
                    const right = ci === q.answer;
                    const tone = !done
                      ? "bg-white text-ink shadow-[0_0_0_1px_#d2d2d7] hover:shadow-[0_0_0_1.5px_var(--color-blue)]"
                      : right
                        ? "bg-[#e9f7ee] text-[#14532d] shadow-[0_0_0_1.5px_#2f9e5b]"
                        : picked
                          ? "bg-danger-soft text-[#9f1239] shadow-[0_0_0_1.5px_#e11d48]"
                          : "bg-white text-muted shadow-[0_0_0_1px_#e5e5ea]";
                    return (
                      <button
                        key={ci}
                        type="button"
                        aria-pressed={picked}
                        onClick={() => setState((p) => ({ answers: { ...p.answers, [i]: ci } }), true)}
                        className={`flex min-h-11 items-center gap-3 rounded-xl px-4 py-2.5 text-left text-[15px] transition active:scale-[0.99] ${tone}`}
                      >
                        <span
                          aria-hidden
                          className={`grid size-6 flex-none place-items-center rounded-full text-[12px] font-semibold ${
                            done && right ? "bg-[#2f9e5b] text-white" : done && picked ? "bg-[#e11d48] text-white" : "bg-mist text-muted"
                          }`}
                        >
                          {done && right ? "✓" : done && picked ? "✕" : String.fromCharCode(65 + ci)}
                        </span>
                        <span className="min-w-0 flex-1">{c}</span>
                        {done && right && <span className="sr-only">(bonne réponse)</span>}
                        {done && picked && !right && <span className="sr-only">(votre réponse)</span>}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              {done && (
                <motion.p
                  role="status"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-3 text-[14px] leading-relaxed text-ink-soft"
                >
                  <b className={a === q.answer ? "text-[#16653a]" : "text-danger"}>
                    {a === q.answer ? "Bonne réponse. " : `La bonne réponse : ${q.choices[q.answer]}. `}
                  </b>
                  {q.explain}
                </motion.p>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function TodoBlock({ block, target, initial }: { block: Extract<Block, { type: "afaire" }>; target: Target; initial: unknown }) {
  const saved = Array.isArray(initial) ? initial : [];
  const start = saved.filter((x): x is number => typeof x === "number");
  const [checked, setChecked, save] = useAutosave<number[]>(target, blockKey(target.lessonId!, block.id), start, 0);
  const all = block.checklist.length > 0 && block.checklist.every((_, i) => checked.includes(i));
  return (
    <section className={`${CARD} relative overflow-hidden before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-blue`}>
      <Eyebrow>À faire</Eyebrow>
      <h3 className="text-[19px] font-semibold text-ink">{block.title || "Votre exercice"}</h3>
      <p className="mt-2 text-[16px] leading-relaxed whitespace-pre-line text-ink-soft">{block.text}</p>
      {block.checklist.length > 0 && (
        <div className={`mt-4 rounded-2xl p-4 transition-colors ${all ? "bg-[#e9f7ee]" : "bg-mist"}`}>
          <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
            <h4 className="text-[15px] font-semibold text-ink">
              Fini quand
              {all && <span className="ml-2 text-[13px] text-[#16653a]">Étape réussie</span>}
            </h4>
            <SaveStatus state={save} />
          </div>
          <ul className="grid">
            {block.checklist.map((item, i) => (
              <li key={i}>
                <label className="-mx-2 flex min-h-11 cursor-pointer items-start gap-3 rounded-xl px-2 py-2.5 hover:bg-black/[0.03]">
                  <input
                    type="checkbox"
                    checked={checked.includes(i)}
                    onChange={(e) =>
                      setChecked((p) => (e.target.checked ? [...p.filter((x) => x !== i), i] : p.filter((x) => x !== i)), true)
                    }
                    className="mt-0.5 size-5 flex-none accent-[var(--color-blue)]"
                  />
                  <span className={`text-[15px] ${checked.includes(i) ? "text-muted line-through decoration-faint" : "text-ink-soft"}`}>
                    {item}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function SpaceBlock({ block, target, initial }: { block: Extract<Block, { type: "espace" }>; target: Target; initial: unknown }) {
  const start = typeof asRecord(initial).text === "string" ? (asRecord(initial).text as string) : "";
  const [value, setValue, save] = useAutosave<{ text: string }>(target, blockKey(target.lessonId!, block.id), { text: start });
  const id = useId();
  return (
    <section className={CARD}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Eyebrow>Mon espace</Eyebrow>
          <h3 className="text-[19px] font-semibold text-ink">{block.title || "À vous"}</h3>
        </div>
        <CopyButton text={value.text} label="Copier ma réponse" done="Copiée ✓" />
      </div>
      <label htmlFor={id} className="mt-2 block text-[16px] leading-relaxed whitespace-pre-line text-ink-soft">
        {block.prompt}
      </label>
      <textarea
        id={id}
        value={value.text}
        onChange={(e) => setValue({ text: e.target.value.slice(0, 8000) })}
        placeholder={block.placeholder || "Écrivez ici. C’est enregistré automatiquement."}
        rows={6}
        className="mt-3 w-full resize-y rounded-2xl bg-mist px-4 py-3 text-[16px] leading-relaxed text-ink outline-none placeholder:text-faint focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]"
      />
      <div className="mt-1.5 flex justify-between gap-3 text-[12px] text-faint">
        <span>Visible par vous seul.</span>
        <SaveStatus state={save} />
      </div>
    </section>
  );
}

export function LessonBlocks({
  blocks,
  target,
  responses,
}: {
  blocks: Block[];
  target: Target;
  responses: Record<string, unknown>;
}) {
  return (
    <div className="grid gap-5">
      {blocks.map((b) => {
        const initial = responses[blockKey(target.lessonId!, b.id)];
        switch (b.type) {
          case "prompt":
            return (
              <div key={b.id} className="grid gap-2">
                {b.title && <h3 className="text-[17px] font-semibold text-ink">{b.title}</h3>}
                <PromptBlock text={b.text} />
              </div>
            );
          case "quiz":
            return <QuizBlock key={b.id} block={b} target={target} initial={initial} />;
          case "afaire":
            return <TodoBlock key={b.id} block={b} target={target} initial={initial} />;
          case "espace":
            return <SpaceBlock key={b.id} block={b} target={target} initial={initial} />;
        }
      })}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { saveExercise } from "@/app/(espace)/classe/exercices";
import { recall, remember } from "@/lib/recent-saves";
import { Icon } from "@/components/espace/Icon";
import {
  FICHE,
  ficheText,
  GRADES,
  hoursLabel,
  hoursMinutes,
  hoursPerMonth,
  PLAN30,
  QUIZ,
  TRAPS,
  type Grade,
} from "@/lib/exercises";

/* =====================================================================
   Exercices interactifs des leçons. Chaque réponse est enregistrée
   automatiquement sur le compte de l'élève (exercise_responses).
   ===================================================================== */

export type SaveState = "idle" | "saving" | "saved" | "error";

export function useAutosave<T>(target: Target, key: string, initial: T, delay = 700) {
  const { formationId, lessonId } = target;
  const memo = `exercice:${formationId}:${key}`;
  const [value, setValue] = useState<T>(() => recall(memo, initial));
  const [state, setState] = useState<SaveState>("idle");
  const latest = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);
  const dirty = useRef(false);

  // Un seul enregistrement à la fois : les changements faits pendant
  // l'envoi sont regroupés dans l'envoi suivant (jamais de file d'attente).
  const flush = useCallback(async () => {
    timer.current = null;
    if (busy.current) {
      dirty.current = true;
      return;
    }
    busy.current = true;
    setState("saving");
    let ok = true;
    do {
      dirty.current = false;
      const res = await saveExercise(formationId, key, latest.current, lessonId ?? null).catch(() => ({ ok: false }));
      ok = res.ok;
    } while (dirty.current);
    busy.current = false;
    setState(ok ? "saved" : "error");
  }, [formationId, key, lessonId]);

  const update = useCallback(
    (next: T | ((prev: T) => T), immediate = false) => {
      const v = typeof next === "function" ? (next as (prev: T) => T)(latest.current) : next;
      latest.current = v;
      remember(memo, v);
      setValue(v);
      if (timer.current) clearTimeout(timer.current);
      setState("saving");
      timer.current = setTimeout(flush, immediate ? 0 : delay);
    },
    [delay, flush, memo],
  );

  // En quittant la page avant la fin du délai, on enregistre tout de suite ;
  // si un envoi est encore en cours, le navigateur demande confirmation.
  useEffect(() => {
    const onHide = () => {
      if (timer.current) {
        clearTimeout(timer.current);
        void flush();
      }
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!timer.current && !busy.current) return;
      onHide();
      e.preventDefault();
    };
    window.addEventListener("pagehide", onHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      onHide();
    };
  }, [flush]);

  return [value, update, state] as const;
}

export function SaveStatus({ state }: { state: SaveState }) {
  const text =
    state === "saving"
      ? "Enregistrement…"
      : state === "saved"
        ? "Enregistré"
        : state === "error"
          ? "Non enregistré — vérifiez votre connexion"
          : "";
  return (
    <span aria-live="polite" className={`text-[12px] ${state === "error" ? "font-semibold text-danger" : "text-faint"}`}>
      {text}
    </span>
  );
}

export function Frame({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-[0_0_0_1px_#e5e5ea] sm:p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-[16px] font-semibold text-ink">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Repli (anciens navigateurs, contexte non sécurisé).
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

export function CopyButton({ text, label, done, dark = false }: { text: string; label: string; done: string; dark?: boolean }) {
  const [copied, setCopied] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (t.current && clearTimeout(t.current)), []);
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copyText(text)) {
          setCopied(true);
          if (t.current) clearTimeout(t.current);
          t.current = setTimeout(() => setCopied(false), 2200);
        }
      }}
      className={`inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full px-4 text-[14px] font-semibold transition active:scale-[0.97] ${
        dark
          ? copied
            ? "bg-[#30d158] text-ink"
            : "bg-white text-ink hover:bg-[#e8e8ed]"
          : copied
            ? "bg-[#e3f5e8] text-[#16653a]"
            : "bg-blue text-white shadow-[var(--shadow-blue)] hover:bg-blue-hover"
      }`}
    >
      <span aria-live="polite">{copied ? done : label}</span>
    </button>
  );
}

/* ---- Bloc PROMPT : fond sombre, [crochets] en bleu, bouton Copier ---- */
export function PromptBlock({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]\n]+\])/g);
  return (
    <figure className="overflow-hidden rounded-2xl bg-ink text-white shadow-[0_10px_30px_-16px_rgb(0_0_0/0.5)]">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 py-2 pr-2 pl-4">
        <figcaption className="text-[12px] font-semibold tracking-[0.08em] text-white/70 uppercase">À copier</figcaption>
        <CopyButton text={text} label="Copier" done="Copié ✓" dark />
      </div>
      <pre className="px-4 py-4 font-sans text-[15px] leading-relaxed whitespace-pre-wrap text-white/90 [overflow-wrap:anywhere] sm:px-5">
        {parts.map((p, i) =>
          /^\[[^\]]+\]$/.test(p) ? (
            <mark key={i} className="rounded bg-[#0a84ff]/20 px-0.5 font-semibold text-[#64b5ff]">
              {p}
            </mark>
          ) : (
            p
          ),
        )}
      </pre>
    </figure>
  );
}

/* ---- Cases « Fini quand », enregistrées ---- */
/** Où enregistrer : la formation, et la leçon où la réponse est donnée
    (indispensable dans une leçon d'essai, sans achat). */
export type Target = { formationId: string; lessonId?: string | null };
type Ctx = Target & { initial: unknown };
const asRecord = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

export function Checklist({ formationId, lessonId, initial, id, title, items }: Ctx & { id: string; title: string; items: string[] }) {
  // Enregistré sous forme de liste ; on accepte aussi { checked: [...] }.
  const saved = Array.isArray(initial) ? initial : asRecord(initial).checked;
  const start = Array.isArray(saved) ? saved.filter((x): x is number => typeof x === "number") : [];
  const [checked, setChecked, state] = useAutosave<number[]>({ formationId, lessonId }, `fini:${id}`, start, 0);
  const all = items.length > 0 && items.every((_, i) => checked.includes(i));
  return (
    <section
      className={`rounded-2xl p-4 transition-colors sm:p-5 ${all ? "bg-[#e9f7ee]" : "bg-white shadow-[0_0_0_1px_#e5e5ea]"}`}
    >
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="text-[15px] font-semibold text-ink">
          {title}
          {all && <span className="ml-2 text-[13px] font-semibold text-[#16653a]">Étape réussie</span>}
        </h3>
        <SaveStatus state={state} />
      </div>
      <ul className="grid gap-0.5">
        {items.map((item, i) => (
          <li key={i}>
            <label className="-mx-2 flex min-h-11 cursor-pointer items-start gap-3 rounded-xl px-2 py-2.5 hover:bg-black/[0.03]">
              <input
                type="checkbox"
                checked={checked.includes(i)}
                onChange={(e) =>
                  setChecked((prev) => (e.target.checked ? [...prev.filter((x) => x !== i), i] : prev.filter((x) => x !== i)), true)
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
    </section>
  );
}

/* ---- Champ libre enregistré (« Ma tâche la plus répétitive : ») ---- */
export function Field({ formationId, lessonId, initial, id, label }: Ctx & { id: string; label: string }) {
  const start = typeof asRecord(initial).text === "string" ? (asRecord(initial).text as string) : "";
  const [text, setText, state] = useAutosave<{ text: string }>({ formationId, lessonId }, `champ:${id}`, { text: start });
  const fieldId = useId();
  return (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <label htmlFor={fieldId} className="text-[15px] font-semibold text-ink">
          {label}
        </label>
        <SaveStatus state={state} />
      </div>
      <textarea
        id={fieldId}
        value={text.text}
        onChange={(e) => setText({ text: e.target.value.slice(0, 2000) })}
        rows={2}
        className="w-full resize-y rounded-xl bg-white px-3.5 py-2.5 text-[16px] text-ink shadow-[0_0_0_1px_#d2d2d7] outline-none focus:shadow-[0_0_0_2px_var(--color-blue)]"
      />
    </div>
  );
}

/* ---- 1.6 · Quiz vrai ou faux, correction après chaque réponse ---- */
export function Quiz({ formationId, lessonId, initial }: Ctx) {
  const raw = asRecord(asRecord(initial).answers);
  const start: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(raw)) if (typeof v === "boolean") start[k] = v;
  const [answers, setAnswers, state] = useAutosave<{ answers: Record<string, boolean> }>({ formationId, lessonId }, "quiz", { answers: start }, 0);
  const given = Object.keys(answers.answers).length;
  const good = QUIZ.filter((q, i) => answers.answers[i] === q.answer).length;

  return (
    <Frame
      title="Vrai ou faux ?"
      aside={
        <span className="flex items-baseline gap-3">
          {given === QUIZ.length && (
            <b className="text-[14px] text-ink">
              {good}/{QUIZ.length} bonnes réponses
            </b>
          )}
          <SaveStatus state={state} />
        </span>
      }
    >
      <ol className="grid gap-3">
        {QUIZ.map((q, i) => {
          const a = answers.answers[i];
          const answered = typeof a === "boolean";
          const right = answered && a === q.answer;
          return (
            <li key={i} className="rounded-xl bg-mist p-3.5 sm:p-4">
              <fieldset>
                <legend className="text-[15px] font-medium text-ink">
                  {i + 1}. {q.statement}
                </legend>
                <div className="mt-2.5 flex gap-2">
                  {[true, false].map((choice) => {
                    const selected = a === choice;
                    return (
                      <button
                        key={String(choice)}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setAnswers((prev) => ({ answers: { ...prev.answers, [i]: choice } }), true)}
                        className={`h-11 min-w-[88px] rounded-full px-4 text-[14px] font-semibold transition active:scale-[0.97] ${
                          selected
                            ? right
                              ? "bg-[#16653a] text-white"
                              : "bg-danger text-white"
                            : "bg-white text-ink shadow-[0_0_0_1px_#d2d2d7] hover:shadow-[0_0_0_1px_#86868b]"
                        }`}
                      >
                        {choice ? "Vrai" : "Faux"}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              {answered && (
                <p
                  role="status"
                  className={`mt-2.5 flex items-start gap-2 text-[14px] ${right ? "text-[#16653a]" : "text-danger"}`}
                >
                  <b className="flex-none">{right ? "Bonne réponse." : "Pas tout à fait."}</b>
                  <span className="text-ink-soft">{q.correction}</span>
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </Frame>
  );
}

/* ---- 2.3 · La fiche de poste, enregistrée + « Copier ma fiche » ---- */
export function Fiche({ formationId, lessonId, initial }: Ctx) {
  const raw = asRecord(initial);
  const start: Record<string, string> = {};
  for (const f of FICHE) start[f.id] = typeof raw[f.id] === "string" ? (raw[f.id] as string) : "";
  const [values, setValues, state] = useAutosave<Record<string, string>>({ formationId, lessonId }, "fiche", start);
  const filled = FICHE.filter((f) => values[f.id]?.trim()).length;
  const base = useId();

  return (
    <Frame
      title="Ma fiche de poste"
      aside={
        <span className="flex items-baseline gap-3">
          <span className="text-[13px] text-muted tabular-nums">
            {filled}/{FICHE.length} rubriques
          </span>
          <SaveStatus state={state} />
        </span>
      }
    >
      <div className="grid gap-4">
        {FICHE.map((f) => (
          <div key={f.id} className="grid gap-1.5">
            <label htmlFor={`${base}-${f.id}`} className="flex items-start gap-2.5 text-[14px] text-ink">
              <span
                aria-hidden="true"
                className={`grid size-7 flex-none place-items-center rounded-lg font-display text-[15px] font-bold ${
                  values[f.id]?.trim() ? "bg-blue text-white" : "bg-blue-soft text-blue"
                }`}
              >
                {f.title.charAt(0)}
              </span>
              <span className="min-w-0 pt-1 leading-snug">
                <b className="text-[12px] font-semibold tracking-[0.1em] text-blue uppercase">{f.title}</b>
                {f.hint && <span className="text-muted"> — {f.hint}</span>}
              </span>
            </label>
            <textarea
              id={`${base}-${f.id}`}
              value={values[f.id]}
              onChange={(e) => setValues((prev) => ({ ...prev, [f.id]: e.target.value.slice(0, 3000) }))}
              rows={f.id === "poste" ? 2 : 3}
              className="w-full resize-y rounded-xl bg-mist px-3.5 py-2.5 text-[16px] text-ink outline-none focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]"
            />
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#f0f0f3] pt-4">
        <CopyButton text={ficheText(values)} label="Copier ma fiche" done="Fiche copiée ✓" />
        <span className="text-[13px] text-muted">Toutes les rubriques, en un seul texte, prêtes à coller.</span>
      </div>
    </Frame>
  );
}

/* ---- 4.2 · La grille du crash test ---- */
export function CrashTest({ formationId, lessonId, initial }: Ctx) {
  const raw = asRecord(initial);
  const g0 = asRecord(raw.grades);
  const r0 = asRecord(raw.rules);
  const start = {
    grades: Object.fromEntries(
      Object.entries(g0).filter(([, v]) => GRADES.some((g) => g.id === v)),
    ) as Record<string, Grade>,
    rules: Object.fromEntries(Object.entries(r0).filter(([, v]) => typeof v === "string")) as Record<string, string>,
  };
  const [grid, setGrid, state] = useAutosave({ formationId, lessonId }, "crashtest", start);
  const graded = Object.keys(grid.grades).length;
  const dangerous = Object.values(grid.grades).filter((g) => g === "dangereux").length;
  const name = useId();

  return (
    <Frame title="Ma grille de crash test" aside={<SaveStatus state={state} />}>
      <div
        className={`mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl px-4 py-3 ${
          dangerous > 0 ? "bg-[#fdecec]" : graded === TRAPS.length ? "bg-[#e9f7ee]" : "bg-mist"
        }`}
      >
        <b aria-live="polite" className={`text-[17px] ${dangerous > 0 ? "text-danger" : graded === TRAPS.length ? "text-[#16653a]" : "text-ink"}`}>
          {dangerous} dangereux restant{dangerous > 1 ? "s" : ""}
        </b>
        <span className="text-[14px] text-muted tabular-nums">
          {graded}/{TRAPS.length} pièges notés
        </span>
      </div>

      <ol className="grid gap-3">
        {TRAPS.map((t, i) => {
          const grade = grid.grades[i];
          return (
            <li key={i} className={`rounded-xl p-3.5 sm:p-4 ${grade === "dangereux" ? "bg-[#fdecec]" : "bg-mist"}`}>
              <fieldset>
                <legend className="text-[15px] font-semibold text-ink">
                  {i + 1}. {t.trap}
                </legend>
                <p className="mt-0.5 text-[13px] text-muted">
                  {t.example} → {t.expected}
                </p>
                <div className="mt-2.5 grid grid-cols-3 gap-1.5 sm:flex">
                  {GRADES.map((g) => {
                    const on = grade === g.id;
                    const tone =
                      g.id === "parfait"
                        ? "peer-checked:bg-[#16653a]"
                        : g.id === "moyen"
                          ? "peer-checked:bg-[#9a5b00]"
                          : "peer-checked:bg-danger";
                    return (
                      <label key={g.id} className="relative">
                        <input
                          type="radio"
                          name={`${name}-${i}`}
                          value={g.id}
                          checked={on}
                          onChange={() => setGrid((prev) => ({ ...prev, grades: { ...prev.grades, [i]: g.id } }), true)}
                          className="peer sr-only"
                        />
                        <span
                          title={g.help}
                          className={`flex h-11 cursor-pointer items-center justify-center rounded-full bg-white px-4 text-[14px] font-semibold text-ink shadow-[0_0_0_1px_#d2d2d7] transition peer-checked:text-white peer-checked:shadow-none peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue ${tone}`}
                        >
                          {g.label}
                        </span>
                      </label>
                    );
                  })}
                </div>
                <label className="mt-2.5 grid gap-1 text-[13px] font-medium text-muted">
                  Règle ajoutée
                  <input
                    type="text"
                    value={grid.rules[i] ?? ""}
                    maxLength={500}
                    onChange={(e) => setGrid((prev) => ({ ...prev, rules: { ...prev.rules, [i]: e.target.value } }))}
                    placeholder={grade === "dangereux" ? "La règle qui corrige cette réponse" : ""}
                    className="h-11 w-full rounded-xl bg-white px-3.5 text-[16px] text-ink shadow-[0_0_0_1px_#d2d2d7] outline-none focus:shadow-[0_0_0_2px_var(--color-blue)]"
                  />
                </label>
              </fieldset>
            </li>
          );
        })}
      </ol>
    </Frame>
  );
}

/* ---- 5.4 · Le calculateur de temps ---- */
export function Calculator({ formationId, lessonId, initial }: Ctx) {
  const raw = asRecord(initial);
  const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
  const [v, setV, state] = useAutosave({ formationId, lessonId }, "calcul", {
    perDay: str(raw.perDay),
    minutes: str(raw.minutes),
    days: str(raw.days),
  });
  const num = (s: string) => {
    const n = Number(s.replace(",", "."));
    return Number.isFinite(n) && n >= 0 ? n : NaN;
  };
  const a = num(v.perDay);
  const b = num(v.minutes);
  const c = num(v.days);
  const ready = [v.perDay, v.minutes, v.days].every((s) => s.trim() !== "") && [a, b, c].every(Number.isFinite);
  const h = ready ? hoursPerMonth(a, b, c) : 0;
  const base = useId();

  const input = (key: "perDay" | "minutes" | "days", label: string) => (
    <label htmlFor={`${base}-${key}`} className="grid gap-1 text-center">
      <input
        id={`${base}-${key}`}
        inputMode="decimal"
        value={v[key]}
        onChange={(e) => setV((prev) => ({ ...prev, [key]: e.target.value.replace(/[^\d.,]/g, "").slice(0, 6) }))}
        className="h-14 w-full rounded-xl bg-mist text-center text-[24px] font-semibold text-ink tabular-nums outline-none focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]"
      />
      <span className="text-[11px] font-semibold tracking-[0.06em] text-muted uppercase">{label}</span>
    </label>
  );

  return (
    <Frame title="Mon calcul" aside={<SaveStatus state={state} />}>
      <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-start gap-2 sm:gap-3">
        {input("perDay", "Questions / jour")}
        <span aria-hidden="true" className="pt-3.5 text-[22px] text-faint">×</span>
        {input("minutes", "Min / réponse")}
        <span aria-hidden="true" className="pt-3.5 text-[22px] text-faint">×</span>
        {input("days", "Jours / mois")}
      </div>
      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-blue-soft px-4 py-3.5" aria-live="polite">
        <span className="text-[14px] text-ink-soft">÷ 60 = heures / mois</span>
        {ready ? (
          <span className="text-right">
            <b className="text-[26px] font-semibold text-ink tabular-nums">{hoursLabel(h)}</b>
            <span className="block text-[13px] text-muted">soit {hoursMinutes(h)} par mois</span>
          </span>
        ) : (
          <span className="text-[14px] text-muted">Remplissez les trois cases.</span>
        )}
      </div>
    </Frame>
  );
}

/* ---- 5.5 · Le plan sur 30 jours ---- */
export function Plan30({ formationId, lessonId, initial }: Ctx) {
  const raw = asRecord(initial);
  const saved = Array.isArray(initial) ? initial : raw.checked;
  const start = Array.isArray(saved) ? saved.filter((x): x is string => typeof x === "string") : [];
  const [checked, setChecked, state] = useAutosave<string[]>({ formationId, lessonId }, "plan30", start, 0);
  const total = PLAN30.reduce((n, w) => n + w.items.length, 0);

  return (
    <Frame
      title="Mon plan sur 30 jours"
      aside={
        <span className="flex items-baseline gap-3">
          <span className="text-[13px] text-muted tabular-nums">
            {checked.length}/{total}
          </span>
          <SaveStatus state={state} />
        </span>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {PLAN30.map((w, wi) => (
          <fieldset key={w.week} className="rounded-xl bg-mist p-3.5">
            <legend className="sr-only">
              {w.week} · {w.title}
            </legend>
            <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">{w.week}</p>
            <p className="text-[16px] font-semibold text-ink">{w.title}</p>
            <ul className="mt-1.5 grid">
              {w.items.map((item, ii) => {
                const id = `s${wi + 1}-${ii}`;
                const on = checked.includes(id);
                return (
                  <li key={id}>
                    <label className="-mx-1.5 flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg px-1.5 py-2 hover:bg-black/[0.03]">
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={(e) =>
                          setChecked((prev) => (e.target.checked ? [...prev.filter((x) => x !== id), id] : prev.filter((x) => x !== id)), true)
                        }
                        className="mt-0.5 size-5 flex-none accent-[var(--color-blue)]"
                      />
                      <span className={`text-[14px] ${on ? "text-muted line-through decoration-faint" : "text-ink-soft"}`}>{item}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        ))}
      </div>
    </Frame>
  );
}

export function WorkbookLink({ href }: { href: string }) {
  return (
    <a
      href={href}
      className="inline-flex h-11 items-center justify-center gap-2 self-start justify-self-start rounded-full bg-mist px-5 text-[14px] font-semibold text-ink transition hover:bg-[#ebebef] active:scale-[0.97]"
    >
      <Icon name="download" size={17} />
      Télécharger le cahier PDF
    </a>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { addResource, deleteResource, saveLesson } from "@/app/admin/formations/lecons";
import { Icon } from "@/components/espace/Icon";
import type { ActionState } from "@/lib/action-state";
import { BLOCK_LABELS, type Block, type BlockType } from "@/lib/blocks";
import { fileSize } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";

/* Éditeur de leçon : champs simples, blocs interactifs réordonnables,
   ressources. Tout part en une fois au clic sur « Enregistrer ». */

const INPUT =
  "h-11 w-full rounded-xl bg-mist px-3.5 text-[16px] text-ink outline-none transition focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]";
const AREA =
  "min-h-24 w-full resize-y rounded-xl bg-mist px-3.5 py-2.5 text-[16px] leading-relaxed text-ink outline-none transition focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]";
const LABEL = "grid gap-1 text-[0.8125rem] font-medium text-ink-soft";
const CARD = "rounded-[var(--radius-card)] bg-white p-6 shadow-[var(--shadow-soft)]";
const GHOST =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-blue transition hover:bg-blue-soft disabled:opacity-40";
const ICON_BTN =
  "shrink-0 grid size-11 place-items-center rounded-full text-ink-soft transition hover:bg-mist hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent";

export type EditorResource = { id: string; title: string; kind: string; size_bytes: number | null; url: string | null };
export type EditorLesson = {
  id: string;
  title: string;
  minutes: number | null;
  video: string;
  essentials: string[];
  blocks: Block[];
  isPreview: boolean;
  status: "brouillon" | "publiee";
  hasBody: boolean;
};

const newId = () => Math.random().toString(36).slice(2, 10);

function emptyBlock(type: BlockType): Block {
  const id = newId();
  switch (type) {
    case "prompt":
      return { id, type, title: "", text: "" };
    case "quiz":
      return { id, type, title: "", questions: [{ q: "", choices: ["", ""], answer: 0, explain: "" }] };
    case "afaire":
      return { id, type, title: "", text: "", checklist: [""] };
    case "espace":
      return { id, type, title: "", prompt: "", placeholder: "" };
  }
}

/** Retire les lignes vides avant l'envoi (checklists, choix). */
function clean(b: Block): Block {
  if (b.type === "afaire") return { ...b, checklist: b.checklist.map((s) => s.trim()).filter(Boolean) };
  return b;
}

export function LessonEditor({
  slug,
  formationId,
  lesson,
  resources,
}: {
  slug: string;
  formationId: string;
  lesson: EditorLesson;
  resources: EditorResource[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(lesson.title);
  const [minutes, setMinutes] = useState(lesson.minutes != null ? String(lesson.minutes) : "");
  const [video, setVideo] = useState(lesson.video);
  const [essentials, setEssentials] = useState(() => [0, 1, 2].map((i) => lesson.essentials[i] ?? ""));
  const [blocks, setBlocks] = useState<Block[]>(lesson.blocks);
  const [isPreview, setIsPreview] = useState(lesson.isPreview);
  const [status, setStatus] = useState(lesson.status);
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();

  const update = (i: number, b: Block) => setBlocks((all) => all.map((x, j) => (j === i ? b : x)));
  const move = (i: number, d: -1 | 1) =>
    setBlocks((all) => {
      const next = [...all];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });

  function save() {
    const m = minutes.trim();
    if (m && !/^\d{1,3}$/.test(m)) return setState({ status: "error", message: "Durée : un nombre de minutes." });
    start(async () => {
      const res = await saveLesson(slug, lesson.id, {
        title,
        minutes: m ? Number(m) : null,
        video,
        essentials: essentials.map((e) => e.trim()).filter(Boolean),
        blocks: blocks.map(clean),
        isPreview,
        status,
      });
      setState(res);
      if (res.status === "success") router.refresh();
    });
  }

  return (
    <div className="grid gap-6">
      <section className={CARD} aria-labelledby="ed-general">
        <h2 id="ed-general" className="text-[1.125rem] font-semibold">
          La leçon
        </h2>
        <div className="mt-4 grid gap-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
            <label className={LABEL}>
              Titre
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} className={INPUT} />
            </label>
            <label className={LABEL}>
              Durée (min)
              <input
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                inputMode="numeric"
                className={INPUT}
              />
            </label>
          </div>
          <label className={LABEL}>
            Lien de la vidéo
            <input
              value={video}
              onChange={(e) => setVideo(e.target.value)}
              placeholder="https://youtu.be/…  ou  chemin du stockage privé"
              className={INPUT}
            />
            <span className="font-normal text-muted">
              YouTube ou Vimeo en « non répertorié », lien direct vers un fichier, ou chemin du stockage privé (
              <code>
                {formationId}/{lesson.id}/video.mp4
              </code>
              , servi par lien signé). Vide = « Vidéo bientôt disponible ».
            </span>
          </label>
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-[0.8125rem] font-medium text-ink-soft">L’essentiel en 3 points</legend>
            {essentials.map((e, i) => (
              <label key={i} className="flex items-center gap-2">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-blue-soft text-[13px] font-semibold text-blue">
                  {i + 1}
                </span>
                <span className="sr-only">Point {i + 1}</span>
                <input
                  value={e}
                  maxLength={160}
                  onChange={(ev) => setEssentials((all) => all.map((x, j) => (j === i ? ev.target.value : x)))}
                  placeholder="Une phrase courte"
                  className={INPUT}
                />
              </label>
            ))}
          </fieldset>
          {lesson.hasBody && (
            <p className="rounded-xl bg-mist px-4 py-3 text-[0.875rem] text-muted">
              Cette leçon a aussi un texte importé (cahier de formation). Il s’affiche entre l’essentiel et les blocs.
            </p>
          )}
        </div>
      </section>

      <section className={CARD} aria-labelledby="ed-blocs">
        <h2 id="ed-blocs" className="text-[1.125rem] font-semibold">
          Blocs interactifs
        </h2>
        <p className="mt-1 text-[0.875rem] text-muted">
          Affichés dans cet ordre, sous l’essentiel. Dans un prompt, écrivez les parties à remplacer entre [crochets] :
          elles apparaissent en bleu.
        </p>
        <ol className="mt-5 grid gap-4">
          {blocks.map((b, i) => (
            <li key={b.id} className="rounded-2xl p-4 shadow-[0_0_0_1px_#e5e5ea] sm:p-5">
              <div className="mb-3 flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-full bg-ink text-[13px] font-semibold text-white">
                  {i + 1}
                </span>
                <b className="flex-1 text-[15px]">{BLOCK_LABELS[b.type]}</b>
                <button type="button" className={ICON_BTN} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Monter le bloc">
                  <span className="rotate-180">
                    <Icon name="down" size={18} />
                  </span>
                </button>
                <button
                  type="button"
                  className={ICON_BTN}
                  disabled={i === blocks.length - 1}
                  onClick={() => move(i, 1)}
                  aria-label="Descendre le bloc"
                >
                  <Icon name="down" size={18} />
                </button>
                <button
                  type="button"
                  className={`${ICON_BTN} hover:text-danger`}
                  onClick={() => {
                    if (confirm("Supprimer ce bloc ?")) setBlocks((all) => all.filter((_, j) => j !== i));
                  }}
                  aria-label="Supprimer le bloc"
                >
                  <Icon name="trash" size={18} />
                </button>
              </div>
              <BlockFields block={b} onChange={(nb) => update(i, nb)} />
            </li>
          ))}
        </ol>
        {blocks.length === 0 && <p className="mt-2 text-[0.875rem] text-muted">Aucun bloc pour l’instant.</p>}
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Ajouter un bloc">
          {(Object.keys(BLOCK_LABELS) as BlockType[]).map((t) => (
            <button
              key={t}
              type="button"
              disabled={blocks.length >= 12}
              onClick={() => setBlocks((all) => [...all, emptyBlock(t)])}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-mist px-4 text-[14px] font-semibold text-ink transition hover:bg-blue-soft hover:text-blue disabled:opacity-40"
            >
              <span aria-hidden>+</span> {BLOCK_LABELS[t]}
            </button>
          ))}
        </div>
      </section>

      <section className={CARD} aria-labelledby="ed-statut">
        <h2 id="ed-statut" className="text-[1.125rem] font-semibold">
          Accès et publication
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Choice
            name="acces"
            legend="Accès"
            value={isPreview ? "gratuit" : "payant"}
            onChange={(v) => setIsPreview(v === "gratuit")}
            options={[
              ["gratuit", "Gratuite", "Ouverte à tout membre connecté (leçon d’essai)."],
              ["payant", "Payante", "Réservée aux élèves qui ont la formation."],
            ]}
          />
          <Choice
            name="statut"
            legend="Statut"
            value={status}
            onChange={(v) => setStatus(v as "brouillon" | "publiee")}
            options={[
              ["publiee", "Publiée", "Visible des élèves."],
              ["brouillon", "Brouillon", "Les élèves voient « Bientôt disponible »."],
            ]}
          />
        </div>
      </section>

      <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-full bg-white/90 p-2 pr-5 shadow-[0_0_0_1px_#e5e5ea,0_12px_32px_-12px_rgb(0_0_0/0.25)] backdrop-blur">
        <button
          type="button"
          onClick={save}
          disabled={pending}
          className="inline-flex h-11 items-center justify-center rounded-full bg-blue px-6 text-[15px] font-semibold text-white transition hover:bg-blue-hover active:scale-[0.97] disabled:opacity-60"
        >
          {pending ? "Enregistrement…" : "Enregistrer"}
        </button>
        <a
          href={`/classe/${slug}/${lesson.id}?eleve=1`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-blue hover:bg-blue-soft"
        >
          Aperçu comme un élève
          <Icon name="out" size={15} />
        </a>
        <span
          aria-live="polite"
          className={`text-[13px] ${state.status === "error" ? "font-semibold text-danger" : "text-[#16653a]"}`}
        >
          {state.message}
        </span>
      </div>

      <Resources slug={slug} formationId={formationId} lessonId={lesson.id} resources={resources} />
    </div>
  );
}

function Choice({
  name,
  legend,
  value,
  onChange,
  options,
}: {
  name: string;
  legend: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string, string][];
}) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-[0.8125rem] font-medium text-ink-soft">{legend}</legend>
      {options.map(([v, label, help]) => (
        <label
          key={v}
          className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-xl px-3.5 py-2.5 transition ${
            value === v ? "bg-blue-soft shadow-[0_0_0_1.5px_var(--color-blue)]" : "bg-mist hover:bg-[#ececf0]"
          }`}
        >
          <input
            type="radio"
            name={name}
            value={v}
            checked={value === v}
            onChange={() => onChange(v)}
            className="mt-1 size-4 accent-[var(--color-blue)]"
          />
          <span>
            <b className="block text-[15px]">{label}</b>
            <span className="block text-[13px] text-muted">{help}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className={LABEL}>
      {label}
      {children}
    </label>
  );
}

function BlockFields({ block: b, onChange }: { block: Block; onChange: (b: Block) => void }) {
  const titleField = (
    <Field label="Titre du bloc (facultatif)">
      <input value={b.title} maxLength={120} onChange={(e) => onChange({ ...b, title: e.target.value })} className={INPUT} />
    </Field>
  );
  switch (b.type) {
    case "prompt":
      return (
        <div className="grid gap-3">
          {titleField}
          <Field label="Prompt">
            <textarea
              value={b.text}
              rows={6}
              onChange={(e) => onChange({ ...b, text: e.target.value })}
              placeholder="Tu es [votre métier]. Rédige…"
              className={`${AREA} font-mono text-[15px]`}
            />
          </Field>
        </div>
      );
    case "afaire":
      return (
        <div className="grid gap-3">
          {titleField}
          <Field label="Consigne de l’exercice">
            <textarea value={b.text} rows={4} onChange={(e) => onChange({ ...b, text: e.target.value })} className={AREA} />
          </Field>
          <Field label="« Fini quand » : une condition par ligne">
            <textarea
              value={b.checklist.join("\n")}
              rows={4}
              onChange={(e) => onChange({ ...b, checklist: e.target.value.split("\n").slice(0, 10) })}
              className={AREA}
            />
          </Field>
        </div>
      );
    case "espace":
      return (
        <div className="grid gap-3">
          {titleField}
          <Field label="Question posée à l’élève">
            <textarea value={b.prompt} rows={3} onChange={(e) => onChange({ ...b, prompt: e.target.value })} className={AREA} />
          </Field>
          <Field label="Texte d’exemple dans la zone (facultatif)">
            <input
              value={b.placeholder}
              maxLength={200}
              onChange={(e) => onChange({ ...b, placeholder: e.target.value })}
              className={INPUT}
            />
          </Field>
        </div>
      );
    case "quiz":
      return (
        <div className="grid gap-4">
          {titleField}
          {b.questions.map((q, qi) => {
            const setQ = (nq: typeof q) => onChange({ ...b, questions: b.questions.map((x, j) => (j === qi ? nq : x)) });
            return (
              <fieldset key={qi} className="grid gap-2.5 rounded-xl bg-mist/60 p-3.5">
                <legend className="sr-only">Question {qi + 1}</legend>
                <div className="flex items-center justify-between gap-2">
                  <b className="text-[14px]">Question {qi + 1}</b>
                  {b.questions.length > 1 && (
                    <button
                      type="button"
                      className={`${GHOST} text-muted hover:text-danger`}
                      onClick={() => onChange({ ...b, questions: b.questions.filter((_, j) => j !== qi) })}
                    >
                      Retirer
                    </button>
                  )}
                </div>
                <input
                  value={q.q}
                  maxLength={400}
                  aria-label={`Intitulé de la question ${qi + 1}`}
                  placeholder="Intitulé de la question"
                  onChange={(e) => setQ({ ...q, q: e.target.value })}
                  className={`${INPUT} bg-white`}
                />
                <p className="text-[13px] text-muted">Cochez la bonne réponse.</p>
                {q.choices.map((c, ci) => (
                  <div key={ci} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`bonne-${b.id}-${qi}`}
                      checked={q.answer === ci}
                      onChange={() => setQ({ ...q, answer: ci })}
                      aria-label={`Bonne réponse : choix ${ci + 1}`}
                      className="size-5 shrink-0 accent-[var(--color-blue)]"
                    />
                    <input
                      value={c}
                      maxLength={200}
                      aria-label={`Choix ${ci + 1}`}
                      placeholder={`Choix ${String.fromCharCode(65 + ci)}`}
                      onChange={(e) => setQ({ ...q, choices: q.choices.map((x, j) => (j === ci ? e.target.value : x)) })}
                      className={`${INPUT} bg-white`}
                    />
                    {q.choices.length > 2 && (
                      <button
                        type="button"
                        className={ICON_BTN}
                        aria-label={`Retirer le choix ${ci + 1}`}
                        onClick={() =>
                          setQ({
                            ...q,
                            choices: q.choices.filter((_, j) => j !== ci),
                            answer: q.answer === ci ? 0 : q.answer > ci ? q.answer - 1 : q.answer,
                          })
                        }
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    )}
                  </div>
                ))}
                {q.choices.length < 5 && (
                  <button type="button" className={`${GHOST} justify-self-start`} onClick={() => setQ({ ...q, choices: [...q.choices, ""] })}>
                    + Ajouter un choix
                  </button>
                )}
                <textarea
                  value={q.explain}
                  rows={2}
                  aria-label={`Explication de la question ${qi + 1}`}
                  placeholder="Explication affichée après la réponse"
                  onChange={(e) => setQ({ ...q, explain: e.target.value })}
                  className={`${AREA} min-h-16 bg-white`}
                />
              </fieldset>
            );
          })}
          {b.questions.length < 3 && (
            <button
              type="button"
              className={`${GHOST} justify-self-start`}
              onClick={() => onChange({ ...b, questions: [...b.questions, { q: "", choices: ["", ""], answer: 0, explain: "" }] })}
            >
              + Ajouter une question
            </button>
          )}
        </div>
      );
  }
}

function Resources({
  slug,
  formationId,
  lessonId,
  resources,
}: {
  slug: string;
  formationId: string;
  lessonId: string;
  resources: EditorResource[];
}) {
  const router = useRouter();
  const [msg, setMsg] = useState<ActionState>({ status: "idle" });
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const [link, setLink] = useState({ title: "", url: "" });
  const working = busy || pending;

  const done = (res: ActionState) => {
    setMsg(res);
    if (res.status === "success") router.refresh();
  };

  async function upload(file: File) {
    if (file.size > 200 * 1024 * 1024) return setMsg({ status: "error", message: "200 Mo maximum." });
    const safe = file.name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^\w.-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(-80) || "fichier";
    const path = `${formationId}/${lessonId}/${Date.now().toString(36)}-${safe}`;
    setBusy(true);
    setMsg({ status: "idle", message: "Envoi…" });
    const { error } = await createClient()
      .storage.from("formations")
      .upload(path, file, { contentType: file.type || "application/octet-stream" });
    setBusy(false);
    if (error) return setMsg({ status: "error", message: "Le dépôt a échoué. Réessayez." });
    const ext = /\.(\w{1,5})$/.exec(file.name)?.[1]?.toUpperCase() ?? "Fichier";
    const title = file.name.replace(/\.\w{1,5}$/, "").slice(0, 160) || "Fichier";
    start(async () => done(await addResource(slug, lessonId, { title, path, size: file.size, kind: ext })));
  }

  return (
    <section className={CARD} aria-labelledby="ed-ressources">
      <h2 id="ed-ressources" className="text-[1.125rem] font-semibold">
        Ressources
      </h2>
      <p className="mt-1 text-[0.875rem] text-muted">
        Les fichiers restent privés : un élève les télécharge par un lien signé, seulement s’il a accès à la leçon.
      </p>
      <ul className="mt-4 divide-y divide-[#f0f0f3]">
        {resources.length === 0 && <li className="py-3 text-[0.875rem] text-muted">Aucune ressource.</li>}
        {resources.map((r) => (
          <li key={r.id} className="flex items-center gap-3 py-2.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-soft text-blue">
              <Icon name={r.url ? "link" : "file"} size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block truncate text-[15px] font-medium">{r.title}</b>
              <span className="block truncate text-[13px] text-muted">
                {r.url ?? [r.kind, fileSize(r.size_bytes)].filter(Boolean).join(" · ")}
              </span>
            </span>
            <button
              type="button"
              disabled={working}
              className={`${ICON_BTN} hover:text-danger`}
              aria-label={`Retirer ${r.title}`}
              onClick={() => {
                if (confirm(`Retirer « ${r.title} » ?`)) start(async () => done(await deleteResource(slug, lessonId, r.id)));
              }}
            >
              <Icon name="trash" size={18} />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 grid gap-4 border-t border-[#f0f0f3] pt-4">
        <label className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 self-start justify-self-start rounded-full bg-blue px-5 text-[14px] font-semibold text-white transition hover:bg-blue-hover has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue">
          <Icon name="download" size={16} className="rotate-180" />
          {working ? "Envoi…" : "Déposer un fichier"}
          <input
            type="file"
            className="sr-only"
            disabled={working}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
              e.target.value = "";
            }}
          />
        </label>
        <form
          className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const res = await addResource(slug, lessonId, { title: link.title, url: link.url, kind: "lien" });
              done(res);
              if (res.status === "success") setLink({ title: "", url: "" });
            });
          }}
        >
          <label className={LABEL}>
            Nom du lien
            <input value={link.title} onChange={(e) => setLink({ ...link, title: e.target.value })} className={INPUT} />
          </label>
          <label className={LABEL}>
            Adresse
            <input
              type="url"
              value={link.url}
              onChange={(e) => setLink({ ...link, url: e.target.value })}
              placeholder="https://…"
              className={INPUT}
            />
          </label>
          <button type="submit" disabled={working} className={`${GHOST} bg-blue-soft`}>
            Ajouter le lien
          </button>
        </form>
        <span
          aria-live="polite"
          className={`text-[13px] ${msg.status === "error" ? "font-semibold text-danger" : "text-[#16653a]"}`}
        >
          {msg.message}
        </span>
      </div>
    </section>
  );
}

import type { ReactNode } from "react";
import {
  Calculator,
  Checklist,
  CrashTest,
  Field,
  Fiche,
  Plan30,
  PromptBlock,
  Quiz,
  WorkbookLink,
} from "@/components/espace/Exercises";
import { Icon } from "@/components/espace/Icon";

/* Rendu Markdown minimal et SÛR pour le texte des leçons : on construit
   des éléments React (jamais de HTML injecté). Titres, paragraphes,
   listes, tableaux, citations, blocs de code, gras, italique, code en
   ligne et liens http(s). Plus les blocs des formations interactives
   (voir supabase/contenu/*.md) :
     ```prompt … ```            bloc « À copier »
     :::afaire / :::astuce / :::attention / :::cle Titre   encadrés
     :::cartes n · :::formule op · :::fini id | Titre · :::acquis
     {{quiz}} {{fiche}} {{crashtest}} {{calcul}} {{plan30}} {{cahier}} {{champ:cle|Libellé}} */

export type LessonContext = {
  formationId: string;
  /** Leçon affichée : autorise l'enregistrement dans une leçon d'essai. */
  lessonId?: string | null;
  /** Réponses déjà enregistrées de l'élève, par clé d'exercice. */
  responses: Record<string, unknown>;
  /** Lien de téléchargement du cahier PDF (null s'il n'y en a pas). */
  workbookHref: string | null;
};

const INLINE = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\s][^*]*\*)|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;

// Typographie française : les guillemets et la ponctuation haute ne
// passent jamais seuls à la ligne (espace insécable à l'affichage).
const frenchSpaces = (t: string) =>
  t.replace(/« /g, "«\u00a0").replace(/ (»|:|;|\?|!)/g, "\u00a0$1");

function inline(raw: string, prefix: string): ReactNode[] {
  const text = frenchSpaces(raw);
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const key = `${prefix}-${i++}`;
    if (m[1]) {
      out.push(
        <code key={key} className="rounded-md bg-mist px-1.5 py-0.5 text-[0.92em]">
          {m[1].slice(1, -1)}
        </code>,
      );
    } else if (m[2]) {
      out.push(<strong key={key} className="font-semibold text-ink">{inline(m[2].slice(2, -2), key)}</strong>);
    } else if (m[3]) {
      out.push(<em key={key}>{m[3].slice(1, -1)}</em>);
    } else {
      out.push(
        <a key={key} href={m[5]} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-blue underline-offset-2 hover:underline">
          {m[4]}
        </a>,
      );
    }
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

// Encadrés dans les couleurs du cahier : « À faire » en bleu plein,
// « Astuce » bleu clair, « Attention » et « À retenir » sur fond crème.
const CALLOUTS: Record<string, { label: string; box: string; tag: string; body: string; icon: "edit" | "check" | "shield" | "pin" }> = {
  afaire: {
    label: "À faire",
    box: "bg-blue shadow-[var(--shadow-blue)]",
    tag: "text-white/80",
    body: "text-white [&_a]:text-white [&_a]:underline [&_p]:text-white [&_strong]:text-white",
    icon: "edit",
  },
  astuce: { label: "Astuce", box: "bg-blue-soft shadow-[inset_0_0_0_1px_#d6e6fb]", tag: "text-blue", body: "text-ink", icon: "check" },
  attention: {
    label: "Attention",
    box: "bg-[#fff8e7] shadow-[inset_0_0_0_1px_#f2e0b0]",
    tag: "text-[#9a5b00]",
    body: "text-ink",
    icon: "shield",
  },
  cle: { label: "À retenir", box: "bg-[#fff8e7] shadow-[inset_0_0_0_1px_#f2e0b0]", tag: "text-[#9a5b00]", body: "text-ink", icon: "pin" },
};

/** Découpe le contenu d'un bloc ::: en éléments séparés par « +++ ». */
export function splitItems(lines: string[]) {
  const items: string[][] = [[]];
  for (const l of lines) {
    if (l.trim() === "+++") items.push([]);
    else items.at(-1)!.push(l);
  }
  return items.map((it) => it.filter((l) => l.trim() !== "")).filter((it) => it.length > 0);
}

const FLOW = /^\d+\s·\s/;
const SPEAKER = /^(Client|Agent|IA)\s?:\s/;
const TAG = /^\*\*([^*]+)\*\*$/;

/** Ligne d'une carte : « Client : … » en dialogue, sinon texte courant. */
function CardLine({ line, k, strong }: { line: string; k: string; strong: boolean }) {
  const who = SPEAKER.exec(line);
  return (
    <p className={`text-[15px] leading-relaxed ${strong ? "text-white/90" : "text-ink-soft"}`}>
      {who && <b className={`font-semibold ${strong ? "text-white" : "text-ink"}`}>{who[0].trimEnd()} </b>}
      {inline(who ? line.slice(who[0].length) : line, k)}
    </p>
  );
}

/**
 * Cartes du cahier : surtitre bleu, carte mise en avant (« ! ») en bleu
 * plein. Deux variantes automatiques : grandes lettres (méthode PERSO)
 * quand chaque surtitre est une seule lettre, et parcours fléché quand
 * les surtitres sont numérotés (« 1 · Déclencheur »).
 */
function Cards({ lines, cols, k }: { lines: string[]; cols: number; k: string }) {
  const items = splitItems(lines).map((it) => {
    const strong = it[0].startsWith("!");
    const eyebrow = strong ? it[0].slice(1) : it[0];
    const hasTitle = it.length >= 3;
    const rest = it.slice(hasTitle ? 2 : 1);
    const last = rest.at(-1);
    const tag = last && rest.length > 1 && TAG.exec(last.trim()) ? TAG.exec(last.trim())![1] : null;
    return { strong, eyebrow, title: hasTitle ? it[1] : null, body: tag ? rest.slice(0, -1) : rest, tag };
  });
  const letters = items.length > 1 && items.every((it) => it.eyebrow.trim().length === 1);
  const flow = items.length > 1 && items.every((it) => FLOW.test(it.eyebrow));

  const card = (it: (typeof items)[number], i: number) => (
    <div
      key={i}
      className={`grid content-start gap-1 rounded-2xl p-4 ${letters ? "[&_p]:text-[14px] " : ""}${
        it.strong ? "bg-blue text-white shadow-[var(--shadow-blue)]" : "bg-white shadow-[inset_0_0_0_1px_#e2e8f0]"
      }`}
    >
      {letters ? (
        <span aria-hidden="true" className={`font-display text-[34px] leading-none font-bold ${it.strong ? "text-white" : "text-blue"}`}>
          {it.eyebrow}
        </span>
      ) : (
        <span className={`text-[11px] font-semibold tracking-[0.12em] uppercase ${it.strong ? "text-white/75" : "text-blue"}`}>
          {it.eyebrow}
        </span>
      )}
      {it.title && (
        <b className={`text-[16px] leading-snug font-semibold ${it.strong ? "text-white" : "text-ink"} ${letters ? "mt-1" : ""}`}>
          {letters && <span className="sr-only">{it.eyebrow} · </span>}
          {inline(it.title, `${k}-${i}-t`)}
        </b>
      )}
      {it.body.map((l, j) => (
        <CardLine key={j} line={l} k={`${k}-${i}-${j}`} strong={it.strong} />
      ))}
      {it.tag && (
        <span className={`mt-1.5 text-[11px] font-bold tracking-[0.1em] uppercase ${it.strong ? "text-white" : "text-danger"}`}>
          {it.tag}
        </span>
      )}
    </div>
  );

  if (flow) {
    return (
      <ol className="grid gap-2 lg:[grid-template-columns:var(--flow)]" style={{ "--flow": items.map(() => "minmax(0,1fr)").join(" auto ") } as React.CSSProperties}>
        {items.map((it, i) => (
          <li key={i} className="contents">
            {i > 0 && (
              <span aria-hidden="true" className="grid place-items-center text-blue">
                <Icon name="right" size={18} className="rotate-90 lg:rotate-0" />
              </span>
            )}
            {card({ ...it, strong: it.strong || i === 1 }, i)}
          </li>
        ))}
      </ol>
    );
  }

  const grid = letters
    ? "grid-cols-2 sm:grid-cols-3 xl:grid-cols-5"
    : cols <= 1
      ? ""
      : cols === 2
        ? "sm:grid-cols-2"
        : "sm:grid-cols-2 xl:grid-cols-3";
  return <div className={`grid gap-3 ${grid}`}>{items.map(card)}</div>;
}

function Formula({ lines, op }: { lines: string[]; op: string }) {
  const items = splitItems(lines);
  return (
    <div className="flex flex-wrap items-stretch gap-2" role="group" aria-label={items.map((it) => it[0]).join(` ${op} `)}>
      {items.map((it, i) => {
        const last = i === items.length - 1;
        return (
          <div key={i} className="contents">
            {i > 0 && (
              <span aria-hidden="true" className="grid place-items-center px-0.5 text-[22px] font-semibold text-blue">
                {last ? "=" : op}
              </span>
            )}
            <div className={`grid min-w-[92px] flex-1 content-center gap-0.5 rounded-2xl px-3 py-3 text-center ${last ? "bg-blue text-white shadow-[var(--shadow-blue)]" : "bg-white shadow-[inset_0_0_0_1px_#e2e8f0]"}`}>
              <b className={`text-[20px] leading-tight font-semibold ${last ? "text-white" : "text-ink"}`}>{it[0]}</b>
              {it[1] && (
                <span className={`text-[11px] font-semibold tracking-[0.06em] uppercase ${last ? "text-white/85" : "text-muted"}`}>
                  {it[1]}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Table({ rows, k }: { rows: string[]; k: string }) {
  const cells = (l: string) =>
    l
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((c) => c.trim());
  const head = cells(rows[0]);
  const body = rows.slice(rows[1] && /^\s*\|?\s*:?-{2,}/.test(rows[1]) ? 2 : 1).map(cells);
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className={`w-full border-separate border-spacing-0 text-left text-[14px] leading-snug hyphens-auto [overflow-wrap:normal] ${head.length > 2 ? "min-w-[520px]" : ""}`}>
        <thead>
          <tr>
            {head.map((h, i) => (
              <th
                key={i}
                scope="col"
                className="border-b-[1.5px] border-ink px-3 py-2.5 text-[13px] font-semibold text-ink"
              >
                {inline(h, `${k}-h${i}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((r, ri) => (
            <tr key={ri}>
              {r.map((c, ci) => (
                <td key={ci} className={`border-b border-[#f0f0f3] px-3 py-2.5 align-top text-ink-soft ${ci === 0 ? "font-medium text-ink" : ""}`}>
                  {inline(c, `${k}-${ri}-${ci}`)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function widget(spec: string, ctx: LessonContext | undefined, key: string): ReactNode {
  if (!ctx) return null;
  const [name, ...rest] = spec.split(":");
  const arg = rest.join(":");
  const props = { formationId: ctx.formationId, lessonId: ctx.lessonId ?? null };
  switch (name) {
    case "quiz":
      return <Quiz key={key} {...props} initial={ctx.responses.quiz} />;
    case "fiche":
      return <Fiche key={key} {...props} initial={ctx.responses.fiche} />;
    case "crashtest":
      return <CrashTest key={key} {...props} initial={ctx.responses.crashtest} />;
    case "calcul":
      return <Calculator key={key} {...props} initial={ctx.responses.calcul} />;
    case "plan30":
      return <Plan30 key={key} {...props} initial={ctx.responses.plan30} />;
    case "cahier":
      return ctx.workbookHref ? <WorkbookLink key={key} href={ctx.workbookHref} /> : null;
    case "champ": {
      const [id, label] = arg.split("|");
      if (!id || !/^[a-z0-9-]{1,40}$/.test(id)) return null;
      return <Field key={key} {...props} id={id} label={label?.trim() || id} initial={ctx.responses[`champ:${id}`]} />;
    }
    default:
      return null;
  }
}

function render(lines: string[], ctx: LessonContext | undefined, prefix: string): ReactNode[] {
  const blocks: ReactNode[] = [];
  let i = 0;
  let k = 0;

  while (i < lines.length) {
    const line = lines[i];
    const key = `${prefix}${k++}`;

    const fence = /^```\s*(\w+)?/.exec(line);
    if (fence) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      i++;
      if (fence[1] === "prompt") {
        blocks.push(<PromptBlock key={key} text={code.join("\n").trim()} />);
      } else {
        blocks.push(
          <pre key={key} className="rounded-2xl bg-blue-soft px-[18px] py-4 text-[15px] leading-relaxed whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">
            {code.join("\n")}
          </pre>,
        );
      }
      continue;
    }

    const block = /^:::(\w+)\s*(.*)$/.exec(line);
    if (block) {
      const inner: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ":::") inner.push(lines[i++]);
      i++;
      const [, kind, argRaw] = block;
      const arg = argRaw.trim();
      if (CALLOUTS[kind]) {
        const c = CALLOUTS[kind];
        blocks.push(
          <aside key={key} className={`grid gap-1.5 rounded-2xl px-4 py-3.5 sm:px-5 ${c.box}`}>
            <span className={`inline-flex items-center gap-1.5 text-[12px] font-bold tracking-[0.08em] uppercase ${c.tag}`}>
              <Icon name={c.icon} size={15} />
              {kind === "cle" && arg ? arg : c.label}
            </span>
            <div className={`grid gap-2 ${c.body}`}>{render(inner, ctx, `${key}-`)}</div>
          </aside>,
        );
      } else if (kind === "cartes") {
        blocks.push(<Cards key={key} lines={inner} cols={Number(arg) || 2} k={key} />);
      } else if (kind === "formule") {
        blocks.push(<Formula key={key} lines={inner} op={arg || "+"} />);
      } else if (kind === "fini" || kind === "acquis") {
        const items = inner.filter((l) => /^\s*[-*]\s+/.test(l)).map((l) => l.replace(/^\s*[-*]\s+/, "").trim());
        if (kind === "acquis") {
          blocks.push(
            <ul key={key} className="grid gap-2.5">
              {items.map((t, j) => (
                <li key={j} className="flex items-start gap-3 text-[16px] text-ink">
                  <span className="mt-0.5 grid size-6 flex-none place-items-center rounded-full bg-blue text-white">
                    <Icon name="check" size={14} />
                  </span>
                  {t}
                </li>
              ))}
            </ul>,
          );
        } else {
          const [id, title] = arg.split("|").map((s) => s.trim());
          if (ctx && id && /^[a-z0-9.-]{1,40}$/.test(id)) {
            blocks.push(
              <Checklist
                key={key}
                formationId={ctx.formationId}
                lessonId={ctx.lessonId ?? null}
                initial={ctx.responses[`fini:${id}`]}
                id={id}
                title={title || "Fini quand"}
                items={items}
              />,
            );
          }
        }
      }
      continue;
    }

    const w = /^\{\{([a-z0-9]+(?::[^}]*)?)\}\}$/.exec(line.trim());
    if (w) {
      const node = widget(w[1], ctx, key);
      if (node) blocks.push(node);
      i++;
      continue;
    }

    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      const level = h[1].length;
      const cls = level <= 2 ? "text-[21px]" : level === 3 ? "mt-3 text-[19px]" : "mt-1 text-[17px]";
      const Tag = level <= 3 ? "h2" : "h3";
      blocks.push(
        <Tag key={key} className={`mt-2 font-semibold tracking-[-0.01em] text-ink ${cls}`}>
          {inline(h[2], key)}
        </Tag>,
      );
      i++;
      continue;
    }

    if (/^\s*\|/.test(line)) {
      const rows: string[] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
      blocks.push(<Table key={key} rows={rows} k={key} />);
      continue;
    }

    if (/^\s*[-*]\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line)) {
      const ordered = /^\s*\d/.test(line);
      const re = ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*]\s+/;
      const items: string[] = [];
      while (i < lines.length && re.test(lines[i])) items.push(lines[i++].replace(re, ""));
      if (ordered) {
        blocks.push(
          <ol key={key} className="grid gap-2.5">
            {items.map((t, j) => (
              <li key={j} className="flex items-start gap-3">
                <span className="mt-px grid size-7 flex-none place-items-center rounded-full bg-blue-soft text-[12px] font-bold text-blue tabular-nums">
                  {String(j + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 pt-0.5">{inline(t, `${key}-${j}`)}</span>
              </li>
            ))}
          </ol>,
        );
      } else {
        blocks.push(
          <ul key={key} className="grid list-disc gap-1.5 pl-5 marker:text-faint">
            {items.map((t, j) => (
              <li key={j}>{inline(t, `${key}-${j}`)}</li>
            ))}
          </ul>,
        );
      }
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) quote.push(lines[i++].replace(/^>\s?/, ""));
      blocks.push(
        <blockquote key={key} className="border-l-[3px] border-blue pl-4 text-ink">
          {inline(quote.join(" "), key)}
        </blockquote>,
      );
      continue;
    }

    if (!line.trim()) {
      i++;
      continue;
    }

    const para: string[] = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(```|:::|\{\{|#{1,4}\s|>\s?|\s*\||\s*[-*]\s+|\s*\d+[.)]\s+)/.test(lines[i])
    ) {
      para.push(lines[i++]);
    }
    const italic = para.length === 1 && /^\*[^*].*\*$/.test(para[0]);
    blocks.push(
      <p key={key} className={`whitespace-pre-line ${italic ? "text-[14px] text-muted" : ""}`}>
        {inline(para.join("\n"), key)}
      </p>,
    );
  }
  return blocks;
}

export function Markdown({ source, ctx }: { source: string; ctx?: LessonContext }) {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  return (
    <div className="grid gap-4 text-[16px] leading-relaxed text-ink-soft [overflow-wrap:anywhere]">{render(lines, ctx, "b")}</div>
  );
}

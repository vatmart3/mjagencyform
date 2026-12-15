import type { ReactNode } from "react";

/* Mise en page commune des pages légales : un titre, la date de mise à
   jour, un sommaire cliquable, puis des sections numérotées. Le style du
   texte est porté par l'article (sélecteurs descendants), pour que les
   pages ne contiennent que du contenu. */

export type LegalSection = { id: string; title: string; body: ReactNode };

export function LegalDoc({
  title,
  intro,
  updated,
  sections,
}: {
  title: string;
  intro?: ReactNode;
  updated: string;
  sections: LegalSection[];
}) {
  return (
    <article
      className={[
        "rounded-[22px] bg-white px-5 py-8 shadow-[0_0_0_1px_#ececf0,0_8px_24px_-10px_rgb(0_0_0/0.08)] sm:px-10 sm:py-10",
        "text-[16px] leading-[1.65] text-ink-soft",
        "[&_a]:font-medium [&_a]:text-blue [&_a]:underline-offset-2 hover:[&_a]:underline",
        "[&_p]:mt-3 [&_strong]:font-semibold [&_strong]:text-ink",
        "[&_ul]:mt-3 [&_ul]:grid [&_ul]:gap-1.5 [&_ul]:pl-5 [&_ul]:list-disc [&_li]:pl-1 [&_li]:marker:text-faint",
        "[&_dl]:mt-3 [&_dl]:grid [&_dl]:gap-x-6 [&_dl]:gap-y-1 sm:[&_dl]:grid-cols-[auto_1fr]",
        "[&_dt]:font-semibold [&_dt]:text-ink [&_dd]:mb-2 sm:[&_dd]:mb-0",
        "[overflow-wrap:anywhere]",
      ].join(" ")}
    >
      <h1 className="font-display text-[clamp(1.75rem,4vw,2.25rem)] leading-[1.15] font-semibold tracking-[-0.02em] text-ink">
        {title}
      </h1>
      <p className="!mt-2 text-[14px] text-faint">Mise à jour le {updated}</p>
      {intro && <div className="mt-5">{intro}</div>}

      <nav aria-label="Sommaire" className="mt-7 rounded-2xl bg-mist px-5 py-4">
        <p className="!mt-0 text-[14px] font-semibold text-ink">Sommaire</p>
        <ol className="mt-2 grid gap-0.5 text-[15px] sm:grid-cols-2 sm:gap-x-6">
          {sections.map((s, i) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="inline-flex min-h-9 items-center !no-underline !font-normal !text-ink-soft hover:!text-blue">
                <span className="mr-2 w-5 shrink-0 text-faint tabular-nums">{i + 1}.</span>
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {sections.map((s, i) => (
        <section key={s.id} id={s.id} className="mt-9 scroll-mt-6">
          <h2 className="font-display text-[20px] leading-snug font-semibold tracking-[-0.01em] text-ink">
            <span className="mr-2 text-blue tabular-nums">{i + 1}.</span>
            {s.title}
          </h2>
          {s.body}
        </section>
      ))}
    </article>
  );
}

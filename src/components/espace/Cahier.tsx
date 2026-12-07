import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/espace/Icon";
import type { CahierCover } from "@/lib/covers";

/* =====================================================================
   Habillage « cahier » : couverture, pages de module et bandeau vidéo,
   dans le graphisme du cahier PDF (nuit bleutée, grands numéros bleus,
   point bleu en fin de titre).
   ===================================================================== */

/** Fond des couvertures : nuit bleutée, halo bleu en bas à droite. */
export const NIGHT =
  "bg-[radial-gradient(90%_70%_at_85%_105%,rgb(0_113_227/0.55),transparent_62%),radial-gradient(60%_50%_at_10%_0%,rgb(0_113_227/0.12),transparent_70%),linear-gradient(180deg,#0b0f19_0%,#0a1530_100%)]";

const EYEBROW = "text-[11px] font-semibold tracking-[0.18em] uppercase";

/** Titre du cahier : « Créer son agent » puis « IA. » en bleu. */
export function CoverTitle({ title, className = "" }: { title: [string, string]; className?: string }) {
  return (
    <h1 className={`font-display leading-[0.98] font-bold tracking-[-0.035em] text-white ${className}`}>
      {title[0]}
      <br />
      <span className="text-[#2f8cff]">
        {title[1]}
        <span className="text-[#2f8cff]">.</span>
      </span>
    </h1>
  );
}

/** La carte inclinée « Fiche de poste » de la couverture. */
export function TiltCard({ card, small = false }: { card: CahierCover["card"]; small?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`rotate-[-5deg] rounded-2xl bg-[linear-gradient(160deg,#1a86ff,#0062d1)] text-white shadow-[0_30px_60px_-20px_rgb(0_113_227/0.75),inset_0_1px_0_rgb(255_255_255/0.25)] ${
        small ? "w-[128px] p-2.5" : "w-[300px] p-5 transition duration-500 ease-[var(--ease-out-expo)] group-hover:rotate-[-3deg] group-hover:-translate-y-1"
      }`}
    >
      <span className={`block font-semibold tracking-[0.16em] text-white/75 uppercase ${small ? "text-[6px]" : "text-[10px]"}`}>
        {card.eyebrow}
      </span>
      <b className={`mt-1 block font-semibold ${small ? "text-[10px]" : "text-[17px]"}`}>{card.title}</b>
      <span className={`mt-1 block leading-snug text-white/85 ${small ? "text-[7px]" : "text-[14px]"}`}>{card.text}</span>
    </div>
  );
}

/** Couverture de la page formation. */
export function CahierHero({
  cover,
  description,
  children,
}: {
  cover: CahierCover;
  description: string | null;
  children?: ReactNode;
}) {
  return (
    <section className={`group rise relative overflow-hidden rounded-[28px] text-white ${NIGHT}`}>
      <div className="relative grid gap-8 px-6 pt-8 pb-6 sm:px-10 sm:pt-11 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="grid max-w-[560px] gap-5">
          <span className={`${EYEBROW} text-[#4ea1ff]`}>{cover.eyebrow}</span>
          <CoverTitle title={cover.title} className="text-[clamp(2.6rem,7vw,4.4rem)]" />
          {description && <p className="max-w-[30em] text-[17px] leading-relaxed text-white/75">{description}</p>}
          {children}
        </div>
        <div className="hidden justify-self-center pr-4 md:block lg:pr-10">
          <TiltCard card={cover.card} />
        </div>
      </div>
      <div className="relative mx-6 flex flex-wrap justify-between gap-x-6 gap-y-1 border-t border-white/12 py-4 text-[12px] text-white/55 sm:mx-10">
        <span>{cover.meta}</span>
        <span>{cover.edition}</span>
      </div>
    </section>
  );
}

/** Page de module : « MODULE 1 », grand « 01 », titre avec point bleu, puis la vidéo. */
export function ModuleCover({
  number,
  title,
  description,
  meta,
  children,
}: {
  number: number;
  title: string;
  description: string | null;
  meta: string | null;
  children?: ReactNode;
}) {
  return (
    <section className={`relative overflow-hidden rounded-[22px] text-white ${NIGHT}`}>
      <div className="relative grid gap-3 px-6 pt-7 pb-6 sm:px-8 sm:pt-9">
        <span className={`${EYEBROW} text-[#4ea1ff]`}>Module {number}</span>
        <div className="flex flex-col gap-x-6 gap-y-3 sm:flex-row sm:items-end">
          <span
            aria-hidden="true"
            className="font-display text-[clamp(4.5rem,12vw,7rem)] leading-[0.8] font-bold tracking-[-0.06em] text-blue"
          >
            {String(number).padStart(2, "0")}
          </span>
          <div className="grid min-w-0 flex-1 gap-1.5 pb-1">
            <h2 className="text-[clamp(1.6rem,3.4vw,2.2rem)] leading-[1.05] font-bold tracking-[-0.03em] text-white">
              {title}
              <span className="text-blue">.</span>
            </h2>
            {description && <p className="max-w-[34em] text-[15px] leading-relaxed text-white/70">{description}</p>}
          </div>
        </div>
        {meta && <span className={`${EYEBROW} mt-1 text-white/45`}>{meta}</span>}
      </div>
      {children && <div className="relative px-3 pb-3 sm:px-4 sm:pb-4">{children}</div>}
    </section>
  );
}

/** Bandeau « Vidéo 1 · 25 min » des autres leçons du module (comme dans le cahier). */
export function VideoBar({ href, label, title, hint }: { href: string; label: string; title: string | null; hint: string }) {
  return (
    <Link
      href={href}
      className="group/bar flex items-center gap-3 rounded-2xl bg-blue-soft px-3 py-2.5 shadow-[inset_0_0_0_1px_#d6e6fb] transition hover:bg-[#deedfc] sm:px-4"
    >
      <span className="grid size-9 flex-none place-items-center rounded-full bg-blue text-white shadow-[var(--shadow-blue)] transition group-hover/bar:scale-105">
        <Icon name="play" size={15} />
      </span>
      <span className="grid min-w-0 flex-1">
        <span className="text-[11px] font-semibold tracking-[0.12em] text-blue uppercase">{label}</span>
        {title && <span className="truncate text-[14px] font-semibold text-ink">{title}</span>}
      </span>
      <span className="hidden flex-none text-[12px] text-muted sm:block">{hint}</span>
    </Link>
  );
}

/** Pastille bleue du numéro de leçon (« 1.1 »), comme dans le cahier. */
export function LessonBadge({ n, className = "" }: { n: string; className?: string }) {
  return (
    <span
      className={`inline-grid h-6 min-w-9 flex-none place-items-center rounded-full bg-blue px-2 text-[12px] font-bold text-white tabular-nums ${className}`}
    >
      {n}
    </span>
  );
}

/** Miniature de couverture pour la liste des formations. */
export function MiniCover({ cover, locked }: { cover: CahierCover; locked?: boolean }) {
  return (
    <div className={`relative aspect-[16/9] overflow-hidden ${NIGHT}`}>
      <div className="absolute inset-0 grid content-between p-4">
        <span className="text-[8px] font-semibold tracking-[0.16em] text-[#4ea1ff] uppercase">{cover.eyebrow}</span>
        <CoverTitle title={cover.title} className="text-[22px]" />
      </div>
      <div className="absolute top-9 right-4">
        <TiltCard card={cover.card} small />
      </div>
      {locked && (
        <div className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-white/15 text-white backdrop-blur">
          <Icon name="lock" size={17} />
        </div>
      )}
    </div>
  );
}

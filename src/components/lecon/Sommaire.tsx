"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/espace/Icon";

/* =====================================================================
   Sommaire de la formation (colonne de gauche ; panneau sous 900 px).
   ===================================================================== */

export type TocState = "done" | "started" | "todo" | "locked" | "soon";
export type TocLesson = { id: string; title: string; minutes: number | null; num: string; state: TocState };
export type TocSection = { id: string; title: string; lessons: TocLesson[] };
export type TocData = {
  slug: string;
  title: string;
  current: string;
  done: number;
  total: number;
  sections: TocSection[];
  /** Lien du cahier PDF (élèves qui ont la formation). */
  workbook?: string | null;
};

const pct = (d: number, t: number) => (t ? Math.round((d / t) * 100) : 0);

function Dot({ state, num, active }: { state: TocState; num: string; active: boolean }) {
  const base = "grid size-7 flex-none place-items-center rounded-full text-[12px] font-semibold tabular-nums";
  if (state === "done")
    return (
      <span className={`${base} bg-blue-soft text-blue`}>
        <Icon name="check" size={15} />
        <span className="sr-only">Terminée : </span>
      </span>
    );
  if (state === "locked")
    return (
      <span className={`${base} bg-mist text-faint`}>
        <Icon name="lock" size={13} />
        <span className="sr-only">Verrouillée : </span>
      </span>
    );
  if (state === "started" || (active && state === "todo"))
    return (
      <span className={`${base} bg-blue text-white`}>
        {num}
        <span className="sr-only"> (en cours) : </span>
      </span>
    );
  return (
    <span className={`${base} text-faint shadow-[inset_0_0_0_1.5px_#d2d2d7]`}>
      {num}
      <span className="sr-only">{state === "soon" ? " (bientôt disponible) : " : " : "}</span>
    </span>
  );
}

function Row({ slug, l, active }: { slug: string; l: TocLesson; active: boolean }) {
  return (
    <li>
      <Link
        href={`/classe/${slug}/${l.id}`}
        aria-current={active ? "page" : undefined}
        className={`relative flex min-h-11 items-center gap-3 rounded-xl py-2 pr-3 pl-3 text-[14px] leading-snug transition-colors ${
          active
            ? "bg-[#EEF5FD] font-semibold text-ink before:absolute before:top-2 before:bottom-2 before:left-0 before:w-[3px] before:rounded-full before:bg-blue"
            : l.state === "locked" || l.state === "soon"
              ? "text-muted hover:bg-mist"
              : "text-ink-soft hover:bg-mist"
        }`}
      >
        <Dot state={l.state} num={l.num} active={active} />
        <span className="min-w-0 flex-1">{l.title}</span>
        <span className="flex-none text-[12px] font-normal text-faint tabular-nums">
          {l.state === "soon" ? "Bientôt" : l.minutes ? `${l.minutes} min` : ""}
        </span>
      </Link>
    </li>
  );
}

function Section({ slug, s, current }: { slug: string; s: TocSection; current: string }) {
  const hasCurrent = s.lessons.some((l) => l.id === current);
  const [open, setOpen] = useState(hasCurrent);
  const id = useId();
  const done = s.lessons.filter((l) => l.state === "done").length;
  return (
    <div className="border-t border-[#f0f0f3] first:border-t-0">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-12 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[14px] font-semibold text-ink hover:bg-mist"
        >
          <span className="min-w-0 flex-1">{s.title}</span>
          <span className={`text-[12px] tabular-nums ${done === s.lessons.length ? "text-blue" : "text-faint"}`}>
            {done}/{s.lessons.length}
          </span>
          <Icon name="down" size={16} className={`flex-none text-faint transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
        </button>
      </h3>
      <div
        id={id}
        className={`grid transition-[grid-template-rows] duration-300 ease-[var(--ease-out-expo)] ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <ul className="grid min-h-0 gap-0.5 overflow-hidden pb-1" inert={!open}>
          {s.lessons.map((l) => (
            <Row key={l.id} slug={slug} l={l} active={l.id === current} />
          ))}
        </ul>
      </div>
    </div>
  );
}

export function Sommaire({ data }: { data: TocData }) {
  const p = pct(data.done, data.total);
  const single = data.sections.length === 1;
  return (
    <nav aria-label="Sommaire de la formation" className="grid gap-4">
      <div className="grid gap-2.5 px-3">
        <Link
          href="/classe"
          className="-ml-2 inline-flex min-h-9 items-center gap-1 self-start rounded-full px-2 text-[13px] font-semibold text-blue hover:bg-blue-soft"
        >
          <Icon name="left" size={14} />
          Salle de classe
        </Link>
        <h2 className="text-[17px] leading-[1.3] font-semibold text-ink">{data.title}</h2>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={p}
          aria-label="Progression"
          className="h-1.5 overflow-hidden rounded-full bg-[#e8e8ed]"
        >
          <div className="h-full rounded-full bg-blue transition-[width] duration-700 ease-[var(--ease-out-expo)]" style={{ width: `${p}%` }} />
        </div>
        <p className="text-[13px] text-muted tabular-nums">
          {data.done} / {data.total} leçons · {p} %
        </p>
      </div>
      {single ? (
        <ul className="grid gap-0.5">
          {data.sections[0].lessons.map((l) => (
            <Row key={l.id} slug={data.slug} l={l} active={l.id === data.current} />
          ))}
        </ul>
      ) : (
        <div className="grid">
          {data.sections.map((s) => (
            <Section
              key={s.lessons.some((l) => l.id === data.current) ? `${s.id}:ici` : s.id}
              slug={data.slug}
              s={s}
              current={data.current}
            />
          ))}
        </div>
      )}
      {data.workbook && (
        <a
          href={data.workbook}
          className="mx-2 flex min-h-11 items-center gap-2 rounded-xl bg-mist px-3 text-[14px] font-semibold text-ink transition hover:bg-blue-soft hover:text-blue"
        >
          <Icon name="download" size={16} />
          Télécharger le cahier PDF
        </a>
      )}
    </nav>
  );
}

/** Sous 900 px : bouton « Sommaire · 3/8 » et panneau qui glisse depuis la gauche. */
export function SommaireMobile({ data }: { data: TocData }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [path, setPath] = useState(pathname);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  // Fermé à chaque changement de leçon.
  if (path !== pathname) {
    setPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "Tab" && panel.current) {
        const f = panel.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>("[aria-current=page], a[href]")?.focus());
    const t = trigger.current;
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      t?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-white px-4 text-[14px] font-semibold whitespace-nowrap text-ink tabular-nums shadow-[0_0_0_1px_#e5e5ea,0_6px_16px_-10px_rgb(0_0_0/0.25)] active:scale-[0.97]"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M4 6h16M4 12h16M4 18h10" />
        </svg>
        Sommaire · {data.done}/{data.total}
      </button>
      <AnimatePresence>
        {open && (
          <div data-drawer-open className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Sommaire de la formation">
            <motion.div
              className="absolute inset-0 bg-black/30"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setOpen(false)}
            />
            <motion.div
              ref={panel}
              className="absolute inset-y-0 left-0 flex w-[min(340px,88vw)] flex-col bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_0_60px_-10px_rgb(0_0_0/0.35)]"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 420, damping: 40 }}
            >
              <div className="flex items-center justify-end px-3 pt-[max(12px,env(safe-area-inset-top))]">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="grid size-11 place-items-center rounded-full text-muted hover:bg-mist hover:text-ink"
                >
                  <span className="sr-only">Fermer le sommaire</span>
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-6">
                <Sommaire data={data} />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

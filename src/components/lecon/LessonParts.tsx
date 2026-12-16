"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { saveNoteText } from "@/app/(espace)/classe/actions";
import { SaveStatus, type SaveState } from "@/components/espace/Exercises";
import { Icon } from "@/components/espace/Icon";
import { useLessonState } from "./LessonState";
import { recall, remember } from "@/lib/recent-saves";

/** Apparition douce d'un bloc (désactivée si l'élève réduit les animations). */
export function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** « Mes notes » : replié par défaut, enregistré automatiquement. */
export function NotesPanel({ lessonId, initial }: { lessonId: string; initial: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(() => recall(`notes:${lessonId}`, initial));
  const [state, setState] = useState<SaveState>("idle");
  const latest = useRef(text);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);
  const dirty = useRef(false);
  const id = useId();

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
      ok = (await saveNoteText(lessonId, latest.current).catch(() => ({ ok: false }))).ok;
    } while (dirty.current);
    busy.current = false;
    setState(ok ? "saved" : "error");
  }, [lessonId]);

  useEffect(() => {
    const onHide = () => {
      if (timer.current) {
        clearTimeout(timer.current);
        void flush();
      }
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      onHide();
    };
  }, [flush]);

  return (
    <section className="rounded-[20px] bg-white shadow-[0_0_0_1px_#e5e5ea]">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-14 w-full items-center gap-3 rounded-[20px] px-5 text-left hover:bg-cloud"
        >
          <span className="grid size-9 flex-none place-items-center rounded-full bg-blue-soft text-blue">
            <Icon name="edit" size={17} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ink">Mes notes</span>
            <span className="block text-[13px] font-normal text-muted">
              {initial.trim() && !open ? "Vous avez des notes sur cette leçon." : "Privées : même l’équipe ne les voit pas."}
            </span>
          </span>
          <Icon name="down" size={18} className={`flex-none text-faint transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
        </button>
      </h2>
      <div
        id={id}
        className={`grid transition-[grid-template-rows] duration-300 ease-[var(--ease-out-expo)] ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="min-h-0 overflow-hidden" inert={!open}>
          <div className="px-5 pb-5">
            <label htmlFor={`${id}-t`} className="sr-only">
              Mes notes sur cette leçon
            </label>
            <textarea
              id={`${id}-t`}
              value={text}
              maxLength={20000}
              onChange={(e) => {
                const v = e.target.value;
                setText(v);
                latest.current = v;
                remember(`notes:${lessonId}`, v);
                setState("saving");
                if (timer.current) clearTimeout(timer.current);
                timer.current = setTimeout(flush, 800);
              }}
              rows={5}
              placeholder="Ce que vous retenez, ce que vous voulez essayer…"
              className="w-full resize-y rounded-2xl bg-mist px-4 py-3 text-[16px] leading-relaxed text-ink outline-none placeholder:text-faint focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]"
            />
            <div className="mt-1 text-right">
              <SaveStatus state={state} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const NAV =
  "group inline-flex min-h-14 max-w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left transition active:scale-[0.98]";

/** Navigation de bas de page. « Suivante » passe en bleu plein une fois la leçon terminée. */
export function LessonNav({
  prev,
  next,
}: {
  prev: { href: string; title: string } | null;
  next: { href: string; title: string; label?: string } | null;
}) {
  const { done } = useLessonState();
  return (
    <nav aria-label="Leçons" className="grid gap-3 sm:grid-cols-2">
      <div>
        {prev && (
          <Link href={prev.href} rel="prev" aria-keyshortcuts="ArrowLeft" className={`${NAV} w-full bg-mist text-ink hover:bg-[#ebebef]`}>
            <Icon name="left" size={18} className="flex-none text-muted transition-transform group-hover:-translate-x-0.5" />
            <span className="min-w-0">
              <span className="block text-[12px] font-semibold text-muted">Leçon précédente</span>
              <span className="block truncate text-[15px] font-semibold">{prev.title}</span>
            </span>
          </Link>
        )}
      </div>
      <div className="sm:text-right">
        {next && (
          <Link
            href={next.href}
            rel="next"
            aria-keyshortcuts="ArrowRight"
            className={`${NAV} w-full justify-end transition-colors duration-300 ${
              done ? "bg-blue text-white shadow-[var(--shadow-blue)] hover:bg-blue-hover" : "bg-white text-ink shadow-[inset_0_0_0_1.5px_#d2d2d7] hover:shadow-[inset_0_0_0_1.5px_var(--color-blue)]"
            }`}
          >
            <span className="min-w-0 text-right">
              <span className={`block text-[12px] font-semibold ${done ? "text-white/80" : "text-muted"}`}>{next.label ?? "Leçon suivante"}</span>
              <span className="block truncate text-[15px] font-semibold">{next.title}</span>
            </span>
            <Icon name="arrow" size={18} className="flex-none transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
    </nav>
  );
}

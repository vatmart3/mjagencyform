"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useLessonState } from "./LessonState";

/* Gros bouton rond « Terminé » : cercle vide → coche bleue tracée, et une
   petite gerbe de confettis bleus (rien si l'élève réduit les animations). */

const BITS = Array.from({ length: 10 }, (_, i) => {
  const angle = (i / 10) * Math.PI * 2 + 0.3;
  const dist = 34 + (i % 3) * 6;
  return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, size: i % 2 ? 5 : 4, light: i % 3 === 0 };
});

export function DoneButton() {
  const { done, toggle, celebrate, pending } = useLessonState();
  const reduce = useReducedMotion();
  return (
    <div className="flex flex-none flex-col items-center gap-1">
      <span className="relative grid place-items-center">
        <AnimatePresence>
          {!reduce && done && celebrate > 0 && (
            <span key={celebrate} aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
              {BITS.map((b, i) => (
                <motion.span
                  key={i}
                  className={`absolute rounded-full ${b.light ? "bg-[#64b5ff]" : "bg-blue"}`}
                  style={{ width: b.size, height: b.size }}
                  initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
                  animate={{ x: b.x, y: b.y, opacity: [0, 1, 0], scale: [0.4, 1, 0.6] }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.12 }}
                />
              ))}
            </span>
          )}
        </AnimatePresence>
        <motion.button
          type="button"
          onClick={toggle}
          aria-pressed={done}
          aria-keyshortcuts="T"
          title={done ? "Leçon terminée (T pour décocher)" : "Marquer comme terminée (T)"}
          whileTap={{ scale: 0.9 }}
          animate={done && !reduce ? { scale: [1, 1.08, 1] } : { scale: 1 }}
          transition={{ duration: 0.35 }}
          className={`relative grid size-14 place-items-center rounded-full transition-colors duration-300 ${
            done ? "bg-blue text-white shadow-[var(--shadow-blue)]" : "bg-white text-blue shadow-[inset_0_0_0_2px_#c7d3e3] hover:shadow-[inset_0_0_0_2px_var(--color-blue)]"
          } ${pending ? "cursor-progress" : ""}`}
        >
          <span className="sr-only">{done ? "Leçon terminée — décocher" : "Marquer la leçon comme terminée"}</span>
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" aria-hidden>
            <motion.path
              d="M5.5 12.5l4.2 4.2L18.5 7.8"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={false}
              animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
              transition={{ duration: reduce ? 0 : 0.35, ease: [0.16, 1, 0.3, 1] }}
            />
          </svg>
        </motion.button>
      </span>
      <span aria-hidden className={`text-[12px] font-semibold ${done ? "text-blue" : "text-muted"}`}>
        Terminé
      </span>
    </div>
  );
}

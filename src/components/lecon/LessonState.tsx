"use client";

import { MotionConfig } from "motion/react";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, useTransition, type ReactNode } from "react";
import { markLessonDone } from "@/app/(espace)/classe/actions";

/* =====================================================================
   État partagé de la page leçon : « Terminé » (bouton rond de l'en-tête,
   bouton « Leçon suivante », touche T) et raccourcis clavier.
   ===================================================================== */

type LessonState = {
  done: boolean;
  /** true pendant l'enregistrement. */
  pending: boolean;
  /** Incrémenté à chaque passage à « terminé » : déclenche l'animation. */
  celebrate: number;
  toggle: () => void;
  canComplete: boolean;
};

const Ctx = createContext<LessonState | null>(null);

export function useLessonState() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLessonState hors de <LessonProvider>");
  return v;
}

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function LessonProvider({
  slug,
  lessonId,
  initialDone,
  canComplete,
  prevHref,
  nextHref,
  children,
}: {
  slug: string;
  lessonId: string;
  initialDone: boolean;
  canComplete: boolean;
  prevHref: string | null;
  nextHref: string | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const [done, setDone] = useState(initialDone);
  const [celebrate, setCelebrate] = useState(0);
  const [pending, start] = useTransition();
  const toggle = useCallback(() => {
    if (!canComplete) return;
    const next = !done;
    setDone(next);
    if (next) setCelebrate((c) => c + 1);
    start(async () => {
      const res = await markLessonDone(slug, lessonId, next).catch(() => ({ ok: false }));
      if (!res.ok) setDone(!next);
      router.refresh();
    });
  }, [canComplete, done, lessonId, router, slug]);

  // ← / → : leçon précédente / suivante ; T : terminé.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector("[data-drawer-open]")) return;
      if (e.key === "ArrowLeft" && prevHref) {
        e.preventDefault();
        router.push(prevHref);
      } else if (e.key === "ArrowRight" && nextHref) {
        e.preventDefault();
        router.push(nextHref);
      } else if ((e.key === "t" || e.key === "T") && !e.shiftKey) {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nextHref, prevHref, router, toggle]);

  return (
    <Ctx.Provider value={{ done, pending, celebrate, toggle, canComplete }}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </Ctx.Provider>
  );
}

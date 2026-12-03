"use client";

import { useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";

gsap.registerPlugin(useGSAP);

/**
 * Fait apparaître en cascade les éléments marqués [data-intro]. Courte
 * (moins d'une seconde) : on est là pour se connecter, pas pour regarder.
 */
export function IntroStagger({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("[data-intro]", {
          opacity: 0,
          y: 18,
          duration: 0.8,
          ease: "expo.out",
          stagger: 0.06,
          delay: 0.15,
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: ref },
  );
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

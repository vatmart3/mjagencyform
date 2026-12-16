"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";

gsap.registerPlugin(useGSAP);

// Three.js pèse lourd : il se charge APRÈS le formulaire, qui est
// utilisable immédiatement. Jamais rendu côté serveur.
const GlassScene = dynamic(() => import("./GlassScene"), { ssr: false });

const ROTATING = [
  "Ateliers en petit groupe, à Sète.",
  "Formations en ligne, à votre rythme.",
  "Des commerçants qui s'y sont mis.",
];

let webgl: boolean | undefined;
function supportsWebGL() {
  if (webgl === undefined) {
    try {
      const c = document.createElement("canvas");
      webgl = Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

const REDUCE = "(prefers-reduced-motion: reduce)";
const COMPACT = "(max-width: 1023px)";

/**
 * Ce que le navigateur permet : « live » (3D animée), « still » (3D figée,
 * l'utilisateur a demandé moins d'animations) ou « fallback » (pas de
 * WebGL). Suffixe « :compact » sur téléphone et tablette. Côté serveur :
 * « pending », la 3D n'est jamais rendue.
 */
function subscribe(onChange: () => void) {
  const queries = [window.matchMedia(REDUCE), window.matchMedia(COMPACT)];
  queries.forEach((q) => q.addEventListener("change", onChange));
  return () => queries.forEach((q) => q.removeEventListener("change", onChange));
}
function snapshot() {
  const mode = !supportsWebGL() ? "fallback" : window.matchMedia(REDUCE).matches ? "still" : "live";
  return window.matchMedia(COMPACT).matches ? `${mode}:compact` : mode;
}

export function AuthVisual() {
  const root = useRef<HTMLDivElement>(null);
  const env = useSyncExternalStore(subscribe, snapshot, () => "pending");
  const [mode, size] = env.split(":") as ["pending" | "live" | "still" | "fallback", string | undefined];
  const compact = size === "compact";
  const [line, setLine] = useState(0);
  // La 3D attend que le navigateur soit libre : le formulaire et
  // l'animation du titre passent d'abord, sans à-coups.
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (window.requestIdleCallback) {
      const id = window.requestIdleCallback(() => setIdle(true), { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(() => setIdle(true), 300);
    return () => window.clearTimeout(id);
  }, []);

  // La phrase secondaire change toutes les 4 s — sauf si l'utilisateur a
  // demandé moins d'animations.
  useEffect(() => {
    if (mode !== "live") return;
    const id = window.setInterval(() => setLine((i) => (i + 1) % ROTATING.length), 4000);
    return () => window.clearInterval(id);
  }, [mode]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
        // Le panneau s'ouvre comme une fenêtre qui se déplie (0,9 s)…
        tl.fromTo(
          "[data-panel]",
          { clipPath: "inset(6% 6% 6% 6% round 48px)", scale: 1.04 },
          { clipPath: "inset(0% 0% 0% 0% round 32px)", scale: 1, duration: 1.0 },
          0,
        )
          // …puis la phrase monte, mot par mot. Fin de séquence à 1,35 s.
          .from("[data-word]", { yPercent: 115, rotate: 4, duration: 0.9, stagger: 0.05 }, 0.25)
          .from("[data-sub]", { opacity: 0, y: 12, duration: 0.7 }, 0.65)
          .from("[data-meta]", { opacity: 0, duration: 0.6, stagger: 0.08 }, 0.5);
      });
    },
    { scope: root },
  );

  // Quand la phrase secondaire change : fondu enchaîné court.
  useGSAP(
    () => {
      if (mode !== "live") return;
      gsap.fromTo("[data-sub-text]", { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.6, ease: "expo.out" });
    },
    { scope: root, dependencies: [line] },
  );

  const words = [["L’IA,", "enfin", "concrète"], ["pour", "votre", "commerce."]];

  return (
    <div ref={root} className="relative h-full w-full">
      <div
        data-panel
        className="relative h-full w-full overflow-hidden rounded-b-[32px] bg-mist lg:rounded-[32px]"
        style={{ clipPath: "inset(0% 0% 0% 0% round 32px)" }}
      >
        {/* Fond du panneau */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(70% 60% at 50% 120%, rgb(255 255 255 / 0.9), transparent 70%)," +
              "linear-gradient(180deg, #f5f5f7 0%, #eef0f5 100%)",
          }}
        />

        {/* Objet 3D, ou son équivalent dessiné si le navigateur n'a pas WebGL. */}
        <div className="absolute inset-x-0 top-[6%] bottom-[44%] sm:bottom-[36%] lg:top-0 lg:bottom-[14%]">
          {/* Halo bleu sous l'objet : la lumière est là avant même que la 3D ne charge. */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{ background: "radial-gradient(closest-side, rgb(0 113 227 / 0.16), transparent 75%)" }}
          />
          {idle && (mode === "live" || mode === "still") && <GlassScene still={mode === "still"} compact={compact} />}
          {mode === "fallback" && <StaticOrb />}
        </div>

        {/* En-tête du panneau */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-6 text-[0.75rem] font-medium tracking-wide text-muted lg:p-9">
          <span data-meta>Sète · Bassin de Thau</span>
          <span data-meta className="hidden sm:inline">MJ FORM — une branche de MJ LAB</span>
        </div>

        {/* Accroche */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-6 pb-7 lg:p-12">
          <h2
            className="font-display text-[1.6rem] leading-[1.08] font-semibold tracking-[-0.035em] text-ink sm:text-[2.25rem] lg:text-[clamp(2.5rem,3.6vw,3.75rem)]"
            aria-label="L’IA, enfin concrète pour votre commerce."
          >
            {words.map((ln, i) => (
              <span key={i} className="reveal-line" aria-hidden="true">
                {ln.map((w) => (
                  <span key={w} className="mr-[0.22em] inline-block overflow-hidden align-bottom">
                    <span data-word className={`inline-block ${w === "concrète" ? "text-blue" : ""}`}>
                      {w}
                    </span>
                  </span>
                ))}
              </span>
            ))}
          </h2>
          <p data-sub className="mt-3 hidden h-6 text-[0.9375rem] text-muted sm:block lg:mt-4 lg:text-[1.0625rem]" aria-live="off">
            <span data-sub-text className="inline-block">
              {ROTATING[line]}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}

/** Repli sans WebGL : la même goutte, en dégradés CSS. */
function StaticOrb() {
  return (
    <div className="absolute inset-0 grid place-items-center" aria-hidden="true">
      <div
        className="aspect-square w-[min(46%,340px)] rounded-full"
        style={{
          background:
            "radial-gradient(circle at 34% 28%, #fff 0 8%, transparent 22%)," +
            "radial-gradient(circle at 50% 50%, rgb(255 255 255 / 0.9) 0 38%, rgb(140 190 255 / 0.55) 62%, #0071e3 100%)",
          boxShadow: "0 40px 80px -30px rgb(0 113 227 / 0.45), inset 0 0 40px rgb(255 255 255 / 0.8)",
        }}
      />
    </div>
  );
}

"use client";

import localFont from "next/font/local";
import { useEffect, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";

gsap.registerPlugin(useGSAP);

/** Écriture au stylo du pense-bête (licence libre OFL, dans src/fonts). */
const stylo = localFont({ src: "../../fonts/reenie-beanie.woff2", display: "swap", preload: false });

/* =====================================================================
   Panneau de l'écran d'entrée : ce qu'on apprend, montré en trois gestes.
   Un pense-bête griffonné, le texte mis au propre, puis la relecture.
   Les exemples sont fictifs (étiquette « Exemple »). Les trois passent
   une fois, puis tout s'arrête : ensuite, c'est le visiteur qui choisit.
   ===================================================================== */

type Exemple = {
  onglet: string;
  note: string[];
  titre: string;
  corps: { gauche: string; droite: string }[] | string[];
  pied?: { gauche: string; droite: string };
  relu: string;
};

const EXEMPLES: Exemple[] = [
  {
    onglet: "Un devis",
    note: ["salon Mme Costa, 40 m²", "murs à préparer : 6 €", "peinture blanche : 22 €", "on commence lundi 8 h"],
    titre: "Devis pour Mme Costa",
    corps: [
      { gauche: "Murs, 40 m² à 6 €", droite: "240 €" },
      { gauche: "Peinture, 40 m² à 22 €", droite: "880 €" },
      { gauche: "Début des travaux", droite: "Lundi, 8 h" },
    ],
    pied: { gauche: "Total", droite: "1 120 €" },
    relu: "Prix vérifiés par vous",
  },
  {
    onglet: "Un avis client",
    note: ["avis 2 étoiles…", "trop d’attente samedi", "s’excuser, rester poli", "proposer en semaine"],
    titre: "Réponse à un avis",
    corps: [
      "Bonjour, et merci d’avoir pris le temps de nous écrire.",
      "Samedi, l’attente a été trop longue. Nous en sommes désolés.",
      "Revenez nous voir en semaine : nous aurons plus de temps pour vous.",
    ],
    relu: "Ton relu par vous",
  },
  {
    onglet: "Un post",
    note: ["moules de Bouzigues", "arrivées ce matin !", "passer avant midi", "photo du bac"],
    titre: "Post du jour",
    corps: [
      "Elles sont arrivées ce matin.",
      "Les moules de Bouzigues vous attendent sur le banc.",
      "Passez avant midi : quand il n’y en a plus, il n’y en a plus.",
    ],
    relu: "Photo ajoutée par vous",
  },
];

const PHRASES = ["Vous griffonnez.", "L’IA met au propre.", "Vous vérifiez."];

export function AuthVisual() {
  const root = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const auto = useRef(true);
  const ex = EXEMPLES[i];

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({
          defaults: { ease: "expo.out" },
          onComplete: () => {
            if (auto.current && i < EXEMPLES.length - 1) setI(i + 1);
            else auto.current = false;
          },
        });
        const allume = (n: number, t: number) =>
          tl.to("[data-phrase]", { opacity: (k: number) => (k <= n ? 1 : 0.38), duration: 0.5, ease: "power2.out" }, t);

        tl.set("[data-phrase]", { opacity: 0.38 }, 0);
        // 1. Le pense-bête se pose et s'écrit, ligne après ligne.
        allume(0, 0.1);
        tl.from("[data-note]", { y: 60, rotate: 6, opacity: 0, duration: 0.9 }, 0.1);
        tl.from("[data-trait]", { clipPath: "inset(-20% 100% -20% 0%)", duration: 0.55, stagger: 0.42, ease: "none" }, 0.55);
        // 2. La feuille sort de derrière et se remplit.
        allume(1, 2.5);
        tl.from("[data-feuille]", { rotateY: -62, xPercent: -46, opacity: 0, duration: 1.15 }, 2.5);
        tl.from("[data-ligne]", { opacity: 0, y: 10, duration: 0.6, stagger: 0.13 }, 3.05);
        // 3. La relecture.
        allume(2, 4.4);
        tl.from("[data-relu]", { scale: 0.6, opacity: 0, duration: 0.6, ease: "back.out(2)" }, 4.45);
        tl.from("[data-coche]", { strokeDashoffset: 22, duration: 0.4, ease: "power2.out" }, 4.65);
        tl.to({}, { duration: 2.6 });
      });
    },
    { scope: root, dependencies: [i], revertOnUpdate: true },
  );

  // Relief : les deux papiers suivent un peu la souris (ordinateur seulement).
  useEffect(() => {
    const el = scene.current;
    if (!el || !window.matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    const rx = gsap.quickTo(el, "rotationX", { duration: 0.8, ease: "power3.out" });
    const ry = gsap.quickTo(el, "rotationY", { duration: 0.8, ease: "power3.out" });
    const move = (e: PointerEvent) => {
      ry((e.clientX / window.innerWidth - 0.5) * 9);
      rx((0.5 - e.clientY / window.innerHeight) * 7);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  const choisir = (n: number) => {
    auto.current = false;
    setI(n);
  };

  return (
    <div
      ref={root}
      className="flex h-full w-full flex-col overflow-hidden rounded-[32px] bg-blue px-6 pt-8 pb-6 text-white sm:px-10 lg:px-12 lg:pt-12 lg:pb-8"
    >
      <h2 className="font-display text-[clamp(1.75rem,7.4vw,2.5rem)] leading-[1.1] font-semibold tracking-[-0.035em] lg:text-[clamp(2.25rem,3.5vw,3.5rem)]">
        {PHRASES.map((p) => (
          <span key={p} data-phrase className="block">
            {p}
          </span>
        ))}
      </h2>

      <div className="grid flex-1 place-items-center py-8 [perspective:1400px] lg:py-6">
        <div ref={scene} className="relative flex w-full max-w-[660px] flex-col [transform-style:preserve-3d] sm:flex-row">
          {/* Griffonné, sur une feuille à carreaux */}
          <div
            data-note
            className={`${stylo.className} w-max flex-none self-start px-4 pt-4 pb-5 text-[1.5rem] whitespace-nowrap leading-[26px] text-[#12357a] shadow-[0_22px_40px_-18px_rgb(0_30_80/0.65)] [transform:translateZ(50px)_rotate(-4deg)] sm:mb-[-34px] sm:min-w-[232px] sm:self-end`}
            style={{
              backgroundColor: "#fdfdf8",
              backgroundImage:
                "linear-gradient(rgb(0 113 227 / 0.13) 1px, transparent 1px), linear-gradient(90deg, rgb(0 113 227 / 0.13) 1px, transparent 1px)",
              backgroundSize: "13px 13px",
            }}
          >
            {ex.note.map((l) => (
              <span data-trait key={l} className="block">
                {l}
              </span>
            ))}
          </div>

          {/* Mis au propre */}
          <div
            data-feuille
            className="ml-6 -mt-3 min-w-0 flex-1 origin-left rounded-[10px] bg-white px-5 pt-8 pb-11 text-ink shadow-[0_30px_60px_-24px_rgb(0_30_80/0.6)] sm:mt-0 sm:-ml-4 sm:min-h-[316px] sm:pt-7 sm:pr-7 sm:pl-10"
          >
            <p data-ligne className="text-[0.75rem] font-medium text-faint">
              Exemple
            </p>
            <p data-ligne className="mt-1 font-display text-[1.125rem] leading-tight font-semibold sm:text-[1.3125rem]">
              {ex.titre}
            </p>
            <div className="mt-4 grid gap-3 text-[0.875rem] leading-snug text-ink-soft sm:text-[0.9375rem]">
              {ex.corps.map((l) =>
                typeof l === "string" ? (
                  <p data-ligne key={l}>
                    {l}
                  </p>
                ) : (
                  <p data-ligne key={l.gauche} className="flex justify-between gap-4 border-b border-line pb-2.5">
                    <span>{l.gauche}</span>
                    <span className="flex-none font-medium text-ink tabular-nums">{l.droite}</span>
                  </p>
                ),
              )}
              {ex.pied && (
                <p data-ligne className="flex justify-between gap-4 font-display text-[1.125rem] font-semibold text-ink">
                  <span>{ex.pied.gauche}</span>
                  <span className="tabular-nums">{ex.pied.droite}</span>
                </p>
              )}
            </div>
          </div>

          {/* Relu */}
          <div
            data-relu
            className="-mt-5 mr-3 inline-flex flex-none self-end items-center gap-2 rounded-full bg-ink py-2 pr-4 pl-2.5 text-[0.8125rem] font-semibold text-white [transform:translateZ(70px)] sm:absolute sm:right-5 sm:bottom-[-18px] sm:m-0"
          >
            <svg viewBox="0 0 20 20" className="size-5" fill="none" aria-hidden="true">
              <path data-coche d="M4.5 10.5 8.5 14.5 15.5 6" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="22" />
            </svg>
            {ex.relu}
          </div>
        </div>
      </div>

      <div role="group" aria-label="Voir un autre exemple" className="flex flex-wrap gap-2">
        {EXEMPLES.map((e, n) => (
          <button
            key={e.onglet}
            type="button"
            aria-pressed={n === i}
            onClick={() => choisir(n)}
            className={`min-h-11 rounded-full px-4 text-[0.875rem] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              n === i ? "bg-white text-blue-deep" : "bg-white/15 text-white hover:bg-white/25"
            }`}
          >
            {e.onglet}
          </button>
        ))}
      </div>
    </div>
  );
}

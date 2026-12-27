"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/espace/Icon";
import { BOX, BTN, BTN2 } from "@/components/espace/styles";

export type Pick = { slug: string; title: string; accroche: string | null; number: number | null };

type Metier = "commerce" | "restauration" | "artisan" | "services" | "autre";
type Temps = "devis" | "mails" | "reseaux" | "questions";
type Usage = "jamais" | "un-peu" | "souvent";

const QUESTIONS = [
  {
    key: "metier",
    title: "Votre métier ?",
    options: [
      ["commerce", "Commerce"],
      ["restauration", "Restauration"],
      ["artisan", "Artisan"],
      ["services", "Services"],
      ["autre", "Autre"],
    ],
  },
  {
    key: "temps",
    title: "Qu’est-ce qui vous prend le plus de temps ?",
    options: [
      ["devis", "Les devis et les factures"],
      ["mails", "Les mails et les messages"],
      ["reseaux", "Les réseaux sociaux"],
      ["questions", "Répondre toujours aux mêmes questions"],
    ],
  },
  {
    key: "usage",
    title: "Vous utilisez déjà l’IA ?",
    options: [
      ["jamais", "Jamais"],
      ["un-peu", "Un peu"],
      ["souvent", "Souvent"],
    ],
  },
] as const;

const TACHE: Record<Temps, string> = {
  devis: "vos devis et vos factures",
  mails: "vos mails et vos messages",
  reseaux: "vos réseaux sociaux",
  questions: "les réponses à vos clients",
};

const METIER: Record<Metier, string> = {
  commerce: "d’un commerce",
  restauration: "d’un restaurant",
  artisan: "d’un artisan",
  services: "d’une entreprise de services",
  autre: "d’une petite entreprise",
};

type Answers = { metier?: Metier; temps?: Temps; usage?: Usage };

/**
 * La règle (et seulement elle) :
 * - jamais ou un peu → Pack Démarrage (formations 1 + 3) ;
 * - souvent → formation 3 ;
 * - souvent + « toujours les mêmes questions » → formation 9.
 */
export function recommend(a: Required<Answers>, f1: Pick | null, f3: Pick | null, f9: Pick | null) {
  if (a.usage !== "souvent") {
    return {
      kind: "pack" as const,
      title: "Le Pack Démarrage",
      subtitle: [f1, f3].filter(Boolean).map((f) => `Formation ${f!.number} · ${f!.title}`).join(" + "),
      reason: `Vous débutez avec l’IA : la formation 1 vous apprend à bien lui parler, la formation 3 l’applique tout de suite à ${TACHE[a.temps]}.`,
      href: "/classe/bases-ia-pour-de-vrai#pack-demarrage",
      cta: "Voir le pack",
    };
  }
  if (a.temps === "questions" && f9) {
    return {
      kind: "formation" as const,
      title: f9.accroche ?? f9.title,
      subtitle: `Formation ${f9.number} · ${f9.title}`,
      reason: "Vous utilisez déjà l’IA et vous répondez sans cesse aux mêmes questions : ici, vous construisez un assistant qui y répond à votre place.",
      href: `/classe/${f9.slug}`,
      cta: "Voir la formation",
    };
  }
  return {
    kind: "formation" as const,
    title: f3?.accroche ?? f3?.title ?? "L’IA au quotidien dans votre entreprise",
    subtitle: f3 ? `Formation ${f3.number} · ${f3.title}` : "",
    reason: `Vous utilisez déjà l’IA : cette formation la met au travail sur ${TACHE[a.temps]}, avec des exemples tirés du quotidien ${METIER[a.metier]}.`,
    href: f3 ? `/classe/${f3.slug}` : "/classe",
    cta: "Voir la formation",
  };
}

export function MiniTest({ f1, f3, f9 }: { f1: Pick | null; f3: Pick | null; f9: Pick | null }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const heading = useRef<HTMLHeadingElement>(null);

  // À chaque écran, le focus va au titre : lecteur d'écran et clavier suivent.
  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  const done = step >= QUESTIONS.length;
  const q = QUESTIONS[Math.min(step, QUESTIONS.length - 1)];
  const result = done ? recommend(answers as Required<Answers>, f1, f3, f9) : null;

  return (
    <div className="mx-auto grid max-w-[640px] gap-6">
      <header>
        <p className="text-[14px] font-semibold text-blue">Par où commencer ?</p>
        <div className="mt-3 flex gap-1.5" aria-hidden="true">
          {QUESTIONS.map((_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i < step || done ? "bg-blue" : i === step ? "bg-blue/40" : "bg-[#e5e5ea]"}`} />
          ))}
        </div>
        <p className="mt-2 text-[13px] text-muted">{done ? "Votre recommandation" : `Question ${step + 1} sur ${QUESTIONS.length}`}</p>
      </header>

      {!done ? (
        <section key={q.key} className={`${BOX} rise grid gap-5 p-5 sm:p-7`}>
          <h1 ref={heading} tabIndex={-1} className="text-[clamp(1.4rem,4vw,1.9rem)] leading-tight font-semibold tracking-[-0.02em] outline-none">
            {q.title}
          </h1>
          <ul className="grid gap-2.5">
            {q.options.map(([value, label]) => {
              const selected = answers[q.key as keyof Answers] === value;
              return (
                <li key={value}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setAnswers((a) => ({ ...a, [q.key]: value }));
                      setStep((s) => s + 1);
                    }}
                    className={`flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl px-5 text-left text-[16px] font-medium transition active:scale-[0.99] ${
                      selected ? "bg-blue text-white" : "bg-mist text-ink hover:bg-[#ebebef]"
                    }`}
                  >
                    {label}
                    <Icon name="right" size={18} className={selected ? "text-white" : "text-faint"} />
                  </button>
                </li>
              );
            })}
          </ul>
          {step > 0 && (
            <button type="button" onClick={() => setStep((s) => s - 1)} className="inline-flex min-h-11 items-center gap-1 justify-self-start text-[14px] font-semibold text-blue">
              <Icon name="left" size={16} />
              Question précédente
            </button>
          )}
        </section>
      ) : (
        result && (
          <section className={`${BOX} rise grid gap-4 p-5 sm:p-7`}>
            <p className="text-[14px] font-semibold text-muted">On vous conseille</p>
            <h1 ref={heading} tabIndex={-1} className="text-[clamp(1.5rem,4.4vw,2.1rem)] leading-tight font-semibold tracking-[-0.02em] outline-none [text-wrap:balance]">
              {result.title}
            </h1>
            {result.subtitle && <p className="-mt-2 text-[14px] font-medium text-muted">{result.subtitle}</p>}
            <p className="rounded-2xl bg-blue-soft px-4 py-3 text-[15px] leading-relaxed text-ink-soft">{result.reason}</p>
            <div className="grid gap-2 sm:flex">
              <Link href={result.href} className={`${BTN} whitespace-nowrap`}>
                {result.cta}
                <Icon name="arrow" size={16} />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setAnswers({});
                  setStep(0);
                }}
                className={`${BTN2} whitespace-nowrap`}
              >
                Recommencer
              </button>
            </div>
          </section>
        )
      )}
    </div>
  );
}

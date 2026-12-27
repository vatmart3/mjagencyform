import type { Metadata } from "next";
import Link from "next/link";
import { ArrivalChoice } from "@/components/espace/ArrivalChoice";
import { Icon, type IconName } from "@/components/espace/Icon";
import { BOX } from "@/components/espace/styles";
import { requireProfile } from "@/lib/auth";
import { getCatalog } from "@/lib/classroom";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Commencez ici" };

/** Les formations par lesquelles on commence, dans l'ordre : la leçon gratuite proposée est la première publiée. */
const START_SLUGS = ["bases-ia-pour-de-vrai", "bases-ia-commerce", "creer-son-agent-ia"];

/**
 * « Commencez ici » : l'écran qui suit l'inscription. Trois gestes
 * simples, et le choix d'annoncer (ou non) son arrivée.
 */
export default async function CommencerPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const [{ items }, { count: arrivals }] = await Promise.all([
    getCatalog(profile.id),
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("author_id", profile.id).eq("category", "bienvenue"),
  ]);

  // Une leçon gratuite RÉELLEMENT publiée, sinon pas de bouton.
  const free = START_SLUGS.map((s) => items.find((i) => i.formation.slug === s))
    .concat(items)
    .find((i) => i?.previewLesson);

  const actions: { href: string; icon: IconName; title: string; text: string }[] = [
    {
      href: "/par-ou-commencer",
      icon: "check",
      title: "Faire le mini-test",
      text: "Trois questions, deux minutes : on vous dit par quelle formation commencer.",
    },
    ...(free?.previewLesson
      ? [
          {
            href: `/classe/${free.formation.slug}/${free.previewLesson.id}`,
            icon: "play" as IconName,
            title: "Ouvrir la leçon gratuite",
            text: `« ${free.formation.title} » : la première leçon est offerte.`,
          },
        ]
      : []),
    {
      href: "/calendrier",
      icon: "calendrier",
      title: "Voir les dates à Sète",
      text: "Les ateliers en petit groupe, sur votre propre activité.",
    },
  ];

  return (
    <div className="mx-auto grid max-w-[720px] gap-6">
      <header>
        <p className="text-[14px] font-semibold text-blue">Bienvenue{profile.first_name ? ` ${profile.first_name}` : ""} !</p>
        <h1 className="mt-1 font-display text-[clamp(1.8rem,4vw,2.4rem)] leading-tight font-semibold tracking-[-0.02em]">
          Commencez ici.
        </h1>
        <p className="mt-2 text-[16px] text-muted">Votre espace est prêt. Choisissez par quoi commencer.</p>
      </header>

      <ul className="grid gap-3">
        {actions.map((a, i) => (
          <li key={a.href}>
            <Link
              href={a.href}
              className={`${BOX} rise flex min-h-[88px] items-center gap-4 px-5 py-4 transition hover:-translate-y-0.5`}
              style={{ "--i": i } as React.CSSProperties}
            >
              <span className={`grid size-12 flex-none place-items-center rounded-full ${i === 0 ? "bg-blue text-white" : "bg-blue-soft text-blue"}`}>
                <Icon name={a.icon} size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <b className="block text-[17px] font-semibold text-ink">{a.title}</b>
                <span className="block text-[14px] text-muted">{a.text}</span>
              </span>
              <Icon name="right" size={20} className="flex-none text-faint" />
            </Link>
          </li>
        ))}
      </ul>

      {profile.role === "stagiaire" && !arrivals && (
        <section className={`${BOX} grid gap-3 p-5`}>
          <h2 className="text-[16px] font-semibold">Et la communauté ?</h2>
          <p className="text-[15px] text-ink-soft">
            Les questions et les réussites des membres sont dans le menu, rubrique Communauté. Vous pouvez y signaler
            votre arrivée, si vous le souhaitez.
          </p>
          <ArrivalChoice firstName={profile.first_name || "Vous"} />
        </section>
      )}

      <p className="text-center text-[14px] text-muted">
        Votre nom, votre entreprise et un code de parrainage se complètent plus tard dans{" "}
        <Link href="/profil" className="font-semibold text-blue hover:underline">
          votre profil
        </Link>
        .
      </p>
    </div>
  );
}

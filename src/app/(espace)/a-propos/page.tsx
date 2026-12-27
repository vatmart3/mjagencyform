import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Icon, type IconName } from "@/components/espace/Icon";
import { SpaceCard } from "@/components/espace/SpaceCard";
import { BOX, PILL } from "@/components/espace/styles";
import { getCurrentProfile } from "@/lib/auth";
import { publicDb } from "@/lib/public-read";
import { getSpaceStats, upcoming } from "@/lib/community";
import { siteUrl, vitrineUrl } from "@/lib/env";
import { euro } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "À propos" };

const TEAM = [
  {
    name: "Jérémy",
    photo: "/equipe/jeremy.webp",
    role: "Direction artistique & design",
    text: "Il vous apprend à faire produire à l’IA des visuels, des textes et des fiches qui ressemblent à votre commerce.",
  },
  {
    name: "Matheis",
    photo: "/equipe/matheis.webp",
    role: "Stratégie & développement",
    text: "Il vous montre comment confier à l’IA les tâches répétitives, jusqu’à vos propres agents.",
  },
];

const TABS: [IconName, string, string][] = [
  ["communaute", "Communauté", "vos questions et vos réussites ; l’équipe répond à chaque question."],
  ["classe", "Salle de classe", "les formations en ligne, leçon par leçon, avec vos notes privées."],
  ["calendrier", "Calendrier", "les ateliers à Sète et les lives en ligne."],
  ["membres", "Membres", "les commerçants qui apprennent avec vous."],
];

export default async function AProposPage() {
  const profile = await getCurrentProfile();
  // Visiteur : lecture serveur des seules colonnes publiques (lib/public-read).
  const supabase = profile ? await createClient() : (publicDb() as unknown as Awaited<ReturnType<typeof createClient>>);
  const [stats, { data: formations }, { data: workshop }] = await Promise.all([
    profile ? getSpaceStats() : Promise.resolve(null),
    supabase
      .from("formations")
      .select("id, title, subtitle, price_online_cents")
      .eq("status", "publiee")
      .order("position"),
    supabase
      .from("workshops")
      .select("title, starts_at, price_cents, capacity, location_name")
      .eq("status", "publie")
      .gt("starts_at", new Date().toISOString())
      .order("starts_at")
      .limit(1)
      .maybeSingle(),
  ]);
  const list = (formations ?? []) as { id: string; title: string; subtitle: string | null; price_online_cents: number | null }[];
  const prices = list.map((f) => f.price_online_cents).filter((p): p is number => p != null);
  const onlinePrice = prices.length ? `À partir de ${euro(Math.min(...prices))}` : "Prix à venir";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-7 lg:grid-cols-[minmax(0,1fr)_340px]">
      <article className={`${BOX} rise overflow-hidden`}>
        <div className="relative grid gap-6 overflow-hidden bg-ink px-6 py-8 text-white sm:grid-cols-[1fr_auto] sm:items-end sm:px-8 sm:py-10">
          <span
            aria-hidden="true"
            className="absolute -top-24 -right-16 size-[320px] rounded-full bg-[radial-gradient(circle,rgb(0_113_227/0.5),transparent_70%)]"
          />
          <div className="relative">
            <span className="font-display text-[56px] leading-none font-bold tracking-[-0.07em]">
              MJ<i className="ml-[0.06em] inline-block size-[0.24em] rounded-full bg-[#2b8cff]" />
            </span>
            <h1 className="mt-4 text-[clamp(1.6rem,3.2vw,2.2rem)] leading-[1.15] font-semibold tracking-[-0.02em]">
              L’IA, expliquée à des commerçants.
            </h1>
            <p className="mt-2 max-w-[30em] text-[16px] text-white/70">
              Des ateliers à Sète et des formations en ligne, en petit groupe, sans jargon. On y apprend à se servir de
              l’IA dans son activité — pas à en parler.
            </p>
          </div>
          <div className="relative flex gap-3">
            {TEAM.map((t) => (
              <Image
                key={t.name}
                src={t.photo}
                alt={t.name}
                width={74}
                height={74}
                className="size-[74px] rounded-full object-cover shadow-[0_0_0_3px_rgb(255_255_255/0.12)]"
              />
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-x-5 gap-y-2 border-b border-[#f0f0f3] px-6 py-4 text-[14px] text-muted sm:px-8">
          <span className="inline-flex items-center gap-1.5">
            <Icon name="lock" size={17} />
            Espace privé
          </span>
          {stats && (
            <span className="inline-flex items-center gap-1.5">
              <Icon name="membres" size={17} />
              {stats.members} membre{stats.members > 1 ? "s" : ""}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <Icon name="pin" size={17} />
            Sète, Bassin de Thau
          </span>
        </div>

        <div className="grid gap-9 px-6 py-8 text-[16px] leading-relaxed text-ink-soft sm:px-8">
          {list.length > 0 && (
            <section>
              <h2 className="mb-3 text-[20px] font-semibold text-ink">
                {list.length === 1 ? "Une formation" : `${list.length} formations`}, du premier pas à vos propres agents.
              </h2>
              <ul className="grid gap-2.5">
                {list.map((f) => (
                  <li key={f.id} className="flex gap-3">
                    <Icon name="check" size={20} className="mt-0.5 text-blue" />
                    <span>
                      <b className="font-semibold text-ink">{f.title}.</b> {f.subtitle}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2 className="mb-3 text-[20px] font-semibold text-ink">Deux façons d’apprendre.</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5 rounded-2xl bg-blue-soft p-5">
                <span className={`${PILL} justify-self-start bg-white text-blue-deep`}>Recommandé</span>
                <h3 className="text-[17px] font-semibold text-ink">En présentiel à Sète</h3>
                <b className="text-[26px] font-semibold text-ink">{workshop ? euro(workshop.price_cents) : "Dates à venir"}</b>
                <p className="text-[14px]">
                  En petit groupe{workshop ? ` (${workshop.capacity} personnes maximum)` : ""}, sur votre propre commerce.
                  {workshop ? ` Prochain atelier ${upcoming(workshop.starts_at)}.` : ""}
                </p>
                <Link href="/calendrier" className="-mb-2 inline-flex min-h-11 items-center self-start text-[14px] font-semibold text-blue hover:underline">
                  Voir le calendrier
                </Link>
              </div>
              <div className="grid content-start gap-1.5 rounded-2xl bg-mist p-5">
                <h3 className="text-[17px] font-semibold text-ink">En ligne, à votre rythme</h3>
                <b className="text-[22px] font-semibold text-ink">{onlinePrice}</b>
                <p className="text-[14px]">Leçons, ressources à copier et questions à l’équipe sous chaque leçon.</p>
                <Link href="/classe" className="-mb-2 inline-flex min-h-11 items-center self-start text-[14px] font-semibold text-blue hover:underline">
                  Voir la salle de classe
                </Link>
              </div>
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-[20px] font-semibold text-ink">Ce que vous trouvez ici.</h2>
            <ul className="grid gap-2.5">
              {TABS.map(([icon, name, text]) => (
                <li key={name} className="flex gap-3">
                  <Icon name={icon} size={20} className="mt-0.5 text-ink" />
                  <span>
                    <b className="font-semibold text-ink">{name}</b> — {text}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="mb-4 text-[20px] font-semibold text-ink">Vos formateurs.</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {TEAM.map((t) => (
                <div key={t.name} className="flex gap-4">
                  <Image src={t.photo} alt="" width={64} height={64} className="size-16 flex-none rounded-full object-cover" />
                  <div>
                    <h3 className="text-[16px] font-semibold text-ink">{t.name}</h3>
                    <p className="text-[13px] font-medium text-faint">{t.role}</p>
                    <p className="mt-1 text-[15px]">{t.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-[20px] font-semibold text-ink">Les règles de l’espace.</h2>
            <ul className="grid gap-2 pl-5 marker:text-faint [list-style:disc]">
              <li>On s’entraide, sans jugement : aucune question n’est trop simple.</li>
              <li>Pas de démarchage ni de publicité entre membres.</li>
              <li>Ce qui se partage ici reste ici : chiffres, clients et projets de chacun.</li>
            </ul>
          </section>

          <p className="border-t border-[#f0f0f3] pt-6 text-[15px]">
            MJ FORM et MJ Agency, ce sont les mêmes personnes, à Sète.{" "}
            <a href={vitrineUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue hover:underline">
              Le site MJ FORM
            </a>
          </p>
        </div>
      </article>

      {profile && (
        <SpaceCard
          isAdmin={profile.role === "admin"}
          inviteUrl={`${siteUrl()}/inscription?parrain=${encodeURIComponent(profile.referral_code)}`}
        />
      )}
    </div>
  );
}

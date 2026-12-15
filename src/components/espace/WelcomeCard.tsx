"use client";

import Link from "next/link";
import { startTransition, useOptimistic, useRef, useState } from "react";
import { setWave } from "@/app/(espace)/communaute/actions";
import { Avatar } from "@/components/espace/Avatar";
import { PrenomPoint, type PrenomHandle } from "@/components/espace/PrenomPoint";
import { BOX } from "@/components/espace/styles";
import { displayName, type Arrival } from "@/lib/community-shared";

/**
 * Les arrivées dans le fil. Une seule scène 3D, quel que soit leur nombre :
 * la plus récente est à l'affiche, les autres se choisissent dessous.
 */
export function WelcomeCard({ arrivals, more = 0 }: { arrivals: Arrival[]; more?: number }) {
  const [picked, setPicked] = useState<string | null>(null);
  const prenom = useRef<PrenomHandle>(null);
  const star = arrivals.find((a) => a.postId === picked) ?? arrivals[0];
  const others = arrivals.filter((a) => a !== star);
  const { author, postId, replyCount } = star;

  return (
    <section aria-label="Nouveaux membres" className={`${BOX} rise overflow-hidden`}>
      <PrenomPoint ref={prenom} name={author.first_name} />
      <div className="px-[22px] pt-4 pb-5">
        <div className="flex flex-wrap items-center gap-3">
          <Avatar member={author} size="lg" />
          <div className="min-w-0 flex-1 basis-[170px] leading-[1.35]">
            <p className="text-[16px]">
              <b>{star.mine ? "Vous" : displayName(author)}</b> {star.mine ? "avez" : "a"} rejoint MJ FORM
            </p>
            <span className="text-[13px] text-muted">{[author.headline, star.when].filter(Boolean).join(" · ")}</span>
          </div>
          <WaveButton key={postId} arrival={star} onHello={() => prenom.current?.hello()} wide />
        </div>
        <p className="mt-3.5 text-[16px] leading-relaxed whitespace-pre-line text-ink-soft [overflow-wrap:anywhere]">
          {star.body}
        </p>
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-[#f0f0f3] pt-3">
          <Wavers arrival={star} />
          <Link
            href={`/communaute/${postId}`}
            className="inline-flex min-h-11 items-center text-[14px] font-semibold text-blue hover:underline"
          >
            {replyCount
              ? `${replyCount} commentaire${replyCount > 1 ? "s" : ""}`
              : star.mine
                ? "Écrire un mot"
                : `Écrire à ${author.first_name}`}
          </Link>
        </div>
        {others.length > 0 && (
          <ul className="mt-2 border-t border-[#f0f0f3] pt-2">
            {others.map((a) => (
              <li key={a.postId} className="flex items-center gap-3 py-1.5">
                <button
                  type="button"
                  onClick={() => setPicked(a.postId)}
                  aria-label={`Mettre ${a.author.first_name} à l’affiche`}
                  className="min-h-11 min-w-0 flex-1 truncate text-left text-[13px] text-muted"
                >
                  <span className="mr-2 font-display text-[20px] font-bold tracking-[-0.03em] text-ink">
                    {a.author.first_name}
                    <span className="text-blue">.</span>
                  </span>
                  {a.author.headline ?? a.when}
                </button>
                <WaveButton arrival={a} />
              </li>
            ))}
          </ul>
        )}
      </div>
      {more > 0 && (
        <Link
          href="/?cat=bienvenue"
          className="flex min-h-12 items-center justify-center border-t border-[#f0f0f3] px-4 text-[14px] font-semibold text-blue hover:underline"
        >
          Voir {more > 1 ? `les ${more} autres arrivées` : "l’autre arrivée"}
        </Link>
      )}
    </section>
  );
}

/** Sur la page d'une arrivée : le prénom en grand et les bonjours. */
export function WelcomeSign({ arrival }: { arrival: Arrival }) {
  const prenom = useRef<PrenomHandle>(null);
  return (
    <div className="mt-4">
      <div className="overflow-hidden rounded-[18px]">
        <PrenomPoint ref={prenom} name={arrival.author.first_name} />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Wavers arrival={arrival} />
        <WaveButton arrival={arrival} onHello={() => prenom.current?.hello()} />
      </div>
    </div>
  );
}

/** Le bouton change tout de suite ; il revient en arrière si l'envoi échoue. */
function WaveButton({ arrival, onHello, wide = false }: { arrival: Arrival; onHello?: () => void; wide?: boolean }) {
  const [waved, setWaved] = useOptimistic(arrival.waved);
  const base = `inline-flex h-11 items-center justify-center rounded-full px-5 text-[14px] font-semibold whitespace-nowrap transition active:scale-[0.97] ${wide ? "max-sm:w-full" : ""}`;

  if (arrival.mine) {
    if (arrival.author.headline) return null;
    return (
      <Link href="/profil" className={`${base} bg-blue text-white shadow-[var(--shadow-blue)] hover:bg-blue-hover`}>
        Ajouter mon métier
      </Link>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={waved}
      onClick={() => {
        if (!waved) onHello?.();
        startTransition(async () => {
          setWaved(!waved);
          await setWave(arrival.postId, !waved);
        });
      }}
      className={`${base} ${waved ? "bg-blue-soft text-blue-deep" : "bg-blue text-white shadow-[var(--shadow-blue)] hover:bg-blue-hover"}`}
    >
      {waved ? "Bonjour envoyé" : "Dire bonjour"}
    </button>
  );
}

function Wavers({ arrival: a }: { arrival: Arrival }) {
  if (a.waveCount === 0) {
    return (
      <span className="text-[14px] text-muted">
        {a.mine ? "Les membres vont vous saluer ici." : "Soyez la première personne à dire bonjour."}
      </span>
    );
  }
  const others = a.waveCount - (a.waved ? 1 : 0);
  return (
    <span className="inline-flex items-center gap-2 text-[14px] text-muted">
      {a.wavers.length > 0 && (
        <span className="flex pl-2">
          {a.wavers.map((m) => (
            <span key={m.id} className="-ml-2">
              <Avatar member={m} size="xs" badge={false} ring />
            </span>
          ))}
        </span>
      )}
      {!a.waved
        ? `${a.waveCount} bonjour${a.waveCount > 1 ? "s" : ""}`
        : others
          ? `Vous et ${others} autre${others > 1 ? "s" : ""}`
          : "Vous avez dit bonjour"}
    </span>
  );
}

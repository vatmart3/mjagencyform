import Image from "next/image";
import { Icon } from "@/components/espace/Icon";

/**
 * Affiches des formations (public/formations/<slug>.webp), au format
 * 1746 × 901. Elles passent avant la composition générée, mais après une
 * couverture déposée par l'équipe dans l'administration.
 */
const POSTERS: Record<string, string> = {
  "bases-ia-commerce": "/formations/bases-ia-commerce.webp",
  "maitriser-claude": "/formations/maitriser-claude.webp",
  "creer-agents-ia": "/formations/creer-agents-ia.webp",
};


const PALETTES = [
  ["#e8f2fd", "#0071e3"],
  ["#f3efe9", "#c96442"],
  ["#ecf1ee", "#1d1d1f"],
] as const;

/**
 * Visuel d'une formation : la couverture déposée par l'équipe (lien signé)
 * ou, à défaut, une composition sobre générée à partir de sa position.
 */
export function FormationCover({
  index,
  url,
  slug,
  locked = false,
  priority = false,
  className = "",
}: {
  index: number;
  url: string | null;
  slug?: string;
  locked?: boolean;
  priority?: boolean;
  className?: string;
}) {
  const [bg, fg] = PALETTES[Math.abs(index) % PALETTES.length];
  const poster = !url && slug ? POSTERS[slug] : undefined;
  if (poster) {
    // L'affiche porte déjà le titre : on ne la voile pas, un simple cadenas suffit.
    return (
      <div className={`relative aspect-[1746/901] overflow-hidden bg-[#f2f2f5] ${className}`}>
        <Image
          src={poster}
          alt=""
          width={1746}
          height={901}
          priority={priority}
          sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
          className="size-full object-cover"
        />
        {locked && (
          <span className="absolute right-2.5 bottom-2.5 grid size-7 place-items-center rounded-full bg-white/90 text-ink shadow-[0_4px_14px_-4px_rgb(0_0_0/0.3)] backdrop-blur">
            <Icon name="lock" size={17} />
            <span className="sr-only">Formation verrouillée</span>
          </span>
        )}
      </div>
    );
  }
  return (
    <div className={`relative aspect-[16/9] overflow-hidden ${className}`}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire, pas d'optimisation possible
        <img src={url} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
      ) : (
        <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="size-full">
          <rect width="320" height="180" fill={bg} />
          <circle cx="232" cy="78" r="58" fill="none" stroke={fg} strokeOpacity=".18" strokeWidth="18" />
          <circle cx="232" cy="78" r="22" fill={fg} fillOpacity=".9" />
          <circle cx="276" cy="134" r="7" fill={fg} />
          <text x="26" y="150" fontFamily="Poppins, sans-serif" fontWeight="700" fontSize="34" fill="#1d1d1f" letterSpacing="-1.5">
            MJ<tspan fill={fg}>.</tspan>
          </text>
        </svg>
      )}
      {locked && (
        <div className="absolute inset-0 grid place-items-center bg-white/35 backdrop-blur-[2px]">
          <span className="grid size-12 place-items-center rounded-full bg-white text-ink shadow-[0_6px_20px_-6px_rgb(0_0_0/0.3)]">
            <Icon name="lock" size={22} />
          </span>
        </div>
      )}
    </div>
  );
}

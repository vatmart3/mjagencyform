import type { ReactNode } from "react";
import type { Poster, TileIconName } from "@/lib/catalogue";

/* =====================================================================
   Visuel d'une formation, au gabarit des affiches MJ FORM : fond clair,
   logo « MJ. FORM », titre noir puis bleu, quatre tuiles d'icônes.
   Dessiné en HTML/SVG : il suit le titre et reste net à toute taille.
   ===================================================================== */

const P: Record<TileIconName, ReactNode> = {
  doc: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>,
  image: <><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></>,
  chat: <><path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.4A8 8 0 1 1 21 12Z" /><path d="M8.5 12h.01M12 12h.01M15.5 12h.01" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m3.5 7 8.5 6 8.5-6" /></>,
  handshake: <><path d="m11 17 2 2a1 1 0 1 0 3-3" /><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.9-3.9a3 3 0 0 0-4.2 0l-.9.9a1 1 0 1 1-3-3l2.8-2.8a5.8 5.8 0 0 1 7.1-.9l.5.3a2 2 0 0 0 1.4.3L21 4" /><path d="m21 3 1 11h-2" /><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3" /><path d="M3 4h8" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  calendarCheck: <><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4" /><path d="m9 15.5 2 2 4-4" /></>,
  question: <><path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.4A8 8 0 1 1 21 12Z" /><path d="M9.6 9.6a2.5 2.5 0 0 1 4.8.8c0 1.7-2.4 2-2.4 3.2M12 16.3h.01" /></>,
  bag: <><path d="M5.5 8h13l-1 12.5h-11Z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></>,
  truck: <><path d="M2.5 6.5h11v9.5h-11zM13.5 9.5h4l3 3.5v3h-7" /><circle cx="6.5" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></>,
  sparkles: <><path d="m11 3 1.9 4.9L17.8 10l-4.9 1.9L11 16.8l-1.9-4.9L4.2 10l4.9-2.1Z" /><path d="m18.5 14.5.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z" /></>,
  list: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" /></>,
  searchCheck: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /><path d="m8.3 11 1.9 1.9L13.8 9.3" /></>,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2.5" /><path d="M8 11V7.5a4 4 0 0 1 8 0V11" /></>,
  scale: <><path d="M12 4v16M7.5 20h9M5 7h14" /><path d="m5 7-2.5 6a2.5 2.5 0 0 0 5 0Z" /><path d="m19 7-2.5 6a2.5 2.5 0 0 0 5 0Z" /></>,
  alert: <><path d="M10.3 4 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0Z" /><path d="M12 9.5v4M12 17h.01" /></>,
  copyright: <><circle cx="12" cy="12" r="9" /><path d="M14.8 9.6a3.9 3.9 0 1 0 0 4.8" /></>,
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9Z" />,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
  megaphone: <><path d="M3.5 10v4a1 1 0 0 0 1 1H7l7 4.5v-15L7 9H4.5a1 1 0 0 0-1 1Z" /><path d="M18 9a4 4 0 0 1 0 6M7 15l1.2 5h3" /></>,
  pin: <><path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  chart: <><path d="M4 4v16h16" /><path d="M8.5 16v-4M12.5 16V8M16.5 16v-6" /></>,
  table: <><rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M3 9.5h18M3 14.8h18M9 4v16" /></>,
  calculator: <><rect x="5" y="3" width="14" height="18" rx="2.5" /><path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01" /></>,
  receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2Z" /><path d="M9 8h6M9 12h6" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><circle cx="17" cy="9" r="2.6" /><path d="M17 14.3c2.5.2 4.1 1.8 4.5 4.7" /></>,
  userPlus: <><circle cx="10" cy="8" r="4" /><path d="M3 20c.7-3.8 3.5-6 7-6s6.3 2.2 7 6" /><path d="M19 8v6M16 11h6" /></>,
  listCheck: <><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17" /><path d="M11 6h10M11 12h10M11 18h10" /></>,
  form: <><rect x="4" y="3" width="16" height="18" rx="2.5" /><path d="M8 8h8M8 12h8" /><rect x="8" y="15" width="3" height="3" rx=".6" /></>,
  bell: <><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15Z" /><path d="M10 21h4" /></>,
  zap: <path d="M13 2.5 4.5 14H11l-1 7.5L18.5 10H12Z" />,
  layers: <><path d="m12 3 9 5-9 5-9-5Z" /><path d="m3 12.5 9 5 9-5" /><path d="m3 17 9 5 9-5" /></>,
  rocket: <><path d="M5 15c-1.5 1.5-2 5-2 5s3.5-.5 5-2" /><path d="M9 15 6 12c1-4 4-8.5 12-9-.5 8-5 11-9 12Z" /><circle cx="14.5" cy="9.5" r="1.5" /></>,
  camera: <><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" /><circle cx="12" cy="13.5" r="3.5" /></>,
  shield: <><path d="M12 3 4.5 6v6c0 4.5 3.2 8 7.5 9 4.3-1 7.5-4.5 7.5-9V6Z" /><path d="m9 12 2 2 4-4" /></>,
  wallet: <><path d="M5 7V6a2 2 0 0 1 2-2h10v3" /><rect x="3" y="7" width="18" height="13" rx="2.5" /><path d="M16.5 13.5h.01" /></>,
  cart: <><path d="M3 4h2l2.4 11h10.2L20 7.5H6.3" /><circle cx="9" cy="19.5" r="1.5" /><circle cx="17" cy="19.5" r="1.5" /></>,
  plane: <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2Z" />,
  book: <><path d="M3 5.5C5.5 4 8.5 4 12 6c3.5-2 6.5-2 9-.5V19c-2.5-1.5-5.5-1.5-9 .5-3.5-2-6.5-2-9-.5Z" /><path d="M12 6v13.5" /></>,
  school: <><path d="m2 9.5 10-5 10 5-10 5Z" /><path d="M6 11.5v4.5c3 2.5 9 2.5 12 0v-4.5M21.5 9.5v6" /></>,
  palette: <><path d="M12 3a9 9 0 0 0 0 18c1.1 0 1.8-.9 1.5-1.9-.3-1 .4-2.1 1.5-2.1H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10Z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10" cy="7" r="1" /><circle cx="15" cy="7.5" r="1" /></>,
  heart: <path d="M12 20s-7-4.4-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.6-9 9-9 9Z" />,
  pen: <><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16Z" /><path d="m13.5 6.5 4 4" /></>,
};

export function TileIcon({ name, size = 24 }: { name: TileIconName; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {P[name]}
    </svg>
  );
}

const TILT = ["-rotate-[4deg]", "rotate-[3deg]", "rotate-[-2deg]", "rotate-[4deg]"];

/**
 * L'affiche : `compact` pour les cartes du catalogue (container queries,
 * elle s'adapte à la largeur de la carte).
 */
export function PosterArt({ poster, lessons, hours }: { poster: Poster; lessons: number; hours: string | null }) {
  return (
    <div className="@container relative aspect-[1746/901] overflow-hidden bg-[#f2f2f5]" aria-hidden>
      <div className="absolute inset-0 grid grid-cols-[minmax(0,1.32fr)_minmax(0,1fr)] items-center gap-[3cqw] px-[5.5cqw]">
        <div className="grid content-center gap-[3.2cqw]">
          <p className="flex items-baseline gap-[1.2cqw] leading-none">
            <b className="font-display text-[5.6cqw] font-bold tracking-[-0.04em] text-black">
              MJ<span className="text-blue">.</span>
            </b>
            <span className="text-[2.6cqw] font-semibold tracking-[0.02em] text-[#8a8a8e]">FORM</span>
          </p>
          <p className="font-display text-[5.2cqw] leading-[1.02] font-bold tracking-[-0.035em] text-black [text-wrap:balance]">
            {poster.title[0]}
            <span className="block text-blue">
              {poster.title[1]}
              <span>.</span>
            </span>
          </p>
          <span className="justify-self-start rounded-full bg-white px-[2.6cqw] py-[1cqw] text-[2.6cqw] font-semibold text-black shadow-[inset_0_0_0_0.25cqw_#b9b9be] tabular-nums">
            {lessons} leçon{lessons > 1 ? "s" : ""}
            {hours ? ` · ${hours}` : ""}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-[2.4cqw]">
          {poster.tiles.map((t, i) => {
            const blue = i === poster.accent;
            return (
              <div
                key={t.label}
                className={`grid aspect-square content-center justify-items-center gap-[1.2cqw] rounded-[3.4cqw] ${TILT[i]} ${
                  blue
                    ? "bg-blue text-white shadow-[0_2cqw_4cqw_-1.6cqw_rgb(0_113_227/0.6)]"
                    : "bg-white text-blue shadow-[0_1.6cqw_3.6cqw_-1.6cqw_rgb(0_0_0/0.22)]"
                }`}
              >
                <span className="block size-[8cqw] [&>svg]:size-full">
                  <TileIcon name={t.icon} />
                </span>
                <span className={`max-w-full truncate px-[1cqw] font-display text-[2.4cqw] font-bold tracking-[-0.01em] ${blue ? "text-white" : "text-black"}`}>
                  {t.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

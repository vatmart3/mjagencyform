"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { saveVideoPosition } from "@/app/(espace)/classe/actions";
import { recall, remember } from "@/lib/recent-saves";

/* =====================================================================
   Lecteur vidéo de la leçon : 16:9, gros bouton lecture bleu, vitesse
   1× à 2× (la durée affichée se recalcule), reprise à la dernière
   position de l'élève. Fichier vidéo, YouTube ou Vimeo.
   ===================================================================== */

type Player = { kind: "iframe" | "file"; src: string };

const SPEEDS = [1, 1.2, 1.5, 2] as const;
const SPEED_KEY = "mj-vitesse-video";
const label = (s: number) => `${String(s).replace(".", ",")}×`;

// Vitesse préférée de l'élève, gardée dans ce navigateur (simple confort).
function readSpeed(): number {
  try {
    const v = Number(localStorage.getItem(SPEED_KEY));
    return (SPEEDS as readonly number[]).includes(v) ? v : 1;
  } catch {
    return 1;
  }
}
const speedListeners = new Set<() => void>();
function subscribeSpeed(cb: () => void) {
  speedListeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    speedListeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
function writeSpeed(s: number) {
  try {
    localStorage.setItem(SPEED_KEY, String(s));
  } catch {
    /* préférence non conservée */
  }
  memorySpeed = s;
  speedListeners.forEach((cb) => cb());
}
let memorySpeed: number | null = null;
const speedSnapshot = () => memorySpeed ?? readSpeed();

function withParams(src: string, params: Record<string, string>, hash?: string) {
  const u = new URL(src);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  if (hash) u.hash = hash;
  return u.toString();
}

function PlayDisc({ muted = false }: { muted?: boolean }) {
  return (
    <span
      className={`grid size-[76px] place-items-center rounded-full sm:size-[88px] ${
        muted ? "bg-white/12 text-white/70" : "bg-blue text-white shadow-[0_12px_40px_-8px_rgb(0_113_227/0.75)]"
      }`}
    >
      <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden>
        <path d="M8.5 6.2v11.6a.8.8 0 0 0 1.2.7l9.3-5.8a.8.8 0 0 0 0-1.4L9.7 5.5a.8.8 0 0 0-1.2.7Z" fill="currentColor" />
      </svg>
    </span>
  );
}

export function VideoPlayer({
  player,
  lessonId,
  minutes,
  startAt: serverStart,
  title,
  canSave,
}: {
  player: Player | null;
  lessonId: string;
  minutes: number | null;
  startAt: number;
  title: string;
  canSave: boolean;
}) {
  const speed = useSyncExternalStore(subscribeSpeed, speedSnapshot, () => 1);
  const [startAt] = useState(() => recall(`video:${lessonId}`, serverStart));
  const [started, setStarted] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const position = useRef(startAt);
  const saved = useRef(startAt);

  const persist = useCallback(
    (force = false) => {
      if (!canSave) return;
      const p = Math.floor(position.current);
      if (!force && Math.abs(p - saved.current) < 15) return;
      if (p === saved.current) return;
      saved.current = p;
      remember(`video:${lessonId}`, p);
      void saveVideoPosition(lessonId, p).catch(() => {});
    },
    [canSave, lessonId],
  );

  // Enregistre la position en quittant la page ou la leçon.
  useEffect(() => {
    const onHide = () => persist(true);
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      onHide();
    };
  }, [persist]);

  const host = player?.kind === "iframe" ? (player.src.includes("vimeo") ? "vimeo" : "youtube") : null;

  // Messages des lecteurs intégrés (position de lecture).
  useEffect(() => {
    if (!host || !started) return;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      let data: unknown = e.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      const d = data as { event?: string; info?: { currentTime?: number }; data?: { seconds?: number } };
      const t = host === "youtube" ? d.info?.currentTime : d.event === "timeupdate" ? d.data?.seconds : undefined;
      if (typeof t === "number" && Number.isFinite(t)) {
        position.current = t;
        persist();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [host, persist, started]);

  const send = useCallback(
    (msg: object) => {
      const w = frame.current?.contentWindow;
      if (!w || !host) return;
      w.postMessage(host === "youtube" ? JSON.stringify(msg) : msg, host === "youtube" ? "https://www.youtube-nocookie.com" : "https://player.vimeo.com");
    },
    [host],
  );

  const applySpeed = useCallback(
    (s: number) => {
      if (video.current) video.current.playbackRate = s;
      if (host === "youtube") send({ event: "command", func: "setPlaybackRate", args: [s] });
      if (host === "vimeo") send({ method: "setPlaybackRate", value: s });
    },
    [host, send],
  );

  useEffect(() => applySpeed(speed), [applySpeed, speed]);

  const choose = (s: number) => writeSpeed(s);

  const onFrameLoad = () => {
    if (host === "youtube") send({ event: "listening", id: "mj", channel: "widget" });
    if (host === "vimeo") send({ method: "addEventListener", value: "timeupdate" });
    // Laisse au lecteur le temps d'être prêt avant d'appliquer la vitesse.
    setTimeout(() => applySpeed(speed), 800);
  };

  const start = () => {
    setStarted(true);
    if (video.current) void video.current.play().catch(() => {});
  };

  const iframeSrc =
    player?.kind === "iframe"
      ? host === "youtube"
        ? withParams(player.src, {
            enablejsapi: "1",
            autoplay: "1",
            playsinline: "1",
            start: String(Math.floor(startAt)),
            origin: typeof window === "undefined" ? "" : window.location.origin,
          })
        : withParams(player.src, { autoplay: "1" }, startAt > 5 ? `t=${Math.floor(startAt)}s` : undefined)
      : null;

  const resumeLabel = startAt > 20 ? `Reprendre à ${Math.floor(startAt / 60)} min ${String(Math.floor(startAt % 60)).padStart(2, "0")}` : null;
  const shown = minutes ? Math.max(1, Math.round(minutes / speed)) : null;

  return (
    <section aria-label="Vidéo de la leçon" className="grid gap-3">
      <div className="relative aspect-video overflow-hidden rounded-[20px] bg-[#0b1220] shadow-[0_18px_40px_-22px_rgb(0_0_0/0.55)]">
        {!player ? (
          <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(120%_90%_at_30%_10%,#1c3a63_0%,#0b1220_60%)] p-6 text-center">
            <div className="grid justify-items-center gap-3">
              <PlayDisc muted />
              <p className="text-[17px] font-semibold text-white">Vidéo bientôt disponible</p>
              <p className="max-w-[28em] text-[14px] text-white/70">
                Elle apparaîtra ici dès qu’elle sera en ligne. En attendant, tout ce qu’il faut est juste en dessous.
              </p>
            </div>
          </div>
        ) : player.kind === "file" ? (
          <video
            ref={video}
            src={player.src}
            controls={started}
            playsInline
            preload="metadata"
            controlsList="nodownload"
            aria-label={title}
            className="absolute inset-0 size-full bg-black"
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              v.playbackRate = speed;
              if (startAt > 5 && startAt < v.duration - 5) v.currentTime = startAt;
            }}
            onRateChange={(e) => {
              const r = e.currentTarget.playbackRate;
              if ((SPEEDS as readonly number[]).includes(r) && r !== speed) choose(r);
            }}
            onTimeUpdate={(e) => {
              position.current = e.currentTarget.currentTime;
              persist();
            }}
            onPause={() => persist(true)}
            onEnded={() => {
              position.current = 0;
              persist(true);
            }}
          />
        ) : (
          started &&
          iframeSrc && (
            <iframe
              ref={frame}
              src={iframeSrc}
              title={title}
              onLoad={onFrameLoad}
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              className="absolute inset-0 size-full"
            />
          )
        )}

        <AnimatePresence>
          {player && !started && (
            <motion.button
              type="button"
              onClick={start}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="group absolute inset-0 grid place-items-center bg-[radial-gradient(120%_90%_at_30%_10%,rgb(28_58_99/0.82)_0%,rgb(11_18_32/0.9)_65%)] text-center"
            >
              <span className="grid justify-items-center gap-3 transition-transform duration-300 group-hover:scale-[1.04] group-active:scale-95">
                <PlayDisc />
                <span className="text-[15px] font-semibold text-white">{resumeLabel ?? "Lancer la vidéo"}</span>
              </span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div role="radiogroup" aria-label="Vitesse de lecture" className="inline-flex rounded-full bg-mist p-1">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={speed === s}
              onClick={() => choose(s)}
              className={`h-11 min-w-[52px] rounded-full px-3 text-[13px] font-semibold tabular-nums transition ${
                speed === s ? "bg-white text-ink shadow-[0_1px_3px_rgb(0_0_0/0.12)]" : "text-muted hover:text-ink"
              }`}
            >
              {label(s)}
            </button>
          ))}
        </div>
        {minutes ? (
          <p className="text-[14px] text-muted tabular-nums" aria-live="polite">
            {speed === 1 ? (
              <>Durée : {minutes} min</>
            ) : (
              <>
                Durée : <s className="text-faint">{minutes} min</s> <span aria-hidden>→</span>
                <span className="sr-only">devient</span> <b className="font-semibold text-ink">{shown} min</b>
              </>
            )}
          </p>
        ) : null}
      </div>
    </section>
  );
}

"use client";

import { useState } from "react";
import { PdfBadge } from "@/components/espace/FileAttach";
import { Icon } from "@/components/espace/Icon";
import { fileSize, fileUrl, youtubeIds, youtubeThumb, type Attachment } from "@/lib/community-shared";

/** Les PDF d'un message : un clic ouvre le PDF, la flèche l'enregistre. */
export function PostFiles({ files, variant = "post" }: { files: Attachment[]; variant?: "post" | "reply" }) {
  if (!files?.length) return null;
  return (
    <ul className={`grid gap-2 ${variant === "reply" ? "mt-2" : "mt-4"}`} aria-label="PDF joints">
      {files.map((f) => (
        <li
          key={f.path}
          className={`flex items-center gap-1 rounded-[14px] pr-1 ${
            variant === "reply" ? "bg-white/80" : "bg-mist"
          } transition hover:shadow-[0_0_0_1px_#e5e5ea]`}
        >
          <a
            href={fileUrl(f)}
            target="_blank"
            rel="noopener"
            className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-[14px] py-2 pl-3 outline-offset-2"
          >
            <PdfBadge />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[14px] font-medium text-ink">{f.name}</span>
              <span className="text-[12px] text-muted">PDF · {fileSize(f.size)} · Ouvrir</span>
            </span>
          </a>
          <a
            href={fileUrl(f, true)}
            aria-label={`Enregistrer ${f.name}`}
            title="Enregistrer"
            className="grid size-11 flex-none place-items-center rounded-full text-muted transition hover:bg-white hover:text-ink"
          >
            <Icon name="download" size={18} />
          </a>
        </li>
      ))}
    </ul>
  );
}

/**
 * Vidéo YouTube : seule la miniature s'affiche ; le lecteur (version
 * « sans cookies » de YouTube) ne se charge qu'au clic.
 */
export function YouTubeVideo({ id, compact = false }: { id: string; compact?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const frame = `relative aspect-video w-full overflow-hidden bg-ink ${compact ? "rounded-[14px]" : "rounded-[18px]"}`;
  if (playing) {
    return (
      <div className={frame}>
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`}
          title="Vidéo YouTube"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 size-full border-0"
        />
      </div>
    );
  }
  return (
    <button type="button" onClick={() => setPlaying(true)} aria-label="Lire la vidéo YouTube" className={`group ${frame} block`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- miniature servie par YouTube */}
      <img
        src={youtubeThumb(id)}
        alt=""
        loading="lazy"
        decoding="async"
        className="size-full object-cover opacity-90 transition duration-300 group-hover:scale-[1.02] group-hover:opacity-100"
      />
      <PlayBadge />
    </button>
  );
}

/** Bouton lecture centré (vidéo). */
export function PlayBadge({ small = false }: { small?: boolean }) {
  return (
    <span className="pointer-events-none absolute inset-0 grid place-items-center">
      <span
        className={`grid place-items-center rounded-full bg-blue text-white shadow-[0_10px_30px_-6px_rgb(0_113_227/0.7)] transition group-hover:scale-105 ${
          small ? "size-11" : "size-16"
        }`}
      >
        <Icon name="play" size={small ? 18 : 26} className="translate-x-px" />
      </span>
    </span>
  );
}

/** Les vidéos citées dans le texte d'un message ou d'un commentaire. */
export function PostVideos({ text, variant = "post" }: { text: string; variant?: "post" | "reply" }) {
  const ids = youtubeIds(text, variant === "reply" ? 1 : 2);
  if (!ids.length) return null;
  return (
    <div className={`grid gap-3 ${variant === "reply" ? "mt-2 max-w-[420px]" : "mt-4"}`}>
      {ids.map((id) => (
        <YouTubeVideo key={id} id={id} compact={variant === "reply"} />
      ))}
    </div>
  );
}

/** Aperçu dans le fil (la carte entière est déjà un lien) : vidéo si pas
    d'image, puis le nom des PDF. Rien n'y est cliquable à part la carte. */
export function FeedMedia({ text, hasImages, files }: { text: string; hasImages: boolean; files: Attachment[] }) {
  const [video] = hasImages ? [] : youtubeIds(text, 1);
  if (!video && !files?.length) return null;
  return (
    <>
      {video && (
        <span className="group relative mt-3 block aspect-video max-h-[320px] w-full overflow-hidden rounded-[14px] bg-ink">
          {/* eslint-disable-next-line @next/next/no-img-element -- miniature servie par YouTube */}
          <img src={youtubeThumb(video)} alt="" loading="lazy" decoding="async" className="size-full object-cover opacity-90" />
          <PlayBadge small />
        </span>
      )}
      {files?.length > 0 && (
        <span className="mt-3 flex flex-wrap gap-1.5">
          {files.slice(0, 2).map((f) => (
            <span key={f.path} className="inline-flex max-w-full min-w-0 items-center gap-2 rounded-full bg-mist py-1 pr-3.5 pl-1">
              <PdfBadge size="sm" />
              <span className="truncate text-[13px] font-medium text-ink-soft">{f.name}</span>
            </span>
          ))}
          {files.length > 2 && (
            <span className="inline-flex items-center rounded-full bg-mist px-3 text-[13px] font-medium text-muted">
              +{files.length - 2}
            </span>
          )}
        </span>
      )}
    </>
  );
}

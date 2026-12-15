"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/espace/Icon";
import { photoUrl } from "@/lib/community-shared";

/* eslint-disable @next/next/no-img-element -- images privées servies par /photo (lien signé), sans optimisation Next */

/** Aperçu dans le fil (la carte entière est déjà un lien) : pas de clic propre. */
export function FeedImages({ paths }: { paths: string[] }) {
  if (!paths.length) return null;
  const shown = paths.slice(0, 3);
  const more = paths.length - shown.length;
  return (
    <div className={`mt-3 grid gap-1.5 overflow-hidden rounded-[14px] ${shown.length === 1 ? "" : shown.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
      {shown.map((p, i) => (
        <span key={p} className="relative block bg-mist">
          <img
            src={photoUrl(p)}
            alt=""
            loading="lazy"
            decoding="async"
            className={`w-full object-cover ${shown.length === 1 ? "aspect-[16/9] max-h-[320px]" : "aspect-[4/3]"}`}
          />
          {more > 0 && i === shown.length - 1 && (
            <span className="absolute inset-0 grid place-items-center bg-black/45 text-[20px] font-semibold text-white">
              +{more}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}

/** Images d'un message ou d'un commentaire, qui s'agrandissent au clic. */
export function PostImages({ paths, variant = "post" }: { paths: string[]; variant?: "post" | "reply" }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!paths.length) return null;

  const single = paths.length === 1 && variant === "post";
  const btn =
    "group relative block overflow-hidden bg-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue";

  return (
    <>
      {variant === "reply" ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {paths.map((p, i) => (
            <button key={p} type="button" onClick={() => setOpen(i)} className={`${btn} size-24 rounded-[10px] sm:size-28`} aria-label={`Agrandir l’image ${i + 1}`}>
              <img src={photoUrl(p)} alt="" loading="lazy" decoding="async" className="size-full object-cover transition group-hover:scale-[1.03]" />
            </button>
          ))}
        </div>
      ) : single ? (
        <button type="button" onClick={() => setOpen(0)} className={`${btn} mt-4 w-full rounded-[16px]`} aria-label="Agrandir l’image">
          <img src={photoUrl(paths[0])} alt="" decoding="async" className="mx-auto max-h-[560px] w-auto max-w-full object-contain" />
        </button>
      ) : (
        <div className={`mt-4 grid gap-1.5 overflow-hidden rounded-[16px] ${paths.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
          {paths.map((p, i) => (
            <button key={p} type="button" onClick={() => setOpen(i)} className={btn} aria-label={`Agrandir l’image ${i + 1}`}>
              <img src={photoUrl(p)} alt="" loading="lazy" decoding="async" className="aspect-square w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
            </button>
          ))}
        </div>
      )}
      {open !== null && <Lightbox paths={paths} start={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Lightbox({ paths, start, onClose }: { paths: string[]; start: number; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [i, setI] = useState(start);
  const many = paths.length > 1;
  const go = (d: number) => setI((cur) => (cur + d + paths.length) % paths.length);

  useEffect(() => {
    const dlg = ref.current;
    dlg?.showModal();
    return () => dlg?.close();
  }, []);

  const nav =
    "grid size-11 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/30 active:scale-95";

  return (
    <dialog
      ref={ref}
      aria-label={`Image ${i + 1} sur ${paths.length}`}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => {
        if (!many) return;
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
      className="m-0 grid h-dvh max-h-none w-screen max-w-none place-items-center bg-transparent p-4 backdrop:bg-black/85 sm:p-10"
    >
      <img
        src={photoUrl(paths[i])}
        alt={`Image ${i + 1} sur ${paths.length}`}
        className="pointer-events-none max-h-[calc(100dvh-140px)] max-w-full rounded-[10px] object-contain"
      />
      <button type="button" onClick={onClose} aria-label="Fermer" className={`${nav} absolute top-4 right-4`} autoFocus>
        <Icon name="close" size={20} />
      </button>
      {many && (
        <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-4 text-[14px] font-medium text-white">
          <button type="button" onClick={() => go(-1)} aria-label="Image précédente" className={nav}>
            <Icon name="left" size={20} />
          </button>
          <span className="tabular-nums">
            {i + 1} / {paths.length}
          </span>
          <button type="button" onClick={() => go(1)} aria-label="Image suivante" className={nav}>
            <Icon name="right" size={20} />
          </button>
        </div>
      )}
    </dialog>
  );
}

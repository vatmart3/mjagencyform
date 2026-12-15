"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/espace/Icon";
import { MAX_IMAGES } from "@/lib/community-shared";
import { createClient } from "@/lib/supabase/client";

const MAX_SIDE = 1600; // plus grand côté après réduction
const MAX_INPUT = 25 * 1024 * 1024;
const MAX_GIF = 8 * 1024 * 1024;

type Item = { key: string; preview: string; path?: string; status: "envoi" | "ok" | "erreur" };

/** Réduit la photo (le navigateur lit aussi le HEIC d'iPhone) et la
    convertit en JPEG léger. Les GIF animés sont gardés tels quels. */
async function prepare(file: File): Promise<{ blob: Blob; ext: string; type: string }> {
  if (file.type === "image/gif") return { blob: file, ext: "gif", type: "image/gif" };
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) throw new Error("image vide");
    const k = Math.min(1, MAX_SIDE / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * k);
    canvas.height = Math.round(h * k);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.fillStyle = "#fff"; // fond blanc pour les PNG transparents
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encodage"))), "image/jpeg", 0.86),
    );
    return { blob, ext: "jpg", type: "image/jpeg" };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const isImage = (f: File) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name);
const randomName = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");

/**
 * Images jointes à un message : chaque photo est réduite puis déposée
 * tout de suite dans communaute/<id du membre>/, et le formulaire n'envoie
 * que les chemins. `discard` efface les fichiers d'un message abandonné.
 */
export function useImageAttach(userId: string) {
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState<string | null>(null);
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(
    () => () => {
      for (const it of itemsRef.current) URL.revokeObjectURL(it.preview);
    },
    [],
  );

  const add = useCallback(
    async (files: File[]) => {
      setError(null);
      const images = files.filter(isImage);
      if (images.length < files.length) setError("Seules les images sont acceptées (JPG, PNG, GIF, photo du téléphone).");
      const room = MAX_IMAGES - itemsRef.current.length;
      if (images.length > room) setError(`${MAX_IMAGES} images au maximum par message.`);
      const supabase = createClient();

      await Promise.all(
        images.slice(0, Math.max(0, room)).map(async (file) => {
          const key = randomName();
          if (file.size > MAX_INPUT || (file.type === "image/gif" && file.size > MAX_GIF)) {
            setError(file.type === "image/gif" ? "Ce GIF est trop lourd (8 Mo maximum)." : "Cette image est trop lourde (25 Mo maximum).");
            return;
          }
          let prepared;
          try {
            prepared = await prepare(file);
          } catch {
            setError("Une image n’a pas pu être lue. Essayez une photo JPG ou PNG.");
            return;
          }
          const preview = URL.createObjectURL(prepared.blob);
          setItems((cur) => [...cur, { key, preview, status: "envoi" }]);
          const path = `${userId}/${key}.${prepared.ext}`;
          const { error: upErr } = await supabase.storage
            .from("communaute")
            .upload(path, prepared.blob, { contentType: prepared.type, upsert: false });
          if (upErr) setError("L’envoi d’une image a échoué. Vérifiez votre connexion et réessayez.");
          // Retirée pendant l'envoi : on n'en garde pas le fichier.
          else if (!itemsRef.current.some((i) => i.key === key)) void supabase.storage.from("communaute").remove([path]);
          setItems((cur) =>
            cur.map((it) => (it.key === key ? { ...it, path: upErr ? undefined : path, status: upErr ? "erreur" : "ok" } : it)),
          );
        }),
      );
    },
    [userId],
  );

  const remove = useCallback((key: string) => {
    const it = itemsRef.current.find((i) => i.key === key);
    if (!it) return;
    URL.revokeObjectURL(it.preview);
    setItems((cur) => cur.filter((i) => i.key !== key));
    setError(null);
    if (it.path) void createClient().storage.from("communaute").remove([it.path]);
  }, []);

  /** Vide la liste ; avec deleteFiles, efface aussi les fichiers déposés. */
  const reset = useCallback((deleteFiles: boolean) => {
    const paths = itemsRef.current.flatMap((i) => (i.path ? [i.path] : []));
    for (const it of itemsRef.current) URL.revokeObjectURL(it.preview);
    setItems([]);
    setError(null);
    if (deleteFiles && paths.length) void createClient().storage.from("communaute").remove(paths);
  }, []);

  return {
    items,
    error,
    add,
    remove,
    reset,
    paths: items.flatMap((i) => (i.status === "ok" && i.path ? [i.path] : [])),
    uploading: items.some((i) => i.status === "envoi"),
    full: items.length >= MAX_IMAGES,
  };
}

export type ImageAttach = ReturnType<typeof useImageAttach>;

/** Récupère les images d'un collage (Ctrl+V) ou d'un glisser-déposer. */
export function filesFrom(data: DataTransfer | null): File[] {
  return data ? [...data.files].filter(isImage) : [];
}

/** Bouton « Image » : ouvre le sélecteur de fichiers (ou l'appareil photo sur téléphone). */
export function AddImageButton({ attach, className = "" }: { attach: ImageAttach; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={attach.full}
        aria-label="Ajouter des images"
        title={attach.full ? `${MAX_IMAGES} images au maximum` : "Ajouter des images"}
        className={className}
      >
        <Icon name="image" size={20} />
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*,.heic,.heif"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          void attach.add([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
    </>
  );
}

/** Vignettes des images jointes, avec retrait ; les chemins partent dans le formulaire. */
export function AttachTray({ attach, size = "md" }: { attach: ImageAttach; size?: "sm" | "md" }) {
  const box = size === "sm" ? "size-16" : "size-20 sm:size-24";
  return (
    <>
      {attach.paths.map((p) => (
        <input key={p} type="hidden" name="images" value={p} />
      ))}
      {attach.items.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Images jointes">
          {attach.items.map((it, i) => (
            <li key={it.key} className={`relative ${box} overflow-hidden rounded-[12px] bg-mist ring-1 ring-line`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:) */}
              <img src={it.preview} alt={`Image ${i + 1}`} className="size-full object-cover" />
              {it.status === "envoi" && (
                <span className="absolute inset-0 grid place-items-center bg-white/65" aria-label="Envoi en cours">
                  <span className="size-5 animate-spin rounded-full border-2 border-blue border-t-transparent" />
                </span>
              )}
              {it.status === "erreur" && (
                <span className="absolute inset-0 grid place-items-center bg-white/80 text-[12px] font-semibold text-danger">
                  Échec
                </span>
              )}
              <button
                type="button"
                onClick={() => attach.remove(it.key)}
                aria-label={`Retirer l’image ${i + 1}`}
                className="absolute top-0 right-0 grid size-11 place-items-start justify-items-end p-1.5"
              >
                <span className="grid size-6 place-items-center rounded-full bg-ink/75 text-white backdrop-blur transition hover:bg-ink">
                  <Icon name="close" size={14} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {attach.error && (
        <p role="alert" className="text-[13px] text-danger">
          {attach.error}
        </p>
      )}
    </>
  );
}

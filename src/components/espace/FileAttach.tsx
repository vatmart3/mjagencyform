"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/espace/Icon";
import { fileSize, MAX_FILE_BYTES, MAX_FILES, type Attachment } from "@/lib/community-shared";
import { createClient } from "@/lib/supabase/client";

type Item = { key: string; name: string; size: number; path?: string; status: "envoi" | "ok" | "erreur" };

const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const randomName = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
/** Le nom affiché : celui du fichier, sans chemin ni caractère invisible. */
const cleanName = (name: string) =>
  name.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "document.pdf";

/**
 * PDF joints à un message : déposés tout de suite dans
 * communaute/<id du membre>/, le formulaire n'envoie que chemin, nom et
 * taille. Comme pour les images, un message abandonné efface ses fichiers.
 */
export function useFileAttach(userId: string) {
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState<string | null>(null);
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const add = useCallback(
    async (files: File[]) => {
      setError(null);
      const pdfs = files.filter(isPdf);
      if (pdfs.length < files.length) setError("Seuls les fichiers PDF sont acceptés ici.");
      const room = MAX_FILES - itemsRef.current.length;
      if (pdfs.length > room) setError(`${MAX_FILES} PDF au maximum par message.`);
      const supabase = createClient();

      await Promise.all(
        pdfs.slice(0, Math.max(0, room)).map(async (file) => {
          if (file.size > MAX_FILE_BYTES) {
            setError("Ce PDF est trop lourd (20 Mo maximum).");
            return;
          }
          if (!file.size) {
            setError("Ce PDF est vide.");
            return;
          }
          const key = randomName();
          const name = cleanName(file.name);
          setItems((cur) => [...cur, { key, name, size: file.size, status: "envoi" }]);
          const path = `${userId}/${key}.pdf`;
          const { error: upErr } = await supabase.storage
            .from("communaute")
            .upload(path, file, { contentType: "application/pdf", upsert: false });
          if (upErr) setError("L’envoi du PDF a échoué. Vérifiez votre connexion et réessayez.");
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
    setItems((cur) => cur.filter((i) => i.key !== key));
    setError(null);
    if (it.path) void createClient().storage.from("communaute").remove([it.path]);
  }, []);

  const reset = useCallback((deleteFiles: boolean) => {
    const paths = itemsRef.current.flatMap((i) => (i.path ? [i.path] : []));
    setItems([]);
    setError(null);
    if (deleteFiles && paths.length) void createClient().storage.from("communaute").remove(paths);
  }, []);

  const ready: Attachment[] = items.flatMap((i) =>
    i.status === "ok" && i.path ? [{ path: i.path, name: i.name, size: i.size }] : [],
  );

  return {
    items,
    error,
    add,
    remove,
    reset,
    ready,
    uploading: items.some((i) => i.status === "envoi"),
    full: items.length >= MAX_FILES,
  };
}

export type FileAttach = ReturnType<typeof useFileAttach>;

/** Les PDF d'un collage ou d'un glisser-déposer. */
export function pdfsFrom(data: DataTransfer | null): File[] {
  return data ? [...data.files].filter(isPdf) : [];
}

/** Bouton « PDF » : ouvre le sélecteur de fichiers. */
export function AddFileButton({ attach, className = "" }: { attach: FileAttach; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={attach.full}
        aria-label="Joindre un PDF"
        title={attach.full ? `${MAX_FILES} PDF au maximum` : "Joindre un PDF"}
        className={className}
      >
        <Icon name="file" size={20} />
      </button>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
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

/** Les PDF joints, avec retrait ; chaque fichier part dans le formulaire. */
export function FileTray({ attach }: { attach: FileAttach }) {
  return (
    <>
      {attach.ready.map((f) => (
        <input key={f.path} type="hidden" name="files" value={JSON.stringify(f)} />
      ))}
      {attach.items.length > 0 && (
        <ul className="grid gap-2" aria-label="PDF joints">
          {attach.items.map((it) => (
            <li key={it.key} className="flex min-h-12 items-center gap-3 rounded-[14px] bg-mist py-1.5 pr-1 pl-3">
              <PdfBadge />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-[14px] font-medium">{it.name}</span>
                <span className={`text-[12px] ${it.status === "erreur" ? "text-danger" : "text-muted"}`}>
                  {it.status === "envoi" ? "Envoi…" : it.status === "erreur" ? "Échec de l’envoi" : fileSize(it.size)}
                </span>
              </span>
              {it.status === "envoi" && (
                <span
                  className="size-4 flex-none animate-spin rounded-full border-2 border-blue border-t-transparent"
                  aria-label="Envoi en cours"
                />
              )}
              <button
                type="button"
                onClick={() => attach.remove(it.key)}
                aria-label={`Retirer ${it.name}`}
                className="grid size-11 flex-none place-items-center rounded-full text-faint transition hover:bg-white hover:text-ink"
              >
                <Icon name="close" size={16} />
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

/** Petite pastille « PDF ». */
export function PdfBadge({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden="true"
      className={`grid flex-none place-items-center rounded-[10px] bg-blue-soft font-semibold tracking-wide text-blue-deep ${
        size === "sm" ? "h-7 w-7 text-[9px]" : "h-9 w-9 text-[10px]"
      }`}
    >
      PDF
    </span>
  );
}

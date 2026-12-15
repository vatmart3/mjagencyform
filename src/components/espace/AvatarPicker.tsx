"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { setAvatar } from "@/app/(espace)/profil/actions";
import { Avatar, type AvatarMember } from "@/components/espace/Avatar";
import { Icon } from "@/components/espace/Icon";
import { LINK_BTN } from "@/components/espace/profil-ui";
import { createClient } from "@/lib/supabase/client";

const SIDE = 512; // photo enregistrée : carré de 512 px, JPEG
const MAX_INPUT = 20 * 1024 * 1024;

/** Recadre au centre en carré et réduit la photo : fichier léger, même
    venant d'un téléphone (le navigateur convertit aussi le HEIC d'iPhone). */
async function toSquareJpeg(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error("image vide");
    const out = Math.min(SIDE, side);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = out;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, out, out);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encodage"))), "image/jpeg", 0.88),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function AvatarPicker({ me, fullName, headline }: { me: AvatarMember; fullName: string; headline: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  // Une fois la page rafraîchie avec la photo enregistrée, l'aperçu local n'a plus lieu d'être.
  const [shownPath, setShownPath] = useState(me.avatar_path);
  if (shownPath !== me.avatar_path) {
    setShownPath(me.avatar_path);
    setPreview(null);
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setMsg(null);
    if (!file.type.startsWith("image/") && !/\.(heic|heif)$/i.test(file.name)) {
      setMsg({ tone: "error", text: "Choisissez une image (JPG, PNG ou photo du téléphone)." });
      return;
    }
    if (file.size > MAX_INPUT) {
      setMsg({ tone: "error", text: "Cette image est trop lourde (20 Mo maximum)." });
      return;
    }
    setBusy(true);
    try {
      let blob: Blob;
      try {
        blob = await toSquareJpeg(file);
      } catch {
        setMsg({ tone: "error", text: "Cette image n’a pas pu être lue. Essayez une photo JPG ou PNG." });
        return;
      }
      setPreview(URL.createObjectURL(blob));
      const path = `${me.id}/${Date.now().toString(36)}.jpg`;
      const { error } = await createClient()
        .storage.from("avatars")
        .upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (error) {
        setPreview(null);
        setMsg({ tone: "error", text: "L’envoi a échoué. Vérifiez votre connexion et réessayez." });
        return;
      }
      const res = await setAvatar(path);
      if (!res.ok) {
        setPreview(null);
        setMsg({ tone: "error", text: res.message ?? "La photo n’a pas pu être enregistrée." });
        return;
      }
      setMsg({ tone: "ok", text: "Photo enregistrée." });
      router.refresh();
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    setBusy(true);
    setMsg(null);
    const res = await setAvatar(null);
    setBusy(false);
    if (!res.ok) return setMsg({ tone: "error", text: res.message ?? "La photo n’a pas pu être retirée." });
    setPreview(null);
    setMsg({ tone: "ok", text: "Photo retirée." });
    router.refresh();
  }

  const hasPhoto = Boolean(preview || me.avatar_path);
  const pick = () => input.current?.click();

  return (
    <div className="flex items-center gap-4 p-5 sm:gap-6 sm:p-6">
      <button
        type="button"
        onClick={pick}
        disabled={busy}
        aria-label={hasPhoto ? "Changer la photo de profil" : "Ajouter une photo de profil"}
        className="group relative flex-none rounded-full focus-visible:outline-offset-4"
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:)
          <img src={preview} alt="" className="size-24 rounded-full object-cover" />
        ) : (
          <Avatar member={me} size="xl" badge={false} />
        )}
        <span
          aria-hidden="true"
          className="absolute inset-0 grid place-items-center rounded-full bg-black/40 text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100"
        >
          <Icon name="camera" size={24} />
        </span>
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -bottom-0.5 grid size-8 place-items-center rounded-full border border-line bg-white text-ink-soft shadow-[0_1px_3px_rgb(0_0_0/0.12)]"
        >
          <Icon name="camera" size={16} />
        </span>
        {busy && (
          <span className="absolute inset-0 grid place-items-center rounded-full bg-white/75" aria-hidden="true">
            <span className="size-6 animate-spin rounded-full border-2 border-blue border-t-transparent" />
          </span>
        )}
      </button>

      <div className="min-w-0">
        <p className="truncate font-display text-[19px] leading-tight font-semibold sm:text-[21px]">{fullName}</p>
        <p className="mt-0.5 truncate text-[14px] text-muted">{headline || "Ajoutez votre métier ci-dessous"}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 sm:mt-2.5">
          <button type="button" className={`${LINK_BTN} text-blue hover:text-blue-deep`} disabled={busy} onClick={pick}>
            {hasPhoto ? "Changer la photo" : "Ajouter une photo"}
          </button>
          {hasPhoto && (
            <button type="button" className={`${LINK_BTN} text-muted hover:text-danger`} disabled={busy} onClick={remove}>
              Retirer
            </button>
          )}
        </div>
        <p
          role="status"
          aria-live="polite"
          className={`text-[13px] sm:mt-1 ${msg?.tone === "error" ? "text-danger" : msg ? "text-success" : "text-faint"}`}
        >
          {busy ? "Envoi en cours…" : (msg?.text ?? "JPG, PNG ou photo du téléphone, recadrée en carré.")}
        </p>
      </div>

      <input
        ref={input}
        type="file"
        accept="image/*,.heic,.heif"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
    </div>
  );
}

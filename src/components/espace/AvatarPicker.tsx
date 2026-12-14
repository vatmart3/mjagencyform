"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { setAvatar } from "@/app/(espace)/profil/actions";
import { Avatar, type AvatarMember } from "@/components/espace/Avatar";
import { BTN, BTN2 } from "@/components/espace/styles";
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

export function AvatarPicker({ me }: { me: AvatarMember }) {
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

  return (
    <div className="flex flex-wrap items-center gap-5">
      <span className="relative">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:)
          <img src={preview} alt="" className="size-24 rounded-full object-cover" />
        ) : (
          <Avatar member={me} size="xl" badge={false} />
        )}
        {busy && (
          <span className="absolute inset-0 grid place-items-center rounded-full bg-white/70" aria-hidden="true">
            <span className="size-6 animate-spin rounded-full border-2 border-blue border-t-transparent" />
          </span>
        )}
      </span>

      <div className="grid gap-2.5">
        <div className="flex flex-wrap gap-2">
          <button type="button" className={BTN} disabled={busy} onClick={() => input.current?.click()}>
            {hasPhoto ? "Changer la photo" : "Ajouter une photo"}
          </button>
          {hasPhoto && (
            <button type="button" className={BTN2} disabled={busy} onClick={remove}>
              Retirer
            </button>
          )}
        </div>
        <p className="text-[13px] text-faint">JPG, PNG ou photo du téléphone. Elle est recadrée en carré.</p>
        <p role="status" aria-live="polite" className={`min-h-5 text-[13px] ${msg?.tone === "error" ? "text-danger" : "text-muted"}`}>
          {busy ? "Envoi en cours…" : msg?.text}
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

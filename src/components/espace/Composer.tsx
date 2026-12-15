"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Avatar, type AvatarMember } from "@/components/espace/Avatar";
import { AddFileButton, FileTray, pdfsFrom, useFileAttach } from "@/components/espace/FileAttach";
import { AddImageButton, AttachTray, filesFrom, useImageAttach } from "@/components/espace/ImageAttach";
import { YouTubeVideo } from "@/components/espace/PostMedia";
import { createPost, type ActionState } from "@/app/(espace)/communaute/actions";
import { CATEGORIES, youtubeIds, type WritableCategory } from "@/lib/community-shared";

const PLACEHOLDER: Record<WritableCategory, string> = {
  questions: "Votre question, avec un peu de contexte sur votre commerce.",
  reussites: "Ce que vous avez réussi avec l’IA : un texte, un gain de temps, une vente.",
  annonces: "L’annonce à faire passer aux membres.",
};

/** « Écrire quelque chose… » qui s'ouvre en formulaire de publication. */
export function Composer({ me, isAdmin }: { me: AvatarMember; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<WritableCategory>("questions");
  const [state, action, pending] = useActionState<ActionState, FormData>(createPost, { status: "idle" });
  const titleRef = useRef<HTMLInputElement>(null);
  const attach = useImageAttach(me.id);
  const pdfs = useFileAttach(me.id);
  const [video, setVideo] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (open) titleRef.current?.focus();
  }, [open]);

  const cats: WritableCategory[] = isAdmin ? ["questions", "reussites", "annonces"] : ["questions", "reussites"];
  const box = "rounded-[22px] bg-white shadow-[0_0_0_1px_#ececf0,0_8px_24px_-10px_rgb(0_0_0/0.08)]";

  if (!open) {
    return (
      <div className={`${box} flex items-center gap-3.5 px-4 py-3.5`}>
        <Avatar member={me} me badge={false} />
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="h-12 flex-1 rounded-[14px] text-left text-[17px] text-faint transition hover:text-muted"
        >
          Écrire quelque chose…
        </button>
      </div>
    );
  }

  return (
    <form
      action={action}
      onPaste={(e) => {
        const files = filesFrom(e.clipboardData);
        const docs = pdfsFrom(e.clipboardData);
        if (files.length || docs.length) {
          e.preventDefault();
          if (files.length) void attach.add(files);
          if (docs.length) void pdfs.add(docs);
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const files = filesFrom(e.dataTransfer);
        const docs = pdfsFrom(e.dataTransfer);
        if (files.length) void attach.add(files);
        if (docs.length) void pdfs.add(docs);
      }}
      className={`${box} grid animate-[pop_.35s_var(--ease-out-expo)] gap-3 p-[18px] transition-shadow ${
        dragging ? "shadow-[0_0_0_2px_var(--color-blue),0_8px_24px_-10px_rgb(0_0_0/0.08)]" : ""
      }`}
    >
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">Catégorie</legend>
        {cats.map((c) => (
          <label
            key={c}
            className={`inline-flex h-10 cursor-pointer items-center rounded-full px-4 text-[14px] font-medium transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue ${
              category === c ? "bg-ink text-white" : "bg-white text-ink-soft shadow-[0_0_0_1px_#e5e5ea] hover:text-ink"
            }`}
          >
            <input
              type="radio"
              name="category"
              value={c}
              checked={category === c}
              onChange={() => setCategory(c)}
              className="sr-only"
            />
            {CATEGORIES[c]}
          </label>
        ))}
      </fieldset>
      <input
        ref={titleRef}
        name="title"
        required
        maxLength={160}
        placeholder="Titre"
        aria-label="Titre"
        className="h-12 rounded-[14px] bg-mist px-4 text-[16px] outline-none focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]"
      />
      <textarea
        name="body"
        required={attach.items.length === 0 && pdfs.items.length === 0}
        maxLength={8000}
        onChange={(e) => setVideo(youtubeIds(e.target.value, 1)[0] ?? null)}
        rows={5}
        placeholder={PLACEHOLDER[category]}
        aria-label="Message"
        className="min-h-[120px] resize-y rounded-[14px] bg-mist px-4 py-3.5 text-[16px] leading-normal outline-none focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]"
      />
      {video && (
        <div className="grid gap-1.5">
          <span className="text-[13px] text-muted">Vidéo YouTube détectée, elle s’affichera ainsi :</span>
          <div className="max-w-[360px]">
            <YouTubeVideo key={video} id={video} compact />
          </div>
        </div>
      )}
      <AttachTray attach={attach} />
      <FileTray attach={pdfs} />
      {state.status === "error" && (
        <p role="alert" className="text-[14px] text-danger">
          {state.message}
        </p>
      )}
      <div className="flex items-center justify-end gap-2.5">
        <span className="mr-auto flex items-center sm:mr-0">
          <AddImageButton
            attach={attach}
            className="grid size-11 place-items-center rounded-full text-muted transition hover:bg-mist hover:text-ink active:scale-95 disabled:opacity-40"
          />
          <AddFileButton
            attach={pdfs}
            className="grid size-11 place-items-center rounded-full text-muted transition hover:bg-mist hover:text-ink active:scale-95 disabled:opacity-40"
          />
        </span>
        <span className="mr-auto hidden text-[13px] text-faint sm:inline">
          {dragging ? "Déposez vos images ou PDF ici" : "Images, PDF, ou collez un lien YouTube"}
        </span>
        <button
          type="button"
          onClick={() => {
            attach.reset(true);
            pdfs.reset(true);
            setVideo(null);
            setOpen(false);
          }}
          className="h-11 rounded-full bg-mist px-[18px] text-[14px] font-semibold transition hover:bg-[#ebebef] active:scale-[0.97]"
        >
          Annuler
        </button>
        <button
          type="submit"
          disabled={pending || attach.uploading || pdfs.uploading}
          className="h-11 rounded-full bg-blue px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-blue)] transition hover:bg-blue-hover active:scale-[0.97] disabled:opacity-60"
        >
          {pending ? "Publication…" : attach.uploading ? "Envoi des images…" : pdfs.uploading ? "Envoi du PDF…" : "Publier"}
        </button>
      </div>
    </form>
  );
}

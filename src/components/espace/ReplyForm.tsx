"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Avatar, type AvatarMember } from "@/components/espace/Avatar";
import { Icon } from "@/components/espace/Icon";
import { AddFileButton, FileTray, pdfsFrom, useFileAttach } from "@/components/espace/FileAttach";
import { AddImageButton, AttachTray, filesFrom, useImageAttach } from "@/components/espace/ImageAttach";
import { createReply, type ActionState } from "@/app/(espace)/communaute/actions";

export function ReplyForm({ postId, me }: { postId: string; me: AvatarMember }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createReply.bind(null, postId), {
    status: "idle",
  });
  const formRef = useRef<HTMLFormElement>(null);
  const attach = useImageAttach(me.id);
  const { reset } = attach;
  const pdfs = useFileAttach(me.id);
  const resetPdfs = pdfs.reset;
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (state.status === "success") {
      formRef.current?.reset();
      reset(false);
      resetPdfs(false);
    }
  }, [state.nonce, state.status, reset, resetPdfs]);

  return (
    <form
      ref={formRef}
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
      className="grid gap-2"
    >
      <div className="flex items-start gap-2.5">
        <Avatar member={me} size="sm" me badge={false} />
        <div className="relative min-w-0 flex-1">
          <textarea
            name="body"
            required={attach.items.length === 0 && pdfs.items.length === 0}
            maxLength={4000}
            rows={1}
            placeholder="Commenter…"
            aria-label="Votre commentaire"
            className={`block min-h-[46px] w-full resize-y rounded-[14px] bg-mist py-3 pr-[92px] pl-4 text-[15px] leading-snug outline-none [field-sizing:content] focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)] ${
              dragging ? "bg-white shadow-[0_0_0_2px_var(--color-blue)]" : ""
            }`}
          />
          <span className="absolute top-px right-px flex">
            <AddFileButton
              attach={pdfs}
              className="grid size-11 place-items-center rounded-full text-faint transition hover:text-ink disabled:opacity-40"
            />
            <AddImageButton
              attach={attach}
              className="grid size-11 place-items-center rounded-full text-faint transition hover:text-ink disabled:opacity-40"
            />
          </span>
        </div>
        <button
          type="submit"
          disabled={pending || attach.uploading || pdfs.uploading}
          className="grid h-[46px] w-[46px] flex-none place-items-center rounded-full bg-blue text-[14px] font-semibold text-white shadow-[var(--shadow-blue)] transition hover:bg-blue-hover active:scale-[0.97] disabled:opacity-60 sm:w-auto sm:px-5"
        >
          <Icon name="arrow" size={20} className="sm:hidden" />
          <span className="sr-only sm:not-sr-only">{pending ? "Envoi…" : "Envoyer"}</span>
        </button>
      </div>
      {(attach.items.length > 0 || attach.error || pdfs.items.length > 0 || pdfs.error) && (
        <div className="grid gap-2 pl-11">
          <AttachTray attach={attach} size="sm" />
          <FileTray attach={pdfs} />
        </div>
      )}
      {state.status === "error" && (
        <p role="alert" className="pl-11 text-[14px] text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}

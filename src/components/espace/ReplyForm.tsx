"use client";

import { useActionState, useEffect, useRef } from "react";
import { Avatar, type AvatarMember } from "@/components/espace/Avatar";
import { createReply, type ActionState } from "@/app/(espace)/communaute/actions";

export function ReplyForm({ postId, me }: { postId: string; me: AvatarMember }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createReply.bind(null, postId), {
    status: "idle",
  });
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.status === "success") formRef.current?.reset();
  }, [state.nonce, state.status]);

  return (
    <form ref={formRef} action={action} className="grid gap-2">
      <div className="flex items-start gap-2.5">
        <Avatar member={me} size="sm" me badge={false} />
        <textarea
          name="body"
          required
          maxLength={4000}
          rows={1}
          placeholder="Votre commentaire"
          aria-label="Votre commentaire"
          className="min-h-[46px] flex-1 resize-y rounded-[14px] bg-mist px-4 py-3 text-[15px] leading-snug outline-none [field-sizing:content] focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]"
        />
        <button
          type="submit"
          disabled={pending}
          className="h-[46px] flex-none rounded-full bg-blue px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-blue)] transition hover:bg-blue-hover active:scale-[0.97] disabled:opacity-60"
        >
          {pending ? "Envoi…" : "Envoyer"}
        </button>
      </div>
      {state.status === "error" && (
        <p role="alert" className="pl-11 text-[14px] text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}

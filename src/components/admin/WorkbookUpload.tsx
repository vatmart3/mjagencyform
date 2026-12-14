"use client";

import { useState, useTransition } from "react";
import { setWorkbook } from "@/app/admin/formations/actions";
import { createClient } from "@/lib/supabase/client";

/** Dépôt du cahier PDF dans le bucket privé, depuis le navigateur de l'admin
    (la politique de stockage n'autorise l'écriture qu'aux admins). */
export function WorkbookUpload({ slug, formationId, present }: { slug: string; formationId: string; present: boolean }) {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();

  async function upload(file: File) {
    if (file.type !== "application/pdf") return setMessage({ ok: false, text: "Choisissez un fichier PDF." });
    if (file.size > 50 * 1024 * 1024) return setMessage({ ok: false, text: "50 Mo maximum." });
    setBusy(true);
    setMessage(null);
    const { error } = await createClient()
      .storage.from("formations")
      .upload(`${formationId}/cahier.pdf`, file, { upsert: true, contentType: "application/pdf" });
    setBusy(false);
    if (error) return setMessage({ ok: false, text: "Le dépôt a échoué. Réessayez." });
    start(async () => {
      const res = await setWorkbook(slug, true);
      setMessage({ ok: res.status === "success", text: res.message ?? "" });
    });
  }

  return (
    <div className="grid gap-2">
      <label className="inline-flex h-11 cursor-pointer items-center justify-center self-start justify-self-start rounded-full bg-blue px-5 text-[14px] font-semibold text-white transition hover:bg-blue-hover">
        {busy || pending ? "Envoi…" : present ? "Remplacer le PDF" : "Déposer le PDF"}
        <input
          type="file"
          accept="application/pdf"
          className="sr-only"
          disabled={busy || pending}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
            e.target.value = "";
          }}
        />
      </label>
      {present && (
        <button
          type="button"
          disabled={busy || pending}
          onClick={() =>
            start(async () => {
              const res = await setWorkbook(slug, false);
              setMessage({ ok: res.status === "success", text: res.message ?? "" });
            })
          }
          className="-my-3 self-start justify-self-start py-3 text-[13px] font-semibold text-muted hover:text-danger"
        >
          Retirer le cahier
        </button>
      )}
      <span aria-live="polite" className={`text-[13px] ${message?.ok ? "text-[#16653a]" : "font-semibold text-danger"}`}>
        {message?.text}
      </span>
    </div>
  );
}

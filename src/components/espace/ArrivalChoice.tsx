"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { announceArrival } from "@/app/(espace)/profil/actions";

/**
 * « Annoncer mon arrivée » : une case DÉCOCHÉE par défaut. Rien n'est
 * publié tant que le membre ne la coche pas lui-même.
 */
export function ArrivalChoice({ firstName }: { firstName: string }) {
  const [state, setState] = useState<"idle" | "done" | "error">("idle");
  const [pending, start] = useTransition();

  if (state === "done") {
    return (
      <p role="status" className="rounded-2xl bg-[#e9f7ee] px-4 py-3 text-[14px] text-[#16653a]">
        C’est fait : les membres voient « {firstName} rejoint MJ FORM ».{" "}
        <Link href="/" className="font-semibold underline-offset-4 hover:underline">
          Voir la communauté
        </Link>
      </p>
    );
  }

  return (
    <div className="grid gap-2">
      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl bg-mist px-4 py-3 text-[15px] text-ink-soft">
        <input
          type="checkbox"
          disabled={pending}
          className="mt-1 size-5 flex-none accent-[var(--color-blue)]"
          onChange={(e) => {
            if (!e.target.checked) return;
            start(async () => {
              const r = await announceArrival();
              setState(r.ok ? "done" : "error");
            });
          }}
        />
        <span>
          <b className="block font-semibold text-ink">Annoncer mon arrivée dans la communauté</b>
          Les membres verront votre prénom. Vous pourrez retirer ce message quand vous voulez.
        </span>
      </label>
      {state === "error" && (
        <p role="alert" className="text-[13px] text-danger">
          L’annonce n’a pas pu être publiée. Ajoutez votre prénom dans votre profil, puis réessayez.
        </p>
      )}
    </div>
  );
}

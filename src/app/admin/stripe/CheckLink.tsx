"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { verifyLink, type LinkState } from "./actions";

export function CheckLink() {
  const router = useRouter();
  const [state, action, pending] = useActionState<LinkState>(verifyLink, null);

  // Stripe envoie son message quelques secondes après : on recharge la liste.
  useEffect(() => {
    if (!state?.ok) return;
    const ids = [3000, 8000, 15000].map((ms) => window.setTimeout(() => router.refresh(), ms));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [state, router]);

  return (
    <form action={action} className="grid justify-items-start gap-3">
      <button
        type="submit"
        disabled={pending}
        className="min-h-12 rounded-full bg-blue px-6 text-[0.9375rem] font-semibold text-white transition hover:bg-blue-deep disabled:opacity-60"
      >
        {pending ? "Vérification…" : "Vérifier la liaison"}
      </button>
      {state && (
        <p
          role="status"
          className={`rounded-2xl px-4 py-3 text-[0.9375rem] ${state.ok ? "bg-[#e9f7ee] text-[#16653a]" : "bg-[#fdecec] text-danger"}`}
        >
          {state.message}
          {state.ok && " Le message de Stripe doit apparaître ci-dessous en quelques secondes."}
        </p>
      )}
    </form>
  );
}

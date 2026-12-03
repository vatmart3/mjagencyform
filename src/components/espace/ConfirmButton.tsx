"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** Bouton d'envoi qui demande confirmation (suppression). */
export function ConfirmButton({
  question,
  children,
  className = "",
  label,
}: {
  question: string;
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      aria-label={label}
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(question)) e.preventDefault();
      }}
      className={className}
    >
      {children}
    </button>
  );
}

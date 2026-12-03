"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  pending?: boolean;
  children: ReactNode;
  variant?: "primary" | "secondary";
};

/**
 * Bouton principal. Micro-interactions : il s'enfonce légèrement au clic,
 * la flèche glisse au survol, un fin anneau tourne pendant l'envoi.
 */
export function SubmitButton({ pending, children, variant = "primary", className = "", ...props }: Props) {
  const base =
    "group/btn relative inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-[0.9375rem] font-semibold " +
    "transition-[transform,background-color,box-shadow] duration-200 ease-[var(--ease-out-expo)] " +
    "active:scale-[0.97] disabled:cursor-progress";
  const look =
    variant === "primary"
      ? "bg-blue text-white shadow-[var(--shadow-blue)] hover:bg-blue-hover hover:shadow-[0_12px_28px_-8px_rgb(0_113_227/0.6)]"
      : "bg-mist text-ink hover:bg-[#ebebef]";

  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={`${base} ${look} ${className}`} {...props}>
      <span className={`inline-flex items-center gap-2 transition-opacity duration-150 ${pending ? "opacity-0" : ""}`}>
        {children}
        <svg
          width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"
          className="transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover/btn:translate-x-1"
        >
          <path d="M3 8h9m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {pending && (
        <span className="absolute inset-0 grid place-items-center" aria-hidden="true">
          <span className="size-5 animate-spin rounded-full border-2 border-current border-r-transparent" />
        </span>
      )}
    </button>
  );
}
